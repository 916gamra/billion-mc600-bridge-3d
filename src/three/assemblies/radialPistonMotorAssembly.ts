import * as THREE from 'three';
import {
  MACHINE_DIMENSIONS as D,
  MachinePartId,
} from '../../data/machineSchema';
import {
  RADIAL_MOTOR_CONSTANTS,
  solveRadialPistonMotor,
} from './radialPistonMotorKinematics';
import { RadialMotorPartId } from './radialMotorState';
import { buildFilleted90PipePolyline, PipePoint3 } from './pipeRoutingMath';

export interface RadialPistonMotorHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partMaterials: Map<MachinePartId, THREE.MeshStandardMaterial[]>;
  /** Exposed live LED material for B5 (X05) Inductive Screw RPM Sensor */
  b5LedMat: THREE.MeshStandardMaterial;
  /**
   * Highlights a fine-grained sub-part inside the standalone 3D Motor Studio
   * while preserving vivid RED/BLUE/YELLOW hydraulic fluid coloring.
   */
  setSubPartHighlight: (
    selected: RadialMotorPartId | null,
    hovered: RadialMotorPartId | null,
  ) => void;
  /**
   * Synchronizes rotating eccentric cam, 5 reciprocating pistons + connecting rods,
   * live RED/BLUE hydraulic pressure chambers, crankcase drain fault warning,
   * and interactive Cutaway housing visibility.
   */
  update: (
    shaftAngleRad: number,
    isDriving: boolean,
    cutawayOpen: boolean,
    isReverseDirection?: boolean,
    drainFaultActive?: boolean,
    b5PulseOn?: boolean,
    flowValvePct?: number,
  ) => void;
  dispose: () => void;
}

export interface BuildRadialMotorOptions {
  maxAnisotropy?: number;
  enableShadows?: boolean;
  /** When true, centers motor at (0, 0.56, 0) with exposed front splined drive shaft for the standalone 3D studio */
  standaloneMode?: boolean;
}

/**
 * Modular 3D Assembly of the Authentic 5-Cylinder Star Radial-Piston Hydraulic Screw Motor
 * (`Moteur hydraulique à pistons radiaux en étoile — 5 cylindres`, INTERMOT / Staffa style).
 *
 * Shared cleanly between:
 *  1. The full BILLION H 485/140 Injection Press (`MachineView`) — mounted coaxially on the rear yoke.
 *  2. The dedicated standalone Radial Piston Motor 3D Studio (`RadialMotorView`) — full 8-part picking,
 *     exposed front splined drive shaft, reverse/forward switching, slow-motion cutaway & Drain fault!
 */
export function buildRadialPistonMotorAssembly(
  maxAnisotropyOrOptions: number | BuildRadialMotorOptions = 4,
  enableShadowsArg = true,
): RadialPistonMotorHandle {
  const opts: BuildRadialMotorOptions =
    typeof maxAnisotropyOrOptions === 'object'
      ? maxAnisotropyOrOptions
      : {
          maxAnisotropy: maxAnisotropyOrOptions,
          enableShadows: enableShadowsArg,
          standaloneMode: false,
        };
  const maxAnisotropy = opts.maxAnisotropy ?? 4;
  const enableShadows = opts.enableShadows ?? true;
  const standaloneMode = opts.standaloneMode ?? false;

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const interactables: THREE.Object3D[] = [];
  const partMaterials = new Map<MachinePartId, THREE.MeshStandardMaterial[]>();

  // Per-sub-part material registry for crisp 8-part highlighting in standalone studio
  const subPartMaterials = new Map<RadialMotorPartId, THREE.MeshStandardMaterial[]>();
  const baseEmissive = new Map<
    THREE.MeshStandardMaterial,
    { hex: number; intensity: number }
  >();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.add(m);
    return m;
  };

  const makeMat = (
    subPartId: RadialMotorPartId,
    machinePartId: MachinePartId | null,
    params: THREE.MeshStandardMaterialParameters,
    allowSubHighlight = true,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(new THREE.MeshStandardMaterial(params));
    if (machinePartId) {
      const mList = partMaterials.get(machinePartId) ?? [];
      mList.push(mat);
      partMaterials.set(machinePartId, mList);
    }
    if (allowSubHighlight) {
      const sList = subPartMaterials.get(subPartId) ?? [];
      sList.push(mat);
      subPartMaterials.set(subPartId, sList);
      baseEmissive.set(mat, {
        hex: mat.emissive.getHex(),
        intensity: mat.emissiveIntensity,
      });
    }
    return mat;
  };

  const addMesh = (
    parent: THREE.Object3D,
    partId: MachinePartId,
    subPartId: RadialMotorPartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast = enableShadows,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = enableShadows;
    m.userData.machinePartId = partId;
    m.userData.radialMotorPartId = subPartId;
    interactables.push(m);
    parent.add(m);
    return m;
  };

  const motorPart: MachinePartId = 'screw_hyd_motor';
  const sensorPart: MachinePartId = 'field_sensors';

  const rootGroup = new THREE.Group();
  rootGroup.name = 'RadialPiston5StarMotorGroup';
  if (standaloneMode) {
    // Centered cleanly on the studio inspection bench so starCenterX sits right at X = 0
    rootGroup.position.set(-0.36, 0.56, 0);
  } else {
    // Mounted flush onto the Moving Injection Thrust Crosshead (`injectionMotorSledGroup`)
    rootGroup.position.set(5.2, D.axisY, 0);
  }

  // Distinct per-sub-part materials so standalone clicking highlights ONLY the selected sub-assembly
  const crankcaseCastMat = makeMat('star_crankcase', motorPart, {
    color: 0x4b5563,
    roughness: 0.44,
    metalness: 0.68,
  });
  const crankcaseDarkMat = makeMat('star_crankcase', motorPart, {
    color: 0x334155,
    roughness: 0.48,
    metalness: 0.64,
  });
  const cylinderCastMat = makeMat('radial_cylinders', motorPart, {
    color: 0x4f5a69,
    roughness: 0.42,
    metalness: 0.68,
  });
  const cylinderHeadMat = makeMat('radial_cylinders', motorPart, {
    color: 0x364152,
    roughness: 0.46,
    metalness: 0.65,
  });
  const distributorCastMat = makeMat('rotary_distributor', motorPart, {
    color: 0x3b4758,
    roughness: 0.45,
    metalness: 0.66,
  });
  const distributorBlockMat = makeMat('rotary_distributor', motorPart, {
    color: 0x4b5563,
    roughness: 0.42,
    metalness: 0.7,
  });
  const brassPortMat = makeMat('rotary_distributor', null, {
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.88,
  });
  const camSteelMat = makeMat('eccentric_cam', null, {
    color: 0xdbe4ef,
    roughness: 0.18,
    metalness: 0.92,
  });
  const camIndexRedMat = makeMat('eccentric_cam', null, {
    color: 0xdc2626,
    roughness: 0.34,
    metalness: 0.25,
  });
  const pistonSteelMat = makeMat('pistons_conrods', null, {
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const pistonRingMat = makeMat('pistons_conrods', null, {
    color: 0x111827,
    roughness: 0.42,
    metalness: 0.55,
  });
  const bronzeShoeMat = makeMat('pistons_conrods', null, {
    color: 0xc2812a,
    roughness: 0.26,
    metalness: 0.86,
  });
  const allenBoltMat = makeMat('radial_cylinders', null, {
    color: 0x111827,
    roughness: 0.42,
    metalness: 0.55,
  });
  const redPlugMat = makeMat('drain_plugs', null, {
    color: 0xb91c1c,
    roughness: 0.36,
    metalness: 0.25,
  });
  const yellowCarterOilMat = makeMat(
    'oil_chambers',
    null,
    {
      color: 0xfacc15,
      emissive: 0xa16207,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.12,
    },
    false,
  );
  const sensorMetalMat = makeMat('b5_rpm_sensor', sensorPart, {
    color: 0xd1d5db,
    roughness: 0.22,
    metalness: 0.9,
  });
  const sensorDarkMat = makeMat('b5_rpm_sensor', sensorPart, {
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.5,
  });

  // Cutaway exterior shell group (hidden cleanly when cutawayOpen === true to reveal live pistons!)
  const cutawayShellGroup = new THREE.Group();
  cutawayShellGroup.name = 'RadialMotorCutawayShell';
  rootGroup.add(cutawayShellGroup);

  // Internal animated mechanism group (always built; clearly showcased when Cutaway is ON!)
  const internalGroup = new THREE.Group();
  internalGroup.name = 'RadialMotorInternalMechanism';
  rootGroup.add(internalGroup);

  const starCenterX = 0.36;

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. FRONT BOLTED MOUNTING FLANGE & HEAVY CAST-IRON PENTAGONAL CRANKCASE
  // ═══════════════════════════════════════════════════════════════════════════
  const frontCollarGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.31, 0.16, 20));
  frontCollarGeo.rotateZ(Math.PI / 2);
  const frontCollar = addMesh(
    rootGroup,
    motorPart,
    'star_crankcase',
    frontCollarGeo,
    crankcaseDarkMat,
  );
  frontCollar.position.set(0.06, 0, 0);

  const flangeRingGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.07, 10));
  flangeRingGeo.rotateZ(Math.PI / 2);
  const flangeRing = addMesh(
    rootGroup,
    motorPart,
    'star_crankcase',
    flangeRingGeo,
    crankcaseCastMat,
  );
  flangeRing.position.set(0.14, 0, 0);

  if (!standaloneMode) {
    // Upper-Front Moving Sled Metal Raccord Block (`Bloc porte-raccords mobile supérieur sur chariot moteur`)
    // Bolted solidly to the top-front outer edge of crossheadPlate (local x=-0.06, y=+0.44, z=+0.84 -> world 5.14 + shift, 3.18, 0.84)
    // Completely clear of Valve Block (y<=2.37), Injection Cylinders (z=0.66, y=2.74), and Rear Portal (x>=5.38)!
    const sledRaccordBracket = addMesh(
      rootGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.BoxGeometry(0.18, 0.13, 0.16)),
      crankcaseCastMat,
      false,
    );
    sledRaccordBracket.position.set(-0.06, 0.44, 0.72);

    const movingSledRaccordBlock = addMesh(
      rootGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.BoxGeometry(0.22, 0.14, 0.18)),
      distributorBlockMat,
      true,
    );
    movingSledRaccordBlock.position.set(-0.06, 0.44, 0.84);

    // Parallel downward-facing (-Y) brass hex raccords on bottom face of Moving Sled Raccord Block:
    //   * Port P: local (-0.10, 0.32, 0.81) -> world (5.10 + carriageShiftX + screwShiftX, 3.06, 0.81)
    //   * Port T: local (-0.02, 0.32, 0.88) -> world (5.18 + carriageShiftX + screwShiftX, 3.06, 0.88)
    const verticalBrassFitGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.034, 0.068, 6));
    const sideFittingGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.034, 0.06, 6));
    sideFittingGeo.rotateX(Math.PI / 2);

    for (const [fx, fz] of [
      [-0.1, 0.81],
      [-0.02, 0.88],
    ] as const) {
      const botFit = addMesh(
        rootGroup,
        motorPart,
        'rotary_distributor',
        verticalBrassFitGeo,
        brassPortMat,
        false,
      );
      botFit.position.set(fx, 0.34, fz);

      const inFit = addMesh(
        rootGroup,
        motorPart,
        'rotary_distributor',
        sideFittingGeo,
        brassPortMat,
        false,
      );
      inFit.position.set(fx, 0.44, 0.74);
    }

    // Compact Lower Moving Sled Drain Raccord Block (`Bloc porte-raccords drain mobile`)
    // Bolted on lower-front crosshead edge (local -0.10, -0.42, 0.60 -> world 5.10 + shift, 2.32, 0.60, clear of valve block z>=0.73!)
    const sledDrainBlock = addMesh(
      rootGroup,
      motorPart,
      'drain_plugs',
      trackGeo(new THREE.BoxGeometry(0.11, 0.1, 0.11)),
      distributorBlockMat,
      true,
    );
    sledDrainBlock.position.set(-0.1, -0.42, 0.6);

    const machDrainFitGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.06, 6));
    const sledDrainBotFit = addMesh(
      rootGroup,
      motorPart,
      'drain_plugs',
      machDrainFitGeo,
      brassPortMat,
      false,
    );
    sledDrainBotFit.position.set(-0.1, -0.49, 0.6);

    const sledDrainInnerFit = addMesh(
      rootGroup,
      motorPart,
      'drain_plugs',
      trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.055, 6)).rotateZ(Math.PI / 2),
      brassPortMat,
      false,
    );
    sledDrainInnerFit.position.set(-0.04, -0.42, 0.6);

    // Permanent Brass Port Unions right at the Rear Rotary Distributor top P/T & bottom Drain interfaces
    // so rigid motor pipes stay visually grounded even when Cutaway mode opens the rear cover!
    for (const [ux, uy, uz] of [
      [0.63, 0.25, 0.09],
      [0.73, 0.25, 0.09],
    ] as const) {
      const distUnion = addMesh(
        rootGroup,
        motorPart,
        'rotary_distributor',
        verticalBrassFitGeo,
        brassPortMat,
        false,
      );
      distUnion.position.set(ux, uy, uz);
    }
    const distDrainUnion = addMesh(
      rootGroup,
      motorPart,
      'drain_plugs',
      machDrainFitGeo,
      brassPortMat,
      false,
    );
    distDrainUnion.position.set(0.67, -0.22, 0);

    const addSledRigid90Pipe = (
      waypoints: readonly PipePoint3[],
      radius: number,
      subPart: RadialMotorPartId,
      pipeMat: THREE.Material,
    ) => {
      const poly = buildFilleted90PipePolyline(waypoints, 0.04, 5);
      const vecs = poly.map((p) => new THREE.Vector3(p.x, p.y, p.z));
      const curvePath = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 0; i < vecs.length - 1; i++) {
        if (vecs[i].distanceTo(vecs[i + 1]) > 1e-4) {
          curvePath.add(new THREE.LineCurve3(vecs[i], vecs[i + 1]));
        }
      }
      addMesh(
        rootGroup,
        motorPart,
        subPart,
        trackGeo(
          new THREE.TubeGeometry(curvePath, Math.max(22, vecs.length * 4), radius, 10, false),
        ),
        pipeMat,
        true,
      );
    };

    // High-visibility Rigid 90° Steel Pipe 1 (P — Admission):
    // Runs cleanly through the open Rear Portal window (y=+0.44, z=+0.24) beside Cylinder #0 directly into Rear Rotary Distributor Port P!
    addSledRigid90Pipe(
      [
        { x: -0.1, y: 0.44, z: 0.74 },
        { x: -0.1, y: 0.44, z: 0.24 },
        { x: 0.63, y: 0.44, z: 0.24 },
        { x: 0.63, y: 0.44, z: 0.09 },
        { x: 0.63, y: 0.26, z: 0.09 },
      ],
      0.022,
      'rotary_distributor',
      camSteelMat,
    );

    // High-visibility Rigid 90° Steel Pipe 2 (T — Return):
    // Runs strictly parallel at (y=+0.44, z=+0.32) beside Pipe P directly into Rear Rotary Distributor Port T!
    addSledRigid90Pipe(
      [
        { x: -0.02, y: 0.44, z: 0.74 },
        { x: -0.02, y: 0.44, z: 0.32 },
        { x: 0.73, y: 0.44, z: 0.32 },
        { x: 0.73, y: 0.44, z: 0.09 },
        { x: 0.73, y: 0.26, z: 0.09 },
      ],
      0.022,
      'rotary_distributor',
      camSteelMat,
    );

    // Green Stauff twin-pipe clamp securing both upper motor rigid steel pipes neatly along the motor upper shoulder
    const motorPipeStauff = addMesh(
      rootGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.BoxGeometry(0.08, 0.075, 0.16)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.56, metalness: 0.08 })),
      false,
    );
    motorPipeStauff.position.set(0.32, 0.44, 0.28);

    // Color-coded pressure identification bands (Red P / Blue T) on the rigid motor pipes near the Rear Rotary Distributor
    const bandGeo = trackGeo(new THREE.CylinderGeometry(0.027, 0.027, 0.055, 12));
    bandGeo.rotateZ(Math.PI / 2);
    const bandP = addMesh(
      rootGroup,
      motorPart,
      'rotary_distributor',
      bandGeo,
      camIndexRedMat,
      false,
    );
    bandP.position.set(0.46, 0.44, 0.24);
    const bandT = addMesh(
      rootGroup,
      motorPart,
      'rotary_distributor',
      bandGeo,
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.45 })),
      false,
    );
    bandT.position.set(0.46, 0.44, 0.32);

    // Rigid 90° Copper/Bronze Pipe 3 (Drain de carter):
    // Exits Rear Distributor bottom Drain (0.67, -0.22, 0.00), runs cleanly forward along the 180° lower valley between Cylinders #2 & #3
    // (y = -0.42, z = 0.00 -> 100% clear of all 5 cylinders & portal base!), then turns outward in front of the crankcase to sledDrainBlock!
    const copperDrainPipeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd97736,
        roughness: 0.26,
        metalness: 0.86,
      }),
    );
    addSledRigid90Pipe(
      [
        { x: 0.67, y: -0.22, z: 0.0 },
        { x: 0.67, y: -0.42, z: 0.0 },
        { x: 0.06, y: -0.42, z: 0.0 },
        { x: 0.06, y: -0.42, z: 0.6 },
        { x: -0.04, y: -0.42, z: 0.6 },
      ],
      0.015,
      'drain_plugs',
      copperDrainPipeMat,
    );
  }

  const crankcaseBackGeo = trackGeo(new THREE.CylinderGeometry(0.25, 0.25, 0.18, 10));
  crankcaseBackGeo.rotateZ(Math.PI / 2);
  const crankcaseBack = addMesh(
    rootGroup,
    motorPart,
    'star_crankcase',
    crankcaseBackGeo,
    crankcaseCastMat,
  );
  crankcaseBack.position.set(starCenterX - 0.1, 0, 0);

  // Yellow internal crankcase oil bath ring (recessed cleanly behind eccentric cam & bronze shoes!)
  const carterBathGeo = trackGeo(new THREE.CylinderGeometry(0.225, 0.225, 0.08, 24));
  carterBathGeo.rotateZ(Math.PI / 2);
  const carterBath = addMesh(
    internalGroup,
    motorPart,
    'oil_chambers',
    carterBathGeo,
    yellowCarterOilMat,
    false,
  );
  carterBath.position.set(starCenterX - 0.045, 0, 0);

  const crankcaseCapGeo = trackGeo(new THREE.CylinderGeometry(0.255, 0.255, 0.18, 10));
  crankcaseCapGeo.rotateZ(Math.PI / 2);
  const crankcaseCap = addMesh(
    cutawayShellGroup,
    motorPart,
    'star_crankcase',
    crankcaseCapGeo,
    crankcaseCastMat,
  );
  crankcaseCap.position.set(starCenterX + 0.08, 0, 0);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. FIVE STAR RADIAL CYLINDERS (72° SPACING) + ALLEN BOLTS + RED VALLEY PLUGS
  //    + LIVE INTERNAL PISTONS, CON-RODS & RED/BLUE HYDRAULIC OIL CHAMBERS!
  // ═══════════════════════════════════════════════════════════════════════════
  const C = RADIAL_MOTOR_CONSTANTS;

  const cylBarrelHalfGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.25, 0.2));
  const cylBarrelOuterGeo = trackGeo(new THREE.BoxGeometry(0.21, 0.25, 0.21));
  const cylHeadCapGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.068, 0.24));
  const allenScrewGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 8));
  const valleyPlugGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.05, 12));
  valleyPlugGeo.rotateZ(Math.PI / 2);
  const flangeEarGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.08, 12));
  flangeEarGeo.rotateZ(Math.PI / 2);
  const flangeBoltGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8));
  flangeBoltGeo.rotateZ(Math.PI / 2);

  const pistonCrownGeo = trackGeo(
    new THREE.CylinderGeometry(0.072, 0.072, C.pistonHeight, 16),
  );
  const pistonRingGeo = trackGeo(new THREE.TorusGeometry(0.073, 0.008, 8, 18));
  pistonRingGeo.rotateX(Math.PI / 2);
  const conRodStemGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.14, 10));
  const shoeFootGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.028, 0.075));
  const oilChamberGeo = trackGeo(new THREE.CylinderGeometry(0.076, 0.076, 1.0, 14));

  interface CylinderAnimHandle {
    pistonGroup: THREE.Group;
    conRodGroup: THREE.Group;
    oilColumnMesh: THREE.Mesh;
    oilMat: THREE.MeshStandardMaterial;
    theta: number;
  }
  const cylinderHandles: CylinderAnimHandle[] = [];

  for (let i = 0; i < C.cylinderCount; i++) {
    const theta = (i * Math.PI * 2) / C.cylinderCount;

    const armStaticGroup = new THREE.Group();
    armStaticGroup.position.set(starCenterX, 0, 0);
    armStaticGroup.rotation.x = theta;
    rootGroup.add(armStaticGroup);

    const cylBack = addMesh(
      armStaticGroup,
      motorPart,
      'radial_cylinders',
      cylBarrelHalfGeo,
      cylinderCastMat,
    );
    cylBack.position.set(-0.105, 0.285, 0);

    const headCap = addMesh(
      armStaticGroup,
      motorPart,
      'radial_cylinders',
      cylHeadCapGeo,
      cylinderHeadMat,
    );
    headCap.position.set(0, 0.422, 0);

    for (const bx of [-0.105, 0.105]) {
      for (const bz of [-0.078, 0.078]) {
        const bolt = addMesh(
          armStaticGroup,
          motorPart,
          'radial_cylinders',
          allenScrewGeo,
          allenBoltMat,
          false,
        );
        bolt.position.set(bx, 0.462, bz);
      }
    }

    const armCutawayCover = new THREE.Group();
    armCutawayCover.position.set(starCenterX, 0, 0);
    armCutawayCover.rotation.x = theta;
    cutawayShellGroup.add(armCutawayCover);

    const cylOuter = addMesh(
      armCutawayCover,
      motorPart,
      'radial_cylinders',
      cylBarrelOuterGeo,
      cylinderCastMat,
    );
    cylOuter.position.set(0.055, 0.285, 0);

    const valleyAngle = theta + Math.PI / C.cylinderCount;
    const valleyY = Math.cos(valleyAngle) * 0.22;
    const valleyZ = Math.sin(valleyAngle) * 0.22;

    const redPlug = addMesh(
      cutawayShellGroup,
      motorPart,
      'drain_plugs',
      valleyPlugGeo,
      redPlugMat,
      false,
    );
    redPlug.position.set(starCenterX + 0.165, valleyY, valleyZ);

    const earY = Math.cos(valleyAngle) * 0.36;
    const earZ = Math.sin(valleyAngle) * 0.36;
    const ear = addMesh(
      rootGroup,
      motorPart,
      'star_crankcase',
      flangeEarGeo,
      crankcaseCastMat,
      false,
    );
    ear.position.set(0.14, earY, earZ);
    const fBolt = addMesh(
      rootGroup,
      motorPart,
      'star_crankcase',
      flangeBoltGeo,
      allenBoltMat,
      false,
    );
    fBolt.position.set(0.15, earY, earZ);

    // --- LIVE INTERNAL PISTON + HYDROSTATIC CON-ROD + EXPANDING RED/BLUE OIL CHAMBER ---
    const armInternalGroup = new THREE.Group();
    armInternalGroup.position.set(starCenterX, 0, 0);
    armInternalGroup.rotation.x = theta;
    internalGroup.add(armInternalGroup);

    const pistonGroup = new THREE.Group();
    armInternalGroup.add(pistonGroup);

    addMesh(
      pistonGroup,
      motorPart,
      'pistons_conrods',
      pistonCrownGeo,
      pistonSteelMat,
      false,
    );
    for (const ry of [0.025, 0.042]) {
      const ring = addMesh(
        pistonGroup,
        motorPart,
        'pistons_conrods',
        pistonRingGeo,
        pistonRingMat,
        false,
      );
      ring.position.set(0, ry, 0);
    }

    const conRodGroup = new THREE.Group();
    armInternalGroup.add(conRodGroup);

    const rodStem = addMesh(
      conRodGroup,
      motorPart,
      'pistons_conrods',
      conRodStemGeo,
      bronzeShoeMat,
      false,
    );
    rodStem.position.set(0, -0.075, 0);
    const shoeFoot = addMesh(
      conRodGroup,
      motorPart,
      'pistons_conrods',
      shoeFootGeo,
      bronzeShoeMat,
      false,
    );
    shoeFoot.position.set(0, -0.145, 0);

    const oilMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.1,
      }),
    );
    const oilColumnMesh = addMesh(
      armInternalGroup,
      motorPart,
      'oil_chambers',
      oilChamberGeo,
      oilMat,
      false,
    );
    oilColumnMesh.position.set(0.035, 0.35, 0);

    cylinderHandles.push({
      pistonGroup,
      conRodGroup,
      oilColumnMesh,
      oilMat,
      theta,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. ROTATING CENTRAL ECCENTRIC CAM (`Came excentrique`) & SPLINED DRIVE SHAFT
  // ═══════════════════════════════════════════════════════════════════════════
  const eccentricShaftGroup = new THREE.Group();
  eccentricShaftGroup.name = 'EccentricCamShaftGroup';
  eccentricShaftGroup.position.set(starCenterX, 0, 0);
  internalGroup.add(eccentricShaftGroup);

  const mainShaftGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.44, 18));
  mainShaftGeo.rotateZ(Math.PI / 2);
  const mainShaftMesh = addMesh(
    eccentricShaftGroup,
    motorPart,
    'eccentric_cam',
    mainShaftGeo,
    camSteelMat,
    false,
  );
  mainShaftMesh.position.set(-0.02, 0, 0);

  const camLobeGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.13, 22));
  camLobeGeo.rotateZ(Math.PI / 2);
  const camLobe = addMesh(
    eccentricShaftGroup,
    motorPart,
    'eccentric_cam',
    camLobeGeo,
    camSteelMat,
    false,
  );
  camLobe.position.set(0.035, C.eccentricity, 0);

  const camMarker = addMesh(
    eccentricShaftGroup,
    motorPart,
    'eccentric_cam',
    trackGeo(new THREE.BoxGeometry(0.15, 0.036, 0.036)),
    camIndexRedMat,
    false,
  );
  camMarker.position.set(0.045, C.eccentricity + 0.078, 0);

  // Coaxial Mechanical Rotary Distributor Spool (`Boisseau rotatif` — 100% mechanical, ZERO electrical wires!)
  // Keyed directly to the rear of the Eccentric Cam Shaft so it spins 1:1 with the rotor.
  const rotDistSpoolGeo = trackGeo(new THREE.CylinderGeometry(0.102, 0.102, 0.085, 20));
  rotDistSpoolGeo.rotateZ(Math.PI / 2);
  const rotDistSpool = addMesh(
    eccentricShaftGroup,
    motorPart,
    'rotary_distributor',
    rotDistSpoolGeo,
    bronzeShoeMat,
    false,
  );
  rotDistSpool.position.set(0.185, 0, 0);

  const rotDistSlotGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.024, 0.032));
  for (let s = 0; s < 5; s++) {
    const a = (s * Math.PI * 2) / 5;
    const slot = addMesh(
      eccentricShaftGroup,
      motorPart,
      'rotary_distributor',
      rotDistSlotGeo,
      s === 0 ? camIndexRedMat : crankcaseDarkMat,
      false,
    );
    slot.position.set(0.19, Math.cos(a) * 0.098, Math.sin(a) * 0.098);
    slot.rotation.x = a;
  }

  // Stationary Outer Stator Collar of `Glace de distribution` (open center so spinning bronze Boisseau & P/T crescents remain 100% visible!)
  const glacePlateGeo = trackGeo(new THREE.TorusGeometry(0.16, 0.016, 10, 28));
  glacePlateGeo.rotateY(Math.PI / 2);
  const glacePlate = addMesh(
    internalGroup,
    motorPart,
    'rotary_distributor',
    glacePlateGeo,
    distributorCastMat,
    false,
  );
  glacePlate.position.set(starCenterX + 0.215, 0, 0);

  const crescentPMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    }),
  );
  const crescentTMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.68,
      roughness: 0.22,
    }),
  );
  const crescentGeo = trackGeo(new THREE.TorusGeometry(0.128, 0.017, 10, 20, Math.PI * 0.74));
  crescentGeo.rotateY(Math.PI / 2);

  const glaceCrescentsGroup = new THREE.Group();
  glaceCrescentsGroup.position.set(starCenterX + 0.212, 0, 0);
  internalGroup.add(glaceCrescentsGroup);

  const crescentP = addMesh(
    glaceCrescentsGroup,
    motorPart,
    'rotary_distributor',
    crescentGeo,
    crescentPMat,
    false,
  );
  crescentP.rotation.x = Math.PI * 0.13;

  const crescentT = addMesh(
    glaceCrescentsGroup,
    motorPart,
    'rotary_distributor',
    crescentGeo,
    crescentTMat,
    false,
  );
  crescentT.rotation.x = Math.PI * 1.13;

  // Exposed front splined drive shaft (`Arbre moteur cannelé`) + Connected Single-Direction Valve Bench (standaloneMode)
  const frontSplinedShaftGroup = new THREE.Group();
  frontSplinedShaftGroup.name = 'FrontSplinedOutputShaft';
  frontSplinedShaftGroup.position.set(-0.08, 0, 0);

  const yv11CoilLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.22,
    }),
  );
  const drainPipeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x92400e,
      emissiveIntensity: 0.25,
      roughness: 0.34,
      metalness: 0.55,
    }),
  );
  const valveKnobPivot = new THREE.Group();

  if (standaloneMode) {
    rootGroup.add(frontSplinedShaftGroup);

    const splinedCoreGeo = trackGeo(new THREE.CylinderGeometry(0.074, 0.074, 0.24, 18));
    splinedCoreGeo.rotateZ(Math.PI / 2);
    addMesh(
      frontSplinedShaftGroup,
      motorPart,
      'eccentric_cam',
      splinedCoreGeo,
      camSteelMat,
    );

    const splineToothGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.018, 0.02));
    for (let s = 0; s < 10; s++) {
      const a = (s * Math.PI * 2) / 10;
      const tooth = addMesh(
        frontSplinedShaftGroup,
        motorPart,
        'eccentric_cam',
        splineToothGeo,
        s === 0 ? camIndexRedMat : crankcaseDarkMat,
        false,
      );
      tooth.position.set(-0.01, Math.cos(a) * 0.076, Math.sin(a) * 0.076);
      tooth.rotation.x = a;
    }

    // Permanent Bottom-Rear Port Junction Block (`Embase P / T / Drain`) tucked cleanly below crankcase & outside cylinder clearance
    const benchPortJunction = addMesh(
      rootGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.BoxGeometry(0.22, 0.12, 0.16)),
      distributorBlockMat,
    );
    benchPortJunction.position.set(0.56, -0.35, 0.24);

    const hexFitGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 6));
    hexFitGeo.rotateX(Math.PI / 2);
    for (const [fx, fy, fz, pid] of [
      [0.5, -0.35, 0.34, 'rotary_distributor'],
      [0.62, -0.35, 0.34, 'rotary_distributor'],
      [0.47, -0.37, 0.24, 'drain_plugs'],
    ] as const) {
      const fit = addMesh(rootGroup, motorPart, pid, hexFitGeo, brassPortMat, false);
      fit.position.set(fx, fy, fz);
    }

    // Standalone Bakelite Dosage Hydraulic Control Bench offset cleanly forward/right of the 5-star motor
    // Includes: YV11 Single-Solenoid 4/2 Valve (1 Bobine + Spring), Graduated 0–10 Régulateur de débit, Clapet de roue libre, & Tank T!
    const valveBenchGroup = new THREE.Group();
    valveBenchGroup.name = 'StandaloneBakeliteMotorValveBench';
    const benchRotY = Math.PI * 0.28;
    valveBenchGroup.position.set(0.74, -0.56, 0.64);
    valveBenchGroup.rotation.y = benchRotY;
    rootGroup.add(valveBenchGroup);

    const manifoldPedestal = addMesh(
      valveBenchGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.BoxGeometry(0.46, 0.22, 0.24)),
      crankcaseDarkMat,
    );
    manifoldPedestal.position.set(0, 0.11, 0);

    // Front Engraved Engineering Plaque (`YV11 4/2 (1 BOBINE) · DÉBIT 0–10 · ROUE LIBRE`)
    const plaqueCanvas = document.createElement('canvas');
    plaqueCanvas.width = 512;
    plaqueCanvas.height = 160;
    const pCtx = plaqueCanvas.getContext('2d')!;
    pCtx.fillStyle = '#0f172a';
    pCtx.fillRect(0, 0, 512, 160);
    pCtx.strokeStyle = '#38bdf8';
    pCtx.lineWidth = 6;
    pCtx.strokeRect(4, 4, 504, 152);
    pCtx.fillStyle = '#38bdf8';
    pCtx.font = 'bold 26px monospace';
    pCtx.textAlign = 'center';
    pCtx.fillText('BLOC DOSAGE BAKÉLITE', 256, 42);
    pCtx.fillStyle = '#f8fafc';
    pCtx.font = 'bold 22px monospace';
    pCtx.fillText('YV11 (1 BOBINE) · RÉG. 0–10', 256, 86);
    pCtx.fillStyle = '#f59e0b';
    pCtx.font = 'bold 20px monospace';
    pCtx.fillText('CLAPET ROUE LIBRE · P / T / DRAIN', 256, 128);
    const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    textures.add(plaqueTex);
    const plaqueMat = trackMat(new THREE.MeshBasicMaterial({ map: plaqueTex }));
    const benchPlaque = addMesh(
      valveBenchGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.PlaneGeometry(0.42, 0.13)),
      plaqueMat,
      false,
    );
    benchPlaque.position.set(0, 0.11, 0.123);

    // 1. Single-Solenoid 4/2 Valve YV11 (Blue body, 1 right solenoid coil + DIN LED, left return spring cap)
    const yv11Body = addMesh(
      valveBenchGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.BoxGeometry(0.16, 0.11, 0.12)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.36, metalness: 0.45 })),
    );
    yv11Body.position.set(0.1, 0.275, 0);

    const yv11SpringCap = addMesh(
      valveBenchGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.045, 6)).rotateZ(Math.PI / 2),
      allenBoltMat,
      false,
    );
    yv11SpringCap.position.set(0.0, 0.275, 0);

    const yv11Coil = addMesh(
      valveBenchGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.095, 16)).rotateZ(Math.PI / 2),
      sensorDarkMat,
      false,
    );
    yv11Coil.position.set(0.22, 0.275, 0);

    const yv11LedCap = addMesh(
      valveBenchGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.BoxGeometry(0.048, 0.045, 0.048)),
      yv11CoilLedMat,
      false,
    );
    yv11LedCap.position.set(0.21, 0.33, 0);

    // 2. Graduated Flow Regulator 0–10 (`Régulateur de débit 0–10`) on Left of Manifold
    const flowBody = addMesh(
      valveBenchGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.BoxGeometry(0.13, 0.11, 0.13)),
      distributorBlockMat,
    );
    flowBody.position.set(-0.13, 0.275, 0);

    const dialFace = addMesh(
      valveBenchGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.015, 20)).rotateX(Math.PI / 2),
      camSteelMat,
      false,
    );
    dialFace.position.set(-0.13, 0.275, 0.072);

    valveKnobPivot.position.set(-0.13, 0.275, 0.095);
    valveBenchGroup.add(valveKnobPivot);
    const dialKnob = addMesh(
      valveKnobPivot,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.CylinderGeometry(0.04, 0.036, 0.035, 16)).rotateX(Math.PI / 2),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.3, metalness: 0.5 })),
      false,
    );
    void dialKnob;
    const dialPointer = addMesh(
      valveKnobPivot,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.BoxGeometry(0.012, 0.048, 0.018)),
      camIndexRedMat,
      false,
    );
    dialPointer.position.set(0, 0.022, 0.014);

    // 3. Inline Brass Anti-Reverse Check Valve (`Clapet de roue libre`) mounted atop Flow Outlet
    const freewheelCheck = addMesh(
      valveBenchGroup,
      motorPart,
      'rotary_distributor',
      trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.085, 6)),
      brassPortMat,
      false,
    );
    freewheelCheck.position.set(-0.08, 0.365, -0.02);

    // 4. Three Connected Physical Pipes from Bench -> Motor (`P` Red, `T` Blue, thin `Drain de carter` Amber):
    const benchToRoot = (lx: number, ly: number, lz: number): [number, number, number] => {
      const v = new THREE.Vector3(lx, ly, lz)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), benchRotY)
        .add(valveBenchGroup.position);
      return [v.x, v.y, v.z];
    };

    const makeConnectedPipe = (
      pts: [number, number, number][],
      radius: number,
      mat: THREE.Material,
      pid: RadialMotorPartId,
    ) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
      return addMesh(
        rootGroup,
        motorPart,
        pid,
        trackGeo(new THREE.TubeGeometry(curve, 24, radius, 10, false)),
        mat,
        false,
      );
    };

    const pipePMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.28,
        roughness: 0.32,
        metalness: 0.5,
      }),
    );
    const pipeTMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.22,
        roughness: 0.32,
        metalness: 0.5,
      }),
    );

    // Pipe 1 (P — thick Red): Clapet de roue libre -> Motor Embase P
    makeConnectedPipe(
      [
        benchToRoot(-0.08, 0.41, -0.02),
        benchToRoot(-0.08, 0.44, -0.16),
        [0.5, -0.26, 0.4],
        [0.5, -0.35, 0.34],
      ],
      0.018,
      pipePMat,
      'rotary_distributor',
    );

    // Pipe 2 (T — thick Blue): Motor Embase T -> YV11 Return T
    makeConnectedPipe(
      [
        [0.62, -0.35, 0.34],
        [0.64, -0.29, 0.44],
        benchToRoot(0.1, 0.34, -0.14),
        benchToRoot(0.1, 0.31, -0.02),
      ],
      0.018,
      pipeTMat,
      'rotary_distributor',
    );

    // Pipe 3 (Drain de carter — thin Amber): Crankcase Drain Port -> Tank Return Header on Bench
    makeConnectedPipe(
      [
        [0.47, -0.37, 0.24],
        [0.45, -0.43, 0.36],
        benchToRoot(-0.18, 0.14, -0.16),
        benchToRoot(-0.14, 0.12, -0.1),
      ],
      0.01,
      drainPipeMat,
      'drain_plugs',
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. REAR ROTARY DISTRIBUTOR VALVE BLOCK (`Boisseau cylindrique`), SAE PORTS
  //    & B5 (X05) INDUCTIVE SCREW RPM SENSOR
  //    (Attached to cutawayShellGroup so Cutaway mode opens the full 5-star face!)
  // ═══════════════════════════════════════════════════════════════════════════
  const distHousingGroup = new THREE.Group();
  distHousingGroup.name = 'RearRotaryDistributorBlock';
  distHousingGroup.position.set(starCenterX + 0.29, 0, 0);
  cutawayShellGroup.add(distHousingGroup);

  const distCylGeo = trackGeo(new THREE.CylinderGeometry(0.175, 0.195, 0.24, 18));
  distCylGeo.rotateZ(Math.PI / 2);
  addMesh(
    distHousingGroup,
    motorPart,
    'rotary_distributor',
    distCylGeo,
    distributorCastMat,
  );

  const portBlock = addMesh(
    distHousingGroup,
    motorPart,
    'rotary_distributor',
    trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.25)),
    distributorBlockMat,
  );
  portBlock.position.set(0.02, 0.08, 0.06);
  portBlock.rotation.x = 0.42;

  for (const by of [-0.1, 0.1]) {
    for (const bz of [-0.1, 0.1]) {
      const dBolt = addMesh(
        distHousingGroup,
        motorPart,
        'rotary_distributor',
        trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.04, 8)),
        allenBoltMat,
        false,
      );
      dBolt.rotation.z = Math.PI / 2;
      dBolt.position.set(0.13, by, bz);
    }
  }

  // Twin Brass High-Pressure Admission (A) & Return (B) Hydraulic Fittings
  const portFitGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.04, 0.12, 12));
  for (const [px, py, pz] of [
    [-0.02, 0.23, 0.09],
    [0.08, 0.23, 0.09],
  ] as const) {
    const fitting = addMesh(
      distHousingGroup,
      motorPart,
      'rotary_distributor',
      portFitGeo,
      brassPortMat,
      false,
    );
    fitting.position.set(px, py, pz);
  }

  // Dedicated Brass Crankcase Drain Fitting on bottom of rear distributor
  const drainFitGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.028, 0.09, 10));
  const drainFitting = addMesh(
    distHousingGroup,
    motorPart,
    'drain_plugs',
    drainFitGeo,
    redPlugMat,
    false,
  );
  drainFitting.position.set(0.02, -0.21, 0);

  // Rear Encoder / Tail Cap + Mounted B5 Inductive Screw RPM Sensor (`X05`)
  const tailCapGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.11, 16));
  tailCapGeo.rotateZ(Math.PI / 2);
  const tailCap = addMesh(
    distHousingGroup,
    motorPart,
    'rotary_distributor',
    tailCapGeo,
    camSteelMat,
    false,
  );
  tailCap.position.set(0.17, 0, 0);

  const b5Bracket = addMesh(
    distHousingGroup,
    sensorPart,
    'b5_rpm_sensor',
    trackGeo(new THREE.BoxGeometry(0.14, 0.045, 0.11)),
    sensorDarkMat,
    false,
  );
  b5Bracket.position.set(0.2, 0.16, 0);
  b5Bracket.userData.sensorXvCode = 'XV-15';
  b5Bracket.userData.junctionBoxId = 'JB-02';

  const b5Probe = addMesh(
    distHousingGroup,
    sensorPart,
    'b5_rpm_sensor',
    trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.11, 12)),
    sensorMetalMat,
    false,
  );
  b5Probe.position.set(0.23, 0.13, 0);
  b5Probe.userData.sensorXvCode = 'XV-15';
  b5Probe.userData.junctionBoxId = 'JB-02';

  const b5LedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    }),
  );
  const b5LedCap = addMesh(
    distHousingGroup,
    sensorPart,
    'b5_rpm_sensor',
    trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.028, 12)),
    b5LedMat,
    false,
  );
  b5LedCap.position.set(0.23, 0.195, 0);
  b5LedCap.userData.sensorXvCode = 'XV-15';
  b5LedCap.userData.junctionBoxId = 'JB-02';

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. SUB-PART HIGHLIGHT & LIVE KINEMATIC / HYDRAULIC PRESSURE UPDATE
  // ═══════════════════════════════════════════════════════════════════════════
  const setSubPartHighlight = (
    selected: RadialMotorPartId | null,
    hovered: RadialMotorPartId | null,
  ) => {
    for (const [partId, mats] of subPartMaterials.entries()) {
      const isSel = selected === partId;
      const isHov = hovered === partId;
      for (const mat of mats) {
        const base = baseEmissive.get(mat);
        if (isSel) {
          mat.emissive.setHex(0x0ea5e9);
          mat.emissiveIntensity = 0.42;
        } else if (isHov) {
          mat.emissive.setHex(0xf59e0b);
          mat.emissiveIntensity = 0.24;
        } else if (base) {
          mat.emissive.setHex(base.hex);
          mat.emissiveIntensity = base.intensity;
        }
      }
    }
  };

  const update = (
    shaftAngleRad: number,
    isDriving: boolean,
    cutawayOpen: boolean,
    isReverseDirection = true,
    drainFaultActive = false,
    b5PulseOn?: boolean,
    flowValvePct = 65,
  ) => {
    cutawayShellGroup.visible = !cutawayOpen;
    internalGroup.visible = cutawayOpen;

    eccentricShaftGroup.rotation.x = shaftAngleRad;
    frontSplinedShaftGroup.rotation.x = shaftAngleRad;

    // Flip Glace de distribution P (Red) and T (Blue) crescent arcs when direction switches
    glaceCrescentsGroup.rotation.x = isReverseDirection ? 0 : Math.PI;

    // Standalone YV11 Single-Solenoid LED + 0–10 Flow Dial rotation + Drain line warning glow
    yv11CoilLedMat.color.setHex(isDriving ? 0x22c55e : 0x334155);
    yv11CoilLedMat.emissive.setHex(isDriving ? 0x16a34a : 0x000000);
    yv11CoilLedMat.emissiveIntensity = isDriving ? 1.25 : 0;

    const flowNorm = Math.max(0, Math.min(1, (flowValvePct - 20) / 80));
    valveKnobPivot.rotation.z = Math.PI * 0.75 - flowNorm * Math.PI * 1.5;

    if (drainFaultActive) {
      drainPipeMat.color.setHex(0xef4444);
      drainPipeMat.emissive.setHex(0xdc2626);
      drainPipeMat.emissiveIntensity = 0.85;
    } else {
      drainPipeMat.color.setHex(0xf59e0b);
      drainPipeMat.emissive.setHex(0x92400e);
      drainPipeMat.emissiveIntensity = 0.25;
    }

    if (b5PulseOn !== undefined) {
      b5LedMat.color.setHex(b5PulseOn ? 0x22c55e : 0x334155);
      b5LedMat.emissive.setHex(b5PulseOn ? 0x16a34a : 0x000000);
      b5LedMat.emissiveIntensity = b5PulseOn ? 0.95 : 0;
    }

    // Crankcase oil bath pulses danger orange-red when Drain line is blocked (>3 Bar)!
    if (drainFaultActive) {
      yellowCarterOilMat.color.setHex(0xf97316);
      yellowCarterOilMat.emissive.setHex(0xdc2626);
      yellowCarterOilMat.emissiveIntensity = 0.65;
    } else {
      yellowCarterOilMat.color.setHex(0xfacc15);
      yellowCarterOilMat.emissive.setHex(0xa16207);
      yellowCarterOilMat.emissiveIntensity = 0.32;
    }

    if (!cutawayOpen) return;

    const sol = solveRadialPistonMotor(shaftAngleRad, isReverseDirection);
    for (let i = 0; i < cylinderHandles.length; i++) {
      const h = cylinderHandles[i];
      const cyl = sol.cylinders[i];

      h.pistonGroup.position.set(0.035, cyl.pistonRadius, 0);
      h.conRodGroup.position.set(0.035, cyl.pistonRadius - C.pistonHeight * 0.42, 0);
      h.conRodGroup.rotation.x = cyl.rodSwingAngleRad;

      h.oilColumnMesh.scale.set(1, cyl.oilChamberHeight, 1);
      h.oilColumnMesh.position.set(0.035, cyl.oilChamberMidRadius, 0);

      if (cyl.oilPhase === 'HIGH_PRESSURE') {
        h.oilMat.color.setHex(0xef4444);
        h.oilMat.emissive.setHex(isDriving ? 0xdc2626 : 0x7f1d1d);
        h.oilMat.emissiveIntensity = isDriving ? 0.68 : 0.28;
      } else if (cyl.oilPhase === 'RETURN') {
        h.oilMat.color.setHex(0x0ea5e9);
        h.oilMat.emissive.setHex(isDriving ? 0x0284c7 : 0x0c4a6e);
        h.oilMat.emissiveIntensity = isDriving ? 0.56 : 0.24;
      } else {
        h.oilMat.color.setHex(0xf59e0b);
        h.oilMat.emissive.setHex(0x92400e);
        h.oilMat.emissiveIntensity = 0.3;
      }
    }
  };

  update(0, false, false, true, false, false, 65);

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
    geometries.clear();
    materials.clear();
    textures.clear();
  };

  void maxAnisotropy;

  return {
    rootGroup,
    interactables,
    partMaterials,
    b5LedMat,
    setSubPartHighlight,
    update,
    dispose,
  };
}
