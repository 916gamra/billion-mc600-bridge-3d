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

interface DynamicWireInstance {
  updateEndpoints: (
    start: PipePoint3,
    end: PipePoint3,
    startDir: PipePoint3,
    endDir: PipePoint3,
  ) => void;
}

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
  ctx.fillText(`${box.id}  ·  ${firstXv}..${lastXv}`, 32, 38);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 17px monospace';
  const zoneTag =
    box.id === 'JB-01'
      ? 'FERMETURE / PLONGEUR / PORTES'
      : box.id === 'JB-02'
        ? 'INJECTION / RÉGLETTES / B5'
        : 'HYDRAULIQUE / GRAISSAGE / FILTRE';
  ctx.fillText(`${zoneTag} (IN/OUT)`, 32, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Generates a crisp DIN-rail terminal numbering & IN/OUT sorting strip mounted inside each IP65 box,
 * matching the KDM Steel / Idis India / LSP terminal-block reference photos.
 */
function createTerminalStripLabelTexture(
  maxAniso: number,
  sensors: readonly MachineFieldSensorSpec[],
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 1024, 192);

  // Left & Right Green/Yellow PE clamp stripes
  const peW = 48;
  for (const px of [0, 1024 - peW]) {
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(px, 0, peW, 192);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(px + 12, 0, peW - 24, 192);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 22px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PE', px + peW * 0.5, 96);
  }

  const usableW = 1024 - peW * 2;
  const slotW = usableW / Math.max(1, sensors.length);

  sensors.forEach((s, idx) => {
    const x0 = peW + idx * slotW;
    const midX = x0 + slotW * 0.5;

    // Alternating subtle column separator
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.strokeRect(x0, 2, slotW, 188);

    // Top row: XV-xx bold tag + device code
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x0 + 2, 2, slotW - 4, 58);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${sensors.length > 7 ? 20 : 24}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.xvCode, midX, 22);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 ${sensors.length > 7 ? 14 : 16}px monospace`;
    ctx.fillText(s.deviceCode.slice(0, 7), midX, 46);

    // Split bottom half into LEFT = IN (Amber) and RIGHT = OUT (Cyan/Rose/Emerald)
    const halfW = (slotW - 4) * 0.5;

    // IN terminal block (Amber header + white number)
    ctx.fillStyle = s.wireIn.colorHex;
    ctx.fillRect(x0 + 2, 64, halfW - 1, 56);
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 ${sensors.length > 7 ? 16 : 19}px monospace`;
    ctx.fillText('IN', x0 + 2 + halfW * 0.5, 92);

    // OUT terminal block
    ctx.fillStyle = s.wireOut.colorHex;
    ctx.fillRect(x0 + 2 + halfW + 1, 64, halfW - 1, 56);
    ctx.fillStyle = '#0f172a';
    ctx.fillText('OUT', x0 + 2 + halfW * 1.5, 92);

    // Bottom terminal codes (e.g. B01-I / B01-O)
    ctx.fillStyle = '#1e293b';
    ctx.font = `700 ${sensors.length > 7 ? 13 : 15}px monospace`;
    ctx.fillText(s.wireIn.sensorPin.split(' ')[0], x0 + 2 + halfW * 0.5, 152);
    ctx.fillText(s.wireOut.sensorPin.split(' ')[0], x0 + 2 + halfW * 1.5, 152);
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
 * Builds the 3 Exterior IP65 Terminal Junction Boxes (`JB-01`, `JB-02`, `JB-03`),
 * internal DIN-rail `IN`/`OUT` sorted terminal blocks, M20 Cable Glands (`Presse-étoupes`),
 * armored trunk cables to the Armoire, and physically routed 2-wire (`IN` + `OUT`) harnesses
 * for all 22 machine field sensors (`XV-01` .. `XV-27`).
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

  // --- Shared Authentic Industrial IP65 Junction Box & Cable Materials ---
  const boxGreyMat = registerMat('field_sensors', {
    color: 0xd1d7df, // Authentic RAL 7035 industrial light grey ABS/PC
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
    color: 0xd4c78a, // Authentic yellow-chromated galvanized steel DIN rail (Idis photo)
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

  // Smoked translucent polycarbonate hinged cover (LSP Global reference photo)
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

  // Strict IN vs OUT conductor materials (unregistered from generic highlight so wire color coding stays 100% clear)
  const wireInMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(SENSOR_WIRE_COLORS.inHex),
      roughness: 0.42,
      metalness: 0.14,
    }),
  );
  const wireOutSignalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(SENSOR_WIRE_COLORS.outHex),
      roughness: 0.42,
      metalness: 0.14,
    }),
  );
  const wireOutSafetyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(SENSOR_WIRE_COLORS.safetyOutHex),
      roughness: 0.42,
      metalness: 0.14,
    }),
  );
  const wireOutAnalogMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(SENSOR_WIRE_COLORS.analogOutHex),
      roughness: 0.42,
      metalness: 0.14,
    }),
  );

  const getOutMat = (sensor: MachineFieldSensorSpec): THREE.Material => {
    if (sensor.contactType === 'NC') return wireOutSafetyMat;
    if (sensor.contactType === 'ANALOG_0_10V') return wireOutAnalogMat;
    return wireOutSignalMat;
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
  const clipGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.026, 0.044));

  // Map storing exact world entry coordinates for each sensor's M20 cable gland on its Junction Box
  const glandEntryPoints = new Map<string, PipePoint3>();
  // Map storing live LED materials inside each Junction Box (one per XV-xx sensor)
  const boxTerminalLedMats = new Map<string, THREE.MeshStandardMaterial>();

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

    // 1A. Structural Chassis Mounting Bracket / Stanchion (zero floating!)
    if (box.id === 'JB-01') {
      // Heavy steel backing plate bridging from left framePillar (-4.45) across JB-01 behind the box
      const plate = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.BoxGeometry(w + 0.14, h + 0.12, 0.028)),
        bracketSteelMat,
        true,
        box.id,
      );
      plate.position.set(-0.04, 0, -d * 0.5 - 0.016);

      // Vertical tie-bar up to topDeck (y = 1.38) & down to subPlinth (y = 0.42)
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
      // Twin sturdy steel stanchions bolted directly down onto right topDeck (y = 1.56)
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
    } else {
      // JB-03 mounted flush on front face of centerPillar (z = 1.09) with steel stand-off backing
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

    // 1B. Hollow Molded IP65 Enclosure Shell (Back wall + 4 perimeter walls so interior DIN rail is 100% visible)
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

    // 4 External wall-mounting lugs (matching LSP Global reference photo)
    const lugGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.045, 0.02));
    for (const sx of [-1, 1]) {
      for (const sy of [-0.34, 0.34]) {
        const lug = addMesh(boxGroup, 'field_sensors', lugGeo, boxGreyMat, false, box.id);
        lug.position.set(sx * (w * 0.5 + 0.022), sy * h, -d * 0.5 + 0.015);
      }
    }

    // 4 Corner screw bosses + black rubber lid gasket perimeter
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const boss = addMesh(boxGroup, 'field_sensors', cornerBossGeo, boxGreyMat, false, box.id);
        boss.position.set(sx * (w * 0.5 - 0.032), sy * (h * 0.5 - 0.032), -0.005);

        const cScrew = addMesh(boxGroup, 'field_sensors', screwHeadGeo, screwMetalMat, false, box.id);
        cScrew.position.set(sx * (w * 0.5 - 0.032), sy * (h * 0.5 - 0.032), d * 0.5 + 0.008);
      }
    }

    // Dark EPDM rubber gasket lip around front rim
    const gasketHGeo = trackGeo(new THREE.BoxGeometry(w - 0.016, 0.009, 0.009));
    const gasketVGeo = trackGeo(new THREE.BoxGeometry(0.009, h - 0.016, 0.009));
    for (const sy of [-1, 1]) {
      const g = addMesh(boxGroup, 'field_sensors', gasketHGeo, gasketMat, false, box.id);
      g.position.set(0, sy * (h * 0.5 - 0.014), d * 0.5);
    }
    for (const sx of [-1, 1]) {
      const g = addMesh(boxGroup, 'field_sensors', gasketVGeo, gasketMat, false, box.id);
      g.position.set(sx * (w * 0.5 - 0.014), 0, d * 0.5);
    }

    // Twin left hinges & right IP65 snap-latches (matching LSP Global reference)
    const hingeGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.055, 0.032));
    for (const sy of [-0.26, 0.26]) {
      const hinge = addMesh(boxGroup, 'field_sensors', hingeGeo, boxGreyMat, false, box.id);
      hinge.position.set(-w * 0.5 - 0.01, sy * h, d * 0.35);

      const latch = addMesh(boxGroup, 'field_sensors', hingeGeo, glandGreyMat, false, box.id);
      latch.position.set(w * 0.5 + 0.01, sy * h, d * 0.38);
    }

    // 1C. Interior 35mm Galvanized DIN Rail + Modular Grey Terminal Blocks + Green/Yellow PE Clamps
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

    // Left & Right Green/Yellow PE End Clamps (KDM Steel reference)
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

    // Modular grey screw terminal blocks (2 per sensor: IN + OUT) across the DIN rail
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

      // IN terminal block + top/bottom clamping screws + internal amber stub wire
      const inBlock = addMesh(boxGroup, 'field_sensors', termGeo, terminalBlockMat, false, box.id, sensor.xvCode);
      inBlock.position.set(inX, -0.01, tz);

      // OUT terminal block + top/bottom clamping screws + internal signal stub wire
      const outBlock = addMesh(boxGroup, 'field_sensors', termGeo, terminalBlockMat, false, box.id, sensor.xvCode);
      outBlock.position.set(outX, -0.01, tz);

      for (const tx of [inX, outX]) {
        for (const sy of [-0.034, 0.016]) {
          const scr = addMesh(boxGroup, 'field_sensors', screwHeadGeo, screwMetalMat, false, box.id, sensor.xvCode);
          scr.position.set(tx, sy, tz + 0.028);
        }
      }

      // Color-coded internal jumper stubs visibly linking each M20 cable gland to its IN & OUT terminal screws!
      const isTopGland =
        box.id === 'JB-01' ||
        sensor.xvCode === 'XV-11' ||
        sensor.xvCode === 'XV-12' ||
        sensor.xvCode === 'XV-15';
      const stubH = h * 0.5 - 0.08;
      const stubCenterY = isTopGland ? 0.045 + stubH * 0.5 : -0.065 - stubH * 0.5;
      const inStub = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.CylinderGeometry(0.0038, 0.0038, stubH, 6)),
        wireInMat,
        false,
        box.id,
        sensor.xvCode,
      );
      inStub.position.set(inX, stubCenterY, tz - 0.008);

      const outStub = addMesh(
        boxGroup,
        'field_sensors',
        trackGeo(new THREE.CylinderGeometry(0.0038, 0.0038, stubH, 6)),
        getOutMat(sensor),
        false,
        box.id,
        sensor.xvCode,
      );
      outStub.position.set(outX, stubCenterY, tz - 0.008);

      // Live terminal status LED above each sensor's OUT terminal block (visible through transparent lid!)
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

    // Crisp IN/OUT Terminal Numbering Plaque directly above the DIN rail inside the transparent lid
    const stripTex = trackTex(createTerminalStripLabelTexture(maxAnisotropy, sensors));
    const stripMat = trackMat(new THREE.MeshBasicMaterial({ map: stripTex }));
    const stripPlane = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.PlaneGeometry(innerW, 0.115)),
      stripMat,
      false,
      box.id,
    );
    stripPlane.position.set(0, 0.125, -d * 0.5 + wallT + 0.045);

    // External Top Header Identification Plaque mounted on the FRONT upper bezel (proud of top M20 glands!)
    const headerTex = trackTex(createJunctionBoxHeaderTexture(maxAnisotropy, box, sensors));
    const headerMat = trackMat(new THREE.MeshBasicMaterial({ map: headerTex }));
    const headerZ = d * 0.5 + 0.016;
    const headerPlate = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.BoxGeometry(w * 0.96, 0.086, 0.012)),
      bracketSteelMat,
      false,
      box.id,
    );
    headerPlate.position.set(0, h * 0.5 + 0.042, headerZ);

    const headerFace = addMesh(
      boxGroup,
      'field_sensors',
      trackGeo(new THREE.PlaneGeometry(w * 0.94, 0.078)),
      headerMat,
      false,
      box.id,
    );
    headerFace.position.set(0, h * 0.5 + 0.042, headerZ + 0.008);

    // 1D. Hinged Transparent Polycarbonate Cover (LSP Global reference — allows live visual inspection!)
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

    // 1E. Row of M20 Industrial Cable Glands (Presse-étoupes) along top/bottom edges matching sensor elevation
    //   - JB-01: all 9 sensors arrive from clamping unit above -> TOP M20 glands (behind front header bezel)
    //   - JB-02: XV-11/12/15 arrive from above -> TOP M20 glands; XV-13/14/16 arrive from deck below -> BOTTOM M20 glands
    //   - JB-03: all 7 sensors arrive along lower hydraulic/lube rail -> BOTTOM M20 glands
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

      // Record exact world coordinate at the mouth of this sensor's M20 cable gland
      glandEntryPoints.set(sensor.xvCode, {
        x: x + gx,
        y: y + wallY + signY * 0.044,
        z: z + gz,
      });
    });

    // 1F. Large M32 Main Armored Trunk Cable Gland exiting bottom-left/bottom-right toward the Armoire
    const trunkGlandX = box.id === 'JB-02' ? -w * 0.32 : w * 0.36;
    const trunkGlandHex = addMesh(boxGroup, 'field_sensors', trunkGlandHexGeo, clipDarkMat, false, box.id);
    trunkGlandHex.position.set(trunkGlandX, -h * 0.5 - 0.012, -0.02);
    const trunkGlandDome = addMesh(boxGroup, 'field_sensors', trunkGlandDomeGeo, clipDarkMat, false, box.id);
    trunkGlandDome.position.set(trunkGlandX, -h * 0.5 - 0.042, -0.02);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. ORGANIZED 90° WIRE ROUTING & LIVE-FLEXING TWIN-CONDUCTOR HELPERS
  // ═══════════════════════════════════════════════════════════════════════════
  const addRigidWirePath = (
    partId: MachinePartId,
    waypoints: readonly PipePoint3[],
    radius: number,
    mat: THREE.Material,
    bendRadius = 0.032,
    boxId?: JunctionBoxId,
    xvCode?: string,
  ) => {
    const poly = buildFilleted90PipePolyline(waypoints, bendRadius, 4);
    const vecs = poly.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const curvePath = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < vecs.length - 1; i++) {
      if (vecs[i].distanceTo(vecs[i + 1]) > 1e-4) {
        curvePath.add(new THREE.LineCurve3(vecs[i], vecs[i + 1]));
      }
    }
    const segs = Math.max(16, vecs.length * 3);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curvePath, segs, radius, 6, false));
    addMesh(rootGroup, partId, tubeGeo, mat, false, boxId, xvCode);
  };

  /**
   * Routes a strictly parallel 2-wire pair (`IN` amber + `OUT` signal/safety/analog)
   * along identical 90° orthogonal waypoints separated by a clean physical pair offset!
   */
  const addRigidTwinSensorCable = (
    sensor: MachineFieldSensorSpec,
    centerWaypoints: readonly PipePoint3[],
    offsetVec: PipePoint3 = { x: 0.011, y: 0, z: 0.008 },
    radius = 0.0065,
  ) => {
    const inPts = centerWaypoints.map((p) => ({
      x: p.x - offsetVec.x * 0.5,
      y: p.y - offsetVec.y * 0.5,
      z: p.z - offsetVec.z * 0.5,
    }));
    const outPts = centerWaypoints.map((p) => ({
      x: p.x + offsetVec.x * 0.5,
      y: p.y + offsetVec.y * 0.5,
      z: p.z + offsetVec.z * 0.5,
    }));
    addRigidWirePath(sensor.machinePartId, inPts, radius, wireInMat, 0.03, sensor.boxId, sensor.xvCode);
    addRigidWirePath(
      sensor.machinePartId,
      outPts,
      radius,
      getOutMat(sensor),
      0.03,
      sensor.boxId,
      sensor.xvCode,
    );
  };

  /**
   * Zero-allocation live-deforming flexible conductor using Bishop parallel-transport frames
   * so moving sensors' IN & OUT cables flex cleanly at 60 FPS with zero geometry leaks.
   */
  const createDynamicWire = (
    partId: MachinePartId,
    radius: number,
    mat: THREE.Material,
    sagY: number,
    bulgeZ: number,
    boxId: JunctionBoxId,
    xvCode: string,
  ): DynamicWireInstance => {
    const samples = 16;
    const radialSegs = 6;
    const vertCount = (samples + 1) * (radialSegs + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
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
    dynGeo.setAttribute('position', posAttr);
    dynGeo.setAttribute('normal', normAttr);
    dynGeo.setIndex(indices);

    const mesh = addMesh(rootGroup, partId, dynGeo, mat, false, boxId, xvCode);
    mesh.frustumCulled = false;

    let lastKey = '';
    const tVec = new THREE.Vector3();
    const prevT = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const binormal = new THREE.Vector3();
    const rotAxis = new THREE.Vector3();
    const refUpY = new THREE.Vector3(0, 1, 0);
    const refUpZ = new THREE.Vector3(0, 0, 1);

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

      tVec
        .set(pts[1].x - pts[0].x, pts[1].y - pts[0].y, pts[1].z - pts[0].z)
        .normalize();
      normal.crossVectors(Math.abs(tVec.y) > 0.9 ? refUpZ : refUpY, tVec).normalize();
      binormal.crossVectors(tVec, normal).normalize();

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

        for (let j = 0; j <= radialSegs; j++) {
          const theta = (j / radialSegs) * Math.PI * 2;
          const cos = Math.cos(theta);
          const sin = Math.sin(theta);
          const nx = cos * normal.x + sin * binormal.x;
          const ny = cos * normal.y + sin * binormal.y;
          const nz = cos * normal.z + sin * binormal.z;
          const vIdx = (i * (radialSegs + 1) + j) * 3;
          positions[vIdx] = p.x + radius * nx;
          positions[vIdx + 1] = p.y + radius * ny;
          positions[vIdx + 2] = p.z + radius * nz;
          normals[vIdx] = nx;
          normals[vIdx + 1] = ny;
          normals[vIdx + 2] = nz;
        }
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      dynGeo.computeBoundingSphere();
    };

    return { updateEndpoints };
  };

  interface DynamicTwinWirePair {
    inWire: DynamicWireInstance;
    outWire: DynamicWireInstance;
    pairOffset: PipePoint3;
  }

  const createDynamicTwinSensorCable = (
    sensor: MachineFieldSensorSpec,
    sagY: number,
    bulgeZ: number,
    pairOffset: PipePoint3 = { x: 0.011, y: 0, z: 0.008 },
    radius = 0.0065,
  ): DynamicTwinWirePair => ({
    inWire: createDynamicWire(
      sensor.machinePartId,
      radius,
      wireInMat,
      sagY,
      bulgeZ,
      sensor.boxId,
      sensor.xvCode,
    ),
    outWire: createDynamicWire(
      sensor.machinePartId,
      radius,
      getOutMat(sensor),
      sagY,
      bulgeZ,
      sensor.boxId,
      sensor.xvCode,
    ),
    pairOffset,
  });

  const updateTwinPair = (
    pair: DynamicTwinWirePair,
    start: PipePoint3,
    end: PipePoint3,
    startDir: PipePoint3,
    endDir: PipePoint3,
  ) => {
    const ox = pair.pairOffset.x * 0.5;
    const oy = pair.pairOffset.y * 0.5;
    const oz = pair.pairOffset.z * 0.5;
    pair.inWire.updateEndpoints(
      { x: start.x - ox, y: start.y - oy, z: start.z - oz },
      { x: end.x - ox, y: end.y - oy, z: end.z - oz },
      startDir,
      endDir,
    );
    pair.outWire.updateEndpoints(
      { x: start.x + ox, y: start.y + oy, z: start.z + oz },
      { x: end.x + ox, y: end.y + oy, z: end.z + oz },
      startDir,
      endDir,
    );
  };

  const addCableClip = (x: number, y: number, z: number, boxId: JunctionBoxId) => {
    const c = addMesh(rootGroup, 'field_sensors', clipGeo, clipDarkMat, false, boxId);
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
    MACHINE_FIELD_SENSORS.map((s) => [s.xvCode, s]),
  );
  const s = (code: string) => sensorByCode.get(code)!;
  const g = (code: string) => glandEntryPoints.get(code)!;

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. ZONE 1 WIRING: JB-01 (CLAMPING / TOGGLE / PLUNGER / DOORS · XV-01..XV-09)
  // ═══════════════════════════════════════════════════════════════════════════
  // Stationary strain-relief bulkhead comb on Rear Platen upper-front flank for moving sensors XV-01/02/03
  const jb01Comb = addMesh(
    rootGroup,
    'field_sensors',
    trackGeo(new THREE.BoxGeometry(0.24, 0.055, 0.08)),
    bracketSteelMat,
    false,
    'JB-01',
  );
  jb01Comb.position.set(-4.35, 1.59, 1.15);

  // XV-01 (FC1 — moving with Plunger Carrier): dynamic flexible from inverted ZCP21 top gland -> Rear Platen top comb -> 90° down to JB-01
  const xv01Anchor: PipePoint3 = { x: -4.74, y: 3.74, z: 0.34 };
  const xv01Dyn = createDynamicTwinSensorCable(s('XV-01'), -0.06, 0.08);
  addRigidTwinSensorCable(s('XV-01'), [
    xv01Anchor,
    { x: -4.74, y: 3.74, z: 1.15 },
    { x: -4.74, y: 1.48, z: 1.15 },
    { x: g('XV-01').x, y: 1.48, z: 1.15 },
    { x: g('XV-01').x, y: 1.48, z: g('XV-01').z },
    g('XV-01'),
  ]);

  // XV-02 (FC_VER — moving) & XV-03 (FC_DEVER — moving): live flexibles from switch bottom glands -> fixed deck comb -> JB-01
  const xv02Anchor: PipePoint3 = { x: -4.4, y: 1.62, z: 1.15 };
  const xv03Anchor: PipePoint3 = { x: -4.28, y: 1.62, z: 1.15 };
  const xv02Dyn = createDynamicTwinSensorCable(s('XV-02'), 0.14, 0.06);
  const xv03Dyn = createDynamicTwinSensorCable(s('XV-03'), 0.16, 0.08);
  addRigidTwinSensorCable(s('XV-02'), [
    xv02Anchor,
    { x: -4.4, y: 1.45, z: 1.15 },
    { x: g('XV-02').x, y: 1.45, z: 1.15 },
    { x: g('XV-02').x, y: 1.45, z: g('XV-02').z },
    g('XV-02'),
  ]);
  addRigidTwinSensorCable(s('XV-03'), [
    xv03Anchor,
    { x: -4.28, y: 1.42, z: 1.15 },
    { x: g('XV-03').x, y: 1.42, z: 1.15 },
    { x: g('XV-03').x, y: 1.42, z: g('XV-03').z },
    g('XV-03'),
  ]);

  // XV-04 (FC2 — stationary external steel pedestal at x = -3.86, y = 1.945, z = 0.994)
  addRigidTwinSensorCable(s('XV-04'), [
    { x: C.fc2SwitchX, y: 1.84, z: 0.994 },
    { x: C.fc2SwitchX, y: 1.58, z: 0.994 },
    { x: C.fc2SwitchX, y: 1.58, z: 1.16 },
    { x: C.fc2SwitchX, y: 1.39, z: 1.16 },
    { x: g('XV-04').x, y: 1.39, z: 1.16 },
    { x: g('XV-04').x, y: 1.39, z: g('XV-04').z },
    g('XV-04'),
  ]);

  // XV-05 (BP03 — stationary 160 Bar pressure switch atop 140T cylinder: world -5.58, 3.26, 0.20)
  addRigidTwinSensorCable(s('XV-05'), [
    { x: -5.58, y: 3.16, z: 0.2 },
    { x: -5.58, y: 3.16, z: 1.16 },
    { x: -4.64, y: 3.16, z: 1.16 },
    { x: -4.64, y: 1.36, z: 1.16 },
    { x: g('XV-05').x, y: 1.36, z: 1.16 },
    { x: g('XV-05').x, y: 1.36, z: g('XV-05').z },
    g('XV-05'),
  ]);
  addSensorMarkerTag(s('XV-05'), -5.58, 3.07, 0.31);

  // XV-06 (X14 — moving with Moving Platen): dynamic flexible -> clamping bed comb -> JB-01
  const xv06Anchor: PipePoint3 = { x: -3.28, y: 1.62, z: 0.96 };
  const xv06Dyn = createDynamicTwinSensorCable(s('XV-06'), 0.22, 0.14);
  addRigidTwinSensorCable(s('XV-06'), [
    xv06Anchor,
    { x: -3.28, y: 1.62, z: 1.17 },
    { x: -3.28, y: 1.33, z: 1.17 },
    { x: g('XV-06').x, y: 1.33, z: 1.17 },
    { x: g('XV-06').x, y: 1.33, z: g('XV-06').z },
    g('XV-06'),
  ]);

  // XV-07 (LS1/LS3 — Front Safety Door switches at -0.02, 1.68, 1.27)
  addRigidTwinSensorCable(s('XV-07'), [
    { x: -0.02, y: 1.6, z: 1.27 },
    { x: -0.02, y: 1.44, z: 1.27 },
    { x: -0.02, y: 1.44, z: 1.18 },
    { x: g('XV-07').x, y: 1.44, z: 1.18 },
    { x: g('XV-07').x, y: 1.44, z: g('XV-07').z },
    g('XV-07'),
  ]);
  addSensorMarkerTag(s('XV-07'), -0.02, 1.56, 1.325);

  // XV-08 (LS2/LS4 — Rear Safety Door switches at -0.02, 1.68, -1.27)
  addRigidTwinSensorCable(s('XV-08'), [
    { x: -0.02, y: 1.6, z: -1.27 },
    { x: -0.02, y: 1.46, z: -1.27 },
    { x: -4.08, y: 1.46, z: -1.27 },
    { x: -4.08, y: 1.46, z: -1.16 },
    { x: -4.08, y: 1.34, z: -1.16 },
    { x: -4.08, y: 1.34, z: g('XV-08').z },
    { x: g('XV-08').x, y: 1.34, z: g('XV-08').z },
    g('XV-08'),
  ]);
  addSensorMarkerTag(s('XV-08'), -0.02, 1.56, -1.325, Math.PI);

  // XV-09 (AD1 Clamping Linear Potentiometer stationary left end block: -4.375, 1.72, 0.94)
  addRigidTwinSensorCable(s('XV-09'), [
    { x: -4.375, y: 1.66, z: 0.94 },
    { x: -4.375, y: 1.54, z: 0.94 },
    { x: -4.375, y: 1.54, z: 1.15 },
    { x: -4.375, y: 1.3, z: 1.15 },
    { x: g('XV-09').x, y: 1.3, z: 1.15 },
    { x: g('XV-09').x, y: 1.3, z: g('XV-09').z },
    g('XV-09'),
  ]);
  addSensorMarkerTag(s('XV-09'), -4.38, 1.84, 1.0);

  // Cable tray clips along JB-01 clamping raceway
  for (const cx of [-4.68, -3.65, -2.1, -0.75]) {
    addCableClip(cx, 1.44, 1.17, 'JB-01');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. ZONE 2 WIRING: JB-02 (INJECTION / RÉGLETTES / RADIAL MOTOR · XV-11..XV-16)
  // ═══════════════════════════════════════════════════════════════════════════
  // XV-11 (FC_INJ — moving with Carriage) & XV-12 (FC_DOS — moving with Carriage + Adjustable Saddle)
  const xv11Dyn = createDynamicTwinSensorCable(s('XV-11'), 0.18, 0.14);
  const xv12Dyn = createDynamicTwinSensorCable(s('XV-12'), 0.22, 0.17);

  // XV-13 (X06 BUSE AV — stationary at 3.40, 1.84, 0.96) -> rigid 90° along lower injection deck directly UP into JB-02 BOTTOM gland!
  addRigidTwinSensorCable(s('XV-13'), [
    { x: INJ_C.fcBuseAvWorldX, y: 1.73, z: 0.96 },
    { x: INJ_C.fcBuseAvWorldX, y: 1.61, z: 0.96 },
    { x: INJ_C.fcBuseAvWorldX, y: 1.61, z: g('XV-13').z },
    { x: g('XV-13').x, y: 1.61, z: g('XV-13').z },
    g('XV-13'),
  ]);

  // XV-14 (X07 BUSE AR — stationary at 3.76, 1.84, 0.96) -> parallel rigid 90° along lower deck directly UP into JB-02 BOTTOM gland!
  addRigidTwinSensorCable(s('XV-14'), [
    { x: INJ_C.fcBuseArWorldX, y: 1.73, z: 0.96 },
    { x: INJ_C.fcBuseArWorldX, y: 1.58, z: 0.96 },
    { x: INJ_C.fcBuseArWorldX, y: 1.58, z: g('XV-14').z },
    { x: g('XV-14').x, y: 1.58, z: g('XV-14').z },
    g('XV-14'),
  ]);

  // XV-15 (B5 Screw RPM Probe — moving with radial motor sled): live flexible from motor tail cleanly into JB-02 TOP gland!
  const xv15Dyn = createDynamicTwinSensorCable(s('XV-15'), 0.2, 0.14);

  // XV-16 (AD2 Injection Linear Potentiometer stationary right end at 5.42, 1.80, 0.94) -> short direct 90° -> JB-02 BOTTOM gland
  addRigidTwinSensorCable(s('XV-16'), [
    { x: 5.42, y: 1.76, z: 0.94 },
    { x: 5.42, y: 1.64, z: 0.94 },
    { x: g('XV-16').x, y: 1.64, z: 0.94 },
    { x: g('XV-16').x, y: 1.64, z: g('XV-16').z },
    g('XV-16'),
  ]);
  addSensorMarkerTag(s('XV-16'), 5.36, 1.92, 1.0);

  for (const cx of [4.15, 4.95, 5.55]) {
    addCableClip(cx, 1.57, 1.16, 'JB-02');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. ZONE 3 WIRING: JB-03 (HYDRAULIC / LUBE / TANK / FILTERS · XV-21..XV-27)
  // ═══════════════════════════════════════════════════════════════════════════
  // XV-21 (X10 Lube Oil Level) & XV-22 (X11 Lube Pressure) from Lube Pump (-3.45, 0.42, 0.56) -> lower rail -> JB-03
  addRigidTwinSensorCable(s('XV-21'), [
    { x: -3.38, y: 0.68, z: 0.64 },
    { x: -3.38, y: 0.46, z: 0.64 },
    { x: -3.38, y: 0.46, z: 1.12 },
    { x: g('XV-21').x, y: 0.46, z: 1.12 },
    { x: g('XV-21').x, y: 0.46, z: g('XV-21').z },
    g('XV-21'),
  ]);
  addRigidTwinSensorCable(s('XV-22'), [
    { x: -3.26, y: 0.68, z: 0.64 },
    { x: -3.26, y: 0.44, z: 0.64 },
    { x: -3.26, y: 0.44, z: 1.15 },
    { x: g('XV-22').x, y: 0.44, z: 1.15 },
    { x: g('XV-22').x, y: 0.44, z: g('XV-22').z },
    g('XV-22'),
  ]);
  addSensorMarkerTag(s('XV-21'), -3.45, 1.16, 0.72);
  addSensorMarkerTag(s('XV-22'), -3.22, 1.16, 0.72);

  // XV-23 (BP01/BP02 Manifold Pressure Switches: world -1.65, 1.33, 0.96)
  addRigidTwinSensorCable(s('XV-23'), [
    { x: -1.65, y: 1.33, z: 0.96 },
    { x: -1.65, y: 1.33, z: 0.84 },
    { x: -1.65, y: 0.48, z: 0.84 },
    { x: -1.65, y: 0.48, z: 1.1 },
    { x: g('XV-23').x, y: 0.48, z: 1.1 },
    g('XV-23'),
  ]);
  addSensorMarkerTag(s('XV-23'), -1.65, 1.44, 1.02);

  // XV-24 (PRS 0-10V Pressure Transducer on Manifold: world -2.69, 1.36, 1.02)
  addRigidTwinSensorCable(s('XV-24'), [
    { x: -2.69, y: 1.36, z: 1.02 },
    { x: -2.69, y: 1.36, z: 0.88 },
    { x: -2.69, y: 0.5, z: 0.88 },
    { x: -2.69, y: 0.5, z: 1.13 },
    { x: g('XV-24').x, y: 0.5, z: 1.13 },
    g('XV-24'),
  ]);
  addSensorMarkerTag(s('XV-24'), -2.69, 1.48, 1.08);

  // XV-25 (FC_ASP Suction Valve SOLDO SB01200-2: world 2.71, 1.10, 0.14)
  addRigidTwinSensorCable(s('XV-25'), [
    { x: 2.71, y: 1.1, z: 0.21 },
    { x: 2.71, y: 0.52, z: 0.21 },
    { x: 2.71, y: 0.52, z: 1.09 },
    { x: g('XV-25').x, y: 0.52, z: 1.09 },
    g('XV-25'),
  ]);
  addSensorMarkerTag(s('XV-25'), 2.71, 1.3, 0.24);

  // XV-26 (SG-127 Tank Level & Temp Switch: world 5.27, 1.10, 1.05)
  addRigidTwinSensorCable(s('XV-26'), [
    { x: 5.27, y: 1.04, z: 1.05 },
    { x: 5.27, y: 0.47, z: 1.05 },
    { x: 5.27, y: 0.47, z: 1.16 },
    { x: g('XV-26').x, y: 0.47, z: 1.16 },
    { x: g('XV-26').x, y: 0.47, z: g('XV-26').z },
    g('XV-26'),
  ]);
  addSensorMarkerTag(s('XV-26'), 5.27, 1.24, 1.1);

  // XV-27 (FC_FILT Return Filter Colmatage Switch: world 5.60, 1.09, 1.15)
  addRigidTwinSensorCable(s('XV-27'), [
    { x: 5.6, y: 1.09, z: 1.19 },
    { x: 5.6, y: 0.44, z: 1.19 },
    { x: g('XV-27').x, y: 0.44, z: 1.19 },
    { x: g('XV-27').x, y: 0.44, z: g('XV-27').z },
    g('XV-27'),
  ]);
  addSensorMarkerTag(s('XV-27'), 5.6, 1.25, 1.22);

  for (const cx of [-2.4, -0.95, 1.45, 3.45, 4.75]) {
    addCableClip(cx, 0.46, 1.15, 'JB-03');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. ARMORED MAIN MULTI-CORE TRUNK CABLES (JB-01, JB-02, JB-03 -> ARMOIRE)
  // ═══════════════════════════════════════════════════════════════════════════
  // Neatly collected along the chassis lower plinth rail (y = 0.36, z = 1.18) exiting left toward the Electrical Armoire
  const jb01 = MACHINE_JUNCTION_BOXES[0];
  const jb02 = MACHINE_JUNCTION_BOXES[1];
  const jb03 = MACHINE_JUNCTION_BOXES[2];

  // JB-01 Trunk Cable (20-core shielded)
  addRigidWirePath(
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
  addRigidWirePath(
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
  addRigidWirePath(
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

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. LIVE FRAME UPDATE (MOVING FLEXIBLES + LIVE TERMINAL LEDs INSIDE BOXES)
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

    // XV-01 (FC1 inverted ZCP21 — cable gland exits straight UP from top of inverted switch at y = 3.155)
    updateTwinPair(
      xv01Dyn,
      { x: fc1SwitchWorldX, y: 3.155, z: 0.34 },
      xv01Anchor,
      { x: -0.25, y: 0.95, z: 0.15 },
      { x: 0.8, y: 0.4, z: 0 },
    );

    // XV-02 (FC_VER — bottom gland at y = 2.465, z = 1.054) & XV-03 (FC_DEVER)
    updateTwinPair(
      xv02Dyn,
      { x: C.fcVerLocalX + plungerShiftX, y: 2.465, z: 1.054 },
      xv02Anchor,
      { x: 0, y: -1, z: 0.1 },
      { x: -0.15, y: 0.98, z: 0 },
    );
    updateTwinPair(
      xv03Dyn,
      { x: C.fcDeverLocalX + plungerShiftX, y: 2.465, z: 1.054 },
      xv03Anchor,
      { x: 0, y: -1, z: 0.1 },
      { x: 0.15, y: 0.98, z: 0 },
    );

    // XV-06 (X14 Ejector Rear switch riding on Moving Platen: world x = movingPlatenX - 0.54, y = 2.46, z = 0.28)
    updateTwinPair(
      xv06Dyn,
      { x: movingPlatenX - 0.54, y: 2.46, z: 0.28 },
      xv06Anchor,
      { x: 0, y: -1, z: 0.25 },
      { x: 0.2, y: 0.95, z: -0.2 },
    );

    // XV-11 (FC_INJ on Screw Réglette, moves with injectionGroup carriageShiftX)
    updateTwinPair(
      xv11Dyn,
      { x: INJ_C.fcInjLocalX + carriageShiftX, y: 3.11, z: 0.72 },
      g('XV-11'),
      { x: 0.2, y: -0.95, z: 0.18 },
      { x: -0.2, y: 0.95, z: 0 },
    );

    // XV-12 (FC_DOS on Adjustable Saddle, moves with BOTH carriageShiftX AND operator Cale FC_DOS slider!)
    updateTwinPair(
      xv12Dyn,
      { x: fcDosLocalX + carriageShiftX, y: 3.11, z: 0.72 },
      g('XV-12'),
      { x: 0.25, y: -0.95, z: 0.18 },
      { x: -0.15, y: 0.95, z: 0 },
    );

    // XV-15 (B5 Inductive RPM Probe on Rear Radial Motor Sled: world x = 6.08 + carriageShiftX + screwShiftX, y = 2.95, z = 0)
    updateTwinPair(
      xv15Dyn,
      { x: 6.08 + carriageShiftX + screwShiftX, y: 2.95, z: 0.0 },
      g('XV-15'),
      { x: 0.15, y: 0.55, z: 0.8 },
      { x: 0.08, y: 0.98, z: -0.1 },
    );

    // Sync Live Terminal Status LEDs inside JB-01, JB-02, JB-03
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
