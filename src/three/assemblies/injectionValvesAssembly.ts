import * as THREE from 'three';
import {
  MACHINE_DIMENSIONS as D,
  MachinePartId,
} from '../../data/machineSchema';
import { MachineKinematicSnapshot } from '../machineKinematics';
import {
  INJECTION_UNIT_CONSTANTS,
  InjectionUnitKinematicsSolution,
} from './injectionUnitKinematics';

export interface InjectionValvesHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partMaterials: Map<MachinePartId, THREE.MeshStandardMaterial[]>;
  update: (
    solution: InjectionUnitKinematicsSolution,
    snapshot: MachineKinematicSnapshot,
  ) => void;
  dispose: () => void;
}

function createValvePlaqueTexture(
  maxAniso: number,
  title: string,
  subtitle: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 118);

  ctx.fillStyle = accentHex;
  ctx.fillRect(10, 10, 236, 36);
  ctx.fillStyle = '#090d14';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 22px monospace';
  ctx.fillText(title, 128, 29);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 21px monospace';
  ctx.fillText(subtitle, 128, 86);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createBackPressureGaugeTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // White industrial glycerin-filled pressure gauge face (0–40 Bar)
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  // Bakelite danger arc (> 22 Bar -> red shear-curing warning band)
  const startAngle = Math.PI * 0.75; // 0 Bar (bottom-left)
  const sweepAngle = Math.PI * 1.5; // 40 Bar (bottom-right)
  const warnStart = startAngle + (22 / 40) * sweepAngle;
  const warnEnd = startAngle + sweepAngle;

  ctx.strokeStyle = 'rgba(220, 38, 38, 0.28)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 92, warnStart, warnEnd);
  ctx.stroke();

  // Safe optimal Bakelite Contre-pression band (6–18 Bar -> green)
  const optStart = startAngle + (6 / 40) * sweepAngle;
  const optEnd = startAngle + (18 / 40) * sweepAngle;
  ctx.strokeStyle = 'rgba(22, 163, 74, 0.28)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 92, optStart, optEnd);
  ctx.stroke();

  // Outer bezel ring
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();

  // Ticks 0..40 Bar every 5 Bar
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let bar = 0; bar <= 40; bar += 5) {
    const a = startAngle + (bar / 40) * sweepAngle;
    const isMajor = bar % 10 === 0;
    const rIn = isMajor ? 80 : 90;
    const rOut = 108;
    ctx.strokeStyle = bar > 22 ? '#dc2626' : '#0f172a';
    ctx.lineWidth = isMajor ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * rIn, 128 + Math.sin(a) * rIn);
    ctx.lineTo(128 + Math.cos(a) * rOut, 128 + Math.sin(a) * rOut);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = bar > 22 ? '#b91c1c' : '#0f172a';
      ctx.font = '800 22px monospace';
      ctx.fillText(
        String(bar),
        128 + Math.cos(a) * 62,
        128 + Math.sin(a) * 62,
      );
    }
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 18px monospace';
  ctx.fillText('CONTRE-P', 128, 174);
  ctx.fillStyle = '#b45309';
  ctx.font = '800 18px monospace';
  ctx.fillText('0–40 BAR', 128, 198);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Modular 3D Hydraulic Injection Valve Control Block mounted on the operator-facing (+Z)
 * front flank of the Injection Carriage (`injectionGroup`):
 *
 *  1. Soupape de Contre-Pression (Back-Pressure Valve, 0–35 Bar):
 *     Throttles oil return from the injection cylinder during reverse-unscrewing Bakelite
 *     charging to compact dough, expel trapped air out the hopper, and stabilize shot weight.
 *     Features a live rotating knurled brass Molette + live circular 0–40 Bar analog gauge!
 *  2. Régulateur de Débit d'Injection (Injection Speed / Flow Control Valve, 15–100%):
 *     Controls linear forward injection velocity independently of pressure via a rotating
 *     blue/chrome graduated handwheel (`Volant gradué`).
 *  3. Régulateur Vitesse Vis (Screw Hydraulic Motor Flow Valve, 20–100%):
 *     Governs reverse-charging screw motor RPM (`YV11`) via an emerald/chrome throttle knob.
 */
export function buildInjectionValvesAssembly(
  initialSolution: InjectionUnitKinematicsSolution,
  maxAnisotropy = 4,
  enableShadows = true,
): InjectionValvesHandle {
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

  const addMesh = (
    parent: THREE.Object3D,
    partId: MachinePartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast = enableShadows,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = enableShadows;
    m.userData.machinePartId = partId;
    interactables.push(m);
    parent.add(m);
    return m;
  };

  const partId: MachinePartId = 'injection_valves';

  // Root anchored to front flank of Injection Carriage right between Front Yoke & Rear Yoke
  const rootGroup = new THREE.Group();
  rootGroup.name = 'InjectionHydraulicValvesBlock';
  const blockX = 4.62;
  const blockY = 2.2;
  const blockZ = 0.84;
  rootGroup.position.set(blockX, blockY, blockZ);

  // Authentic hydraulic steel, brass, anodized handwheel & chrome materials
  const bracketMat = registerMat(partId, {
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.68,
  });
  const manifoldSteelMat = registerMat(partId, {
    color: 0x64748b,
    roughness: 0.28,
    metalness: 0.82,
  });
  const darkValveBodyMat = registerMat(partId, {
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.72,
  });
  const brassMat = registerMat(partId, {
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.88,
  });
  const chromeMat = registerMat(partId, {
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.94,
  });
  const flowBlueMat = registerMat(partId, {
    color: 0x0284c7,
    roughness: 0.3,
    metalness: 0.55,
  });
  const rpmEmeraldMat = registerMat(partId, {
    color: 0x059669,
    roughness: 0.3,
    metalness: 0.52,
  });
  const pipeSteelMat = registerMat(partId, {
    color: 0x94a3b8,
    roughness: 0.26,
    metalness: 0.86,
  });
  const copperPipeMat = registerMat(partId, {
    color: 0xd97736,
    roughness: 0.24,
    metalness: 0.88,
  });
  const needleRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    }),
  );

  // Heavy welded steel support gusset bolting valve manifold solidly to carriage front side beam (y = 1.80, z = 0.62)
  const subBracket = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(1.06, 0.26, 0.26)),
    bracketMat,
  );
  subBracket.position.set(0, -0.26, -0.1);

  const rearStrut = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(1.04, 0.14, 0.28)),
    bracketMat,
  );
  rearStrut.position.set(0, -0.34, -0.2);

  // Main CNC-machined 3-station hydraulic valve manifold plate
  const mainBlock = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(1.14, 0.34, 0.22)),
    manifoldSteelMat,
  );
  mainBlock.position.set(0, 0, 0);

  // 4 stainless corner socket-head bolts
  const boltGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8));
  boltGeo.rotateX(Math.PI / 2);
  for (const bx of [-0.52, 0.52]) {
    for (const by of [-0.13, 0.13]) {
      const bolt = addMesh(rootGroup, partId, boltGeo, chromeMat, false);
      bolt.position.set(bx, by, 0.115);
    }
  }

  // Helper to build each station's dark machined body + bottom front plaque
  const stationBodyGeo = trackGeo(new THREE.BoxGeometry(0.31, 0.28, 0.07));
  const plaqueGeo = trackGeo(new THREE.PlaneGeometry(0.28, 0.095));

  const addStationFace = (
    sx: number,
    title: string,
    subtitle: string,
    accentHex: string,
  ) => {
    const body = addMesh(rootGroup, partId, stationBodyGeo, darkValveBodyMat, false);
    body.position.set(sx, 0, 0.125);

    const tex = trackTex(
      createValvePlaqueTexture(maxAnisotropy, title, subtitle, accentHex),
    );
    const pMat = trackMat(new THREE.MeshBasicMaterial({ map: tex }));
    const plaque = addMesh(rootGroup, partId, plaqueGeo, pMat, false);
    plaque.position.set(sx, -0.09, 0.163);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // STATION 1 (Left, x = -0.36): Soupape de Contre-Pression (Back Pressure 0–35 Bar)
  // ═══════════════════════════════════════════════════════════════════════════
  const bpX = -0.36;
  addStationFace(bpX, 'CONTRE-PRESS.', '0–35 BAR', '#f59e0b');

  // Brass valve cartridge collar
  const bpCollar = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.052, 0.058, 0.06, 16)),
    brassMat,
    false,
  );
  bpCollar.rotation.x = Math.PI / 2;
  bpCollar.position.set(bpX, 0.045, 0.18);

  // Rotating knurled brass Molette (hand adjustment knob)
  const backPressureKnobGroup = new THREE.Group();
  backPressureKnobGroup.name = 'BackPressureBrassKnob';
  backPressureKnobGroup.position.set(bpX, 0.045, 0.235);
  rootGroup.add(backPressureKnobGroup);

  const bpKnobDrum = addMesh(
    backPressureKnobGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.068, 0.062, 0.055, 18)),
    brassMat,
    false,
  );
  bpKnobDrum.rotation.x = Math.PI / 2;

  // Knurling ribs + red indicator bar so live rotation is visually unmistakable
  const ribGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.142, 0.045));
  for (let r = 0; r < 3; r++) {
    const rib = addMesh(backPressureKnobGroup, partId, ribGeo, brassMat, false);
    rib.rotation.z = (r / 3) * Math.PI;
  }
  const bpIndexTick = addMesh(
    backPressureKnobGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.016, 0.065, 0.018)),
    needleRedMat,
    false,
  );
  bpIndexTick.position.set(0, 0.032, 0.03);

  // Live 0–40 Bar Circular Analog Back-Pressure Manometer mounted cleanly on top of Station 1!
  const gaugeStem = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10)),
    brassMat,
    false,
  );
  gaugeStem.position.set(bpX, 0.21, 0.05);

  const gaugeCase = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.068, 22)),
    chromeMat,
    false,
  );
  gaugeCase.rotation.x = Math.PI / 2;
  gaugeCase.position.set(bpX, 0.34, 0.05);

  const gaugeDialTex = trackTex(createBackPressureGaugeTexture(maxAnisotropy));
  const gaugeDialMat = trackMat(new THREE.MeshBasicMaterial({ map: gaugeDialTex }));
  const gaugeFace = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CircleGeometry(0.104, 24)),
    gaugeDialMat,
    false,
  );
  gaugeFace.position.set(bpX, 0.34, 0.086);

  // Real 3D rotating pressure needle mounted on front of dial face
  const gaugeNeedlePivot = new THREE.Group();
  gaugeNeedlePivot.name = 'BackPressureGaugeNeedle';
  gaugeNeedlePivot.position.set(bpX, 0.34, 0.091);
  rootGroup.add(gaugeNeedlePivot);

  const needleBlade = addMesh(
    gaugeNeedlePivot,
    partId,
    trackGeo(new THREE.BoxGeometry(0.012, 0.082, 0.006)),
    needleRedMat,
    false,
  );
  needleBlade.position.set(0, 0.034, 0);

  const needleCap = addMesh(
    gaugeNeedlePivot,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.012, 12)),
    darkValveBodyMat,
    false,
  );
  needleCap.rotation.x = Math.PI / 2;

  // Copper return-oil line from Contre-Pression valve directly into front injection cylinder return port!
  const bpPipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(bpX, 0.17, -0.05),
    new THREE.Vector3(bpX - 0.08, 0.36, -0.18),
    new THREE.Vector3(bpX - 0.12, 0.54, -0.34),
  ]);
  addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.TubeGeometry(bpPipeCurve, 16, 0.02, 10, false)),
    copperPipeMat,
    false,
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // STATION 2 (Center, x = 0): Régulateur de Débit d'Injection (15–100%)
  // ═══════════════════════════════════════════════════════════════════════════
  const flowX = 0.0;
  addStationFace(flowX, 'DÉBIT INJ.', 'VITESSE 15-100%', '#38bdf8');

  const flowCollar = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.05, 0.055, 0.06, 16)),
    chromeMat,
    false,
  );
  flowCollar.rotation.x = Math.PI / 2;
  flowCollar.position.set(flowX, 0.045, 0.18);

  // Rotating Blue/Chrome Graduated Handwheel (`Volant gradué`)
  const flowKnobGroup = new THREE.Group();
  flowKnobGroup.name = 'InjectionFlowHandwheel';
  flowKnobGroup.position.set(flowX, 0.045, 0.24);
  rootGroup.add(flowKnobGroup);

  const flowRing = addMesh(
    flowKnobGroup,
    partId,
    trackGeo(new THREE.TorusGeometry(0.072, 0.016, 10, 20)),
    flowBlueMat,
    false,
  );
  flowRing.position.set(0, 0, 0);

  const flowHub = addMesh(
    flowKnobGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.035, 14)),
    chromeMat,
    false,
  );
  flowHub.rotation.x = Math.PI / 2;

  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.14, 0.016));
  for (let s = 0; s < 2; s++) {
    const spoke = addMesh(flowKnobGroup, partId, spokeGeo, chromeMat, false);
    spoke.rotation.z = (s * Math.PI) / 2;
  }
  const flowIndexMarker = addMesh(
    flowKnobGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.018, 0.042, 0.024)),
    brassMat,
    false,
  );
  flowIndexMarker.position.set(0, 0.068, 0.008);

  // High-pressure steel supply pipe from Injection Flow valve into Front Injection Cylinder cap!
  const flowPipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(flowX, 0.17, -0.05),
    new THREE.Vector3(flowX, 0.36, -0.18),
    new THREE.Vector3(flowX, 0.54, -0.34),
  ]);
  addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.TubeGeometry(flowPipeCurve, 16, 0.022, 10, false)),
    pipeSteelMat,
    false,
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // STATION 3 (Right, x = +0.36): Régulateur Vitesse Vis (Screw RPM 20–100%)
  // ═══════════════════════════════════════════════════════════════════════════
  const rpmX = 0.36;
  addStationFace(rpmX, 'VITESSE VIS', 'MOT. YV11', '#10b981');

  const rpmCollar = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 0.06, 16)),
    chromeMat,
    false,
  );
  rpmCollar.rotation.x = Math.PI / 2;
  rpmCollar.position.set(rpmX, 0.045, 0.18);

  const screwRpmKnobGroup = new THREE.Group();
  screwRpmKnobGroup.name = 'ScrewRpmValveKnob';
  screwRpmKnobGroup.position.set(rpmX, 0.045, 0.235);
  rootGroup.add(screwRpmKnobGroup);

  const rpmDrum = addMesh(
    screwRpmKnobGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.06, 0.055, 0.052, 16)),
    rpmEmeraldMat,
    false,
  );
  rpmDrum.rotation.x = Math.PI / 2;

  const rpmBar = addMesh(
    screwRpmKnobGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.02, 0.125, 0.032)),
    chromeMat,
    false,
  );
  rpmBar.position.set(0, 0, 0.014);

  // Steel hydraulic motor line routed neatly back to the Rear Hydraulic Screw Motor
  const rpmPipeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(rpmX, 0.17, -0.05),
    new THREE.Vector3(rpmX + 0.26, 0.34, -0.18),
    new THREE.Vector3(0.84, 0.42, -0.32),
    new THREE.Vector3(1.12, 0.56, -0.58),
  ]);
  addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.TubeGeometry(rpmPipeCurve, 20, 0.02, 10, false)),
    pipeSteelMat,
    false,
  );

  // Live update: rotate valve knobs and drive the 0–40 Bar Back-Pressure manometer needle!
  const update = (
    solution: InjectionUnitKinematicsSolution,
    snapshot: MachineKinematicSnapshot,
  ) => {
    backPressureKnobGroup.rotation.z = -solution.backPressureKnobRad;
    flowKnobGroup.rotation.z = -solution.injectionFlowKnobRad;
    screwRpmKnobGroup.rotation.z = -solution.screwRpmKnobRad;

    // 0 Bar -> +135° (+0.75*PI) on Z, 40 Bar -> -135° (-0.75*PI) on Z (clockwise sweep across top!)
    // While charging, show exact live hydraulic back-pressure; when idle, show subtle preset pressure reading
    const displayBar =
      snapshot.liveBackPressureBar > 0.1
        ? snapshot.liveBackPressureBar
        : (solution.backPressureKnobRad / (Math.PI * 2.5)) *
          INJECTION_UNIT_CONSTANTS.backPressureMaxBar *
          0.35;
    const clampedBar = Math.max(0, Math.min(40, displayBar));
    const needleAngleZ = Math.PI * 0.75 - (clampedBar / 40) * Math.PI * 1.5;
    gaugeNeedlePivot.rotation.z = needleAngleZ;
  };

  // Initialize poses immediately
  update(initialSolution, {
    liveBackPressureBar: 0,
  } as MachineKinematicSnapshot);

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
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
