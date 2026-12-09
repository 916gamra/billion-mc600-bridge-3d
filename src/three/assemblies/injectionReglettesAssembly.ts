import * as THREE from 'three';
import {
  MACHINE_DIMENSIONS as D,
  MachinePartId,
} from '../../data/machineSchema';
import { MachineKinematicSnapshot } from '../machineKinematics';
import { InjectionUnitKinematicsSolution } from './injectionUnitKinematics';
import {
  LimitSwitchResourceBag,
  buildAdjustableRollerLeverSwitch,
} from './limitSwitchBuilder';

export interface InjectionReglettesHandle {
  /** Mounted inside `injectionGroup` (travels with the carriage; tracks Screw linear stroke) */
  screwRegletteGroup: THREE.Group;
  /** Mounted STATIONARY inside `baseGroup` (tracks Injection Carriage / Nozzle advance & pullback) */
  carriageRegletteGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partMaterials: Map<MachinePartId, THREE.MeshStandardMaterial[]>;
  update: (
    solution: InjectionUnitKinematicsSolution,
    snapshot: MachineKinematicSnapshot,
  ) => void;
  dispose: () => void;
}

function createGraduatedScaleTexture(
  maxAniso: number,
  title: string,
  maxMm: number,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  // Brushed stainless steel scale face
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 96);

  // Dark upper header strip
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 34);
  ctx.fillStyle = accentHex;
  ctx.font = '800 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 17);

  // Fine millimeter graduation ticks along bottom edge
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const x = 22 + (i / steps) * 468;
    const isMajor = i % 4 === 0;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.lineTo(x, isMajor ? 58 : 74);
    ctx.stroke();

    if (isMajor) {
      const mmVal = Math.round((i / steps) * maxMm);
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 18px monospace';
      ctx.fillText(`${mmVal}`, x, 47);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Modular 3D Mechanical Graduated Rails (`Réglettes`) + Adjustable Cams (`Cales`)
 * + 4 Authentic Telemecanique ZCY45 Slotted Roller-Lever Limit Switches:
 *
 *  1. Upper Screw Stroke Réglette (`screwRegletteGroup`, child of `injectionGroup`):
 *     - Stationary `FC_INJ` (ZCY45) marking End-of-Injection (Screw full forward).
 *     - Sliding/Adjustable `FC_DOS` (ZCY45) on a brass-locked sliding saddle moving live
 *       with the operator's `Cale FC_DOS (35–100%)` setting to determine exact Bakelite shot volume!
 *     - Moving Screw Striker Cam (`Doigt de vis`) rigidly linked to the screw carrier so it
 *       physically touches & deflects `FC_INJ` and `FC_DOS` rubber roller wheels with ZERO air gap.
 *
 *  2. Lower Carriage / Nozzle Réglette (`carriageRegletteGroup`, child of `baseGroup`):
 *     - Stationary `FC_BUSE_AV (X06)` (ZCY45) confirming Nozzle seated on hot mold sprue.
 *     - Stationary `FC_BUSE_AR (X07)` (ZCY45) confirming Nozzle thermal pullback (Recul buse)
 *       away from the 175°C Bakelite mold to prevent curing in the nozzle tip.
 *     - Moving Carriage Striker Cam (`Doigt de ponton`) bolted to the front sled, physically
 *       contacting & deflecting `FC_BUSE_AV` and `FC_BUSE_AR` rubber rollers with ZERO air gap.
 */
export function buildInjectionReglettesAssembly(
  initialSolution: InjectionUnitKinematicsSolution,
  maxAnisotropy = 4,
  enableShadows = true,
): InjectionReglettesHandle {
  const bag: LimitSwitchResourceBag = {
    geometries: new Set<THREE.BufferGeometry>(),
    materials: new Set<THREE.Material>(),
    textures: new Set<THREE.Texture>(),
  };
  const interactables: THREE.Object3D[] = [];
  const partMaterials = new Map<MachinePartId, THREE.MeshStandardMaterial[]>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    bag.geometries.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    bag.materials.add(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    bag.textures.add(t);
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

  const partId: MachinePartId = 'injection_reglettes';

  const stainlessRailMat = registerMat(partId, {
    color: 0xdbe4ef,
    roughness: 0.22,
    metalness: 0.9,
  });
  const darkBracketMat = registerMat(partId, {
    color: 0x1e293b,
    roughness: 0.44,
    metalness: 0.68,
  });
  const brassClampMat = registerMat(partId, {
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.88,
  });
  const strikerRedMat = registerMat(partId, {
    color: 0xdc2626,
    roughness: 0.3,
    metalness: 0.42,
  });
  const strikerAmberMat = registerMat(partId, {
    color: 0xea580c,
    roughness: 0.3,
    metalness: 0.45,
  });
  const guideRodMat = registerMat(partId, {
    color: 0xe6edf5,
    roughness: 0.14,
    metalness: 0.95,
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. UPPER SCREW STROKE RÉGLETTE (child of injectionGroup)
  // ═══════════════════════════════════════════════════════════════════════════
  const screwRegletteGroup = new THREE.Group();
  screwRegletteGroup.name = 'ScrewStrokeRegletteGroup';

  const screwRailY = D.axisY + 0.48; // 3.22 — clearly above moving piston rod (2.74) & guide rods (3.12)
  const screwRailZ = 0.72;
  const screwRailCenterX = 4.62;
  const screwRailLen = 1.48; // spans 3.88..5.36 cleanly between Front Feed Housing & Rear Yoke

  // Main slotted stainless steel graduated Réglette beam (cleanly below ZCY45 body bottoms)
  const screwRailBar = addMesh(
    screwRegletteGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(screwRailLen, 0.11, 0.06)),
    stainlessRailMat,
  );
  screwRailBar.position.set(screwRailCenterX, screwRailY - 0.155, screwRailZ - 0.02);

  // Crisp millimeter scale strip proudly mounted 6 mm ahead of rail front face (zero Z-fighting)
  const screwScaleTex = trackTex(
    createGraduatedScaleTexture(
      maxAnisotropy,
      'RÉGLETTE VIS (FC_INJ ↔ FC_DOS)',
      180,
      '#38bdf8',
    ),
  );
  const screwScaleMat = trackMat(new THREE.MeshBasicMaterial({ map: screwScaleTex }));
  const screwScaleFace = addMesh(
    screwRegletteGroup,
    partId,
    trackGeo(new THREE.PlaneGeometry(screwRailLen - 0.06, 0.095)),
    screwScaleMat,
    false,
  );
  screwScaleFace.position.set(screwRailCenterX, screwRailY - 0.155, screwRailZ + 0.016);

  // Clean non-overlapping stepped standoff brackets anchoring the Screw Réglette:
  // - Left standoff bridges Front Guide Yoke front face (z = 0.63) to rail left end (x = 3.80..3.88, z = 0.63..0.73)
  const leftRegletteStand = addMesh(
    screwRegletteGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.08, 0.15, 0.1)),
    darkBracketMat,
  );
  leftRegletteStand.position.set(3.84, screwRailY - 0.155, 0.682);

  // - Right L-bracket bolts flush onto Rear Portal inner -X face (x = 5.38) from rail right end (x = 5.36)
  const rightRegletteStand = addMesh(
    screwRegletteGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.024, 0.15, 0.1)),
    darkBracketMat,
  );
  rightRegletteStand.position.set(5.368, screwRailY - 0.155, 0.7);

  // Stationary FC_INJ Telemecanique ZCY45 switch mounted on left end of Screw Réglette
  const fcInjSwitch = buildAdjustableRollerLeverSwitch({
    bag,
    partId,
    code: 'FC_INJ',
    subLabel: 'ZCY45 FIN',
    xvCode: 'XV-11',
    accentHex: '#22c55e',
    leverLength: 0.155,
    maxAniso: maxAnisotropy,
    enableShadows,
    interactables,
    registerMat,
  });
  fcInjSwitch.group.position.set(initialSolution.fcInjLocalX, screwRailY, screwRailZ);
  screwRegletteGroup.add(fcInjSwitch.group);

  // Adjustable Sliding Saddle (`Cale réglable`) carrying FC_DOS Telemecanique ZCY45!
  const fcDosSaddleGroup = new THREE.Group();
  fcDosSaddleGroup.name = 'AdjustableDosageCamSaddle';
  fcDosSaddleGroup.position.set(initialSolution.fcDosLocalX, screwRailY, screwRailZ);
  screwRegletteGroup.add(fcDosSaddleGroup);

  const saddleClamp = addMesh(
    fcDosSaddleGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.16, 0.13, 0.09)),
    brassClampMat,
    false,
  );
  saddleClamp.position.set(0, -0.155, -0.025);

  // Knurled brass thumb-lock screw on bottom of sliding saddle (shows operator can loosen & slide FC_DOS!)
  const thumbScrew = addMesh(
    fcDosSaddleGroup,
    partId,
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.048, 14)),
    brassClampMat,
    false,
  );
  thumbScrew.position.set(0, -0.235, -0.01);

  const fcDosSwitch = buildAdjustableRollerLeverSwitch({
    bag,
    partId,
    code: 'FC_DOS',
    subLabel: 'ZCY45 DOS',
    xvCode: 'XV-12',
    accentHex: '#f59e0b',
    leverLength: 0.155,
    maxAniso: maxAnisotropy,
    enableShadows,
    interactables,
    registerMat,
  });
  fcDosSaddleGroup.add(fcDosSwitch.group);

  // Exact height & Z of the ZCY45 black rubber roller wheel centers for ZERO-GAP physical contact
  const screwRollerWorldY = screwRailY + fcInjSwitch.rollerCenterY;
  const screwRollerWorldZ = screwRailZ + 0.066;

  // Overhead horizontal guide rail carrying the Moving Screw Striker Cam (`Doigt de vis`)
  const upperGuideRodGeo = trackGeo(
    new THREE.CylinderGeometry(0.018, 0.018, screwRailLen + 0.08, 12),
  );
  upperGuideRodGeo.rotateZ(Math.PI / 2);
  const upperGuideRod = addMesh(
    screwRegletteGroup,
    partId,
    upperGuideRodGeo,
    guideRodMat,
    false,
  );
  upperGuideRod.position.set(
    screwRailCenterX,
    screwRollerWorldY + 0.095,
    screwRollerWorldZ - 0.01,
  );

  // Twin upper vertical end pillars rising strictly ABOVE the Réglette rail (zero overlap with beige yokes or rail bar)
  const pillarBottomY = screwRailY - 0.095;
  const pillarTopY = screwRollerWorldY + 0.12;
  const pillarH = pillarTopY - pillarBottomY;
  const upperPillarGeo = trackGeo(new THREE.BoxGeometry(0.048, pillarH, 0.056));
  for (const px of [3.855, 5.34]) {
    const pillar = addMesh(
      screwRegletteGroup,
      partId,
      upperPillarGeo,
      darkBracketMat,
      false,
    );
    pillar.position.set(px, (pillarBottomY + pillarTopY) * 0.5, screwRollerWorldZ - 0.01);
  }

  // Moving Screw Striker Cam (`Doigt de vis`) translating 1:1 with screw stroke!
  const screwStrikerCamGroup = new THREE.Group();
  screwStrikerCamGroup.name = 'ScrewStrikerCam';
  screwStrikerCamGroup.position.set(
    initialSolution.screwCamLocalX,
    screwRollerWorldY,
    screwRollerWorldZ,
  );
  screwRegletteGroup.add(screwStrikerCamGroup);

  const screwCamSlider = addMesh(
    screwStrikerCamGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.11, 0.065, 0.065)),
    darkBracketMat,
    false,
  );
  screwCamSlider.position.set(0, 0.095, -0.01);

  // Red beveled cam shoe extending down to EXACT roller center height (ZERO gap when colliding with FC_INJ / FC_DOS!)
  const screwCamShoe = addMesh(
    screwStrikerCamGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.064, 0.095, 0.044)),
    strikerRedMat,
    false,
  );
  screwCamShoe.position.set(0, 0.025, 0);

  // Horizontal & vertical steel tie-arm visually locking striker cam to Moving Crosshead top lug
  const screwCamLink = addMesh(
    screwStrikerCamGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.04, 0.04, 0.26)),
    guideRodMat,
    false,
  );
  screwCamLink.position.set(0, 0.095, -0.15);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. LOWER CARRIAGE / NOZZLE RÉGLETTE (STATIONARY child of baseGroup)
  // ═══════════════════════════════════════════════════════════════════════════
  const carriageRegletteGroup = new THREE.Group();
  carriageRegletteGroup.name = 'CarriageNozzleRegletteGroup';

  const carrRailY = D.baseTopY + 0.12; // 1.68 — bolted directly onto machine topDeck (1.56)
  const carrRailZ = 0.96; // clear in front of carriage sled (0.78) and left of AD2 track (x >= 4.25)
  const carrRailCenterX = 3.58;
  const carrRailLen = 0.96; // spans 3.10..4.06 cleanly around FC_BUSE_AV (3.40) & FC_BUSE_AR (3.76)

  // Solid base mounting plinth anchored flush on machine deck (y = 1.56)
  const carrPlinth = addMesh(
    carriageRegletteGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(carrRailLen + 0.06, 0.12, 0.16)),
    darkBracketMat,
  );
  carrPlinth.position.set(carrRailCenterX, D.baseTopY + 0.06, carrRailZ - 0.02);

  // Slotted stainless rail bar
  const carrRailBar = addMesh(
    carriageRegletteGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(carrRailLen, 0.1, 0.06)),
    stainlessRailMat,
  );
  carrRailBar.position.set(carrRailCenterX, carrRailY, carrRailZ);

  const carrScaleTex = trackTex(
    createGraduatedScaleTexture(
      maxAnisotropy,
      'RÉGLETTE BUSE (X06 AV ↔ X07 AR)',
      160,
      '#f97316',
    ),
  );
  const carrScaleMat = trackMat(new THREE.MeshBasicMaterial({ map: carrScaleTex }));
  const carrScaleFace = addMesh(
    carriageRegletteGroup,
    partId,
    trackGeo(new THREE.PlaneGeometry(carrRailLen - 0.06, 0.088)),
    carrScaleMat,
    false,
  );
  carrScaleFace.position.set(carrRailCenterX, carrRailY, carrRailZ + 0.036);

  // Stationary FC_BUSE_AV (X06) & FC_BUSE_AR (X07) Telemecanique ZCY45 switches (cleanly above rail scale)
  const carrSwitchY = carrRailY + 0.16; // 1.84 -> body bottom = 1.745, cleanly above rail top (1.73)
  const fcBuseAvSwitch = buildAdjustableRollerLeverSwitch({
    bag,
    partId,
    code: 'X06',
    subLabel: 'BUSE AV',
    xvCode: 'XV-13',
    accentHex: '#38bdf8',
    leverLength: 0.145,
    maxAniso: maxAnisotropy,
    enableShadows,
    interactables,
    registerMat,
  });
  fcBuseAvSwitch.group.position.set(
    initialSolution.fcBuseAvWorldX,
    carrSwitchY,
    carrRailZ,
  );
  carriageRegletteGroup.add(fcBuseAvSwitch.group);

  const fcBuseArSwitch = buildAdjustableRollerLeverSwitch({
    bag,
    partId,
    code: 'X07',
    subLabel: 'BUSE AR',
    xvCode: 'XV-14',
    accentHex: '#22c55e',
    leverLength: 0.145,
    maxAniso: maxAnisotropy,
    enableShadows,
    interactables,
    registerMat,
  });
  fcBuseArSwitch.group.position.set(
    initialSolution.fcBuseArWorldX,
    carrSwitchY,
    carrRailZ,
  );
  carriageRegletteGroup.add(fcBuseArSwitch.group);

  // Moving Carriage Striker Cam (`Doigt de ponton`) aligned with EXACT rubber roller height & Z!
  const carrRollerWorldY = carrSwitchY + fcBuseAvSwitch.rollerCenterY;
  const carrRollerWorldZ = carrRailZ + 0.066;

  const carriageStrikerCamGroup = new THREE.Group();
  carriageStrikerCamGroup.name = 'CarriageStrikerCam';
  carriageStrikerCamGroup.position.set(
    initialSolution.carriageCamWorldX,
    carrRollerWorldY,
    carrRollerWorldZ,
  );
  carriageRegletteGroup.add(carriageStrikerCamGroup);

  // Bright amber-orange beveled striker cam shoe physically hitting X06 / X07 rubber rollers
  const carrCamShoe = addMesh(
    carriageStrikerCamGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.066, 0.085, 0.044)),
    strikerAmberMat,
    false,
  );
  carrCamShoe.position.set(0, 0.015, 0);

  // Horizontal steel mounting arm tying Carriage Striker Cam strictly to front face of frontSled (world z = 0.78 -> 1.02)
  const carrCamArm = addMesh(
    carriageStrikerCamGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.055, 0.052, 0.2)),
    darkBracketMat,
    false,
  );
  carrCamArm.position.set(0, 0.045, -0.115);

  // Vertical steel drop leg bolted cleanly flush against frontSled (+Z = 0.78 -> world z = 0.785..0.841, ZERO penetration!)
  const carrDropLeg = addMesh(
    carriageStrikerCamGroup,
    partId,
    trackGeo(new THREE.BoxGeometry(0.058, 0.22, 0.054)),
    darkBracketMat,
    false,
  );
  carrDropLeg.position.set(0, -0.09, -0.214);

  // Live kinematic sync: slide FC_DOS saddle, translate both striker cams, and drive real physical contact deflections!
  const update = (
    solution: InjectionUnitKinematicsSolution,
    _snapshot: MachineKinematicSnapshot,
  ) => {
    fcDosSaddleGroup.position.x = solution.fcDosLocalX;
    screwStrikerCamGroup.position.x = solution.screwCamLocalX;
    carriageStrikerCamGroup.position.x = solution.carriageCamWorldX;

    // LEDs ignite ONLY when the moving metal cam physically collides with & deflects the rubber roller!
    fcInjSwitch.setDeflection(solution.fcInjDeflectionRad, solution.fcInjContact, false);
    fcDosSwitch.setDeflection(solution.fcDosDeflectionRad, solution.fcDosContact, false);
    fcBuseAvSwitch.setDeflection(
      solution.fcBuseAvDeflectionRad,
      solution.fcBuseAvContact,
      false,
    );
    fcBuseArSwitch.setDeflection(
      solution.fcBuseArDeflectionRad,
      solution.fcBuseArContact,
      false,
    );
  };

  update(initialSolution, {} as MachineKinematicSnapshot);

  const dispose = () => {
    for (const g of bag.geometries) g.dispose();
    for (const m of bag.materials) m.dispose();
    for (const t of bag.textures) t.dispose();
    bag.geometries.clear();
    bag.materials.clear();
    bag.textures.clear();
  };

  return {
    screwRegletteGroup,
    carriageRegletteGroup,
    interactables,
    partMaterials,
    update,
    dispose,
  };
}
