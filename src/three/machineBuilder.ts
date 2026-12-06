import * as THREE from 'three';
import {
  MACHINE_DIMENSIONS as D,
  MachinePartId,
} from '../data/machineSchema';

import { solveHydroMechanicalClamping } from './assemblies/hydroMechanicalKinematics';
import {
  PlungerLockCylinderHandle,
  buildPlungerLockCylinderAssembly,
} from './assemblies/plungerLockCylinderAssembly';
import {
  VToggleApproachHandle,
  buildVToggleApproachAssembly,
} from './assemblies/vToggleApproachAssembly';
import {
  LubricationPumpHandle,
  buildLubricationPumpAssembly,
} from './assemblies/lubricationPumpAssembly';
import { INITIAL_LUBE_PUMP_STATE } from './assemblies/lubricationPumpState';
import {
  INITIAL_INJECTION_TUNING,
  solveInjectionUnitKinematics,
} from './assemblies/injectionUnitKinematics';
import {
  InjectionValvesHandle,
  buildInjectionValvesAssembly,
} from './assemblies/injectionValvesAssembly';
import {
  InjectionReglettesHandle,
  buildInjectionReglettesAssembly,
} from './assemblies/injectionReglettesAssembly';
import {
  RadialPistonMotorHandle,
  buildRadialPistonMotorAssembly,
} from './assemblies/radialPistonMotorAssembly';
import {
  MachinePipingHandle,
  buildMachinePipingAssembly,
} from './assemblies/machinePipingAssembly';

export interface MachinePartHandle {
  partId: MachinePartId;
  materials: THREE.MeshStandardMaterial[];
  baseEmissiveHex: number[];
}

export interface MachineBuildResult {
  rootGroup: THREE.Group;
  /** 1. Stationary base frame, hydraulic power pack, oil tank, fixed platens, tie-bars, safety doors */
  baseGroup: THREE.Group;
  /** 2. Articulated clamping unit: moving platen, modular Plunger 140T + Single V-Toggle, split mold, hydraulic ejector */
  clampingGroup: THREE.Group;
  /** 3. Movable injection carriage: hot-oil Bakelite barrel, nozzle, hopper, helical screw, twin cylinders, hydraulic motor */
  injectionGroup: THREE.Group;

  // Phase-2/3 kinematic & inspection sub-groups
  safetyDoorsGroup: THREE.Group;
  frontSafetyDoor: THREE.Group;
  rearSafetyDoor: THREE.Group;
  movingPlatenGroup: THREE.Group;
  plungerLockAssembly: PlungerLockCylinderHandle;
  vToggleApproachAssembly: VToggleApproachHandle;
  movingMoldGroup: THREE.Group;
  fixedMoldGroup: THREE.Group;
  ejectorGroup: THREE.Group;
  carriageGroup: THREE.Group;
  barrelGroup: THREE.Group;
  barrelFrontCutawayGroup: THREE.Group;
  screwGroup: THREE.Group;
  clapetRingGroup: THREE.Group;
  clapetFlowMesh: THREE.Mesh;
  meltCushionMesh: THREE.Mesh;
  hopperGroup: THREE.Group;
  hydMotorGroup: THREE.Group;
  manifoldGroup: THREE.Group;

  // Dynamic sensor/actuator visual handles
  ad1WiperGroup: THREE.Group;
  ad2WiperGroup: THREE.Group;
  pumpShaftGroup: THREE.Group;
  degasVentGroup: THREE.Group;
  doorCamSpoolGroup: THREE.Group;
  doorCamLedMat: THREE.MeshStandardMaterial;
  solenoidLedMats: Map<string, THREE.MeshStandardMaterial>;
  sensorLedMats: Map<string, THREE.MeshStandardMaterial>;
  heaterGlowMats: THREE.MeshStandardMaterial[];
  lubricationPump: LubricationPumpHandle;
  injectionValvesAssembly: InjectionValvesHandle;
  injectionReglettesAssembly: InjectionReglettesHandle;
  radialPistonMotorAssembly: RadialPistonMotorHandle;
  machinePipingAssembly: MachinePipingHandle;

  partHandles: Map<MachinePartId, MachinePartHandle>;
  interactables: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Pure parametric helix curve along +X for the Bakelite plasticizing screw flights.
 * Negative angular pitch matches right-hand mold feed thread so reverse unscrewing
 * (`screwSpinRad` decreasing) visibly conveys Bakelite forward (`-X`) toward nozzle!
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
    const angle = -t * Math.PI * 2 * this.turns;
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

  // --- 1B. Modular Centralized Lubrication Pump (3L 220V AC MIRAN/IGLAN + Workshop Junction Box) ---
  const lubricationPump = buildLubricationPumpAssembly({
    maxAnisotropy: maxAniso,
    embeddedPartId: 'lubrication_unit',
    isSoftwareGl: !enableShadows,
  });
  lubricationPump.rootGroup.position.set(-3.45, 0.42, 0.56);
  lubricationPump.update(INITIAL_LUBE_PUMP_STATE, 0);
  baseGroup.add(lubricationPump.rootGroup);

  for (const obj of lubricationPump.interactables) {
    interactables.push(obj);
  }
  const lubePartHandle = partHandles.get('lubrication_unit') ?? {
    partId: 'lubrication_unit' as MachinePartId,
    materials: [],
    baseEmissiveHex: [],
  };
  partHandles.set('lubrication_unit', lubePartHandle);
  for (const mats of lubricationPump.partMaterials.values()) {
    for (const m of mats) {
      lubePartHandle.materials.push(m);
      lubePartHandle.baseEmissiveHex.push(m.emissive.getHex());
    }
  }

  // (Strict 90°-bent Ø6mm copper lubrication line is routed cleanly inside machinePipingAssembly)

  // --- 1C. Hydraulic Power Pack (18.5 kW Motor + Conical Lanterne + Vane Pump + Suction Ball Valve w/ Sectoriel Fin de course + Long Horizontal Rear Blue N2 Accumulator) ---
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
  const accumBlueMat = createPartMat('hydraulic_power_pack', {
    color: 0x0284c7,
    roughness: 0.24,
    metalness: 0.35,
  });
  const valveRedMat = createPartMat('hydraulic_power_pack', {
    color: 0xdc2626,
    roughness: 0.36,
    metalness: 0.25,
  });
  const powerBrassMat = createPartMat('hydraulic_power_pack', {
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.86,
  });
  const powerChromeMat = createPartMat('hydraulic_power_pack', {
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.92,
  });
  const sensorBodyDarkMat = createPartMat('field_sensors', {
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.5,
  });

  const powerPackGroup = new THREE.Group();
  powerPackGroup.name = 'HydraulicPowerPack';
  powerPackGroup.position.set(1.75, 0.42, 0.12);
  baseGroup.add(powerPackGroup);

  // 18.5 kW Electric Motor (horizontal finned stator + B3 feet + B35 front circular flange matching CAD reference)
  const motorBodyGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.31, 0.31, 0.72, 24));
  motorBodyGeo.rotateZ(Math.PI / 2);
  const motorBody = makeMesh('hydraulic_power_pack', motorBodyGeo, motorBlueMat);
  motorBody.position.set(-0.3, 0.44, 0);
  powerPackGroup.add(motorBody);

  const motorRearCowl = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.31, 0.24, 0.2, 22)).rotateZ(Math.PI / 2),
    motorBlueMat,
  );
  motorRearCowl.position.set(-0.74, 0.44, 0);
  powerPackGroup.add(motorRearCowl);

  // Twin B3 mounting feet
  for (const fz of [-0.22, 0.22]) {
    const motorFoot = makeMesh(
      'hydraulic_power_pack',
      trackGeo(tracker, new THREE.BoxGeometry(0.62, 0.14, 0.14)),
      motorBlueMat,
    );
    motorFoot.position.set(-0.3, 0.07, fz);
    powerPackGroup.add(motorFoot);
  }

  // Dense cooling fins around motor housing
  const finGeo = trackGeo(tracker, new THREE.BoxGeometry(0.66, 0.024, 0.68));
  for (let i = 0; i < 8; i++) {
    const fin = makeMesh('hydraulic_power_pack', finGeo, motorBlueMat, false);
    fin.position.set(-0.3, 0.44, 0);
    fin.rotation.x = (i / 8) * Math.PI;
    powerPackGroup.add(fin);
  }

  // Terminal junction box on top of motor with beveled lid
  const motorJBox = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.26, 0.16, 0.24)),
    motorBlueMat,
  );
  motorJBox.position.set(-0.28, 0.82, 0);
  powerPackGroup.add(motorJBox);

  // Large Circular B35 Front Flange on Motor
  const motorB35Flange = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.36, 0.36, 0.045, 28)).rotateZ(Math.PI / 2),
    powerChromeMat,
  );
  motorB35Flange.position.set(0.08, 0.44, 0);
  powerPackGroup.add(motorB35Flange);

  // Conical Lanterne Bell Housing (with inspection window) & Jaw Coupling (Accouplement à mâchoires w/ Red Spider)
  const bellGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.16, 0.31, 0.32, 24, 1, true, Math.PI * 0.2, Math.PI * 1.6),
  );
  bellGeo.rotateZ(Math.PI / 2);
  const bellHousing = makeMesh('hydraulic_power_pack', bellGeo, powerChromeMat);
  bellHousing.position.set(0.26, 0.44, 0);
  powerPackGroup.add(bellHousing);

  const jawCouplingHub = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.085, 0.085, 0.16, 18)).rotateZ(Math.PI / 2),
    pumpCastMat,
    false,
  );
  jawCouplingHub.position.set(0.26, 0.44, 0);
  powerPackGroup.add(jawCouplingHub);

  const jawSpiderRed = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.09, 0.09, 0.045, 12)).rotateZ(Math.PI / 2),
    valveRedMat,
    false,
  );
  jawSpiderRed.position.set(0.26, 0.44, 0);
  powerPackGroup.add(jawSpiderRed);

  // Stepped Cast-Iron Vane Pump (Pompe à palettes) with 2-ear front flange, 4-bolt SAE suction pad, top outlet & rear 4-bolt cover
  const pumpFrontFlange = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.05, 0.24, 0.34)),
    pumpCastMat,
  );
  pumpFrontFlange.position.set(0.44, 0.44, 0);
  powerPackGroup.add(pumpFrontFlange);

  const pumpBody = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.28, 0.34, 0.34)),
    pumpCastMat,
  );
  pumpBody.position.set(0.58, 0.44, 0);
  powerPackGroup.add(pumpBody);

  // 4-Bolt SAE Suction Flange Pad on Vane Pump (+X/+Z side facing SFERALOCK suction valve)
  const pumpSaePad = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.2, 0.03)),
    powerChromeMat,
    false,
  );
  pumpSaePad.position.set(0.58, 0.44, 0.175);
  powerPackGroup.add(pumpSaePad);

  const pumpRearRoundCap = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.12, 0.12, 0.04, 18)).rotateZ(Math.PI / 2),
    powerChromeMat,
    false,
  );
  pumpRearRoundCap.position.set(0.74, 0.44, 0);
  powerPackGroup.add(pumpRearRoundCap);

  // Limiteur de pression général mounted atop Vane Pump discharge port
  const limiterBody = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.16, 0.16)),
    powerBrassMat,
  );
  limiterBody.position.set(0.58, 0.69, 0.06);
  powerPackGroup.add(limiterBody);

  const limiterKnob = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.04, 0.04, 0.08, 12)),
    valveRedMat,
    false,
  );
  limiterKnob.position.set(0.58, 0.81, 0.06);
  powerPackGroup.add(limiterKnob);

  // Authentic SFERALOCK Suction Ball Valve + Red C-Shaped Steel Bracket + SOLDO SB01200-2 Switch Box (OPEN green)
  const suctionValveGroup = new THREE.Group();
  suctionValveGroup.name = 'SuctionBallValveWithFinDeCourse';
  suctionValveGroup.position.set(0.96, 0.44, 0.02); // world (2.71, 0.86, 0.14) cleanly between tank & vane pump
  powerPackGroup.add(suctionValveGroup);

  const valveBodyGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.068, 0.068, 0.18, 6));
  valveBodyGeo.rotateZ(Math.PI / 2);
  const valveBodyMesh = makeMesh('hydraulic_power_pack', valveBodyGeo, powerChromeMat);
  suctionValveGroup.add(valveBodyMesh);

  // Red C-shaped sheet-metal bracket wrapping around left side (-X) of valve stem
  const cBrkBot = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.02, 0.11)),
    valveRedMat,
    false,
  );
  cBrkBot.position.set(-0.02, 0.08, 0);
  suctionValveGroup.add(cBrkBot);

  const cBrkSide = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.022, 0.11, 0.11)),
    valveRedMat,
    false,
  );
  cBrkSide.position.set(-0.085, 0.13, 0);
  suctionValveGroup.add(cBrkSide);

  const cBrkTop = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.02, 0.12)),
    valveRedMat,
    false,
  );
  cBrkTop.position.set(0, 0.18, 0);
  suctionValveGroup.add(cBrkTop);

  // Blue SFERALOCK Lever between C-bracket plates
  const suctionLever = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.22, 0.024, 0.04)),
    accumBlueMat,
    false,
  );
  suctionLever.position.set(0.09, 0.12, 0.04);
  suctionValveGroup.add(suctionLever);

  // Black SOLDO SB01200-2 Switch Box + M20 Cable Glands + Green OPEN Rotary Drum Dome
  const sectorielBox = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.1, 0.14)),
    sensorBodyDarkMat,
  );
  sectorielBox.position.set(0, 0.24, 0);
  suctionValveGroup.add(sectorielBox);

  const sectorielDomeMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    }),
  );
  const sectorielDome = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.055, 0.058, 0.07, 18)),
    sectorielDomeMat,
    false,
  );
  sectorielDome.position.set(0, 0.325, 0);
  suctionValveGroup.add(sectorielDome);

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
  pumpShaftGroup.position.set(-0.85, 0.44, 0);
  powerPackGroup.add(pumpShaftGroup);
  const fanBladeGeo = trackGeo(tracker, new THREE.BoxGeometry(0.04, 0.44, 0.08));
  for (let b = 0; b < 3; b++) {
    const blade = makeMesh('hydraulic_power_pack', fanBladeGeo, pumpCastMat, false);
    blade.rotation.x = (b / 3) * Math.PI;
    pumpShaftGroup.add(blade);
  }

  // LONG HORIZONTAL REAR BLUE N2 BLADDER ACCUMULATOR (Accumulateur hydropneumatique horizontal à vessie)
  // Positioned cleanly behind rearBayWall (z = -1.36, x ∈ [0.65, 5.25], y = 0.82) — 100% clear of rearSafetyDoor & copper pipes!
  const rearAccumGroup = new THREE.Group();
  rearAccumGroup.name = 'RearHorizontalBlueN2Accumulator';
  baseGroup.add(rearAccumGroup);

  const accumBottleGeo = trackGeo(tracker, new THREE.CapsuleGeometry(0.23, 4.14, 14, 28));
  accumBottleGeo.rotateZ(Math.PI / 2);
  const accumBottle = makeMesh('hydraulic_power_pack', accumBottleGeo, accumBlueMat);
  accumBottle.position.set(2.95, 0.82, -1.36);
  rearAccumGroup.add(accumBottle);

  // N2 Charging Valve Cap on right end (+X) with yellow nitrogen badge collar
  const n2Cap = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.055, 0.065, 0.14, 16)).rotateZ(Math.PI / 2),
    powerBrassMat,
    false,
  );
  n2Cap.position.set(5.28, 0.82, -1.36);
  rearAccumGroup.add(n2Cap);

  // 3 Heavy Steel Cradle Saddles bolting the long blue bottle solidly onto the chassis
  const saddleArmGeo = trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.16, 0.36));
  const saddleCollarGeo = trackGeo(tracker, new THREE.TorusGeometry(0.242, 0.024, 10, 24, Math.PI * 1.35));
  saddleCollarGeo.rotateY(Math.PI / 2);
  for (const sx of [1.35, 2.95, 4.55]) {
    const arm = makeMesh('hydraulic_power_pack', saddleArmGeo, pumpCastMat, false);
    arm.position.set(sx, 0.56, -1.24);
    rearAccumGroup.add(arm);

    const strap = makeMesh('hydraulic_power_pack', saddleCollarGeo, pumpCastMat, false);
    strap.position.set(sx, 0.82, -1.36);
    rearAccumGroup.add(strap);
  }

  // Bloc de Sécurité on left oil-neck end (x = 0.36, y = 0.82, z = -1.36): isolation lever, Purge valve, & rear Manomètre
  const blocSecBody = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.3, 0.3, 0.26)),
    pumpCastMat,
  );
  blocSecBody.position.set(0.36, 0.82, -1.36);
  rearAccumGroup.add(blocSecBody);

  const blocPurgeHandle = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.04, 0.16, 0.04)),
    valveRedMat,
    false,
  );
  blocPurgeHandle.position.set(0.36, 0.82, -1.52);
  rearAccumGroup.add(blocPurgeHandle);

  const blocGauge = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.095, 0.095, 0.05, 18)).rotateX(Math.PI / 2),
    createPartMat('hydraulic_power_pack', {
      map: createGaugeDialTexture(tracker, 'ACC N2', '210 BAR'),
      roughness: 0.28,
      metalness: 0.22,
    }),
    false,
  );
  blocGauge.position.set(0.24, 0.94, -1.49);
  rearAccumGroup.add(blocGauge);

  // Machined Steel Bulkhead Pass-Through Grommet on rearBayWall where Accumulator High-Pressure Line enters Chassis
  const accumWallGrommet = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.065, 0.065, 0.18, 14)).rotateX(Math.PI / 2),
    powerChromeMat,
    false,
  );
  accumWallGrommet.position.set(0.97, 1.24, -1.04);
  rearAccumGroup.add(accumWallGrommet);

  // --- 1D. Hydraulic Oil Reservoir (ISO HM 46 + Authentic Black Rectangular SG-127 + PT100 Sonde + NO->NC Contact + Water/Oil Radiator + Mechanical Filter w/ Internal Bladder & FC) ---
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
  const coolerCopperMat = createPartMat('hydraulic_oil_tank', {
    color: 0xd97736,
    roughness: 0.22,
    metalness: 0.9,
  });
  const waterPortBlueMat = createPartMat('hydraulic_oil_tank', {
    color: 0x0284c7,
    roughness: 0.32,
    metalness: 0.5,
  });
  const waterOutCyanMat = createPartMat('hydraulic_oil_tank', {
    color: 0x06b6d4,
    roughness: 0.32,
    metalness: 0.5,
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
    trackGeo(tracker, new THREE.BoxGeometry(1.06, 0.54, 0.06)),
    tankAccentMat,
  );
  accessCover.position.set(-0.56, 0.48, 1.0);
  oilTankGroup.add(accessCover);

  // Authentic Rectangular Black SG-127 Sight Level & Thermometer Gauge (top & bottom chrome hex bolts + °C/°F scale + central red thermometer capillary + NO->NC level contact)
  const sightFrame = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.15, 0.58, 0.065)),
    sensorBodyDarkMat,
  );
  sightFrame.position.set(0.76, 0.5, 1.01);
  oilTankGroup.add(sightFrame);

  for (const by of [0.71, 0.29]) {
    const sgHexBolt = makeMesh(
      'hydraulic_oil_tank',
      trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.04, 6)).rotateX(Math.PI / 2),
      powerChromeMat,
      false,
    );
    sgHexBolt.position.set(0.76, by, 1.045);
    oilTankGroup.add(sgHexBolt);
  }

  const oilColumn = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.095, 0.34, 0.03)),
    oilSightMat,
    false,
  );
  oilColumn.position.set(0.76, 0.49, 1.035);
  oilTankGroup.add(oilColumn);

  const sgThermoCapillary = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.018, 0.28, 0.036)),
    valveRedMat,
    false,
  );
  sgThermoCapillary.position.set(0.76, 0.48, 1.038);
  oilTankGroup.add(sgThermoCapillary);

  // Integrated PT100 Temperature Sonde & NO->NC Level Contact Box beside SG-127
  const sgContactBox = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.1, 0.12, 0.08)),
    sensorBodyDarkMat,
    false,
  );
  sgContactBox.position.set(0.91, 0.68, 1.01);
  oilTankGroup.add(sgContactBox);

  const sgContactLed = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.04, 0.04, 0.03)),
    sectorielDomeMat,
    false,
  );
  sgContactLed.position.set(0.91, 0.68, 1.055);
  oilTankGroup.add(sgContactLed);

  // Multi-Tube Water/Oil Radiator (Radiateur / Échangeur thermique eau-huile) with exposed copper tube bundle & 4 explicit Oil/Water IN/OUT pipes
  const coolerShell = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(
      tracker,
      new THREE.CylinderGeometry(0.125, 0.125, 0.52, 20, 1, true, Math.PI * 0.4, Math.PI * 1.2),
    ).rotateZ(Math.PI / 2),
    tankAccentMat,
  );
  coolerShell.position.set(0.24, 0.42, 1.08);
  oilTankGroup.add(coolerShell);

  for (const bx of [-0.04, 0.52]) {
    const bonnet = makeMesh(
      'hydraulic_oil_tank',
      trackGeo(tracker, new THREE.CylinderGeometry(0.135, 0.135, 0.06, 18)).rotateZ(Math.PI / 2),
      tankSteelMat,
      false,
    );
    bonnet.position.set(bx, 0.42, 1.08);
    oilTankGroup.add(bonnet);
  }

  for (const ty of [0.37, 0.42, 0.47]) {
    const cTube = makeMesh(
      'hydraulic_oil_tank',
      trackGeo(tracker, new THREE.CylinderGeometry(0.016, 0.016, 0.48, 10)).rotateZ(Math.PI / 2),
      coolerCopperMat,
      false,
    );
    cTube.position.set(0.24, ty, 1.09);
    oilTankGroup.add(cTube);
  }

  // Water IN (Blue 90° pipe) & Water OUT (Cyan 90° pipe) on Radiator bonnets
  const waterInPipe = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10)).rotateX(Math.PI / 2),
    waterPortBlueMat,
    false,
  );
  waterInPipe.position.set(-0.04, 0.38, 1.18);
  oilTankGroup.add(waterInPipe);

  const waterOutPipe = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10)).rotateX(Math.PI / 2),
    waterOutCyanMat,
    false,
  );
  waterOutPipe.position.set(0.52, 0.46, 1.18);
  oilTankGroup.add(waterOutPipe);

  // Oil IN & Cooled Oil OUT vertical riser pipes connecting Radiator to Return Bus & Return Filter
  const radOilInRiser = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CylinderGeometry(0.024, 0.024, 0.26, 10)),
    powerBrassMat,
    false,
  );
  radOilInRiser.position.set(0.06, 0.58, 1.08);
  oilTankGroup.add(radOilInRiser);

  const radOilOutRiser = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CylinderGeometry(0.024, 0.024, 0.34, 10)),
    tankAccentMat,
    false,
  );
  radOilOutRiser.position.set(0.42, 0.62, 1.08);
  oilTankGroup.add(radOilOutRiser);

  // Mechanical Return Filter with Cutaway Window showing Pleated Cartridge, Internal Rubber Bladder & Internal Fin de course
  const returnFilterShell = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(
      tracker,
      new THREE.CylinderGeometry(0.15, 0.15, 0.3, 20, 1, true, Math.PI * 0.4, Math.PI * 1.2),
    ),
    tankAccentMat,
  );
  returnFilterShell.position.set(1.16, 0.88, 0.72);
  oilTankGroup.add(returnFilterShell);

  const filterCartridgeInner = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CylinderGeometry(0.095, 0.095, 0.16, 14)),
    oilSightMat,
    false,
  );
  filterCartridgeInner.position.set(1.16, 0.82, 0.72);
  oilTankGroup.add(filterCartridgeInner);

  const filterInternalBladderMesh = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CapsuleGeometry(0.052, 0.055, 8, 14)),
    valveRedMat,
    false,
  );
  filterInternalBladderMesh.position.set(1.16, 0.95, 0.74);
  oilTankGroup.add(filterInternalBladderMesh);

  const filterInternalFcSwitch = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.1, 0.06, 0.08)),
    sensorBodyDarkMat,
    false,
  );
  filterInternalFcSwitch.position.set(1.16, 1.04, 0.74);
  oilTankGroup.add(filterInternalFcSwitch);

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

  // Redundant Mechanical Cam Hydraulic Safety Valve (Distributeur à came) on Front Safety Door Rail
  // Directly dumps pilot hydraulic oil when front door slides open, independently of PLC!
  const doorCamValveGroup = new THREE.Group();
  doorCamValveGroup.name = 'FrontDoorMechanicalCamValve';
  doorCamValveGroup.position.set(-0.34, D.baseTopY + 0.14, D.safetyDoorZ - 0.12);
  baseGroup.add(doorCamValveGroup);

  const camValveBlock = makeMesh(
    'safety_doors',
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.14, 0.12)),
    sensorBodyDarkMat,
  );
  doorCamValveGroup.add(camValveBlock);

  const doorCamLedMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    }),
  );
  const camValveCollar = makeMesh(
    'safety_doors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.04, 12)).rotateX(Math.PI / 2),
    doorCamLedMat,
    false,
  );
  camValveCollar.position.set(0, 0.05, 0.065);
  doorCamValveGroup.add(camValveCollar);

  const doorCamSpoolGroup = new THREE.Group();
  doorCamSpoolGroup.position.set(0, 0.02, 0.075);
  doorCamValveGroup.add(doorCamSpoolGroup);
  const camPlunger = makeMesh(
    'safety_doors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.02, 0.02, 0.08, 12)).rotateX(Math.PI / 2),
    sensorMetalMat,
    false,
  );
  doorCamSpoolGroup.add(camPlunger);
  const camRoller = makeMesh(
    'safety_doors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.026, 0.035, 14)),
    billionRedMat,
    false,
  );
  camRoller.position.set(0, 0, 0.045);
  doorCamSpoolGroup.add(camRoller);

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

  // AD2 Linear Potentiometer Ruler mounted along rear injection carriage bed (clear of Carriage Réglette at x = 3.19..4.15)
  const ad2TrackLen = 1.42;
  const ad2Track = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(ad2TrackLen, 0.075, 0.085)),
    rulerTrackMat,
  );
  ad2Track.position.set(4.86, D.baseTopY + 0.24, 0.94);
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

  // Hydraulic Ejector Quick-Coupling (Accouplement rapide) bridging ejector plate into moving mold
  const quickCouplerSleeve = makeMesh(
    'ejector_unit',
    trackGeo(tracker, new THREE.CylinderGeometry(0.072, 0.072, 0.22, 18)).rotateZ(Math.PI / 2),
    ejectorChromeMat,
  );
  quickCouplerSleeve.position.set(0.04, 0, 0);
  ejectorGroup.add(quickCouplerSleeve);

  const quickCouplerRing = makeMesh(
    'ejector_unit',
    trackGeo(tracker, new THREE.CylinderGeometry(0.088, 0.088, 0.06, 18)).rotateZ(Math.PI / 2),
    bronzeBushingMat,
    false,
  );
  quickCouplerRing.position.set(-0.02, 0, 0);
  ejectorGroup.add(quickCouplerRing);

  // Striker lug on ejector plate bottom-right that contacts X14 Fin de course ONLY when fully retracted
  const x14Striker = makeMesh(
    'ejector_unit',
    trackGeo(tracker, new THREE.BoxGeometry(0.09, 0.06, 0.1)),
    bronzeBushingMat,
    false,
  );
  x14Striker.position.set(-0.12, -0.27, 0.31);
  ejectorGroup.add(x14Striker);

  // Stationary Rear Ejector Fin de course (X14) bolted onto MovingPlaten rear frame (blocks mold close if not tripped!)
  const x14Body = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.11, 0.13, 0.08)),
    sensorBodyYellowMat,
  );
  x14Body.position.set(-0.46, -0.27, 0.31);
  movingPlatenGroup.add(x14Body);

  const x14LedMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    }),
  );
  sensorLedMats.set('X14', x14LedMat);
  const x14Led = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.03, 0.026, 0.02)),
    x14LedMat,
    false,
  );
  x14Led.position.set(-0.46, -0.24, 0.355);
  movingPlatenGroup.add(x14Led);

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

  // --- 2D. Modular Hydro-Mechanical Clamping Unit (Massive Plunger Ram 140T + Single V-Toggle + FC1/FC2/BP03/Clapet) ---
  const initClampSol = solveHydroMechanicalClamping(0, 0);

  const plungerLockAssembly = buildPlungerLockCylinderAssembly(
    initClampSol,
    maxAniso,
    enableShadows,
  );
  clampingGroup.add(plungerLockAssembly.rootGroup);

  const vToggleApproachAssembly = buildVToggleApproachAssembly(
    initClampSol,
    movingPlatenGroup,
    maxAniso,
    enableShadows,
  );
  clampingGroup.add(vToggleApproachAssembly.rootGroup);

  const mergeAssemblyParts = (
    asmInteractables: THREE.Object3D[],
    asmMaterials: Map<MachinePartId, THREE.MeshStandardMaterial[]>,
  ) => {
    for (const obj of asmInteractables) {
      interactables.push(obj);
    }
    for (const [partId, mats] of asmMaterials) {
      let handle = partHandles.get(partId);
      if (!handle) {
        handle = { partId, materials: [], baseEmissiveHex: [] };
        partHandles.set(partId, handle);
      }
      for (const m of mats) {
        handle.materials.push(m);
        handle.baseEmissiveHex.push(m.emissive.getHex());
      }
    }
  };

  mergeAssemblyParts(
    plungerLockAssembly.interactables,
    plungerLockAssembly.partMaterials,
  );
  mergeAssemblyParts(
    vToggleApproachAssembly.interactables,
    vToggleApproachAssembly.partMaterials,
  );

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

  // Twin Brass Cylinder Air Bleeders (Purgeurs d'air) at highest top crest of Twin Injection Cylinders
  const injPurgeSeatGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.032, 0.04, 6));
  const injPurgeCapGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.02, 0.02, 0.04, 12));
  const injPurgeBrassMat = createPartMat('injection_carriage', {
    color: 0xd97706,
    roughness: 0.26,
    metalness: 0.86,
  });

  for (const sz of [-0.48, 0.48]) {
    const cyl = makeMesh('injection_carriage', injCylGeo, carrSteelMat);
    cyl.position.set(D.carriageFrontX + injCylSpan * 0.42, D.axisY, sz);
    carriageGroup.add(cyl);

    const rod = makeMesh('injection_carriage', injRodGeo, carrChromeMat);
    rod.position.set((D.carriageFrontX + D.carriageRearX) * 0.5, D.axisY, sz);
    carriageGroup.add(rod);

    const pSeat = makeMesh('injection_carriage', injPurgeSeatGeo, injPurgeBrassMat, false);
    pSeat.position.set(D.carriageFrontX + 0.28, D.axisY + 0.23, sz);
    carriageGroup.add(pSeat);

    const pCap = makeMesh('injection_carriage', injPurgeCapGeo, carrChromeMat, false);
    pCap.position.set(D.carriageFrontX + 0.28, D.axisY + 0.265, sz);
    carriageGroup.add(pCap);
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

  // Bare Exposed Tapered Steel Nozzle (`Buse`) — NO copper coils covering the nozzle cone so it stays clean for mold entry!
  // Twin Rear/Top Copper Supply (Aller) & Return (Retour) Oil Distribution Headers strictly along the cylindrical Barrel (x = 1.13 .. 3.07)
  const jacketCentersX = [1.46, 2.22, 2.94];
  const oilHeaderGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.03, 0.03, 1.94, 12));
  oilHeaderGeo.rotateZ(Math.PI / 2);
  const supplyHeader = makeMesh('barrel_hopper', oilHeaderGeo, copperOilTubeMat, false);
  supplyHeader.position.set(2.1, D.axisY + 0.34, -0.14);
  barrelGroup.add(supplyHeader);

  const returnHeader = makeMesh('barrel_hopper', oilHeaderGeo, copperOilTubeMat, false);
  returnHeader.position.set(2.1, D.axisY + 0.22, -0.26);
  barrelGroup.add(returnHeader);

  const unionGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.04, 0.04, 0.14, 10));
  const retBranchGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.14, 10));
  retBranchGeo.rotateX(Math.PI / 2);
  const headerEndHexGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.06, 6));
  headerEndHexGeo.rotateZ(Math.PI / 2);
  for (const jx of [1.18, ...jacketCentersX]) {
    const riser = makeMesh('barrel_hopper', unionGeo, brassFittingMat, false);
    riser.position.set(jx, D.axisY + 0.26, -0.14);
    barrelGroup.add(riser);

    const retBranch = makeMesh('barrel_hopper', retBranchGeo, copperOilTubeMat, false);
    retBranch.position.set(jx, D.axisY + 0.22, -0.19);
    barrelGroup.add(retBranch);
  }
  for (const [hy, hz] of [
    [D.axisY + 0.34, -0.14],
    [D.axisY + 0.22, -0.26],
  ] as const) {
    const endHex = makeMesh('barrel_hopper', headerEndHexGeo, brassFittingMat, false);
    endHex.position.set(3.06, hy, hz);
    barrelGroup.add(endHex);
  }

  // Rear cutaway Bakelite powder -> molten paste trough bed inside Barrel + dynamic Melt Cushion (`Matelas`)
  const barrelPowderMat = createPartMat('barrel_hopper', {
    color: 0x452b1f,
    roughness: 0.82,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const barrelMeltMat = createPartMat('barrel_hopper', {
    color: 0xb45309,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.3,
    roughness: 0.45,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const troughPowderGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.155, 0.155, 0.85, 18, 1, true, Math.PI / 2, Math.PI),
  );
  troughPowderGeo.rotateZ(Math.PI / 2);
  const troughPowderMesh = makeMesh('barrel_hopper', troughPowderGeo, barrelPowderMat, false);
  troughPowderMesh.position.set(3.22, D.axisY, 0);
  barrelGroup.add(troughPowderMesh);

  const troughMeltGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.155, 0.155, 1.35, 18, 1, true, Math.PI / 2, Math.PI),
  );
  troughMeltGeo.rotateZ(Math.PI / 2);
  const troughMeltMesh = makeMesh('barrel_hopper', troughMeltGeo, barrelMeltMat, false);
  troughMeltMesh.position.set(2.12, D.axisY, 0);
  barrelGroup.add(troughMeltMesh);

  const cushionGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.15, 0.15, 1.0, 20));
  cushionGeo.rotateZ(Math.PI / 2);
  const meltCushionMesh = makeMesh('barrel_hopper', cushionGeo, barrelMeltMat, false);
  meltCushionMesh.position.set(1.3, D.axisY, 0);
  barrelGroup.add(meltCushionMesh);

  // K0 / K1 / K2 / K3 Thermocouples monitoring Barrel Oil-Heated Zones (front flange + 3 barrel zones)
  const tcStemGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10));
  const tcHeadGeo = trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.055, 0.055));
  for (const tcX of [1.18, ...jacketCentersX]) {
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

  // (Twin 90° parallel copper thermal-oil pipes + live-flexing braided thermal flexibles are routed inside machinePipingAssembly)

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

  // Solid screw core shaft spanning from barrel compression shoulder (2.74) through rear thrust bearing (5.80)
  // Note: With screwMaxStrokeX = 1.12, Pointe tip sits at local x = 2.26 ->
  //   * Full forward Injection (screwShiftX = -1.12): Pointe tip at 1.14 (STRICTLY inside barrelStartX = 1.05!)
  //   * Full retracted Dosage (screwShiftX = 0.00): Pointe tip at 2.26 (~mid-barrel 1.05..3.72!)
  // Tapered variable-root screw shaft (`Zone 3 Metering r=0.108` -> `Zone 2 Compression taper` -> `Zone 1 Deep Feed r=0.068` -> rear splined shaft)
  const screwRootProfile = [
    new THREE.Vector2(0.108, 2.74),
    new THREE.Vector2(0.108, 3.12),
    new THREE.Vector2(0.068, 3.64),
    new THREE.Vector2(0.068, 4.25),
    new THREE.Vector2(0.088, 4.3),
    new THREE.Vector2(0.088, 5.8),
  ];
  const screwCoreGeo = trackGeo(tracker, new THREE.LatheGeometry(screwRootProfile, 22));
  screwCoreGeo.rotateZ(-Math.PI / 2);
  const screwCore = makeMesh('screw_hyd_motor', screwCoreGeo, screwChromeMat);
  screwGroup.add(screwCore);

  // High-contrast axial drive splines on exposed rear shaft so reverse spin (`Dévissage`) is unmistakable
  const splineRibMat = createPartMat('screw_hyd_motor', {
    color: 0xf59e0b,
    roughness: 0.24,
    metalness: 0.82,
  });
  const splineRibGeo = trackGeo(tracker, new THREE.BoxGeometry(1.15, 0.036, 0.028));
  for (let s = 0; s < 3; s++) {
    const rib = makeMesh(
      'screw_hyd_motor',
      splineRibGeo,
      s === 0 ? splineRibMat : carrSteelMat,
      false,
    );
    const a = (s * Math.PI * 2) / 3;
    rib.position.set(4.55, Math.cos(a) * 0.092, Math.sin(a) * 0.092);
    rib.rotation.x = a;
    screwGroup.add(rib);
  }

  // Conical Bakelite screw check tip (Pointe, nose at 2.26, base at 2.48) + wings + stem + Siège + sliding Gold Bague!
  const screwTipGeo = trackGeo(tracker, new THREE.ConeGeometry(0.122, 0.22, 22));
  screwTipGeo.rotateZ(Math.PI / 2);
  const screwTip = makeMesh('screw_hyd_motor', screwTipGeo, screwChromeMat);
  screwTip.position.set(2.37, 0, 0);
  screwGroup.add(screwTip);

  const wingGeo = trackGeo(tracker, new THREE.BoxGeometry(0.05, 0.24, 0.026));
  for (let w = 0; w < 3; w++) {
    const wing = makeMesh('screw_hyd_motor', wingGeo, screwChromeMat, false);
    wing.position.set(2.5, 0, 0);
    wing.rotation.x = (w * Math.PI) / 3;
    screwGroup.add(wing);
  }

  const checkStemGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.06, 0.06, 0.24, 16));
  checkStemGeo.rotateZ(Math.PI / 2);
  const checkStem = makeMesh('screw_hyd_motor', checkStemGeo, screwChromeMat, false);
  checkStem.position.set(2.61, 0, 0);
  screwGroup.add(checkStem);

  const clapetRingMat = createPartMat('screw_hyd_motor', {
    color: 0xf59e0b,
    roughness: 0.2,
    metalness: 0.88,
  });
  const clapetRingGroup = new THREE.Group();
  clapetRingGroup.name = 'MachineScrewClapetBague';
  // Sealed center = 2.676 (rear face at 2.720 flush on Siège); Open center = 2.571 (open gap!)
  clapetRingGroup.position.set(2.676, 0, 0);
  screwGroup.add(clapetRingGroup);

  const clapetRingGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.142, 0.142, 0.088, 20, 1, true),
  );
  clapetRingGeo.rotateZ(Math.PI / 2);
  clapetRingGroup.add(makeMesh('screw_hyd_motor', clapetRingGeo, clapetRingMat, false));

  const bagueRimGeo = trackGeo(tracker, new THREE.TorusGeometry(0.118, 0.024, 10, 20));
  bagueRimGeo.rotateY(Math.PI / 2);
  for (const rx of [-0.032, 0.032]) {
    const rim = makeMesh('screw_hyd_motor', bagueRimGeo, clapetRingMat, false);
    rim.position.set(rx, 0, 0);
    clapetRingGroup.add(rim);
  }

  const clapetSeatGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.132, 0.144, 0.056, 20));
  clapetSeatGeo.rotateZ(Math.PI / 2);
  const clapetSeat = makeMesh('screw_hyd_motor', clapetSeatGeo, carrSteelMat, false);
  clapetSeat.position.set(2.748, 0, 0); // front face at 2.720
  screwGroup.add(clapetSeat);

  // Glowing molten Bakelite pass-through annulus inside Clapet when OPEN during Dosage
  const clapetFlowMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.72,
      roughness: 0.26,
      metalness: 0.08,
    }),
  );
  const clapetFlowGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.11, 0.11, 0.14, 16));
  clapetFlowGeo.rotateZ(Math.PI / 2);
  const clapetFlowMesh = makeMesh('screw_hyd_motor', clapetFlowGeo, clapetFlowMat, false);
  clapetFlowMesh.position.set(2.62, 0, 0);
  clapetFlowMesh.visible = false;
  screwGroup.add(clapetFlowMesh);

  // Real 3D helical Bakelite screw flights inside barrel (11 crisp turns)
  const helixCurve = new ScrewHelixCurve(2.78, 1.04, 0.142, 11);
  const helixGeo = trackGeo(
    tracker,
    new THREE.TubeGeometry(helixCurve, 190, 0.032, 8, false),
  );
  const helixMesh = makeMesh('screw_hyd_motor', helixGeo, screwFlightMat);
  screwGroup.add(helixMesh);

  // Rear 5-Cylinder Star Radial-Piston Hydraulic Screw Motor (INTERMOT / Staffa style, point 32)
  // Built as an independent modular assembly with live eccentric cam + 5-piston cutaway!
  const radialPistonMotorAssembly = buildRadialPistonMotorAssembly(
    maxAniso,
    enableShadows,
  );
  const hydMotorGroup = radialPistonMotorAssembly.rootGroup;
  injectionGroup.add(hydMotorGroup);
  mergeAssemblyParts(
    radialPistonMotorAssembly.interactables,
    radialPistonMotorAssembly.partMaterials,
  );
  sensorLedMats.set('X05', radialPistonMotorAssembly.b5LedMat);

  // --- 3D. Modular Bakelite Injection Hydraulic Valve Block & Mechanical Réglettes (FC_INJ/FC_DOS & X06/X07) ---
  const initInjSol = solveInjectionUnitKinematics(
    0,
    1 - INITIAL_INJECTION_TUNING.dosageStopPct / 100,
    INITIAL_INJECTION_TUNING,
  );

  const injectionValvesAssembly = buildInjectionValvesAssembly(
    initInjSol,
    maxAniso,
    enableShadows,
  );
  injectionGroup.add(injectionValvesAssembly.rootGroup);
  mergeAssemblyParts(
    injectionValvesAssembly.interactables,
    injectionValvesAssembly.partMaterials,
  );

  const injectionReglettesAssembly = buildInjectionReglettesAssembly(
    initInjSol,
    maxAniso,
    enableShadows,
  );
  injectionGroup.add(injectionReglettesAssembly.screwRegletteGroup);
  baseGroup.add(injectionReglettesAssembly.carriageRegletteGroup);
  mergeAssemblyParts(
    injectionReglettesAssembly.interactables,
    injectionReglettesAssembly.partMaterials,
  );

  // --- 3E. Organized Parallel 90° Rigid Steel/Copper Piping + Live-Flexing Braided Hoses ---
  const machinePipingAssembly = buildMachinePipingAssembly(enableShadows);
  baseGroup.add(machinePipingAssembly.rootGroup);
  mergeAssemblyParts(
    machinePipingAssembly.interactables,
    machinePipingAssembly.partMaterials,
  );

  const dispose = () => {
    plungerLockAssembly.dispose();
    vToggleApproachAssembly.dispose();
    lubricationPump.dispose();
    radialPistonMotorAssembly.dispose();
    injectionValvesAssembly.dispose();
    injectionReglettesAssembly.dispose();
    machinePipingAssembly.dispose();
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
    plungerLockAssembly,
    vToggleApproachAssembly,
    movingMoldGroup,
    fixedMoldGroup,
    ejectorGroup,
    carriageGroup,
    barrelGroup,
    barrelFrontCutawayGroup,
    screwGroup,
    clapetRingGroup,
    clapetFlowMesh,
    meltCushionMesh,
    hopperGroup,
    hydMotorGroup,
    manifoldGroup,
    ad1WiperGroup,
    ad2WiperGroup,
    pumpShaftGroup,
    degasVentGroup,
    doorCamSpoolGroup,
    doorCamLedMat,
    solenoidLedMats,
    sensorLedMats,
    heaterGlowMats,
    lubricationPump,
    injectionValvesAssembly,
    injectionReglettesAssembly,
    radialPistonMotorAssembly,
    machinePipingAssembly,
    partHandles,
    interactables,
    dispose,
  };
}
