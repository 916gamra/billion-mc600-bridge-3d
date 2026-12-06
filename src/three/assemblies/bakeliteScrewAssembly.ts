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
 *  - When the hydraulic motor spins the screw in REVERSE (`screwAngleRad` decreasing: `Dévissage`),
 *    any fixed crest sweeps LEFT (`-X`), visually augering Bakelite powder forward
 *    toward the Clapet while the screw itself unscrews and retracts rightward (`+X`).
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

function createOilPumpDialTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  const startA = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  // Optimal 80..100°C band highlighted in green
  ctx.strokeStyle = 'rgba(22, 163, 74, 0.35)';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(128, 128, 92, startA + (80 / 150) * sweep, startA + (100 / 150) * sweep);
  ctx.stroke();

  // Danger > 116°C band in red
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.32)';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(128, 128, 92, startA + (116 / 150) * sweep, startA + sweep);
  ctx.stroke();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let t = 0; t <= 150; t += 25) {
    const a = startA + (t / 150) * sweep;
    ctx.strokeStyle = t >= 115 ? '#dc2626' : '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(String(t), 128 + Math.cos(a) * 62, 128 + Math.sin(a) * 62);
  }
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('HUILE °C', 128, 178);
  ctx.fillStyle = '#ea580c';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('80-100°C', 128, 204);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Dedicated Modular 3D Assembly of the BILLION H 485/140 Bakelite Plasticizing Screw,
 * Copper Oil-Heated Barrel (`Fourreau`, bare exposed tapered nozzle), 3-Piece Sliding
 * Check-Ring Valve (`Clapet anti-retour`: `Pointe` + `Bague de retenue` + `Siège`),
 * Connected Thermal-Oil Thermoregulator Pump (`Pompe d'huile 80–100°C`),
 * Rear Hydraulic Screw Drive Motor & Injection Cylinders, and Hot Mold Cavity (`175°C`).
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
  const stauffClampGreenMat = makeMat('thermoregulator_headers', {
    color: 0x15803d,
    roughness: 0.56,
    metalness: 0.08,
  });
  const braidedHoseMat = makeMat('thermoregulator_headers', {
    color: 0x334155,
    roughness: 0.52,
    metalness: 0.58,
  });
  const pumpBodyOrangeMat = makeMat('oil_pump_unit', {
    color: 0xc2410c,
    roughness: 0.36,
    metalness: 0.32,
  });
  const pumpSteelMat = makeMat('oil_pump_unit', {
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.72,
  });
  const pumpImpellerMat = makeMat('oil_pump_unit', {
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.9,
  });
  const hydMotorBlueMat = makeMat('hydraulic_screw_drive', {
    color: 0x1d4ed8,
    roughness: 0.34,
    metalness: 0.54,
  });
  const hydDarkSteelMat = makeMat('hydraulic_screw_drive', {
    color: 0x293548,
    roughness: 0.38,
    metalness: 0.76,
  });
  const hydPipeSteelMat = makeMat('hydraulic_screw_drive', {
    color: 0xcbd5e1,
    roughness: 0.24,
    metalness: 0.88,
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
      side: THREE.DoubleSide,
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
    side: THREE.DoubleSide,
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
      side: THREE.DoubleSide,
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

  const orientAlong = (
    m: THREE.Object3D,
    pos: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
  ) => {
    m.position.set(pos.x, pos.y, pos.z);
    const v = new THREE.Vector3(dir.x, dir.y, dir.z);
    if (v.lengthSq() > 1e-6) {
      v.normalize();
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
    }
  };

  // Front cutaway cover group (hides when cutawayOpen === true)
  const cutawayCoverGroup = new THREE.Group();
  cutawayCoverGroup.name = 'BakeliteBarrelCutawayCover';
  rootGroup.add(cutawayCoverGroup);

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. NITRIDED BARREL (FOURREAU) + REAR CUTAWAY MATERIAL BED + PLAQUE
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

  // Rear half-shell Bakelite Powder (Zone 1) -> Molten Paste (Zone 2) trough bed
  // Leaves the front +Z half completely open so the tapered screw core & helical flights are 100% crisp!
  const troughPowderGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.146,
      0.146,
      0.72,
      20,
      1,
      true,
      Math.PI / 2,
      Math.PI,
    ),
  );
  troughPowderGeo.rotateZ(Math.PI / 2);
  const troughPowder = addMesh(
    rootGroup,
    'melt_cushion_zone',
    troughPowderGeo,
    bakelitePowderMat,
    false,
  );
  troughPowder.position.set(0.98, axisY, 0);

  const troughMeltGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.146,
      0.146,
      1.38,
      20,
      1,
      true,
      Math.PI / 2,
      Math.PI,
    ),
  );
  troughMeltGeo.rotateZ(Math.PI / 2);
  const troughMelt = addMesh(
    rootGroup,
    'melt_cushion_zone',
    troughMeltGeo,
    compressionMeltMat,
    false,
  );
  troughMelt.position.set(-0.08, axisY, 0);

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

  // Machined barrel support saddles anchoring barrel cleanly onto studio pedestal (y = 0)
  const saddleGeo = trackGeo(new THREE.BoxGeometry(0.18, axisY - barrelOuterR, 0.44));
  for (const sx of [-0.92, 1.38]) {
    const saddle = addMesh(rootGroup, 'barrel_cylinder', saddleGeo, barrelSteelMat);
    saddle.position.set(sx, (axisY - barrelOuterR) * 0.5, 0);
  }

  // Extended Rear Bearing & Seal Housing Collar (`x = 1.48 .. 1.80`) encloses helical flights even at 100% dosage
  const rearThrustGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 20));
  rearThrustGeo.rotateZ(Math.PI / 2);
  const rearThrust = addMesh(rootGroup, 'barrel_cylinder', rearThrustGeo, barrelSteelMat);
  rearThrust.position.set(barrelEndX + 0.14, axisY, 0);

  // Crisp 3-Zone Engineering Legend Plaque mounted along the front bench apron
  const legendTex = createZoneLegendTexture();
  legendTex.anisotropy = Math.min(4, maxAnisotropy);
  textures.add(legendTex);
  const legendMat = trackMat(new THREE.MeshBasicMaterial({ map: legendTex }));
  const legendPlaque = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.58, 0.3)),
    legendMat,
  );
  legendPlaque.position.set(0.18, 0.17, 0.42);
  legendPlaque.rotation.x = -0.35;
  rootGroup.add(legendPlaque);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. COPPER OIL COILS (BARREL ONLY!) + 90° PARALLEL HEADERS + CONNECTED
  //    THERMOREGULATOR OIL PUMP UNIT (`Pompe d'huile 80–100°C`)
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
    if (cx > hopperCenterX - 0.28) continue;
    const rCoil = addMesh(rootGroup, 'copper_oil_coils', coilRearGeo, copperOilMat);
    rCoil.position.set(cx, axisY, 0);

    const fCoil = addMesh(cutawayCoverGroup, 'copper_oil_coils', coilFrontGeo, copperOilMat);
    fCoil.position.set(cx, axisY, 0);
  }

  const raccordHexGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.052, 6));
  const buildStrict90TubeFromPts = (
    pts: { x: number; y: number; z: number }[],
    radius: number,
    mat: THREE.Material,
    partId: BakeliteScrewPartId,
    addRaccords = true,
  ) => {
    const poly = buildFilleted90PipePolyline(pts, 0.05, 5);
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

    if (addRaccords && poly.length >= 2) {
      const s0 = poly[0];
      const s1 = poly[1];
      const e0 = poly[poly.length - 2];
      const e1 = poly[poly.length - 1];
      const m1 = addMesh(rootGroup, partId, raccordHexGeo, brassFittingMat, false);
      orientAlong(m1, s0, { x: s1.x - s0.x, y: s1.y - s0.y, z: s1.z - s0.z });
      const m2 = addMesh(rootGroup, partId, raccordHexGeo, brassFittingMat, false);
      orientAlong(m2, e1, { x: e1.x - e0.x, y: e1.y - e0.y, z: e1.z - e0.z });
    }
  };

  // Twin parallel 90° Copper Supply (Aller, z=-0.20) & Return (Retour, z=-0.34) Headers
  buildStrict90TubeFromPts(
    [
      { x: -0.98, y: axisY + 0.24, z: -0.2 },
      { x: -0.98, y: axisY + 0.34, z: -0.2 },
      { x: 1.56, y: axisY + 0.34, z: -0.2 },
      { x: 1.56, y: 0.34, z: -0.2 },
      { x: 1.56, y: 0.34, z: -0.44 },
    ],
    0.024,
    headerCopperMat,
    'thermoregulator_headers',
  );
  buildStrict90TubeFromPts(
    [
      { x: -0.73, y: axisY + 0.24, z: -0.34 },
      { x: -0.73, y: axisY + 0.24, z: -0.34 },
      { x: 1.68, y: axisY + 0.24, z: -0.34 },
      { x: 1.68, y: 0.22, z: -0.34 },
      { x: 1.68, y: 0.22, z: -0.44 },
    ],
    0.024,
    headerCopperMat,
    'thermoregulator_headers',
  );

  // 3 Zone Supply & Return 90° drop branches connecting barrel coils directly into both headers
  for (const zx of [-0.6, -0.05, 0.48]) {
    buildStrict90TubeFromPts(
      [
        { x: zx, y: axisY + 0.23, z: -0.08 },
        { x: zx, y: axisY + 0.34, z: -0.08 },
        { x: zx, y: axisY + 0.34, z: -0.2 },
      ],
      0.016,
      copperOilMat,
      'thermoregulator_headers',
    );
  }
  for (const zx of [-0.73, -0.18, 0.35]) {
    buildStrict90TubeFromPts(
      [
        { x: zx, y: axisY + 0.21, z: -0.13 },
        { x: zx, y: axisY + 0.24, z: -0.13 },
        { x: zx, y: axisY + 0.24, z: -0.34 },
      ],
      0.016,
      copperOilMat,
      'thermoregulator_headers',
    );
  }

  // Green Stauff dual-pipe clamp blocks anchoring parallel headers to the barrel saddle
  const stauffBodyGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.16, 0.22));
  for (const cx of [-0.36, 0.34, 1.06]) {
    const clamp = addMesh(
      rootGroup,
      'thermoregulator_headers',
      stauffBodyGeo,
      stauffClampGreenMat,
      false,
    );
    clamp.position.set(cx, axisY + 0.29, -0.27);
  }

  // --- 2B. Dedicated Thermal-Oil Thermoregulator Boiler & Circulation Pump (`Pompe d'huile`) ---
  // Mounted on the rear-right bench at (2.18, 0, -0.68) so twin braided flexibles connect flush to its ports!
  const pumpUnitGroup = new THREE.Group();
  pumpUnitGroup.name = 'BakeliteOilThermoregulatorPump';
  pumpUnitGroup.position.set(2.18, 0, -0.68);
  rootGroup.add(pumpUnitGroup);

  const pumpSkid = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.68, 0.06, 0.44)),
    pumpSteelMat,
  );
  pumpSkid.position.set(0, 0.03, 0);

  // Vertical insulated thermal-oil heating tank (80–100°C)
  const boilerTank = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.46, 20)),
    pumpBodyOrangeMat,
  );
  boilerTank.position.set(0.16, 0.29, -0.03);

  const expansionCap = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.12, 16)),
    pumpSteelMat,
  );
  expansionCap.position.set(0.16, 0.58, -0.03);

  // Oil Temperature Dial Gauge facing operator (+Z)
  const oilDialTex = createOilPumpDialTexture(maxAnisotropy);
  textures.add(oilDialTex);
  const oilDialMat = trackMat(new THREE.MeshBasicMaterial({ map: oilDialTex }));
  const dialBezel = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 20)),
    pumpImpellerMat,
    false,
  );
  dialBezel.rotation.x = Math.PI / 2;
  dialBezel.position.set(0.16, 0.4, 0.125);

  const dialFace = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.CircleGeometry(0.075, 20)),
    oilDialMat,
    false,
  );
  dialFace.position.set(0.16, 0.4, 0.147);

  const oilDialNeedlePivot = new THREE.Group();
  oilDialNeedlePivot.position.set(0.16, 0.4, 0.151);
  pumpUnitGroup.add(oilDialNeedlePivot);
  const oilNeedle = addMesh(
    oilDialNeedlePivot,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.008, 0.056, 0.004)),
    leakGlowMat,
    false,
  );
  oilNeedle.position.set(0, 0.022, 0);

  // Horizontal Centrifugal Hot-Oil Pump Motor & Volute + Spinning Impeller (`Pompe de circulation`)
  const pumpMotorGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 18));
  pumpMotorGeo.rotateZ(Math.PI / 2);
  const pumpMotor = addMesh(pumpUnitGroup, 'oil_pump_unit', pumpMotorGeo, pumpSteelMat);
  pumpMotor.position.set(-0.08, 0.18, 0.08);

  const pumpVoluteGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 18));
  pumpVoluteGeo.rotateZ(Math.PI / 2);
  const pumpVolute = addMesh(pumpUnitGroup, 'oil_pump_unit', pumpVoluteGeo, pumpBodyOrangeMat);
  pumpVolute.position.set(-0.25, 0.18, 0.08);

  const oilPumpSpinGroup = new THREE.Group();
  oilPumpSpinGroup.position.set(-0.22, 0.18, 0.08);
  pumpUnitGroup.add(oilPumpSpinGroup);
  const impellerFinGeo = trackGeo(new THREE.BoxGeometry(0.02, 0.16, 0.025));
  for (let b = 0; b < 3; b++) {
    const blade = addMesh(
      oilPumpSpinGroup,
      'oil_pump_unit',
      impellerFinGeo,
      pumpImpellerMat,
      false,
    );
    blade.rotation.x = (b * Math.PI) / 3;
    blade.position.x = 0.25; // rear cooling fan clearly visible spinning on motor tail
  }

  // Pump-side 90° copper distribution manifold block with 2 brass isolation valves & hex ports
  // Port world X = 2.18 - 0.26 = 1.92 / 2.18 - 0.14 = 2.04, Z = -0.68 + 0.18 = -0.50, Y = 0.28 / 0.20
  const pumpValveBlock = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.1)),
    brassFittingMat,
  );
  pumpValveBlock.position.set(-0.2, 0.25, 0.14);

  // Brass valve handwheels on pump manifold
  const handwheelGeo = trackGeo(new THREE.TorusGeometry(0.036, 0.008, 8, 16));
  for (const vx of [-0.26, -0.14]) {
    const hw = addMesh(pumpUnitGroup, 'oil_pump_unit', handwheelGeo, pumpBodyOrangeMat, false);
    hw.rotation.x = Math.PI / 2;
    hw.position.set(vx, 0.35, 0.14);
  }

  // Twin braided flexible hoses connecting the 90° copper headers flush onto the Oil Pump manifold ports!
  const buildFlexTube = (
    partId: BakeliteScrewPartId,
    start: { x: number; y: number; z: number },
    end: { x: number; y: number; z: number },
    startDir: { x: number; y: number; z: number },
    endDir: { x: number; y: number; z: number },
    sagY: number,
    bulgeZ: number,
    mat: THREE.Material,
  ) => {
    const pts = buildFlexibleHosePoints(start, end, startDir, endDir, sagY, bulgeZ, 18);
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
    addMesh(
      rootGroup,
      partId,
      trackGeo(new THREE.TubeGeometry(curve, 24, 0.025, 10, false)),
      mat,
      false,
    );
    const f1 = addMesh(rootGroup, partId, raccordHexGeo, brassFittingMat, false);
    orientAlong(f1, start, startDir);
    const f2 = addMesh(rootGroup, partId, raccordHexGeo, brassFittingMat, false);
    orientAlong(f2, end, endDir);
  };

  buildFlexTube(
    'thermoregulator_headers',
    { x: 1.56, y: 0.34, z: -0.44 },
    { x: 1.92, y: 0.28, z: -0.5 },
    { x: 0, y: 0, z: -1 },
    { x: -1, y: 0, z: 0.2 },
    0.04,
    -0.06,
    braidedHoseMat,
  );
  buildFlexTube(
    'thermoregulator_headers',
    { x: 1.68, y: 0.22, z: -0.44 },
    { x: 2.04, y: 0.2, z: -0.5 },
    { x: 0, y: 0, z: -1 },
    { x: -1, y: 0, z: 0.2 },
    0.03,
    -0.08,
    braidedHoseMat,
  );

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
  // Zone 1 Feed r=0.068 (deep flights) -> Zone 2 Compression conical taper -> Zone 3 r=0.112 -> smooth splined shaft to 2.02
  const rootProfile = [
    new THREE.Vector2(0.112, clapetBaseX), // front shoulder right behind Siège (-0.62)
    new THREE.Vector2(0.112, -0.1), // Compression zone end
    new THREE.Vector2(0.068, 0.42), // Feed zone under Hopper (deep flights)
    new THREE.Vector2(0.068, 0.68), // End of helical flights (remains inside rear bearing even at 100% dosage!)
    new THREE.Vector2(0.084, 0.72), // Smooth stepped drive shaft collar
    new THREE.Vector2(0.084, 2.02), // Rear splined coupling driving into Hydraulic Motor
  ];
  const screwCoreGeo = trackGeo(new THREE.LatheGeometry(rootProfile, 24));
  screwCoreGeo.rotateZ(-Math.PI / 2);
  addMesh(screwSpinGroup, 'helical_screw', screwCoreGeo, screwChromeMat);

  // Continuous 3D Helical Screw Flights with TRUE reverse-auger chirality (kept strictly inside barrel/rear bearing!)
  const helixCurve = new ReverseAugerScrewHelix(clapetBaseX + 0.04, 0.68, 0.136, 9);
  const helixGeo = trackGeo(new THREE.TubeGeometry(helixCurve, 190, 0.017, 8, false));
  addMesh(screwSpinGroup, 'helical_screw', helixGeo, screwFlightMat);

  // High-contrast axial drive keyway splines along rear shaft (`x = 0.88..1.84`) so reverse spin (`Dévissage`) is unmistakable!
  const keywayBarGeo = trackGeo(new THREE.BoxGeometry(0.96, 0.038, 0.03));
  for (let k = 0; k < 3; k++) {
    const keyBar = addMesh(
      screwSpinGroup,
      'helical_screw',
      keywayBarGeo,
      k === 0 ? screwSplineIndexMat : clapetSiegeMat,
      false,
    );
    const a = (k * Math.PI * 2) / 3;
    keyBar.position.set(1.36, Math.cos(a) * 0.088, Math.sin(a) * 0.088);
    keyBar.rotation.x = a;
  }

  // High-contrast rotational index bands along the screw front & rear shaft
  const spinTabGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.21, 0.024));
  for (const tx of [clapetBaseX + 0.03, 0.78]) {
    const tab = addMesh(screwSpinGroup, 'helical_screw', spinTabGeo, screwSplineIndexMat, false);
    tab.position.set(tx, 0, 0);
  }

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
  //  - OPEN (open=1): slides FORWARD by bagueOpenTravelX (0.110) to -0.828 -> opens huge pass-through gap!
  //  - Cutaway front inspection window (`bagueFrontArc`) hides when `cutawayOpen === true` so user sees
  //    inside the Bague bore (`stem` + `Flux de matière` + `Siège` sealing contact)!
  const bagueLen = 0.084;
  const bagueSealedCenterX = siegeCenterX - siegeLen * 0.5 - bagueLen * 0.5; // -0.718
  const bagueGroup = new THREE.Group();
  bagueGroup.name = 'ClapetSlidingBagueRing';
  screwTranslateGroup.add(bagueGroup);

  const bagueRearOuterGeo = trackGeo(
    new THREE.CylinderGeometry(0.15, 0.15, bagueLen, 24, 1, true, Math.PI * 0.45, Math.PI * 1.1),
  );
  bagueRearOuterGeo.rotateZ(Math.PI / 2);
  addMesh(bagueGroup, 'check_ring_clapet', bagueRearOuterGeo, clapetBagueMat);

  const bagueRearInnerGeo = trackGeo(
    new THREE.CylinderGeometry(0.112, 0.112, bagueLen, 20, 1, true, Math.PI * 0.45, Math.PI * 1.1),
  );
  bagueRearInnerGeo.rotateZ(Math.PI / 2);
  addMesh(bagueGroup, 'check_ring_clapet', bagueRearInnerGeo, clapetBagueMat, false);

  const bagueSectionLipGeo = trackGeo(new THREE.BoxGeometry(bagueLen, 0.038, 0.016));
  for (const sy of [-1, 1]) {
    const lip = addMesh(bagueGroup, 'check_ring_clapet', bagueSectionLipGeo, clapetBagueMat, false);
    lip.position.set(0, sy * 0.131, 0);
  }

  const bagueFrontArc = new THREE.Group();
  bagueGroup.add(bagueFrontArc);
  const bagueFrontOuterGeo = trackGeo(
    new THREE.CylinderGeometry(0.15, 0.15, bagueLen, 20, 1, true, -Math.PI * 0.55, Math.PI * 1.1),
  );
  bagueFrontOuterGeo.rotateZ(Math.PI / 2);
  addMesh(bagueFrontArc, 'check_ring_clapet', bagueFrontOuterGeo, clapetBagueMat);

  // Glowing Bakelite melt flow annulus (`Flux de matière`) visible ONLY when Bague is OPEN during DOSAGE!
  const flowAnnulusGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.15, 20));
  flowAnnulusGeo.rotateZ(Math.PI / 2);
  const flowAnnulusMesh = addMesh(
    screwTranslateGroup,
    'melt_cushion_zone',
    flowAnnulusGeo,
    clapetFlowAnnulusMat,
    false,
  );
  flowAnnulusMesh.position.set(clapetBaseX - 0.125, 0, 0);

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
  // 5. HYDRAULIC SCREW DRIVE MOTOR & INJECTION THRUST CARRIAGE (`hydraulic_screw_drive`)
  //    Connected directly to the rear splined screw shaft (`x = 1.92 .. 3.04`)
  //    with parallel 90° steel hydraulic pipes, Contre-pression valve & live flexibles!
  // ═══════════════════════════════════════════════════════════════════════════
  const driveSlideLen = 1.56;
  const driveRailGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, driveSlideLen, 14));
  driveRailGeo.rotateZ(Math.PI / 2);
  for (const rz of [-0.26, 0.26]) {
    const rail = addMesh(rootGroup, 'hydraulic_screw_drive', driveRailGeo, screwChromeMat);
    rail.position.set(2.68, 0.26, rz);
  }

  // Stationary Rear Hydraulic Thrust Anchor Block at x = 3.44
  const rearAnchor = addMesh(
    rootGroup,
    'hydraulic_screw_drive',
    trackGeo(new THREE.BoxGeometry(0.18, axisY + 0.2, 0.72)),
    hydDarkSteelMat,
  );
  rearAnchor.position.set(3.46, (axisY + 0.2) * 0.5, 0);

  // Translating Hydraulic Screw Motor Yoke riding along the twin rails with screwTranslateGroup
  const driveYokeGroup = new THREE.Group();
  driveYokeGroup.name = 'HydraulicScrewDriveYoke';
  driveYokeGroup.position.set(0, axisY, 0);
  rootGroup.add(driveYokeGroup);

  const yokeBody = addMesh(
    driveYokeGroup,
    'hydraulic_screw_drive',
    trackGeo(new THREE.BoxGeometry(0.22, 0.68, 0.68)),
    hydDarkSteelMat,
  );
  yokeBody.position.set(1.94, -0.14, 0);

  // Blue Radial Hydraulic Screw Motor housing coaxial with screw shaft
  const hydMotorDrumGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 22));
  hydMotorDrumGeo.rotateZ(Math.PI / 2);
  const hydMotorDrum = addMesh(
    driveYokeGroup,
    'hydraulic_screw_drive',
    hydMotorDrumGeo,
    hydMotorBlueMat,
  );
  hydMotorDrum.position.set(2.18, 0, 0);

  // 5 radial cylinder bosses around the hydraulic screw motor housing
  const radBossGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 14));
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const boss = addMesh(
      driveYokeGroup,
      'hydraulic_screw_drive',
      radBossGeo,
      hydDarkSteelMat,
      false,
    );
    boss.position.set(2.18, Math.cos(a) * 0.23, Math.sin(a) * 0.23);
    boss.rotation.x = a;
  }

  // Dual hydraulic injection thrust rods anchoring moving yoke to stationary rear anchor
  const thrustRodGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.56, 14));
  thrustRodGeo.rotateZ(Math.PI / 2);
  for (const rz of [-0.24, 0.24]) {
    const rod = addMesh(
      rootGroup,
      'hydraulic_screw_drive',
      thrustRodGeo,
      screwChromeMat,
      false,
    );
    rod.position.set(2.68, axisY, rz);
  }

  // Stationary Hydraulic Valve & Contre-Pression Manifold on front-right bench (`x = 2.48, y = 0.18, z = 0.44`)
  const hydManifold = addMesh(
    rootGroup,
    'hydraulic_screw_drive',
    trackGeo(new THREE.BoxGeometry(0.46, 0.26, 0.2)),
    hydDarkSteelMat,
  );
  hydManifold.position.set(2.54, 0.13, 0.46);

  // Strictly 90° steel hydraulic feed pipes connecting stationary manifold -> rear anchor cylinders
  buildStrict90TubeFromPts(
    [
      { x: 2.77, y: 0.18, z: 0.46 },
      { x: 3.46, y: 0.18, z: 0.46 },
      { x: 3.46, y: axisY, z: 0.46 },
      { x: 3.46, y: axisY, z: 0.24 },
    ],
    0.018,
    hydPipeSteelMat,
    'hydraulic_screw_drive',
  );
  buildStrict90TubeFromPts(
    [
      { x: 2.77, y: 0.11, z: 0.46 },
      { x: 3.55, y: 0.11, z: 0.46 },
      { x: 3.55, y: axisY, z: 0.46 },
      { x: 3.55, y: axisY, z: -0.24 },
    ],
    0.018,
    hydPipeSteelMat,
    'hydraulic_screw_drive',
  );

  // Dynamic live-flexing braided hydraulic hoses connecting stationary manifold -> moving hydraulic screw motor!
  const dynSamples = 18;
  const createDynHose = (mat: THREE.Material) => {
    const radial = 8;
    const vCount = (dynSamples + 1) * (radial + 1);
    const pos = new Float32Array(vCount * 3);
    const norm = new Float32Array(vCount * 3);
    const indices: number[] = [];
    for (let i = 0; i < dynSamples; i++) {
      for (let j = 0; j < radial; j++) {
        const a = i * (radial + 1) + j;
        const b = (i + 1) * (radial + 1) + j;
        const c = (i + 1) * (radial + 1) + (j + 1);
        const d = i * (radial + 1) + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }
    const geo = trackGeo(new THREE.BufferGeometry());
    const posAttr = new THREE.BufferAttribute(pos, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const normAttr = new THREE.BufferAttribute(norm, 3);
    normAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('normal', normAttr);
    geo.setIndex(indices);
    const mesh = addMesh(rootGroup, 'hydraulic_screw_drive', geo, mat, false);
    mesh.frustumCulled = false;

    const fStart = addMesh(rootGroup, 'hydraulic_screw_drive', raccordHexGeo, brassFittingMat, false);
    const fEnd = addMesh(rootGroup, 'hydraulic_screw_drive', raccordHexGeo, brassFittingMat, false);

    const tVec = new THREE.Vector3();
    const prevT = new THREE.Vector3();
    const nVec = new THREE.Vector3();
    const bVec = new THREE.Vector3();
    const axis = new THREE.Vector3();
    let lastX = Number.NaN;

    const updateEnd = (
      start: { x: number; y: number; z: number },
      end: { x: number; y: number; z: number },
      sDir: { x: number; y: number; z: number },
      eDir: { x: number; y: number; z: number },
      sagY: number,
      bulgeZ: number,
    ) => {
      if (Math.abs(end.x - lastX) < 1e-4) return;
      lastX = end.x;
      const pts = buildFlexibleHosePoints(start, end, sDir, eDir, sagY, bulgeZ, dynSamples);
      tVec.set(pts[1].x - pts[0].x, pts[1].y - pts[0].y, pts[1].z - pts[0].z).normalize();
      const up = Math.abs(tVec.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      nVec.crossVectors(up, tVec).normalize();
      bVec.crossVectors(tVec, nVec).normalize();

      const rad = 0.02;
      for (let i = 0; i <= dynSamples; i++) {
        const p = pts[i];
        const pPrev = pts[Math.max(0, i - 1)];
        const pNext = pts[Math.min(dynSamples, i + 1)];
        prevT.copy(tVec);
        tVec.set(pNext.x - pPrev.x, pNext.y - pPrev.y, pNext.z - pPrev.z).normalize();
        if (i > 0) {
          axis.crossVectors(prevT, tVec);
          const sinA = axis.length();
          if (sinA > 1e-5) {
            axis.divideScalar(sinA);
            const ang = Math.atan2(sinA, THREE.MathUtils.clamp(prevT.dot(tVec), -1, 1));
            nVec.applyAxisAngle(axis, ang).normalize();
          }
          bVec.crossVectors(tVec, nVec).normalize();
        }
        for (let j = 0; j <= radial; j++) {
          const th = (j / radial) * Math.PI * 2;
          const c = Math.cos(th);
          const s = Math.sin(th);
          const nx = c * nVec.x + s * bVec.x;
          const ny = c * nVec.y + s * bVec.y;
          const nz = c * nVec.z + s * bVec.z;
          const idx = (i * (radial + 1) + j) * 3;
          pos[idx] = p.x + rad * nx;
          pos[idx + 1] = p.y + rad * ny;
          pos[idx + 2] = p.z + rad * nz;
          norm[idx] = nx;
          norm[idx + 1] = ny;
          norm[idx + 2] = nz;
        }
      }
      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      geo.computeBoundingSphere();
      orientAlong(fStart, start, sDir);
      orientAlong(fEnd, end, eDir);
    };

    return { updateEnd };
  };

  const motorDynHoseA = createDynHose(braidedHoseMat);
  const motorDynHoseB = createDynHose(braidedHoseMat);

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. LIVE EXPANDING MELT CUSHION (`Matelas`) + BARE TAPERED NOZZLE + HOT MOLD 175°C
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
  // 7. HIGHLIGHT & LIVE KINEMATIC / THERMAL VISUAL SYNCHRONIZATION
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
    bagueFrontArc.visible = !state.cutawayOpen;

    // 1. Screw axial translation (~half the barrel at full dosage!) & reverse rotation
    //    Even at screwRetractNorm = 0, pointeNose stays at -1.04 (> barrelStartX = -1.10)!
    const retractOffsetX = state.screwRetractNorm * maxScrewStroke;
    screwTranslateGroup.position.set(retractOffsetX, axisY, 0);
    screwSpinGroup.rotation.x = state.screwAngleRad;
    driveYokeGroup.position.set(retractOffsetX, axisY, 0);

    // Live-flexing hydraulic motor hoses tracking the translating drive yoke
    motorDynHoseA.updateEnd(
      { x: 2.4, y: 0.26, z: 0.46 },
      { x: retractOffsetX + 2.18, y: axisY - 0.16, z: 0.24 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: -0.5, z: 0.86 },
      0.08,
      0.1,
    );
    motorDynHoseB.updateEnd(
      { x: 2.58, y: 0.26, z: 0.46 },
      { x: retractOffsetX + 2.26, y: axisY - 0.22, z: 0.22 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: -0.5, z: 0.86 },
      0.1,
      0.14,
    );

    // 2. Oil Thermoregulator Pump live impeller spin & analog gauge needle
    oilPumpSpinGroup.rotation.x = state.oilPumpAngleRad;
    const clampedTemp = Math.max(0, Math.min(150, state.meltTempC));
    oilDialNeedlePivot.rotation.z = Math.PI * 0.75 - (clampedTemp / 150) * Math.PI * 1.5;

    // 3. Sliding Check-Ring (`Bague de retenue`):
    //    - OPEN_DOSAGE (ringOpen = 1): slides FORWARD by 0.110 to open a crisp gap off Siège!
    //    - SEALED_INJECTION (ringOpen = 0): snaps BACKWARD flush onto Siège (ZERO gap)!
    const bagueLocalX = bagueSealedCenterX - state.clapetRingOpenNorm * bagueOpenTravelX;
    bagueGroup.position.set(bagueLocalX, 0, 0);

    // Melt flow annulus visible only when Clapet is physically open during Dosage!
    flowAnnulusMesh.visible = state.clapetRingOpenNorm > 0.22 && !state.thermalCureSeizure;
    flowAnnulusMesh.scale.set(
      1,
      0.88 + 0.12 * state.clapetRingOpenNorm,
      0.88 + 0.12 * state.clapetRingOpenNorm,
    );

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

    // 4. Expanding / Contracting Melt Cushion (`Matelas / Dose`) cleanly filling barrel front
    //    between nozzle rear (`barrelStartX = -1.10`) and screw Pointe tip (`retractOffsetX + pointeNoseLocalX`)
    const cushionEndX = retractOffsetX + pointeNoseLocalX;
    const cushionLen = Math.max(0.06, cushionEndX - barrelStartX);
    meltCushionMesh.scale.set(cushionLen, 1, 1);
    meltCushionMesh.position.set(barrelStartX + cushionLen * 0.5, axisY, 0);

    // 5. Thermal color feedback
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

    // 6. Hot Bakelite Mold Cavity Fill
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
