import * as THREE from 'three';
import {
  BakeliteScrewPartId,
  BakeliteScrewState,
} from './bakeliteScrewState';
import {
  buildFilleted90PipePolyline,
  buildFlexibleHosePoints,
} from './pipeRoutingMath';

export interface BakeliteScrewAssemblyHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  setSubPartHighlight: (
    selected: BakeliteScrewPartId | null,
    hovered: BakeliteScrewPartId | null,
  ) => void;
  update: (state: BakeliteScrewState) => void;
  dispose: () => void;
}

class VariablePitchScrewHelix extends THREE.Curve<THREE.Vector3> {
  private readonly xStart: number;
  private readonly xEnd: number;
  private readonly outerRadius: number;
  private readonly turns: number;

  constructor(xStart: number, xEnd: number, outerRadius: number, turns: number) {
    super();
    this.xStart = xStart;
    this.xEnd = xEnd;
    this.outerRadius = outerRadius;
    this.turns = turns;
  }

  getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const x = this.xStart + (this.xEnd - this.xStart) * t;
    const angle = t * Math.PI * 2 * this.turns;
    return optionalTarget.set(
      x,
      Math.cos(angle) * this.outerRadius,
      Math.sin(angle) * this.outerRadius,
    );
  }
}

function createZoneLegendTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1024, 128);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 1016, 120);

    const zones = [
      { x: 18, w: 230, color: '#ef4444', title: 'ZONE 3 · DOSAGE / MATELAS', sub: 'CLAPET ANTI-RETOUR · 95°C' },
      { x: 266, w: 340, color: '#f59e0b', title: 'ZONE 2 · COMPRESSION & PLASTIFICATION', sub: 'COEUR CONIQUE · CISAILLEMENT · HUILE 90°C' },
      { x: 624, w: 382, color: '#38bdf8', title: 'ZONE 1 · ALIMENTATION (TRÉMIE)', sub: 'FILETS PROFONDS · POUDRE BAKÉLITE · 45–70°C' },
    ];
    for (const z of zones) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(z.x, 16, z.w, 96);
      ctx.fillStyle = z.color;
      ctx.fillRect(z.x, 16, z.w, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(z.title, z.x + z.w / 2, 58);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px monospace';
      ctx.fillText(z.sub, z.x + z.w / 2, 92);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dedicated Modular 3D Assembly of the BILLION H 485/140 Bakelite Plasticizing Screw,
 * Copper Oil-Heated Barrel (`Fourreau`), 3-Piece Sliding Check-Ring Valve (`Clapet anti-retour`:
 * `Pointe` + `Bague de retenue` + `Siège`), Conical Hopper (`Trémie`), and Hot Mold Cavity (`175°C`).
 */
export function buildBakeliteScrewAssembly(
  maxAnisotropy = 4,
  enableShadows = true,
): BakeliteScrewAssemblyHandle {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const interactables: THREE.Object3D[] = [];
  const subPartMaterials = new Map<BakeliteScrewPartId, THREE.MeshStandardMaterial[]>();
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
    partId: BakeliteScrewPartId,
    params: THREE.MeshStandardMaterialParameters,
    allowHighlight = true,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(new THREE.MeshStandardMaterial(params));
    if (allowHighlight) {
      const list = subPartMaterials.get(partId) ?? [];
      list.push(mat);
      subPartMaterials.set(partId, list);
      baseEmissive.set(mat, {
        hex: mat.emissive.getHex(),
        intensity: mat.emissiveIntensity,
      });
    }
    return mat;
  };

  const addMesh = (
    parent: THREE.Object3D,
    partId: BakeliteScrewPartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast = enableShadows,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = enableShadows;
    m.userData.bakeliteScrewPartId = partId;
    interactables.push(m);
    parent.add(m);
    return m;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'BakeliteScrewStandaloneAssembly';

  const axisY = 0.72;
  const barrelStartX = -1.1;
  const barrelEndX = 1.28;
  const barrelLen = barrelEndX - barrelStartX;
  const barrelMidX = (barrelStartX + barrelEndX) * 0.5;
  const barrelInnerR = 0.155;
  const barrelOuterR = 0.21;

  // Materials
  const barrelSteelMat = makeMat('barrel_cylinder', {
    color: 0x475569,
    roughness: 0.3,
    metalness: 0.84,
    side: THREE.DoubleSide,
  });
  const barrelCutFaceMat = makeMat('barrel_cylinder', {
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.88,
  });
  const copperOilMat = makeMat('copper_oil_coils', {
    color: 0xd97736,
    roughness: 0.22,
    metalness: 0.9,
  });
  const headerCopperMat = makeMat('thermoregulator_headers', {
    color: 0xc2652a,
    roughness: 0.26,
    metalness: 0.88,
  });
  const brassFittingMat = makeMat('thermoregulator_headers', {
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.86,
  });
  const braidedHoseMat = makeMat('thermoregulator_headers', {
    color: 0x334155,
    roughness: 0.52,
    metalness: 0.58,
  });
  const hopperSteelMat = makeMat('feed_hopper', {
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.76,
    side: THREE.DoubleSide,
  });
  const bakelitePowderMat = makeMat(
    'feed_hopper',
    {
      color: 0x452b1f,
      roughness: 0.82,
      metalness: 0.05,
    },
    false,
  );
  const screwChromeMat = makeMat('helical_screw', {
    color: 0xe2e8f0,
    roughness: 0.15,
    metalness: 0.95,
  });
  const screwFlightMat = makeMat('helical_screw', {
    color: 0x38bdf8,
    roughness: 0.2,
    metalness: 0.86,
  });
  // Distinct 3-piece Clapet Anti-Retour materials (Pointe chrome, Bague bright gold, Siège dark tool-steel)
  const clapetPointeMat = makeMat('check_ring_clapet', {
    color: 0xf1f5f9,
    roughness: 0.14,
    metalness: 0.96,
  });
  const clapetBagueMat = makeMat('check_ring_clapet', {
    color: 0xf59e0b,
    emissive: 0x92400e,
    emissiveIntensity: 0.22,
    roughness: 0.22,
    metalness: 0.86,
  });
  const clapetSiegeMat = makeMat('check_ring_clapet', {
    color: 0x1e293b,
    roughness: 0.28,
    metalness: 0.88,
  });
  const meltCushionMat = makeMat(
    'melt_cushion_zone',
    {
      color: 0xea580c,
      emissive: 0xc2410c,
      emissiveIntensity: 0.42,
      roughness: 0.34,
      metalness: 0.08,
    },
    false,
  );
  const compressionMeltMat = makeMat(
    'melt_cushion_zone',
    {
      color: 0xb45309,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.28,
      roughness: 0.48,
      metalness: 0.06,
    },
    false,
  );
  const leakGlowMat = makeMat(
    'check_ring_clapet',
    {
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.1,
    },
    false,
  );
  const nozzleMat = makeMat('nozzle_mold_gate', {
    color: 0xdbe3ec,
    roughness: 0.16,
    metalness: 0.94,
  });
  const moldBlockMat = makeMat('nozzle_mold_gate', {
    color: 0x3b4859,
    roughness: 0.32,
    metalness: 0.82,
    side: THREE.DoubleSide,
  });
  const moldPartMat = makeMat(
    'nozzle_mold_gate',
    {
      color: 0xf97316,
      emissive: 0x9a3412,
      emissiveIntensity: 0.36,
      roughness: 0.32,
      metalness: 0.08,
    },
    false,
  );

  // Front cutaway cover group (hides when cutawayOpen === true!)
  const cutawayCoverGroup = new THREE.Group();
  cutawayCoverGroup.name = 'BakeliteBarrelCutawayCover';
  rootGroup.add(cutawayCoverGroup);

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. NITRIDED BARREL (FOURREAU) + SUPPORT PEDESTALS + 3-ZONE LEGEND PLAQUE
  // ═══════════════════════════════════════════════════════════════════════════
  const barrelRearGeo = trackGeo(
    new THREE.CylinderGeometry(
      barrelOuterR,
      barrelOuterR,
      barrelLen,
      28,
      1,
      true,
      Math.PI / 2,
      Math.PI,
    ),
  );
  barrelRearGeo.rotateZ(Math.PI / 2);
  const barrelRear = addMesh(rootGroup, 'barrel_cylinder', barrelRearGeo, barrelSteelMat);
  barrelRear.position.set(barrelMidX, axisY, 0);

  const barrelInnerRearGeo = trackGeo(
    new THREE.CylinderGeometry(
      barrelInnerR,
      barrelInnerR,
      barrelLen,
      28,
      1,
      true,
      Math.PI / 2,
      Math.PI,
    ),
  );
  barrelInnerRearGeo.rotateZ(Math.PI / 2);
  const barrelInnerRear = addMesh(
    rootGroup,
    'barrel_cylinder',
    barrelInnerRearGeo,
    barrelCutFaceMat,
    false,
  );
  barrelInnerRear.position.set(barrelMidX, axisY, 0);

  // Top & Bottom machined cutaway wall lips along Z = 0 so the barrel wall thickness looks solid!
  const wallThick = barrelOuterR - barrelInnerR;
  const cutLipGeo = trackGeo(new THREE.BoxGeometry(barrelLen, wallThick, 0.014));
  for (const sy of [-1, 1]) {
    const lip = addMesh(rootGroup, 'barrel_cylinder', cutLipGeo, barrelCutFaceMat, false);
    lip.position.set(barrelMidX, axisY + sy * (barrelInnerR + wallThick * 0.5), 0);
  }

  // Front toggleable 180° barrel shell
  const barrelFrontGeo = trackGeo(
    new THREE.CylinderGeometry(
      barrelOuterR,
      barrelOuterR,
      barrelLen,
      28,
      1,
      true,
      -Math.PI / 2,
      Math.PI,
    ),
  );
  barrelFrontGeo.rotateZ(Math.PI / 2);
  const barrelFront = addMesh(
    cutawayCoverGroup,
    'barrel_cylinder',
    barrelFrontGeo,
    barrelSteelMat,
  );
  barrelFront.position.set(barrelMidX, axisY, 0);

  // Machined barrel support saddles anchoring barrel cleanly onto studio pedestal (y = 0)
  const saddleGeo = trackGeo(new THREE.BoxGeometry(0.18, axisY - barrelOuterR, 0.44));
  for (const sx of [-0.95, 1.15]) {
    const saddle = addMesh(rootGroup, 'barrel_cylinder', saddleGeo, barrelSteelMat);
    saddle.position.set(sx, (axisY - barrelOuterR) * 0.5, 0);
  }

  // Crisp 3-Zone Engineering Legend Plaque mounted along the front bench apron
  const legendTex = createZoneLegendTexture();
  legendTex.anisotropy = Math.min(4, maxAnisotropy);
  textures.add(legendTex);
  const legendMat = trackMat(
    new THREE.MeshBasicMaterial({ map: legendTex }),
  );
  const legendPlaque = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.38, 0.3)),
    legendMat,
  );
  legendPlaque.position.set(0.08, 0.17, 0.38);
  legendPlaque.rotation.x = -0.35;
  rootGroup.add(legendPlaque);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. COPPER HOT-OIL CIRCULATION COILS + PARALLEL 90° HEADERS & FLEXIBLES
  // ═══════════════════════════════════════════════════════════════════════════
  const coilRearGeo = trackGeo(
    new THREE.TorusGeometry(barrelOuterR + 0.032, 0.024, 12, 24, Math.PI),
  );
  coilRearGeo.rotateZ(Math.PI / 2);
  coilRearGeo.rotateY(-Math.PI / 2);

  const coilFrontGeo = trackGeo(
    new THREE.TorusGeometry(barrelOuterR + 0.032, 0.024, 12, 24, Math.PI),
  );
  coilFrontGeo.rotateZ(Math.PI / 2);
  coilFrontGeo.rotateY(Math.PI / 2);

  for (let i = 0; i < 15; i++) {
    const cx = -0.98 + i * 0.135;
    if (cx > 0.72) continue; // Keep Hopper feed throat clear
    const rCoil = addMesh(rootGroup, 'copper_oil_coils', coilRearGeo, copperOilMat);
    rCoil.position.set(cx, axisY, 0);

    const fCoil = addMesh(cutawayCoverGroup, 'copper_oil_coils', coilFrontGeo, copperOilMat);
    fCoil.position.set(cx, axisY, 0);
  }

  // Twin strictly 90°-bent parallel Copper Supply (Aller) & Return (Retour) Headers along rear of barrel
  const buildTubeFromPts = (
    pts: { x: number; y: number; z: number }[],
    radius: number,
    mat: THREE.Material,
    partId: BakeliteScrewPartId,
  ) => {
    const vecs = pts.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.15);
    const geo = trackGeo(new THREE.TubeGeometry(curve, Math.max(24, vecs.length * 3), radius, 10, false));
    addMesh(rootGroup, partId, geo, mat, false);
  };

  const supplyHeaderPts = buildFilleted90PipePolyline(
    [
      { x: -1.16, y: axisY + 0.24, z: -0.2 },
      { x: -1.16, y: axisY + 0.34, z: -0.2 },
      { x: 1.42, y: axisY + 0.34, z: -0.2 },
      { x: 1.42, y: 0.32, z: -0.2 },
      { x: 1.42, y: 0.32, z: -0.44 },
    ],
    0.055,
  );
  const returnHeaderPts = buildFilleted90PipePolyline(
    [
      { x: -1.04, y: axisY + 0.22, z: -0.32 },
      { x: -1.04, y: axisY + 0.22, z: -0.32 },
      { x: 1.54, y: axisY + 0.22, z: -0.32 },
      { x: 1.54, y: 0.22, z: -0.32 },
      { x: 1.54, y: 0.22, z: -0.44 },
    ],
    0.055,
  );
  buildTubeFromPts(supplyHeaderPts, 0.024, headerCopperMat, 'thermoregulator_headers');
  buildTubeFromPts(returnHeaderPts, 0.024, headerCopperMat, 'thermoregulator_headers');

  // Brass compression unions + parallel Stauff pipe clamps along rear headers
  const unionGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 10));
  for (const ux of [-0.72, -0.06, 0.58]) {
    const u = addMesh(rootGroup, 'thermoregulator_headers', unionGeo, brassFittingMat, false);
    u.position.set(ux, axisY + 0.27, -0.2);
  }
  // Twin braided flexible hoses connecting the 90° copper headers to the bench thermal-oil ports
  const flexSupply = buildFlexibleHosePoints(
    { x: 1.42, y: 0.32, z: -0.44 },
    { x: 1.72, y: 0.08, z: -0.58 },
    { x: 0, y: 0, z: -1 },
    { x: 0, y: 1, z: 0 },
    0.08,
    -0.06,
  );
  const flexReturn = buildFlexibleHosePoints(
    { x: 1.54, y: 0.22, z: -0.44 },
    { x: 1.84, y: 0.08, z: -0.58 },
    { x: 0, y: 0, z: -1 },
    { x: 0, y: 1, z: 0 },
    0.07,
    -0.06,
  );
  buildTubeFromPts(flexSupply, 0.026, braidedHoseMat, 'thermoregulator_headers');
  buildTubeFromPts(flexReturn, 0.026, braidedHoseMat, 'thermoregulator_headers');

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. CONICAL BAKELITE FEED HOPPER (`Trémie`) WITH CUTAWAY PHENOLIC POWDER CONE
  // ═══════════════════════════════════════════════════════════════════════════
  const hopperGroup = new THREE.Group();
  hopperGroup.position.set(0.96, axisY + barrelOuterR, 0);
  rootGroup.add(hopperGroup);

  const hopperRearGeo = trackGeo(
    new THREE.CylinderGeometry(0.38, 0.12, 0.56, 24, 1, true, Math.PI / 2, Math.PI),
  );
  const hopperRear = addMesh(hopperGroup, 'feed_hopper', hopperRearGeo, hopperSteelMat);
  hopperRear.position.set(0, 0.32, 0);

  const hopperFrontGeo = trackGeo(
    new THREE.CylinderGeometry(0.38, 0.12, 0.56, 24, 1, true, -Math.PI / 2, Math.PI),
  );
  const hopperFront = addMesh(
    cutawayCoverGroup,
    'feed_hopper',
    hopperFrontGeo,
    hopperSteelMat,
  );
  hopperFront.position.set(0.96, axisY + barrelOuterR + 0.32, 0);

  // Granular dark phenolic Bakelite powder fill inside the Hopper throat
  const powderConeGeo = trackGeo(new THREE.CylinderGeometry(0.31, 0.11, 0.44, 20));
  const powderCone = addMesh(
    hopperGroup,
    'feed_hopper',
    powderConeGeo,
    bakelitePowderMat,
    false,
  );
  powderCone.position.set(0, 0.25, 0);

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. TAPERED-CORE HELICAL SCREW (`Vis de plastification`) + 3-PIECE SLIDING
  //    CHECK-RING VALVE (`Clapet anti-retour`: Pointe · Bague · Siège)
  // ═══════════════════════════════════════════════════════════════════════════
  const screwTranslateGroup = new THREE.Group();
  screwTranslateGroup.name = 'BakeliteScrewTranslatingGroup';
  screwTranslateGroup.position.set(0, axisY, 0);
  rootGroup.add(screwTranslateGroup);

  const screwSpinGroup = new THREE.Group();
  screwSpinGroup.name = 'BakeliteScrewSpinGroup';
  screwTranslateGroup.add(screwSpinGroup);

  // Authentic variable-diameter screw root profile (LatheGeometry rotated along +X):
  // Rear Zone 1 (Feed) = thin root r=0.068 -> deep flights;
  // Mid Zone 2 (Compression) = tapers up to r=0.112 -> compresses Bakelite tightly!
  const rootProfile = [
    new THREE.Vector2(0.112, -0.78), // front shoulder behind Siège
    new THREE.Vector2(0.112, -0.25), // end of Compression zone (shallow channel)
    new THREE.Vector2(0.068, 0.52),  // Feed zone under Hopper (deep channel)
    new THREE.Vector2(0.068, 1.25),  // rear shaft extending to drive coupling
    new THREE.Vector2(0.082, 1.28),
    new THREE.Vector2(0.082, 1.56),  // rear splined coupling end
  ];
  const screwCoreGeo = trackGeo(new THREE.LatheGeometry(rootProfile, 24));
  screwCoreGeo.rotateZ(-Math.PI / 2);
  addMesh(screwSpinGroup, 'helical_screw', screwCoreGeo, screwChromeMat);

  // Continuous 3D Helical Screw Flights (12 turns from front of Siège back past Hopper)
  const helixCurve = new VariablePitchScrewHelix(-0.74, 1.18, 0.132, 12);
  const helixGeo = trackGeo(new THREE.TubeGeometry(helixCurve, 220, 0.021, 8, false));
  addMesh(screwSpinGroup, 'helical_screw', helixGeo, screwFlightMat);

  // Bakelite material fill inside the screw channels (transitions visually from Powder -> Molten Paste!)
  const feedFillGeo = trackGeo(new THREE.CylinderGeometry(0.118, 0.122, 0.72, 18));
  feedFillGeo.rotateZ(Math.PI / 2);
  const feedFill = addMesh(
    screwSpinGroup,
    'melt_cushion_zone',
    feedFillGeo,
    bakelitePowderMat,
    false,
  );
  feedFill.position.set(0.84, 0, 0);

  const compFillGeo = trackGeo(new THREE.CylinderGeometry(0.126, 0.134, 1.15, 18));
  compFillGeo.rotateZ(Math.PI / 2);
  const compFill = addMesh(
    screwSpinGroup,
    'melt_cushion_zone',
    compFillGeo,
    compressionMeltMat,
    false,
  );
  compFill.position.set(-0.14, 0, 0);

  // --- 4B. 3-PIECE SLIDING CHECK-RING VALVE (`Clapet Anti-Retour` at x = -1.08..-0.76) ---
  const clapetBaseX = -0.78;

  // Piece 1: `Siège` (Rear stationary sealing seat ring fixed on screw shoulder at x = -0.78)
  const siegeGeo = trackGeo(new THREE.CylinderGeometry(0.132, 0.144, 0.055, 22));
  siegeGeo.rotateZ(Math.PI / 2);
  const siegeMesh = addMesh(
    screwSpinGroup,
    'check_ring_clapet',
    siegeGeo,
    clapetSiegeMat,
  );
  siegeMesh.position.set(clapetBaseX - 0.025, 0, 0);

  // Reduced-diameter center stem carrying the sliding Bague (x = -0.96 .. -0.80)
  const stemGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.2, 18));
  stemGeo.rotateZ(Math.PI / 2);
  const stemMesh = addMesh(
    screwSpinGroup,
    'check_ring_clapet',
    stemGeo,
    clapetPointeMat,
  );
  stemMesh.position.set(clapetBaseX - 0.13, 0, 0);

  // Piece 2: `Pointe de vis` (Front conical torpedo head with 3 fluted Bakelite pass-through wings)
  const pointeGeo = trackGeo(new THREE.ConeGeometry(0.136, 0.22, 22));
  pointeGeo.rotateZ(Math.PI / 2);
  const pointeMesh = addMesh(
    screwSpinGroup,
    'check_ring_clapet',
    pointeGeo,
    clapetPointeMat,
  );
  pointeMesh.position.set(clapetBaseX - 0.29, 0, 0);

  // 3 radial anti-rotation wings behind Pointe cone that stop the Bague when open
  const wingGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.25, 0.032));
  for (let w = 0; w < 3; w++) {
    const wing = addMesh(
      screwSpinGroup,
      'check_ring_clapet',
      wingGeo,
      clapetPointeMat,
      false,
    );
    wing.position.set(clapetBaseX - 0.195, 0, 0);
    wing.rotation.x = (w * Math.PI) / 3;
  }

  // Piece 3: `Bague de retenue` (BRIGHT GOLD sliding check ring — slides cleanly between OPEN and SEALED!)
  const bagueGroup = new THREE.Group();
  bagueGroup.name = 'ClapetSlidingBagueRing';
  // Attached to screwTranslateGroup (does not need to spin fast, slides smoothly along local X!)
  screwTranslateGroup.add(bagueGroup);

  const bagueOuterGeo = trackGeo(new THREE.CylinderGeometry(0.149, 0.149, 0.088, 24, 1, true));
  bagueOuterGeo.rotateZ(Math.PI / 2);
  addMesh(bagueGroup, 'check_ring_clapet', bagueOuterGeo, clapetBagueMat);

  // Thick machined ring faces (using torus caps so inner Bakelite flow annulus is visible!)
  const bagueLipGeo = trackGeo(new THREE.TorusGeometry(0.125, 0.024, 10, 24));
  bagueLipGeo.rotateY(Math.PI / 2);
  for (const lx of [-0.036, 0.036]) {
    const cap = addMesh(bagueGroup, 'check_ring_clapet', bagueLipGeo, clapetBagueMat, false);
    cap.position.set(lx, 0, 0);
  }

  // Glowing leakage indicator ring (visible ONLY when wornClapetFault === true during INJECTION/MAINTIEN!)
  const leakRingGeo = trackGeo(new THREE.TorusGeometry(0.136, 0.018, 10, 24));
  leakRingGeo.rotateY(Math.PI / 2);
  const leakRingMesh = addMesh(
    screwTranslateGroup,
    'check_ring_clapet',
    leakRingGeo,
    leakGlowMat,
    false,
  );
  leakRingMesh.position.set(clapetBaseX - 0.055, 0, 0);
  leakRingMesh.visible = false;

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. LIVE EXPANDING MELT CUSHION (`Matelas`) + TAPERED NOZZLE + HOT MOLD 175°C
  // ═══════════════════════════════════════════════════════════════════════════
  const meltCushionGeo = trackGeo(new THREE.CylinderGeometry(0.146, 0.146, 1.0, 22));
  meltCushionGeo.rotateZ(Math.PI / 2);
  const meltCushionMesh = addMesh(
    rootGroup,
    'melt_cushion_zone',
    meltCushionGeo,
    meltCushionMat,
    false,
  );
  meltCushionMesh.position.set(-0.95, axisY, 0);

  // Tapered Oil-Heated Nozzle (`Buse`, x = -1.52 .. -1.10)
  const nozzleProfile = [
    new THREE.Vector2(0.036, 0),
    new THREE.Vector2(0.068, 0.08),
    new THREE.Vector2(0.13, 0.24),
    new THREE.Vector2(0.21, 0.42),
  ];
  const nozzleGeo = trackGeo(new THREE.LatheGeometry(nozzleProfile, 24));
  nozzleGeo.rotateZ(-Math.PI / 2);
  const nozzleMesh = addMesh(rootGroup, 'nozzle_mold_gate', nozzleGeo, nozzleMat);
  nozzleMesh.position.set(-1.52, axisY, 0);

  // 3 Copper Hot-Oil Coils wrapped around Tapered Nozzle
  for (const [nx, nr] of [
    [-1.36, 0.13],
    [-1.27, 0.162],
    [-1.18, 0.198],
  ] as const) {
    const nCoilGeo = trackGeo(new THREE.TorusGeometry(nr, 0.02, 10, 20));
    nCoilGeo.rotateY(Math.PI / 2);
    const nCoil = addMesh(rootGroup, 'copper_oil_coils', nCoilGeo, copperOilMat, false);
    nCoil.position.set(nx, axisY, 0);
  }

  // Cutaway Hot Bakelite Mold Block (175°C) showing real mold cavity filling during INJECTION!
  const moldGroup = new THREE.Group();
  moldGroup.position.set(-1.74, axisY, 0);
  rootGroup.add(moldGroup);

  const moldFrameGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.84, 0.36));
  const moldBack = addMesh(moldGroup, 'nozzle_mold_gate', moldFrameGeo, moldBlockMat);
  moldBack.position.set(0, 0, -0.2);

  // Sprue & Molded Bakelite Part inside the hot cavity (scales dynamically with moldFillNorm!)
  const moldPartGroup = new THREE.Group();
  moldPartGroup.position.set(0.14, 0, 0.02);
  moldGroup.add(moldPartGroup);

  const sprueGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.045, 0.24, 14));
  sprueGeo.rotateZ(Math.PI / 2);
  const sprueMesh = addMesh(moldPartGroup, 'nozzle_mold_gate', sprueGeo, moldPartMat, false);
  sprueMesh.position.set(-0.08, 0, 0);

  const partCoreGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.56, 0.22));
  const partCore = addMesh(moldPartGroup, 'nozzle_mold_gate', partCoreGeo, moldPartMat, false);
  partCore.position.set(-0.2, 0, 0);

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. HIGHLIGHT & LIVE KINEMATIC / THERMAL VISUAL SYNCHRONIZATION
  // ═══════════════════════════════════════════════════════════════════════════
  const setSubPartHighlight = (
    selected: BakeliteScrewPartId | null,
    hovered: BakeliteScrewPartId | null,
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

  const maxScrewStroke = 0.52;

  const update = (state: BakeliteScrewState) => {
    cutawayCoverGroup.visible = !state.cutawayOpen;

    // 1. Screw axial translation (0 = forward near nozzle, 1 = retracted full dosage) & rotation
    const retractOffsetX = state.screwRetractNorm * maxScrewStroke;
    screwTranslateGroup.position.set(retractOffsetX, axisY, 0);
    screwSpinGroup.rotation.x = state.screwAngleRad;

    // 2. Sliding Check-Ring (`Bague de retenue`):
    //    - OPEN_DOSAGE (ringOpen = 1): slides FORWARD to clapetBaseX - 0.145 (clear gap against Siège!)
    //    - SEALED_INJECTION (ringOpen = 0): snaps BACKWARD to clapetBaseX - 0.088 (flush seal on Siège!)
    const bagueLocalX =
      clapetBaseX - 0.088 - state.clapetRingOpenNorm * 0.062;
    bagueGroup.position.set(bagueLocalX, 0, 0);

    // Highlight Bague bright emerald when sealed 100%, amber when open, pulsing red when leaking!
    if (state.clapetState === 'LEAKING_WORN') {
      clapetBagueMat.color.setHex(0xef4444);
      clapetBagueMat.emissive.setHex(0xb91c1c);
      clapetBagueMat.emissiveIntensity = 0.55;
      leakRingMesh.visible = true;
    } else if (state.clapetState === 'SEALED_INJECTION') {
      clapetBagueMat.color.setHex(0xf59e0b);
      clapetBagueMat.emissive.setHex(0xb45309);
      clapetBagueMat.emissiveIntensity = 0.35;
      leakRingMesh.visible = false;
    } else {
      clapetBagueMat.color.setHex(0xfacc15);
      clapetBagueMat.emissive.setHex(0x854d0e);
      clapetBagueMat.emissiveIntensity = 0.25;
      leakRingMesh.visible = false;
    }

    // 3. Expanding / Contracting Melt Cushion (`Matelas / Dose`) strictly filling barrel front
    //    between nozzle rear (`barrelStartX = -1.10`) and screw Pointe cone base (`retractOffsetX - 1.02`)!
    const cushionEndX = retractOffsetX - 0.99;
    const cushionLen = Math.max(0.035, cushionEndX - barrelStartX);
    meltCushionMesh.scale.set(cushionLen, 1, 1);
    meltCushionMesh.position.set(barrelStartX + cushionLen * 0.5, axisY, 0);

    // 4. Thermal color feedback (cool brown <78°C -> ideal glowing chocolate-amber 80-100°C -> scorched dark crimson >116°C!)
    if (state.thermalCureSeizure) {
      meltCushionMat.color.setHex(0x7f1d1d);
      meltCushionMat.emissive.setHex(0x991b1b);
      meltCushionMat.emissiveIntensity = 0.72;
      compressionMeltMat.color.setHex(0x450a0a);
      compressionMeltMat.emissive.setHex(0x7f1d1d);
      compressionMeltMat.emissiveIntensity = 0.5;
    } else if (state.meltTempC < 78) {
      meltCushionMat.color.setHex(0x92400e);
      meltCushionMat.emissive.setHex(0x451a03);
      meltCushionMat.emissiveIntensity = 0.16;
      compressionMeltMat.color.setHex(0x78350f);
      compressionMeltMat.emissive.setHex(0x451a03);
      compressionMeltMat.emissiveIntensity = 0.12;
    } else {
      meltCushionMat.color.setHex(0xf97316);
      meltCushionMat.emissive.setHex(0xc2410c);
      meltCushionMat.emissiveIntensity =
        state.phase === 'INJECTION' ? 0.62 : 0.42;
      compressionMeltMat.color.setHex(0xc2410c);
      compressionMeltMat.emissive.setHex(0x7c2d12);
      compressionMeltMat.emissiveIntensity = 0.3;
    }

    // 5. Hot Bakelite Mold Cavity Fill (shows full molded part vs incomplete Short-Shot when Clapet leaks!)
    const fill = Math.max(0.001, state.moldFillNorm);
    moldPartGroup.visible = state.moldFillNorm > 0.02;
    moldPartGroup.scale.set(1, fill, 1);
  };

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
    setSubPartHighlight,
    update,
    dispose,
  };
}
