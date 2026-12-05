import * as THREE from 'three';
import {
  MACHINE_DIMENSIONS as D,
  MachinePartId,
} from '../data/machineSchema';

import { solveVToggleGeometry } from './machineKinematics';

export interface MachinePartHandle {
  partId: MachinePartId;
  materials: THREE.MeshStandardMaterial[];
  baseEmissiveHex: number[];
}

export interface ToggleSubGroups {
  root: THREE.Group;
  clampingCylinderGroup: THREE.Group;
  mainCylinderRodGroup: THREE.Group;
  crossheadGroup: THREE.Group;
  rearVLink: THREE.Group;
  frontVLink: THREE.Group;
  driveLink: THREE.Group;
  knucklePinGroup: THREE.Group;
  centerPivotGroup: THREE.Group;
  secondaryCylGroup: THREE.Group;
  secondaryRodGroup: THREE.Group;
}

export interface MachineBuildResult {
  rootGroup: THREE.Group;
  /** 1. Stationary base frame, hydraulic power pack, oil tank, fixed platens, tie-bars, safety doors */
  baseGroup: THREE.Group;
  /** 2. Articulated clamping unit: moving platen, Single V-toggle, dual cylinders, split mold, hydraulic ejector */
  clampingGroup: THREE.Group;
  /** 3. Movable injection carriage: water-cooled Bakelite barrel, nozzle, hopper, helical screw, twin cylinders, hydraulic motor */
  injectionGroup: THREE.Group;

  // Phase-2/3 kinematic & inspection sub-groups
  safetyDoorsGroup: THREE.Group;
  frontSafetyDoor: THREE.Group;
  rearSafetyDoor: THREE.Group;
  movingPlatenGroup: THREE.Group;
  toggleSubGroups: ToggleSubGroups;
  movingMoldGroup: THREE.Group;
  fixedMoldGroup: THREE.Group;
  ejectorGroup: THREE.Group;
  carriageGroup: THREE.Group;
  barrelGroup: THREE.Group;
  barrelFrontCutawayGroup: THREE.Group;
  screwGroup: THREE.Group;
  hopperGroup: THREE.Group;
  hydMotorGroup: THREE.Group;
  manifoldGroup: THREE.Group;

  // Dynamic sensor/actuator visual handles
  ad1WiperGroup: THREE.Group;
  ad2WiperGroup: THREE.Group;
  pumpShaftGroup: THREE.Group;
  degasVentGroup: THREE.Group;
  solenoidLedMats: Map<string, THREE.MeshStandardMaterial>;
  sensorLedMats: Map<string, THREE.MeshStandardMaterial>;
  heaterGlowMats: THREE.MeshStandardMaterial[];

  partHandles: Map<MachinePartId, MachinePartHandle>;
  interactables: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Pure parametric helix curve along +X for the Bakelite plasticizing screw flights.
 */
class ScrewHelixCurve extends THREE.Curve<THREE.Vector3> {
  private readonly startX: number;
  private readonly length: number;
  private readonly radius: number;
  private readonly turns: number;

  constructor(startX: number, length: number, radius: number, turns: number) {
    super();
    this.startX = startX;
    this.length = length;
    this.radius = radius;
    this.turns = turns;
  }

  getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const angle = t * Math.PI * 2 * this.turns;
    const x = this.startX + t * this.length;
    const y = Math.cos(angle) * this.radius;
    const z = Math.sin(angle) * this.radius;
    return optionalTarget.set(x, y, z);
  }
}

interface ResourceTracker {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
}

function trackGeo<T extends THREE.BufferGeometry>(
  tracker: ResourceTracker,
  geo: T,
): T {
  tracker.geometries.add(geo);
  return geo;
}

function trackMat<T extends THREE.Material>(
  tracker: ResourceTracker,
  mat: T,
): T {
  tracker.materials.add(mat);
  return mat;
}

function trackTex<T extends THREE.Texture>(
  tracker: ResourceTracker,
  tex: T,
): T {
  tracker.textures.add(tex);
  return tex;
}

function createNameplateTexture(
  tracker: ResourceTracker,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181e26';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Brushed metallic border & corner rivets
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  // BILLION red header stripe
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(28, 28, 300, 198);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 66px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BILLION', 178, 108);

  ctx.font = '700 22px monospace';
  ctx.fillStyle = '#fecaca';
  ctx.fillText('OYONNAX · FRANCE', 178, 174);

  // Model & technical specs
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 54px monospace';
  ctx.fillText('H 485 / 140', 362, 92);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 26px monospace';
  ctx.fillText('THERMODUR · BAKÉLITE · 140 TONNES', 362, 148);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 21px monospace';
  ctx.fillText('MOTEUR 18.5 kW  |  HUILE ISO HM 46  |  MC600AM', 362, 196);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(tracker, tex);
}

function createGaugeDialTexture(
  tracker: ResourceTracker,
  label: string,
  maxBar: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Ticks
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const x1 = 128 + Math.cos(a) * 86;
    const y1 = 128 + Math.sin(a) * 86;
    const x2 = 128 + Math.cos(a) * 106;
    const y2 = 128 + Math.sin(a) * 106;
    ctx.strokeStyle = i >= 8 ? '#dc2626' : '#0f172a';
    ctx.lineWidth = i % 2 === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Needle
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(182, 76);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(128, 128, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 178);
  ctx.font = '700 18px monospace';
  ctx.fillStyle = '#475569';
  ctx.fillText(maxBar, 128, 206);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return trackTex(tracker, tex);
}

function createOilBoilerFaceTexture(
  tracker: ResourceTracker,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18202c';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 492);

  // Header band
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(22, 22, 468, 92);
  ctx.fillStyle = '#0c0a09';
  ctx.font = '900 32px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHAUDIÈRE D’HUILE', 256, 54);
  ctx.font = '800 20px "IBM Plex Mono", monospace';
  ctx.fillText('AUTONOME · HORS ARMOIRE', 256, 92);

  // Dual digital PID temperature readout (PV / SV)
  ctx.fillStyle = '#090d14';
  ctx.fillRect(42, 138, 428, 152);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 138, 428, 152);

  ctx.fillStyle = '#ef4444';
  ctx.font = '900 62px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('85.0°C', 442, 194);
  ctx.fillStyle = '#22c55e';
  ctx.font = '800 38px "IBM Plex Mono", monospace';
  ctx.fillText('SV 85°C', 442, 256);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.fillText('HUILE PV', 62, 186);
  ctx.fillText('CONSIGNE', 62, 254);

  // Status indicators (POMPE ON / CHAUFFE)
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(96, 354, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(286, 354, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 24px "IBM Plex Mono", sans-serif';
  ctx.fillText('POMPE', 128, 355);
  ctx.fillText('CHAUFFE', 318, 355);

  // Footer note
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fdba74';
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.fillText('SERPENTIN CUIVRE → FOURREAU & BUSE', 256, 444);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(tracker, tex);
}

function createFloorGridTexture(
  tracker: ResourceTracker,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111822';
  ctx.fillRect(0, 0, 512, 512);

  // Fine grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Major industrial floor tiles
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 510, 510);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 12);
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(tracker, tex);
}

function createContactShadowTexture(
  tracker: ResourceTracker,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  const grad = ctx.createRadialGradient(256, 128, 36, 256, 128, 236);
  grad.addColorStop(0, 'rgba(2, 6, 14, 0.84)');
  grad.addColorStop(0.62, 'rgba(2, 6, 14, 0.48)');
  grad.addColorStop(1, 'rgba(2, 6, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return trackTex(tracker, tex);
}

function createExtrudedLinkGeometry(
  tracker: ResourceTracker,
  length: number,
  width: number,
  thickness: number,
): THREE.ExtrudeGeometry {
  const r = width * 0.5;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, Math.PI * 0.5, Math.PI * 1.5, false);
  shape.lineTo(length, -r);
  shape.absarc(length, 0, r, -Math.PI * 0.5, Math.PI * 0.5, false);
  shape.lineTo(0, r);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.016,
    bevelSegments: 2,
    curveSegments: 16,
  });
  // Center along Z so pivot lies cleanly on local Z = 0
  geo.translate(0, 0, -thickness * 0.5);
  return trackGeo(tracker, geo);
}

/**
 * Builds the complete, phase-2-ready 3D Digital Twin of the BILLION H 485/140
 * Bakelite Injection Molding Machine with 3 clean top-level kinematic groups:
 * `baseGroup`, `clampingGroup`, and `injectionGroup`.
 */
export function buildBillionMachine(
  maxAniso = 4,
  enableShadows = true,
): MachineBuildResult {
  const tracker: ResourceTracker = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };

  const partHandles = new Map<MachinePartId, MachinePartHandle>();
  const interactables: THREE.Object3D[] = [];

  // Per-part isolated material factory so highlighting one part never tints another
  const createPartMat = (
    partId: MachinePartId,
    params: THREE.MeshStandardMaterialParameters,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(tracker, new THREE.MeshStandardMaterial(params));
    let handle = partHandles.get(partId);
    if (!handle) {
      handle = { partId, materials: [], baseEmissiveHex: [] };
      partHandles.set(partId, handle);
    }
    handle.materials.push(mat);
    handle.baseEmissiveHex.push(mat.emissive.getHex());
    return mat;
  };

  const makeMesh = (
    partId: MachinePartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = enableShadows && castShadow;
    mesh.receiveShadow = enableShadows && receiveShadow;
    mesh.userData.machinePartId = partId;
    interactables.push(mesh);
    return mesh;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'BILLION_H_485_140_Machine';

  // ═══════════════════════════════════════════════════════════════════════════
  // 0. INDUSTRIAL WORKSHOP FLOOR & CONTACT SHADOW (NON-INTERACTIVE)
  // ═══════════════════════════════════════════════════════════════════════════
  const floorTex = createFloorGridTexture(tracker, maxAniso);
  const floorMesh = new THREE.Mesh(
    trackGeo(tracker, new THREE.PlaneGeometry(42, 30)),
    trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.88,
        metalness: 0.08,
      }),
    ),
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = D.floorY;
  floorMesh.receiveShadow = enableShadows;
  rootGroup.add(floorMesh);

  const shadowMesh = new THREE.Mesh(
    trackGeo(tracker, new THREE.PlaneGeometry(14.8, 4.4)),
    trackMat(
      tracker,
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(tracker),
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(0, D.floorY + 0.004, 0);
  rootGroup.add(shadowMesh);

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. MachineBaseGroup (Bâti, Power Pack, Oil Tank, Lubrication, Fixed Platens,
  //    4 Tie-Bars, Manifold, BILLION Red Sliding Safety Doors)
  // ═══════════════════════════════════════════════════════════════════════════
  const baseGroup = new THREE.Group();
  baseGroup.name = 'MachineBaseGroup';
  rootGroup.add(baseGroup);

  // --- 1A. Welded Steel Base Frame (Bâti) ---
  const baseBeigeMat = createPartMat('base_frame', {
    color: 0xc9c3b6,
    roughness: 0.48,
    metalness: 0.2,
  });
  const basePlinthMat = createPartMat('base_frame', {
    color: 0x262d37,
    roughness: 0.62,
    metalness: 0.36,
  });
  const slidewayChromeMat = createPartMat('base_frame', {
    color: 0xd8e0ea,
    roughness: 0.16,
    metalness: 0.92,
  });
  const nameplateMat = createPartMat('base_frame', {
    map: createNameplateTexture(tracker, maxAniso),
    roughness: 0.34,
    metalness: 0.42,
  });

  // 8 anti-vibration leveling pads resting flush on y = 0
  const footPadGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.18, 0.21, D.footHeight, 20),
  );
  const footXs = [-5.75, -2.15, 2.05, 5.75];
  const footZs = [-0.95, 0.95];
  for (const fx of footXs) {
    for (const fz of footZs) {
      const pad = makeMesh('base_frame', footPadGeo, basePlinthMat);
      pad.position.set(fx, D.footHeight * 0.5, fz);
      baseGroup.add(pad);
    }
  }

  // Lower continuous structural sub-plinth (y = 0.14 → 0.42)
  const subPlinth = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(D.baseLength, 0.28, D.baseWidth)),
    basePlinthMat,
  );
  subPlinth.position.set(0, D.footHeight + 0.14, 0);
  baseGroup.add(subPlinth);

  // Top thick welded machine deck plate (y = 1.38 → 1.56)
  const topDeck = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(D.baseLength, 0.18, D.baseWidth)),
    baseBeigeMat,
  );
  topDeck.position.set(0, D.baseTopY - 0.09, 0);
  baseGroup.add(topDeck);

  // Left structural bulkhead column (x ∈ [-6.1, -4.45])
  const leftSkirt = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(1.65, 0.96, D.baseWidth - 0.08)),
    baseBeigeMat,
  );
  leftSkirt.position.set(-5.275, 0.9, 0);
  baseGroup.add(leftSkirt);

  // Center structural pillar under Fixed Platen (x ∈ [-0.35, +0.85])
  const centerPillar = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(1.18, 0.96, D.baseWidth - 0.14)),
    baseBeigeMat,
  );
  centerPillar.position.set(0.25, 0.9, 0);
  baseGroup.add(centerPillar);

  // Rear backing wall along the motor/pump bay so the machine reads solid from behind
  const rearBayWall = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(11.8, 0.96, 0.14)),
    baseBeigeMat,
  );
  rearBayWall.position.set(0, 0.9, -(D.baseWidth * 0.5 - 0.12));
  baseGroup.add(rearBayWall);

  // Front drip tray lip & protective frame pillars (clear of Hydraulic Manifold bay)
  const framePillarGeo = trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.96, 0.16));
  for (const px of [-4.45, -0.82, 2.72, 5.98]) {
    const pil = makeMesh('base_frame', framePillarGeo, baseBeigeMat);
    pil.position.set(px, 0.9, D.baseWidth * 0.5 - 0.12);
    baseGroup.add(pil);
  }

  // Side BILLION H 485/140 Identification Nameplate (front left skirt)
  const nameplate = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(1.48, 0.38, 0.04)),
    nameplateMat,
    false,
  );
  nameplate.position.set(-5.26, 1.02, D.baseWidth * 0.5 - 0.02);
  baseGroup.add(nameplate);

  // Machined Clamping Slideways (Glissières FERMETURE, point 19)
  const clampSlideGeo = trackGeo(tracker, new THREE.BoxGeometry(5.15, 0.11, 0.22));
  for (const sz of [-0.68, 0.68]) {
    const rail = makeMesh('base_frame', clampSlideGeo, slidewayChromeMat);
    rail.position.set(-2.42, D.baseTopY + 0.055, sz);
    baseGroup.add(rail);
  }

  // Machined Injection Carriage Slideways (Glissières INJECTION, point 26)
  const injSlideGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.072, 0.072, 5.15, 20));
  injSlideGeo.rotateZ(Math.PI / 2);
  const injBedGeo = trackGeo(tracker, new THREE.BoxGeometry(5.2, 0.12, 0.22));
  for (const sz of [-0.62, 0.62]) {
    const bed = makeMesh('base_frame', injBedGeo, basePlinthMat);
    bed.position.set(3.38, D.baseTopY + 0.06, sz);
    baseGroup.add(bed);

    const rod = makeMesh('base_frame', injSlideGeo, slidewayChromeMat);
    rod.position.set(3.38, D.baseTopY + 0.16, sz);
    baseGroup.add(rod);
  }

  // --- 1B. Centralized Lubrication Unit (Mobil Vactra 3, points 1–3, 15) ---
  const lubSteelMat = createPartMat('lubrication_unit', {
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.65,
  });
  const lubBowlMat = createPartMat('lubrication_unit', {
    color: 0xd9f99d,
    roughness: 0.16,
    metalness: 0.06,
    transparent: true,
    opacity: 0.68,
  });
  const lubCopperMat = createPartMat('lubrication_unit', {
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.86,
  });

  const lubGroup = new THREE.Group();
  lubGroup.name = 'CentralLubricationUnit';
  lubGroup.position.set(-3.42, 0.42, 0.38);
  baseGroup.add(lubGroup);

  const lubTank = makeMesh(
    'lubrication_unit',
    trackGeo(tracker, new THREE.BoxGeometry(0.68, 0.56, 0.52)),
    lubBowlMat,
  );
  lubTank.position.set(0, 0.28, 0);
  lubGroup.add(lubTank);

  const lubCap = makeMesh(
    'lubrication_unit',
    trackGeo(tracker, new THREE.BoxGeometry(0.74, 0.16, 0.58)),
    lubSteelMat,
  );
  lubCap.position.set(0, 0.64, 0);
  lubGroup.add(lubCap);

  const lubMotor = makeMesh(
    'lubrication_unit',
    trackGeo(tracker, new THREE.CylinderGeometry(0.14, 0.14, 0.26, 18)),
    lubSteelMat,
  );
  lubMotor.position.set(-0.14, 0.85, 0);
  lubGroup.add(lubMotor);

  // Pressure gauge (point 15)
  const lubGaugeDial = makeMesh(
    'lubrication_unit',
    trackGeo(tracker, new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20)),
    createPartMat('lubrication_unit', {
      map: createGaugeDialTexture(tracker, 'GRAISS.', '25 BAR'),
      roughness: 0.3,
      metalness: 0.2,
    }),
  );
  lubGaugeDial.rotation.x = Math.PI / 2;
  lubGaugeDial.position.set(0.18, 0.8, 0.22);
  lubGroup.add(lubGaugeDial);

  // Copper distribution header
  const lubPipe = makeMesh(
    'lubrication_unit',
    trackGeo(tracker, new THREE.CylinderGeometry(0.025, 0.025, 0.65, 10)),
    lubCopperMat,
  );
  lubPipe.position.set(0.38, 0.65, -0.1);
  lubGroup.add(lubPipe);

  // --- 1C. Hydraulic Power Pack (18.5 kW Motor + Pump + Accumulator + Filter, points 21–25) ---
  const motorBlueMat = createPartMat('hydraulic_power_pack', {
    color: 0x264b73,
    roughness: 0.42,
    metalness: 0.58,
  });
  const pumpCastMat = createPartMat('hydraulic_power_pack', {
    color: 0x475569,
    roughness: 0.44,
    metalness: 0.72,
  });
  const accumRedMat = createPartMat('hydraulic_power_pack', {
    color: 0x991b1b,
    roughness: 0.36,
    metalness: 0.35,
  });

  const powerPackGroup = new THREE.Group();
  powerPackGroup.name = 'HydraulicPowerPack';
  powerPackGroup.position.set(1.75, 0.42, 0.12);
  baseGroup.add(powerPackGroup);

  // 18.5 kW Electric Motor (horizontal TEFC with cooling fins)
  const motorBodyGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.34, 0.34, 0.92, 24));
  motorBodyGeo.rotateZ(Math.PI / 2);
  const motorBody = makeMesh('hydraulic_power_pack', motorBodyGeo, motorBlueMat);
  motorBody.position.set(-0.22, 0.44, 0);
  powerPackGroup.add(motorBody);

  // Motor feet
  const motorFoot = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.76, 0.14, 0.56)),
    motorBlueMat,
  );
  motorFoot.position.set(-0.22, 0.07, 0);
  powerPackGroup.add(motorFoot);

  // Cooling fins around motor housing
  const finGeo = trackGeo(tracker, new THREE.BoxGeometry(0.78, 0.035, 0.74));
  for (let i = 0; i < 6; i++) {
    const fin = makeMesh('hydraulic_power_pack', finGeo, motorBlueMat, false);
    fin.position.set(-0.22, 0.44, 0);
    fin.rotation.x = (i / 6) * Math.PI;
    powerPackGroup.add(fin);
  }

  // Terminal junction box on top of motor
  const motorJBox = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.18, 0.24)),
    motorBlueMat,
  );
  motorJBox.position.set(-0.22, 0.84, 0.12);
  powerPackGroup.add(motorJBox);

  // Bell housing & Servo Hydraulic Pump (point 22)
  const bellGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.24, 0.28, 0.26, 20));
  bellGeo.rotateZ(Math.PI / 2);
  const bellHousing = makeMesh('hydraulic_power_pack', bellGeo, pumpCastMat);
  bellHousing.position.set(0.36, 0.44, 0);
  powerPackGroup.add(bellHousing);

  const pumpBody = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.42, 0.36, 0.38)),
    pumpCastMat,
  );
  pumpBody.position.set(0.66, 0.44, 0);
  powerPackGroup.add(pumpBody);

  // Pressure Accumulator (point 21 — upright nitrogen bladder vessel)
  const accumBody = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CapsuleGeometry(0.19, 0.46, 10, 20)),
    accumRedMat,
  );
  accumBody.position.set(-0.78, 0.46, 0.46);
  powerPackGroup.add(accumBody);

  // High-pressure inline filter housing (point 25)
  const filterCan = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.11, 0.11, 0.46, 18)),
    pumpCastMat,
  );
  filterCan.position.set(0.68, 0.46, 0.48);
  powerPackGroup.add(filterCan);

  // Visible cooling impeller / coupling shaft on motor rear cowl (spins when MOTOR ON)
  const pumpShaftGroup = new THREE.Group();
  pumpShaftGroup.name = 'MotorCoolingFanHub';
  pumpShaftGroup.position.set(-0.71, 0.44, 0);
  powerPackGroup.add(pumpShaftGroup);
  const fanBladeGeo = trackGeo(tracker, new THREE.BoxGeometry(0.04, 0.44, 0.08));
  for (let b = 0; b < 3; b++) {
    const blade = makeMesh('hydraulic_power_pack', fanBladeGeo, pumpCastMat, false);
    blade.rotation.x = (b / 3) * Math.PI;
    pumpShaftGroup.add(blade);
  }

  // --- 1D. Hydraulic Oil Reservoir (ISO HM 46, points 33–36) ---
  const tankSteelMat = createPartMat('hydraulic_oil_tank', {
    color: 0x3b4554,
    roughness: 0.48,
    metalness: 0.56,
  });
  const oilSightMat = createPartMat('hydraulic_oil_tank', {
    color: 0xf59e0b,
    emissive: 0x92400e,
    emissiveIntensity: 0.28,
    roughness: 0.14,
    metalness: 0.08,
  });
  const tankAccentMat = createPartMat('hydraulic_oil_tank', {
    color: 0x94a3b8,
    roughness: 0.3,
    metalness: 0.8,
  });

  const oilTankGroup = new THREE.Group();
  oilTankGroup.name = 'HydraulicOilTank';
  oilTankGroup.position.set(4.36, 0.42, 0.04);
  baseGroup.add(oilTankGroup);

  const oilTankBody = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(3.05, 0.94, 1.98)),
    tankSteelMat,
  );
  oilTankBody.position.set(0, 0.47, 0);
  oilTankGroup.add(oilTankBody);

  // Clean-out access cover plate & bolts on front of tank
  const accessCover = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(1.12, 0.56, 0.06)),
    tankAccentMat,
  );
  accessCover.position.set(-0.48, 0.48, 1.0);
  oilTankGroup.add(accessCover);

  // Oil Level Sight Glass (point 36 — glowing amber HM 46 meniscus)
  const sightFrame = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.52, 0.08)),
    tankAccentMat,
  );
  sightFrame.position.set(0.68, 0.52, 1.0);
  oilTankGroup.add(sightFrame);

  const oilColumn = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.07, 0.38, 0.095)),
    oilSightMat,
    false,
  );
  oilColumn.position.set(0.68, 0.48, 1.01);
  oilTankGroup.add(oilColumn);

  // Return filter dome (point 29) & filler-breather cap on tank shoulder
  const returnFilterDome = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CylinderGeometry(0.16, 0.16, 0.24, 18)),
    tankAccentMat,
  );
  returnFilterDome.position.set(1.16, 0.86, 0.64);
  oilTankGroup.add(returnFilterDome);

  // --- 1E. Side Hydraulic Distribution Manifold (Bloc Hydraulique, ready for YV coils in Phase 3) ---
  const manifoldGroup = new THREE.Group();
  manifoldGroup.name = 'HydraulicManifoldGroup';
  manifoldGroup.position.set(-1.95, 0.94, D.baseWidth * 0.5 - 0.18);
  baseGroup.add(manifoldGroup);

  const manifoldBlockMat = createPartMat('hydraulic_manifold', {
    color: 0x64748b,
    roughness: 0.26,
    metalness: 0.82,
  });
  const manifoldPadMat = createPartMat('hydraulic_manifold', {
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.65,
  });
  const manifoldBrassMat = createPartMat('hydraulic_manifold', {
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.86,
  });

  const manifoldBlock = makeMesh(
    'hydraulic_manifold',
    trackGeo(tracker, new THREE.BoxGeometry(1.84, 0.5, 0.42)),
    manifoldBlockMat,
  );
  manifoldGroup.add(manifoldBlock);

  // Twin solid steel mounting legs anchoring manifold cleanly to lower plinth (y = 0.42)
  const manLegGeo = trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.28, 0.34));
  for (const lx of [-0.66, 0.66]) {
    const leg = makeMesh('hydraulic_manifold', manLegGeo, manifoldPadMat);
    leg.position.set(lx, -0.38, 0);
    manifoldGroup.add(leg);
  }

  // 6 machined CETOP directional valve assemblies + authentic BILLION 24V DC YV Solenoid Coils + DIN 43650 LEDs
  const solenoidLedMats = new Map<string, THREE.MeshStandardMaterial>();
  const sensorLedMats = new Map<string, THREE.MeshStandardMaterial>();
  const heaterGlowMats: THREE.MeshStandardMaterial[] = [];

  const valveBodyMat = createPartMat('manifold_solenoids', {
    color: 0x334155,
    roughness: 0.34,
    metalness: 0.78,
  });
  const coilHousingMat = createPartMat('manifold_solenoids', {
    color: 0x111827,
    roughness: 0.52,
    metalness: 0.22,
  });
  const dinPlugMat = createPartMat('manifold_solenoids', {
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.15,
  });
  const brassNutMat = createPartMat('manifold_solenoids', {
    color: 0xd97706,
    roughness: 0.26,
    metalness: 0.86,
  });

  const padGeo = trackGeo(tracker, new THREE.BoxGeometry(0.2, 0.16, 0.06));
  const cetopBodyGeo = trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.14, 0.12));
  const coilCylGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.04, 0.04, 0.1, 14));
  coilCylGeo.rotateZ(Math.PI / 2);
  const dinBoxGeo = trackGeo(tracker, new THREE.BoxGeometry(0.05, 0.052, 0.05));
  const ledGemGeo = trackGeo(tracker, new THREE.BoxGeometry(0.03, 0.024, 0.02));
  const brassCapGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.017, 0.017, 0.026, 10));
  brassCapGeo.rotateZ(Math.PI / 2);

  // Authentic Porcheson <-> BILLION workshop hydraulic valve table
  const manifoldStations: Array<{
    codes: [string, string];
  }> = [
    { codes: ['YV3', 'YV10'] },   // Y00 Fermeture / Y06-Y14 Ouverture moule
    { codes: ['YV4', 'YV18'] },   // Y17 Verrouillage 140T / Y14 Déverrouillage
    { codes: ['YV8', 'YV9'] },    // Y01 Avance / Y05 Recul groupe injecteur
    { codes: ['YV5', 'YV27'] },   // Y02 Injection / Y04 Retour injection VIS
    { codes: ['YV11', 'YV16'] },  // Y03 Rotation vis / Pression générale
    { codes: ['YV14', 'YV15'] },  // Y07 Sortie / Y10 Rentrée éjection hydraulique
  ];

  manifoldStations.forEach((station, i) => {
    const sx = -0.7 + i * 0.28;
    const subPlate = makeMesh('hydraulic_manifold', padGeo, manifoldPadMat);
    subPlate.position.set(sx, 0.06, 0.23);
    manifoldGroup.add(subPlate);

    // CETOP valve body mounted flush on sub-plate
    const vBody = makeMesh('manifold_solenoids', cetopBodyGeo, valveBodyMat);
    vBody.position.set(sx, 0.06, 0.31);
    manifoldGroup.add(vBody);

    // Left (A) and Right (B) 24V DC Solenoid Coils + DIN 43650 plugs + live status LEDs
    const sides: Array<{ dir: -1 | 1; code: string }> = [
      { dir: -1, code: station.codes[0] },
      { dir: 1, code: station.codes[1] },
    ];
    for (const s of sides) {
      const coil = makeMesh('manifold_solenoids', coilCylGeo, coilHousingMat);
      coil.position.set(sx + s.dir * 0.115, 0.06, 0.31);
      manifoldGroup.add(coil);

      const nut = makeMesh('manifold_solenoids', brassCapGeo, brassNutMat, false);
      nut.position.set(sx + s.dir * 0.17, 0.06, 0.31);
      manifoldGroup.add(nut);

      const dinPlug = makeMesh('manifold_solenoids', dinBoxGeo, dinPlugMat, false);
      dinPlug.position.set(sx + s.dir * 0.11, 0.145, 0.31);
      manifoldGroup.add(dinPlug);

      const ledMat = trackMat(
        tracker,
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.25,
        }),
      );
      solenoidLedMats.set(s.code, ledMat);
      const led = makeMesh('manifold_solenoids', ledGemGeo, ledMat, false);
      led.position.set(sx + s.dir * 0.11, 0.148, 0.338);
      manifoldGroup.add(led);
    }

    const testPlug = makeMesh(
      'hydraulic_manifold',
      trackGeo(tracker, new THREE.CylinderGeometry(0.025, 0.025, 0.07, 10)),
      manifoldBrassMat,
    );
    testPlug.rotation.x = Math.PI / 2;
    testPlug.position.set(sx, -0.14, 0.24);
    manifoldGroup.add(testPlug);
  });

  // Top shoulder proportional relief cartridges YP1 (Fermeture/Sécurité) & YV17 (Injection/Vis/Ejection) + LED for YP1
  const reliefCartGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.055, 0.055, 0.18, 14));
  for (const [rx, code] of [
    [-0.36, 'YP1'],
    [-0.14, 'YV17'],
  ] as const) {
    const cart = makeMesh('manifold_solenoids', reliefCartGeo, brassNutMat);
    cart.position.set(rx, 0.34, 0.06);
    manifoldGroup.add(cart);
    const cap = makeMesh('manifold_solenoids', dinBoxGeo, dinPlugMat, false);
    cap.position.set(rx, 0.45, 0.06);
    manifoldGroup.add(cap);
    const rLedMat = trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.25,
      }),
    );
    solenoidLedMats.set(code, rLedMat);
    const rLed = makeMesh('manifold_solenoids', ledGemGeo, rLedMat, false);
    rLed.position.set(rx, 0.45, 0.09);
    manifoldGroup.add(rLed);
  }

  // Mounted PRS 0-10V Oil Pressure Transducer & Manostats BP01 / BP02 / BP03 on manifold top ridge
  const sensorMetalMat = createPartMat('field_sensors', {
    color: 0xd1d5db,
    roughness: 0.22,
    metalness: 0.9,
  });
  const sensorBodyYellowMat = createPartMat('field_sensors', {
    color: 0xeab308,
    roughness: 0.36,
    metalness: 0.3,
  });
  const sensorBodyDarkMat = createPartMat('field_sensors', {
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.5,
  });
  const rulerTrackMat = createPartMat('field_sensors', {
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.85,
  });

  const prsHex = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.048, 0.048, 0.14, 6)),
    sensorMetalMat,
  );
  prsHex.position.set(-0.74, 0.32, 0.04);
  manifoldGroup.add(prsHex);
  const prsDin = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.075, 0.08, 0.075)),
    dinPlugMat,
  );
  prsDin.position.set(-0.74, 0.42, 0.04);
  manifoldGroup.add(prsDin);

  // BP01 (Pression générale 1), BP02 (Pression de gava), BP03 (Contrôle verrouillage) pressure switches
  const bpGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.13, 12));
  for (const bx of [0.14, 0.3, 0.46]) {
    const bpStem = makeMesh('manifold_solenoids', bpGeo, sensorMetalMat, false);
    bpStem.position.set(bx, 0.31, -0.02);
    manifoldGroup.add(bpStem);
    const bpCap = makeMesh('manifold_solenoids', dinBoxGeo, sensorBodyDarkMat, false);
    bpCap.position.set(bx, 0.39, -0.02);
    manifoldGroup.add(bpCap);
  }

  // System Pressure Manometer mounted cleanly on right shoulder of manifold
  const sysGauge = makeMesh(
    'hydraulic_manifold',
    trackGeo(tracker, new THREE.CylinderGeometry(0.105, 0.105, 0.06, 20)),
    createPartMat('hydraulic_manifold', {
      map: createGaugeDialTexture(tracker, 'HYD P1', '210 BAR'),
      roughness: 0.28,
      metalness: 0.24,
    }),
  );
  sysGauge.rotation.x = Math.PI / 2;
  sysGauge.position.set(0.74, 0.32, 0.16);
  manifoldGroup.add(sysGauge);

  // --- 1F. Rear Stationary Platen (Plateau Arrière / Sommier) ---
  const rearPlatenMat = createPartMat('rear_platen', {
    color: 0xbcb6a8,
    roughness: 0.46,
    metalness: 0.32,
  });
  const rearSteelMat = createPartMat('rear_platen', {
    color: 0x475569,
    roughness: 0.36,
    metalness: 0.78,
  });

  const rearPlatenGroup = new THREE.Group();
  rearPlatenGroup.name = 'RearPlatenGroup';
  rearPlatenGroup.position.set(D.rearPlatenX, D.axisY, 0);
  baseGroup.add(rearPlatenGroup);

  const rearMainPlate = makeMesh(
    'rear_platen',
    trackGeo(tracker, new THREE.BoxGeometry(0.38, 1.98, 1.98)),
    rearPlatenMat,
  );
  rearPlatenGroup.add(rearMainPlate);

  // Heavy foot gusset connecting Rear Platen cleanly down to base deck (y = 1.56)
  const rearFootH = D.axisY - 0.99 - D.baseTopY;
  const rearBaseMount = makeMesh(
    'rear_platen',
    trackGeo(tracker, new THREE.BoxGeometry(0.62, rearFootH + 0.12, 1.88)),
    rearSteelMat,
  );
  rearBaseMount.position.set(0, -0.99 - rearFootH * 0.5 + 0.04, 0);
  rearPlatenGroup.add(rearBaseMount);

  // 4 tie-bar locknuts on rear face (point 7)
  const locknutGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.155, 0.155, 0.15, 6));
  locknutGeo.rotateZ(Math.PI / 2);
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const nut = makeMesh('rear_platen', locknutGeo, rearSteelMat);
      nut.position.set(-0.26, sy * D.tieBarHalfY, sz * D.tieBarHalfZ);
      rearPlatenGroup.add(nut);
    }
  }

  // --- 1G. Fixed Center Platen (Plateau Fixe) ---
  const fixedPlatenMat = createPartMat('fixed_platen', {
    color: 0xc4beb0,
    roughness: 0.45,
    metalness: 0.3,
  });
  const fixedSteelMat = createPartMat('fixed_platen', {
    color: 0x3f4a5a,
    roughness: 0.36,
    metalness: 0.76,
  });

  const fixedPlatenGroup = new THREE.Group();
  fixedPlatenGroup.name = 'FixedPlatenGroup';
  fixedPlatenGroup.position.set(D.fixedPlatenX, D.axisY, 0);
  baseGroup.add(fixedPlatenGroup);

  // Build Fixed Platen with real open central sprue bore (4 framed slabs around center hole)
  const fpThick = 0.42;
  const fpTop = makeMesh(
    'fixed_platen',
    trackGeo(tracker, new THREE.BoxGeometry(fpThick, 0.74, 2.08)),
    fixedPlatenMat,
  );
  fpTop.position.set(0, 0.67, 0);
  fixedPlatenGroup.add(fpTop);

  const fpBot = makeMesh(
    'fixed_platen',
    trackGeo(tracker, new THREE.BoxGeometry(fpThick, 0.74, 2.08)),
    fixedPlatenMat,
  );
  fpBot.position.set(0, -0.67, 0);
  fixedPlatenGroup.add(fpBot);

  const fpFront = makeMesh(
    'fixed_platen',
    trackGeo(tracker, new THREE.BoxGeometry(fpThick, 0.6, 0.74)),
    fixedPlatenMat,
  );
  fpFront.position.set(0, 0, 0.67);
  fixedPlatenGroup.add(fpFront);

  const fpBack = makeMesh(
    'fixed_platen',
    trackGeo(tracker, new THREE.BoxGeometry(fpThick, 0.6, 0.74)),
    fixedPlatenMat,
  );
  fpBack.position.set(0, 0, -0.67);
  fixedPlatenGroup.add(fpBack);

  // Recessed nozzle entry ring inside Fixed Platen opening
  const nozzleRingGeo = trackGeo(tracker, new THREE.TorusGeometry(0.28, 0.055, 14, 28));
  nozzleRingGeo.rotateY(Math.PI / 2);
  const nozzleRing = makeMesh('fixed_platen', nozzleRingGeo, fixedSteelMat);
  nozzleRing.position.set(0.18, 0, 0);
  fixedPlatenGroup.add(nozzleRing);

  // Heavy lower bolster anchoring Fixed Platen flush to base deck
  const fpFootH = D.axisY - 1.04 - D.baseTopY;
  const fpFoot = makeMesh(
    'fixed_platen',
    trackGeo(tracker, new THREE.BoxGeometry(0.74, fpFootH + 0.1, 2.04)),
    fixedSteelMat,
  );
  fpFoot.position.set(0, -1.04 - fpFootH * 0.5 + 0.04, 0);
  fixedPlatenGroup.add(fpFoot);

  // 4 tie-bar locknuts on right face of Fixed Platen
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const nut = makeMesh('fixed_platen', locknutGeo, fixedSteelMat);
      nut.position.set(0.28, sy * D.tieBarHalfY, sz * D.tieBarHalfZ);
      fixedPlatenGroup.add(nut);
    }
  }

  // --- 1H. Four Chrome-Plated Horizontal Tie-Bars (4 Colonnes) ---
  const tieBarChromeMat = createPartMat('tie_bars', {
    color: 0xe6edf5,
    roughness: 0.13,
    metalness: 0.96,
  });
  const tieBarLen = D.fixedPlatenX + 0.36 - (D.rearPlatenX - 0.34);
  const tieBarCenterX = (D.fixedPlatenX + 0.36 + (D.rearPlatenX - 0.34)) * 0.5;
  const tieBarGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(D.tieBarRadius, D.tieBarRadius, tieBarLen, 24),
  );
  tieBarGeo.rotateZ(Math.PI / 2);

  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bar = makeMesh('tie_bars', tieBarGeo, tieBarChromeMat);
      bar.position.set(
        tieBarCenterX,
        D.axisY + sy * D.tieBarHalfY,
        sz * D.tieBarHalfZ,
      );
      baseGroup.add(bar);
    }
  }

  // --- 1I. BILLION Red Sliding Safety Doors (Front & Rear) ---
  const safetyDoorsGroup = new THREE.Group();
  safetyDoorsGroup.name = 'SafetyDoorsGroup';
  baseGroup.add(safetyDoorsGroup);

  const billionRedMat = createPartMat('safety_doors', {
    color: 0xc41e22,
    roughness: 0.34,
    metalness: 0.18,
  });
  const doorRailMat = createPartMat('safety_doors', {
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.78,
  });
  const doorHandleMat = createPartMat('safety_doors', {
    color: 0x0f172a,
    roughness: 0.55,
    metalness: 0.25,
  });
  const polycarbonateMat = createPartMat('safety_doors', {
    color: 0xbfe6ff,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Top & bottom stationary guide rails spanning the clamping bay
  const railSpan = 5.45;
  const railCenterX = -2.4;
  for (const side of [-1, 1]) {
    const railZ = side * D.safetyDoorZ;
    const topRail = makeMesh(
      'safety_doors',
      trackGeo(tracker, new THREE.BoxGeometry(railSpan, 0.08, 0.09)),
      doorRailMat,
      false,
    );
    topRail.position.set(railCenterX, D.axisY + 1.18, railZ);
    safetyDoorsGroup.add(topRail);

    const botRail = makeMesh(
      'safety_doors',
      trackGeo(tracker, new THREE.BoxGeometry(railSpan, 0.08, 0.09)),
      doorRailMat,
      false,
    );
    botRail.position.set(railCenterX, D.baseTopY + 0.06, railZ);
    safetyDoorsGroup.add(botRail);
  }

  const buildSlidingDoorLeaf = (name: string, zPos: number): THREE.Group => {
    const door = new THREE.Group();
    door.name = name;
    door.position.set(-1.35, 0, zPos);

    const doorW = 2.68;
    const doorBotY = D.baseTopY + 0.1;
    const doorTopY = D.axisY + 1.14;
    const doorH = doorTopY - doorBotY;
    const frameW = 0.22;
    const depth = 0.065;

    // Top & bottom red steel rails
    const topBar = makeMesh(
      'safety_doors',
      trackGeo(tracker, new THREE.BoxGeometry(doorW, frameW, depth)),
      billionRedMat,
    );
    topBar.position.set(0, doorTopY - frameW * 0.5, 0);
    door.add(topBar);

    const botBar = makeMesh(
      'safety_doors',
      trackGeo(tracker, new THREE.BoxGeometry(doorW, frameW + 0.12, depth)),
      billionRedMat,
    );
    botBar.position.set(0, doorBotY + (frameW + 0.12) * 0.5, 0);
    door.add(botBar);

    // Left & right red stiles
    const innerH = doorH - frameW - (frameW + 0.12);
    const innerCenterY = doorBotY + frameW + 0.12 + innerH * 0.5;
    for (const sx of [-1, 1]) {
      const stile = makeMesh(
        'safety_doors',
        trackGeo(tracker, new THREE.BoxGeometry(frameW, innerH, depth)),
        billionRedMat,
      );
      stile.position.set(sx * (doorW * 0.5 - frameW * 0.5), innerCenterY, 0);
      door.add(stile);
    }

    // Clear polycarbonate viewing pane
    const pane = makeMesh(
      'safety_doors',
      trackGeo(
        tracker,
        new THREE.BoxGeometry(doorW - frameW * 2, innerH, 0.018),
      ),
      polycarbonateMat,
      false,
      false,
    );
    pane.position.set(0, innerCenterY, 0);
    door.add(pane);

    // Ergonomic black vertical grab handle on outer face
    const outSign = Math.sign(zPos);
    const handle = makeMesh(
      'safety_doors',
      trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.026, 0.48, 12)),
      doorHandleMat,
      false,
    );
    handle.position.set(doorW * 0.5 - 0.11, innerCenterY, outSign * 0.09);
    door.add(handle);

    return door;
  };

  const frontSafetyDoor = buildSlidingDoorLeaf('FrontSafetyDoor', D.safetyDoorZ);
  const rearSafetyDoor = buildSlidingDoorLeaf('RearSafetyDoor', -D.safetyDoorZ);
  safetyDoorsGroup.add(frontSafetyDoor, rearSafetyDoor);

  // Signature BILLION Red top protective hood trim framing the safety door rails cleanly
  const doorHeaderTrim = makeMesh(
    'safety_doors',
    trackGeo(tracker, new THREE.BoxGeometry(railSpan, 0.07, 0.11)),
    billionRedMat,
    false,
  );
  doorHeaderTrim.position.set(railCenterX, D.axisY + 1.24, D.safetyDoorZ);
  safetyDoorsGroup.add(doorHeaderTrim);

  // --- 1J. Mounted Physical Field Sensors (LS1/LS3 Front Door, LS2/LS4 Rear Door, AD1 Clamping Ruler, AD2 Injection Ruler) ---
  const addDoorLimitSwitch = (
    name: string,
    x: number,
    y: number,
    z: number,
    pinCodes: [string, string],
  ) => {
    const swGroup = new THREE.Group();
    swGroup.name = name;
    swGroup.position.set(x, y, z);
    baseGroup.add(swGroup);

    const body = makeMesh(
      'field_sensors',
      trackGeo(tracker, new THREE.BoxGeometry(0.12, 0.16, 0.09)),
      sensorBodyYellowMat,
    );
    swGroup.add(body);

    const head = makeMesh(
      'field_sensors',
      trackGeo(tracker, new THREE.BoxGeometry(0.1, 0.07, 0.08)),
      sensorBodyDarkMat,
    );
    head.position.set(0, 0.11, 0);
    swGroup.add(head);

    // Roller lever arm touching door cam
    const roller = makeMesh(
      'field_sensors',
      trackGeo(tracker, new THREE.CylinderGeometry(0.025, 0.025, 0.04, 12)),
      sensorMetalMat,
      false,
    );
    roller.rotation.x = Math.PI / 2;
    roller.position.set(-0.04, 0.16, 0);
    swGroup.add(roller);

    for (let idx = 0; idx < pinCodes.length; idx++) {
      const lMat = trackMat(
        tracker,
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 0.7,
          roughness: 0.2,
        }),
      );
      sensorLedMats.set(pinCodes[idx], lMat);
      const led = makeMesh(
        'field_sensors',
        trackGeo(tracker, new THREE.BoxGeometry(0.032, 0.026, 0.02)),
        lMat,
        false,
      );
      led.position.set(-0.025 + idx * 0.05, 0.02, z > 0 ? 0.05 : -0.05);
      swGroup.add(led);
    }
  };

  // Front safety door dual switches LS1 (X00) & LS3 (X01)
  addDoorLimitSwitch(
    'FrontDoorSwitches_LS1_LS3',
    -0.02,
    D.baseTopY + 0.12,
    D.safetyDoorZ - 0.05,
    ['X00', 'X01'],
  );
  // Rear safety door dual switches LS2 (X15) & LS4 (X16)
  addDoorLimitSwitch(
    'RearDoorSwitches_LS2_LS4',
    -0.02,
    D.baseTopY + 0.12,
    -D.safetyDoorZ + 0.05,
    ['X15', 'X16'],
  );

  // AD1 Linear Potentiometer Ruler mounted along clamping bed (+Z side outside tie-bars)
  const ad1TrackLen = 2.65;
  const ad1Track = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(ad1TrackLen, 0.075, 0.085)),
    rulerTrackMat,
  );
  ad1Track.position.set(-3.05, D.baseTopY + 0.16, 0.94);
  baseGroup.add(ad1Track);

  for (const endX of [-3.05 - ad1TrackLen * 0.5, -3.05 + ad1TrackLen * 0.5]) {
    const endBlk = makeMesh(
      'field_sensors',
      trackGeo(tracker, new THREE.BoxGeometry(0.09, 0.12, 0.11)),
      sensorBodyDarkMat,
    );
    endBlk.position.set(endX, D.baseTopY + 0.16, 0.94);
    baseGroup.add(endBlk);
  }

  const ad1WiperGroup = new THREE.Group();
  ad1WiperGroup.name = 'AD1_MoldRulerWiper';
  ad1WiperGroup.position.set(D.movingPlatenOpenX, D.baseTopY + 0.16, 0.94);
  baseGroup.add(ad1WiperGroup);
  const ad1WiperSlider = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.11, 0.13)),
    sensorBodyYellowMat,
  );
  ad1WiperGroup.add(ad1WiperSlider);
  const ad1LinkArm = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.08, 0.08, 0.26)),
    sensorMetalMat,
    false,
  );
  ad1LinkArm.position.set(0, 0.04, -0.15);
  ad1WiperGroup.add(ad1LinkArm);

  // AD2 Linear Potentiometer Ruler mounted along injection carriage slideway
  const ad2TrackLen = 2.05;
  const ad2Track = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(ad2TrackLen, 0.075, 0.085)),
    rulerTrackMat,
  );
  ad2Track.position.set(4.55, D.baseTopY + 0.24, 0.92);
  baseGroup.add(ad2Track);

  const ad2WiperGroup = new THREE.Group();
  ad2WiperGroup.name = 'AD2_ScrewRulerWiper';
  ad2WiperGroup.position.set(D.carriageRearX, D.baseTopY + 0.24, 0.92);
  baseGroup.add(ad2WiperGroup);
  const ad2WiperSlider = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.15, 0.11, 0.13)),
    sensorBodyYellowMat,
  );
  ad2WiperGroup.add(ad2WiperSlider);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. ClampingGroup (Moving Platen, 5-Point Double-Toggle, Split Bakelite Mold,
  //    Hydraulic Ejector)
  // ═══════════════════════════════════════════════════════════════════════════
  const clampingGroup = new THREE.Group();
  clampingGroup.name = 'ClampingGroup';
  rootGroup.add(clampingGroup);

  // --- 2A. Moving Platen (Plateau Mobile) ---
  const movingPlatenGroup = new THREE.Group();
  movingPlatenGroup.name = 'MovingPlatenGroup';
  movingPlatenGroup.position.set(D.movingPlatenOpenX, D.axisY, 0);
  clampingGroup.add(movingPlatenGroup);

  const movPlatenMat = createPartMat('moving_platen', {
    color: 0xc5bfb2,
    roughness: 0.44,
    metalness: 0.34,
  });
  const bronzeBushingMat = createPartMat('moving_platen', {
    color: 0xc2812a,
    roughness: 0.26,
    metalness: 0.86,
  });

  const movPlate = makeMesh(
    'moving_platen',
    trackGeo(tracker, new THREE.BoxGeometry(0.36, 1.94, 1.94)),
    movPlatenMat,
  );
  movingPlatenGroup.add(movPlate);

  // 4 long bronze guide sleeves coaxial with the 4 tie-bars (points 13–14, 17–18)
  const sleeveGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.155, 0.155, 0.62, 22));
  sleeveGeo.rotateZ(Math.PI / 2);
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const sleeve = makeMesh('moving_platen', sleeveGeo, bronzeBushingMat);
      sleeve.position.set(-0.08, sy * D.tieBarHalfY, sz * D.tieBarHalfZ);
      movingPlatenGroup.add(sleeve);
    }
  }

  // Twin bronze lower sliding shoes riding directly on clamping slideways (y = baseTopY + 0.11)
  const shoeBotY = D.baseTopY + 0.11;
  const shoeH = D.axisY - 0.97 - shoeBotY;
  const shoeGeo = trackGeo(tracker, new THREE.BoxGeometry(0.68, Math.max(0.14, shoeH + 0.08), 0.28));
  for (const sz of [-0.68, 0.68]) {
    const shoe = makeMesh('moving_platen', shoeGeo, bronzeBushingMat);
    shoe.position.set(-0.04, -0.97 - shoeH * 0.5 + 0.04, sz);
    movingPlatenGroup.add(shoe);
  }

  // --- 2B. Hydraulic Ejector (Éjecteur, mounted centrally behind Moving Platen) ---
  const ejectorGroup = new THREE.Group();
  ejectorGroup.name = 'HydraulicEjectorGroup';
  ejectorGroup.position.set(-0.22, 0, 0); // local to movingPlatenGroup
  movingPlatenGroup.add(ejectorGroup);

  const ejectorBodyMat = createPartMat('ejector_unit', {
    color: 0x3b4859,
    roughness: 0.36,
    metalness: 0.78,
  });
  const ejectorChromeMat = createPartMat('ejector_unit', {
    color: 0xe2e8f0,
    roughness: 0.15,
    metalness: 0.94,
  });

  const ejCylGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.15, 0.15, 0.52, 22));
  ejCylGeo.rotateZ(Math.PI / 2);
  const ejCyl = makeMesh('ejector_unit', ejCylGeo, ejectorBodyMat);
  ejCyl.position.set(-0.34, 0, 0);
  ejectorGroup.add(ejCyl);

  const ejPlate = makeMesh(
    'ejector_unit',
    trackGeo(tracker, new THREE.BoxGeometry(0.08, 0.56, 0.56)),
    ejectorBodyMat,
  );
  ejPlate.position.set(-0.12, 0, 0);
  ejectorGroup.add(ejPlate);

  const ejGuideGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.42, 12));
  ejGuideGeo.rotateZ(Math.PI / 2);
  for (const sz of [-0.2, 0.2]) {
    const rod = makeMesh('ejector_unit', ejGuideGeo, ejectorChromeMat);
    rod.position.set(-0.22, 0, sz);
    ejectorGroup.add(rod);
  }

  // --- 2C. Split Bakelite Mold (Moving Half + Fixed Half) ---
  const moldSteelMat = createPartMat('bakelite_mold', {
    color: 0x4b5563,
    roughness: 0.26,
    metalness: 0.84,
  });
  const moldCavityMat = createPartMat('bakelite_mold', {
    color: 0x1f2937,
    roughness: 0.22,
    metalness: 0.88,
  });
  const moldHeaterBrassMat = createPartMat('bakelite_mold', {
    color: 0xea580c,
    roughness: 0.32,
    metalness: 0.72,
  });

  // Moving Mold Half (attached to Moving Platen right face)
  const movingMoldGroup = new THREE.Group();
  movingMoldGroup.name = 'MovingMoldGroup';
  movingMoldGroup.position.set(0.18, 0, 0); // local to movingPlatenGroup (world x = -2.07)
  movingPlatenGroup.add(movingMoldGroup);

  const movBackPlate = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.12, 1.32, 1.32)),
    moldSteelMat,
  );
  movBackPlate.position.set(0.06, 0, 0);
  movingMoldGroup.add(movBackPlate);

  const movCavityBlock = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.54, 1.12, 1.12)),
    moldSteelMat,
  );
  movCavityBlock.position.set(0.39, 0, 0);
  movingMoldGroup.add(movCavityBlock);

  // Raised Bakelite core boss visible in the daylight opening
  const coreBoss = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.54, 0.54)),
    moldCavityMat,
  );
  coreBoss.position.set(0.72, 0, 0);
  movingMoldGroup.add(coreBoss);

  // Mold guide leader pins projecting toward fixed mold
  const leaderPinGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.28, 14));
  leaderPinGeo.rotateZ(Math.PI / 2);
  for (const sy of [-0.42, 0.42]) {
    for (const sz of [-0.42, 0.42]) {
      const pin = makeMesh('bakelite_mold', leaderPinGeo, ejectorChromeMat);
      pin.position.set(0.76, sy, sz);
      movingMoldGroup.add(pin);
    }
  }

  // 3-Resistor Star (Étoile ★ / Y · 380V 3Ph) Heating Bank on Moving Mold Half (KM2 · Groupe 2)
  const movMoldHeaterMat = createPartMat('bakelite_mold', {
    color: 0xea580c,
    roughness: 0.3,
    metalness: 0.68,
  });
  const moldStarCopperMat = createPartMat('bakelite_mold', {
    color: 0xd97736,
    roughness: 0.22,
    metalness: 0.9,
  });
  const moldCeramicMat = createPartMat('bakelite_mold', {
    color: 0xe2e8f0,
    roughness: 0.55,
    metalness: 0.06,
  });
  heaterGlowMats.push(movMoldHeaterMat);

  const moldResCylGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.32, 14));
  moldResCylGeo.rotateZ(Math.PI / 2);
  const moldTermPostGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.09, 10));
  const moldStarBarGeo = trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.048, 0.66));
  const moldBaseBlockGeo = trackGeo(tracker, new THREE.BoxGeometry(0.46, 0.05, 0.78));
  const frontStarBackGeo = trackGeo(tracker, new THREE.BoxGeometry(0.42, 0.68, 0.04));
  const frontStarBarGeo = trackGeo(tracker, new THREE.BoxGeometry(0.052, 0.62, 0.042));
  const frontResCylGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.28, 14));
  frontResCylGeo.rotateZ(Math.PI / 2);

  const addMoldStarBank = (
    targetGroup: THREE.Group,
    centerX: number,
    starSideDir: -1 | 1,
    resMat: THREE.MeshStandardMaterial,
  ) => {
    // Top 3-resistor Star bank on insulated steatite base (y = 0.56)
    const basePl = makeMesh('bakelite_mold', moldBaseBlockGeo, moldCeramicMat, false);
    basePl.position.set(centerX, 0.585, 0);
    targetGroup.add(basePl);

    for (const rz of [-0.26, 0, 0.26]) {
      const resTube = makeMesh('bakelite_mold', moldResCylGeo, resMat);
      resTube.position.set(centerX, 0.64, rz);
      targetGroup.add(resTube);

      const phPost = makeMesh('bakelite_mold', moldTermPostGeo, moldStarCopperMat, false);
      phPost.position.set(centerX - starSideDir * 0.16, 0.69, rz);
      targetGroup.add(phPost);
    }

    const starBar = makeMesh('bakelite_mold', moldStarBarGeo, moldStarCopperMat);
    starBar.position.set(centerX + starSideDir * 0.17, 0.655, 0);
    targetGroup.add(starBar);

    // Front-face (+Z = 0.56) 3-Resistor Star (★ Étoile) cartridge junction panel clearly visible from operator side
    const fBase = makeMesh('bakelite_mold', frontStarBackGeo, moldCeramicMat, false);
    fBase.position.set(centerX, 0, 0.58);
    targetGroup.add(fBase);

    for (const ry of [-0.22, 0, 0.22]) {
      const fRes = makeMesh('bakelite_mold', frontResCylGeo, resMat);
      fRes.position.set(centerX, ry, 0.618);
      targetGroup.add(fRes);

      const fPost = makeMesh('bakelite_mold', moldTermPostGeo, moldStarCopperMat, false);
      fPost.rotation.x = Math.PI / 2;
      fPost.position.set(centerX - starSideDir * 0.15, ry, 0.635);
      targetGroup.add(fPost);
    }

    // Vertical copper Star (★ Point Étoile) neutral tie-bar shorting all 3 front resistor ends together
    const fStarBar = makeMesh('bakelite_mold', frontStarBarGeo, moldStarCopperMat);
    fStarBar.position.set(centerX + starSideDir * 0.155, 0, 0.635);
    targetGroup.add(fStarBar);
  };

  addMoldStarBank(movingMoldGroup, 0.38, 1, movMoldHeaterMat);

  // Mounted K4 thermocouple probe head clamped onto Moving Mold heater block
  const k4Probe = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10)),
    sensorMetalMat,
    false,
  );
  k4Probe.position.set(0.38, 0.74, 0.44);
  movingMoldGroup.add(k4Probe);

  // Fixed Mold Half (mounted directly against Fixed Platen left face at world x = 0.04)
  const fixedMoldGroup = new THREE.Group();
  fixedMoldGroup.name = 'FixedMoldGroup';
  fixedMoldGroup.position.set(D.fixedPlatenX - 0.21, D.axisY, 0);
  clampingGroup.add(fixedMoldGroup);

  const fixBackPlate = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.12, 1.32, 1.32)),
    moldSteelMat,
  );
  fixBackPlate.position.set(-0.06, 0, 0);
  fixedMoldGroup.add(fixBackPlate);

  const fixCavityBlock = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.54, 1.12, 1.12)),
    moldSteelMat,
  );
  fixCavityBlock.position.set(-0.39, 0, 0);
  fixedMoldGroup.add(fixCavityBlock);

  // Recessed cavity impression plate facing moving mold
  const cavityFace = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.06, 0.62, 0.62)),
    moldCavityMat,
  );
  cavityFace.position.set(-0.68, 0, 0);
  fixedMoldGroup.add(cavityFace);

  // 3-Resistor Star (Étoile ★ / Y · 380V 3Ph) Heating Bank on Fixed Mold Half (KM1 · Groupe 1)
  const fixMoldHeaterMat = createPartMat('bakelite_mold', {
    color: 0xea580c,
    roughness: 0.3,
    metalness: 0.68,
  });
  heaterGlowMats.push(fixMoldHeaterMat);
  addMoldStarBank(fixedMoldGroup, -0.38, -1, fixMoldHeaterMat);

  // Mounted K5 thermocouple probe head on Fixed Mold
  const k5Probe = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10)),
    sensorMetalMat,
    false,
  );
  k5Probe.position.set(-0.38, 0.74, 0.44);
  fixedMoldGroup.add(k5Probe);

  // Bakelite Degassing Steam/Gas Vent Plumes at Mold Parting Line (visible ONLY during Degassing Vent)
  const degasVentGroup = new THREE.Group();
  degasVentGroup.name = 'BakeliteDegassingVentGroup';
  degasVentGroup.position.set(D.fixedPlatenX - 0.9, D.axisY, 0);
  degasVentGroup.visible = false;
  clampingGroup.add(degasVentGroup);
  const ventMat = trackMat(
    tracker,
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  for (const [vx, vy, vz, vr] of [
    [0, 0.42, 0.45, 0.12],
    [0, 0.66, 0.28, 0.16],
    [0, 0.56, -0.35, 0.14],
    [0, 0.84, 0.05, 0.18],
  ] as const) {
    const puff = new THREE.Mesh(
      trackGeo(tracker, new THREE.SphereGeometry(vr, 12, 10)),
      ventMat,
    );
    puff.position.set(vx, vy, vz);
    degasVentGroup.add(puff);
  }

  // --- 2D. Single V-Toggle Mechanism, Center Pivot (Ancrage Central) & Dual Hydraulic Cylinders ---
  const toggleRoot = new THREE.Group();
  toggleRoot.name = 'SingleVToggleMechanismGroup';
  clampingGroup.add(toggleRoot);

  const toggleCastMat = createPartMat('toggle_mechanism', {
    color: 0x3b4758,
    roughness: 0.34,
    metalness: 0.78,
  });
  const toggleArmMat = createPartMat('toggle_mechanism', {
    color: 0x526174,
    roughness: 0.3,
    metalness: 0.82,
  });
  const toggleSecCylMat = createPartMat('toggle_mechanism', {
    color: 0x0284c7,
    roughness: 0.34,
    metalness: 0.62,
  });
  const togglePinMat = createPartMat('toggle_mechanism', {
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.88,
  });
  const toggleChromeMat = createPartMat('toggle_mechanism', {
    color: 0xe8eef5,
    roughness: 0.14,
    metalness: 0.95,
  });

  // Initial kinematic solution at open state (clampProgress = 0, mainCylRetract = 1)
  const initToggle = solveVToggleGeometry(0, 1);

  // 1. Main Rear Hydraulic Cylinder (Vérin Principal: x = -6.42 → -5.14)
  const clampingCylinderGroup = new THREE.Group();
  clampingCylinderGroup.name = 'MainHydraulicCylinderGroup';
  toggleRoot.add(clampingCylinderGroup);

  const clampCylLen = Math.abs(D.clampingCylinderRearX - (D.rearPlatenX - 0.19));
  const clampCylGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.32, 0.32, clampCylLen, 28),
  );
  clampCylGeo.rotateZ(Math.PI / 2);
  const clampCyl = makeMesh('toggle_mechanism', clampCylGeo, toggleCastMat);
  clampCyl.position.set(
    (D.clampingCylinderRearX + (D.rearPlatenX - 0.19)) * 0.5,
    D.axisY,
    0,
  );
  clampingCylinderGroup.add(clampCyl);

  const clampEndCap = makeMesh(
    'toggle_mechanism',
    trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.82, 0.82)),
    toggleArmMat,
  );
  clampEndCap.position.set(D.clampingCylinderRearX, D.axisY, 0);
  clampingCylinderGroup.add(clampEndCap);

  const clampFrontFlange = makeMesh(
    'toggle_mechanism',
    trackGeo(tracker, new THREE.BoxGeometry(0.12, 0.82, 0.82)),
    toggleArmMat,
  );
  clampFrontFlange.position.set(D.rearPlatenX - 0.24, D.axisY, 0);
  clampingCylinderGroup.add(clampFrontFlange);

  const cylTieBoltGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.026, 0.026, clampCylLen + 0.14, 10),
  );
  cylTieBoltGeo.rotateZ(Math.PI / 2);
  for (const sy of [-0.32, 0.32]) {
    for (const sz of [-0.32, 0.32]) {
      const bolt = makeMesh('toggle_mechanism', cylTieBoltGeo, toggleChromeMat, false);
      bolt.position.set(
        (D.clampingCylinderRearX + (D.rearPlatenX - 0.19)) * 0.5,
        D.axisY + sy,
        sz,
      );
      clampingCylinderGroup.add(bolt);
    }
  }

  // Twin chrome horizontal guide bars carrying the crosshead along axisY
  const crossGuideGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 1.48, 14));
  crossGuideGeo.rotateZ(Math.PI / 2);
  for (const sz of [-0.38, 0.38]) {
    const gBar = makeMesh('toggle_mechanism', crossGuideGeo, toggleChromeMat, false);
    gBar.position.set(D.rearPlatenX + 0.92, D.axisY, sz);
    clampingCylinderGroup.add(gBar);
  }

  // Moving piston rod of Vérin Principal (slides smoothly inside crosshead lock-release collar)
  const mainCylinderRodGroup = new THREE.Group();
  mainCylinderRodGroup.name = 'MainCylinderPistonRod';
  mainCylinderRodGroup.position.set(initToggle.mainCylRodTipX, D.axisY, 0);
  toggleRoot.add(mainCylinderRodGroup);

  const mainRodLen = 1.56;
  const mainRodGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.105, 0.105, mainRodLen, 22),
  );
  mainRodGeo.rotateZ(Math.PI / 2);
  const mainRodMesh = makeMesh('toggle_mechanism', mainRodGeo, toggleChromeMat);
  mainRodMesh.position.set(-mainRodLen * 0.5, 0, 0);
  mainCylinderRodGroup.add(mainRodMesh);

  const mainRodFlange = makeMesh(
    'toggle_mechanism',
    trackGeo(tracker, new THREE.CylinderGeometry(0.145, 0.145, 0.09, 20)),
    togglePinMat,
  );
  mainRodFlange.rotation.z = Math.PI / 2;
  mainRodFlange.position.set(0.04, 0, 0);
  mainCylinderRodGroup.add(mainRodFlange);

  // 2. Crosshead Yoke (couples Main Cylinder rod to lower V-Toggle Drive Link)
  const crossheadGroup = new THREE.Group();
  crossheadGroup.name = 'CrossheadYokeGroup';
  crossheadGroup.position.set(initToggle.crossheadX, D.axisY, 0);
  toggleRoot.add(crossheadGroup);

  const crossheadTopBlock = makeMesh(
    'toggle_mechanism',
    trackGeo(tracker, new THREE.BoxGeometry(0.36, 0.44, 0.96)),
    toggleCastMat,
  );
  crossheadGroup.add(crossheadTopBlock);

  // Bronze lock-release sleeve at rear of crosshead where Main Cylinder rod seats/unseats during Degassing
  const lockSleeve = makeMesh(
    'toggle_mechanism',
    trackGeo(tracker, new THREE.CylinderGeometry(0.155, 0.155, 0.28, 20)),
    togglePinMat,
  );
  lockSleeve.rotation.z = Math.PI / 2;
  lockSleeve.position.set(-0.22, 0, 0);
  crossheadGroup.add(lockSleeve);

  // Vertical yoke strut reaching down to crosshead drive pin (y = crossheadPinY)
  const yokeDropLen = Math.abs(D.axisY - initToggle.crossheadPinY);
  const crossheadDrop = makeMesh(
    'toggle_mechanism',
    trackGeo(tracker, new THREE.BoxGeometry(0.24, yokeDropLen + 0.14, 0.34)),
    toggleCastMat,
  );
  crossheadDrop.position.set(0, -yokeDropLen * 0.5, 0);
  crossheadGroup.add(crossheadDrop);

  const crossPinGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.068, 0.068, 0.56, 18));
  crossPinGeo.rotateX(Math.PI / 2);
  const crossLowerPin = makeMesh('toggle_mechanism', crossPinGeo, togglePinMat);
  crossLowerPin.position.set(0, -yokeDropLen, 0);
  crossheadGroup.add(crossLowerPin);

  // 3. Single V-Toggle Arms (RearVLink + FrontVLink forming clear V when open, straight when locked)
  const buildToggleLinkPair = (
    name: string,
    x1: number,
    y1: number,
    len: number,
    angle: number,
    width: number,
    thickness: number,
    zPlanes: number[],
  ): THREE.Group => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x1, y1, 0);
    group.rotation.z = angle;

    const geo = createExtrudedLinkGeometry(tracker, len, width, thickness);
    for (const zOff of zPlanes) {
      const arm = makeMesh('toggle_mechanism', geo, toggleArmMat);
      arm.position.z = zOff;
      group.add(arm);
    }
    toggleRoot.add(group);
    return group;
  };

  const rearVLink = buildToggleLinkPair(
    'SingleV_RearArm',
    initToggle.rearLug.x,
    initToggle.rearLug.y,
    initToggle.rearLinkLength,
    initToggle.rearLinkAngle,
    0.24,
    0.12,
    [-0.4, 0.4],
  );

  const frontVLink = buildToggleLinkPair(
    'SingleV_FrontArm',
    initToggle.knuckle.x,
    initToggle.knuckle.y,
    initToggle.frontLinkLength,
    initToggle.frontLinkAngle,
    0.24,
    0.12,
    [-0.26, 0.26],
  );

  const driveLink = buildToggleLinkPair(
    'SingleV_DriveLink',
    initToggle.crossheadX,
    initToggle.crossheadPinY,
    initToggle.driveLinkLength,
    initToggle.driveLinkAngle,
    0.18,
    0.1,
    [-0.14, 0.14],
  );

  // Central V-Knuckle Pin & Hub (moves dynamically with knuckle)
  const knucklePinGroup = new THREE.Group();
  knucklePinGroup.name = 'SingleV_KnucklePinHub';
  knucklePinGroup.position.set(initToggle.knuckle.x, initToggle.knuckle.y, 0);
  toggleRoot.add(knucklePinGroup);

  const knPinGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.082, 0.082, 1.08, 20));
  knPinGeo.rotateX(Math.PI / 2);
  knucklePinGroup.add(makeMesh('toggle_mechanism', knPinGeo, togglePinMat));
  knucklePinGroup.add(
    makeMesh(
      'toggle_mechanism',
      trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.26, 0.36)),
      toggleCastMat,
    ),
  );

  // Fixed rear & moving platen clevis ears + turned hinge pins
  const addStaticPin = (parent: THREE.Group, x: number, y: number, length = 1.04) => {
    const pGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.072, 0.072, length, 18));
    pGeo.rotateX(Math.PI / 2);
    const pin = makeMesh('toggle_mechanism', pGeo, togglePinMat);
    pin.position.set(x, y, 0);
    parent.add(pin);
  };

  addStaticPin(toggleRoot, initToggle.rearLug.x, initToggle.rearLug.y, 1.08);
  const earGeo = trackGeo(tracker, new THREE.BoxGeometry(0.3, 0.34, 0.14));
  for (const zOff of [-0.52, 0.52]) {
    const rEar = makeMesh('toggle_mechanism', earGeo, toggleCastMat);
    rEar.position.set(initToggle.rearLug.x - 0.09, initToggle.rearLug.y, zOff);
    toggleRoot.add(rEar);

    // Moving platen ears attached directly to movingPlatenGroup so they translate with the platen!
    const mEar = makeMesh('toggle_mechanism', earGeo, toggleCastMat);
    mEar.position.set(-0.24, 0, zOff * 0.72);
    movingPlatenGroup.add(mEar);
  }
  addStaticPin(movingPlatenGroup, -0.24, 0, 0.92);

  // 4. Stationary Center Pivot / Anchor Bridge (Pivot / Ancrage Central) & Secondary Small Cylinder (Vérin Secondaire)
  // Built with a heavy rear stanchion + overhead upper-tie-bar bridge + front upper-tie-bar saddle clamp
  // so the operator side (+Z) has an unobstructed view of the V-Toggle knuckle and Secondary Cylinder.
  const centerPivotGroup = new THREE.Group();
  centerPivotGroup.name = 'CenterPivotAnchorGroup';
  toggleRoot.add(centerPivotGroup);

  const upperTieBarY = D.axisY + D.tieBarHalfY; // 3.78
  const stanchionH = upperTieBarY + 0.12 - D.baseTopY;
  const rearStanchion = makeMesh(
    'toggle_mechanism',
    trackGeo(tracker, new THREE.BoxGeometry(0.28, stanchionH, 0.2)),
    toggleCastMat,
  );
  rearStanchion.position.set(
    initToggle.secCylPivot.x,
    D.baseTopY + stanchionH * 0.5,
    -0.84,
  );
  centerPivotGroup.add(rearStanchion);

  // Saddle clamp resting atop front upper tie-bar (leaves lower operator bay 100% open)
  const frontUpperSaddle = makeMesh(
    'toggle_mechanism',
    trackGeo(tracker, new THREE.BoxGeometry(0.32, 0.26, 0.26)),
    toggleCastMat,
  );
  frontUpperSaddle.position.set(initToggle.secCylPivot.x, upperTieBarY + 0.02, D.tieBarHalfZ);
  centerPivotGroup.add(frontUpperSaddle);

  // Overhead anchor cross-beam spanning from rear stanchion to front upper tie-bar saddle
  const bridgeBeam = makeMesh(
    'toggle_mechanism',
    trackGeo(tracker, new THREE.BoxGeometry(0.34, 0.18, 1.84)),
    toggleCastMat,
  );
  bridgeBeam.position.set(initToggle.secCylPivot.x, upperTieBarY + 0.14, -0.02);
  centerPivotGroup.add(bridgeBeam);

  // Twin central clevis cheek plates hanging down from overhead bridge to secCylPivot.y
  const cheekDropH = upperTieBarY + 0.14 - initToggle.secCylPivot.y + 0.14;
  const cheekGeo = trackGeo(tracker, new THREE.BoxGeometry(0.28, cheekDropH, 0.08));
  for (const cz of [-0.19, 0.19]) {
    const cheek = makeMesh('toggle_mechanism', cheekGeo, toggleArmMat);
    cheek.position.set(
      initToggle.secCylPivot.x,
      initToggle.secCylPivot.y - 0.06 + cheekDropH * 0.5,
      cz,
    );
    centerPivotGroup.add(cheek);
  }

  // Bronze Center Pivot Trunnion Pin
  const trunnionGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.078, 0.078, 0.52, 18));
  trunnionGeo.rotateX(Math.PI / 2);
  const trunnionPin = makeMesh('toggle_mechanism', trunnionGeo, togglePinMat);
  trunnionPin.position.set(initToggle.secCylPivot.x, initToggle.secCylPivot.y, 0);
  centerPivotGroup.add(trunnionPin);

  // Secondary Small Hydraulic Cylinder (Vérin Secondaire) pivoted on Center Anchor & linked to V-Knuckle
  const secondaryCylGroup = new THREE.Group();
  secondaryCylGroup.name = 'SecondarySmallCylinderGroup';
  secondaryCylGroup.position.set(initToggle.secCylPivot.x, initToggle.secCylPivot.y, 0);
  secondaryCylGroup.rotation.z = initToggle.secCylAngle;
  toggleRoot.add(secondaryCylGroup);

  const secBarrelLen = 0.86;
  const secBarrelGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.135, 0.135, secBarrelLen, 20),
  );
  secBarrelGeo.rotateZ(Math.PI / 2);
  const secBarrel = makeMesh('toggle_mechanism', secBarrelGeo, toggleSecCylMat);
  secBarrel.position.set(secBarrelLen * 0.5, 0, 0);
  secondaryCylGroup.add(secBarrel);

  const secCapGeo = trackGeo(tracker, new THREE.BoxGeometry(0.09, 0.34, 0.34));
  for (const cx of [0.04, secBarrelLen]) {
    const cap = makeMesh('toggle_mechanism', secCapGeo, toggleArmMat);
    cap.position.set(cx, 0, 0);
    secondaryCylGroup.add(cap);
  }

  // Secondary Cylinder Chrome Piston Rod (anchored cleanly at V-Knuckle, slides inside barrel)
  const secondaryRodGroup = new THREE.Group();
  secondaryRodGroup.name = 'SecondaryCylinderPistonRod';
  secondaryRodGroup.position.set(initToggle.secCylLength, 0, 0);
  secondaryCylGroup.add(secondaryRodGroup);

  const secRodLen = 1.06;
  const secRodGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.058, 0.058, secRodLen, 16),
  );
  secRodGeo.rotateZ(Math.PI / 2);
  const secRodMesh = makeMesh('toggle_mechanism', secRodGeo, toggleChromeMat);
  secRodMesh.position.set(-secRodLen * 0.5, 0, 0);
  secondaryRodGroup.add(secRodMesh);

  const toggleSubGroups: ToggleSubGroups = {
    root: toggleRoot,
    clampingCylinderGroup,
    mainCylinderRodGroup,
    crossheadGroup,
    rearVLink,
    frontVLink,
    driveLink,
    knucklePinGroup,
    centerPivotGroup,
    secondaryCylGroup,
    secondaryRodGroup,
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. InjectionCarriageGroup (Carriage, Twin Injection Cylinders, Water-Cooled
  //    Bakelite Barrel + Cutaway, Nozzle, Conical Hopper, Helical Screw, Hyd Motor)
  // ═══════════════════════════════════════════════════════════════════════════
  const injectionGroup = new THREE.Group();
  injectionGroup.name = 'InjectionCarriageGroup';
  rootGroup.add(injectionGroup);

  // --- 3A. Injection Carriage, Slideway Sleds & Twin Hydraulic Injection Cylinders ---
  const carriageGroup = new THREE.Group();
  carriageGroup.name = 'InjectionCarriageSubGroup';
  injectionGroup.add(carriageGroup);

  const carrBeigeMat = createPartMat('injection_carriage', {
    color: 0xc2bcb0,
    roughness: 0.45,
    metalness: 0.3,
  });
  const carrSteelMat = createPartMat('injection_carriage', {
    color: 0x3b4859,
    roughness: 0.34,
    metalness: 0.78,
  });
  const carrChromeMat = createPartMat('injection_carriage', {
    color: 0xe6edf5,
    roughness: 0.14,
    metalness: 0.95,
  });

  // Lower carriage bridge sled riding directly on the twin cylindrical slideways (y = baseTopY + 0.16)
  const sledY = D.baseTopY + 0.24;
  const frontSled = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.68, 0.26, 1.56)),
    carrSteelMat,
  );
  frontSled.position.set(D.carriageFrontX, sledY, 0);
  carriageGroup.add(frontSled);

  const rearSled = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.68, 0.26, 1.56)),
    carrSteelMat,
  );
  rearSled.position.set(D.carriageRearX, sledY, 0);
  carriageGroup.add(rearSled);

  // Longitudinal side beam connecting front & rear sleds
  const sideBeamGeo = trackGeo(
    tracker,
    new THREE.BoxGeometry(D.carriageRearX - D.carriageFrontX, 0.2, 0.24),
  );
  for (const sz of [-0.62, 0.62]) {
    const beam = makeMesh('injection_carriage', sideBeamGeo, carrBeigeMat);
    beam.position.set((D.carriageFrontX + D.carriageRearX) * 0.5, sledY, sz);
    carriageGroup.add(beam);
  }

  // Front Carriage Yoke Plate (holding barrel rear flange + injection cylinder front heads)
  const frontYoke = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.32, 1.24, 1.48)),
    carrBeigeMat,
  );
  frontYoke.position.set(D.carriageFrontX, D.axisY - 0.16, 0);
  carriageGroup.add(frontYoke);

  // Rear Thrust Bearing Housing (Palier de roulements, point 28)
  const rearYoke = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.42, 1.18, 1.44)),
    carrBeigeMat,
  );
  rearYoke.position.set(D.carriageRearX, D.axisY - 0.18, 0);
  carriageGroup.add(rearYoke);

  const thrustHubGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.29, 0.29, 0.54, 24));
  thrustHubGeo.rotateZ(Math.PI / 2);
  const thrustHub = makeMesh('injection_carriage', thrustHubGeo, carrSteelMat);
  thrustHub.position.set(D.carriageRearX - 0.04, D.axisY, 0);
  carriageGroup.add(thrustHub);

  // Twin Parallel Heavy Hydraulic Injection Cylinders (Vérins d'injection, flanking the screw)
  const injCylSpan = D.carriageRearX - D.carriageFrontX;
  const injCylGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.21, 0.21, injCylSpan * 0.68, 24),
  );
  injCylGeo.rotateZ(Math.PI / 2);
  const injRodGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.088, 0.088, injCylSpan * 0.95, 18),
  );
  injRodGeo.rotateZ(Math.PI / 2);

  for (const sz of [-0.48, 0.48]) {
    const cyl = makeMesh('injection_carriage', injCylGeo, carrSteelMat);
    cyl.position.set(D.carriageFrontX + injCylSpan * 0.42, D.axisY, sz);
    carriageGroup.add(cyl);

    const rod = makeMesh('injection_carriage', injRodGeo, carrChromeMat);
    rod.position.set((D.carriageFrontX + D.carriageRearX) * 0.5, D.axisY, sz);
    carriageGroup.add(rod);
  }

  // Twin lower Carriage Shift Cylinders (Vérins d'approche pontet) pulling unit toward Fixed Platen
  const shiftRodLen = D.carriageFrontX - (D.fixedPlatenX + 0.21);
  const shiftCylGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.11, 0.11, 1.25, 18));
  shiftCylGeo.rotateZ(Math.PI / 2);
  const shiftRodGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.052, 0.052, shiftRodLen, 14),
  );
  shiftRodGeo.rotateZ(Math.PI / 2);
  for (const sz of [-0.44, 0.44]) {
    const sCyl = makeMesh('injection_carriage', shiftCylGeo, carrSteelMat);
    sCyl.position.set(2.98, D.axisY - 0.52, sz);
    carriageGroup.add(sCyl);

    const sRod = makeMesh('injection_carriage', shiftRodGeo, carrChromeMat);
    sRod.position.set((D.fixedPlatenX + 0.21 + D.carriageFrontX) * 0.5, D.axisY - 0.52, sz);
    carriageGroup.add(sRod);
  }

  // Barrel Front Support Pedestal resting cleanly on the slideways
  const barrelSupport = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.24, D.axisY - (D.baseTopY + 0.16) - 0.22, 1.38)),
    carrSteelMat,
  );
  barrelSupport.position.set(
    1.52,
    (D.baseTopY + 0.16 + D.axisY - 0.22) * 0.5,
    0,
  );
  carriageGroup.add(barrelSupport);

  // --- 3B. Copper Hot-Oil Jacketed Bakelite Barrel (Fourreau), Tapered Nozzle (Buse) & Conical Hopper (Trémie) ---
  const barrelGroup = new THREE.Group();
  barrelGroup.name = 'BarrelAndNozzleGroup';
  injectionGroup.add(barrelGroup);

  const barrelFrontCutawayGroup = new THREE.Group();
  barrelFrontCutawayGroup.name = 'BarrelFrontCutawayShell';
  barrelGroup.add(barrelFrontCutawayGroup);

  const barrelSteelMat = createPartMat('barrel_hopper', {
    color: 0x64748b,
    roughness: 0.28,
    metalness: 0.84,
    side: THREE.DoubleSide,
  });
  // Electrolytic Copper tubing carrying hot thermal oil around the Bakelite barrel & nozzle
  const copperOilTubeMat = createPartMat('barrel_hopper', {
    color: 0xd97736,
    roughness: 0.22,
    metalness: 0.9,
  });
  const brassFittingMat = createPartMat('barrel_hopper', {
    color: 0xb45309,
    roughness: 0.28,
    metalness: 0.86,
  });
  const nozzleChromeMat = createPartMat('barrel_hopper', {
    color: 0xdbe3ec,
    roughness: 0.16,
    metalness: 0.94,
  });
  const hopperSteelMat = createPartMat('barrel_hopper', {
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.76,
    side: THREE.DoubleSide,
  });
  const hopperGlassMat = createPartMat('barrel_hopper', {
    color: 0x291d16,
    roughness: 0.25,
    metalness: 0.1,
  });

  // Tapered Nozzle (Buse, LatheGeometry aligned along X)
  const nozzleLen = D.barrelStartX - D.nozzleTipX;
  const nozzleProfile = [
    new THREE.Vector2(0.035, 0),
    new THREE.Vector2(0.068, 0.04),
    new THREE.Vector2(0.11, nozzleLen * 0.45),
    new THREE.Vector2(0.21, nozzleLen * 0.78),
    new THREE.Vector2(0.26, nozzleLen),
  ];
  const nozzleGeo = trackGeo(tracker, new THREE.LatheGeometry(nozzleProfile, 28));
  nozzleGeo.rotateZ(-Math.PI / 2);
  const nozzleMesh = makeMesh('barrel_hopper', nozzleGeo, nozzleChromeMat);
  nozzleMesh.position.set(D.nozzleTipX, D.axisY, 0);
  barrelGroup.add(nozzleMesh);

  // Main Barrel Split Clamshell (Rear half permanent + Front half toggleable for Cutaway!)
  const barrelLen = D.barrelEndX - D.barrelStartX;
  const barrelCenterX = (D.barrelStartX + D.barrelEndX) * 0.5;

  // Rear 180° barrel trough (z <= 0, always visible so cutaway shows hollow barrel wall behind screw)
  const barrelRearGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.21, 0.21, barrelLen, 24, 1, true, Math.PI / 2, Math.PI),
  );
  barrelRearGeo.rotateZ(Math.PI / 2);
  const barrelRearMesh = makeMesh('barrel_hopper', barrelRearGeo, barrelSteelMat);
  barrelRearMesh.position.set(barrelCenterX, D.axisY, 0);
  barrelGroup.add(barrelRearMesh);

  // Front 180° barrel shell (z >= 0, hidden when barrelCutaway = true!)
  const barrelFrontGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.21, 0.21, barrelLen, 24, 1, true, -Math.PI / 2, Math.PI),
  );
  barrelFrontGeo.rotateZ(Math.PI / 2);
  const barrelFrontMesh = makeMesh('barrel_hopper', barrelFrontGeo, barrelSteelMat);
  barrelFrontMesh.position.set(barrelCenterX, D.axisY, 0);
  barrelFrontCutawayGroup.add(barrelFrontMesh);

  // Copper Hot-Oil Circulation Tubing Coils wrapped around Barrel (Fourreau) — split rear (z<=0) / front (z>=0) for clean Cutaway!
  const barrelCoilRearGeo = trackGeo(
    tracker,
    new THREE.TorusGeometry(0.246, 0.03, 12, 24, Math.PI),
  );
  barrelCoilRearGeo.rotateZ(Math.PI / 2);
  barrelCoilRearGeo.rotateY(-Math.PI / 2); // arc spans z <= 0, y in [-R, +R] (rear half)
  const barrelCoilFrontGeo = trackGeo(
    tracker,
    new THREE.TorusGeometry(0.246, 0.03, 12, 24, Math.PI),
  );
  barrelCoilFrontGeo.rotateZ(Math.PI / 2);
  barrelCoilFrontGeo.rotateY(Math.PI / 2); // arc spans z >= 0, y in [-R, +R] (front cutaway half)

  const barrelCoilXs = [
    1.18, 1.32, 1.46, 1.6,
    1.86, 2.0, 2.14, 2.28,
    2.54, 2.68, 2.82, 2.96,
  ];
  for (const cx of barrelCoilXs) {
    const rearRing = makeMesh('barrel_hopper', barrelCoilRearGeo, copperOilTubeMat);
    rearRing.position.set(cx, D.axisY, 0);
    barrelGroup.add(rearRing);

    const frontRing = makeMesh('barrel_hopper', barrelCoilFrontGeo, copperOilTubeMat);
    frontRing.position.set(cx, D.axisY, 0);
    barrelFrontCutawayGroup.add(frontRing);
  }

  // Copper Hot-Oil Coils wrapped tightly around the Tapered Nozzle (Buse)
  for (const [nx, nr] of [
    [D.nozzleTipX + 0.26, 0.14],
    [D.nozzleTipX + 0.36, 0.175],
    [D.nozzleTipX + 0.46, 0.215],
  ] as const) {
    const nozCoilGeo = trackGeo(tracker, new THREE.TorusGeometry(nr, 0.024, 10, 22));
    nozCoilGeo.rotateY(Math.PI / 2);
    const nozCoil = makeMesh('barrel_hopper', nozCoilGeo, copperOilTubeMat);
    nozCoil.position.set(nx, D.axisY, 0);
    barrelGroup.add(nozCoil);
  }

  // Twin Rear/Top Copper Supply (Aller) & Return (Retour) Oil Distribution Headers along the Barrel + Nozzle
  const jacketCentersX = [1.46, 2.22, 2.94];
  const oilHeaderGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.03, 0.03, 2.28, 12));
  oilHeaderGeo.rotateZ(Math.PI / 2);
  const supplyHeader = makeMesh('barrel_hopper', oilHeaderGeo, copperOilTubeMat, false);
  supplyHeader.position.set(1.94, D.axisY + 0.34, -0.14);
  barrelGroup.add(supplyHeader);

  const returnHeader = makeMesh('barrel_hopper', oilHeaderGeo, copperOilTubeMat, false);
  returnHeader.position.set(1.94, D.axisY + 0.22, -0.26);
  barrelGroup.add(returnHeader);

  const unionGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.04, 0.04, 0.14, 10));
  for (const jx of [D.nozzleTipX + 0.38, ...jacketCentersX]) {
    const riser = makeMesh('barrel_hopper', unionGeo, brassFittingMat, false);
    riser.position.set(jx, D.axisY + 0.26, -0.14);
    barrelGroup.add(riser);
  }

  // K0 / K1 / K2 / K3 Thermocouples monitoring Nozzle & Barrel Oil-Heated Zones
  const tcStemGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10));
  const tcHeadGeo = trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.055, 0.055));
  for (const tcX of [D.nozzleTipX + 0.32, ...jacketCentersX]) {
    const stem = makeMesh('field_sensors', tcStemGeo, sensorMetalMat, false);
    stem.position.set(tcX, D.axisY + 0.26, 0.14);
    barrelGroup.add(stem);

    const head = makeMesh('field_sensors', tcHeadGeo, sensorBodyDarkMat, false);
    head.position.set(tcX, D.axisY + 0.33, 0.14);
    barrelGroup.add(head);
  }

  // =========================================================================
  // 1K. Standalone External Hot-Oil Boiler / Thermoregulator (Chaudière d'huile autonome)
  // Seated cleanly on workshop floor (y = D.floorY) right beside the injection unit (x = 7.45, z = -0.55);
  // completely independent of the electrical Armoire, pumping hot oil through flexible hoses
  // into the barrel copper tubing!
  // =========================================================================
  const boilerGroup = new THREE.Group();
  boilerGroup.name = 'StandaloneOilBoilerGroup';
  boilerGroup.position.set(7.45, D.floorY, -0.55);
  baseGroup.add(boilerGroup);

  const boilerOrangeMat = createPartMat('oil_thermoregulator', {
    color: 0xc2410c,
    roughness: 0.38,
    metalness: 0.28,
  });
  const boilerDarkMat = createPartMat('oil_thermoregulator', {
    color: 0x273244,
    roughness: 0.44,
    metalness: 0.56,
  });
  const boilerCopperMat = createPartMat('oil_thermoregulator', {
    color: 0xd97736,
    roughness: 0.24,
    metalness: 0.9,
  });
  const boilerHoseMat = createPartMat('oil_thermoregulator', {
    color: 0x92400e,
    roughness: 0.42,
    metalness: 0.55,
  });
  const boilerFaceMat = createPartMat('oil_thermoregulator', {
    map: createOilBoilerFaceTexture(tracker, maxAniso),
    roughness: 0.36,
    metalness: 0.16,
  });

  // Ground contact shadow under standalone Chaudière d'huile
  const boilerShadow = new THREE.Mesh(
    trackGeo(tracker, new THREE.PlaneGeometry(1.7, 1.4)),
    trackMat(
      tracker,
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(tracker),
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  boilerShadow.rotation.x = -Math.PI / 2;
  boilerShadow.position.set(0, 0.005, 0);
  boilerGroup.add(boilerShadow);

  // 4 industrial caster/leveling feet seated flush on y = 0
  const bFootGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.065, 0.075, 0.1, 14));
  for (const fx of [-0.42, 0.42]) {
    for (const fz of [-0.32, 0.32]) {
      const bf = makeMesh('oil_thermoregulator', bFootGeo, boilerDarkMat);
      bf.position.set(fx, 0.05, fz);
      boilerGroup.add(bf);
    }
  }

  // Main wheeled steel cabinet chassis (y = 0.10 -> 1.28)
  const boilerCabinet = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(1.02, 1.18, 0.82)),
    boilerDarkMat,
  );
  boilerCabinet.position.set(0, 0.69, 0);
  boilerGroup.add(boilerCabinet);

  // Side insulated orange-red thermal boiler panels
  const boilerTrim = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(1.06, 0.84, 0.72)),
    boilerOrangeMat,
  );
  boilerTrim.position.set(0, 0.66, 0);
  boilerGroup.add(boilerTrim);

  // Vertical insulated thermal oil heating vessel & top expansion tank
  const boilerDrum = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.CylinderGeometry(0.24, 0.24, 0.66, 22)),
    boilerOrangeMat,
  );
  boilerDrum.position.set(-0.24, 1.56, -0.08);
  boilerGroup.add(boilerDrum);

  const expansionTank = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.CylinderGeometry(0.16, 0.16, 0.24, 18)),
    boilerDarkMat,
  );
  expansionTank.position.set(-0.24, 1.98, -0.08);
  boilerGroup.add(expansionTank);

  // Autonomous local control console on top right facing forward (+Z)
  const boilerConsole = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(0.46, 0.46, 0.34)),
    boilerDarkMat,
  );
  boilerConsole.position.set(0.24, 1.5, 0.08);
  boilerGroup.add(boilerConsole);

  const boilerFace = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.PlaneGeometry(0.42, 0.42)),
    boilerFaceMat,
    false,
  );
  boilerFace.position.set(0.24, 1.5, 0.256);
  boilerGroup.add(boilerFace);

  // Dedicated high-temperature oil circulation pump & finned motor mounted on right flank
  const circPumpGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.14, 0.14, 0.38, 18));
  circPumpGeo.rotateZ(Math.PI / 2);
  const circPump = makeMesh('oil_thermoregulator', circPumpGeo, boilerDarkMat);
  circPump.position.set(0.66, 0.56, 0);
  boilerGroup.add(circPump);

  // Analog oil temperature dial on front of boiler
  const boilerDial = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20)),
    createPartMat('oil_thermoregulator', {
      map: createGaugeDialTexture(tracker, 'OIL °C', '150 °C'),
      roughness: 0.28,
      metalness: 0.2,
    }),
  );
  boilerDial.rotation.x = Math.PI / 2;
  boilerDial.position.set(-0.24, 0.96, 0.42);
  boilerGroup.add(boilerDial);

  // Brass Supply (Aller) & Return (Retour) top outlet fittings on the Chaudière
  for (const fx of [-0.06, 0.1]) {
    const port = makeMesh(
      'oil_thermoregulator',
      trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.18, 12)),
      boilerCopperMat,
    );
    port.position.set(fx, 1.36, 0.28);
    boilerGroup.add(port);
  }

  // Twin flexible thermal-oil supply & return hoses routed cleanly along rear of carriage from Chaudière -> Barrel Copper Headers!
  const supplyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(7.39, 1.44, -0.27),
    new THREE.Vector3(7.1, 2.38, -0.82),
    new THREE.Vector3(5.45, D.axisY + 0.38, -0.96),
    new THREE.Vector3(3.45, D.axisY + 0.36, -0.82),
    new THREE.Vector3(3.04, D.axisY + 0.34, -0.14),
  ]);
  const returnCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(7.55, 1.44, -0.27),
    new THREE.Vector3(7.24, 2.22, -0.88),
    new THREE.Vector3(5.45, D.axisY + 0.24, -1.04),
    new THREE.Vector3(3.45, D.axisY + 0.22, -0.88),
    new THREE.Vector3(3.04, D.axisY + 0.22, -0.26),
  ]);
  for (const curve of [supplyCurve, returnCurve]) {
    const hose = makeMesh(
      'oil_thermoregulator',
      trackGeo(tracker, new THREE.TubeGeometry(curve, 28, 0.032, 10, false)),
      boilerHoseMat,
    );
    baseGroup.add(hose);
  }

  // Conical Bakelite Feed Hopper (Trémie, mounted above feed throat at x = 3.42)
  const hopperGroup = new THREE.Group();
  hopperGroup.name = 'HopperGroup';
  hopperGroup.position.set(D.hopperCenterX, D.axisY + 0.24, 0);
  injectionGroup.add(hopperGroup);

  const throatBlock = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.46, 0.32, 0.48)),
    barrelSteelMat,
  );
  throatBlock.position.set(0, 0.14, 0);
  hopperGroup.add(throatBlock);

  const hopperProfile = [
    new THREE.Vector2(0.14, 0.28),
    new THREE.Vector2(0.16, 0.42),
    new THREE.Vector2(0.56, 1.32),
    new THREE.Vector2(0.56, 1.54),
    new THREE.Vector2(0.61, 1.54),
    new THREE.Vector2(0.61, 1.59),
    new THREE.Vector2(0.52, 1.59),
  ];
  const hopperCone = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.LatheGeometry(hopperProfile, 32)),
    hopperSteelMat,
  );
  hopperGroup.add(hopperCone);

  // Stainless hopper top lid & grab handle
  const hopperLid = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.CylinderGeometry(0.6, 0.6, 0.045, 32)),
    hopperSteelMat,
    false,
  );
  hopperLid.position.set(0, 1.61, 0);
  hopperGroup.add(hopperLid);

  const lidHandle = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.05, 0.05)),
    barrelSteelMat,
    false,
  );
  lidHandle.position.set(0, 1.66, 0);
  hopperGroup.add(lidHandle);

  // Flush sight-glass window on front of hopper cone showing dark Bakelite phenolic powder
  const hopperWindowFrame = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.17, 0.38, 0.035)),
    barrelSteelMat,
    false,
  );
  hopperWindowFrame.position.set(0, 0.94, 0.38);
  hopperWindowFrame.rotation.x = -0.41;
  hopperGroup.add(hopperWindowFrame);

  const hopperWindow = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.11, 0.31, 0.042)),
    hopperGlassMat,
    false,
  );
  hopperWindow.position.set(0, 0.94, 0.385);
  hopperWindow.rotation.x = -0.41;
  hopperGroup.add(hopperWindow);

  // --- 3C. Helical Bakelite Screw (Vis) & Coaxial Rear Hydraulic Drive Motor ---
  const screwGroup = new THREE.Group();
  screwGroup.name = 'BakeliteScrewGroup';
  screwGroup.position.set(0, D.axisY, 0);
  injectionGroup.add(screwGroup);

  const screwChromeMat = createPartMat('screw_hyd_motor', {
    color: 0xf1f5f9,
    roughness: 0.12,
    metalness: 0.96,
  });
  const screwFlightMat = createPartMat('screw_hyd_motor', {
    color: 0x38bdf8,
    roughness: 0.2,
    metalness: 0.88,
  });

  // Solid screw core shaft spanning from barrel tip through rear thrust bearing
  const screwCoreLen = D.carriageRearX - 0.95;
  const screwCoreGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.085, 0.1, screwCoreLen, 20),
  );
  screwCoreGeo.rotateZ(Math.PI / 2);
  const screwCore = makeMesh('screw_hyd_motor', screwCoreGeo, screwChromeMat);
  screwCore.position.set((0.95 + D.carriageRearX) * 0.5, 0, 0);
  screwGroup.add(screwCore);

  // Conical screw check tip
  const screwTipGeo = trackGeo(tracker, new THREE.ConeGeometry(0.115, 0.2, 20));
  screwTipGeo.rotateZ(Math.PI / 2);
  const screwTip = makeMesh('screw_hyd_motor', screwTipGeo, screwChromeMat);
  screwTip.position.set(0.88, 0, 0);
  screwGroup.add(screwTip);

  // Real 3D helical Bakelite screw flights (11 turns inside barrel)
  const helixCurve = new ScrewHelixCurve(1.06, 2.58, 0.142, 11);
  const helixGeo = trackGeo(
    tracker,
    new THREE.TubeGeometry(helixCurve, 180, 0.032, 8, false),
  );
  const helixMesh = makeMesh('screw_hyd_motor', helixGeo, screwFlightMat);
  screwGroup.add(helixMesh);

  // Rear Hydraulic Screw-Drive Motor (Moteur Hydraulique, point 32)
  const hydMotorGroup = new THREE.Group();
  hydMotorGroup.name = 'HydraulicScrewMotorGroup';
  hydMotorGroup.position.set(D.carriageRearX + 0.22, D.axisY, 0);
  injectionGroup.add(hydMotorGroup);

  const hydMotorCastMat = createPartMat('screw_hyd_motor', {
    color: 0x2c3a4b,
    roughness: 0.4,
    metalness: 0.72,
  });
  const hydMotorPortMat = createPartMat('screw_hyd_motor', {
    color: 0xd97706,
    roughness: 0.26,
    metalness: 0.86,
  });

  const motorLen = D.hydMotorEndX - (D.carriageRearX + 0.22);
  const hmBodyGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.3, 0.33, motorLen * 0.74, 24),
  );
  hmBodyGeo.rotateZ(Math.PI / 2);
  const hmBody = makeMesh('screw_hyd_motor', hmBodyGeo, hydMotorCastMat);
  hmBody.position.set(motorLen * 0.37, 0, 0);
  hydMotorGroup.add(hmBody);

  // Radial lobe/piston housings characteristic of high-torque screw motors
  const lobeGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.11, 0.11, 0.66, 14));
  for (let i = 0; i < 5; i++) {
    const lobe = makeMesh('screw_hyd_motor', lobeGeo, hydMotorCastMat, false);
    lobe.position.set(motorLen * 0.42, 0, 0);
    lobe.rotation.x = (i / 5) * Math.PI;
    hydMotorGroup.add(lobe);
  }

  // Rear encoder tail cap (Phase 3 mounting spot for X05 inductive screw speed sensor!)
  const encoderCapGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.16, 0.19, motorLen * 0.26, 20),
  );
  encoderCapGeo.rotateZ(Math.PI / 2);
  const encoderCap = makeMesh('screw_hyd_motor', encoderCapGeo, screwChromeMat);
  encoderCap.position.set(motorLen * 0.87, 0, 0);
  hydMotorGroup.add(encoderCap);

  // High-pressure hydraulic A/B supply fittings on top of screw motor
  for (const px of [0.22, 0.46]) {
    const port = makeMesh(
      'screw_hyd_motor',
      trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.16, 12)),
      hydMotorPortMat,
      false,
    );
    port.position.set(px, 0.36, 0.06);
    hydMotorGroup.add(port);
  }

  // Mounted B5 Inductive Screw RPM Sensor (X05) on steel L-bracket right behind Encoder Tail Cap
  const b5Bracket = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.05, 0.14)),
    sensorBodyDarkMat,
    false,
  );
  b5Bracket.position.set(motorLen * 0.94, 0.23, 0);
  hydMotorGroup.add(b5Bracket);

  const b5Probe = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.034, 0.034, 0.14, 14)),
    sensorMetalMat,
    false,
  );
  b5Probe.position.set(motorLen * 0.98, 0.19, 0);
  hydMotorGroup.add(b5Probe);

  const b5LedMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    }),
  );
  sensorLedMats.set('X05', b5LedMat);
  const b5LedCap = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.032, 12)),
    b5LedMat,
    false,
  );
  b5LedCap.position.set(motorLen * 0.98, 0.265, 0);
  hydMotorGroup.add(b5LedCap);

  const dispose = () => {
    for (const g of tracker.geometries) g.dispose();
    for (const m of tracker.materials) m.dispose();
    for (const t of tracker.textures) t.dispose();
    tracker.geometries.clear();
    tracker.materials.clear();
    tracker.textures.clear();
  };

  return {
    rootGroup,
    baseGroup,
    clampingGroup,
    injectionGroup,
    safetyDoorsGroup,
    frontSafetyDoor,
    rearSafetyDoor,
    movingPlatenGroup,
    toggleSubGroups,
    movingMoldGroup,
    fixedMoldGroup,
    ejectorGroup,
    carriageGroup,
    barrelGroup,
    barrelFrontCutawayGroup,
    screwGroup,
    hopperGroup,
    hydMotorGroup,
    manifoldGroup,
    ad1WiperGroup,
    ad2WiperGroup,
    pumpShaftGroup,
    degasVentGroup,
    solenoidLedMats,
    sensorLedMats,
    heaterGlowMats,
    partHandles,
    interactables,
    dispose,
  };
}
