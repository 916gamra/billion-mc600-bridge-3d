import * as THREE from 'three';
import { MachinePartId } from '../../data/machineSchema';
import { MachineKinematicSnapshot } from '../machineKinematics';
import {
  INJECTION_UNIT_CONSTANTS,
  InjectionUnitKinematicsSolution,
} from './injectionUnitKinematics';
import { PipePoint3, buildFilleted90PipePolyline } from './pipeRoutingMath';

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

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  const startAngle = Math.PI * 0.75;
  const sweepAngle = Math.PI * 1.5;
  const warnStart = startAngle + (22 / 40) * sweepAngle;
  const warnEnd = startAngle + sweepAngle;

  ctx.strokeStyle = 'rgba(220, 38, 38, 0.28)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 92, warnStart, warnEnd);
  ctx.stroke();

  const optStart = startAngle + (6 / 40) * sweepAngle;
  const optEnd = startAngle + (18 / 40) * sweepAngle;
  ctx.strokeStyle = 'rgba(22, 163, 74, 0.28)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 92, optStart, optEnd);
  ctx.stroke();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();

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
 *  1. Soupape de Contre-Pression (Back-Pressure Valve, 0–35 Bar)
 *  2. Régulateur de Débit d'Injection (15–100%)
 *  3. Régulateur Vitesse Vis (Screw Motor RPM, 20–100%)
 *
 * All outlet & cross-feed pipes use strictly 90° horizontal & vertical rigid lines
 * terminating cleanly into machined port bosses with brass/steel hex raccords!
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

  const rootGroup = new THREE.Group();
  rootGroup.name = 'InjectionHydraulicValvesBlock';
  const blockX = 4.62;
  const blockY = 2.2;
  const blockZ = 0.84;
  rootGroup.position.set(blockX, blockY, blockZ);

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

  // Machined hex raccord & port-boss helpers for strict 90° hydraulic connections
  const raccordHexGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.056, 6));
  const portBossGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.085, 0.07));

  const placeRaccordAlong = (pos: PipePoint3, dir: PipePoint3) => {
    const m = addMesh(rootGroup, partId, raccordHexGeo, brassMat, false);
    m.position.set(pos.x, pos.y, pos.z);
    const v = new THREE.Vector3(dir.x, dir.y, dir.z);
    if (v.lengthSq() > 1e-6) {
      v.normalize();
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
    }
  };

  const addStrict90ValvePipe = (
    waypoints: readonly PipePoint3[],
    radius: number,
    mat: THREE.Material,
  ) => {
    const poly = buildFilleted90PipePolyline(waypoints, 0.042, 5);
    const vecs = poly.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const curvePath = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < vecs.length - 1; i++) {
      if (vecs[i].distanceTo(vecs[i + 1]) > 1e-4) {
        curvePath.add(new THREE.LineCurve3(vecs[i], vecs[i + 1]));
      }
    }
    addMesh(
      rootGroup,
      partId,
      trackGeo(new THREE.TubeGeometry(curvePath, Math.max(20, vecs.length * 4), radius, 10, false)),
      mat,
      false,
    );

    if (poly.length >= 2) {
      const s0 = poly[0];
      const s1 = poly[1];
      const e0 = poly[poly.length - 2];
      const e1 = poly[poly.length - 1];
      placeRaccordAlong(s0, { x: s1.x - s0.x, y: s1.y - s0.y, z: s1.z - s0.z });
      placeRaccordAlong(e1, { x: e1.x - e0.x, y: e1.y - e0.y, z: e1.z - e0.z });
    }
  };

  // Non-overlapping valve console shelf & twin mounting legs bolted strictly to front (+Z = 0.74) face of carriage sideBeam
  // (world y = 1.91..2.03, z = 0.745..0.935 -> ZERO coplanar contact with sideBeam z=0.50..0.74 or main manifold y=2.03..2.37!)
  const subBracket = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(1.06, 0.115, 0.19)),
    bracketMat,
  );
  subBracket.position.set(0, -0.23, 0.0);

  const mountLegGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.19, 0.1));
  for (const lx of [-0.41, 0.41]) {
    const leg = addMesh(rootGroup, partId, mountLegGeo, bracketMat);
    leg.position.set(lx, -0.382, -0.042);
  }

  // Main CNC-machined 3-station hydraulic valve manifold plate
  addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(1.14, 0.34, 0.22)),
    manifoldSteelMat,
  );

  // Bottom brass hex inlet raccords on valve block + Lower Carriage Raccord Junction Block (`Bloc porte-raccords inférieur`)
  // implementing: Stationary Raccord Block -> Flexibles -> Carriage Raccord Block -> Rigid Vertical Pipes -> Valve Block!
  const lowerFeedRaccordBlock = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.54, 0.085, 0.13)),
    manifoldSteelMat,
    true,
  );
  lowerFeedRaccordBlock.position.set(-0.04, -0.33, 0.02);

  for (const bx of [-0.24, -0.04, 0.16]) {
    // Bottom brass raccords on lower raccord block (receives flexible hoses at world y = 1.81, z = 0.86)
    placeRaccordAlong({ x: bx, y: -0.39, z: 0.02 }, { x: 0, y: -1, z: 0 });
    // Top brass raccords on lower raccord block + bottom brass raccords on main valve manifold + rigid vertical steel pipe
    addStrict90ValvePipe(
      [
        { x: bx, y: -0.28, z: 0.02 },
        { x: bx, y: -0.17, z: 0.02 },
      ],
      0.02,
      pipeSteelMat,
    );
  }

  // Upper Rear-Portal Fixed Metal Raccord Block (`Bloc porte-raccords fixe côté portique arrière`)
  // Mounted strictly proud of Rear Portal Pillar front face (world z = 0.80 -> block spans z = 0.802..0.938, ZERO clipping!)
  const fixedMotorBracket = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.018)),
    bracketMat,
    false,
  );
  fixedMotorBracket.position.set(0.82, 0.86, -0.03);

  const fixedMotorRaccordBlock = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.22, 0.15, 0.125)),
    manifoldSteelMat,
    true,
  );
  fixedMotorRaccordBlock.position.set(0.82, 0.86, 0.042);

  // Rigid 90° Line A (P): Valve Block right upper port (0.57, 0.05, -0.03) -> Fixed Portal Raccord Block (0.78, 0.86, -0.03)
  addStrict90ValvePipe(
    [
      { x: 0.57, y: 0.05, z: -0.03 },
      { x: 0.72, y: 0.05, z: -0.03 },
      { x: 0.72, y: 0.72, z: -0.03 },
      { x: 0.78, y: 0.72, z: -0.03 },
      { x: 0.78, y: 0.8, z: -0.03 },
    ],
    0.021,
    pipeSteelMat,
  );

  // Rigid 90° Line B (T): Valve Block right lower port (0.57, -0.07, -0.03) -> Fixed Portal Raccord Block (0.86, 0.86, +0.04)
  addStrict90ValvePipe(
    [
      { x: 0.57, y: -0.07, z: -0.03 },
      { x: 0.86, y: -0.07, z: -0.03 },
      { x: 0.86, y: 0.72, z: -0.03 },
      { x: 0.86, y: 0.72, z: 0.04 },
      { x: 0.86, y: 0.8, z: 0.04 },
    ],
    0.021,
    pipeSteelMat,
  );

  // Twin-pipe green Stauff clamp anchoring the 2 vertical rigid steel risers cleanly to the Rear Portal Pillar flank
  const riserStauffClamp = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.22, 0.07, 0.09)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.56, metalness: 0.08 })),
    false,
  );
  riserStauffClamp.position.set(0.79, 0.42, -0.03);

  // Parallel downward-facing (-Y) brass hex output raccords on bottom face of Fixed Portal Raccord Block:
  //   * Port A: local (0.78, 0.74, -0.03) -> world (5.40 + carriageShiftX, 2.94, 0.81)
  //   * Port B: local (0.86, 0.74, +0.04) -> world (5.48 + carriageShiftX, 2.94, 0.88)
  placeRaccordAlong({ x: 0.78, y: 0.74, z: -0.03 }, { x: 0, y: -1, z: 0 });
  placeRaccordAlong({ x: 0.86, y: 0.74, z: 0.04 }, { x: 0, y: -1, z: 0 });

  // 4 stainless corner socket-head bolts
  const boltGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 8));
  boltGeo.rotateX(Math.PI / 2);
  for (const bx of [-0.52, 0.52]) {
    for (const by of [-0.13, 0.13]) {
      const bolt = addMesh(rootGroup, partId, boltGeo, chromeMat, false);
      bolt.position.set(bx, by, 0.115);
    }
  }

  const stationBodyGeo = trackGeo(new THREE.BoxGeometry(0.31, 0.28, 0.062));
  const plaqueGeo = trackGeo(new THREE.PlaneGeometry(0.28, 0.095));

  const addStationFace = (
    sx: number,
    title: string,
    subtitle: string,
    accentHex: string,
  ) => {
    const body = addMesh(rootGroup, partId, stationBodyGeo, darkValveBodyMat, false);
    body.position.set(sx, 0, 0.143);

    const tex = trackTex(
      createValvePlaqueTexture(maxAnisotropy, title, subtitle, accentHex),
    );
    const pMat = trackMat(new THREE.MeshBasicMaterial({ map: tex }));
    const plaque = addMesh(rootGroup, partId, plaqueGeo, pMat, false);
    plaque.position.set(sx, -0.09, 0.179);
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // STATION 1 (Left, x = -0.36): Soupape de Contre-Pression (Back Pressure 0–35 Bar)
  // ═══════════════════════════════════════════════════════════════════════════
  const bpX = -0.36;
  addStationFace(bpX, 'CONTRE-PRESS.', '0–35 BAR', '#f59e0b');

  const bpCollar = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.052, 0.058, 0.06, 16)),
    brassMat,
    false,
  );
  bpCollar.rotation.x = Math.PI / 2;
  bpCollar.position.set(bpX, 0.045, 0.18);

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

  // Live 0–40 Bar Circular Analog Back-Pressure Manometer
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

  // Machined port bosses on BOTH Front (z=+0.66 -> local -0.18) & Rear (z=-0.66 -> local -1.50) Injection Cylinders front barrels
  const cylBossBp = addMesh(rootGroup, partId, portBossGeo, manifoldSteelMat, false);
  cylBossBp.position.set(1.2, 0.44, -0.18);
  const cylBossBpRear = addMesh(rootGroup, partId, portBossGeo, manifoldSteelMat, false);
  cylBossBpRear.position.set(1.2, 0.44, -1.5);
  addStrict90ValvePipe(
    [
      { x: bpX, y: 0.17, z: -0.05 },
      { x: bpX, y: 0.36, z: -0.05 },
      { x: 1.2, y: 0.36, z: -0.05 },
      { x: 1.2, y: 0.36, z: -0.18 },
      { x: 1.2, y: 0.42, z: -0.18 },
    ],
    0.02,
    copperPipeMat,
  );
  // Symmetrical 90° cross-over pipe feeding the Rear Injection Cylinder front port (z = -0.66)
  addStrict90ValvePipe(
    [
      { x: 1.2, y: 0.36, z: -0.18 },
      { x: 1.2, y: -0.26, z: -0.18 },
      { x: 1.2, y: -0.26, z: -1.5 },
      { x: 1.2, y: 0.42, z: -1.5 },
    ],
    0.019,
    copperPipeMat,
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

  const flowKnobGroup = new THREE.Group();
  flowKnobGroup.name = 'InjectionFlowHandwheel';
  flowKnobGroup.position.set(flowX, 0.045, 0.24);
  rootGroup.add(flowKnobGroup);

  addMesh(
    flowKnobGroup,
    partId,
    trackGeo(new THREE.TorusGeometry(0.072, 0.016, 10, 20)),
    flowBlueMat,
    false,
  );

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

  // Machined port bosses on BOTH Front (z=+0.66 -> local -0.18) & Rear (z=-0.66 -> local -1.50) Injection Cylinders rear caps
  const cylBossFlow = addMesh(rootGroup, partId, portBossGeo, manifoldSteelMat, false);
  cylBossFlow.position.set(1.94, 0.46, -0.18);
  const cylBossFlowRear = addMesh(rootGroup, partId, portBossGeo, manifoldSteelMat, false);
  cylBossFlowRear.position.set(1.94, 0.46, -1.5);
  addStrict90ValvePipe(
    [
      { x: flowX, y: 0.17, z: -0.05 },
      { x: flowX, y: 0.28, z: -0.05 },
      { x: 1.94, y: 0.28, z: -0.05 },
      { x: 1.94, y: 0.28, z: -0.18 },
      { x: 1.94, y: 0.44, z: -0.18 },
    ],
    0.022,
    pipeSteelMat,
  );
  // Symmetrical 90° cross-over pipe across rear tie yoke feeding Rear Injection Cylinder rear cap (z = -0.66)
  addStrict90ValvePipe(
    [
      { x: 1.94, y: 0.28, z: -0.18 },
      { x: 1.94, y: -0.32, z: -0.18 },
      { x: 1.94, y: -0.32, z: -1.5 },
      { x: 1.94, y: 0.44, z: -1.5 },
    ],
    0.021,
    pipeSteelMat,
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // STATION 3 (Right, x = +0.36): Régulateur Vitesse Vis (0–10) + YV11 (1 Bobine) + Clapet roue libre
  // ═══════════════════════════════════════════════════════════════════════════
  const rpmX = 0.36;
  addStationFace(rpmX, 'VITESSE VIS 0–10', 'YV11 · ROUE LIBRE', '#10b981');

  // Graduated 0–10 Dial Plate cleanly proud of stationBody front face (zMax = 0.174)
  const dialRing = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.014, 20)),
    chromeMat,
    false,
  );
  dialRing.rotation.x = Math.PI / 2;
  dialRing.position.set(rpmX, 0.045, 0.183);

  const tickGeo = trackGeo(new THREE.BoxGeometry(0.008, 0.018, 0.008));
  for (let t = 0; t <= 10; t++) {
    const a = Math.PI * 0.75 - (t / 10) * Math.PI * 1.5;
    const tk = addMesh(rootGroup, partId, tickGeo, darkValveBodyMat, false);
    tk.position.set(
      rpmX + Math.sin(-a) * 0.072,
      0.045 + Math.cos(a) * 0.072,
      0.193,
    );
    tk.rotation.z = a;
  }

  const rpmCollar = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 0.06, 16)),
    chromeMat,
    false,
  );
  rpmCollar.rotation.x = Math.PI / 2;
  rpmCollar.position.set(rpmX, 0.045, 0.2);

  const screwRpmKnobGroup = new THREE.Group();
  screwRpmKnobGroup.name = 'ScrewRpmValveKnob';
  screwRpmKnobGroup.position.set(rpmX, 0.045, 0.25);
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

  // Single-Solenoid YV11 4/2 Directional Cartridge (`1 Bobine 24V` + Return Spring Cap — single-direction Bakelite Dosage!)
  const yv11SubBody = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.14, 0.11, 0.1)),
    darkValveBodyMat,
    false,
  );
  yv11SubBody.position.set(0.47, 0.21, 0.02);

  const yv11Coil = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.095, 16)).rotateZ(Math.PI / 2),
    flowBlueMat,
    false,
  );
  yv11Coil.position.set(0.57, 0.21, 0.02);

  const yv11DinPlug = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.048, 0.048, 0.052)),
    darkValveBodyMat,
    false,
  );
  yv11DinPlug.position.set(0.57, 0.27, 0.02);

  // Anti-Reverse Freewheel Check Valve (`Clapet de roue libre`) protecting screw motor during Injection!
  const freewheelCheckBlock = addMesh(
    rootGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.095, 6)).rotateX(Math.PI / 2),
    brassMat,
    false,
  );
  freewheelCheckBlock.position.set(0.58, 0.08, -0.05);

  // Machined port boss feeding the moving 5-Star Radial Piston Motor flexible bulkhead
  const yokePortBoss = addMesh(rootGroup, partId, portBossGeo, manifoldSteelMat, false);
  yokePortBoss.position.set(0.58, 0.0, -0.05);

  // Strictly 90° steel jumper from Station 3 -> YV11 -> Clapet de roue libre -> motor hose bulkhead
  addStrict90ValvePipe(
    [
      { x: rpmX, y: 0.17, z: -0.05 },
      { x: rpmX, y: 0.21, z: -0.05 },
      { x: 0.58, y: 0.21, z: -0.05 },
      { x: 0.58, y: 0.08, z: -0.05 },
    ],
    0.02,
    pipeSteelMat,
  );

  // Live update: rotate valve knobs and drive the 0–40 Bar Back-Pressure manometer needle
  const update = (
    solution: InjectionUnitKinematicsSolution,
    snapshot: MachineKinematicSnapshot,
  ) => {
    backPressureKnobGroup.rotation.z = -solution.backPressureKnobRad;
    flowKnobGroup.rotation.z = -solution.injectionFlowKnobRad;
    screwRpmKnobGroup.rotation.z = -solution.screwRpmKnobRad;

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

