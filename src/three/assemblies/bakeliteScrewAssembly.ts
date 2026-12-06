import * as THREE from 'three';
import {
  BAKELITE_SCREW_GEO,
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

/**
 * Right-hand helix threaded toward `-X` (mold):
 *  - As `t` increases from `-X` (Clapet) toward `+X` (Hopper), `angle = -2*PI*turns*t`.
 *  - When the motor spins the screw in REVERSE (`screwAngleRad` decreasing: `Dévissage`),
 *    any fixed angular crest sweeps LEFT (`-X`), visually augering Bakelite powder forward
 *    toward the Clapet while the screw itself unscrews and retracts rightward (`+X`)!
 */
class ReverseAugerScrewHelix extends THREE.Curve<THREE.Vector3> {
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
    const angle = -t * Math.PI * 2 * this.turns;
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
      {
        x: 18,
        w: 248,
        color: '#ef4444',
        title: 'ZONE 3 · DOSAGE / MATELAS',
        sub: 'CLAPET ANTI-RETOUR · 95°C',
      },
      {
        x: 284,
        w: 344,
        color: '#f59e0b',
        title: 'ZONE 2 · COMPRESSION & PLASTIFICATION',
        sub: 'COEUR CONIQUE · CISAILLEMENT · HUILE 90°C',
      },
      {
        x: 646,
        w: 360,
        color: '#38bdf8',
        title: 'ZONE 1 · ALIMENTATION (TRÉMIE)',
        sub: 'DÉVISSAGE INVERSE · POUDRE BAKÉLITE',
      },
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
 * Copper Oil-Heated Barrel (`Fourreau`, bare exposed tapered nozzle), 3-Piece Sliding
 * Check-Ring Valve (`Clapet anti-retour`: `Pointe` + `Bague de retenue` + `Siège`),
 * Conical Hopper (`Trémie`), and Hot Mold Cavity (`175°C`).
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

  const {
    axisY,
    barrelStartX,
    barrelEndX,
    barrelInnerR,
    barrelOuterR,
    hopperCenterX,
    maxScrewStroke,
    clapetBaseX,
    pointeNoseLocalX,
    bagueOpenTravelX,
  } = BAKELITE_SCREW_GEO;
  const barrelLen = barrelEndX - barrelStartX; // 2.60
  const barrelMidX = (barrelStartX + barrelEndX) * 0.5; // +0.20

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
  const screwSplineIndexMat = makeMat('helical_screw', {
    color: 0xf59e0b,
    roughness: 0.24,
    metalness: 0.82,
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
    roughness: 0.26,
    metalness: 0.9,
  });
  const meltCushionMat = makeMat(
    'melt_cushion_zone',
    {
      color: 0xea580c,
      emissive: 0xc2410c,
      emissiveIntensity: 0.44,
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
  const clapetFlowAnnulusMat = makeMat(
    'melt_cushion_zone',
    {
      color: 0xfb923c,
      emissive: 0xea580c,
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.08,
    },
    false,
  );
  const leakGlowMat = makeMat(
    'check_ring_clapet',
    {
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.95,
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

  // Front cutaway cover group (hides when cutawayOpen === true)
  const cutawayCoverGroup = new THREE.Group();
  cutawayCoverGroup.name = 'BakeliteBarrelCutawayCover';
  rootGroup.add(cutawayCoverGroup);

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. NITRIDED BARREL (FOURREAU) + SUPPORT PEDESTALS + REAR DRIVE BEARING + PLAQUE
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

  // Top & Bottom machined cutaway wall lips along Z = 0
  const wallThick = barrelOuterR - barrelInnerR;
  const cutLipGeo = trackGeo(new THREE.BoxGeometry(barrelLen, wallThick, 0.014));
  for (const sy of [-1, 1]) {
    const lip = addMesh(rootGroup, 'barrel_cylinder', cutLipGeo, barrelCutFaceMat, false);
    lip.position.set(barrelMidX, axisY + sy * (barrelInnerR + wallThick * 0.5), 0);
  }

  // Front bolted flange collar at barrelStartX = -1.10 (where copper coils end & bare nozzle starts!)
  const frontFlangeRingGeo = trackGeo(
    new THREE.CylinderGeometry(barrelOuterR + 0.045, barrelOuterR + 0.045, 0.06, 24),
  );
  frontFlangeRingGeo.rotateZ(Math.PI / 2);
  const frontFlangeCollar = addMesh(
    rootGroup,
    'barrel_cylinder',
    frontFlangeRingGeo,
    barrelSteelMat,
  );
  frontFlangeCollar.position.set(barrelStartX + 0.025, axisY, 0);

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

  // Machined barrel support saddles anchoring barrel + rear drive bearing cleanly onto studio pedestal (y = 0)
  const saddleGeo = trackGeo(new THREE.BoxGeometry(0.18, axisY - barrelOuterR, 0.44));
  for (const sx of [-0.92, 1.38]) {
    const saddle = addMesh(rootGroup, 'barrel_cylinder', saddleGeo, barrelSteelMat);
    saddle.position.set(sx, (axisY - barrelOuterR) * 0.5, 0);
  }

  // Rear Drive Housing Collar at barrelEndX = 1.50 supporting the retracting splined shaft
  const rearThrustGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 20));
  rearThrustGeo.rotateZ(Math.PI / 2);
  const rearThrust = addMesh(rootGroup, 'barrel_cylinder', rearThrustGeo, barrelSteelMat);
  rearThrust.position.set(barrelEndX + 0.06, axisY, 0);

  // Crisp 3-Zone Engineering Legend Plaque mounted along the front bench apron
  const legendTex = createZoneLegendTexture();
  legendTex.anisotropy = Math.min(4, maxAnisotropy);
  textures.add(legendTex);
  const legendMat = trackMat(new THREE.MeshBasicMaterial({ map: legendTex }));
  const legendPlaque = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.58, 0.3)),
    legendMat,
  );
  legendPlaque.position.set(0.18, 0.17, 0.38);
  legendPlaque.rotation.x = -0.35;
  rootGroup.add(legendPlaque);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. COPPER HOT-OIL CIRCULATION COILS (BARREL ONLY!) + 90° PARALLEL HEADERS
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

  // Wrap copper coils strictly around the cylindrical barrel (stopping before Hopper & before Nozzle!)
  for (let i = 0; i < 16; i++) {
    const cx = -0.98 + i * 0.125;
    if (cx > hopperCenterX - 0.28) continue; // Keep Hopper feed throat clear
    const rCoil = addMesh(rootGroup, 'copper_oil_coils', coilRearGeo, copperOilMat);
    rCoil.position.set(cx, axisY, 0);

    const fCoil = addMesh(cutawayCoverGroup, 'copper_oil_coils', coilFrontGeo, copperOilMat);
    fCoil.position.set(cx, axisY, 0);
  }

  // Twin strictly 90°-bent parallel Copper Supply (Aller) & Return (Retour) Headers along rear of barrel
  const buildStrict90TubeFromPts = (
    pts: { x: number; y: number; z: number }[],
    radius: number,
    mat: THREE.Material,
    partId: BakeliteScrewPartId,
  ) => {
    const poly = buildFilleted90PipePolyline(pts, 0.055, 5);
    const vecs = poly.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const curvePath = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < vecs.length - 1; i++) {
      if (vecs[i].distanceTo(vecs[i + 1]) > 1e-4) {
        curvePath.add(new THREE.LineCurve3(vecs[i], vecs[i + 1]));
      }
    }
    const geo = trackGeo(
      new THREE.TubeGeometry(curvePath, Math.max(24, vecs.length * 4), radius, 10, false),
    );
    addMesh(rootGroup, partId, geo, mat, false);
  };

  buildStrict90TubeFromPts(
    [
      { x: -0.98, y: axisY + 0.24, z: -0.2 },
      { x: -0.98, y: axisY + 0.34, z: -0.2 },
      { x: 1.56, y: axisY + 0.34, z: -0.2 },
      { x: 1.56, y: 0.32, z: -0.2 },
      { x: 1.56, y: 0.32, z: -0.44 },
    ],
    0.024,
    headerCopperMat,
    'thermoregulator_headers',
  );
  buildStrict90TubeFromPts(
    [
      { x: -0.84, y: axisY + 0.22, z: -0.32 },
      { x: 1.68, y: axisY + 0.22, z: -0.32 },
      { x: 1.68, y: 0.22, z: -0.32 },
      { x: 1.68, y: 0.22, z: -0.44 },
    ],
    0.024,
    headerCopperMat,
    'thermoregulator_headers',
  );

  // Brass hex compression unions along rear headers
  const unionGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 6));
  for (const ux of [-0.66, 0.04, 0.72]) {
    const u = addMesh(rootGroup, 'thermoregulator_headers', unionGeo, brassFittingMat, false);
    u.position.set(ux, axisY + 0.27, -0.2);
  }
  const portHexGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.06, 6));
  portHexGeo.rotateX(Math.PI / 2);
  for (const [px, py] of [
    [1.56, 0.32],
    [1.68, 0.22],
  ] as const) {
    const pHex = addMesh(rootGroup, 'thermoregulator_headers', portHexGeo, brassFittingMat, false);
    pHex.position.set(px, py, -0.44);
  }

  // Twin braided flexible hoses connecting the 90° copper headers to the bench thermal-oil ports
  const buildFlexTube = (
    start: { x: number; y: number; z: number },
    end: { x: number; y: number; z: number },
    sagY: number,
  ) => {
    const pts = buildFlexibleHosePoints(
      start,
      end,
      { x: 0, y: 0, z: -1 },
      { x: 0, y: 1, z: 0 },
      sagY,
      -0.06,
      18,
    );
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
    addMesh(
      rootGroup,
      'thermoregulator_headers',
      trackGeo(new THREE.TubeGeometry(curve, 24, 0.026, 10, false)),
      braidedHoseMat,
      false,
    );
  };
  buildFlexTube({ x: 1.56, y: 0.32, z: -0.44 }, { x: 1.86, y: 0.08, z: -0.58 }, 0.08);
  buildFlexTube({ x: 1.68, y: 0.22, z: -0.44 }, { x: 1.98, y: 0.08, z: -0.58 }, 0.07);

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. CONICAL BAKELITE FEED HOPPER (`Trémie`) WITH CUTAWAY PHENOLIC POWDER CONE
  // ═══════════════════════════════════════════════════════════════════════════
  const hopperGroup = new THREE.Group();
  hopperGroup.position.set(hopperCenterX, axisY + barrelOuterR, 0);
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
  hopperFront.position.set(hopperCenterX, axisY + barrelOuterR + 0.32, 0);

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
  // Forward Zone 2/3 compression root r=0.112 -> Feed Zone 1 r=0.068 -> rear splined shaft to +1.85
  const rootProfile = [
    new THREE.Vector2(0.112, clapetBaseX), // front shoulder right behind Siège (-0.62)
    new THREE.Vector2(0.112, -0.05), // Compression zone end
    new THREE.Vector2(0.068, 0.74), // Feed zone under Hopper (deep flights)
    new THREE.Vector2(0.068, 1.48), // rear shaft exiting bearing
    new THREE.Vector2(0.084, 1.52),
    new THREE.Vector2(0.084, 1.92), // rear splined coupling collar (stays inside bearing at 0, slides out at +1.12!)
  ];
  const screwCoreGeo = trackGeo(new THREE.LatheGeometry(rootProfile, 24));
  screwCoreGeo.rotateZ(-Math.PI / 2);
  addMesh(screwSpinGroup, 'helical_screw', screwCoreGeo, screwChromeMat);

  // Continuous 3D Helical Screw Flights with TRUE reverse-auger chirality
  const helixCurve = new ReverseAugerScrewHelix(clapetBaseX + 0.04, 1.44, 0.134, 13);
  const helixGeo = trackGeo(new THREE.TubeGeometry(helixCurve, 240, 0.022, 8, false));
  addMesh(screwSpinGroup, 'helical_screw', helixGeo, screwFlightMat);

  // High-contrast axial drive keyway ribs on rear coupling & shaft so reverse rotation (`Dévissage`) is unmistakable!
  const keywayBarGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.036, 0.028));
  for (let k = 0; k < 3; k++) {
    const keyBar = addMesh(
      screwSpinGroup,
      'helical_screw',
      keywayBarGeo,
      k === 0 ? screwSplineIndexMat : clapetSiegeMat,
      false,
    );
    const a = (k * Math.PI * 2) / 3;
    keyBar.position.set(1.72, Math.cos(a) * 0.086, Math.sin(a) * 0.086);
    keyBar.rotation.x = a;
  }

  // Dual high-contrast rotational index bands along the screw neck & rear shaft
  const spinTabGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.21, 0.024));
  for (const tx of [clapetBaseX + 0.03, 1.56]) {
    const tab = addMesh(screwSpinGroup, 'helical_screw', spinTabGeo, screwSplineIndexMat, false);
    tab.position.set(tx, 0, 0);
  }

  // Bakelite material fill inside the screw channels (Powder in Zone 1 -> Molten Paste in Zone 2)
  const feedFillGeo = trackGeo(new THREE.CylinderGeometry(0.118, 0.122, 0.78, 18));
  feedFillGeo.rotateZ(Math.PI / 2);
  const feedFill = addMesh(
    screwSpinGroup,
    'melt_cushion_zone',
    feedFillGeo,
    bakelitePowderMat,
    false,
  );
  feedFill.position.set(1.02, 0, 0);

  const compFillGeo = trackGeo(new THREE.CylinderGeometry(0.124, 0.132, 1.24, 18));
  compFillGeo.rotateZ(Math.PI / 2);
  const compFill = addMesh(
    screwSpinGroup,
    'melt_cushion_zone',
    compFillGeo,
    compressionMeltMat,
    false,
  );
  compFill.position.set(0.02, 0, 0);

  // --- 4B. 3-PIECE SLIDING CHECK-RING VALVE (`Clapet Anti-Retour`) ---
  //   At screwRetractNorm = 0: Pointe nose is at pointeNoseLocalX (-1.04),
  //   safely INSIDE barrelStartX (-1.10)! Never protrudes past the barrel mouth!
  // Piece 1: `Siège` (Rear stationary sealing seat ring fixed on screw shoulder at clapetBaseX = -0.62)
  const siegeLen = 0.056;
  const siegeGeo = trackGeo(new THREE.CylinderGeometry(0.132, 0.146, siegeLen, 24));
  siegeGeo.rotateZ(Math.PI / 2);
  const siegeMesh = addMesh(
    screwSpinGroup,
    'check_ring_clapet',
    siegeGeo,
    clapetSiegeMat,
  );
  const siegeCenterX = clapetBaseX - 0.028; // -0.648, front sealing face at -0.676
  siegeMesh.position.set(siegeCenterX, 0, 0);

  // Reduced-diameter center stem carrying the sliding Bague (`r = 0.062`, leaving big radial gap under Bague ID!)
  const stemGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.25, 18));
  stemGeo.rotateZ(Math.PI / 2);
  const stemMesh = addMesh(
    screwSpinGroup,
    'check_ring_clapet',
    stemGeo,
    clapetPointeMat,
  );
  stemMesh.position.set(clapetBaseX - 0.155, 0, 0);

  // Piece 2: `Pointe de vis` (Front conical torpedo head: base at -0.84, sharp nose at -1.04!)
  const pointeHeight = 0.2;
  const pointeGeo = trackGeo(new THREE.ConeGeometry(0.138, pointeHeight, 24));
  pointeGeo.rotateZ(Math.PI / 2);
  const pointeMesh = addMesh(
    screwSpinGroup,
    'check_ring_clapet',
    pointeGeo,
    clapetPointeMat,
  );
  // Center = -0.94 => cone base = -0.84, cone nose = -1.04 (= pointeNoseLocalX!)
  pointeMesh.position.set(pointeNoseLocalX + pointeHeight * 0.5, 0, 0);

  // 3 deep fluted pass-through stop wings behind Pointe cone (stop Bague at x = -0.815 when open!)
  const wingGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.25, 0.028));
  for (let w = 0; w < 3; w++) {
    const wing = addMesh(
      screwSpinGroup,
      'check_ring_clapet',
      wingGeo,
      clapetPointeMat,
      false,
    );
    wing.position.set(clapetBaseX - 0.225, 0, 0);
    wing.rotation.x = (w * Math.PI) / 3;
  }

  // Piece 3: `Bague de retenue` (BRIGHT GOLD sliding check ring, length = 0.084)
  //  - SEALED (open=0): center at -0.718 -> rear face (-0.676) sits FLUSH on Siège front (-0.676), ZERO GAP!
  //  - OPEN (open=1): slides FORWARD by bagueOpenTravelX (0.110) to -0.828 -> opens huge 0.110mm pass-through gap!
  const bagueLen = 0.084;
  const bagueSealedCenterX = siegeCenterX - siegeLen * 0.5 - bagueLen * 0.5; // -0.648 - 0.028 - 0.042 = -0.718
  const bagueGroup = new THREE.Group();
  bagueGroup.name = 'ClapetSlidingBagueRing';
  screwTranslateGroup.add(bagueGroup);

  // Outer sleeve cutaway in Z>0 upper-front? Keep thick full ring + hollow bore rings so flow channel is clear!
  const bagueOuterGeo = trackGeo(
    new THREE.CylinderGeometry(0.15, 0.15, bagueLen, 24, 1, true),
  );
  bagueOuterGeo.rotateZ(Math.PI / 2);
  addMesh(bagueGroup, 'check_ring_clapet', bagueOuterGeo, clapetBagueMat);

  const bagueLipGeo = trackGeo(new THREE.TorusGeometry(0.126, 0.024, 10, 24));
  bagueLipGeo.rotateY(Math.PI / 2);
  for (const lx of [-0.032, 0.032]) {
    const cap = addMesh(bagueGroup, 'check_ring_clapet', bagueLipGeo, clapetBagueMat, false);
    cap.position.set(lx, 0, 0);
  }

  // Glowing Bakelite melt flow annulus (`Flux de matière`) visible ONLY when Bague is OPEN during DOSAGE!
  const flowAnnulusGeo = trackGeo(new THREE.CylinderGeometry(0.116, 0.116, 0.14, 20));
  flowAnnulusGeo.rotateZ(Math.PI / 2);
  const flowAnnulusMesh = addMesh(
    screwTranslateGroup,
    'melt_cushion_zone',
    flowAnnulusGeo,
    clapetFlowAnnulusMat,
    false,
  );
  flowAnnulusMesh.position.set(clapetBaseX - 0.12, 0, 0);

  // Glowing red backflow leakage ring (visible ONLY when wornClapetFault === true during INJECTION/MAINTIEN!)
  const leakRingGeo = trackGeo(new THREE.TorusGeometry(0.136, 0.02, 10, 24));
  leakRingGeo.rotateY(Math.PI / 2);
  const leakRingMesh = addMesh(
    screwTranslateGroup,
    'check_ring_clapet',
    leakRingGeo,
    leakGlowMat,
    false,
  );
  leakRingMesh.position.set(siegeCenterX - 0.032, 0, 0);
  leakRingMesh.visible = false;

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. LIVE EXPANDING MELT CUSHION (`Matelas`) + BARE TAPERED NOZZLE + HOT MOLD 175°C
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

  // Tapered Bare Steel Nozzle (`Buse`, x = -1.52 .. -1.10) — NO copper coils covering the nozzle cone!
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

  // Cutaway Hot Bakelite Mold Block (175°C)
  const moldGroup = new THREE.Group();
  moldGroup.position.set(-1.74, axisY, 0);
  rootGroup.add(moldGroup);

  const moldFrameGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.84, 0.36));
  const moldBack = addMesh(moldGroup, 'nozzle_mold_gate', moldFrameGeo, moldBlockMat);
  moldBack.position.set(0, 0, -0.2);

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

  const update = (state: BakeliteScrewState) => {
    cutawayCoverGroup.visible = !state.cutawayOpen;

    // 1. Screw axial translation (~half the barrel at full dosage!) & reverse rotation
    //    Even at screwRetractNorm = 0, pointeNose stays at -1.04 (> barrelStartX = -1.10)!
    const retractOffsetX = state.screwRetractNorm * maxScrewStroke;
    screwTranslateGroup.position.set(retractOffsetX, axisY, 0);
    screwSpinGroup.rotation.x = state.screwAngleRad;

    // 2. Sliding Check-Ring (`Bague de retenue`):
    //    - OPEN_DOSAGE (ringOpen = 1): slides FORWARD by 0.110 to open a crisp gap off Siège!
    //    - SEALED_INJECTION (ringOpen = 0): snaps BACKWARD flush onto Siège (ZERO gap)!
    const bagueLocalX = bagueSealedCenterX - state.clapetRingOpenNorm * bagueOpenTravelX;
    bagueGroup.position.set(bagueLocalX, 0, 0);

    // Melt flow annulus visible only when Clapet is physically open during Dosage!
    flowAnnulusMesh.visible = state.clapetRingOpenNorm > 0.22 && !state.thermalCureSeizure;
    flowAnnulusMesh.scale.set(1, 0.88 + 0.12 * state.clapetRingOpenNorm, 0.88 + 0.12 * state.clapetRingOpenNorm);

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

    // 3. Expanding / Contracting Melt Cushion (`Matelas / Dose`) cleanly filling barrel front
    //    between nozzle rear (`barrelStartX = -1.10`) and screw Pointe base (`retractOffsetX - 0.84`)
    const cushionEndX = retractOffsetX + (pointeNoseLocalX + pointeHeight);
    const cushionLen = Math.max(0.06, cushionEndX - barrelStartX);
    meltCushionMesh.scale.set(cushionLen, 1, 1);
    meltCushionMesh.position.set(barrelStartX + cushionLen * 0.5, axisY, 0);

    // 4. Thermal color feedback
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
      meltCushionMat.emissiveIntensity = state.phase === 'INJECTION' ? 0.62 : 0.42;
      compressionMeltMat.color.setHex(0xc2410c);
      compressionMeltMat.emissive.setHex(0x7c2d12);
      compressionMeltMat.emissiveIntensity = 0.3;
    }

    // 5. Hot Bakelite Mold Cavity Fill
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
