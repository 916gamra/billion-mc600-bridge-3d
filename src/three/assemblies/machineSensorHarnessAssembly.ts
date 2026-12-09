import * as THREE from 'three';
import { MACHINE_DIMENSIONS as D, MachinePartId } from '../../data/machineSchema';
import {
  JunctionBoxId,
  JunctionBoxSpec,
  MACHINE_FIELD_SENSORS,
  MACHINE_JUNCTION_BOXES,
  MachineFieldSensorSpec,
  SENSOR_WIRE_COLORS,
  getSensorsByJunctionBox,
  isFieldSensorLiveActive,
} from '../../data/machineSensorWiring';
import { HYDRO_CLAMP_CONSTANTS as C } from './hydroMechanicalKinematics';
import { INJECTION_UNIT_CONSTANTS as INJ_C } from './injectionUnitKinematics';
import { MachineKinematicSnapshot } from '../machineKinematics';
import {
  PipePoint3,
  buildFilleted90PipePolyline,
  buildFlexibleHosePoints,
} from './pipeRoutingMath';

export interface MachineSensorHarnessKinematics {
  plungerShiftX: number;
  movingPlatenX: number;
  fc1SwitchWorldX: number;
  carriageShiftX: number;
  screwShiftX: number;
  fcDosLocalX: number;
  snapshot: MachineKinematicSnapshot;
}

export interface MachineSensorHarnessHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partMaterials: Map<MachinePartId, THREE.MeshStandardMaterial[]>;
  update: (kinematics: MachineSensorHarnessKinematics) => void;
  dispose: () => void;
}

interface DynamicConduitInstance {
  updateEndpoints: (
    start: PipePoint3,
    end: PipePoint3,
    startDir: PipePoint3,
    endDir: PipePoint3,
  ) => void;
}

const UP_Y = new THREE.Vector3(0, 1, 0);

/**
 * Generates a high-contrast industrial nameplate texture for the top header of an IP65 Junction Box.
 */
function createJunctionBoxHeaderTexture(
  maxAniso: number,
  box: JunctionBoxSpec,
  sensors: readonly MachineFieldSensorSpec[],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 112);

  // Colored left accent stripe
  ctx.fillStyle = box.accentHex;
  ctx.fillRect(0, 0, 18, 112);
  ctx.strokeStyle = box.accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 108);

  const firstXv = sensors[0]?.xvCode ?? 'XV-01';
  const lastXv = sensors[sensors.length - 1]?.xvCode ?? firstXv;

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 34px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${box.id}  ·  ${firstXv}..${lastXv}`, 32, 36);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 16px monospace';
  const zoneTag =
    box.id === 'JB-01'
      ? 'FERMETURE / PLONGEUR'
      : box.id === 'JB-02'
        ? 'INJECTION / MOTEUR B5'
        : box.id === 'JB-04'
          ? 'SONDES THERMIQUES'
          : 'HYDRAULIQUE / FILTRE';
  ctx.fillText(`${zoneTag} · IN(N) / OUT(J)`, 32, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Generates a crisp DIN-rail terminal numbering & Black-IN / Yellow-OUT sorting strip mounted
 * inside each IP65 box, including the matching conduit rubber-collar color bar at the top of each slot.
 */
function createTerminalStripLabelTexture(
  maxAniso: number,
  sensors: readonly MachineFieldSensorSpec[],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 208;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 1024, 208);

  // Left & Right Green/Yellow PE clamp stripes
  const peW = 48;
  for (const px of [0, 1024 - peW]) {
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(px, 0, peW, 208);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(px + 12, 0, peW - 24, 208);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 22px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PE', px + peW * 0.5, 104);
  }

  const usableW = 1024 - peW * 2;
  const slotW = usableW / Math.max(1, sensors.length);

  sensors.forEach((s, idx) => {
    const x0 = peW + idx * slotW;
    const midX = x0 + slotW * 0.5;

    // Column border
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.strokeRect(x0, 2, slotW, 204);

    // Top conduit rubber-ring color tracking strip matching the black gorge end collar
    ctx.fillStyle = s.conduitMarker.colorHex;
    ctx.fillRect(x0 + 2, 2, slotW - 4, 16);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0 + 2, 2, slotW - 4, 16);

    // Header: XV-xx bold tag + device code
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x0 + 2, 18, slotW - 4, 58);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${sensors.length > 7 ? 20 : 24}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.xvCode, midX, 38);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 ${sensors.length > 7 ? 14 : 16}px monospace`;
    ctx.fillText(s.deviceCode.slice(0, 7), midX, 62);

    // Split bottom half strictly into LEFT = IN (Black + crisp White text) and RIGHT = OUT (Yellow + Dark text)
    const halfW = (slotW - 4) * 0.5;

    // IN terminal block (Black wire #111827)
    ctx.fillStyle = s.wireIn.colorHex;
    ctx.fillRect(x0 + 2, 80, halfW - 1, 56);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${sensors.length > 7 ? 16 : 19}px monospace`;
    ctx.fillText('IN', x0 + 2 + halfW * 0.5, 108);

    // OUT terminal block (Yellow wire #facc15)
    ctx.fillStyle = s.wireOut.colorHex;
    ctx.fillRect(x0 + 2 + halfW + 1, 80, halfW - 1, 56);
    ctx.fillStyle = '#0f172a';
    ctx.fillText('OUT', x0 + 2 + halfW * 1.5, 108);

    // Bottom pin / terminal labels
    ctx.fillStyle = '#1e293b';
    ctx.font = `700 ${sensors.length > 7 ? 13 : 15}px monospace`;
    ctx.fillText(s.wireIn.sensorPin.split(' ')[0], x0 + 2 + halfW * 0.5, 168);
    ctx.fillText(s.wireOut.sensorPin.split(' ')[0], x0 + 2 + halfW * 1.5, 168);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Generates a crisp yellow/black industrial sensor tag plaque (e.g. "XV-05 · BP03")
 * placed directly on non-Telemecanique sensors so every single sensor in 3D displays its XV code.
 */
function createSensorTagTexture(
  maxAniso: number,
  xvCode: string,
  deviceCode: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 36px monospace';
  ctx.fillText(xvCode, 128, 36);

  ctx.font = '800 22px monospace';
  ctx.fillText(deviceCode, 128, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Generates a seamless repeating corrugated-rib bump texture for black electrical `gorge` (gaine annelée).
 * 4 corrugation crests per horizontal UV repeat (u runs along tube length in TubeGeometry).
 */
function createCorrugatedBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 16;
  const ctx = canvas.getContext('2d')!;

  const cycles = 4;
  for (let x = 0; x < 64; x++) {
    const phase = (x / 64) * Math.PI * 2 * cycles;
    const wave = 0.5 - 0.5 * Math.cos(phase); // 0 in valley -> 1 on crest
    const val = Math.round(24 + wave * 228);
    ctx.fillStyle = `rgb(${val},${val},${val})`;
    ctx.fillRect(x, 0, 1, 16);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Generates a matte charcoal-black corrugated `gorge` diffuse texture with a crisp longitudinal
 * colored tracer stripe along one flank (`v ≈ 0.44..0.56`) so parallel black conduits remain traceable.
 */
function createCorrugatedConduitColorTexture(
  maxAniso: number,
  tracerHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const cycles = 4;
  for (let x = 0; x < 64; x++) {
    const phase = (x / 64) * Math.PI * 2 * cycles;
    const wave = 0.5 - 0.5 * Math.cos(phase);
    const base = Math.round(10 + wave * 24); // dark carbon valley #0a0a0c -> #22252d crest
    ctx.fillStyle = `rgb(${base},${base + 2},${base + 6})`;
    ctx.fillRect(x, 0, 1, 64);
  }

  // Subtle crisp longitudinal identification tracer line along the tube circumference (y = 28..35)
  ctx.fillStyle = tracerHex;
  ctx.globalAlpha = 0.92;
  ctx.fillRect(0, 29, 64, 6);
  ctx.globalAlpha = 1;

  // Modulate tracer line slightly across corrugation valleys so it wraps naturally around ribs
  for (let x = 0; x < 64; x++) {
    const phase = (x / 64) * Math.PI * 2 * cycles;
    const shadowAlpha = (0.5 + 0.5 * Math.cos(phase)) * 0.35;
    if (shadowAlpha > 0.02) {
      ctx.fillStyle = `rgba(5, 7, 11, ${shadowAlpha.toFixed(3)})`;
      ctx.fillRect(x, 29, 1, 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Generates a woven stainless-steel braided compensation wire texture (`Metal braided line`)
 * for Wzp-291 mold thermal probes (XV-32 & XV-33) with a thin colored identification thread.
 */
function createBraidedProbeWireTexture(
  maxAniso: number,
  tracerHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 64, 64);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  for (let i = -64; i <= 128; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 64, 64);
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(i + 64, 0);
    ctx.lineTo(i, 64);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
  }

  // Thin woven colored tracer filament for easy K4 vs K5 identification
  ctx.fillStyle = tracerHex;
  ctx.globalAlpha = 0.88;
  ctx.fillRect(0, 29, 64, 5);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Scales TubeGeometry UVs along `u` (length axis) to maintain constant physical corrugation pitch (~2.4 cm/rib)
 * regardless of whether a conduit run is 0.5 m or 4.8 m long.
 */
function applyCorrugationUvScale(geo: THREE.BufferGeometry, lengthWorld: number) {
  const uv = geo.getAttribute('uv');
  if (!uv) return;
  const cycles = Math.max(4, lengthWorld / 0.096); // 4 ribs per UV cycle -> ~2.4 cm per rib
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, uv.getX(i) * cycles);
  }
  uv.needsUpdate = true;
}

function polylineLength(pts: readonly PipePoint3[]): number {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dy = pts[i + 1].y - pts[i].y;
    const dz = pts[i + 1].z - pts[i].z;
    total += Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  return total;
}

/**
 * Builds the 3 Exterior IP65 Terminal Junction Boxes (`JB-01`, `JB-02`, `JB-03`),
 * internal DIN-rail Black (`IN`) / Yellow (`OUT`) sorted terminal blocks, M20 Cable Glands,
 * armored trunk cables to the Armoire, and strictly parallel 90°-orthogonal black corrugated
 * `gorge` conduits with colored rubber end-rings for all 22 machine field sensors (`XV-01` .. `XV-27`).
 */
export function buildMachineSensorHarnessAssembly(
  maxAnisotropy = 4,
  enableShadows = true,
): MachineSensorHarnessHandle {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const interactables: THREE.Object3D[] = [];
  const partMaterials = new Map<MachinePartId, THREE.MeshStandardMaterial[]>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.add(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.add(t);
    return t;
  };

  const registerMat = (
    partId: MachinePartId,
    params: THREE.MeshStandardMaterialParameters,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(new THREE.MeshStandardMaterial(params));
    const list = partMaterials.get(partId) ?? [];
    list.push(mat);
    partMaterials.set(partId, list);
    return mat;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'MachineSensorJunctionBoxesAndWiringHarness';

  const addMesh = (
    parent: THREE.Object3D,
    partId: MachinePartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast = false,
    junctionBoxId?: JunctionBoxId,
    sensorXvCode?: string,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast && enableShadows;
    m.receiveShadow = enableShadows;
    m.userData.machinePartId = partId;
    if (junctionBoxId) m.userData.junctionBoxId = junctionBoxId;
    if (sensorXvCode) m.userData.sensorXvCode = sensorXvCode;
    interactables.push(m);
    parent.add(m);
    return m;
  };

  // --- Shared Authentic Industrial IP65 Junction Box & Conduit Materials ---
  const boxGreyMat = registerMat('field_sensors', {
    color: 0xd1d7df,
    roughness: 0.46,
    metalness: 0.1,
  });
  const boxInnerMat = registerMat('field_sensors', {
    color: 0xb7c0cc,
    roughness: 0.56,
    metalness: 0.08,
  });
  const gasketMat = registerMat('field_sensors', {
    color: 0x111827,
    roughness: 0.85,
    metalness: 0.05,
  });
  const dinRailMat = registerMat('field_sensors', {
    color: 0xd4c78a,
    roughness: 0.28,
    metalness: 0.85,
  });
  const terminalBlockMat = registerMat('field_sensors', {
    color: 0x8b95a5,
    roughness: 0.5,
    metalness: 0.14,
  });
  const screwMetalMat = registerMat('field_sensors', {
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.92,
  });
  const peGreenMat = registerMat('field_sensors', {
    color: 0x65a30d,
    roughness: 0.45,
    metalness: 0.1,
  });
  const peYellowMat = registerMat('field_sensors', {
    color: 0xfacc15,
    roughness: 0.42,
    metalness: 0.1,
  });
  const glandGreyMat = registerMat('field_sensors', {
    color: 0x9aa4b2,
    roughness: 0.44,
    metalness: 0.12,
  });
  const trunkJacketMat = registerMat('field_sensors', {
    color: 0x1e293b,
    roughness: 0.62,
    metalness: 0.16,
  });
  const bracketSteelMat = registerMat('field_sensors', {
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.72,
  });
  const clipDarkMat = registerMat('field_sensors', {
    color: 0x0f172a,
    roughness: 0.6,
    metalness: 0.2,
  });

  // Smoked translucent polycarbonate hinged cover
  const lidGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  );

  // Strict internal conductor materials inside JB-01..03: Black (IN) & Yellow (OUT)
  const wireInMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(SENSOR_WIRE_COLORS.inHex),
      roughness: 0.48,
      metalness: 0.08,
    }),
  );
  const wireOutMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(SENSOR_WIRE_COLORS.outHex),
      roughness: 0.36,
      metalness: 0.12,
    }),
  );

  // Shared corrugated black `gorge` bump map + cached per-tracer-color corrugated & braided materials
  const gorgeBumpTex = trackTex(createCorrugatedBumpTexture(maxAnisotropy));
  const gorgeMatByColor = new Map<string, THREE.MeshStandardMaterial>();
  const braidedMatByColor = new Map<string, THREE.MeshStandardMaterial>();
  const ringMatByColor = new Map<string, THREE.MeshStandardMaterial>();

  const getGorgeMat = (tracerHex: string): THREE.MeshStandardMaterial => {
    const existing = gorgeMatByColor.get(tracerHex);
    if (existing) return existing;
    const colorTex = trackTex(createCorrugatedConduitColorTexture(maxAnisotropy, tracerHex));
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: colorTex,
        bumpMap: gorgeBumpTex,
        bumpScale: 0.0085,
        roughness: 0.66,
        metalness: 0.08,
      }),
    );
    gorgeMatByColor.set(tracerHex, mat);
    return mat;
  };

  const getBraidedProbeMat = (tracerHex: string): THREE.MeshStandardMaterial => {
    const existing = braidedMatByColor.get(tracerHex);
    if (existing) return existing;
    const braidTex = trackTex(createBraidedProbeWireTexture(maxAnisotropy, tracerHex));
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: braidTex,
        bumpMap: gorgeBumpTex,
        bumpScale: 0.0035,
        roughness: 0.34,
        metalness: 0.78,
      }),
    );
    braidedMatByColor.set(tracerHex, mat);
    return mat;
  };

  const getRingMat = (ringHex: string): THREE.MeshStandardMaterial => {
    const existing = ringMatByColor.get(ringHex);
    if (existing) return existing;
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(ringHex),
        roughness: 0.44,
        metalness: 0.05,
      }),
    );
    ringMatByColor.set(ringHex, mat);
    return mat;
  };

  // Shared hardware micro-geometries
  const glandHexGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.018, 6));
  const glandDomeGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.018, 0.03, 10));
  const trunkGlandHexGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.024, 6));
  const trunkGlandDomeGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.04, 12));
  const screwHeadGeo = trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 8)).rotateX(
    Math.PI / 2,
  );
  const cornerBossGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 10)).rotateX(
    Math.PI / 2,
  );
  // Colored rubber collar sleeve + twin bead ridges mounted at both ends of each black gorge
  const rubberCollarGeo = trackGeo(new THREE.CylinderGeometry(0.0145, 0.0145, 0.032, 12));
  const rubberBeadGeo = trackGeo(new THREE.TorusGeometry(0.0145, 0.0024, 6, 12)).rotateX(
    Math.PI / 2,
  );
  const trayClipJb01Geo = trackGeo(new THREE.BoxGeometry(0.036, 0.28, 0.082));
  const trayClipJb02Geo = trackGeo(new THREE.BoxGeometry(0.036, 0.11, 0.072));
  const trayClipJb03Geo = trackGeo(new THREE.BoxGeometry(0.036, 0.1, 0.078));

  // Map storing exact world entry coordinates for each sensor's M20 cable gland on its Junction Box
  const glandEntryPoints = new Map<string, PipePoint3>();
  // Map storing live LED materials inside each Junction Box (one per XV-xx sensor)
  const boxTerminalLedMats = new Map<string, THREE.MeshStandardMaterial>();

  const CONDUIT_RADIUS = 0.0112; // ~22.4 mm OD black corrugated gorge

  const addColoredRubberCollar = (
    sensor: MachineFieldSensorSpec,
    pos: PipePoint3,
    dir: PipePoint3,
  ): THREE.Group => {
    const collarGroup = new THREE.Group();
    collarGroup.position.set(pos.x, pos.y, pos.z);
    const vDir = new THREE.Vector3(dir.x, dir.y, dir.z);
    if (vDir.lengthSq() > 1e-6) {
      vDir.normalize();
      collarGroup.quaternion.setFromUnitVectors(UP_Y, vDir);
    }

    const rMat = getRingMat(sensor.conduitMarker.colorHex);
    addMesh(
      collarGroup,
      sensor.machinePartId,
      rubberCollarGeo,
      rMat,
      false,
      sensor.boxId,
      sensor.xvCode,
    );
    for (const by of [-0.011, 0.011]) {
      const bead = addMesh(
        collarGroup,
        sensor.machinePartId,
        rubberBeadGeo,
        rMat,
        false,
        sensor.boxId,
        sensor.xvCode,
      );
      bead.position.y = by;
    }

    rootGroup.add(collarGroup);
    return collarGroup;
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. BUILD THE 3 EXTERIOR IP65 JUNCTION BOXES (JB-01, JB-02, JB-03)
  // ═══════════════════════════════════════════════════════════════════════════
  for (const box of MACHINE_JUNCTION_BOXES) {
    const sensors = getSensorsByJunctionBox(box.id);
    const { w, h, d } = box.dimensions;
    const { x, y, z } = box.worldPosition;

    const boxGroup = new THREE.Group();
    boxGroup.name = `JunctionBox_${box.id}`;
    boxGroup.position.set(x, y, z);
    rootGroup.add(boxGroup);

    // 1A. Structural Chassis Mounting Bracket / Stanchion
    if (box.id === 'JB-01') {
      const plate = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.BoxGeometry(w + 0.14, h + 0.12, 0.028)),
        bracketSteelMat,
        true,
        box.id,
      );
      plate.position.set(-0.04, 0, -d * 0.5 - 0.016);

      const vertTie = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.BoxGeometry(0.08, 0.96, 0.032)),
        bracketSteelMat,
        false,
        box.id,
      );
      vertTie.position.set(0, 0, -d * 0.5 - 0.034);
    } else if (box.id === 'JB-02') {
      const legH = y - h * 0.5 - D.baseTopY + 0.06;
      const legGeo = trackGeo(new THREE.BoxGeometry(0.055, legH, 0.055));
      const footGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.024, 0.14));
      for (const lx of [-w * 0.32, w * 0.32]) {
        const leg = addMesh(boxGroup, 'field_sensors', legGeo, bracketSteelMat, true, box.id);
        leg.position.set(lx, -h * 0.5 - legH * 0.5 + 0.04, -d * 0.35);

        const foot = addMesh(boxGroup, 'field_sensors', footGeo, bracketSteelMat, false, box.id);
        foot.position.set(lx, D.baseTopY - y + 0.012, -d * 0.35);
      }
      const backPlate = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.BoxGeometry(w + 0.06, h + 0.04, 0.024)),
        bracketSteelMat,
        false,
        box.id,
      );
      backPlate.position.set(0, 0, -d * 0.5 - 0.012);
    } else if (box.id === 'JB-04') {
      // Dedicated thermal-probe stanchion spanning cleanly from subPlinth (y=0.42) up to topDeck (y=1.38)
      const backPlate = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.BoxGeometry(w + 0.08, h + 0.06, 0.022)),
        bracketSteelMat,
        false,
        box.id,
      );
      backPlate.position.set(0, 0, -d * 0.5 - 0.012);

      const stanchion = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.BoxGeometry(0.085, 0.96, 0.028)),
        bracketSteelMat,
        true,
        box.id,
      );
      stanchion.position.set(0, 0.13, -d * 0.5 - 0.028);
    } else {
      const backPlate = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.BoxGeometry(w + 0.08, h + 0.06, 0.022)),
        bracketSteelMat,
        false,
        box.id,
      );
      backPlate.position.set(0, 0, -d * 0.5 - 0.012);
    }

    // 1B. Hollow Molded IP65 Enclosure Shell
    const wallT = 0.022;
    const backWall = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.BoxGeometry(w, h, wallT)),
      boxInnerMat,
      true,
      box.id,
    );
    backWall.position.set(0, 0, -d * 0.5 + wallT * 0.5);

    const topWall = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.BoxGeometry(w, wallT, d)),
      boxGreyMat,
      true,
      box.id,
    );
    topWall.position.set(0, h * 0.5 - wallT * 0.5, 0);

    const botWall = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.BoxGeometry(w, wallT, d)),
      boxGreyMat,
      true,
      box.id,
    );
    botWall.position.set(0, -h * 0.5 + wallT * 0.5, 0);

    const sideWallGeo = trackGeo(new THREE.BoxGeometry(wallT, h - wallT * 2, d));
    for (const sx of [-1, 1]) {
      const sw = addMesh(boxGroup, 'field_sensors', sideWallGeo, boxGreyMat, true, box.id);
      sw.position.set(sx * (w * 0.5 - wallT * 0.5), 0, 0);
    }

    const lugGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.045, 0.02));
    for (const sx of [-1, 1]) {
      for (const sy of [-0.34, 0.34]) {
        const lug = addMesh(boxGroup, 'field_sensors', lugGeo, boxGreyMat, false, box.id);
        lug.position.set(sx * (w * 0.5 + 0.022), sy * h, -d * 0.5 + 0.015);
      }
    }

    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const boss = addMesh(boxGroup, 'field_sensors', cornerBossGeo, boxGreyMat, false, box.id);
        boss.position.set(sx * (w * 0.5 - 0.032), sy * (h * 0.5 - 0.032), -0.005);

        const cScrew = addMesh(boxGroup, 'field_sensors', screwHeadGeo, screwMetalMat, false, box.id);
        cScrew.position.set(sx * (w * 0.5 - 0.032), sy * (h * 0.5 - 0.032), d * 0.5 + 0.008);
      }
    }

    const gasketHGeo = trackGeo(new THREE.BoxGeometry(w - 0.016, 0.009, 0.009));
    const gasketVGeo = trackGeo(new THREE.BoxGeometry(0.009, h - 0.016, 0.009));
    for (const sy of [-1, 1]) {
      const gMesh = addMesh(boxGroup, 'field_sensors', gasketHGeo, gasketMat, false, box.id);
      gMesh.position.set(0, sy * (h * 0.5 - 0.014), d * 0.5);
    }
    for (const sx of [-1, 1]) {
      const gMesh = addMesh(boxGroup, 'field_sensors', gasketVGeo, gasketMat, false, box.id);
      gMesh.position.set(sx * (w * 0.5 - 0.014), 0, d * 0.5);
    }

    const hingeGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.055, 0.032));
    for (const sy of [-0.26, 0.26]) {
      const hinge = addMesh(boxGroup, 'field_sensors', hingeGeo, boxGreyMat, false, box.id);
      hinge.position.set(-w * 0.5 - 0.01, sy * h, d * 0.35);

      const latch = addMesh(boxGroup, 'field_sensors', hingeGeo, glandGreyMat, false, box.id);
      latch.position.set(w * 0.5 + 0.01, sy * h, d * 0.38);
    }

    // 1C. Interior 35mm Galvanized DIN Rail + Modular Grey Terminal Blocks + Black(IN)/Yellow(OUT) Internal Wires
    const innerW = w - 0.08;
    const dinRail = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.BoxGeometry(innerW, 0.064, 0.016)),
      dinRailMat,
      false,
      box.id,
    );
    dinRail.position.set(0, -0.01, -d * 0.5 + wallT + 0.01);

    const peW = 0.026;
    const peBlockGeo = trackGeo(new THREE.BoxGeometry(peW, 0.115, 0.056));
    const peStripeGeo = trackGeo(new THREE.BoxGeometry(peW * 0.5, 0.117, 0.058));
    for (const sx of [-1, 1]) {
      const px = sx * (innerW * 0.5 - peW * 0.6);
      const peBody = addMesh(boxGroup, 'field_sensors', peBlockGeo, peGreenMat, false, box.id);
      peBody.position.set(px, -0.01, -d * 0.5 + wallT + 0.034);

      const peStripe = addMesh(boxGroup, 'field_sensors', peStripeGeo, peYellowMat, false, box.id);
      peStripe.position.set(px, -0.01, -d * 0.5 + wallT + 0.034);
    }

    const railUsableW = innerW - peW * 2.6;
    const pairStep = railUsableW / Math.max(1, sensors.length);
    const singleTermW = Math.min(0.024, pairStep * 0.44);
    const termGeo = trackGeo(new THREE.BoxGeometry(singleTermW, 0.11, 0.054));
    const ledGeo = trackGeo(new THREE.BoxGeometry(Math.min(0.014, singleTermW * 0.7), 0.014, 0.012));

    sensors.forEach((sensor, idx) => {
      const pairCenterX = -railUsableW * 0.5 + (idx + 0.5) * pairStep;
      const inX = pairCenterX - singleTermW * 0.54;
      const outX = pairCenterX + singleTermW * 0.54;
      const tz = -d * 0.5 + wallT + 0.034;

      const inBlock = addMesh(boxGroup, 'field_sensors', termGeo, terminalBlockMat, false, box.id, sensor.xvCode);
      inBlock.position.set(inX, -0.01, tz);

      const outBlock = addMesh(boxGroup, 'field_sensors', termGeo, terminalBlockMat, false, box.id, sensor.xvCode);
      outBlock.position.set(outX, -0.01, tz);

      for (const tx of [inX, outX]) {
        for (const sy of [-0.034, 0.016]) {
          const scr = addMesh(boxGroup, 'field_sensors', screwHeadGeo, screwMetalMat, false, box.id, sensor.xvCode);
          scr.position.set(tx, sy, tz + 0.028);
        }
      }

      // Internal separated 2-wire pair exiting the black gorge INSIDE the junction box:
      //   • IN = Black (#111827)
      //   • OUT = Yellow (#facc15)
      const isTopGland =
        box.id === 'JB-01' ||
        sensor.xvCode === 'XV-11' ||
        sensor.xvCode === 'XV-12' ||
        sensor.xvCode === 'XV-15';
      const stubH = h * 0.5 - 0.075;
      const stubCenterY = isTopGland ? 0.045 + stubH * 0.5 : -0.065 - stubH * 0.5;

      const inStub = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.CylinderGeometry(0.0044, 0.0044, stubH, 6)),
        wireInMat,
        false,
        box.id,
        sensor.xvCode,
      );
      inStub.position.set(inX, stubCenterY, tz - 0.006);

      const outStub = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.CylinderGeometry(0.0044, 0.0044, stubH, 6)),
        wireOutMat,
        false,
        box.id,
        sensor.xvCode,
      );
      outStub.position.set(outX, stubCenterY, tz - 0.006);

      const tLedMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.2,
        }),
      );
      boxTerminalLedMats.set(sensor.xvCode, tLedMat);
      const tLed = addMesh(boxGroup, 'field_sensors', ledGeo, tLedMat, false, box.id, sensor.xvCode);
      tLed.position.set(pairCenterX, 0.056, tz + 0.026);
    });

    // Crisp IN(Black) / OUT(Yellow) Terminal Numbering Plaque directly above the DIN rail
    const stripTex = trackTex(createTerminalStripLabelTexture(maxAnisotropy, sensors));
    const stripMat = trackMat(new THREE.MeshBasicMaterial({ map: stripTex }));
    const stripPlane = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.PlaneGeometry(innerW, 0.12)),
      stripMat,
      false,
      box.id,
    );
    stripPlane.position.set(0, 0.124, -d * 0.5 + wallT + 0.045);

    // External Top Header Identification Plaque mounted on the FRONT upper bezel
    const headerTex = trackTex(createJunctionBoxHeaderTexture(maxAnisotropy, box, sensors));
    const headerMat = trackMat(new THREE.MeshBasicMaterial({ map: headerTex }));
    const headerZ = d * 0.5 + 0.014;
    const headerPlate = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.BoxGeometry(w * 0.96, 0.068, 0.012)),
      bracketSteelMat,
      false,
      box.id,
    );
    headerPlate.position.set(0, h * 0.5 + 0.028, headerZ);

    const headerFace = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.PlaneGeometry(w * 0.94, 0.06)),
      headerMat,
      false,
      box.id,
    );
    headerFace.position.set(0, h * 0.5 + 0.028, headerZ + 0.008);

    // 1D. Hinged Transparent Polycarbonate Cover
    const lidPlane = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.BoxGeometry(w - 0.012, h - 0.012, 0.014)),
      lidGlassMat,
      false,
      box.id,
    );
    lidPlane.position.set(0, 0, d * 0.5 + 0.008);
    lidPlane.renderOrder = 4;

    // 1E. Row of M20 Cable Glands (Presse-étoupes) + Colored Conduit Entry Collar
    const glandSpanW = w - 0.12;
    const glandStep = glandSpanW / Math.max(1, sensors.length);
    sensors.forEach((sensor, idx) => {
      const gx = -glandSpanW * 0.5 + (idx + 0.5) * glandStep;
      const isTopGland =
        box.id === 'JB-01' ||
        sensor.xvCode === 'XV-11' ||
        sensor.xvCode === 'XV-12' ||
        sensor.xvCode === 'XV-15';
      const signY = isTopGland ? 1 : -1;
      const wallY = signY * (h * 0.5);
      const gz = -0.018;

      const lockNut = addMesh(boxGroup, 'field_sensors', glandHexGeo, glandGreyMat, false, box.id, sensor.xvCode);
      lockNut.position.set(gx, wallY - signY * 0.022, gz);

      const outerHex = addMesh(boxGroup, 'field_sensors', glandHexGeo, glandGreyMat, false, box.id, sensor.xvCode);
      outerHex.position.set(gx, wallY + signY * 0.01, gz);

      const dome = addMesh(boxGroup, 'field_sensors', glandDomeGeo, glandGreyMat, false, box.id, sensor.xvCode);
      dome.position.set(gx, wallY + signY * 0.032, gz);

      const entryWorld: PipePoint3 = {
        x: x + gx,
        y: y + wallY + signY * 0.044,
        z: z + gz,
      };
      glandEntryPoints.set(sensor.xvCode, entryWorld);

      // Colored rubber identification ring right at the M20 gland mouth where the black gorge terminates
      // Top glands place the collar slightly higher so it stays clearly visible above the front bezel nameplate
      addColoredRubberCollar(
        sensor,
        {
          x: entryWorld.x,
          y: entryWorld.y + signY * (isTopGland ? 0.042 : 0.022),
          z: entryWorld.z,
        },
        { x: 0, y: signY, z: 0 },
      );
    });

    // 1F. Large M32 Main Armored Trunk Cable Gland
    const trunkGlandX = box.id === 'JB-02' ? -w * 0.32 : w * 0.36;
    const trunkGlandHex = addMesh(boxGroup, 'field_sensors', trunkGlandHexGeo, clipDarkMat, false, box.id);
    trunkGlandHex.position.set(trunkGlandX, -h * 0.5 - 0.012, -0.02);
    const trunkGlandDome = addMesh(boxGroup, 'field_sensors', trunkGlandDomeGeo, clipDarkMat, false, box.id);
    trunkGlandDome.position.set(trunkGlandX, -h * 0.5 - 0.042, -0.02);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. BLACK CORRUGATED `GORGE` (GAINE ANNELÉE) & 90° PARALLEL ROUTING HELPERS
  // ═══════════════════════════════════════════════════════════════════════════
  const addRigidTubePath = (
    partId: MachinePartId,
    waypoints: readonly PipePoint3[],
    radius: number,
    mat: THREE.Material,
    bendRadius = 0.042,
    boxId?: JunctionBoxId,
    xvCode?: string,
    corrugated = false,
  ) => {
    const poly = buildFilleted90PipePolyline(waypoints, bendRadius, 5);
    const vecs = poly.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const curvePath = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < vecs.length - 1; i++) {
      if (vecs[i].distanceTo(vecs[i + 1]) > 1e-4) {
        curvePath.add(new THREE.LineCurve3(vecs[i], vecs[i + 1]));
      }
    }
    const totalLen = polylineLength(poly);
    const segs = Math.max(20, Math.round(totalLen * 18), vecs.length * 3);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curvePath, segs, radius, 8, false));
    if (corrugated) {
      applyCorrugationUvScale(tubeGeo, totalLen);
    }
    addMesh(rootGroup, partId, tubeGeo, mat, false, boxId, xvCode);
  };

  /**
   * Builds a strictly parallel, 90°-orthogonal black corrugated `gorge` conduit (`gaine annelée`)
   * carrying both IN (Black) and OUT (Yellow) conductors invisibly inside from sensor to JB gland,
   * with colored rubber ferrule rings placed cleanly at both ends.
   */
  const addRigidCorrugatedConduit = (
    sensor: MachineFieldSensorSpec,
    waypoints: readonly PipePoint3[],
    placeStartRing = true,
    startRingOffset = 0.036,
  ) => {
    const gorgeMat = getGorgeMat(sensor.conduitMarker.colorHex);
    addRigidTubePath(
      sensor.machinePartId,
      waypoints,
      CONDUIT_RADIUS,
      gorgeMat,
      0.042,
      sensor.boxId,
      sensor.xvCode,
      true,
    );

    if (placeStartRing && waypoints.length >= 2) {
      const p0 = waypoints[0];
      const p1 = waypoints[1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const dz = p1.z - p0.z;
      const dLen = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / dLen;
      const uy = dy / dLen;
      const uz = dz / dLen;
      const offset = Math.min(startRingOffset, dLen * 0.65);
      addColoredRubberCollar(
        sensor,
        { x: p0.x + ux * offset, y: p0.y + uy * offset, z: p0.z + uz * offset },
        { x: ux, y: uy, z: uz },
      );
    }
  };

  const addRigidBraidedProbeLead = (
    sensor: MachineFieldSensorSpec,
    waypoints: readonly PipePoint3[],
    placeStartRing = true,
    startRingOffset = 0.036,
  ) => {
    const braidMat = getBraidedProbeMat(sensor.conduitMarker.colorHex);
    addRigidTubePath(
      sensor.machinePartId,
      waypoints,
      0.0072,
      braidMat,
      0.036,
      sensor.boxId,
      sensor.xvCode,
      true,
    );

    if (placeStartRing && waypoints.length >= 2) {
      const p0 = waypoints[0];
      const p1 = waypoints[1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const dz = p1.z - p0.z;
      const dLen = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / dLen;
      const uy = dy / dLen;
      const uz = dz / dLen;
      const offset = Math.min(startRingOffset, dLen * 0.65);
      addColoredRubberCollar(
        sensor,
        { x: p0.x + ux * offset, y: p0.y + uy * offset, z: p0.z + uz * offset },
        { x: ux, y: uy, z: uz },
      );
    }
  };

  /**
   * Zero-allocation live-deforming flexible black corrugated `gorge` or metallic braided lead
   * using Bishop parallel-transport frames + live-updated colored identification collar!
   */
  const createDynamicCorrugatedConduit = (
    sensor: MachineFieldSensorSpec,
    sagY: number,
    bulgeZ: number,
    addFixedEndRing = false,
    tubeRadius = CONDUIT_RADIUS,
    customMat?: THREE.Material,
  ): DynamicConduitInstance => {
    const samples = 20;
    const radialSegs = 8;
    const vertCount = (samples + 1) * (radialSegs + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let i = 0; i < samples; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = i * (radialSegs + 1) + j;
        const b = (i + 1) * (radialSegs + 1) + j;
        const c = (i + 1) * (radialSegs + 1) + (j + 1);
        const d = i * (radialSegs + 1) + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const dynGeo = trackGeo(new THREE.BufferGeometry());
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const normAttr = new THREE.BufferAttribute(normals, 3);
    normAttr.setUsage(THREE.DynamicDrawUsage);
    const uvAttr = new THREE.BufferAttribute(uvs, 2);
    uvAttr.setUsage(THREE.DynamicDrawUsage);

    dynGeo.setAttribute('position', posAttr);
    dynGeo.setAttribute('normal', normAttr);
    dynGeo.setAttribute('uv', uvAttr);
    dynGeo.setIndex(indices);

    const mesh = addMesh(
      rootGroup,
      sensor.machinePartId,
      dynGeo,
      customMat ?? getGorgeMat(sensor.conduitMarker.colorHex),
      false,
      sensor.boxId,
      sensor.xvCode,
    );
    mesh.frustumCulled = false;

    const movingStartCollar = addColoredRubberCollar(
      sensor,
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
    );
    const fixedEndCollar = addFixedEndRing
      ? addColoredRubberCollar(sensor, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })
      : null;

    let lastKey = '';
    const tVec = new THREE.Vector3();
    const prevT = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const binormal = new THREE.Vector3();
    const rotAxis = new THREE.Vector3();
    const refUpY = new THREE.Vector3(0, 1, 0);
    const refUpZ = new THREE.Vector3(0, 0, 1);
    const collarDir = new THREE.Vector3();

    const updateEndpoints = (
      start: PipePoint3,
      end: PipePoint3,
      startDir: PipePoint3,
      endDir: PipePoint3,
    ) => {
      const key = `${start.x.toFixed(3)},${start.y.toFixed(3)},${start.z.toFixed(3)}|${end.x.toFixed(3)},${end.y.toFixed(3)},${end.z.toFixed(3)}`;
      if (key === lastKey) return;
      lastKey = key;

      const pts = buildFlexibleHosePoints(start, end, startDir, endDir, sagY, bulgeZ, samples);
      const totalLen = polylineLength(pts);
      const ribCycles = Math.max(4, totalLen / 0.096);

      tVec
        .set(pts[1].x - pts[0].x, pts[1].y - pts[0].y, pts[1].z - pts[0].z)
        .normalize();
      normal.crossVectors(Math.abs(tVec.y) > 0.9 ? refUpZ : refUpY, tVec).normalize();
      binormal.crossVectors(tVec, normal).normalize();

      // Update moving sensor-side colored rubber collar position & tangent orientation
      movingStartCollar.position.set(
        pts[0].x + tVec.x * 0.036,
        pts[0].y + tVec.y * 0.036,
        pts[0].z + tVec.z * 0.036,
      );
      movingStartCollar.quaternion.setFromUnitVectors(UP_Y, tVec);

      for (let i = 0; i <= samples; i++) {
        const p = pts[i];
        const pPrev = pts[Math.max(0, i - 1)];
        const pNext = pts[Math.min(samples, i + 1)];
        prevT.copy(tVec);
        tVec
          .set(pNext.x - pPrev.x, pNext.y - pPrev.y, pNext.z - pPrev.z)
          .normalize();

        if (i > 0) {
          rotAxis.crossVectors(prevT, tVec);
          const sinA = rotAxis.length();
          if (sinA > 1e-5) {
            rotAxis.divideScalar(sinA);
            const angle = Math.atan2(sinA, THREE.MathUtils.clamp(prevT.dot(tVec), -1, 1));
            normal.applyAxisAngle(rotAxis, angle).normalize();
          }
          binormal.crossVectors(tVec, normal).normalize();
        }

        const uCoord = (i / samples) * ribCycles;

        for (let j = 0; j <= radialSegs; j++) {
          const theta = (j / radialSegs) * Math.PI * 2;
          const cos = Math.cos(theta);
          const sin = Math.sin(theta);
          const nx = cos * normal.x + sin * binormal.x;
          const ny = cos * normal.y + sin * binormal.y;
          const nz = cos * normal.z + sin * binormal.z;
          const vIdx = (i * (radialSegs + 1) + j) * 3;
          positions[vIdx] = p.x + tubeRadius * nx;
          positions[vIdx + 1] = p.y + tubeRadius * ny;
          positions[vIdx + 2] = p.z + tubeRadius * nz;
          normals[vIdx] = nx;
          normals[vIdx + 1] = ny;
          normals[vIdx + 2] = nz;

          const uvIdx = (i * (radialSegs + 1) + j) * 2;
          uvs[uvIdx] = uCoord;
          uvs[uvIdx + 1] = j / radialSegs;
        }
      }

      if (fixedEndCollar) {
        const last = pts[samples];
        const prev = pts[samples - 1];
        collarDir
          .set(last.x - prev.x, last.y - prev.y, last.z - prev.z)
          .normalize();
        fixedEndCollar.position.set(
          last.x - collarDir.x * 0.032,
          last.y - collarDir.y * 0.032,
          last.z - collarDir.z * 0.032,
        );
        fixedEndCollar.quaternion.setFromUnitVectors(UP_Y, collarDir);
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      uvAttr.needsUpdate = true;
      dynGeo.computeBoundingSphere();
    };

    return { updateEndpoints };
  };

  const addConduitTrayClip = (x: number, y: number, z: number, boxId: JunctionBoxId) => {
    const geo =
      boxId === 'JB-01'
        ? trayClipJb01Geo
        : boxId === 'JB-02'
          ? trayClipJb02Geo
          : trayClipJb03Geo;
    const c = addMesh(rootGroup, 'field_sensors', geo, clipDarkMat, false, boxId);
    c.position.set(x, y, z);
  };

  const addSensorMarkerTag = (
    sensor: MachineFieldSensorSpec,
    x: number,
    y: number,
    z: number,
    rotY = 0,
  ) => {
    const tex = trackTex(createSensorTagTexture(maxAnisotropy, sensor.xvCode, sensor.deviceCode));
    const mat = trackMat(new THREE.MeshBasicMaterial({ map: tex }));
    const tag = addMesh(
      rootGroup,
      sensor.machinePartId,
      trackGeo(new THREE.PlaneGeometry(0.16, 0.06)),
      mat,
      false,
      sensor.boxId,
      sensor.xvCode,
    );
    tag.position.set(x, y, z);
    tag.rotation.y = rotY;
  };

  const sensorByCode = new Map<string, MachineFieldSensorSpec>(
    MACHINE_FIELD_SENSORS.map((item) => [item.xvCode, item]),
  );
  const s = (code: string) => sensorByCode.get(code)!;
  const g = (code: string) => glandEntryPoints.get(code)!;

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. ZONE 1 CORRUGATED CONDUITS: JB-01 (CLAMPING / TOGGLE / PLUNGER · XV-01..XV-09)
  //    Strictly parallel multi-lane 90° raceway: y = 1.48 .. 1.24 (0.030 m pitch!)
  // ═══════════════════════════════════════════════════════════════════════════
  const jb01Comb = addMesh(
    rootGroup,
    'field_sensors',
    trackGeo(new THREE.BoxGeometry(0.24, 0.055, 0.08)),
    bracketSteelMat,
    false,
    'JB-01',
  );
  jb01Comb.position.set(-4.34, 1.59, 1.14);

  // XV-01 (FC1 — moving): flexible corrugated gorge -> top platen anchor -> parallel lane y = 1.48 -> JB-01
  const xv01Anchor: PipePoint3 = { x: -4.74, y: 3.74, z: 0.34 };
  const xv01Dyn = createDynamicCorrugatedConduit(s('XV-01'), -0.06, 0.08);
  addRigidCorrugatedConduit(
    s('XV-01'),
    [
      xv01Anchor,
      { x: -4.74, y: 3.74, z: 1.14 },
      { x: -4.74, y: 1.48, z: 1.14 },
      { x: g('XV-01').x, y: 1.48, z: 1.14 },
      { x: g('XV-01').x, y: 1.48, z: g('XV-01').z },
      g('XV-01'),
    ],
    false,
  );

  // XV-02 (FC_VER — moving) & XV-03 (FC_DEVER — moving): parallel lanes y = 1.45 & y = 1.42 -> JB-01
  const xv02Anchor: PipePoint3 = { x: -4.4, y: 1.62, z: 1.14 };
  const xv03Anchor: PipePoint3 = { x: -4.28, y: 1.62, z: 1.14 };
  const xv02Dyn = createDynamicCorrugatedConduit(s('XV-02'), 0.14, 0.06);
  const xv03Dyn = createDynamicCorrugatedConduit(s('XV-03'), 0.16, 0.08);
  addRigidCorrugatedConduit(
    s('XV-02'),
    [
      xv02Anchor,
      { x: -4.4, y: 1.45, z: 1.14 },
      { x: g('XV-02').x, y: 1.45, z: 1.14 },
      { x: g('XV-02').x, y: 1.45, z: g('XV-02').z },
      g('XV-02'),
    ],
    false,
  );
  addRigidCorrugatedConduit(
    s('XV-03'),
    [
      xv03Anchor,
      { x: -4.28, y: 1.42, z: 1.14 },
      { x: g('XV-03').x, y: 1.42, z: 1.14 },
      { x: g('XV-03').x, y: 1.42, z: g('XV-03').z },
      g('XV-03'),
    ],
    false,
  );

  // XV-04 (FC2 — stationary): parallel lane y = 1.39 -> JB-01
  addRigidCorrugatedConduit(s('XV-04'), [
    { x: C.fc2SwitchX, y: 1.84, z: 0.994 },
    { x: C.fc2SwitchX, y: 1.54, z: 0.994 },
    { x: C.fc2SwitchX, y: 1.54, z: 1.14 },
    { x: C.fc2SwitchX, y: 1.39, z: 1.14 },
    { x: g('XV-04').x, y: 1.39, z: 1.14 },
    { x: g('XV-04').x, y: 1.39, z: g('XV-04').z },
    g('XV-04'),
  ]);

  // XV-05 (BP03 — stationary 160 Bar pressure switch): parallel vertical drop at x = -4.67 -> lane y = 1.36 -> JB-01
  addRigidCorrugatedConduit(s('XV-05'), [
    { x: -5.58, y: 3.16, z: 0.2 },
    { x: -5.58, y: 3.16, z: 1.14 },
    { x: -4.67, y: 3.16, z: 1.14 },
    { x: -4.67, y: 1.36, z: 1.14 },
    { x: g('XV-05').x, y: 1.36, z: 1.14 },
    { x: g('XV-05').x, y: 1.36, z: g('XV-05').z },
    g('XV-05'),
  ]);
  addSensorMarkerTag(s('XV-05'), -5.58, 3.07, 0.31);

  // XV-06 (X14 — moving with Moving Platen): flexible gorge -> clamping comb -> lane y = 1.33 -> JB-01
  const xv06Anchor: PipePoint3 = { x: -3.28, y: 1.62, z: 0.96 };
  const xv06Dyn = createDynamicCorrugatedConduit(s('XV-06'), 0.22, 0.14);
  addRigidCorrugatedConduit(
    s('XV-06'),
    [
      xv06Anchor,
      { x: -3.28, y: 1.62, z: 1.14 },
      { x: -3.28, y: 1.33, z: 1.14 },
      { x: g('XV-06').x, y: 1.33, z: 1.14 },
      { x: g('XV-06').x, y: 1.33, z: g('XV-06').z },
      g('XV-06'),
    ],
    false,
  );

  // XV-07 (LS1/LS3 — Front Safety Door): drops immediately to lane y = 1.30 so it stays parallel below XV-06 with zero crossing
  addRigidCorrugatedConduit(
    s('XV-07'),
    [
      { x: -0.02, y: 1.6, z: 1.27 },
      { x: -0.02, y: 1.3, z: 1.27 },
      { x: -0.02, y: 1.3, z: 1.17 },
      { x: g('XV-07').x, y: 1.3, z: 1.17 },
      { x: g('XV-07').x, y: 1.3, z: g('XV-07').z },
      g('XV-07'),
    ],
    true,
    0.115,
  );
  addSensorMarkerTag(s('XV-07'), -0.02, 1.56, 1.325);

  // XV-08 (LS2/LS4 — Rear Safety Door): rear rail z = -1.16 -> cross under deck at y = 1.27 -> JB-01
  addRigidCorrugatedConduit(s('XV-08'), [
    { x: -0.02, y: 1.6, z: -1.27 },
    { x: -0.02, y: 1.45, z: -1.27 },
    { x: -0.02, y: 1.45, z: -1.16 },
    { x: -4.08, y: 1.45, z: -1.16 },
    { x: -4.08, y: 1.27, z: -1.16 },
    { x: -4.08, y: 1.27, z: g('XV-08').z },
    { x: g('XV-08').x, y: 1.27, z: g('XV-08').z },
    g('XV-08'),
  ]);
  addSensorMarkerTag(s('XV-08'), -0.02, 1.56, -1.325, Math.PI);

  // XV-09 (AD1 Clamping Linear Potentiometer): lane y = 1.24 -> JB-01
  addRigidCorrugatedConduit(s('XV-09'), [
    { x: -4.375, y: 1.66, z: 0.94 },
    { x: -4.375, y: 1.54, z: 0.94 },
    { x: -4.375, y: 1.54, z: 1.17 },
    { x: -4.375, y: 1.24, z: 1.17 },
    { x: g('XV-09').x, y: 1.24, z: 1.17 },
    { x: g('XV-09').x, y: 1.24, z: g('XV-09').z },
    g('XV-09'),
  ]);
  addSensorMarkerTag(s('XV-09'), -4.38, 1.84, 1.0);

  // Multi-conduit steel comb clips securing the JB-01 parallel bundle
  for (const cx of [-4.67, -3.65, -2.1, -0.75]) {
    addConduitTrayClip(cx, 1.36, 1.155, 'JB-01');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. ZONE 2 CORRUGATED CONDUITS: JB-02 (INJECTION / RÉGLETTES / MOTOR · XV-11..XV-16)
  // ═══════════════════════════════════════════════════════════════════════════
  // Upper steel bulkhead comb bracket directly above JB-02 aligning moving conduits cleanly 90° into top M20 glands
  const jb02UpperComb = addMesh(
    rootGroup,
    'field_sensors',
    trackGeo(new THREE.BoxGeometry(0.42, 0.045, 0.068)),
    bracketSteelMat,
    false,
    'JB-02',
  );
  jb02UpperComb.position.set(5.88, 2.48, 1.072);

  // XV-11 (FC_INJ), XV-12 (FC_DOS), XV-15 (B5): moving flexible black gorge -> upper comb -> vertical 90° drop into JB-02
  const xv11CombAnchor: PipePoint3 = { x: g('XV-11').x, y: 2.48, z: 1.072 };
  const xv12CombAnchor: PipePoint3 = { x: g('XV-12').x, y: 2.48, z: 1.072 };
  const xv15CombAnchor: PipePoint3 = { x: g('XV-15').x, y: 2.48, z: 1.072 };

  const xv11Dyn = createDynamicCorrugatedConduit(s('XV-11'), 0.2, 0.14);
  const xv12Dyn = createDynamicCorrugatedConduit(s('XV-12'), 0.24, 0.17);
  const xv15Dyn = createDynamicCorrugatedConduit(s('XV-15'), 0.18, 0.14);

  addRigidCorrugatedConduit(s('XV-11'), [xv11CombAnchor, g('XV-11')], false);
  addRigidCorrugatedConduit(s('XV-12'), [xv12CombAnchor, g('XV-12')], false);
  addRigidCorrugatedConduit(s('XV-15'), [xv15CombAnchor, g('XV-15')], false);

  // Bottom stationary parallel lanes (y = 1.65, 1.61, 1.57) entering JB-02 bottom M20 glands (y = 1.726) straight UP (+Y)
  // XV-16 (AD2)
  addRigidCorrugatedConduit(s('XV-16'), [
    { x: 5.42, y: 1.76, z: 0.94 },
    { x: 5.42, y: 1.65, z: 0.94 },
    { x: 5.42, y: 1.65, z: 1.13 },
    { x: g('XV-16').x, y: 1.65, z: 1.13 },
    { x: g('XV-16').x, y: 1.65, z: g('XV-16').z },
    g('XV-16'),
  ]);
  addSensorMarkerTag(s('XV-16'), 5.36, 1.92, 1.0);

  // XV-13 (X06 BUSE AV)
  addRigidCorrugatedConduit(s('XV-13'), [
    { x: INJ_C.fcBuseAvWorldX, y: 1.73, z: 0.96 },
    { x: INJ_C.fcBuseAvWorldX, y: 1.61, z: 0.96 },
    { x: INJ_C.fcBuseAvWorldX, y: 1.61, z: 1.13 },
    { x: g('XV-13').x, y: 1.61, z: 1.13 },
    { x: g('XV-13').x, y: 1.61, z: g('XV-13').z },
    g('XV-13'),
  ]);

  // XV-14 (X07 BUSE AR)
  addRigidCorrugatedConduit(s('XV-14'), [
    { x: INJ_C.fcBuseArWorldX, y: 1.73, z: 0.96 },
    { x: INJ_C.fcBuseArWorldX, y: 1.57, z: 0.96 },
    { x: INJ_C.fcBuseArWorldX, y: 1.57, z: 1.13 },
    { x: g('XV-14').x, y: 1.57, z: 1.13 },
    { x: g('XV-14').x, y: 1.57, z: g('XV-14').z },
    g('XV-14'),
  ]);

  for (const cx of [4.15, 4.95, 5.55]) {
    addConduitTrayClip(cx, 1.61, 1.13, 'JB-02');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. ZONE 3 CORRUGATED CONDUITS: JB-03 (HYDRAULIC / LUBE / TANK · XV-21..XV-27)
  //    Strictly parallel lower tray lanes (y = 0.47, 0.44, 0.41) entering JB-03
  //    bottom M20 glands (y = 0.506) straight UP (+Y) with zero crossover!
  // ═══════════════════════════════════════════════════════════════════════════
  // XV-21 (X10 Lube Oil Level)
  addRigidCorrugatedConduit(s('XV-21'), [
    { x: -3.38, y: 0.68, z: 0.64 },
    { x: -3.38, y: 0.47, z: 0.64 },
    { x: -3.38, y: 0.47, z: 1.13 },
    { x: g('XV-21').x, y: 0.47, z: 1.13 },
    { x: g('XV-21').x, y: 0.47, z: g('XV-21').z },
    g('XV-21'),
  ]);

  // XV-22 (X11 Lube Pressure)
  addRigidCorrugatedConduit(s('XV-22'), [
    { x: -3.26, y: 0.68, z: 0.64 },
    { x: -3.26, y: 0.44, z: 0.64 },
    { x: -3.26, y: 0.44, z: 1.13 },
    { x: g('XV-22').x, y: 0.44, z: 1.13 },
    { x: g('XV-22').x, y: 0.44, z: g('XV-22').z },
    g('XV-22'),
  ]);
  addSensorMarkerTag(s('XV-21'), -3.45, 1.16, 0.72);
  addSensorMarkerTag(s('XV-22'), -3.22, 1.16, 0.72);

  // XV-23 (BP01/BP02 Manifold Pressure Switches)
  addRigidCorrugatedConduit(s('XV-23'), [
    { x: -1.65, y: 1.33, z: 0.96 },
    { x: -1.65, y: 1.33, z: 0.84 },
    { x: -1.65, y: 0.41, z: 0.84 },
    { x: -1.65, y: 0.41, z: 1.13 },
    { x: g('XV-23').x, y: 0.41, z: 1.13 },
    { x: g('XV-23').x, y: 0.41, z: g('XV-23').z },
    g('XV-23'),
  ]);
  addSensorMarkerTag(s('XV-23'), -1.65, 1.44, 1.02);

  // XV-24 (PRS 0-10V Pressure Transducer on Manifold)
  addRigidCorrugatedConduit(s('XV-24'), [
    { x: -2.69, y: 1.36, z: 1.02 },
    { x: -2.69, y: 1.36, z: 0.88 },
    { x: -2.69, y: 0.41, z: 0.88 },
    { x: -2.69, y: 0.41, z: 1.16 },
    { x: g('XV-24').x, y: 0.41, z: 1.16 },
    { x: g('XV-24').x, y: 0.41, z: g('XV-24').z },
    g('XV-24'),
  ]);
  addSensorMarkerTag(s('XV-24'), -2.69, 1.48, 1.08);

  // XV-25 (FC_ASP Suction Valve SOLDO SB01200-2)
  addRigidCorrugatedConduit(s('XV-25'), [
    { x: 2.71, y: 1.1, z: 0.21 },
    { x: 2.71, y: 0.47, z: 0.21 },
    { x: 2.71, y: 0.47, z: 1.13 },
    { x: g('XV-25').x, y: 0.47, z: 1.13 },
    { x: g('XV-25').x, y: 0.47, z: g('XV-25').z },
    g('XV-25'),
  ]);
  addSensorMarkerTag(s('XV-25'), 2.71, 1.3, 0.24);

  // XV-26 (SG-127 Tank Level & Temp Switch)
  addRigidCorrugatedConduit(s('XV-26'), [
    { x: 5.27, y: 1.04, z: 1.05 },
    { x: 5.27, y: 0.44, z: 1.05 },
    { x: 5.27, y: 0.44, z: 1.16 },
    { x: g('XV-26').x, y: 0.44, z: 1.16 },
    { x: g('XV-26').x, y: 0.44, z: g('XV-26').z },
    g('XV-26'),
  ]);
  addSensorMarkerTag(s('XV-26'), 5.27, 1.24, 1.1);

  // XV-27 (FC_FILT Return Filter Colmatage Switch)
  addRigidCorrugatedConduit(s('XV-27'), [
    { x: 5.6, y: 1.09, z: 1.19 },
    { x: 5.6, y: 0.41, z: 1.19 },
    { x: g('XV-27').x, y: 0.41, z: 1.19 },
    { x: g('XV-27').x, y: 0.41, z: g('XV-27').z },
    g('XV-27'),
  ]);
  addSensorMarkerTag(s('XV-27'), 5.6, 1.25, 1.22);

  for (const cx of [-2.4, -0.95, 1.45, 3.45, 4.75]) {
    addConduitTrayClip(cx, 0.44, 1.15, 'JB-03');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5B. ZONE 4 THERMAL PROBES (`SONDES THERMIQUES`): JB-04 (XV-31, XV-32, XV-33)
  //     - XV-31: Oil Tank DIN Form B Spherical Head -> Black Corrugated Gorge -> JB-04
  //     - XV-32: Moving Mold Wzp-291 Threaded Probe (K4) -> Dynamic Braided Stainless Wire -> JB-04
  //     - XV-33: Fixed Mold Wzp-291 Threaded Probe (K5) -> Parallel 90° Braided Stainless Wire -> JB-04
  // ═══════════════════════════════════════════════════════════════════════════
  // Fixed Platen upper shoulder comb bracket guiding K4 & K5 braided mold cables outside Fixed Platen
  const moldProbeComb = addMesh(
    rootGroup,
    'field_sensors',
    trackGeo(new THREE.BoxGeometry(0.16, 0.045, 0.065)),
    bracketSteelMat,
    false,
    'JB-04',
  );
  moldProbeComb.position.set(0.02, 3.63, 1.09);

  const moldDropClip = addMesh(
    rootGroup,
    'field_sensors',
    trackGeo(new THREE.BoxGeometry(0.1, 0.04, 0.085)),
    clipDarkMat,
    false,
    'JB-04',
  );
  moldDropClip.position.set(0.66, 2.35, 1.215);

  // XV-31 (Oil Tank PT100 Immersion Probe — DIN Form B Spherical Head side M20 exit at (2.975, 0.98, 1.075))
  addRigidCorrugatedConduit(s('XV-31'), [
    { x: 2.975, y: 0.98, z: 1.075 },
    { x: 2.86, y: 0.98, z: 1.075 },
    { x: 2.86, y: 0.5, z: 1.075 },
    { x: 2.86, y: 0.5, z: 1.15 },
    { x: g('XV-31').x, y: 0.5, z: 1.15 },
    { x: g('XV-31').x, y: 0.5, z: g('XV-31').z },
    g('XV-31'),
  ]);
  addSensorMarkerTag(s('XV-31'), 3.05, 1.095, 1.12);

  // XV-32 (Moving Mold Wzp-291 K4 Probe): live dynamic braided stainless wire -> comb -> 90° parallel lane -> JB-04
  const xv32CombAnchor: PipePoint3 = { x: 0.02, y: 3.63, z: 1.09 };
  const xv32Dyn = createDynamicCorrugatedConduit(
    s('XV-32'),
    -0.1,
    0.22,
    false,
    0.0085,
    getBraidedProbeMat(s('XV-32').conduitMarker.colorHex),
  );
  addRigidBraidedProbeLead(
    s('XV-32'),
    [
      xv32CombAnchor,
      { x: 0.64, y: 3.63, z: 1.09 },
      { x: 0.64, y: 3.63, z: 1.23 },
      { x: 0.64, y: 0.49, z: 1.23 },
      { x: 0.64, y: 0.49, z: g('XV-32').z },
      { x: g('XV-32').x, y: 0.49, z: g('XV-32').z },
      g('XV-32'),
    ],
    false,
  );

  // XV-33 (Fixed Mold Wzp-291 K5 Probe): exits front-upper spring -> clears tie-bar (z=0.92) -> parallel 90° braided lead -> JB-04
  addRigidBraidedProbeLead(s('XV-33'), [
    { x: -0.34, y: 3.2, z: 0.725 },
    { x: -0.34, y: 3.2, z: 0.92 },
    { x: -0.34, y: 3.6, z: 0.92 },
    { x: -0.34, y: 3.6, z: 1.09 },
    { x: 0.68, y: 3.6, z: 1.09 },
    { x: 0.68, y: 3.6, z: 1.21 },
    { x: 0.68, y: 0.51, z: 1.21 },
    { x: 0.68, y: 0.51, z: g('XV-33').z },
    { x: g('XV-33').x, y: 0.51, z: g('XV-33').z },
    g('XV-33'),
  ]);
  addSensorMarkerTag(s('XV-33'), -0.34, 3.285, 0.72);

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. ARMORED MAIN MULTI-CORE TRUNK CABLES (JB-01..JB-04 -> ARMOIRE)
  // ═══════════════════════════════════════════════════════════════════════════
  const jb01 = MACHINE_JUNCTION_BOXES[0];
  const jb02 = MACHINE_JUNCTION_BOXES[1];
  const jb03 = MACHINE_JUNCTION_BOXES[2];
  const jb04 = MACHINE_JUNCTION_BOXES[3];

  // JB-01 Trunk Cable (20-core shielded)
  addRigidTubePath(
    'field_sensors',
    [
      { x: jb01.worldPosition.x + jb01.dimensions.w * 0.36, y: jb01.worldPosition.y - jb01.dimensions.h * 0.5 - 0.04, z: jb01.worldPosition.z - 0.02 },
      { x: jb01.worldPosition.x + jb01.dimensions.w * 0.36, y: 0.35, z: jb01.worldPosition.z - 0.02 },
      { x: jb01.worldPosition.x + jb01.dimensions.w * 0.36, y: 0.35, z: 1.19 },
      { x: -6.12, y: 0.35, z: 1.19 },
    ],
    0.017,
    trunkJacketMat,
    0.05,
    'JB-01',
  );

  // JB-03 Trunk Cable (16-core shielded)
  addRigidTubePath(
    'field_sensors',
    [
      { x: jb03.worldPosition.x + jb03.dimensions.w * 0.36, y: jb03.worldPosition.y - jb03.dimensions.h * 0.5 - 0.04, z: jb03.worldPosition.z - 0.02 },
      { x: jb03.worldPosition.x + jb03.dimensions.w * 0.36, y: 0.31, z: jb03.worldPosition.z - 0.02 },
      { x: jb03.worldPosition.x + jb03.dimensions.w * 0.36, y: 0.31, z: 1.19 },
      { x: -6.12, y: 0.31, z: 1.19 },
    ],
    0.016,
    trunkJacketMat,
    0.05,
    'JB-03',
  );

  // JB-02 Trunk Cable (14-core shielded descending right stanchion -> lower plinth bus -> Armoire)
  addRigidTubePath(
    'field_sensors',
    [
      { x: jb02.worldPosition.x - jb02.dimensions.w * 0.32, y: jb02.worldPosition.y - jb02.dimensions.h * 0.5 - 0.04, z: jb02.worldPosition.z - 0.02 },
      { x: jb02.worldPosition.x - jb02.dimensions.w * 0.32, y: 1.48, z: jb02.worldPosition.z - 0.02 },
      { x: 6.08, y: 1.48, z: jb02.worldPosition.z - 0.02 },
      { x: 6.08, y: 0.27, z: jb02.worldPosition.z - 0.02 },
      { x: 6.08, y: 0.27, z: 1.19 },
      { x: -6.12, y: 0.27, z: 1.19 },
    ],
    0.015,
    trunkJacketMat,
    0.05,
    'JB-02',
  );

  // JB-04 Thermal Compensation Trunk Cable (8-core shielded -> lower plinth bus y=0.23 -> Armoire)
  addRigidTubePath(
    'field_sensors',
    [
      { x: jb04.worldPosition.x + jb04.dimensions.w * 0.36, y: jb04.worldPosition.y - jb04.dimensions.h * 0.5 - 0.04, z: jb04.worldPosition.z - 0.02 },
      { x: jb04.worldPosition.x + jb04.dimensions.w * 0.36, y: 0.23, z: jb04.worldPosition.z - 0.02 },
      { x: jb04.worldPosition.x + jb04.dimensions.w * 0.36, y: 0.23, z: 1.19 },
      { x: -6.12, y: 0.23, z: 1.19 },
    ],
    0.014,
    trunkJacketMat,
    0.05,
    'JB-04',
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. LIVE FRAME UPDATE (MOVING CORRUGATED GORGE + LIVE TERMINAL LEDs)
  // ═══════════════════════════════════════════════════════════════════════════
  const update = (kin: MachineSensorHarnessKinematics) => {
    const {
      plungerShiftX,
      movingPlatenX,
      fc1SwitchWorldX,
      carriageShiftX,
      screwShiftX,
      fcDosLocalX,
      snapshot,
    } = kin;

    // XV-01 (FC1 inverted ZCP21 — top gland at y = 3.155)
    xv01Dyn.updateEndpoints(
      { x: fc1SwitchWorldX, y: 3.155, z: 0.34 },
      xv01Anchor,
      { x: -0.25, y: 0.95, z: 0.15 },
      { x: 0.8, y: 0.4, z: 0 },
    );

    // XV-02 (FC_VER) & XV-03 (FC_DEVER)
    xv02Dyn.updateEndpoints(
      { x: C.fcVerLocalX + plungerShiftX, y: 2.465, z: 1.054 },
      xv02Anchor,
      { x: 0, y: -1, z: 0.1 },
      { x: -0.15, y: 0.98, z: 0 },
    );
    xv03Dyn.updateEndpoints(
      { x: C.fcDeverLocalX + plungerShiftX, y: 2.465, z: 1.054 },
      xv03Anchor,
      { x: 0, y: -1, z: 0.1 },
      { x: 0.15, y: 0.98, z: 0 },
    );

    // XV-06 (X14 Ejector Rear switch riding on Moving Platen)
    xv06Dyn.updateEndpoints(
      { x: movingPlatenX - 0.54, y: 2.46, z: 0.28 },
      xv06Anchor,
      { x: 0, y: -1, z: 0.25 },
      { x: 0.2, y: 0.95, z: -0.2 },
    );

    // XV-11 (FC_INJ on Screw Réglette)
    xv11Dyn.updateEndpoints(
      { x: INJ_C.fcInjLocalX + carriageShiftX, y: 3.11, z: 0.72 },
      xv11CombAnchor,
      { x: 0.2, y: -0.95, z: 0.18 },
      { x: -0.1, y: 0.98, z: 0 },
    );

    // XV-12 (FC_DOS on Adjustable Saddle)
    xv12Dyn.updateEndpoints(
      { x: fcDosLocalX + carriageShiftX, y: 3.11, z: 0.72 },
      xv12CombAnchor,
      { x: 0.25, y: -0.95, z: 0.18 },
      { x: -0.1, y: 0.98, z: 0 },
    );

    // XV-15 (B5 Inductive RPM Probe on Rear Radial Motor Sled)
    xv15Dyn.updateEndpoints(
      { x: 6.08 + carriageShiftX + screwShiftX, y: 2.95, z: 0.0 },
      xv15CombAnchor,
      { x: 0.15, y: 0.55, z: 0.8 },
      { x: 0.05, y: 0.98, z: -0.1 },
    );

    // XV-32 (K4 Moving Mold Wzp-291 Braided Thermal Lead tracking movingPlatenX)
    xv32Dyn.updateEndpoints(
      { x: movingPlatenX + 0.6, y: 3.2, z: 0.725 },
      xv32CombAnchor,
      { x: 0.15, y: 0.12, z: 1.0 },
      { x: -0.92, y: -0.1, z: -0.35 },
    );

    // Sync Live Terminal Status LEDs inside JB-01 .. JB-04
    for (const sensor of MACHINE_FIELD_SENSORS) {
      const ledMat = boxTerminalLedMats.get(sensor.xvCode);
      if (!ledMat) continue;
      const active = isFieldSensorLiveActive(sensor, snapshot);
      if (active) {
        const hex =
          sensor.contactType === 'NC'
            ? 0x22c55e
            : sensor.contactType === 'ANALOG_0_10V'
              ? 0x34d399
              : 0x38bdf8;
        ledMat.color.setHex(hex);
        ledMat.emissive.setHex(hex);
        ledMat.emissiveIntensity = 1.4;
      } else {
        ledMat.color.setHex(0x334155);
        ledMat.emissive.setHex(0x000000);
        ledMat.emissiveIntensity = 0;
      }
    }
  };

  const dispose = () => {
    for (const gGeo of geometries) gGeo.dispose();
    for (const mMat of materials) mMat.dispose();
    for (const tTex of textures) tTex.dispose();
    geometries.clear();
    materials.clear();
    textures.clear();
  };

  return {
    rootGroup,
    interactables,
    partMaterials,
    update,
    dispose,
  };
}
