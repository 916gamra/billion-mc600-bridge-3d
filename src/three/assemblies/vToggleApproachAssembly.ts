import * as THREE from 'three';
import {
  MACHINE_DIMENSIONS as D,
  MachinePartId,
} from '../../data/machineSchema';
import {
  HYDRO_CLAMP_CONSTANTS as C,
  HydroMechanicalClampSolution,
} from './hydroMechanicalKinematics';
import { MachineKinematicSnapshot } from '../machineKinematics';
import { buildPlungerRollerSwitch } from './limitSwitchBuilder';

export interface VToggleApproachHandle {
  rootGroup: THREE.Group;
  rearVLink: THREE.Group;
  frontVLink: THREE.Group;
  knucklePinGroup: THREE.Group;
  approachCylGroup: THREE.Group;
  approachRodGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partMaterials: Map<MachinePartId, THREE.MeshStandardMaterial[]>;
  update: (
    solution: HydroMechanicalClampSolution,
    snapshot: MachineKinematicSnapshot,
  ) => void;
  dispose: () => void;
}

interface ResourceBag {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
}

function trackGeo<T extends THREE.BufferGeometry>(bag: ResourceBag, g: T): T {
  bag.geometries.add(g);
  return g;
}

function trackMat<T extends THREE.Material>(bag: ResourceBag, m: T): T {
  bag.materials.add(m);
  return m;
}

function trackTex<T extends THREE.Texture>(bag: ResourceBag, t: T): T {
  bag.textures.add(t);
  return t;
}

function createExtrudedForgedArmGeometry(
  bag: ResourceBag,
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
    curveSegments: 14,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return trackGeo(bag, geo);
}

/**
 * Modular 3D Assembly: Single V-Toggle (Genouillère en V),
 * Small Toggle Approach Cylinder (Vérin d'approche / YV3-YV10),
 * and Toggle Straightness Limit Switch FC1 (Fin de course genouillère droite).
 *
 * Notice that rearLug, approachCylPivot, and FC1 all translate forward rigidly
 * by solution.plungerShiftX during Stage 2 Plunger Locking (140T) while the
 * V-Toggle acts as a rock-solid 180° steel mechanical block (Calage mécanique).
 */
export function buildVToggleApproachAssembly(
  initialSolution: HydroMechanicalClampSolution,
  movingPlatenGroup: THREE.Group,
  maxAnisotropy: number,
  enableShadows: boolean,
): VToggleApproachHandle {
  const bag: ResourceBag = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'SingleVToggleApproachAssembly';

  const interactables: THREE.Object3D[] = [];
  const partMaterials = new Map<MachinePartId, THREE.MeshStandardMaterial[]>();

  const registerMat = (
    partId: MachinePartId,
    params: THREE.MeshStandardMaterialParameters,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(bag, new THREE.MeshStandardMaterial(params));
    const list = partMaterials.get(partId) ?? [];
    list.push(mat);
    partMaterials.set(partId, list);
    return mat;
  };

  const makeMesh = (
    partId: MachinePartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = enableShadows,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = enableShadows;
    m.userData.machinePartId = partId;
    interactables.push(m);
    return m;
  };

  // Materials (clear visual distinction: heavy forged grey V-arms, bronze pins, crisp blue small approach cylinder)
  const forgedArmMat = registerMat('toggle_mechanism', {
    color: 0x56667a,
    roughness: 0.28,
    metalness: 0.84,
  });
  const castHubMat = registerMat('toggle_mechanism', {
    color: 0x384556,
    roughness: 0.36,
    metalness: 0.78,
  });
  const bronzePinMat = registerMat('toggle_mechanism', {
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.88,
  });
  const approachBlueMat = registerMat('toggle_mechanism', {
    color: 0x0284c7,
    roughness: 0.3,
    metalness: 0.58,
  });
  const chromeRodMat = registerMat('toggle_mechanism', {
    color: 0xeaf1f8,
    roughness: 0.12,
    metalness: 0.96,
  });
  const sensorBodyMat = registerMat('field_sensors', {
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.65,
  });

  // ─── 1. Single V-Toggle Forged Arms (RearVLink & FrontVLink) ───
  const armGeo = createExtrudedForgedArmGeometry(bag, C.armLength, 0.25, 0.13);

  const rearVLink = new THREE.Group();
  rearVLink.name = 'SingleV_RearArm';
  rearVLink.position.set(initialSolution.rearLug.x, initialSolution.rearLug.y, 0);
  rearVLink.rotation.z = initialSolution.rearLinkAngle;
  for (const zOff of [-0.38, 0.38]) {
    const arm = makeMesh('toggle_mechanism', armGeo, forgedArmMat);
    arm.position.z = zOff;
    rearVLink.add(arm);
  }
  rootGroup.add(rearVLink);

  const frontVLink = new THREE.Group();
  frontVLink.name = 'SingleV_FrontArm';
  frontVLink.position.set(initialSolution.knuckle.x, initialSolution.knuckle.y, 0);
  frontVLink.rotation.z = initialSolution.frontLinkAngle;
  for (const zOff of [-0.23, 0.23]) {
    const arm = makeMesh('toggle_mechanism', armGeo, forgedArmMat);
    arm.position.z = zOff;
    frontVLink.add(arm);
  }
  rootGroup.add(frontVLink);

  // ─── 2. Central V-Knuckle Hub, Turned Bronze Pin & Top FC1 Cam Striker ───
  const knucklePinGroup = new THREE.Group();
  knucklePinGroup.name = 'SingleV_KnucklePinHub';
  knucklePinGroup.position.set(
    initialSolution.knuckle.x,
    initialSolution.knuckle.y,
    0,
  );
  rootGroup.add(knucklePinGroup);

  const knPinGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.086, 0.086, 1.06, 22),
  );
  knPinGeo.rotateX(Math.PI / 2);
  knucklePinGroup.add(makeMesh('toggle_mechanism', knPinGeo, bronzePinMat));

  knucklePinGroup.add(
    makeMesh(
      'toggle_mechanism',
      trackGeo(bag, new THREE.BoxGeometry(0.26, 0.26, 0.34)),
      castHubMat,
    ),
  );

  // Top cam striker tab on front (+Z) of Knuckle Hub that physically hits FC1 when straight!
  const fc1CamTab = makeMesh(
    'toggle_mechanism',
    trackGeo(bag, new THREE.BoxGeometry(0.14, 0.09, 0.14)),
    bronzePinMat,
    false,
  );
  fc1CamTab.position.set(0, 0.14, 0.34);
  knucklePinGroup.add(fc1CamTab);

  // Moving Platen Rear Clevis Ears & Bronze Pin (parented directly to movingPlatenGroup!)
  const movEarGeo = trackGeo(bag, new THREE.BoxGeometry(0.3, 0.34, 0.13));
  for (const zOff of [-0.36, 0.36]) {
    const mEar = makeMesh('toggle_mechanism', movEarGeo, castHubMat);
    mEar.position.set(C.movLugOffset, 0, zOff);
    movingPlatenGroup.add(mEar);
  }
  const movPinGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.074, 0.074, 0.92, 20),
  );
  movPinGeo.rotateX(Math.PI / 2);
  const movPin = makeMesh('toggle_mechanism', movPinGeo, bronzePinMat);
  movPin.position.set(C.movLugOffset, 0, 0);
  movingPlatenGroup.add(movPin);

  // ─── 3. Small Blue Toggle Approach Cylinder (Vérin d'approche / Genouillère) ───
  // Pivots at solution.approachCylPivot (which rides rigidly with Plunger Carrier Bridge!)
  const approachCylGroup = new THREE.Group();
  approachCylGroup.name = 'SmallToggleApproachCylinderGroup';
  approachCylGroup.position.set(
    initialSolution.approachCylPivot.x,
    initialSolution.approachCylPivot.y,
    0,
  );
  approachCylGroup.rotation.z = initialSolution.approachCylAngle;
  rootGroup.add(approachCylGroup);

  const barrelGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.125, 0.125, C.approachBarrelLen, 22),
  );
  barrelGeo.rotateZ(Math.PI / 2);
  const barrelMesh = makeMesh('toggle_mechanism', barrelGeo, approachBlueMat);
  barrelMesh.position.set(C.approachBarrelLen * 0.5, 0, 0);
  approachCylGroup.add(barrelMesh);

  const capGeo = trackGeo(bag, new THREE.BoxGeometry(0.085, 0.31, 0.31));
  for (const cx of [0.04, C.approachBarrelLen]) {
    const cap = makeMesh('toggle_mechanism', capGeo, castHubMat);
    cap.position.set(cx, 0, 0);
    approachCylGroup.add(cap);
  }

  // Twin angled brass swivel port blocks (YV3 / YV10) on the front-top chamfer of the blue approach cylinder
  // (`local y = +0.135, z = +0.135`) so live flexibles sweep cleanly outside trunnion cheeks & V-toggle arms!
  const portBlockGeo = trackGeo(bag, new THREE.BoxGeometry(0.06, 0.055, 0.06));
  const portGeo = trackGeo(bag, new THREE.CylinderGeometry(0.026, 0.026, 0.075, 10));
  const portDir = new THREE.Vector3(0, 0.78, 0.62).normalize();
  const upVec = new THREE.Vector3(0, 1, 0);
  for (const px of [0.14, C.approachBarrelLen - 0.12]) {
    const block = makeMesh('toggle_mechanism', portBlockGeo, castHubMat, false);
    block.position.set(px, 0.095, 0.095);
    approachCylGroup.add(block);

    const port = makeMesh('toggle_mechanism', portGeo, bronzePinMat, false);
    port.position.set(px, 0.115, 0.115);
    port.quaternion.setFromUnitVectors(upVec, portDir);
    approachCylGroup.add(port);
  }

  // Chrome Piston Rod anchored cleanly at the V-Knuckle, sliding inside blue barrel
  const approachRodGroup = new THREE.Group();
  approachRodGroup.name = 'SmallToggleApproachRodGroup';
  approachRodGroup.position.set(initialSolution.approachCylLength, 0, 0);
  approachCylGroup.add(approachRodGroup);

  const rodGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.054, 0.054, C.approachRodLen, 16),
  );
  rodGeo.rotateZ(Math.PI / 2);
  const rodMesh = makeMesh('toggle_mechanism', rodGeo, chromeRodMat);
  rodMesh.position.set(-C.approachRodLen * 0.5, 0, 0);
  approachRodGroup.add(rodMesh);

  const rodEye = makeMesh(
    'toggle_mechanism',
    trackGeo(bag, new THREE.BoxGeometry(0.14, 0.16, 0.18)),
    castHubMat,
    false,
  );
  rodEye.position.set(-0.04, 0, 0);
  approachRodGroup.add(rodEye);

  // ─── 4. Toggle Straightness Limit Switch FC1 (Authentic Inverted Telemecanique ZCP21 Poussoir à roulette) ───
  // Knuckle center at 100% straight = y ≈ 2.6906; bronze striker cam top face = 2.6906 + 0.185 = 2.8756.
  // Mount inverted ZCP21 so its uncompressed plunger tip hangs at y = 2.828 -> when V-Toggle straightens,
  // the bronze cam PHYSICALLY pushes the silver roller plunger upward by 0.048 units (ZERO air gap!)
  // and ONLY THEN does FC1's green LED ignite!
  const fc1Switch = buildPlungerRollerSwitch({
    bag,
    partId: 'field_sensors',
    code: 'FC1',
    subLabel: 'ZCP21 180°',
    accentHex: '#22c55e',
    maxAniso: maxAnisotropy,
    enableShadows,
    interactables,
    registerMat,
  });
  // Invert ZCP21 so the axial roller plunger points straight DOWN toward the rising V-Knuckle cam
  fc1Switch.group.rotation.z = Math.PI;

  const fc1PlungerRestTipY = 2.828;
  const fc1MountCenterY = fc1PlungerRestTipY + fc1Switch.uncompressedTipY; // ~3.043

  const fc1Group = new THREE.Group();
  fc1Group.name = 'LimitSwitchFC1ToggleStraightGroup';
  fc1Group.position.set(initialSolution.fc1SwitchPos.x, fc1MountCenterY, 0.34);
  rootGroup.add(fc1Group);
  fc1Group.add(fc1Switch.group);

  // Support hanger connecting FC1 cleanly up to the overhead translating carrier rail (y = 3.62)
  const upperBridgeY = D.axisY + D.tieBarHalfY + 0.2;
  const hangerH = Math.max(0.18, upperBridgeY - fc1MountCenterY);
  const fc1Hanger = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.09, hangerH, 0.08)),
    sensorBodyMat,
    false,
  );
  fc1Hanger.position.set(0, hangerH * 0.5 + 0.07, -0.02);
  fc1Group.add(fc1Hanger);

  // Cross-tie back to rear overhead spine (z = -0.38)
  const fc1CrossTie = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.12, 0.09, 0.74)),
    sensorBodyMat,
    false,
  );
  fc1CrossTie.position.set(0, hangerH, -0.36);
  fc1Group.add(fc1CrossTie);

  const update = (
    solution: HydroMechanicalClampSolution,
    snapshot: MachineKinematicSnapshot,
  ) => {
    // Update rigid Single V-Toggle arms & central knuckle (includes Plunger translation!)
    rearVLink.position.set(solution.rearLug.x, solution.rearLug.y, 0);
    rearVLink.rotation.z = solution.rearLinkAngle;

    frontVLink.position.set(solution.knuckle.x, solution.knuckle.y, 0);
    frontVLink.rotation.z = solution.frontLinkAngle;

    knucklePinGroup.position.set(solution.knuckle.x, solution.knuckle.y, 0);

    // Update Small Blue Toggle Approach Cylinder (pivot translates with Plunger Carrier Bridge!)
    approachCylGroup.position.set(
      solution.approachCylPivot.x,
      solution.approachCylPivot.y,
      0,
    );
    approachCylGroup.rotation.z = solution.approachCylAngle;
    approachRodGroup.position.x = solution.approachCylLength;

    // Update FC1 ZCP21 position & exact physical plunger compression from rising knuckle cam top face!
    fc1Group.position.x = solution.fc1SwitchPos.x;
    const camTopY = solution.knuckle.y + 0.185;
    const physicalCompression = Math.max(
      0,
      Math.min(1, (camTopY - fc1PlungerRestTipY) / 0.048),
    );
    fc1Switch.setContact(
      snapshot.fc1ToggleStraight ? Math.max(0.85, physicalCompression) : physicalCompression,
      false,
    );
  };

  const dispose = () => {
    for (const g of bag.geometries) g.dispose();
    for (const m of bag.materials) m.dispose();
    for (const t of bag.textures) t.dispose();
    bag.geometries.clear();
    bag.materials.clear();
    bag.textures.clear();
  };

  return {
    rootGroup,
    rearVLink,
    frontVLink,
    knucklePinGroup,
    approachCylGroup,
    approachRodGroup,
    interactables,
    partMaterials,
    update,
    dispose,
  };
}
