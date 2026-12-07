import * as THREE from 'three';
import {
  ActuatorTechnology,
  DistributorPartId,
  HoseFittingHead,
  HosePressureClass,
  computeCylinderChamberLayout,
} from './distributorState';

export interface BuilderResourceBag {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
}

export type MakeTaggedMesh = (
  partId: DistributorPartId,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  cast?: boolean,
) => THREE.Mesh;

export interface PrecisionCylinderHandle {
  grp: THREE.Group;
  /** Local-space top center of rear port (Chamber A / Fond) */
  portALocal: THREE.Vector3;
  /** Local-space top center of front port (Chamber B / Tige) */
  portBLocal: THREE.Vector3;
  update: (opts: {
    stroke01: number;
    portA: 'P' | 'T' | 'BLOCKED';
    portB: 'P' | 'T' | 'BLOCKED';
    technology: ActuatorTechnology;
    cutawayOpen: boolean;
  }) => void;
}

export interface FlexibleHosePairHandle {
  grp: THREE.Group;
  update: (opts: {
    portA: 'P' | 'T' | 'BLOCKED';
    portB: 'P' | 'T' | 'BLOCKED';
    technology: ActuatorTechnology;
    fittingHead: HoseFittingHead;
    pressureClass: HosePressureClass;
  }) => void;
}

interface SharedActuatorMaterials {
  hydSteelDark: THREE.MeshStandardMaterial;
  hydSteelCutEdge: THREE.MeshStandardMaterial;
  millSteelHeavy: THREE.MeshStandardMaterial;
  pneuAluBody: THREE.MeshStandardMaterial;
  pneuCapCast: THREE.MeshStandardMaterial;
  chromeRod: THREE.MeshStandardMaterial;
  threadSteel: THREE.MeshStandardMaterial;
  bronzeBushing: THREE.MeshStandardMaterial;
  orangeWearRing: THREE.MeshStandardMaterial;
  blueSeal: THREE.MeshStandardMaterial;
  darkSeal: THREE.MeshStandardMaterial;
  brassFitting: THREE.MeshStandardMaterial;
  copperWasher: THREE.MeshStandardMaterial;
  zincFerrule: THREE.MeshStandardMaterial;
  hoseRubber2SN: THREE.MeshStandardMaterial;
  hoseBlue4SP: THREE.MeshStandardMaterial;
  pneuTubeBlue: THREE.MeshStandardMaterial;
  pneuCollarBlue: THREE.MeshStandardMaterial;
  boltDark: THREE.MeshStandardMaterial;
  glassCutaway: THREE.MeshStandardMaterial;
}

export function createSharedActuatorMaterials(
  bag: BuilderResourceBag,
  regPartMat: (
    partId: DistributorPartId,
    opts: THREE.MeshStandardMaterialParameters,
  ) => THREE.MeshStandardMaterial,
): SharedActuatorMaterials {
  const track = <T extends THREE.Material>(m: T): T => {
    bag.materials.add(m);
    return m;
  };
  return {
    hydSteelDark: regPartMat('connected_cylinder', {
      color: 0x3b4859,
      roughness: 0.34,
      metalness: 0.78,
    }),
    hydSteelCutEdge: regPartMat('connected_cylinder', {
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.86,
    }),
    millSteelHeavy: regPartMat('connected_cylinder', {
      color: 0x1f2937,
      roughness: 0.36,
      metalness: 0.82,
    }),
    pneuAluBody: regPartMat('connected_cylinder', {
      color: 0xd4dce6,
      roughness: 0.28,
      metalness: 0.72,
    }),
    pneuCapCast: regPartMat('connected_cylinder', {
      color: 0x9aa5b4,
      roughness: 0.42,
      metalness: 0.62,
    }),
    chromeRod: regPartMat('connected_cylinder', {
      color: 0xe8eef5,
      roughness: 0.11,
      metalness: 0.96,
    }),
    threadSteel: regPartMat('connected_cylinder', {
      color: 0x64748b,
      roughness: 0.44,
      metalness: 0.84,
    }),
    bronzeBushing: regPartMat('connected_cylinder', {
      color: 0xc28b42,
      roughness: 0.28,
      metalness: 0.86,
    }),
    orangeWearRing: regPartMat('connected_cylinder', {
      color: 0xea580c,
      roughness: 0.42,
      metalness: 0.08,
    }),
    blueSeal: regPartMat('connected_cylinder', {
      color: 0x1d4ed8,
      roughness: 0.38,
      metalness: 0.08,
    }),
    darkSeal: regPartMat('connected_cylinder', {
      color: 0x111827,
      roughness: 0.55,
      metalness: 0.06,
    }),
    brassFitting: regPartMat('flexible_hoses_fittings', {
      color: 0xd99b26,
      roughness: 0.28,
      metalness: 0.86,
    }),
    copperWasher: regPartMat('flexible_hoses_fittings', {
      color: 0xc86432,
      roughness: 0.24,
      metalness: 0.9,
    }),
    zincFerrule: regPartMat('flexible_hoses_fittings', {
      color: 0xcbd5e1,
      roughness: 0.2,
      metalness: 0.92,
    }),
    hoseRubber2SN: regPartMat('flexible_hoses_fittings', {
      color: 0x181c22,
      roughness: 0.78,
      metalness: 0.06,
    }),
    hoseBlue4SP: regPartMat('flexible_hoses_fittings', {
      color: 0x1e40af,
      roughness: 0.58,
      metalness: 0.14,
    }),
    pneuTubeBlue: regPartMat('flexible_hoses_fittings', {
      color: 0x0284c7,
      roughness: 0.24,
      metalness: 0.06,
    }),
    pneuCollarBlue: regPartMat('flexible_hoses_fittings', {
      color: 0x2563eb,
      roughness: 0.32,
      metalness: 0.12,
    }),
    boltDark: regPartMat('connected_cylinder', {
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.72,
    }),
    glassCutaway: track(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        roughness: 0.1,
        metalness: 0.05,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
    ),
  };
}

function applyFluidColor(
  mat: THREE.MeshStandardMaterial,
  port: 'P' | 'T' | 'BLOCKED',
  isPneumatic: boolean,
) {
  if (isPneumatic) {
    if (port === 'P') {
      mat.color.setHex(0x38bdf8);
      mat.emissive.setHex(0x0284c7);
      mat.emissiveIntensity = 0.52;
      mat.opacity = 0.62;
    } else if (port === 'T') {
      mat.color.setHex(0xbae6fd);
      mat.emissive.setHex(0x0369a1);
      mat.emissiveIntensity = 0.14;
      mat.opacity = 0.26;
    } else {
      mat.color.setHex(0x64748b);
      mat.emissive.setHex(0x0f172a);
      mat.emissiveIntensity = 0.08;
      mat.opacity = 0.34;
    }
    return;
  }

  if (port === 'P') {
    mat.color.setHex(0xef4444);
    mat.emissive.setHex(0x991b1b);
    mat.emissiveIntensity = 0.55;
    mat.opacity = 0.86;
  } else if (port === 'T') {
    mat.color.setHex(0x06b6d4);
    mat.emissive.setHex(0x0e7490);
    mat.emissiveIntensity = 0.32;
    mat.opacity = 0.72;
  } else {
    mat.color.setHex(0x475569);
    mat.emissive.setHex(0x0f172a);
    mat.emissiveIntensity = 0.1;
    mat.opacity = 0.64;
  }
}

/**
 * Builds a precision 3D double-acting cylinder supporting:
 * - HYDRAULIC_WELDED (Euromat / Spare Parts Holland welded barrel + rear rotule eye + 3/8" BSP ports + blue gland seals)
 * - HYDRAULIC_MILL (Cowan Dynamics heavy bolted-flange Mill Type + 8 CHC bolts + long bronze bushing)
 * - PNEUMATIC_ISO15552 (Aignep / Chill Elec anodized aluminum barrel + 4 tie-rods + square end caps + recessed top air ports)
 *
 * CRITICAL FIX: Oil/air chambers use a unit-length X-aligned geometry scaled along X (`scale.set(len, 1, 1)`)
 * using `computeCylinderChamberLayout(...)` so fluids ALWAYS stay strictly bounded between the end cap,
 * moving piston, and front gland with zero protrusion or pancake squashing.
 */
export function buildPrecisionCylinder(
  bag: BuilderResourceBag,
  makeMesh: MakeTaggedMesh,
  mats: SharedActuatorMaterials,
  pos: THREE.Vector3,
  bodyLen: number,
  boreRadius: number,
  fixedTechnology?: ActuatorTechnology,
): PrecisionCylinderHandle {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    bag.geometries.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    bag.materials.add(m);
    return m;
  };

  const grp = new THREE.Group();
  grp.position.copy(pos);

  const endCapT = bodyLen * 0.1;
  const glandT = bodyLen * 0.15;
  const pistonT = bodyLen * 0.11;
  const outerR = boreRadius * 1.24;

  // Port anchor stations (exact top of welded hydraulic bosses / pneumatic end-cap ports)
  const portAX = -bodyLen * 0.5 + endCapT + boreRadius * 0.28;
  const portBX = bodyLen * 0.5 - glandT - boreRadius * 0.28;
  const portTopY = outerR + boreRadius * 0.28;

  const portALocal = new THREE.Vector3(portAX, portTopY, 0);
  const portBLocal = new THREE.Vector3(portBX, portTopY, 0);

  // =========================================================================
  // 1. INTERNAL FLUID CHAMBERS (EXACT X-AXIS BOUNDED!)
  // =========================================================================
  const fluidAMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.22,
      metalness: 0.12,
      transparent: true,
      opacity: 0.82,
    }),
  );
  const fluidBMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.22,
      metalness: 0.12,
      transparent: true,
      opacity: 0.82,
    }),
  );

  // Unit length = 1 along X-axis (rotateZ(PI/2) puts cylinder axis along X -> scale.x sets length!)
  const chamberAGeo = trackGeo(
    new THREE.CylinderGeometry(boreRadius * 0.92, boreRadius * 0.92, 1, 22),
  );
  chamberAGeo.rotateZ(Math.PI / 2);
  const chamberAMesh = makeMesh('connected_cylinder', chamberAGeo, fluidAMat, false);
  grp.add(chamberAMesh);

  // Chamber B is annular around the piston rod (extruded hollow ring with length = 1 along X)
  const rodR = boreRadius * 0.48;
  const annulusShape = new THREE.Shape();
  annulusShape.absarc(0, 0, boreRadius * 0.92, 0, Math.PI * 2, false);
  const rodHole = new THREE.Path();
  rodHole.absarc(0, 0, rodR * 1.08, 0, Math.PI * 2, true);
  annulusShape.holes.push(rodHole);
  const chamberBGeo = trackGeo(
    new THREE.ExtrudeGeometry(annulusShape, {
      depth: 1,
      bevelEnabled: false,
      curveSegments: 20,
    }),
  );
  chamberBGeo.rotateY(Math.PI / 2);
  chamberBGeo.translate(-0.5, 0, 0); // center along X from -0.5 to +0.5 -> scale.x = exact length!
  const chamberBMesh = makeMesh('connected_cylinder', chamberBGeo, fluidBMat, false);
  grp.add(chamberBMesh);

  // =========================================================================
  // 2. MOVING PISTON PACK + HARD-CHROME ROD + THREADED END / CLEVIS
  // =========================================================================
  const pistonGroup = new THREE.Group();
  grp.add(pistonGroup);

  // Piston steel core
  const pistonCore = makeMesh(
    'connected_cylinder',
    trackGeo(
      new THREE.CylinderGeometry(boreRadius * 0.95, boreRadius * 0.95, pistonT, 24),
    ).rotateZ(Math.PI / 2),
    mats.hydSteelCutEdge,
    false,
  );
  pistonGroup.add(pistonCore);

  // Rear piston retaining locknut (visible in Spare Parts Holland section)
  const pistonNut = makeMesh(
    'connected_cylinder',
    trackGeo(
      new THREE.CylinderGeometry(rodR * 0.92, rodR * 0.92, pistonT * 0.34, 6),
    ).rotateZ(Math.PI / 2),
    mats.boltDark,
    false,
  );
  pistonNut.position.x = -pistonT * 0.56;
  pistonGroup.add(pistonNut);

  // Dual orange wear rings + central dark U-cup compact seal (Euromat cutaway signature!)
  for (const offset of [-pistonT * 0.3, pistonT * 0.3]) {
    const wearRing = makeMesh(
      'connected_cylinder',
      trackGeo(
        new THREE.CylinderGeometry(boreRadius * 0.99, boreRadius * 0.99, pistonT * 0.22, 24),
      ).rotateZ(Math.PI / 2),
      mats.orangeWearRing,
      false,
    );
    wearRing.position.x = offset;
    pistonGroup.add(wearRing);
  }
  const centerSeal = makeMesh(
    'connected_cylinder',
    trackGeo(
      new THREE.CylinderGeometry(boreRadius * 1.0, boreRadius * 1.0, pistonT * 0.16, 24),
    ).rotateZ(Math.PI / 2),
    mats.darkSeal,
    false,
  );
  pistonGroup.add(centerSeal);

  // Hard-chrome piston rod (long enough to always protrude cleanly out of front gland)
  const rodLen = bodyLen * 0.96;
  const rodShaft = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.CylinderGeometry(rodR, rodR, rodLen, 20)).rotateZ(Math.PI / 2),
    mats.chromeRod,
  );
  rodShaft.position.x = pistonT * 0.5 + rodLen * 0.5;
  pistonGroup.add(rodShaft);

  // Rod front shoulder + threaded tip + hex locknut (hydraulic & pneumatic)
  const tipStartX = pistonT * 0.5 + rodLen;
  const wrenchCollar = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.CylinderGeometry(rodR * 1.15, rodR * 1.15, 0.045, 6)).rotateZ(
      Math.PI / 2,
    ),
    mats.zincFerrule,
    false,
  );
  wrenchCollar.position.x = tipStartX + 0.022;
  pistonGroup.add(wrenchCollar);

  const threadLen = 0.09;
  const threadCore = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.CylinderGeometry(rodR * 0.72, rodR * 0.72, threadLen, 16)).rotateZ(
      Math.PI / 2,
    ),
    mats.threadSteel,
    false,
  );
  threadCore.position.x = tipStartX + 0.045 + threadLen * 0.5;
  pistonGroup.add(threadCore);
  // Thread pitch ridges
  for (let i = 0; i < 5; i++) {
    const ridge = makeMesh(
      'connected_cylinder',
      trackGeo(new THREE.TorusGeometry(rodR * 0.72, rodR * 0.06, 6, 16)).rotateY(
        Math.PI / 2,
      ),
      mats.hydSteelCutEdge,
      false,
    );
    ridge.position.x = tipStartX + 0.056 + i * 0.016;
    pistonGroup.add(ridge);
  }

  // Hydraulic Front Clevis Eye (hidden in pneumatic mode where bare threaded rod + locknut shows!)
  const rodEyeGroup = new THREE.Group();
  rodEyeGroup.position.x = tipStartX + 0.055;
  pistonGroup.add(rodEyeGroup);
  const frontEyeOuter = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.TorusGeometry(rodR * 1.35, rodR * 0.48, 12, 22)),
    mats.hydSteelDark,
  );
  rodEyeGroup.add(frontEyeOuter);
  const frontEyeBronze = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.TorusGeometry(rodR * 1.02, rodR * 0.16, 10, 20)),
    mats.bronzeBushing,
    false,
  );
  rodEyeGroup.add(frontEyeBronze);
  const frontZerk = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.CylinderGeometry(0.01, 0.014, 0.032, 8)),
    mats.brassFitting,
    false,
  );
  frontZerk.position.set(0, rodR * 1.85, 0);
  rodEyeGroup.add(frontZerk);

  // =========================================================================
  // 3. VARIANT A: HYDRAULIC WELDED CYLINDER (Euromat / Spare Parts Holland)
  // =========================================================================
  const hydWeldedGroup = new THREE.Group();
  grp.add(hydWeldedGroup);

  const buildCutawayTube = (
    rOuter: number,
    rInner: number,
    len: number,
    outerMat: THREE.Material,
    cutFaceMat: THREE.Material,
  ) => {
    const tubeGrp = new THREE.Group();
    // 241° cutaway shell: rotateY(+PI/2) maps shape (x, y) -> world (Z = -x, Y = +y).
    // Keeping 1.32*PI -> 2.66*PI solid retains Bottom, Back (-Z), and Top (+Y port bosses),
    // opening a crisp 119° CNC-cut window facing directly toward the front camera (+Z)!
    const arcShape = new THREE.Shape();
    const startA = Math.PI * 1.32;
    const endA = Math.PI * 2.66;
    arcShape.absarc(0, 0, rOuter, startA, endA, false);
    arcShape.absarc(0, 0, rInner, endA, startA, true);
    arcShape.closePath();

    const cutawayGeo = trackGeo(
      new THREE.ExtrudeGeometry(arcShape, {
        depth: len,
        bevelEnabled: false,
        curveSegments: 28,
      }),
    );
    cutawayGeo.rotateY(Math.PI / 2);
    cutawayGeo.translate(-len * 0.5, 0, 0);
    const cutawayMesh = makeMesh('connected_cylinder', cutawayGeo, outerMat);
    tubeGrp.add(cutawayMesh);

    // Bright machined steel wall thickness faces along both horizontal cutaway planes
    for (const ang of [startA, endA]) {
      const midR = (rOuter + rInner) * 0.5;
      const wallT = Math.max(0.012, rOuter - rInner);
      const edgeMesh = makeMesh(
        'connected_cylinder',
        trackGeo(new THREE.BoxGeometry(len, wallT, 0.012)),
        cutFaceMat,
        false,
      );
      // Outward radial vector in world (Y, Z) is (sin(ang), -cos(ang)) -> rotation.x = ang - PI/2
      edgeMesh.position.set(0, Math.sin(ang) * midR, -Math.cos(ang) * midR);
      edgeMesh.rotation.x = ang - Math.PI * 0.5;
      tubeGrp.add(edgeMesh);
    }

    // Closed full 360° barrel (shown when cutawayOpen === false)
    const closedBarrel = makeMesh(
      'connected_cylinder',
      trackGeo(new THREE.CylinderGeometry(rOuter, rOuter, len, 26)).rotateZ(Math.PI / 2),
      outerMat,
    );
    return { tubeGrp, closedBarrel };
  };

  const hydBarrel = buildCutawayTube(
    outerR,
    boreRadius * 0.97,
    bodyLen,
    mats.hydSteelDark,
    mats.hydSteelCutEdge,
  );
  hydWeldedGroup.add(hydBarrel.tubeGrp);
  hydWeldedGroup.add(hydBarrel.closedBarrel);

  // Rear welded solid base cap + rear forged clevis eye with bronze spherical bearing + grease nipple
  const rearWeldCap = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.CylinderGeometry(outerR * 1.02, outerR * 1.02, endCapT, 24)).rotateZ(
      Math.PI / 2,
    ),
    mats.hydSteelDark,
  );
  rearWeldCap.position.x = -bodyLen * 0.5 + endCapT * 0.5;
  hydWeldedGroup.add(rearWeldCap);

  // Weld bead ring
  const rearWeldBead = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.TorusGeometry(outerR * 1.01, 0.01, 8, 24)).rotateY(Math.PI / 2),
    mats.hydSteelCutEdge,
    false,
  );
  rearWeldBead.position.x = -bodyLen * 0.5 + endCapT;
  hydWeldedGroup.add(rearWeldBead);

  const rearEyeNeck = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.BoxGeometry(outerR * 0.7, outerR * 1.1, outerR * 1.0)),
    mats.hydSteelDark,
  );
  rearEyeNeck.position.x = -bodyLen * 0.5 - outerR * 0.32;
  hydWeldedGroup.add(rearEyeNeck);

  const rearEyeOuter = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.TorusGeometry(outerR * 0.74, outerR * 0.28, 12, 24)),
    mats.hydSteelDark,
  );
  rearEyeOuter.position.x = -bodyLen * 0.5 - outerR * 0.85;
  hydWeldedGroup.add(rearEyeOuter);

  const rearEyeBronze = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.TorusGeometry(outerR * 0.52, outerR * 0.1, 10, 20)),
    mats.bronzeBushing,
    false,
  );
  rearEyeBronze.position.x = -bodyLen * 0.5 - outerR * 0.85;
  hydWeldedGroup.add(rearEyeBronze);

  const rearZerk = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.CylinderGeometry(0.011, 0.015, 0.036, 8)),
    mats.brassFitting,
    false,
  );
  rearZerk.position.set(-bodyLen * 0.5 - outerR * 0.85, outerR * 1.08, 0);
  hydWeldedGroup.add(rearZerk);

  // Front threaded hydraulic gland (Nez / Presse-étoupe) with bronze guide + blue rod seal + blue dust wiper
  const frontGlandX = bodyLen * 0.5 - glandT * 0.5;
  const frontGlandBody = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.CylinderGeometry(outerR * 1.04, outerR * 1.04, glandT, 24)).rotateZ(
      Math.PI / 2,
    ),
    mats.hydSteelCutEdge,
  );
  frontGlandBody.position.x = frontGlandX;
  hydWeldedGroup.add(frontGlandBody);

  // Bronze internal rod guide bushing + blue rod seal + blue wiper visible at front nose
  const frontBronzeGuide = makeMesh(
    'connected_cylinder',
    trackGeo(
      new THREE.CylinderGeometry(rodR * 1.38, rodR * 1.38, glandT * 0.45, 20),
    ).rotateZ(Math.PI / 2),
    mats.bronzeBushing,
    false,
  );
  frontBronzeGuide.position.x = frontGlandX - glandT * 0.15;
  hydWeldedGroup.add(frontBronzeGuide);

  const frontBlueRodSeal = makeMesh(
    'connected_cylinder',
    trackGeo(
      new THREE.CylinderGeometry(rodR * 1.36, rodR * 1.36, glandT * 0.16, 20),
    ).rotateZ(Math.PI / 2),
    mats.blueSeal,
    false,
  );
  frontBlueRodSeal.position.x = frontGlandX + glandT * 0.2;
  hydWeldedGroup.add(frontBlueRodSeal);

  const frontBlueWiper = makeMesh(
    'connected_cylinder',
    trackGeo(
      new THREE.CylinderGeometry(rodR * 1.28, rodR * 1.28, 0.022, 20),
    ).rotateZ(Math.PI / 2),
    mats.blueSeal,
    false,
  );
  frontBlueWiper.position.x = bodyLen * 0.5 + 0.011;
  hydWeldedGroup.add(frontBlueWiper);

  // Welded radial 3/8" BSP port bosses on top (A & B) with brass thread liners
  for (const px of [portAX, portBX]) {
    const bossH = portTopY - outerR * 0.85;
    const boss = makeMesh(
      'connected_cylinder',
      trackGeo(new THREE.CylinderGeometry(boreRadius * 0.36, boreRadius * 0.4, bossH, 16)),
      mats.hydSteelDark,
    );
    boss.position.set(px, outerR * 0.85 + bossH * 0.5, 0);
    hydWeldedGroup.add(boss);

    const threadRing = makeMesh(
      'connected_cylinder',
      trackGeo(
        new THREE.CylinderGeometry(boreRadius * 0.24, boreRadius * 0.24, bossH * 0.45, 16),
      ),
      mats.brassFitting,
      false,
    );
    threadRing.position.set(px, portTopY - bossH * 0.2, 0);
    hydWeldedGroup.add(threadRing);

    // Lower cushioning needle screw (Vis d'amortissement, matching Euromat CAD)
    const cushScrew = makeMesh(
      'connected_cylinder',
      trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.055, 6)).rotateX(Math.PI / 2),
      mats.boltDark,
      false,
    );
    cushScrew.position.set(px, -outerR * 0.72, outerR * 0.76);
    hydWeldedGroup.add(cushScrew);
  }

  // =========================================================================
  // 4. VARIANT B: HYDRAULIC MILL-TYPE HEAVY (Cowan Dynamics Modèle R)
  // =========================================================================
  const hydMillGroup = new THREE.Group();
  grp.add(hydMillGroup);

  const millOuterR = outerR * 1.15;
  const millBarrel = buildCutawayTube(
    millOuterR,
    boreRadius * 0.97,
    bodyLen,
    mats.millSteelHeavy,
    mats.hydSteelCutEdge,
  );
  hydMillGroup.add(millBarrel.tubeGrp);
  hydMillGroup.add(millBarrel.closedBarrel);

  // Heavy bolted circular steel flanges at both ends with 8 socket-head cap screws
  const flangeR = millOuterR * 1.24;
  for (const fx of [-bodyLen * 0.5 + endCapT * 0.55, bodyLen * 0.5 - glandT * 0.45]) {
    const flange = makeMesh(
      'connected_cylinder',
      trackGeo(new THREE.CylinderGeometry(flangeR, flangeR, endCapT * 1.1, 24)).rotateZ(
        Math.PI / 2,
      ),
      mats.millSteelHeavy,
    );
    flange.position.x = fx;
    hydMillGroup.add(flange);

    for (let b = 0; b < 8; b++) {
      const a = (b / 8) * Math.PI * 2;
      const bolt = makeMesh(
        'connected_cylinder',
        trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.036, 6)).rotateZ(Math.PI / 2),
        mats.boltDark,
        false,
      );
      bolt.position.set(
        fx + (fx < 0 ? -endCapT * 0.65 : endCapT * 0.65),
        Math.cos(a) * (flangeR * 0.85),
        Math.sin(a) * (flangeR * 0.85),
      );
      hydMillGroup.add(bolt);
    }
  }

  // Heavy extended bronze gland sleeve (signature of Cowan Dynamics Modèle R)
  const millBronzeGland = makeMesh(
    'connected_cylinder',
    trackGeo(
      new THREE.CylinderGeometry(rodR * 1.48, rodR * 1.48, glandT * 1.15, 22),
    ).rotateZ(Math.PI / 2),
    mats.bronzeBushing,
  );
  millBronzeGland.position.x = bodyLen * 0.5 - glandT * 0.1;
  hydMillGroup.add(millBronzeGland);

  // Heavy bolted rectangular top port manifolds (A & B)
  for (const px of [portAX, portBX]) {
    const blockH = portTopY - millOuterR * 0.65;
    const pBlock = makeMesh(
      'connected_cylinder',
      trackGeo(new THREE.BoxGeometry(boreRadius * 0.95, blockH, boreRadius * 0.95)),
      mats.millSteelHeavy,
    );
    pBlock.position.set(px, millOuterR * 0.65 + blockH * 0.5, 0);
    hydMillGroup.add(pBlock);

    const pBore = makeMesh(
      'connected_cylinder',
      trackGeo(new THREE.CylinderGeometry(boreRadius * 0.26, boreRadius * 0.26, 0.025, 16)),
      mats.brassFitting,
      false,
    );
    pBore.position.set(px, portTopY - 0.008, 0);
    hydMillGroup.add(pBore);
  }

  // Heavy rear trunnion mount block
  const millRearMount = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.BoxGeometry(outerR * 0.9, flangeR * 1.75, flangeR * 1.5)),
    mats.millSteelHeavy,
  );
  millRearMount.position.x = -bodyLen * 0.5 - outerR * 0.4;
  hydMillGroup.add(millRearMount);

  // =========================================================================
  // 5. VARIANT C: PNEUMATIC ISO 15552 (Aignep 50×450 + Chill Elec Schematic)
  // =========================================================================
  const pneuGroup = new THREE.Group();
  grp.add(pneuGroup);

  const pneuBarrel = buildCutawayTube(
    outerR * 0.95,
    boreRadius * 0.97,
    bodyLen - endCapT * 1.8,
    mats.pneuAluBody,
    mats.hydSteelCutEdge,
  );
  pneuGroup.add(pneuBarrel.tubeGrp);
  pneuGroup.add(pneuBarrel.closedBarrel);

  // Two cast-aluminum square ISO 15552 end caps (Culasses avant & arrière carrées)
  const capW = outerR * 2.18;
  const capThick = endCapT * 1.25;
  const pneuRearCap = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.BoxGeometry(capThick, capW, capW)),
    mats.pneuCapCast,
  );
  pneuRearCap.position.x = -bodyLen * 0.5 + capThick * 0.5;
  pneuGroup.add(pneuRearCap);

  const pneuFrontCap = makeMesh(
    'connected_cylinder',
    trackGeo(new THREE.BoxGeometry(capThick, capW, capW)),
    mats.pneuCapCast,
  );
  pneuFrontCap.position.x = bodyLen * 0.5 - capThick * 0.5;
  pneuGroup.add(pneuFrontCap);

  // 4 External steel tie-rods (Tirants ISO 15552) + corner recessed barrel nuts
  const tieOff = capW * 0.4;
  const tieRodGeo = trackGeo(
    new THREE.CylinderGeometry(0.015, 0.015, bodyLen + 0.01, 10),
  ).rotateZ(Math.PI / 2);
  const tieNutGeo = trackGeo(
    new THREE.CylinderGeometry(0.024, 0.024, 0.025, 6),
  ).rotateZ(Math.PI / 2);

  for (const [ty, tz] of [
    [tieOff, tieOff],
    [-tieOff, tieOff],
    [tieOff, -tieOff],
    [-tieOff, -tieOff],
  ] as const) {
    const tr = makeMesh('connected_cylinder', tieRodGeo, mats.zincFerrule, false);
    tr.position.set(0, ty, tz);
    pneuGroup.add(tr);

    for (const nx of [-bodyLen * 0.5 - 0.008, bodyLen * 0.5 + 0.008]) {
      const nut = makeMesh('connected_cylinder', tieNutGeo, mats.boltDark, false);
      nut.position.set(nx, ty, tz);
      pneuGroup.add(nut);
    }
  }

  // Front threaded ISO 15552 aluminum nose collar
  const pneuNose = makeMesh(
    'connected_cylinder',
    trackGeo(
      new THREE.CylinderGeometry(rodR * 1.55, rodR * 1.68, glandT * 0.85, 20),
    ).rotateZ(Math.PI / 2),
    mats.pneuCapCast,
  );
  pneuNose.position.x = bodyLen * 0.5 + glandT * 0.35;
  pneuGroup.add(pneuNose);

  // Compact machined G1/4" threaded port inserts flush on top of BOTH square ISO 15552 end caps
  for (const px of [portAX, portBX]) {
    const insertH = Math.max(0.016, portTopY - capW * 0.5 + 0.01);
    const portInsert = makeMesh(
      'connected_cylinder',
      trackGeo(
        new THREE.CylinderGeometry(
          boreRadius * 0.28,
          boreRadius * 0.3,
          insertH,
          16,
        ),
      ),
      mats.brassFitting,
      false,
    );
    portInsert.position.set(px, portTopY - insertH * 0.5, 0);
    pneuGroup.add(portInsert);
  }

  // =========================================================================
  // UPDATE FUNCTION
  // =========================================================================
  const update = (opts: {
    stroke01: number;
    portA: 'P' | 'T' | 'BLOCKED';
    portB: 'P' | 'T' | 'BLOCKED';
    technology: ActuatorTechnology;
    cutawayOpen: boolean;
  }) => {
    const tech = fixedTechnology ?? opts.technology;
    const isPneu = tech === 'PNEUMATIC_ISO15552';

    hydWeldedGroup.visible = tech === 'HYDRAULIC_WELDED';
    hydMillGroup.visible = tech === 'HYDRAULIC_MILL';
    pneuGroup.visible = tech === 'PNEUMATIC_ISO15552';

    hydBarrel.tubeGrp.visible = opts.cutawayOpen;
    hydBarrel.closedBarrel.visible = !opts.cutawayOpen;
    millBarrel.tubeGrp.visible = opts.cutawayOpen;
    millBarrel.closedBarrel.visible = !opts.cutawayOpen;
    pneuBarrel.tubeGrp.visible = opts.cutawayOpen;
    pneuBarrel.closedBarrel.visible = !opts.cutawayOpen;

    // Hydraulic has clevis eye; Pneumatic ISO 15552 has threaded rod + locknut
    rodEyeGroup.visible = !isPneu;
    // Slightly thicker rod visual scale for Heavy Mill Type, leaner for Pneumatic
    const rodRadialScale =
      tech === 'HYDRAULIC_MILL' ? 1.18 : tech === 'PNEUMATIC_ISO15552' ? 0.78 : 1.0;
    rodShaft.scale.set(1, rodRadialScale, rodRadialScale);

    // Exact pure chamber geometry solver -> scale along X (NOT Y!)
    const layout = computeCylinderChamberLayout(
      bodyLen,
      endCapT,
      glandT,
      pistonT,
      opts.stroke01,
    );
    pistonGroup.position.x = layout.pistonCenterX;

    chamberAMesh.visible = opts.cutawayOpen;
    chamberBMesh.visible = opts.cutawayOpen;
    chamberAMesh.scale.set(layout.chamberALen, 1, 1);
    chamberAMesh.position.x = layout.chamberACenterX;
    chamberBMesh.scale.set(layout.chamberBLen, 1, 1);
    chamberBMesh.position.x = layout.chamberBCenterX;

    applyFluidColor(fluidAMat, opts.portA, isPneu);
    applyFluidColor(fluidBMat, opts.portB, isPneu);
  };

  return { grp, portALocal, portBLocal, update };
}

/**
 * Builds a single realistic hydraulic/pneumatic flexible hose with selectable
 * crimped fitting head at the cylinder port (`STRAIGHT_SWIVEL`, `ELBOW_90`, `BANJO_BOLT`)
 * plus live pressure-state collar rings at both ends so the user sees authentic
 * black 2SN / blue 4SP rubber hoses AND live Red(P) / Cyan(T) flow diagnostics.
 */
function buildSingleFlexibleHose(
  bag: BuilderResourceBag,
  makeMesh: MakeTaggedMesh,
  mats: SharedActuatorMaterials,
  valvePortPos: THREE.Vector3,
  cylPortPos: THREE.Vector3,
  midArcLiftY: number,
  midArcZ: number,
  flowRingMat: THREE.MeshStandardMaterial,
  hoseRadiusBase: number,
) {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    bag.geometries.add(g);
    return g;
  };

  const grp = new THREE.Group();

  // Valve-side crimped fitting + male adapter + flow status collar (exiting rear -Z cleanly)
  const vExitDirZ = valvePortPos.z < 0 ? -1 : 1;
  const vAdapter = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 1.45, hoseRadiusBase * 1.45, 0.036, 6))
      .rotateX(Math.PI / 2),
    mats.brassFitting,
    false,
  );
  vAdapter.position.copy(valvePortPos);
  grp.add(vAdapter);

  const vFerrule = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 1.38, hoseRadiusBase * 1.38, 0.055, 16))
      .rotateX(Math.PI / 2),
    mats.zincFerrule,
    false,
  );
  vFerrule.position.set(valvePortPos.x, valvePortPos.y, valvePortPos.z + vExitDirZ * 0.042);
  grp.add(vFerrule);

  const vFlowRing = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TorusGeometry(hoseRadiusBase * 1.48, hoseRadiusBase * 0.28, 8, 18)),
    flowRingMat,
    false,
  );
  vFlowRing.position.set(valvePortPos.x, valvePortPos.y, valvePortPos.z + vExitDirZ * 0.072);
  grp.add(vFlowRing);
  const valveCurveAnchor = new THREE.Vector3(
    valvePortPos.x,
    valvePortPos.y,
    valvePortPos.z + vExitDirZ * 0.068,
  );

  // Helper: build grooved crimped steel ferrule along local +Y
  const buildFerrule = (r: number, len: number) => {
    const fGrp = new THREE.Group();
    fGrp.add(
      makeMesh(
        'flexible_hoses_fittings',
        trackGeo(new THREE.CylinderGeometry(r * 1.36, r * 1.36, len, 16)),
        mats.zincFerrule,
        false,
      ),
    );
    for (const gy of [-len * 0.25, 0, len * 0.25]) {
      const groove = makeMesh(
        'flexible_hoses_fittings',
        trackGeo(new THREE.TorusGeometry(r * 1.38, r * 0.12, 6, 16)).rotateX(Math.PI / 2),
        mats.boltDark,
        false,
      );
      groove.position.y = gy;
      fGrp.add(groove);
    }
    return fGrp;
  };

  // --- CYLINDER-PORT FITTING VARIANT 1: STRAIGHT SWIVEL (Écrou tournant droit) ---
  const straightGrp = new THREE.Group();
  straightGrp.position.copy(cylPortPos);
  grp.add(straightGrp);

  const stNipple = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 1.42, hoseRadiusBase * 1.42, 0.036, 6)),
    mats.brassFitting,
    false,
  );
  stNipple.position.y = 0.018;
  straightGrp.add(stNipple);

  const stSwivelNut = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 1.65, hoseRadiusBase * 1.65, 0.044, 6)),
    mats.zincFerrule,
    false,
  );
  stSwivelNut.position.y = 0.056;
  straightGrp.add(stSwivelNut);

  const stFerrule = buildFerrule(hoseRadiusBase, 0.072);
  stFerrule.position.y = 0.112;
  straightGrp.add(stFerrule);

  const stFlowRing = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TorusGeometry(hoseRadiusBase * 1.48, hoseRadiusBase * 0.26, 8, 18)).rotateX(
      Math.PI / 2,
    ),
    flowRingMat,
    false,
  );
  stFlowRing.position.y = 0.15;
  straightGrp.add(stFlowRing);

  const straightStart = new THREE.Vector3(cylPortPos.x, cylPortPos.y + 0.145, cylPortPos.z);
  const straightCurve = new THREE.CatmullRomCurve3([
    valveCurveAnchor,
    new THREE.Vector3(
      (valvePortPos.x + cylPortPos.x) * 0.35,
      Math.max(valvePortPos.y, cylPortPos.y) + midArcLiftY * 0.55,
      midArcZ,
    ),
    new THREE.Vector3(
      cylPortPos.x - 0.14,
      cylPortPos.y + 0.26 + midArcLiftY * 0.25,
      midArcZ * 0.55,
    ),
    new THREE.Vector3(cylPortPos.x, cylPortPos.y + 0.22, cylPortPos.z - 0.02),
    straightStart,
  ]);

  // --- CYLINDER-PORT FITTING VARIANT 2: ELBOW 90° (Coude 90° serti) ---
  const elbowGrp = new THREE.Group();
  elbowGrp.position.copy(cylPortPos);
  grp.add(elbowGrp);

  const elNut = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 1.62, hoseRadiusBase * 1.62, 0.04, 6)),
    mats.zincFerrule,
    false,
  );
  elNut.position.y = 0.02;
  elbowGrp.add(elNut);

  // Swept 90° steel elbow turning smoothly toward (-X, -Z) behind the cylinder!
  const elArc = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.036, 0),
    new THREE.Vector3(0, 0.088, 0),
    new THREE.Vector3(-0.028, 0.118, -0.024),
    new THREE.Vector3(-0.082, 0.124, -0.056),
  ]);
  const elBend = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TubeGeometry(elArc, 14, hoseRadiusBase * 0.92, 12, false)),
    mats.zincFerrule,
    false,
  );
  elbowGrp.add(elBend);

  const elFerrule = buildFerrule(hoseRadiusBase, 0.068);
  elFerrule.rotation.z = Math.PI / 2;
  elFerrule.rotation.y = -0.35;
  elFerrule.position.set(-0.112, 0.124, -0.068);
  elbowGrp.add(elFerrule);

  const elFlowRing = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TorusGeometry(hoseRadiusBase * 1.48, hoseRadiusBase * 0.26, 8, 18)).rotateY(
      Math.PI / 2 - 0.35,
    ),
    flowRingMat,
    false,
  );
  elFlowRing.position.set(-0.146, 0.124, -0.08);
  elbowGrp.add(elFlowRing);

  const elbowCurve = new THREE.CatmullRomCurve3([
    valveCurveAnchor,
    new THREE.Vector3(
      (valvePortPos.x + cylPortPos.x) * 0.36,
      Math.max(valvePortPos.y + 0.14, cylPortPos.y + 0.12 + midArcLiftY * 0.35),
      midArcZ,
    ),
    new THREE.Vector3(
      cylPortPos.x - 0.28,
      cylPortPos.y + 0.14 + midArcLiftY * 0.2,
      midArcZ * 0.72,
    ),
    new THREE.Vector3(cylPortPos.x - 0.142, cylPortPos.y + 0.124, cylPortPos.z - 0.078),
  ]);

  // --- CYLINDER-PORT FITTING VARIANT 3: BANJO + HOLLOW BOLT + 2 COPPER WASHERS ---
  const banjoGrp = new THREE.Group();
  banjoGrp.position.copy(cylPortPos);
  grp.add(banjoGrp);

  // Bottom copper crush washer (Joint cuivre 1 — crisp flat copper ring!)
  const cuBottom = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 1.72, hoseRadiusBase * 1.72, 0.01, 20)),
    mats.copperWasher,
    false,
  );
  cuBottom.position.y = 0.005;
  banjoGrp.add(cuBottom);

  // Forged Banjo eye ring
  const banjoEye = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 1.82, hoseRadiusBase * 1.82, 0.044, 20)),
    mats.zincFerrule,
    false,
  );
  banjoEye.position.y = 0.032;
  banjoGrp.add(banjoEye);

  // Top copper crush washer (Joint cuivre 2 — crisp flat copper ring!)
  const cuTop = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 1.72, hoseRadiusBase * 1.72, 0.01, 20)),
    mats.copperWasher,
    false,
  );
  cuTop.position.y = 0.059;
  banjoGrp.add(cuTop);

  // Hexagonal hollow Banjo bolt head (Vis creuse)
  const banjoBoltHead = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 1.38, hoseRadiusBase * 1.38, 0.03, 6)),
    mats.hydSteelCutEdge,
    false,
  );
  banjoBoltHead.position.y = 0.079;
  banjoGrp.add(banjoBoltHead);

  // Side Banjo stem + crimped ferrule exiting cleanly toward (-X, -Z) at low profile
  const banjoStem = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 0.9, hoseRadiusBase * 0.9, 0.046, 12))
      .rotateZ(Math.PI / 2),
    mats.zincFerrule,
    false,
  );
  banjoStem.rotation.y = -0.38;
  banjoStem.position.set(-0.04, 0.032, -0.016);
  banjoGrp.add(banjoStem);

  const banjoFerrule = buildFerrule(hoseRadiusBase, 0.064);
  banjoFerrule.rotation.z = Math.PI / 2;
  banjoFerrule.rotation.y = -0.38;
  banjoFerrule.position.set(-0.082, 0.032, -0.034);
  banjoGrp.add(banjoFerrule);

  const banjoFlowRing = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TorusGeometry(hoseRadiusBase * 1.48, hoseRadiusBase * 0.26, 8, 18)).rotateY(
      Math.PI / 2 - 0.38,
    ),
    flowRingMat,
    false,
  );
  banjoFlowRing.position.set(-0.114, 0.032, -0.048);
  banjoGrp.add(banjoFlowRing);

  const banjoCurve = new THREE.CatmullRomCurve3([
    valveCurveAnchor,
    new THREE.Vector3(
      (valvePortPos.x + cylPortPos.x) * 0.36,
      Math.max(valvePortPos.y + 0.1, cylPortPos.y + 0.06 + midArcLiftY * 0.22),
      midArcZ,
    ),
    new THREE.Vector3(cylPortPos.x - 0.26, cylPortPos.y + 0.055 + midArcLiftY * 0.15, midArcZ * 0.72),
    new THREE.Vector3(cylPortPos.x - 0.112, cylPortPos.y + 0.032, cylPortPos.z - 0.047),
  ]);

  // --- PNEUMATIC PUSH-IN COLLAR OVERLAY (visible only when technology === PNEUMATIC_ISO15552) ---
  const pneuPushCollar = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.CylinderGeometry(hoseRadiusBase * 1.25, hoseRadiusBase * 1.25, 0.02, 16)),
    mats.pneuCollarBlue,
    false,
  );
  pneuPushCollar.position.set(cylPortPos.x, cylPortPos.y + 0.082, cylPortPos.z);
  grp.add(pneuPushCollar);

  // Build 3 hose tubes (2SN / 4SP / Pneumatic share curves & swap material/radius cleanly)
  const hoseMeshStraight2SN = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TubeGeometry(straightCurve, 28, hoseRadiusBase, 10, false)),
    mats.hoseRubber2SN,
    false,
  );
  const hoseMeshStraight4SP = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TubeGeometry(straightCurve, 28, hoseRadiusBase * 1.32, 10, false)),
    mats.hoseBlue4SP,
    false,
  );
  const hoseMeshElbow2SN = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TubeGeometry(elbowCurve, 28, hoseRadiusBase, 10, false)),
    mats.hoseRubber2SN,
    false,
  );
  const hoseMeshElbow4SP = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TubeGeometry(elbowCurve, 28, hoseRadiusBase * 1.32, 10, false)),
    mats.hoseBlue4SP,
    false,
  );
  const hoseMeshBanjo2SN = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TubeGeometry(banjoCurve, 28, hoseRadiusBase, 10, false)),
    mats.hoseRubber2SN,
    false,
  );
  const hoseMeshBanjo4SP = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TubeGeometry(banjoCurve, 28, hoseRadiusBase * 1.32, 10, false)),
    mats.hoseBlue4SP,
    false,
  );

  // Sleek blue PU pneumatic tubes
  const hoseMeshStraightPneu = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TubeGeometry(straightCurve, 24, hoseRadiusBase * 0.72, 8, false)),
    mats.pneuTubeBlue,
    false,
  );
  const hoseMeshElbowPneu = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TubeGeometry(elbowCurve, 24, hoseRadiusBase * 0.72, 8, false)),
    mats.pneuTubeBlue,
    false,
  );
  const hoseMeshBanjoPneu = makeMesh(
    'flexible_hoses_fittings',
    trackGeo(new THREE.TubeGeometry(banjoCurve, 24, hoseRadiusBase * 0.72, 8, false)),
    mats.pneuTubeBlue,
    false,
  );

  grp.add(
    hoseMeshStraight2SN,
    hoseMeshStraight4SP,
    hoseMeshElbow2SN,
    hoseMeshElbow4SP,
    hoseMeshBanjo2SN,
    hoseMeshBanjo4SP,
    hoseMeshStraightPneu,
    hoseMeshElbowPneu,
    hoseMeshBanjoPneu,
  );

  const update = (opts: {
    technology: ActuatorTechnology;
    fittingHead: HoseFittingHead;
    pressureClass: HosePressureClass;
  }) => {
    const isPneu = opts.technology === 'PNEUMATIC_ISO15552';
    const is4SP = !isPneu && opts.pressureClass === 'EN856_4SP';
    const is2SN = !isPneu && opts.pressureClass === 'EN853_2SN';

    straightGrp.visible = opts.fittingHead === 'STRAIGHT_SWIVEL';
    elbowGrp.visible = opts.fittingHead === 'ELBOW_90';
    banjoGrp.visible = opts.fittingHead === 'BANJO_BOLT';
    pneuPushCollar.visible = isPneu && opts.fittingHead === 'STRAIGHT_SWIVEL';

    hoseMeshStraight2SN.visible = is2SN && opts.fittingHead === 'STRAIGHT_SWIVEL';
    hoseMeshStraight4SP.visible = is4SP && opts.fittingHead === 'STRAIGHT_SWIVEL';
    hoseMeshStraightPneu.visible = isPneu && opts.fittingHead === 'STRAIGHT_SWIVEL';

    hoseMeshElbow2SN.visible = is2SN && opts.fittingHead === 'ELBOW_90';
    hoseMeshElbow4SP.visible = is4SP && opts.fittingHead === 'ELBOW_90';
    hoseMeshElbowPneu.visible = isPneu && opts.fittingHead === 'ELBOW_90';

    hoseMeshBanjo2SN.visible = is2SN && opts.fittingHead === 'BANJO_BOLT';
    hoseMeshBanjo4SP.visible = is4SP && opts.fittingHead === 'BANJO_BOLT';
    hoseMeshBanjoPneu.visible = isPneu && opts.fittingHead === 'BANJO_BOLT';
  };

  return { grp, update };
}

export function buildFlexibleHosePair(
  bag: BuilderResourceBag,
  makeMesh: MakeTaggedMesh,
  mats: SharedActuatorMaterials,
  valvePortAPos: THREE.Vector3,
  valvePortBPos: THREE.Vector3,
  cylPortAPos: THREE.Vector3,
  cylPortBPos: THREE.Vector3,
  hoseRadiusBase = 0.02,
): FlexibleHosePairHandle {
  const trackMat = <T extends THREE.Material>(m: T): T => {
    bag.materials.add(m);
    return m;
  };

  const flowRingAMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.25,
      metalness: 0.2,
      toneMapped: false,
    }),
  );
  const flowRingBMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.25,
      metalness: 0.2,
      toneMapped: false,
    }),
  );

  const grp = new THREE.Group();
  const hoseA = buildSingleFlexibleHose(
    bag,
    makeMesh,
    mats,
    valvePortAPos,
    cylPortAPos,
    0.16,
    -0.28,
    flowRingAMat,
    hoseRadiusBase,
  );
  const hoseB = buildSingleFlexibleHose(
    bag,
    makeMesh,
    mats,
    valvePortBPos,
    cylPortBPos,
    0.34,
    -0.38,
    flowRingBMat,
    hoseRadiusBase,
  );

  grp.add(hoseA.grp, hoseB.grp);

  const update = (opts: {
    portA: 'P' | 'T' | 'BLOCKED';
    portB: 'P' | 'T' | 'BLOCKED';
    technology: ActuatorTechnology;
    fittingHead: HoseFittingHead;
    pressureClass: HosePressureClass;
  }) => {
    const isPneu = opts.technology === 'PNEUMATIC_ISO15552';
    hoseA.update(opts);
    hoseB.update(opts);
    applyFluidColor(flowRingAMat, opts.portA, isPneu);
    applyFluidColor(flowRingBMat, opts.portB, isPneu);
  };

  return { grp, update };
}
