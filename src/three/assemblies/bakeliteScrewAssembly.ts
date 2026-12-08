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
 * Right-hand helix threaded (`Pas à droite`) toward `-X` (mold):
 *  - As `t` increases from `-X` (Clapet) toward `+X` (Hopper), `angle = -2*PI*turns*t`.
 *  - Viewed from the Nozzle (`-X` looking `+X`), `rotation.x` decreasing = counter-clockwise
 *    (`Sens anti-horaire`), visually augering Bakelite powder forward (`-X`) while the screw
 *    retracts rightward (`+X`).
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

/** Helical spring coil (`Ressort de rappel`) anchored at local x=0 and extending toward `-X`. */
class ReturnSpringHelix extends THREE.Curve<THREE.Vector3> {
  private readonly length: number;
  private readonly radius: number;
  private readonly turns: number;

  constructor(length: number, radius: number, turns: number) {
    super();
    this.length = length;
    this.radius = radius;
    this.turns = turns;
  }

  getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const x = -t * this.length;
    const angle = t * Math.PI * 2 * this.turns;
    return optionalTarget.set(
      x,
      Math.cos(angle) * this.radius,
      Math.sin(angle) * this.radius,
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
        x: 16,
        w: 238,
        color: '#ef4444',
        title: 'ZONE 3 · DOSAGE / CLAPET',
        sub: 'POINTE COURTE · 95°C',
      },
      {
        x: 268,
        w: 256,
        color: '#f59e0b',
        title: 'ZONE 2 · HUILE 80–100°C',
        sub: 'COMPRESSION 1.19:1 · CISAILLEMENT',
      },
      {
        x: 538,
        w: 248,
        color: '#38bdf8',
        title: 'ZONE FROIDE À RAINURES',
        sub: 'EAU FROIDE · FRICTION DIFF.',
      },
      {
        x: 800,
        w: 208,
        color: '#22c55e',
        title: 'RACLEURS + PURGE',
        sub: 'LUMIÈRE DE PURGE ARRIÈRE',
      },
    ];
    for (const z of zones) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(z.x, 16, z.w, 96);
      ctx.fillStyle = z.color;
      ctx.fillRect(z.x, 16, z.w, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(z.title, z.x + z.w / 2, 58);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px monospace';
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
  // 50°C Stop Cooling target marker (cyan)
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.35)';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(128, 128, 92, startA + (45 / 150) * sweep, startA + (58 / 150) * sweep);
  ctx.stroke();

  // Optimal 80..100°C band highlighted in green
  ctx.strokeStyle = 'rgba(22, 163, 74, 0.35)';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(128, 128, 92, startA + (80 / 150) * sweep, startA + (100 / 150) * sweep);
  ctx.stroke();

  // Danger >= 116°C band in red
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.34)';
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
  ctx.font = 'bold 21px monospace';
  ctx.fillText('HUILE °C', 128, 176);
  ctx.fillStyle = '#ea580c';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('50° ARRÊT · 90°', 128, 204);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

/**
 * Dedicated Modular 3D Assembly of the BILLION H 485/140 Bakelite Plasticizing Screw:
 *  - Translating Injection Carriage (`Recul buse` isolating 90°C nozzle from 175°C mold)
 *  - Low-Compression (~1.19:1) Screw (`Pas à droite`, counter-clockwise rotation from nozzle)
 *    with full-stroke helical coverage under the Water-Cooled Grooved Feed Zone (`Zone froide à rainures`)
 *  - Rear Purge Slot (`Lumière de purge`) + Green Scraper Seals (`Racleurs`) protecting bearings
 *  - Short Conical Pointe + Sliding `Bague de retenue` + `Siège` (`Clapet anti-retour`)
 *  - Split 175°C Hot Mold with Amber `Plaques isolantes`, Cartridge Heaters, `Carotte/Canaux/Évents`,
 *    Open `Tasseaux` Pocket, `Batterie d'éjection`, 4 `Éjecteurs` pins, and compressing helical `Ressorts de rappel`
 *  - Live `Purge à l'air` melt stream outside mold.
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
    flightStartLocalX,
    flightEndLocalX,
    racleurSealX,
    nozzleReculTravelX,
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
  const racleurSealGreenMat = makeMat('barrel_cylinder', {
    color: 0x16a34a,
    roughness: 0.55,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const coldWaterJacketMat = makeMat('feed_hopper', {
    color: 0x0284c7,
    roughness: 0.32,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  const groovedSleeveMat = makeMat('feed_hopper', {
    color: 0x1e293b,
    roughness: 0.28,
    metalness: 0.82,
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
  const coldWaterHoseMat = makeMat('feed_hopper', {
    color: 0x0ea5e9,
    roughness: 0.42,
    metalness: 0.28,
  });
  const coldWaterReturnMat = makeMat('feed_hopper', {
    color: 0x38bdf8,
    roughness: 0.36,
    metalness: 0.42,
  });
  const clearGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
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
  const insulationPlateMat = makeMat('nozzle_mold_gate', {
    color: 0x92400e,
    roughness: 0.68,
    metalness: 0.08,
  });
  const cartridgeHeaterMat = makeMat('nozzle_mold_gate', {
    color: 0xef4444,
    emissive: 0xea580c,
    emissiveIntensity: 0.82,
    roughness: 0.24,
    metalness: 0.4,
  });
  const ejectorBatteryMat = makeMat('nozzle_mold_gate', {
    color: 0xd97706,
    roughness: 0.32,
    metalness: 0.72,
  });
  const returnSpringMat = makeMat('nozzle_mold_gate', {
    color: 0x38bdf8,
    roughness: 0.24,
    metalness: 0.88,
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

  // Translating Injection Carriage Group (`Recul Buse` carriage moves along +X by nozzleReculTravelX)
  const carriageGroup = new THREE.Group();
  carriageGroup.name = 'BakeliteInjectionCarriageGroup';
  rootGroup.add(carriageGroup);

  // Stationary carriage slide ways anchored on bench under barrel/drive
  const carriageBedRailGeo = trackGeo(new THREE.BoxGeometry(5.2, 0.04, 0.06));
  for (const rz of [-0.28, 0.28]) {
    const bedRail = addMesh(
      rootGroup,
      'hydraulic_screw_drive',
      carriageBedRailGeo,
      hydDarkSteelMat,
      false,
    );
    bedRail.position.set(1.42, 0.02, rz);
  }

  // Front cutaway cover group inside carriage (hides when cutawayOpen === true)
  const carriageCutawayGroup = new THREE.Group();
  carriageCutawayGroup.name = 'BakeliteBarrelCutawayCover';
  carriageGroup.add(carriageCutawayGroup);

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. NITRIDED BARREL, COLD WATER-COOLED GROOVED THROAT & REAR PURGE/RACLEURS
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
  const barrelRear = addMesh(carriageGroup, 'barrel_cylinder', barrelRearGeo, barrelSteelMat);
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
    carriageGroup,
    'barrel_cylinder',
    barrelInnerRearGeo,
    barrelCutFaceMat,
    false,
  );
  barrelInnerRear.position.set(barrelMidX, axisY, 0);

  // Longitudinal inner grooves (`Rainures`) machined inside Zone Froide (`x = 0.52 .. 0.92`)
  const grooveRibGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.014, 0.014));
  for (const angle of [-Math.PI * 0.35, -Math.PI * 0.14, Math.PI * 0.14, Math.PI * 0.35]) {
    const rib = addMesh(carriageGroup, 'feed_hopper', grooveRibGeo, groovedSleeveMat, false);
    rib.position.set(
      hopperCenterX,
      axisY + Math.sin(angle) * (barrelInnerR - 0.005),
      -Math.cos(angle) * (barrelInnerR - 0.005),
    );
    rib.rotation.x = angle;
  }

  // Water-Cooled Feed Jacket (`Zone froide à eau`, x = 0.52 .. 0.92) around Hopper
  const coldJacketRearGeo = trackGeo(
    new THREE.CylinderGeometry(
      barrelOuterR + 0.028,
      barrelOuterR + 0.028,
      0.4,
      24,
      1,
      true,
      Math.PI / 2,
      Math.PI,
    ),
  );
  coldJacketRearGeo.rotateZ(Math.PI / 2);
  const coldJacketRear = addMesh(
    carriageGroup,
    'feed_hopper',
    coldJacketRearGeo,
    coldWaterJacketMat,
  );
  coldJacketRear.position.set(hopperCenterX, axisY, 0);

  const coldJacketFrontGeo = trackGeo(
    new THREE.CylinderGeometry(
      barrelOuterR + 0.028,
      barrelOuterR + 0.028,
      0.4,
      24,
      1,
      true,
      -Math.PI / 2,
      Math.PI,
    ),
  );
  coldJacketFrontGeo.rotateZ(Math.PI / 2);
  const coldJacketFront = addMesh(
    carriageCutawayGroup,
    'feed_hopper',
    coldJacketFrontGeo,
    coldWaterJacketMat,
  );
  coldJacketFront.position.set(hopperCenterX, axisY, 0);

  // Brass Cold-Water Feed Fittings on rear flank of Zone Froide jacket (strictly x >= 0.63, clear of hot oil at x <= 0.44!)
  const waterPortGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.065, 8));
  waterPortGeo.rotateX(Math.PI / 2);
  for (const wx of [hopperCenterX - 0.09, hopperCenterX + 0.09]) {
    const wp = addMesh(carriageGroup, 'feed_hopper', waterPortGeo, brassFittingMat, false);
    wp.position.set(wx, axisY - 0.03, -(barrelOuterR + 0.045));
  }

  // Rear half-shell Bakelite Powder (Zone froide under hopper) -> Molten Paste (Zone 2) trough bed
  const troughPowderGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.146,
      0.146,
      0.64,
      20,
      1,
      true,
      Math.PI / 2,
      Math.PI,
    ),
  );
  troughPowderGeo.rotateZ(Math.PI / 2);
  const troughPowder = addMesh(
    carriageGroup,
    'melt_cushion_zone',
    troughPowderGeo,
    bakelitePowderMat,
    false,
  );
  troughPowder.position.set(0.72, axisY, 0);

  const troughMeltGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.146,
      0.146,
      1.42,
      20,
      1,
      true,
      Math.PI / 2,
      Math.PI,
    ),
  );
  troughMeltGeo.rotateZ(Math.PI / 2);
  const troughMelt = addMesh(
    carriageGroup,
    'melt_cushion_zone',
    troughMeltGeo,
    compressionMeltMat,
    false,
  );
  troughMelt.position.set(-0.31, axisY, 0);

  // Top & Bottom machined cutaway wall lips along Z = 0
  const wallThick = barrelOuterR - barrelInnerR;
  const cutLipGeo = trackGeo(new THREE.BoxGeometry(barrelLen, wallThick, 0.014));
  for (const sy of [-1, 1]) {
    const lip = addMesh(carriageGroup, 'barrel_cylinder', cutLipGeo, barrelCutFaceMat, false);
    lip.position.set(barrelMidX, axisY + sy * (barrelInnerR + wallThick * 0.5), 0);
  }

  // Front bolted flange collar at barrelStartX = -1.10
  const frontFlangeRingGeo = trackGeo(
    new THREE.CylinderGeometry(barrelOuterR + 0.045, barrelOuterR + 0.045, 0.06, 24),
  );
  frontFlangeRingGeo.rotateZ(Math.PI / 2);
  const frontFlangeCollar = addMesh(
    carriageGroup,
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
    carriageCutawayGroup,
    'barrel_cylinder',
    barrelFrontGeo,
    barrelSteelMat,
  );
  barrelFront.position.set(barrelMidX, axisY, 0);

  // Barrel support saddles riding on carriage bed rails
  const saddleGeo = trackGeo(new THREE.BoxGeometry(0.18, axisY - barrelOuterR - 0.04, 0.58));
  for (const sx of [-0.92, 1.38]) {
    const saddle = addMesh(carriageGroup, 'barrel_cylinder', saddleGeo, barrelSteelMat);
    saddle.position.set(sx, 0.04 + (axisY - barrelOuterR - 0.04) * 0.5, 0);
  }

  // Rear Purge & Seal Housing (`x = 1.50 .. 2.04`):
  //  - Upper cutaway shell leaving bottom open (`Lumière de purge`) at x = 1.56..1.88
  //  - Twin green `Racleurs` scraper seals at x = 1.98, 2.02 sealing smooth rear shaft
  const purgeHousingRearGeo = trackGeo(
    new THREE.CylinderGeometry(0.215, 0.215, 0.54, 22, 1, true, Math.PI * 0.45, Math.PI * 1.1),
  );
  purgeHousingRearGeo.rotateZ(Math.PI / 2);
  const purgeHousingRear = addMesh(
    carriageGroup,
    'barrel_cylinder',
    purgeHousingRearGeo,
    barrelSteelMat,
  );
  purgeHousingRear.position.set(barrelEndX + 0.27, axisY, 0);

  const purgeCatchTrayGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.03, 0.34));
  const purgeCatchTray = addMesh(
    carriageGroup,
    'barrel_cylinder',
    purgeCatchTrayGeo,
    hydDarkSteelMat,
    false,
  );
  purgeCatchTray.position.set(1.72, axisY - 0.26, 0);

  // Green Racleurs scraper seals gripping smooth drive shaft at x = 1.98, 2.02
  const racleurHalfGeo = trackGeo(
    new THREE.RingGeometry(0.09, 0.185, 22, 1, Math.PI * 0.5, Math.PI),
  );
  racleurHalfGeo.rotateY(Math.PI / 2);
  for (const rx of [racleurSealX, racleurSealX + 0.04]) {
    const rac = addMesh(carriageGroup, 'barrel_cylinder', racleurHalfGeo, racleurSealGreenMat, false);
    rac.position.set(rx, axisY, 0);
  }

  // Crisp 4-Zone Engineering Legend Plaque mounted along the front bench apron
  const legendTex = createZoneLegendTexture();
  legendTex.anisotropy = Math.min(4, maxAnisotropy);
  textures.add(legendTex);
  const legendMat = trackMat(new THREE.MeshBasicMaterial({ map: legendTex }));
  const legendPlaque = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.85, 0.3)),
    legendMat,
  );
  legendPlaque.position.set(0.32, 0.17, 0.48);
  legendPlaque.rotation.x = -0.35;
  rootGroup.add(legendPlaque);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. COPPER OIL COILS (ZONE 2/3 ONLY) + 90° HEADERS + THERMOREGULATOR PUMP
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

  // Wrap copper coils strictly around Zone 2/3 (-0.98 .. +0.44), stopping cleanly BEFORE Zone Froide!
  for (let i = 0; i < 14; i++) {
    const cx = -0.98 + i * 0.11;
    if (cx > 0.45) continue;
    const rCoil = addMesh(carriageGroup, 'copper_oil_coils', coilRearGeo, copperOilMat);
    rCoil.position.set(cx, axisY, 0);

    const fCoil = addMesh(carriageCutawayGroup, 'copper_oil_coils', coilFrontGeo, copperOilMat);
    fCoil.position.set(cx, axisY, 0);
  }

  const raccordHexGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.052, 6));
  const buildStrict90TubeFromPts = (
    parent: THREE.Object3D,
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
    addMesh(parent, partId, geo, mat, false);

    if (addRaccords && poly.length >= 2) {
      const s0 = poly[0];
      const s1 = poly[1];
      const e0 = poly[poly.length - 2];
      const e1 = poly[poly.length - 1];
      const m1 = addMesh(parent, partId, raccordHexGeo, brassFittingMat, false);
      orientAlong(m1, s0, { x: s1.x - s0.x, y: s1.y - s0.y, z: s1.z - s0.z });
      const m2 = addMesh(parent, partId, raccordHexGeo, brassFittingMat, false);
      orientAlong(m2, e1, { x: e1.x - e0.x, y: e1.y - e0.y, z: e1.z - e0.z });
    }
  };

  // Twin parallel 90° Copper Supply (Aller, z=-0.20) & Return (Retour, z=-0.34) Headers riding with Carriage
  // Terminates strictly at x=0.44 / 0.36 right behind Zone 2/3 coils, 100% CLEAR of Zone Froide (`x=0.52..0.92`)!
  buildStrict90TubeFromPts(
    carriageGroup,
    [
      { x: -0.98, y: axisY + 0.24, z: -0.2 },
      { x: -0.98, y: axisY + 0.34, z: -0.2 },
      { x: 0.44, y: axisY + 0.34, z: -0.2 },
      { x: 0.44, y: 0.34, z: -0.2 },
      { x: 0.44, y: 0.34, z: -0.44 },
    ],
    0.024,
    headerCopperMat,
    'thermoregulator_headers',
  );
  buildStrict90TubeFromPts(
    carriageGroup,
    [
      { x: -0.78, y: axisY + 0.24, z: -0.34 },
      { x: -0.78, y: axisY + 0.24, z: -0.34 },
      { x: 0.36, y: axisY + 0.24, z: -0.34 },
      { x: 0.36, y: 0.22, z: -0.34 },
      { x: 0.36, y: 0.22, z: -0.44 },
    ],
    0.024,
    headerCopperMat,
    'thermoregulator_headers',
  );

  // Zone 2/3 drop branches connecting barrel coils directly into both headers
  for (const zx of [-0.65, -0.15, 0.32]) {
    buildStrict90TubeFromPts(
      carriageGroup,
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
  for (const zx of [-0.78, -0.28, 0.2]) {
    buildStrict90TubeFromPts(
      carriageGroup,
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

  // Green Stauff dual-pipe clamp blocks anchoring parallel headers within heated zone (clear of Zone Froide!)
  const stauffBodyGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.16, 0.22));
  for (const cx of [-0.42, 0.14]) {
    const clamp = addMesh(
      carriageGroup,
      'thermoregulator_headers',
      stauffBodyGeo,
      stauffClampGreenMat,
      false,
    );
    clamp.position.set(cx, axisY + 0.29, -0.27);
  }

  // --- 2B. Stationary 380V Thermal-Oil Thermoregulator (`Thermorégulateur d'huile caloporteuse`) ---
  const pumpUnitGroup = new THREE.Group();
  pumpUnitGroup.name = 'BakeliteOilThermoregulatorPump';
  pumpUnitGroup.position.set(2.18, 0, -0.68);
  rootGroup.add(pumpUnitGroup);

  const pumpSkid = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.84, 0.06, 0.48)),
    pumpSteelMat,
  );
  pumpSkid.position.set(0, 0.03, 0);

  // Translucent Thermal-Oil Reservoir (`Réservoir Huile caloporteuse`) + Amber Oil + Internal Copper Serpentin
  const unitAmberOilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0x92400e,
      emissiveIntensity: 0.22,
      roughness: 0.22,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
    }),
  );
  const unitFloatRodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.88,
    }),
  );
  const unitGlowHeaterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.3,
    }),
  );

  const resFill = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.32, 0.28, 0.26)),
    unitAmberOilMat,
    false,
  );
  resFill.position.set(-0.2, 0.2, -0.04);

  const resGlass = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.34, 0.42, 0.28)),
    clearGlassMat,
    false,
  );
  resGlass.position.set(-0.2, 0.27, -0.04);

  const resLid = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.36, 0.03, 0.3)),
    hydDarkSteelMat,
    false,
  );
  resLid.position.set(-0.2, 0.49, -0.04);

  // Submerged copper Serpentin cooling coil inside reservoir
  const unitSerpGeo = trackGeo(new THREE.TorusGeometry(0.085, 0.012, 8, 18));
  unitSerpGeo.rotateX(Math.PI / 2);
  for (let s = 0; s < 4; s++) {
    const sc = addMesh(pumpUnitGroup, 'oil_pump_unit', unitSerpGeo, headerCopperMat, false);
    sc.position.set(-0.24, 0.12 + s * 0.055, -0.04);
  }

  // Float Ball + Vertical Rod + Elevated Dry `Fin de course` above the hot lid!
  const unitFloatBall = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.SphereGeometry(0.042, 14, 12)),
    unitGlowHeaterMat,
    false,
  );
  unitFloatBall.position.set(-0.11, 0.34, 0.02);

  const unitFloatRod = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 10)),
    unitFloatRodMat,
    false,
  );
  unitFloatRod.position.set(-0.11, 0.54, 0.02);

  const unitFcBody = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.065, 0.09, 0.055)),
    hydMotorBlueMat,
  );
  unitFcBody.position.set(-0.19, 0.7, 0.02);

  const unitFcArm = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.075, 0.014, 0.016)),
    unitFloatRodMat,
    false,
  );
  unitFcArm.position.set(-0.14, 0.72, 0.02);

  // Cutaway 380V Chaudière Boiler w/ Thermoplongeurs (`x = +0.20`)
  const boilerShell = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(
      new THREE.CylinderGeometry(0.12, 0.12, 0.42, 20, 1, true, Math.PI * 0.45, Math.PI * 1.15),
    ),
    pumpBodyOrangeMat,
  );
  boilerShell.position.set(0.2, 0.27, -0.02);

  for (const ex of [0.16, 0.2, 0.24]) {
    const rod = addMesh(
      pumpUnitGroup,
      'oil_pump_unit',
      trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 10)),
      unitGlowHeaterMat,
      false,
    );
    rod.position.set(ex, 0.27, 0);
  }

  // Compact 380V Coffret + Analog Oil Thermometer Gauge on top right
  const coffretBox = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.28, 0.26, 0.2)),
    hydDarkSteelMat,
  );
  coffretBox.position.set(0.2, 0.62, 0.02);

  const oilDialTex = createOilPumpDialTexture(maxAnisotropy);
  textures.add(oilDialTex);
  const oilDialMat = trackMat(new THREE.MeshBasicMaterial({ map: oilDialTex }));
  const dialBezel = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.036, 20)),
    pumpImpellerMat,
    false,
  );
  dialBezel.rotation.x = Math.PI / 2;
  dialBezel.position.set(0.2, 0.62, 0.125);

  const dialFace = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.CircleGeometry(0.072, 20)),
    oilDialMat,
    false,
  );
  dialFace.position.set(0.2, 0.62, 0.145);

  const oilDialNeedlePivot = new THREE.Group();
  oilDialNeedlePivot.position.set(0.2, 0.62, 0.149);
  pumpUnitGroup.add(oilDialNeedlePivot);
  const oilNeedle = addMesh(
    oilDialNeedlePivot,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.008, 0.054, 0.004)),
    leakGlowMat,
    false,
  );
  oilNeedle.position.set(0, 0.022, 0);

  // Gear Circulation Pump (`Pompe à engrenages`) & Motor (`y = 0.15`)
  const pumpMotorGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 18));
  pumpMotorGeo.rotateZ(Math.PI / 2);
  const pumpMotor = addMesh(pumpUnitGroup, 'oil_pump_unit', pumpMotorGeo, pumpSteelMat);
  pumpMotor.position.set(-0.02, 0.15, 0.14);

  const pumpVoluteGeo = trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 18));
  pumpVoluteGeo.rotateZ(Math.PI / 2);
  const pumpVolute = addMesh(pumpUnitGroup, 'oil_pump_unit', pumpVoluteGeo, pumpBodyOrangeMat);
  pumpVolute.position.set(-0.18, 0.15, 0.14);

  const oilPumpSpinGroup = new THREE.Group();
  oilPumpSpinGroup.position.set(-0.15, 0.15, 0.14);
  pumpUnitGroup.add(oilPumpSpinGroup);
  const impellerFinGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.14, 0.022));
  for (let b = 0; b < 3; b++) {
    const blade = addMesh(
      oilPumpSpinGroup,
      'oil_pump_unit',
      impellerFinGeo,
      pumpImpellerMat,
      false,
    );
    blade.rotation.x = (b * Math.PI) / 3;
    blade.position.x = 0.22;
  }

  const pumpValveBlock = addMesh(
    pumpUnitGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.22, 0.14, 0.1)),
    brassFittingMat,
  );
  pumpValveBlock.position.set(-0.2, 0.28, 0.14);

  const handwheelGeo = trackGeo(new THREE.TorusGeometry(0.032, 0.007, 8, 16));
  for (const vx of [-0.26, -0.14]) {
    const hw = addMesh(pumpUnitGroup, 'oil_pump_unit', handwheelGeo, pumpBodyOrangeMat, false);
    hw.rotation.x = Math.PI / 2;
    hw.position.set(vx, 0.37, 0.14);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2C. BENCH-MOUNTED 90° COLD-WATER COOLING MANIFOLD (`Nourrice Eau Froide`)
  // ═══════════════════════════════════════════════════════════════════════════
  const coldWaterUnitGroup = new THREE.Group();
  coldWaterUnitGroup.name = 'ColdWaterCoolingManifold';
  coldWaterUnitGroup.position.set(0.74, 0, -0.68);
  rootGroup.add(coldWaterUnitGroup);

  const cwBase = addMesh(
    coldWaterUnitGroup,
    'feed_hopper',
    trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.18)),
    hydDarkSteelMat,
  );
  cwBase.position.set(0, 0.07, 0);

  const cwBlock = addMesh(
    coldWaterUnitGroup,
    'feed_hopper',
    trackGeo(new THREE.BoxGeometry(0.4, 0.16, 0.12)),
    coldWaterJacketMat,
  );
  cwBlock.position.set(0, 0.22, 0);

  const cwFlowGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 12));
  const cwValveGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.016, 0.02));
  for (const [vx, mat] of [
    [-0.12, coldWaterJacketMat],
    [0.12, coldWaterReturnMat],
  ] as const) {
    const flow = addMesh(coldWaterUnitGroup, 'feed_hopper', cwFlowGeo, clearGlassMat, false);
    flow.position.set(vx, 0.37, 0);
    const cap = addMesh(coldWaterUnitGroup, 'feed_hopper', raccordHexGeo, brassFittingMat, false);
    cap.position.set(vx, 0.46, 0);
    const lev = addMesh(coldWaterUnitGroup, 'feed_hopper', cwValveGeo, mat, false);
    lev.position.set(vx + 0.025, 0.26, 0.07);
  }

  // Strict 90° Cold-Water Supply & Return Rigid Headers feeding Zone Froide AND Thermorégulateur Serpentin
  buildStrict90TubeFromPts(
    rootGroup,
    [
      { x: 0.62, y: 0.14, z: -0.74 },
      { x: 0.62, y: 0.14, z: -0.92 },
      { x: 1.9, y: 0.14, z: -0.92 },
      { x: 1.9, y: 0.14, z: -0.76 },
    ],
    0.017,
    coldWaterJacketMat,
    'feed_hopper',
  );
  buildStrict90TubeFromPts(
    rootGroup,
    [
      { x: 0.86, y: 0.14, z: -0.74 },
      { x: 0.86, y: 0.07, z: -0.74 },
      { x: 0.86, y: 0.07, z: -0.84 },
      { x: 2.02, y: 0.07, z: -0.84 },
      { x: 2.02, y: 0.12, z: -0.84 },
      { x: 2.02, y: 0.12, z: -0.76 },
    ],
    0.017,
    coldWaterReturnMat,
    'feed_hopper',
  );
  // Solenoid water cooling valve (`Électrovanne d'eau`) feeding the Thermorégulateur Serpentin
  const screwWaterSolenoid = addMesh(
    rootGroup,
    'oil_pump_unit',
    trackGeo(new THREE.BoxGeometry(0.08, 0.09, 0.08)),
    hydMotorBlueMat,
    false,
  );
  screwWaterSolenoid.position.set(1.9, 0.18, -0.86);

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. CONICAL BAKELITE FEED HOPPER (`Trémie`) WITH LIVE DEPLETING POWDER LEVEL
  // ═══════════════════════════════════════════════════════════════════════════
  const hopperGroup = new THREE.Group();
  hopperGroup.position.set(hopperCenterX, axisY + barrelOuterR, 0);
  carriageGroup.add(hopperGroup);

  const hopperRearGeo = trackGeo(
    new THREE.CylinderGeometry(0.38, 0.12, 0.56, 24, 1, true, Math.PI / 2, Math.PI),
  );
  const hopperRear = addMesh(hopperGroup, 'feed_hopper', hopperRearGeo, hopperSteelMat);
  hopperRear.position.set(0, 0.32, 0);

  const hopperFrontGeo = trackGeo(
    new THREE.CylinderGeometry(0.38, 0.12, 0.56, 24, 1, true, -Math.PI / 2, Math.PI),
  );
  const hopperFront = addMesh(
    carriageCutawayGroup,
    'feed_hopper',
    hopperFrontGeo,
    hopperSteelMat,
  );
  hopperFront.position.set(hopperCenterX, axisY + barrelOuterR + 0.32, 0);

  // Bottom-anchored Bakelite Powder Cone (`y = 0` at throat base) so scale.y depletes cleanly downward!
  const powderConeGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.115, 0.46, 20));
  powderConeGeo.translate(0, 0.23, 0);
  const powderCone = addMesh(
    hopperGroup,
    'feed_hopper',
    powderConeGeo,
    bakelitePowderMat,
    false,
  );
  powderCone.position.set(0, 0.03, 0);

  // Graduated Front Sight-Glass Gauge (`Fenêtre de niveau`) visible on Hopper Front & Cutaway Rim
  const hopperSightGroup = new THREE.Group();
  hopperSightGroup.position.set(0, 0.31, 0.265);
  hopperSightGroup.rotation.x = -0.43;
  hopperGroup.add(hopperSightGroup);

  const sightFrame = addMesh(
    hopperSightGroup,
    'feed_hopper',
    trackGeo(new THREE.BoxGeometry(0.11, 0.34, 0.022)),
    hydDarkSteelMat,
    false,
  );
  sightFrame.position.set(0, 0, 0);

  const sightFillGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.28, 0.02));
  sightFillGeo.translate(0, 0.14, 0);
  const hopperSightPowderFill = addMesh(
    hopperSightGroup,
    'feed_hopper',
    sightFillGeo,
    bakelitePowderMat,
    false,
  );
  hopperSightPowderFill.position.set(0, -0.14, 0.008);

  const sightGlassPane = addMesh(
    hopperSightGroup,
    'feed_hopper',
    trackGeo(new THREE.BoxGeometry(0.074, 0.29, 0.006)),
    clearGlassMat,
    false,
  );
  sightGlassPane.position.set(0, 0, 0.02);

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. LOW-COMPRESSION (~1.19:1) BAKELITE SCREW & SHORT CONICAL POINTE + CLAPET
  // ═══════════════════════════════════════════════════════════════════════════
  const screwTranslateGroup = new THREE.Group();
  screwTranslateGroup.name = 'BakeliteScrewTranslatingGroup';
  screwTranslateGroup.position.set(0, axisY, 0);
  carriageGroup.add(screwTranslateGroup);

  const screwSpinGroup = new THREE.Group();
  screwSpinGroup.name = 'BakeliteScrewSpinGroup';
  screwTranslateGroup.add(screwSpinGroup);

  // Authentic low-compression Bakelite root profile (ratio 1.19:1):
  //  - r = 0.092 in feed zone (`+0.18 .. +0.90`, channel depth 0.063)
  //  - r = 0.102 in front metering zone (`-0.62 .. -0.18`, channel depth 0.053)
  //  - Smooth polished drive shaft `r = 0.088` from `+0.92` to `+2.24` (passes cleanly through green Racleurs!)
  const rootProfile = [
    new THREE.Vector2(0.102, clapetBaseX),
    new THREE.Vector2(0.102, -0.18),
    new THREE.Vector2(0.092, 0.18),
    new THREE.Vector2(0.092, flightEndLocalX), // +0.90
    new THREE.Vector2(0.088, 0.93),
    new THREE.Vector2(0.088, 2.24),
  ];
  const screwCoreGeo = trackGeo(new THREE.LatheGeometry(rootProfile, 24));
  screwCoreGeo.rotateZ(-Math.PI / 2);
  addMesh(screwSpinGroup, 'helical_screw', screwCoreGeo, screwChromeMat);

  // Long 14-turn right-hand (`Pas à droite`) helical flights:
  //  - Covers Hopper (`0.60..0.84`) across full stroke (`0..1.06`) and stops before Racleurs (`1.96 < 1.98`)!
  const helixCurve = new ReverseAugerScrewHelix(
    flightStartLocalX,
    flightEndLocalX,
    0.138,
    14,
  );
  const helixGeo = trackGeo(new THREE.TubeGeometry(helixCurve, 260, 0.016, 8, false));
  addMesh(screwSpinGroup, 'helical_screw', helixGeo, screwFlightMat);

  // Gold drive spline collar BEHIND the Racleurs seals (`x = 2.08..2.22`) showing clear counter-clockwise spin
  const spinTabGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.21, 0.024));
  for (const tx of [clapetBaseX + 0.025, 2.12]) {
    const tab = addMesh(screwSpinGroup, 'helical_screw', spinTabGeo, screwSplineIndexMat, false);
    tab.position.set(tx, 0, 0);
  }

  // --- 4B. 3-PIECE SLIDING CHECK-RING VALVE (`Pointe courte · Bague · Siège`) ---
  const siegeLen = 0.056;
  const siegeGeo = trackGeo(new THREE.CylinderGeometry(0.132, 0.146, siegeLen, 24));
  siegeGeo.rotateZ(Math.PI / 2);
  const siegeMesh = addMesh(screwSpinGroup, 'check_ring_clapet', siegeGeo, clapetSiegeMat);
  const siegeCenterX = clapetBaseX - 0.028; // -0.648
  siegeMesh.position.set(siegeCenterX, 0, 0);

  const stemGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.22, 18));
  stemGeo.rotateZ(Math.PI / 2);
  const stemMesh = addMesh(screwSpinGroup, 'check_ring_clapet', stemGeo, clapetPointeMat);
  stemMesh.position.set(clapetBaseX - 0.145, 0, 0);

  // Short Conical Pointe (`Pointe courte`, height 0.18 from -0.86 to -1.04)
  const pointeHeight = 0.18;
  const pointeGeo = trackGeo(new THREE.ConeGeometry(0.138, pointeHeight, 24));
  pointeGeo.rotateZ(Math.PI / 2);
  const pointeMesh = addMesh(screwSpinGroup, 'check_ring_clapet', pointeGeo, clapetPointeMat);
  pointeMesh.position.set(pointeNoseLocalX + pointeHeight * 0.5, 0, 0);

  const wingGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.25, 0.028));
  for (let w = 0; w < 3; w++) {
    const wing = addMesh(screwSpinGroup, 'check_ring_clapet', wingGeo, clapetPointeMat, false);
    wing.position.set(clapetBaseX - 0.225, 0, 0);
    wing.rotation.x = (w * Math.PI) / 3;
  }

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

  const flowAnnulusGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.14, 20));
  flowAnnulusGeo.rotateZ(Math.PI / 2);
  const flowAnnulusMesh = addMesh(
    screwTranslateGroup,
    'melt_cushion_zone',
    flowAnnulusGeo,
    clapetFlowAnnulusMat,
    false,
  );
  flowAnnulusMesh.position.set(clapetBaseX - 0.125, 0, 0);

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
  // 5. HYDRAULIC SCREW DRIVE MOTOR & INJECTION THRUST CARRIAGE
  // ═══════════════════════════════════════════════════════════════════════════
  const driveSlideLen = 1.54;
  const driveRailGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, driveSlideLen, 14));
  driveRailGeo.rotateZ(Math.PI / 2);
  for (const rz of [-0.26, 0.26]) {
    const rail = addMesh(carriageGroup, 'hydraulic_screw_drive', driveRailGeo, screwChromeMat);
    rail.position.set(2.91, 0.26, rz);
  }

  const rearAnchor = addMesh(
    carriageGroup,
    'hydraulic_screw_drive',
    trackGeo(new THREE.BoxGeometry(0.18, axisY + 0.2, 0.72)),
    hydDarkSteelMat,
  );
  rearAnchor.position.set(3.68, (axisY + 0.2) * 0.5, 0);

  const driveYokeGroup = new THREE.Group();
  driveYokeGroup.name = 'HydraulicScrewDriveYoke';
  driveYokeGroup.position.set(0, axisY, 0);
  carriageGroup.add(driveYokeGroup);

  const yokeBody = addMesh(
    driveYokeGroup,
    'hydraulic_screw_drive',
    trackGeo(new THREE.BoxGeometry(0.2, 0.68, 0.68)),
    hydDarkSteelMat,
  );
  yokeBody.position.set(2.14, -0.14, 0);

  const hydMotorDrumGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 22));
  hydMotorDrumGeo.rotateZ(Math.PI / 2);
  const hydMotorDrum = addMesh(
    driveYokeGroup,
    'hydraulic_screw_drive',
    hydMotorDrumGeo,
    hydMotorBlueMat,
  );
  hydMotorDrum.position.set(2.36, 0, 0);

  const radBossGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.14, 14));
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const boss = addMesh(
      driveYokeGroup,
      'hydraulic_screw_drive',
      radBossGeo,
      hydDarkSteelMat,
      false,
    );
    boss.position.set(2.36, Math.cos(a) * 0.23, Math.sin(a) * 0.23);
    boss.rotation.x = a;
  }

  const thrustRodGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 1.54, 14));
  thrustRodGeo.rotateZ(Math.PI / 2);
  for (const rz of [-0.24, 0.24]) {
    const rod = addMesh(
      carriageGroup,
      'hydraulic_screw_drive',
      thrustRodGeo,
      screwChromeMat,
      false,
    );
    rod.position.set(2.91, axisY, rz);
  }

  // Stationary Hydraulic Manifold on bench
  const hydManifold = addMesh(
    rootGroup,
    'hydraulic_screw_drive',
    trackGeo(new THREE.BoxGeometry(0.46, 0.26, 0.2)),
    hydDarkSteelMat,
  );
  hydManifold.position.set(2.54, 0.13, 0.46);

  // Dynamic live-flexing hoses (used for BOTH Hydraulic Motor hoses AND Thermal-Oil hoses during Recul Buse!)
  const dynSamples = 18;
  const createDynHose = (partId: BakeliteScrewPartId, mat: THREE.Material, rad = 0.02) => {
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
    const mesh = addMesh(rootGroup, partId, geo, mat, false);
    mesh.frustumCulled = false;

    const fStart = addMesh(rootGroup, partId, raccordHexGeo, brassFittingMat, false);
    const fEnd = addMesh(rootGroup, partId, raccordHexGeo, brassFittingMat, false);

    const tVec = new THREE.Vector3();
    const prevT = new THREE.Vector3();
    const nVec = new THREE.Vector3();
    const bVec = new THREE.Vector3();
    const axis = new THREE.Vector3();
    let lastSig = '';

    const updateEnd = (
      start: { x: number; y: number; z: number },
      end: { x: number; y: number; z: number },
      sDir: { x: number; y: number; z: number },
      eDir: { x: number; y: number; z: number },
      sagY: number,
      bulgeZ: number,
    ) => {
      const sig = `${start.x.toFixed(3)}:${end.x.toFixed(3)}`;
      if (sig === lastSig) return;
      lastSig = sig;
      const pts = buildFlexibleHosePoints(start, end, sDir, eDir, sagY, bulgeZ, dynSamples);
      tVec.set(pts[1].x - pts[0].x, pts[1].y - pts[0].y, pts[1].z - pts[0].z).normalize();
      const up = Math.abs(tVec.y) > 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
      nVec.crossVectors(up, tVec).normalize();
      bVec.crossVectors(tVec, nVec).normalize();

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

  const motorDynHoseA = createDynHose('hydraulic_screw_drive', braidedHoseMat, 0.02);
  const motorDynHoseB = createDynHose('hydraulic_screw_drive', braidedHoseMat, 0.02);
  const oilDynHoseAller = createDynHose('thermoregulator_headers', braidedHoseMat, 0.024);
  const oilDynHoseRetour = createDynHose('thermoregulator_headers', braidedHoseMat, 0.024);
  const waterDynHoseIn = createDynHose('feed_hopper', coldWaterHoseMat, 0.019);
  const waterDynHoseOut = createDynHose('feed_hopper', coldWaterReturnMat, 0.019);

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. MELT CUSHION, BARE NOZZLE, PURGE STREAM & SPLIT 175°C MOLD W/ EJECTOR
  // ═══════════════════════════════════════════════════════════════════════════
  const meltCushionGeo = trackGeo(new THREE.CylinderGeometry(0.146, 0.146, 1.0, 22));
  meltCushionGeo.rotateZ(Math.PI / 2);
  const meltCushionMesh = addMesh(
    carriageGroup,
    'melt_cushion_zone',
    meltCushionGeo,
    meltCushionMat,
    false,
  );
  meltCushionMesh.position.set(-0.95, axisY, 0);

  // Bare Steel Nozzle (`Buse`, local x = -1.54 .. -1.10)
  const nozzleProfile = [
    new THREE.Vector2(0.036, 0),
    new THREE.Vector2(0.068, 0.09),
    new THREE.Vector2(0.13, 0.26),
    new THREE.Vector2(0.21, 0.44),
  ];
  const nozzleGeo = trackGeo(new THREE.LatheGeometry(nozzleProfile, 24));
  nozzleGeo.rotateZ(-Math.PI / 2);
  const nozzleMesh = addMesh(carriageGroup, 'nozzle_mold_gate', nozzleGeo, nozzleMat);
  nozzleMesh.position.set(-1.54, axisY, 0);

  // Live Purge Stream pouring out into open air gap when `purgeStreamActive === true`
  const purgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.54, axisY, 0),
    new THREE.Vector3(-1.62, axisY - 0.06, 0.02),
    new THREE.Vector3(-1.68, axisY - 0.24, 0.04),
    new THREE.Vector3(-1.70, axisY - 0.56, 0.05),
  ]);
  const purgeStreamMesh = addMesh(
    carriageGroup,
    'melt_cushion_zone',
    trackGeo(new THREE.TubeGeometry(purgeCurve, 18, 0.028, 10, false)),
    meltCushionMat,
    false,
  );
  purgeStreamMesh.visible = false;

  // Stainless Purge Catch Pan with raised tray lip sitting under nozzle air-gap on the bench
  const purgePan = addMesh(
    rootGroup,
    'melt_cushion_zone',
    trackGeo(new THREE.BoxGeometry(0.34, 0.025, 0.36)),
    hydDarkSteelMat,
    false,
  );
  purgePan.position.set(-1.32, 0.0125, 0.04);
  const purgePanWallFBGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.04, 0.016));
  for (const wz of [-0.14, 0.22]) {
    const w = addMesh(rootGroup, 'melt_cushion_zone', purgePanWallFBGeo, nozzleMat, false);
    w.position.set(-1.32, 0.03, wz);
  }
  const purgePanWallLRGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.04, 0.36));
  for (const wx of [-1.49, -1.15]) {
    const w = addMesh(rootGroup, 'melt_cushion_zone', purgePanWallLRGeo, nozzleMat, false);
    w.position.set(wx, 0.03, 0.04);
  }

  // --- 6B. Stationary Fixed Mold Half (`x = -1.50 .. -1.78`) w/ Plaque Isolante & Cartouches ---
  const fixedMoldGroup = new THREE.Group();
  fixedMoldGroup.name = 'BakeliteFixedMoldGroup';
  fixedMoldGroup.position.set(0, axisY, 0);
  rootGroup.add(fixedMoldGroup);

  // Fixed Steel Platen Collar (`x = -1.50`, open center sprue bore for nozzle entry)
  for (const sy of [-1, 1]) {
    const platenWing = addMesh(
      fixedMoldGroup,
      'nozzle_mold_gate',
      trackGeo(new THREE.BoxGeometry(0.06, 0.34, 0.34)),
      hydDarkSteelMat,
    );
    platenWing.position.set(-1.5, sy * 0.26, -0.18);
  }

  // Amber Phenolic `Plaque isolante` on Fixed Platen (`x = -1.55`)
  const fixedInsul = addMesh(
    fixedMoldGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.036, 0.84, 0.34)),
    insulationPlateMat,
  );
  fixedInsul.position.set(-1.55, 0, -0.18);

  // Cutaway Fixed Mold Steel Block with REAL Machined Recessed 3D Cavity (`Empreinte usinée` x = -1.78 .. -1.66)
  const fixedMoldRearWall = addMesh(
    fixedMoldGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.11, 0.84, 0.34)),
    moldBlockMat,
  );
  fixedMoldRearWall.position.set(-1.625, 0, -0.18);

  const fixedWallTBGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.22, 0.34));
  for (const wy of [-0.31, 0.31]) {
    const w = addMesh(fixedMoldGroup, 'nozzle_mold_gate', fixedWallTBGeo, moldBlockMat);
    w.position.set(-1.73, wy, -0.18);
  }
  const fixedCavityBackWall = addMesh(
    fixedMoldGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.1, 0.42, 0.14)),
    moldBlockMat,
  );
  fixedCavityBackWall.position.set(-1.73, 0, -0.28);

  // Dark Mirror-Polished Cavity Insert Floor (`Fond d'empreinte`)
  const fixedCavityInsert = addMesh(
    fixedMoldGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.02, 0.42, 0.22)),
    hydDarkSteelMat,
    false,
  );
  fixedCavityInsert.position.set(-1.682, 0, -0.1);

  // Glowing 175°C Cartridge Heaters (`Cartouches chauffantes`) inside Fixed Mold
  const heaterGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 14));
  heaterGeo.rotateX(Math.PI / 2);
  for (const hy of [-0.31, 0.31]) {
    const ch = addMesh(fixedMoldGroup, 'nozzle_mold_gate', heaterGeo, cartridgeHeaterMat, false);
    ch.position.set(-1.67, hy, -0.16);
  }

  // Conical Sprue (`Carotte`) + Radial Gate (`Canaux / Seuil`) + Parting-line `Évents`
  const sprueGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.042, 0.22, 14));
  sprueGeo.rotateZ(Math.PI / 2);
  const sprueMesh = addMesh(fixedMoldGroup, 'nozzle_mold_gate', sprueGeo, moldPartMat, false);
  sprueMesh.position.set(-1.65, 0, -0.02);

  const ventGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.14, 0.03));
  for (const vy of [-0.34, 0.34]) {
    const vent = addMesh(fixedMoldGroup, 'nozzle_mold_gate', ventGeo, screwSplineIndexMat, false);
    vent.position.set(-1.775, vy, -0.01);
  }

  // --- 6C. Translating Moving Mold Half (`x = -1.78 .. -2.56`) w/ Stepped Core, Tasseaux, Batterie, Éjecteurs & Ressorts ---
  const movingMoldGroup = new THREE.Group();
  movingMoldGroup.name = 'BakeliteMovingMoldGroup';
  movingMoldGroup.position.set(0, axisY, 0);
  rootGroup.add(movingMoldGroup);

  // Moving Cavity Plate (`x = -1.78 .. -1.96`) + Protruding 3D Machined Core (`Noyau`) + 4 Bronze Pin Bushings
  const movingCavityBlock = addMesh(
    movingMoldGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.18, 0.84, 0.34)),
    moldBlockMat,
  );
  movingCavityBlock.position.set(-1.87, 0, -0.18);

  const movingCoreBoss = addMesh(
    movingMoldGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.055, 0.34, 0.2)),
    hydDarkSteelMat,
    false,
  );
  movingCoreBoss.position.set(-1.755, 0, -0.09);

  const pinBushGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 10));
  pinBushGeo.rotateZ(Math.PI / 2);
  for (const py of [-0.14, 0.14]) {
    for (const pz of [-0.07, 0.01]) {
      const b = addMesh(movingMoldGroup, 'nozzle_mold_gate', pinBushGeo, brassFittingMat, false);
      b.position.set(-1.772, py, pz);
    }
  }

  for (const hy of [-0.31, 0.31]) {
    const ch = addMesh(movingMoldGroup, 'nozzle_mold_gate', heaterGeo, cartridgeHeaterMat, false);
    ch.position.set(-1.87, hy, -0.16);
  }

  // Open Cutaway `Tasseaux` Spacer Rails (`x = -1.96 .. -2.18`, top & bottom leaving center ejector pocket open!)
  const tasseauGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.13, 0.34));
  for (const ty of [-0.355, 0.355]) {
    const tas = addMesh(movingMoldGroup, 'nozzle_mold_gate', tasseauGeo, moldBlockMat);
    tas.position.set(-2.07, ty, -0.18);
  }

  // Amber Phenolic `Plaque isolante` (`x = -2.20`) + Moving Steel Platen (`x = -2.26`) + Stationary Hydraulic `Vérin d'éjection`
  const movingInsul = addMesh(
    movingMoldGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.036, 0.84, 0.34)),
    insulationPlateMat,
  );
  movingInsul.position.set(-2.2, 0, -0.18);

  const movingPlaten = addMesh(
    movingMoldGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.08, 0.88, 0.4)),
    hydDarkSteelMat,
  );
  movingPlaten.position.set(-2.26, 0, -0.18);

  // Precision Stationary Bronze Center Bushing Sleeve (`Bague de passage tige`) inside Moving Platen — ONLY Chrome Rod passes!
  const platenRodBushingGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.14, 14));
  platenRodBushingGeo.rotateZ(Math.PI / 2);
  const platenRodBushing = addMesh(
    movingMoldGroup,
    'nozzle_mold_gate',
    platenRodBushingGeo,
    brassFittingMat,
    false,
  );
  platenRodBushing.position.set(-2.23, 0, -0.16);

  // Stationary Hydraulic Ejector Cylinder Barrel FIXED behind Moving Platen (`x = -2.46`, never enters platen or mold!)
  const ejectCylGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.32, 18));
  ejectCylGeo.rotateZ(Math.PI / 2);
  const ejectCyl = addMesh(movingMoldGroup, 'nozzle_mold_gate', ejectCylGeo, hydMotorBlueMat);
  ejectCyl.position.set(-2.46, 0, -0.16);

  const ejectCylFlange = addMesh(
    movingMoldGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.03, 0.22, 0.22)),
    hydDarkSteelMat,
    false,
  );
  ejectCylFlange.position.set(-2.31, 0, -0.16);

  // `Batterie d'éjection` + 4 Chrome `Éjecteurs` pins + coupling rod (translates `+X` during Ejection!)
  const moldEjectorBatteryGroup = new THREE.Group();
  moldEjectorBatteryGroup.name = 'BakeliteEjectorBattery';
  movingMoldGroup.add(moldEjectorBatteryGroup);

  const ejectorPlate = addMesh(
    moldEjectorBatteryGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.045, 0.54, 0.32)),
    ejectorBatteryMat,
  );
  ejectorPlate.position.set(-2.13, 0, -0.16);

  const ejectCouplerRodGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.28, 12));
  ejectCouplerRodGeo.rotateZ(Math.PI / 2);
  const ejectCouplerRod = addMesh(
    moldEjectorBatteryGroup,
    'nozzle_mold_gate',
    ejectCouplerRodGeo,
    screwChromeMat,
    false,
  );
  ejectCouplerRod.position.set(-2.27, 0, -0.16);

  const ejectorPinGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 10));
  ejectorPinGeo.rotateZ(Math.PI / 2);
  for (const py of [-0.14, 0.14]) {
    for (const pz of [-0.07, 0.01]) {
      const pin = addMesh(
        moldEjectorBatteryGroup,
        'nozzle_mold_gate',
        ejectorPinGeo,
        screwChromeMat,
        false,
      );
      pin.position.set(-1.95, py, pz);
    }
  }

  // 4 Helical `Ressorts de rappel` anchored at cavity rear wall (`x = -1.96`), scaling strictly `-X`
  const springGeo = trackGeo(
    new THREE.TubeGeometry(new ReturnSpringHelix(0.145, 0.025, 6.5), 48, 0.006, 6, false),
  );
  const returnSpringMeshes: THREE.Mesh[] = [];
  for (const sy of [-0.21, 0.21]) {
    for (const sz of [-0.1, 0.02]) {
      const spr = addMesh(
        movingMoldGroup,
        'nozzle_mold_gate',
        springGeo,
        returnSpringMat,
        false,
      );
      spr.position.set(-1.96, sy, sz);
      returnSpringMeshes.push(spr);
    }
  }

  // Realistic Composite 3D Molded Bakelite Electrical Switch Housing inside cavity (pushed off core & drops under gravity!)
  const moldPartGroup = new THREE.Group();
  moldPartGroup.position.set(-1.735, 0, -0.05);
  movingMoldGroup.add(moldPartGroup);

  const partBase = addMesh(
    moldPartGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.038, 0.36, 0.2)),
    moldPartMat,
    false,
  );
  partBase.position.set(-0.02, 0, 0);

  const partRimHGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.04, 0.2));
  for (const sy of [-0.16, 0.16]) {
    const r = addMesh(moldPartGroup, 'nozzle_mold_gate', partRimHGeo, moldPartMat, false);
    r.position.set(0.02, sy, 0);
  }
  const partCenterRib = addMesh(
    moldPartGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.048, 0.32, 0.035)),
    moldPartMat,
    false,
  );
  partCenterRib.position.set(0.015, 0, -0.05);

  const partBossGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.055, 12));
  partBossGeo.rotateZ(Math.PI / 2);
  const partPinInsertGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.062, 8));
  partPinInsertGeo.rotateZ(Math.PI / 2);
  for (const by of [-0.095, 0.095]) {
    const b = addMesh(moldPartGroup, 'nozzle_mold_gate', partBossGeo, moldPartMat, false);
    b.position.set(0.022, by, 0.02);
    const ins = addMesh(moldPartGroup, 'nozzle_mold_gate', partPinInsertGeo, brassFittingMat, false);
    ins.position.set(0.025, by, 0.02);
  }

  // Stationary Stainless Parts Catch Bin (`Bac à pièces`) sitting on bench below mold daylight!
  const catchBin = addMesh(
    rootGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.56, 0.025, 0.42)),
    hydDarkSteelMat,
    false,
  );
  catchBin.position.set(-1.98, 0.0125, -0.02);
  const binWallFB = trackGeo(new THREE.BoxGeometry(0.56, 0.08, 0.016));
  for (const bz of [-0.22, 0.18]) {
    const w = addMesh(rootGroup, 'nozzle_mold_gate', binWallFB, nozzleMat, false);
    w.position.set(-1.98, 0.05, bz);
  }
  const binWallLR = trackGeo(new THREE.BoxGeometry(0.016, 0.08, 0.42));
  for (const bx of [-2.26, -1.7]) {
    const w = addMesh(rootGroup, 'nozzle_mold_gate', binWallLR, nozzleMat, false);
    w.position.set(bx, 0.05, -0.02);
  }

  // Toggleable Front Mold Guard Plate (closes front cutaway view when `cutawayOpen === false`)
  const moldFrontCover = addMesh(
    fixedMoldGroup,
    'nozzle_mold_gate',
    trackGeo(new THREE.BoxGeometry(0.42, 0.84, 0.18)),
    moldBlockMat,
  );
  moldFrontCover.position.set(-1.76, 0, 0.08);
  moldFrontCover.visible = false;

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
          mat.emissiveIntensity = 0.24;
        } else if (isHov) {
          mat.emissive.setHex(0xf59e0b);
          mat.emissiveIntensity = 0.16;
        } else if (base) {
          mat.emissive.setHex(base.hex);
          mat.emissiveIntensity = base.intensity;
        }
      }
    }
  };

  const update = (state: BakeliteScrewState) => {
    carriageCutawayGroup.visible = !state.cutawayOpen;
    bagueFrontArc.visible = !state.cutawayOpen;
    moldFrontCover.visible = !state.cutawayOpen && state.moldOpenNorm < 0.05;

    // 1. Axial Carriage Isolation (`Recul buse`) + Screw Stroke + Counter-Clockwise Spin
    const reculX = state.nozzleRetracted ? nozzleReculTravelX : 0;
    carriageGroup.position.set(reculX, 0, 0);

    const retractOffsetX = state.screwRetractNorm * maxScrewStroke;
    screwTranslateGroup.position.set(retractOffsetX, axisY, 0);
    screwSpinGroup.rotation.x = state.screwAngleRad;
    driveYokeGroup.position.set(retractOffsetX, axisY, 0);

    // Live-flexing hoses tracking BOTH carriage Recul Buse AND screw stroke
    motorDynHoseA.updateEnd(
      { x: 2.4, y: 0.26, z: 0.46 },
      { x: reculX + retractOffsetX + 2.36, y: axisY - 0.16, z: 0.24 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: -0.5, z: 0.86 },
      0.08,
      0.1,
    );
    motorDynHoseB.updateEnd(
      { x: 2.58, y: 0.26, z: 0.46 },
      { x: reculX + retractOffsetX + 2.44, y: axisY - 0.22, z: 0.22 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: -0.5, z: 0.86 },
      0.1,
      0.14,
    );
    // Live-flexing Hot-Oil Hoses terminating cleanly at x=0.44/0.36 (100% clear of Zone Froide water hoses!)
    oilDynHoseAller.updateEnd(
      { x: reculX + 0.44, y: 0.34, z: -0.44 },
      { x: 1.92, y: 0.32, z: -0.5 },
      { x: 0.9, y: 0, z: -0.35 },
      { x: -1, y: 0, z: 0.2 },
      0.04,
      -0.06,
    );
    oilDynHoseRetour.updateEnd(
      { x: reculX + 0.36, y: 0.22, z: -0.44 },
      { x: 2.04, y: 0.22, z: -0.5 },
      { x: 0.9, y: 0, z: -0.35 },
      { x: -1, y: 0, z: 0.2 },
      0.03,
      -0.08,
    );

    // Live-flexing Blue Cold-Water Cooling Hoses tracking Carriage `Recul buse` into rear Zone Froide brass ports (100% clear of copper oil!)
    waterDynHoseIn.updateEnd(
      { x: 0.62, y: 0.48, z: -0.68 },
      { x: reculX + hopperCenterX - 0.09, y: axisY - 0.03, z: -(barrelOuterR + 0.06) },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: -1 },
      0.04,
      -0.08,
    );
    waterDynHoseOut.updateEnd(
      { x: 0.86, y: 0.48, z: -0.68 },
      { x: reculX + hopperCenterX + 0.09, y: axisY - 0.03, z: -(barrelOuterR + 0.06) },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: -1 },
      0.05,
      -0.1,
    );

    // Live Depleting Bakelite Powder Level inside Hopper Cone & Front Sight-Glass Window
    const powderLvl = Math.max(0.12, Math.min(1, state.hopperPowderNorm));
    powderCone.scale.set(0.68 + 0.32 * powderLvl, powderLvl, 0.68 + 0.32 * powderLvl);
    hopperSightPowderFill.scale.y = powderLvl;

    // 2. Oil Thermoregulator Pump live impeller spin & analog gauge needle
    oilPumpSpinGroup.rotation.x = state.oilPumpAngleRad;
    const clampedTemp = Math.max(0, Math.min(150, state.meltTempC));
    oilDialNeedlePivot.rotation.z = Math.PI * 0.75 - (clampedTemp / 150) * Math.PI * 1.5;

    // 3. Sliding Check-Ring (`Bague de retenue`)
    const bagueLocalX = bagueSealedCenterX - state.clapetRingOpenNorm * bagueOpenTravelX;
    bagueGroup.position.set(bagueLocalX, 0, 0);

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

    // 4. Expanding / Contracting Melt Cushion + Live Air Purge Stream
    const cushionEndX = retractOffsetX + pointeNoseLocalX;
    const cushionLen = Math.max(0.05, cushionEndX - barrelStartX);
    meltCushionMesh.scale.set(cushionLen, 1, 1);
    meltCushionMesh.position.set(barrelStartX + cushionLen * 0.5, axisY, 0);
    meltCushionMesh.visible = !(state.phase === 'PURGE_AIR' && state.screwRetractNorm <= 0.03);
    purgeStreamMesh.visible = state.purgeStreamActive;

    // 5. Thermal color feedback (including 50°C Cooldown & >116°C Cure Seizure)
    if (state.thermalCureSeizure) {
      meltCushionMat.color.setHex(0x7f1d1d);
      meltCushionMat.emissive.setHex(0x991b1b);
      meltCushionMat.emissiveIntensity = 0.72;
      compressionMeltMat.color.setHex(0x450a0a);
      compressionMeltMat.emissive.setHex(0x7f1d1d);
      compressionMeltMat.emissiveIntensity = 0.5;
    } else if (state.meltTempC < 72) {
      meltCushionMat.color.setHex(0x78350f);
      meltCushionMat.emissive.setHex(0x3b1704);
      meltCushionMat.emissiveIntensity = 0.14;
      compressionMeltMat.color.setHex(0x57260b);
      compressionMeltMat.emissive.setHex(0x3b1704);
      compressionMeltMat.emissiveIntensity = 0.1;
    } else {
      meltCushionMat.color.setHex(0xf97316);
      meltCushionMat.emissive.setHex(0xc2410c);
      meltCushionMat.emissiveIntensity = state.phase === 'INJECTION' ? 0.62 : 0.42;
      compressionMeltMat.color.setHex(0xc2410c);
      compressionMeltMat.emissive.setHex(0x7c2d12);
      compressionMeltMat.emissiveIntensity = 0.3;
    }

    // 6. Split Hot Mold Fill, Opening, Ejection Battery & Compressing Helical `Ressorts de rappel`
    movingMoldGroup.position.set(-0.46 * state.moldOpenNorm, axisY, 0);

    const ejectorTravel = state.ejectorNorm * 0.145;
    moldEjectorBatteryGroup.position.set(ejectorTravel, 0, 0);
    const springScaleX = Math.max(0.22, 1 - state.ejectorNorm * 0.74);
    for (const spr of returnSpringMeshes) {
      spr.scale.x = springScaleX;
    }

    const fill = Math.max(0.001, state.moldFillNorm);
    const showPart = state.moldFillNorm > 0.02 || state.partDropNorm > 0.01;
    moldPartGroup.visible = showPart;
    sprueMesh.visible = state.moldFillNorm > 0.02 && state.moldOpenNorm < 0.35;
    moldPartGroup.scale.set(1, fill, 1);

    // Physically push Bakelite part off stepped core on 4 chrome pins, then drop & tumble under gravity into Catch Bin!
    const drop = state.partDropNorm;
    const pushX = drop > 0 ? Math.max(ejectorTravel, 0.12) + drop * 0.12 : ejectorTravel;
    const fallY = -drop * drop * 0.62;
    moldPartGroup.position.set(-1.735 + pushX, fallY, -0.05 + drop * 0.04);
    moldPartGroup.rotation.set(drop * 0.45, 0, -drop * 1.05);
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
