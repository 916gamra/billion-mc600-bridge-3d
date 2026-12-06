import * as THREE from 'three';
import {
  HYDRAULIC_CENTRAL_PARTS,
  HydraulicCentralPartId,
  HydraulicCentralState,
  findHydraulicCentralPartById,
} from './hydraulicCentralState';
import { buildFilleted90PipePolyline } from './pipeRoutingMath';

export interface HydraulicCentralAssemblyHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  update: (state: HydraulicCentralState) => void;
  setHighlight: (
    selectedId: HydraulicCentralPartId | null,
    hoveredId: HydraulicCentralPartId | null,
  ) => void;
  dispose: () => void;
}

interface Bag {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
}

function createGaugeTexture(
  bag: Bag,
  maxAniso: number,
  title: string,
  maxLabel: string,
  unit: string,
  warnFromRatio = 0.75,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.stroke();

  const startA = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  for (let i = 0; i <= 10; i++) {
    const r = i / 10;
    const a = startA + r * sweep;
    const rOut = 102;
    const rIn = i % 2 === 0 ? 78 : 88;
    ctx.strokeStyle = r >= warnFromRatio ? '#dc2626' : '#0f172a';
    ctx.lineWidth = i % 2 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(title, cx, 92);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(maxLabel, cx, 182);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(unit, cx, 208);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  bag.textures.add(tex);
  return tex;
}

function createPlaqueTexture(
  bag: Bag,
  maxAniso: number,
  line1: string,
  line2: string,
  bg: string,
  border: string,
  textCol = '#f8fafc',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 320, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 312, 120);

  ctx.fillStyle = textCol;
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(line1, 160, 54);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(line2, 160, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  bag.textures.add(tex);
  return tex;
}

/**
 * Generates the authentic SG-127 white dual-scale backplate texture (°C on left, °F on right,
 * central thermometer tick marks, and red bottom band with SG-127) matching 20261206_015940_286fe677.jpg.
 */
function createSg127ScaleTexture(
  bag: Bag,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 160, 512);

  // Red bottom stripe + SG-127 label
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(8, 434, 144, 18);
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('SG - 127', 80, 484);

  // Headers °C and °F
  ctx.font = 'bold 22px monospace';
  ctx.fillText('°C', 36, 44);
  ctx.fillText('°F', 124, 44);

  // Central capillary groove
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(74, 54, 12, 370);

  // Scale ticks (-10..100 °C and 20..220 °F)
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.font = 'bold 17px monospace';
  const cTicks = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 0, -10];
  const fTicks = [220, 200, 180, 160, 140, 120, 100, 80, 60, 40, 20];

  cTicks.forEach((cVal, i) => {
    const y = 72 + i * 31;
    ctx.textAlign = 'right';
    ctx.fillText(String(cVal), 54, y + 6);
    ctx.beginPath();
    ctx.moveTo(58, y);
    ctx.lineTo(74, y);
    ctx.stroke();
  });

  fTicks.forEach((fVal, i) => {
    const y = 66 + i * 33;
    ctx.textAlign = 'left';
    ctx.fillText(String(fVal), 104, y + 6);
    ctx.beginPath();
    ctx.moveTo(86, y);
    ctx.lineTo(100, y);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  bag.textures.add(tex);
  return tex;
}

/**
 * Generates the 2-color rotary drum texture inside the clear SOLDO dome:
 * Half bright GREEN with red "OPEN", half bright RED with white "CLOSED",
 * matching 20261206_020014_ad9c6b86.jpg.
 */
function createSoldoDrumTexture(
  bag: Bag,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Left half: GREEN with red "OPEN"
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#dc2626';
  ctx.textAlign = 'center';
  ctx.font = 'bold 48px monospace';
  ctx.fillText('OPEN', 128, 82);

  // Right half: RED with white "CLOSED"
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(256, 0, 256, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('CLOSED', 384, 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  bag.textures.add(tex);
  return tex;
}

/**
 * Generates the white technical nameplate sticker on the front of the black SOLDO SB01200-2 box.
 */
function createSoldoBoxStickerTexture(
  bag: Bag,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 320, 128);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 316, 124);

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('SOLDO SB01200-2  IP67', 14, 30);
  ctx.font = '15px monospace';
  ctx.fillText('2x SPDT 5A/250VAC · 24VDC', 14, 56);
  ctx.fillText('FIN DE COURSE ASPIRATION', 14, 80);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('1-2-3 (NO/NC)  4-5-6 (INTLK)', 14, 106);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  bag.textures.add(tex);
  return tex;
}

/**
 * Detailed standalone 3D Hydraulic Central Workbench rebuilt 1:1 from the workshop & CAD references:
 *  1. Coaxial 18.5 kW Finned Electric Motor (B35 Flange) + Jaw Coupling (Red Elastomer Star)
 *     + Conical Lanterne + Stepped Cast-Iron Vane Pump (4-bolt SAE side suction flange, top
 *     discharge port, 4 corner bolts, internal elliptical cam & 8 sliding radial vanes) + Exploded view!
 *  2. SFERALOCK Suction Ball Valve inline between Tank and Pump side flange: hex nickel-brass body,
 *     blue SFERALOCK handle, red C-shaped steel bracket, black SOLDO SB01200-2 switch box with cable glands,
 *     and rotating green/red OPEN/CLOSED cylinder under clear dome.
 *  3. Long Horizontal Blue N2 Bladder Accumulator with true inward-folding/concave-indenting Vessie
 *     (deforming dynamically under P0/V0 -> P1/V1 -> P2/V2 oil pressure) + Anti-extrusion poppet + Bloc de sécurité.
 *  4. HM 46 Oil Tank with authentic black rectangular SG-127 Sight & Thermometer Gauge (top/bottom chrome hex bolts,
 *     °C/°F scale, central thermometer capillary), integrated rear PT100 temperature Sonde, and NO->NC level float contact.
 *  5. Multi-Tube Water/Oil Radiator (Échangeur) with 4 explicit 90° pipes (HUILE IN, HUILE OUT, EAU IN, EAU OUT)
 *     and Mechanical Return Filter with cutaway showing the internal expanding Rubber Bladder/Tube pressing the
 *     internal Fin de course switch when choked!
 */
export function buildHydraulicCentralAssembly(
  maxAnisotropy: number,
  enableShadows: boolean,
): HydraulicCentralAssemblyHandle {
  const bag: Bag = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    bag.geometries.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    bag.materials.add(m);
    return m;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'HydraulicCentralStudioAssembly';

  const interactables: THREE.Object3D[] = [];
  const partMaterials = new Map<
    HydraulicCentralPartId,
    { mat: THREE.MeshStandardMaterial; baseEmissive: number }[]
  >();

  const registerMat = (
    partId: HydraulicCentralPartId,
    params: THREE.MeshStandardMaterialParameters,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(new THREE.MeshStandardMaterial(params));
    const list = partMaterials.get(partId) ?? [];
    list.push({ mat, baseEmissive: mat.emissive.getHex() });
    partMaterials.set(partId, list);
    return mat;
  };

  const makeMesh = (
    partId: HydraulicCentralPartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = enableShadows,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = enableShadows;
    m.userData.hydraulicPartId = partId;
    interactables.push(m);
    return m;
  };

  const make90PipeToGroup = (
    targetGroup: THREE.Group,
    partId: HydraulicCentralPartId,
    pts: { x: number; y: number; z: number }[],
    radius: number,
    mat: THREE.Material,
    bendR = 0.055,
  ): THREE.Mesh => {
    const poly = buildFilleted90PipePolyline(pts, bendR, 5);
    const curvePath = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < poly.length - 1; i++) {
      const a = new THREE.Vector3(poly[i].x, poly[i].y, poly[i].z);
      const b = new THREE.Vector3(poly[i + 1].x, poly[i + 1].y, poly[i + 1].z);
      if (a.distanceTo(b) > 1e-4) {
        curvePath.add(new THREE.LineCurve3(a, b));
      }
    }
    const geo = trackGeo(
      new THREE.TubeGeometry(
        curvePath,
        Math.max(20, poly.length * 4),
        radius,
        10,
        false,
      ),
    );
    const mesh = makeMesh(partId, geo, mat);
    targetGroup.add(mesh);
    return mesh;
  };

  // ─── Shared Materials ───
  const accumBlueMat = registerMat('n2_accumulator', {
    color: 0x1d4ed8,
    roughness: 0.26,
    metalness: 0.44,
    side: THREE.DoubleSide,
  });
  const accumSteelMat = registerMat('n2_accumulator', {
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.8,
  });
  const vessieRubberMat = registerMat('accum_bladder', {
    color: 0x18181b,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const antiExtrusionSteelMat = registerMat('accum_bladder', {
    color: 0xd1d5db,
    roughness: 0.22,
    metalness: 0.9,
  });
  const brassMat = registerMat('accum_safety_block', {
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.88,
  });
  const blockSteelMat = registerMat('accum_safety_block', {
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.78,
  });
  const safetyRedMat = registerMat('accum_safety_block', {
    color: 0xdc2626,
    roughness: 0.34,
    metalness: 0.25,
  });

  // CAD aluminum-silver & dark cast-iron matching 20261206_020146_cb2ed071.jpg & 20261206_020105_cb105b81.jpg
  const motorAlumMat = registerMat('electric_motor_coupling', {
    color: 0x94a3b8,
    roughness: 0.32,
    metalness: 0.76,
  });
  const motorFlangeMat = registerMat('electric_motor_coupling', {
    color: 0xcbd5e1,
    roughness: 0.24,
    metalness: 0.86,
  });
  const lanterneSilverMat = registerMat('electric_motor_coupling', {
    color: 0xb0bccb,
    roughness: 0.26,
    metalness: 0.84,
    side: THREE.DoubleSide,
  });
  const couplingHubMat = registerMat('electric_motor_coupling', {
    color: 0x64748b,
    roughness: 0.28,
    metalness: 0.85,
  });
  const couplingSpiderRedMat = registerMat('electric_motor_coupling', {
    color: 0xdc2626,
    roughness: 0.52,
    metalness: 0.12,
  });

  const pumpCastMat = registerMat('vane_pump', {
    color: 0x475569,
    roughness: 0.36,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });
  const pumpMachinedPadMat = registerMat('vane_pump', {
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const darkBoltMat = registerMat('vane_pump', {
    color: 0x0f172a,
    roughness: 0.4,
    metalness: 0.7,
  });
  const rotorChromeMat = registerMat('vane_pump', {
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
  });
  const suctionBlueOilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );
  const pressureRedOilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );
  const reliefMat = registerMat('pressure_relief_valve', {
    color: 0x475569,
    roughness: 0.34,
    metalness: 0.78,
  });

  // SFERALOCK + SOLDO Valve Materials (matching 20261206_020014_ad9c6b86.jpg)
  const valveNickelBrassMat = registerMat('suction_ball_valve', {
    color: 0xd6d3c4,
    roughness: 0.22,
    metalness: 0.88,
  });
  const bracketRedMat = registerMat('suction_ball_valve', {
    color: 0xdc2626,
    roughness: 0.32,
    metalness: 0.28,
  });
  const sferalockBlueMat = registerMat('suction_ball_valve', {
    color: 0x1d4ed8,
    roughness: 0.35,
    metalness: 0.2,
  });
  const soldoBlackMat = registerMat('suction_ball_valve', {
    color: 0x111827,
    roughness: 0.42,
    metalness: 0.3,
  });

  const tankWallMat = registerMat('oil_tank_sg127', {
    color: 0x3b4554,
    roughness: 0.45,
    metalness: 0.6,
    side: THREE.DoubleSide,
  });
  const sgBlackArmorMat = registerMat('oil_tank_sg127', {
    color: 0x111827,
    roughness: 0.3,
    metalness: 0.45,
  });
  const sgChromeBoltMat = registerMat('oil_tank_sg127', {
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.95,
  });
  const glassTubeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  const liveTankOilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x92400e,
      emissiveIntensity: 0.28,
      roughness: 0.2,
      metalness: 0.08,
      transparent: true,
      opacity: 0.82,
    }),
  );
  const liveAccumOilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
    }),
  );
  const coolerCopperMat = registerMat('oil_cooler_clogging', {
    color: 0xd97736,
    roughness: 0.2,
    metalness: 0.92,
  });
  const coolerShellMat = registerMat('oil_cooler_clogging', {
    color: 0x1e3a5f,
    roughness: 0.34,
    metalness: 0.68,
    side: THREE.DoubleSide,
  });
  const waterInBlueMat = registerMat('oil_cooler_clogging', {
    color: 0x0284c7,
    roughness: 0.28,
    metalness: 0.65,
  });
  const waterOutCyanMat = registerMat('oil_cooler_clogging', {
    color: 0x06b6d4,
    roughness: 0.28,
    metalness: 0.65,
  });
  const filterBodyMat = registerMat('oil_cooler_clogging', {
    color: 0x64748b,
    roughness: 0.3,
    metalness: 0.8,
    side: THREE.DoubleSide,
  });
  const filterPleatMat = registerMat('oil_cooler_clogging', {
    color: 0xfbbf24,
    roughness: 0.55,
    metalness: 0.15,
  });
  const filterInternalBladderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.25,
      roughness: 0.65,
      metalness: 0.08,
    }),
  );

  const bleederBrassMat = registerMat('cylinder_air_bleeder', {
    color: 0xeab308,
    roughness: 0.24,
    metalness: 0.88,
  });
  const cylBodyMat = registerMat('cylinder_air_bleeder', {
    color: 0x334155,
    roughness: 0.32,
    metalness: 0.8,
  });

  const cloggingPinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.7,
      roughness: 0.2,
    }),
  );
  const floatContactLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }),
  );
  const pipeSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.22,
      metalness: 0.9,
    }),
  );
  const pipeSuctionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.28,
      metalness: 0.84,
    }),
  );
  const stauffGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.5,
      metalness: 0.1,
    }),
  );

  // =========================================================================
  // 1. REAR STATION (Z = -0.82): LONG HORIZONTAL BLUE N2 ACCUMULATOR
  //    With TRUE Inward-Indenting / Folding Elastomer Bladder (`Vessie`)
  // =========================================================================
  const accumGroup = new THREE.Group();
  accumGroup.name = 'HorizontalBlueN2Accumulator';
  accumGroup.position.set(0.0, 0.62, -0.82);
  rootGroup.add(accumGroup);

  for (const cx of [-0.95, 0.95]) {
    const leg = makeMesh(
      'n2_accumulator',
      trackGeo(new THREE.BoxGeometry(0.16, 0.42, 0.52)),
      accumSteelMat,
    );
    leg.position.set(cx, -0.41, 0);
    accumGroup.add(leg);

    const strapGeo = trackGeo(new THREE.TorusGeometry(0.305, 0.025, 10, 24));
    strapGeo.rotateY(Math.PI / 2);
    const strap = makeMesh('n2_accumulator', strapGeo, accumSteelMat, false);
    strap.position.set(cx, 0, 0);
    accumGroup.add(strap);
  }

  const accumBarrelLen = 2.4;
  const accumRadius = 0.29;
  const accumRearCylGeo = trackGeo(
    new THREE.CylinderGeometry(
      accumRadius,
      accumRadius,
      accumBarrelLen,
      28,
      1,
      true,
      Math.PI / 2,
      Math.PI,
    ),
  );
  accumRearCylGeo.rotateZ(Math.PI / 2);
  accumGroup.add(makeMesh('n2_accumulator', accumRearCylGeo, accumBlueMat));

  const accumCutawayCover = new THREE.Group();
  accumGroup.add(accumCutawayCover);
  const accumFrontCylGeo = trackGeo(
    new THREE.CylinderGeometry(
      accumRadius,
      accumRadius,
      accumBarrelLen,
      28,
      1,
      true,
      -Math.PI / 2,
      Math.PI,
    ),
  );
  accumFrontCylGeo.rotateZ(Math.PI / 2);
  accumCutawayCover.add(
    makeMesh('n2_accumulator', accumFrontCylGeo, accumBlueMat),
  );

  const rearDomeGeo = trackGeo(
    new THREE.SphereGeometry(accumRadius, 24, 16, 0, Math.PI, 0, Math.PI),
  );
  const rightDomeBack = makeMesh('n2_accumulator', rearDomeGeo, accumBlueMat);
  rightDomeBack.position.set(1.2, 0, 0);
  rightDomeBack.rotation.y = Math.PI;
  accumGroup.add(rightDomeBack);

  const leftDomeBack = makeMesh('n2_accumulator', rearDomeGeo, accumBlueMat);
  leftDomeBack.position.set(-1.2, 0, 0);
  leftDomeBack.rotation.y = Math.PI;
  accumGroup.add(leftDomeBack);

  const frontDomeL = makeMesh('n2_accumulator', rearDomeGeo, accumBlueMat);
  frontDomeL.position.set(-1.2, 0, 0);
  accumCutawayCover.add(frontDomeL);

  const frontDomeR = makeMesh('n2_accumulator', rearDomeGeo, accumBlueMat);
  frontDomeR.position.set(1.2, 0, 0);
  accumCutawayCover.add(frontDomeR);

  const n2StemGeo = trackGeo(
    new THREE.CylinderGeometry(0.055, 0.065, 0.22, 16),
  );
  n2StemGeo.rotateZ(Math.PI / 2);
  const n2Stem = makeMesh('n2_accumulator', n2StemGeo, brassMat);
  n2Stem.position.set(1.54, 0, 0);
  accumGroup.add(n2Stem);

  const n2BadgeTex = createPlaqueTexture(
    bag,
    maxAnisotropy,
    'AZOTE N2 ONLY',
    'NO O2 / NO AIR!',
    '#0f172a',
    '#38bdf8',
    '#38bdf8',
  );
  const n2Plaque = makeMesh(
    'n2_accumulator',
    trackGeo(new THREE.PlaneGeometry(0.86, 0.24)),
    trackMat(new THREE.MeshBasicMaterial({ map: n2BadgeTex })),
    false,
  );
  n2Plaque.position.set(0.35, 0.36, 0.05);
  accumGroup.add(n2Plaque);

  // Red Hydraulic Oil Chamber occupying the left/outer cavity as the N2 bladder indents inward
  const accumOilFillGeo = trackGeo(
    new THREE.CylinderGeometry(0.258, 0.258, 2.34, 24, 1, false, Math.PI * 0.45, Math.PI * 1.1),
  );
  accumOilFillGeo.rotateZ(Math.PI / 2);
  const accumOilFillMesh = makeMesh(
    'accum_bladder',
    accumOilFillGeo,
    liveAccumOilMat,
    false,
  );
  accumOilFillMesh.position.set(-1.17, 0, -0.02);
  accumGroup.add(accumOilFillMesh);

  // Deformable Parametric Elastomer Bladder (`Vessie`) Mesh:
  // Instead of uniform scaling, vertices indent INWARD with concave longitudinal lobes & nose invagination!
  const vessieRadialSegs = 28;
  const vessieAxialSegs = 26;
  const vessieTotalLen = 2.38;
  const vessieBaseRadius = 0.238;
  const vessieGeo = trackGeo(
    new THREE.CylinderGeometry(
      vessieBaseRadius,
      vessieBaseRadius,
      vessieTotalLen,
      vessieRadialSegs,
      vessieAxialSegs,
      false,
    ),
  );
  vessieGeo.rotateZ(Math.PI / 2);
  const vessiePosAttr = vessieGeo.getAttribute('position') as THREE.BufferAttribute;
  vessiePosAttr.setUsage(THREE.DynamicDrawUsage);
  const vessieBasePositions = new Float32Array(vessiePosAttr.array.length);
  for (let i = 0; i < vessiePosAttr.count; i++) {
    const bx = vessiePosAttr.getX(i); // [-1.19 .. +1.19], where +1.19 is fixed N2 gas stem end
    const by = vessiePosAttr.getY(i);
    const bz = vessiePosAttr.getZ(i);
    // Taper both ends into smooth rounded capsule domes in the base rest state (P0/V0)
    const uNorm = (bx + vessieTotalLen * 0.5) / vessieTotalLen; // 0 = oil port tip (-X), 1 = N2 gas stem (+X)
    const domeTaper =
      uNorm < 0.14
        ? Math.sin((uNorm / 0.14) * (Math.PI * 0.5))
        : uNorm > 0.88
          ? 0.35 + 0.65 * Math.cos(((uNorm - 0.88) / 0.12) * (Math.PI * 0.5))
          : 1.0;
    vessieBasePositions[i * 3] = bx;
    vessieBasePositions[i * 3 + 1] = by * domeTaper;
    vessieBasePositions[i * 3 + 2] = bz * domeTaper;
  }

  const updateVessieInwardIndentation = (indentRatio: number) => {
    const ind = Math.max(0, Math.min(0.92, indentRatio));
    for (let i = 0; i < vessiePosAttr.count; i++) {
      const bx = vessieBasePositions[i * 3];
      const by = vessieBasePositions[i * 3 + 1];
      const bz = vessieBasePositions[i * 3 + 2];
      // u = 0 at oil port tip (-1.19), u = 1 at fixed N2 valve neck (+1.19)
      const u = Math.max(0, Math.min(1, (bx + vessieTotalLen * 0.5) / vessieTotalLen));
      const r0 = Math.hypot(by, bz);
      const theta = Math.atan2(bz, by);

      // 1. Axial nose invagination & pushback from left oil port toward N2 gas end (+X),
      //    with the center of the tip indenting deeper inward than the rim!
      const tipProximity = Math.pow(1 - u, 1.45);
      const centerDimple = r0 < 0.14 ? (1 - r0 / 0.14) * 0.32 * ind * (1 - u) : 0;
      const newX = bx + ind * 0.95 * tipProximity + centerDimple;

      // 2. Concave inward radial folding ("ينكمش وينطوي للداخل"):
      //    Strongest in the middle-left body (u in 0.1..0.75); forms deep kidney/3-lobe inward folds
      //    facing the viewer (+Z) and top/bottom so the inward crease is unmistakable!
      const axialBell = Math.sin(Math.pow(u, 0.75) * Math.PI);
      const lobeWave = 0.52 + 0.48 * Math.cos(2 * theta - 0.35);
      const radialIndent = 1 - ind * 0.72 * axialBell * lobeWave;
      const clampedScale = Math.max(0.18, radialIndent);

      vessiePosAttr.setXYZ(i, newX, by * clampedScale, bz * clampedScale);
    }
    vessiePosAttr.needsUpdate = true;
    vessieGeo.computeVertexNormals();
  };
  updateVessieInwardIndentation(0.48);

  const vessieMesh = makeMesh('accum_bladder', vessieGeo, vessieRubberMat, false);
  vessieMesh.position.set(0.05, 0, 0.02);
  accumGroup.add(vessieMesh);

  // Soupape Anti-Extrusion Poppet & Spring at Left Oil Port (-1.34)
  const poppetPivot = new THREE.Group();
  poppetPivot.position.set(-1.34, 0, 0);
  accumGroup.add(poppetPivot);
  const poppetDiskGeo = trackGeo(
    new THREE.CylinderGeometry(0.11, 0.09, 0.05, 18),
  );
  poppetDiskGeo.rotateZ(Math.PI / 2);
  poppetPivot.add(
    makeMesh('accum_bladder', poppetDiskGeo, antiExtrusionSteelMat, false),
  );
  const poppetStemGeo = trackGeo(
    new THREE.CylinderGeometry(0.025, 0.025, 0.2, 12),
  );
  poppetStemGeo.rotateZ(Math.PI / 2);
  const poppetStem = makeMesh(
    'accum_bladder',
    poppetStemGeo,
    antiExtrusionSteelMat,
    false,
  );
  poppetStem.position.set(-0.11, 0, 0);
  poppetPivot.add(poppetStem);

  // Left Bloc de Sécurité d'Accumulateur (-1.66, 0.62, -0.82)
  const safetyBlockGroup = new THREE.Group();
  safetyBlockGroup.position.set(-1.66, 0, 0);
  accumGroup.add(safetyBlockGroup);

  safetyBlockGroup.add(
    makeMesh(
      'accum_safety_block',
      trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.3)),
      blockSteelMat,
    ),
  );
  const purgeLeverPivot = new THREE.Group();
  purgeLeverPivot.position.set(0, 0.21, 0.06);
  safetyBlockGroup.add(purgeLeverPivot);
  const purgeLever = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.BoxGeometry(0.24, 0.035, 0.045)),
    safetyRedMat,
    false,
  );
  purgeLever.position.set(0.08, 0, 0);
  purgeLeverPivot.add(purgeLever);

  const accGaugeBezelGeo = trackGeo(
    new THREE.CylinderGeometry(0.125, 0.125, 0.055, 22),
  );
  accGaugeBezelGeo.rotateX(Math.PI / 2);
  const accGaugeBezel = makeMesh(
    'accum_safety_block',
    accGaugeBezelGeo,
    brassMat,
    false,
  );
  accGaugeBezel.position.set(0, 0.28, 0.08);
  safetyBlockGroup.add(accGaugeBezel);

  const accDialTex = createGaugeTexture(
    bag,
    maxAnisotropy,
    'ACCUM N2',
    '250',
    'BAR',
    0.78,
  );
  const accDialFace = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.CircleGeometry(0.11, 22)),
    trackMat(new THREE.MeshBasicMaterial({ map: accDialTex })),
    false,
  );
  accDialFace.position.set(0, 0.28, 0.112);
  safetyBlockGroup.add(accDialFace);

  const accNeedlePivot = new THREE.Group();
  accNeedlePivot.position.set(0, 0.28, 0.118);
  safetyBlockGroup.add(accNeedlePivot);
  const accNeedle = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.BoxGeometry(0.012, 0.085, 0.005)),
    safetyRedMat,
    false,
  );
  accNeedle.position.set(0, 0.032, 0);
  accNeedlePivot.add(accNeedle);

  // =========================================================================
  // 2. FRONT-LEFT STATION (Z = +0.28): COAXIAL 18.5kW FINNED MOTOR (B35 FLANGE)
  //    + JAW COUPLING (RED SPIDER) + CONICAL LANTERNE + STEPPED VANE PUMP
  //    (Matching 20261206_020146_cb2ed071.jpg & 20261206_020105_cb105b81.jpg 1:1!)
  // =========================================================================
  const powerUnitRoot = new THREE.Group();
  powerUnitRoot.position.set(-1.15, 0.44, 0.28);
  rootGroup.add(powerUnitRoot);

  // 2A. Electric Motor Sub-Assembly (can shift -X in exploded view)
  const motorSubGroup = new THREE.Group();
  powerUnitRoot.add(motorSubGroup);

  // Rounded rear fan cowl (x = -0.78 .. -0.54)
  const rearCowlGeo = trackGeo(
    new THREE.CylinderGeometry(0.27, 0.21, 0.24, 24),
  );
  rearCowlGeo.rotateZ(Math.PI / 2);
  const rearCowl = makeMesh(
    'electric_motor_coupling',
    rearCowlGeo,
    motorAlumMat,
  );
  rearCowl.position.set(-0.66, 0, 0);
  motorSubGroup.add(rearCowl);

  // Stator body (x = -0.54 .. +0.02)
  const statorGeo = trackGeo(
    new THREE.CylinderGeometry(0.265, 0.265, 0.56, 26),
  );
  statorGeo.rotateZ(Math.PI / 2);
  const statorMesh = makeMesh(
    'electric_motor_coupling',
    statorGeo,
    motorAlumMat,
  );
  statorMesh.position.set(-0.26, 0, 0);
  motorSubGroup.add(statorMesh);

  // 16 Dense radial cooling fins around stator (matching CAD reference!)
  const motorFinGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.016, 0.59));
  for (let f = 0; f < 9; f++) {
    const fin = makeMesh(
      'electric_motor_coupling',
      motorFinGeo,
      motorAlumMat,
      false,
    );
    fin.position.set(-0.26, 0, 0);
    fin.rotation.x = (f / 9) * Math.PI;
    motorSubGroup.add(fin);
  }

  // Twin trapezoidal B3 mounting feet on left/right bottom with bolt holes
  for (const fz of [-0.21, 0.21]) {
    const footLeg = makeMesh(
      'electric_motor_coupling',
      trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.11)),
      motorAlumMat,
    );
    footLeg.position.set(-0.26, -0.31, fz);
    motorSubGroup.add(footLeg);

    const footPad = makeMesh(
      'electric_motor_coupling',
      trackGeo(new THREE.BoxGeometry(0.54, 0.04, 0.16)),
      motorFlangeMat,
    );
    footPad.position.set(-0.26, -0.38, fz);
    motorSubGroup.add(footPad);
  }

  // Top Terminal Box (`GAMAK` square box with beveled lid & corner screws)
  const termBox = makeMesh(
    'electric_motor_coupling',
    trackGeo(new THREE.BoxGeometry(0.26, 0.14, 0.24)),
    motorAlumMat,
  );
  termBox.position.set(-0.24, 0.33, 0);
  motorSubGroup.add(termBox);
  const termLid = makeMesh(
    'electric_motor_coupling',
    trackGeo(new THREE.BoxGeometry(0.28, 0.03, 0.26)),
    motorFlangeMat,
    false,
  );
  termLid.position.set(-0.24, 0.41, 0);
  motorSubGroup.add(termLid);

  // Large Circular B35 Front Mounting Flange (x = +0.04, radius 0.34) with 4 bolt holes
  const b35FlangeGeo = trackGeo(
    new THREE.CylinderGeometry(0.34, 0.34, 0.045, 32),
  );
  b35FlangeGeo.rotateZ(Math.PI / 2);
  const b35Flange = makeMesh(
    'electric_motor_coupling',
    b35FlangeGeo,
    motorFlangeMat,
  );
  b35Flange.position.set(0.04, 0, 0);
  motorSubGroup.add(b35Flange);

  const b35SpigotGeo = trackGeo(
    new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24),
  );
  b35SpigotGeo.rotateZ(Math.PI / 2);
  const b35Spigot = makeMesh(
    'electric_motor_coupling',
    b35SpigotGeo,
    motorFlangeMat,
    false,
  );
  b35Spigot.position.set(0.07, 0, 0);
  motorSubGroup.add(b35Spigot);

  // Protruding Motor Output Shaft with Keyway (`Arbre moteur`)
  const motorShaftGeo = trackGeo(
    new THREE.CylinderGeometry(0.042, 0.042, 0.22, 18),
  );
  motorShaftGeo.rotateZ(Math.PI / 2);
  const motorShaft = makeMesh(
    'electric_motor_coupling',
    motorShaftGeo,
    rotorChromeMat,
    false,
  );
  motorShaft.position.set(0.16, 0, 0);
  motorSubGroup.add(motorShaft);

  // 2B. Jaw Coupling Sub-Assembly (`Accouplement à mâchoires` with interlocking jaws & Red Spider)
  const couplingSubGroup = new THREE.Group();
  couplingSubGroup.position.set(0.25, 0, 0);
  powerUnitRoot.add(couplingSubGroup);

  const couplingSpinGroup = new THREE.Group();
  couplingSubGroup.add(couplingSpinGroup);

  const halfHubGeo = trackGeo(
    new THREE.CylinderGeometry(0.088, 0.088, 0.075, 22),
  );
  halfHubGeo.rotateZ(Math.PI / 2);
  const leftCouplingHub = makeMesh(
    'electric_motor_coupling',
    halfHubGeo,
    couplingHubMat,
    false,
  );
  leftCouplingHub.position.set(-0.06, 0, 0);
  couplingSpinGroup.add(leftCouplingHub);

  const rightCouplingHub = makeMesh(
    'electric_motor_coupling',
    halfHubGeo,
    couplingHubMat,
    false,
  );
  rightCouplingHub.position.set(0.06, 0, 0);
  couplingSpinGroup.add(rightCouplingHub);

  // Red Elastomer Star Spider (`Étoile élastomère rouge`) + interlocking metal jaws
  const spiderDiskGeo = trackGeo(
    new THREE.CylinderGeometry(0.09, 0.09, 0.048, 12),
  );
  spiderDiskGeo.rotateZ(Math.PI / 2);
  couplingSpinGroup.add(
    makeMesh(
      'electric_motor_coupling',
      spiderDiskGeo,
      couplingSpiderRedMat,
      false,
    ),
  );
  const jawToothGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.036, 0.035));
  for (let j = 0; j < 3; j++) {
    const a = (j / 3) * Math.PI * 2;
    const toothL = makeMesh(
      'electric_motor_coupling',
      jawToothGeo,
      couplingHubMat,
      false,
    );
    toothL.position.set(-0.015, Math.cos(a) * 0.062, Math.sin(a) * 0.062);
    toothL.rotation.x = a;
    couplingSpinGroup.add(toothL);

    const toothR = makeMesh(
      'electric_motor_coupling',
      jawToothGeo,
      couplingHubMat,
      false,
    );
    toothR.position.set(0.015, Math.cos(a + 1.05) * 0.062, Math.sin(a + 1.05) * 0.062);
    toothR.rotation.x = a + 1.05;
    couplingSpinGroup.add(toothR);
  }

  // 2C. Conical Bell Housing Sub-Assembly (`Lanterne conique` with rear circular flange & front 2-ear diamond flange)
  const lanterneSubGroup = new THREE.Group();
  lanterneSubGroup.position.set(0.25, 0, 0);
  powerUnitRoot.add(lanterneSubGroup);

  const lanterneRearRingGeo = trackGeo(
    new THREE.CylinderGeometry(0.34, 0.34, 0.032, 32),
  );
  lanterneRearRingGeo.rotateZ(Math.PI / 2);
  const lanterneRearRing = makeMesh(
    'electric_motor_coupling',
    lanterneRearRingGeo,
    lanterneSilverMat,
  );
  lanterneRearRing.position.set(-0.17, 0, 0);
  lanterneSubGroup.add(lanterneRearRing);

  // Conical frustum with front/top inspection window so Jaw Coupling is visible inside!
  const lanterneConeGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.145,
      0.265,
      0.34,
      28,
      1,
      true,
      Math.PI * 0.18,
      Math.PI * 1.64,
    ),
  );
  lanterneConeGeo.rotateZ(Math.PI / 2);
  lanterneSubGroup.add(
    makeMesh('electric_motor_coupling', lanterneConeGeo, lanterneSilverMat),
  );

  // Front 2-bolt SAE diamond flange on Lanterne (`Bride 2 trous`)
  const lanterneFrontFlange = makeMesh(
    'electric_motor_coupling',
    trackGeo(new THREE.BoxGeometry(0.036, 0.24, 0.34)),
    motorFlangeMat,
  );
  lanterneFrontFlange.position.set(0.17, 0, 0);
  lanterneSubGroup.add(lanterneFrontFlange);

  // 2D. Stepped Cast-Iron Vane Pump Sub-Assembly (`Pompe à palettes` matching Image 1 & 2!)
  const pumpSubGroup = new THREE.Group();
  pumpSubGroup.position.set(0.66, 0, 0);
  powerUnitRoot.add(pumpSubGroup);

  // Pump Input Shaft (`Arbre pompe`) protruding -X into Lanterne
  const pumpShaftGeo = trackGeo(
    new THREE.CylinderGeometry(0.038, 0.038, 0.22, 16),
  );
  pumpShaftGeo.rotateZ(Math.PI / 2);
  const pumpInputShaft = makeMesh(
    'vane_pump',
    pumpShaftGeo,
    rotorChromeMat,
    false,
  );
  pumpInputShaft.position.set(-0.26, 0, 0);
  pumpSubGroup.add(pumpInputShaft);

  // Pump Front 2-Ear Mounting Flange + 2 black socket head cap screws (`2 vis CHC`)
  const pumpFrontFlange = makeMesh(
    'vane_pump',
    trackGeo(new THREE.BoxGeometry(0.045, 0.22, 0.33)),
    pumpCastMat,
  );
  pumpFrontFlange.position.set(-0.2, 0, 0);
  pumpSubGroup.add(pumpFrontFlange);

  const chcBoltGeo = trackGeo(
    new THREE.CylinderGeometry(0.022, 0.022, 0.04, 12),
  );
  chcBoltGeo.rotateZ(Math.PI / 2);
  for (const bz of [-0.125, 0.125]) {
    const bolt = makeMesh('vane_pump', chcBoltGeo, darkBoltMat, false);
    bolt.position.set(-0.225, 0, bz);
    pumpSubGroup.add(bolt);
  }

  // Main Stepped Rectangular Cast-Iron Cartridge Body (`Corps de pompe à palettes`)
  const pumpCoreRear = makeMesh(
    'vane_pump',
    trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.17)),
    pumpCastMat,
  );
  pumpCoreRear.position.set(-0.02, 0, -0.085);
  pumpSubGroup.add(pumpCoreRear);

  // Front half of pump housing (toggles off when pumpCutaway is ON to reveal coaxial rotor & vanes!)
  const pumpFrontCutawayCover = new THREE.Group();
  pumpSubGroup.add(pumpFrontCutawayCover);
  const pumpCoreFront = makeMesh(
    'vane_pump',
    trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.17)),
    pumpCastMat,
  );
  pumpCoreFront.position.set(-0.02, 0, 0.085);
  pumpFrontCutawayCover.add(pumpCoreFront);

  // Machined 4-Bolt SAE Side Suction Flange (`Bride d'aspiration 4 trous` facing +Z / operator & suction line!)
  // We mount the 4-bolt SAE flange pad on the front-right side so it stays visible AND connects to the suction pipe!
  const saeSuctionPad = makeMesh(
    'vane_pump',
    trackGeo(new THREE.BoxGeometry(0.18, 0.22, 0.025)),
    pumpMachinedPadMat,
  );
  saeSuctionPad.position.set(-0.02, 0, 0.175);
  pumpSubGroup.add(saeSuctionPad);

  const saeBoreGeo = trackGeo(
    new THREE.CylinderGeometry(0.052, 0.052, 0.03, 18),
  );
  saeBoreGeo.rotateX(Math.PI / 2);
  const saeBore = makeMesh('vane_pump', saeBoreGeo, darkBoltMat, false);
  saeBore.position.set(-0.02, 0, 0.18);
  pumpSubGroup.add(saeBore);

  const saeHoleGeo = trackGeo(
    new THREE.CylinderGeometry(0.016, 0.016, 0.03, 10),
  );
  saeHoleGeo.rotateX(Math.PI / 2);
  for (const [hx, hy] of [
    [-0.065, 0.065],
    [0.025, 0.065],
    [-0.065, -0.065],
    [0.025, -0.065],
  ] as const) {
    const hole = makeMesh('vane_pump', saeHoleGeo, darkBoltMat, false);
    hole.position.set(hx, hy, 0.18);
    pumpSubGroup.add(hole);
  }

  // Top High-Pressure Discharge Boss (`Orifice de refoulement P` with machined pad & hex plug)
  const topOutletBoss = makeMesh(
    'vane_pump',
    trackGeo(new THREE.BoxGeometry(0.2, 0.04, 0.18)),
    pumpMachinedPadMat,
  );
  topOutletBoss.position.set(-0.02, 0.19, 0);
  pumpSubGroup.add(topOutletBoss);

  // Rear Bolted End Cover (`Couvercle arrière` with 4 corner socket bolts + circular rear boss cap)
  const pumpRearCover = makeMesh(
    'vane_pump',
    trackGeo(new THREE.BoxGeometry(0.07, 0.34, 0.34)),
    pumpCastMat,
  );
  pumpRearCover.position.set(0.175, 0, 0);
  pumpSubGroup.add(pumpRearCover);

  for (const [cy, cz] of [
    [0.13, 0.13],
    [0.13, -0.13],
    [-0.13, 0.13],
    [-0.13, -0.13],
  ] as const) {
    const cornerBolt = makeMesh('vane_pump', chcBoltGeo, darkBoltMat, false);
    cornerBolt.position.set(0.215, cy, cz);
    pumpSubGroup.add(cornerBolt);
  }

  const rearRoundCapGeo = trackGeo(
    new THREE.CylinderGeometry(0.115, 0.115, 0.035, 22),
  );
  rearRoundCapGeo.rotateZ(Math.PI / 2);
  const rearRoundCap = makeMesh(
    'vane_pump',
    rearRoundCapGeo,
    pumpMachinedPadMat,
  );
  rearRoundCap.position.set(0.225, 0, 0);
  pumpSubGroup.add(rearRoundCap);

  // Internal Cutaway Cartridge inside Vane Pump (Elliptical Cam Ring, Blue Suction, Red Pressure, Spinning Rotor & 8 Vanes)
  const internalCartridgeGroup = new THREE.Group();
  internalCartridgeGroup.position.set(-0.02, 0, 0.02);
  pumpSubGroup.add(internalCartridgeGroup);

  const camRingGeo = trackGeo(new THREE.TorusGeometry(0.135, 0.018, 10, 28));
  const camRing = makeMesh('vane_pump', camRingGeo, rotorChromeMat, false);
  camRing.scale.set(1.12, 0.92, 1);
  internalCartridgeGroup.add(camRing);

  const suctionCrescentGeo = trackGeo(
    new THREE.RingGeometry(0.088, 0.135, 18, 1, Math.PI * 0.72, Math.PI * 0.68),
  );
  internalCartridgeGroup.add(
    makeMesh('vane_pump', suctionCrescentGeo, suctionBlueOilMat, false),
  );

  const pressureCrescentGeo = trackGeo(
    new THREE.RingGeometry(0.088, 0.135, 18, 1, -Math.PI * 0.28, Math.PI * 0.68),
  );
  internalCartridgeGroup.add(
    makeMesh('vane_pump', pressureCrescentGeo, pressureRedOilMat, false),
  );

  const vaneRotorGroup = new THREE.Group();
  vaneRotorGroup.position.set(0, 0, 0.01);
  internalCartridgeGroup.add(vaneRotorGroup);
  const rotorCylGeo = trackGeo(
    new THREE.CylinderGeometry(0.088, 0.088, 0.06, 22),
  );
  rotorCylGeo.rotateX(Math.PI / 2);
  vaneRotorGroup.add(makeMesh('vane_pump', rotorCylGeo, rotorChromeMat, false));

  const vaneMeshes: THREE.Mesh[] = [];
  const vaneGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.056, 0.055));
  for (let v = 0; v < 8; v++) {
    const a = (v / 8) * Math.PI * 2;
    const vm = makeMesh('vane_pump', vaneGeo, brassMat, false);
    vm.userData.baseAngle = a;
    vaneRotorGroup.add(vm);
    vaneMeshes.push(vm);
  }

  // Limiteur de pression général mounted directly on the Vertical Discharge Pipe above the Vane Pump
  const reliefGroup = new THREE.Group();
  reliefGroup.position.set(-0.51, 0.88, 0.28);
  rootGroup.add(reliefGroup);

  const reliefBody = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.BoxGeometry(0.22, 0.18, 0.2)),
    reliefMat,
  );
  reliefGroup.add(reliefBody);

  const reliefKnob = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.11, 14)),
    brassMat,
  );
  reliefKnob.position.set(0, 0.14, 0);
  reliefGroup.add(reliefKnob);

  // =========================================================================
  // 3. FRONT-CENTER STATION (X = 0.24, Y = 0.44, Z = +0.46):
  //    AUTHENTIC SFERALOCK SUCTION BALL VALVE + RED C-BRACKET + SOLDO SB01200-2
  //    (Matching 20261206_020014_ad9c6b86.jpg 1:1!)
  // =========================================================================
  const suctionValveGroup = new THREE.Group();
  suctionValveGroup.position.set(0.24, 0.44, 0.46);
  rootGroup.add(suctionValveGroup);

  // Central nickel-plated brass cylindrical valve body
  const valveBarrelGeo = trackGeo(
    new THREE.CylinderGeometry(0.088, 0.088, 0.18, 22),
  );
  valveBarrelGeo.rotateZ(Math.PI / 2);
  suctionValveGroup.add(
    makeMesh('suction_ball_valve', valveBarrelGeo, valveNickelBrassMat),
  );

  // Left and Right Hexagonal Threaded End Nuts (`Écrous 6-pans`)
  const valveHexNutGeo = trackGeo(
    new THREE.CylinderGeometry(0.102, 0.102, 0.085, 6),
  );
  valveHexNutGeo.rotateZ(Math.PI / 2);
  for (const hx of [-0.12, 0.12]) {
    const hexEnd = makeMesh(
      'suction_ball_valve',
      valveHexNutGeo,
      valveNickelBrassMat,
    );
    hexEnd.position.set(hx, 0, 0);
    suctionValveGroup.add(hexEnd);
  }

  // Stem neck boss
  const stemNeck = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 0.1, 16)),
    valveNickelBrassMat,
  );
  stemNeck.position.set(0, 0.1, 0);
  suctionValveGroup.add(stemNeck);

  // Red C-Shaped Bent Sheet-Metal Mounting Bracket (`Support rouge en C` wrapping on the left -X side!)
  const cBracketBot = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.BoxGeometry(0.18, 0.022, 0.13)),
    bracketRedMat,
  );
  cBracketBot.position.set(-0.04, 0.11, 0);
  suctionValveGroup.add(cBracketBot);

  const cBracketWall = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.BoxGeometry(0.024, 0.15, 0.13)),
    bracketRedMat,
  );
  cBracketWall.position.set(-0.125, 0.18, 0);
  suctionValveGroup.add(cBracketWall);

  const cBracketTop = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.BoxGeometry(0.24, 0.022, 0.14)),
    bracketRedMat,
  );
  cBracketTop.position.set(-0.01, 0.25, 0);
  suctionValveGroup.add(cBracketTop);

  // Rotating Blue SFERALOCK Lever + Chrome Slotted Locking Disk (between bottom & top of C-bracket!)
  const suctionLeverPivot = new THREE.Group();
  suctionLeverPivot.position.set(0, 0.16, 0);
  suctionValveGroup.add(suctionLeverPivot);

  const lockDisk = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.016, 20)),
    sgChromeBoltMat,
    false,
  );
  suctionLeverPivot.add(lockDisk);

  const crankNeck = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.BoxGeometry(0.08, 0.025, 0.036)),
    sgChromeBoltMat,
    false,
  );
  crankNeck.position.set(0.06, 0.01, 0.02);
  suctionLeverPivot.add(crankNeck);

  const sferalockSleeve = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.BoxGeometry(0.24, 0.024, 0.044)),
    sferalockBlueMat,
    false,
  );
  sferalockSleeve.position.set(0.2, 0.02, 0.03);
  suctionLeverPivot.add(sferalockSleeve);

  // Black SOLDO SB01200-2 Limit Switch Box on top of the Red C-Bracket
  const soldoBox = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.BoxGeometry(0.26, 0.13, 0.18)),
    soldoBlackMat,
  );
  soldoBox.position.set(0, 0.325, 0);
  suctionValveGroup.add(soldoBox);

  // White SOLDO technical sticker on front face (+Z)
  const soldoStickerTex = createSoldoBoxStickerTexture(bag, maxAnisotropy);
  const soldoSticker = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.PlaneGeometry(0.22, 0.085)),
    trackMat(new THREE.MeshBasicMaterial({ map: soldoStickerTex })),
    false,
  );
  soldoSticker.position.set(0, 0.325, 0.092);
  suctionValveGroup.add(soldoSticker);

  // Two black M20 Cable Glands (`Presse-étoupes`) protruding on the left face (-X)
  const cableGlandGeo = trackGeo(
    new THREE.CylinderGeometry(0.026, 0.028, 0.07, 12),
  );
  cableGlandGeo.rotateZ(Math.PI / 2);
  for (const gz of [-0.04, 0.045]) {
    const gland = makeMesh(
      'suction_ball_valve',
      cableGlandGeo,
      soldoBlackMat,
      false,
    );
    gland.position.set(-0.155, 0.32, gz);
    suctionValveGroup.add(gland);
  }

  // Clear polycarbonate bolted lid on top of SOLDO box
  const soldoClearLid = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.BoxGeometry(0.262, 0.028, 0.182)),
    glassTubeMat,
    false,
  );
  soldoClearLid.position.set(0, 0.404, 0);
  suctionValveGroup.add(soldoClearLid);

  // Clear Cylindrical Top Dome + Inner Rotating Green(OPEN)/Red(CLOSED) Drum!
  const soldoClearDome = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.CylinderGeometry(0.078, 0.082, 0.1, 24)),
    glassTubeMat,
    false,
  );
  soldoClearDome.position.set(0, 0.468, 0);
  suctionValveGroup.add(soldoClearDome);

  const soldoDrumTex = createSoldoDrumTexture(bag, maxAnisotropy);
  const soldoDrumMat = trackMat(
    new THREE.MeshBasicMaterial({ map: soldoDrumTex }),
  );
  const soldoRotaryDrum = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.CylinderGeometry(0.066, 0.066, 0.082, 24)),
    soldoDrumMat,
    false,
  );
  soldoRotaryDrum.position.set(0, 0.466, 0);
  suctionValveGroup.add(soldoRotaryDrum);

  // =========================================================================
  // 4. FRONT-RIGHT STATION (X = 1.48, Y = 0.42, Z = +0.22):
  //    HM 46 OIL RESERVOIR + AUTHENTIC SG-127 SIGHT & THERMOMETER GAUGE
  //    + INTEGRATED PT100 SONDE + NO->NC LEVEL CONTACT
  //    + SHELL-AND-TUBE OIL RADIATOR (HUILE IN/OUT & EAU IN/OUT)
  //    + MECHANICAL FILTER WITH INTERNAL RUBBER BLADDER & INTERNAL FIN DE COURSE
  // =========================================================================
  const tankGroup = new THREE.Group();
  tankGroup.position.set(1.48, 0.42, 0.22);
  rootGroup.add(tankGroup);

  const tankW = 1.36;
  const tankH = 0.84;
  const tankD = 0.96;

  const tankBack = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(tankW, tankH, 0.04)),
    tankWallMat,
  );
  tankBack.position.set(0, 0, -tankD * 0.5);
  tankGroup.add(tankBack);

  const tankBot = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(tankW, 0.04, tankD)),
    tankWallMat,
  );
  tankBot.position.set(0, -tankH * 0.5, 0);
  tankGroup.add(tankBot);

  for (const sx of [-1, 1]) {
    const sideW = makeMesh(
      'oil_tank_sg127',
      trackGeo(new THREE.BoxGeometry(0.04, tankH, tankD)),
      tankWallMat,
    );
    sideW.position.set(sx * tankW * 0.5, 0, 0);
    tankGroup.add(sideW);
  }

  const tankTop = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(tankW, 0.04, tankD)),
    tankWallMat,
  );
  tankTop.position.set(0, tankH * 0.5, 0);
  tankGroup.add(tankTop);

  const tankFrontCutawayCover = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(tankW - 0.06, tankH - 0.06, 0.035)),
    tankWallMat,
  );
  tankFrontCutawayCover.position.set(0, 0, tankD * 0.5);
  tankGroup.add(tankFrontCutawayCover);

  // Live Internal Oil Volume
  const tankOilFillMesh = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(tankW - 0.1, tankH - 0.1, tankD - 0.1)),
    liveTankOilMat,
    false,
  );
  tankOilFillMesh.position.set(0, -0.02, 0);
  tankGroup.add(tankOilFillMesh);

  // Submerged Suction Strainer (`Crépine d'aspiration`) at bottom-left inside tank
  const crepineMesh = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.CylinderGeometry(0.08, 0.095, 0.16, 16)).rotateZ(Math.PI / 2),
    sgChromeBoltMat,
    false,
  );
  crepineMesh.position.set(-0.46, -0.24, 0.24);
  tankGroup.add(crepineMesh);

  // AUTHENTIC SG-127 SIGHT LEVEL & THERMOMETER GAUGE (matching 20261206_015940_286fe677.jpg 1:1!)
  // + Integrated Rear PT100 Temperature Probe (`Sonde`) + Integrated NO->NC Float Contact!
  const sgGroup = new THREE.Group();
  sgGroup.position.set(0.36, 0.02, tankD * 0.5 + 0.045);
  tankGroup.add(sgGroup);

  // Black Rectangular Armor Body (`Cadre noir SG-127`)
  sgGroup.add(
    makeMesh(
      'oil_tank_sg127',
      trackGeo(new THREE.BoxGeometry(0.16, 0.62, 0.055)),
      sgBlackArmorMat,
      false,
    ),
  );

  // Top & Bottom Chrome Hex Mounting Bolts (`Boulons hexagonaux chromés`)
  const sgHexBoltGeo = trackGeo(
    new THREE.CylinderGeometry(0.044, 0.044, 0.04, 6),
  );
  sgHexBoltGeo.rotateX(Math.PI / 2);
  for (const by of [0.24, -0.24]) {
    const bolt = makeMesh(
      'oil_tank_sg127',
      sgHexBoltGeo,
      sgChromeBoltMat,
      false,
    );
    bolt.position.set(0, by, 0.032);
    sgGroup.add(bolt);
  }

  // White Dual-Scale Backplate (°C / °F + SG-127 red stripe) inside the vertical window
  const sgScaleTex = createSg127ScaleTexture(bag, maxAnisotropy);
  const sgScalePlate = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.PlaneGeometry(0.11, 0.36)),
    trackMat(new THREE.MeshBasicMaterial({ map: sgScaleTex })),
    false,
  );
  sgScalePlate.position.set(0, 0, 0.029);
  sgGroup.add(sgScalePlate);

  // Central Vertical Red Thermometer Column inside SG-127 capillary groove
  const sgThermoBar = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(0.014, 0.28, 0.006)),
    safetyRedMat,
    false,
  );
  sgThermoBar.position.set(0, -0.02, 0.033);
  sgGroup.add(sgThermoBar);

  // Live Translucent Oil Level Column inside the SG-127 window
  const sgOilInner = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(0.098, 0.35, 0.018)),
    liveTankOilMat,
    false,
  );
  sgOilInner.position.set(0, 0, 0.036);
  sgGroup.add(sgOilInner);

  // Clear Rectangular Acrylic Front Lens
  const sgFrontLens = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(0.12, 0.38, 0.012)),
    glassTubeMat,
    false,
  );
  sgFrontLens.position.set(0, 0, 0.046);
  sgGroup.add(sgFrontLens);

  // Integrated Rear PT100 Temperature Probe (`Sonde de température`) extending from lower SG-127 bolt into tank oil!
  const sondeProbeGeo = trackGeo(
    new THREE.CylinderGeometry(0.016, 0.016, 0.28, 12),
  );
  sondeProbeGeo.rotateX(Math.PI / 2);
  const sondeProbe = makeMesh(
    'oil_tank_sg127',
    sondeProbeGeo,
    brassMat,
    false,
  );
  sondeProbe.position.set(0, -0.24, -0.16);
  sgGroup.add(sondeProbe);

  // Integrated Magnetic Float & NO->NC Reed Contact Stem extending behind SG-127 inside tank!
  const floatRod = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 10)),
    sgChromeBoltMat,
    false,
  );
  floatRod.position.set(0, 0, -0.14);
  sgGroup.add(floatRod);

  const floatRing = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.08, 16)),
    safetyRedMat,
    false,
  );
  floatRing.position.set(0, 0.12, -0.14);
  sgGroup.add(floatRing);

  // Live NO -> NC Level Contact Indicator LED & Badge right beside SG-127 top bolt
  const floatContactBeacon = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(0.07, 0.055, 0.05)),
    floatContactLedMat,
    false,
  );
  floatContactBeacon.position.set(0.13, 0.24, 0.01);
  sgGroup.add(floatContactBeacon);

  // 4B. Multi-Tube Hydraulic Oil Radiator (`Radiateur / Échangeur thermique eau-huile`)
  //     With Cutaway Copper Tube Bundle, Baffles, and 4 Explicit 90° Pipes (HUILE IN/OUT + EAU IN/OUT)
  const radiatorGroup = new THREE.Group();
  radiatorGroup.position.set(-0.26, 0.59, -0.14);
  tankGroup.add(radiatorGroup);

  // Cylindrical outer shell (back half open in front so copper tube bundle is clearly visible!)
  const radShellRearGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.145,
      0.145,
      0.56,
      24,
      1,
      true,
      Math.PI * 0.45,
      Math.PI * 1.15,
    ),
  );
  radShellRearGeo.rotateZ(Math.PI / 2);
  radiatorGroup.add(
    makeMesh('oil_cooler_clogging', radShellRearGeo, coolerShellMat),
  );

  // End Water Bonnets (`Boîtes à eau`) on left & right ends
  const radBonnetGeo = trackGeo(
    new THREE.CylinderGeometry(0.155, 0.155, 0.08, 22),
  );
  radBonnetGeo.rotateZ(Math.PI / 2);
  for (const bx of [-0.31, 0.31]) {
    const bonnet = makeMesh(
      'oil_cooler_clogging',
      radBonnetGeo,
      coolerShellMat,
    );
    bonnet.position.set(bx, 0, 0);
    radiatorGroup.add(bonnet);
  }

  // Internal Bundle of 7 Parallel Copper Cooling Tubes (`Faisceau de tubes en cuivre`)
  const copperTubeGeo = trackGeo(
    new THREE.CylinderGeometry(0.016, 0.016, 0.56, 12),
  );
  copperTubeGeo.rotateZ(Math.PI / 2);
  for (const [ty, tz] of [
    [0, 0],
    [0.065, 0.035],
    [-0.065, 0.035],
    [0.065, -0.045],
    [-0.065, -0.045],
    [0, 0.08],
    [0, -0.08],
  ] as const) {
    const cTube = makeMesh(
      'oil_cooler_clogging',
      copperTubeGeo,
      coolerCopperMat,
      false,
    );
    cTube.position.set(0, ty, tz);
    radiatorGroup.add(cTube);
  }

  // 4 Transverse Brass Baffle Discs (`Chicanes`) guiding oil flow across copper tubes
  const baffleGeo = trackGeo(
    new THREE.CylinderGeometry(0.132, 0.132, 0.014, 18),
  );
  baffleGeo.rotateZ(Math.PI / 2);
  for (const bx of [-0.18, -0.06, 0.06, 0.18]) {
    const baffle = makeMesh(
      'oil_cooler_clogging',
      baffleGeo,
      brassMat,
      false,
    );
    baffle.position.set(bx, 0, 0);
    radiatorGroup.add(baffle);
  }

  // Water IN (Blue 90° pipe entering lower front left bonnet) & Water OUT (Cyan 90° pipe exiting upper front right bonnet)
  make90PipeToGroup(
    radiatorGroup,
    'oil_cooler_clogging',
    [
      { x: -0.31, y: -0.06, z: 0.12 },
      { x: -0.31, y: -0.06, z: 0.34 },
      { x: -0.46, y: -0.06, z: 0.34 },
    ],
    0.024,
    waterInBlueMat,
    0.04,
  );
  make90PipeToGroup(
    radiatorGroup,
    'oil_cooler_clogging',
    [
      { x: 0.31, y: 0.06, z: 0.12 },
      { x: 0.31, y: 0.06, z: 0.34 },
      { x: 0.12, y: 0.06, z: 0.34 },
    ],
    0.024,
    waterOutCyanMat,
    0.04,
  );

  // 4C. Mechanical Return Filter with Cutaway Window showing:
  //     (1) Pleated Filter Cartridge,
  //     (2) Internal Rubber Bladder/Tube (`الكيس / الأنبوب المطاطي الداخلي`) that inflates when choked,
  //     (3) Internal Mechanical `Fin de course` Switch inside the filter head depressed by the bladder!
  const filterGroup = new THREE.Group();
  filterGroup.position.set(0.4, 0.62, -0.14);
  tankGroup.add(filterGroup);

  // Rear half of Filter Canister (open in front so internal cartridge, rubber bladder & Fin de course are visible!)
  const filterRearShellGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.145,
      0.145,
      0.38,
      24,
      1,
      true,
      Math.PI * 0.45,
      Math.PI * 1.15,
    ),
  );
  filterGroup.add(
    makeMesh('oil_cooler_clogging', filterRearShellGeo, filterBodyMat),
  );

  // Filter Top Cast Head housing the internal Fin de course
  const filterHead = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.CylinderGeometry(0.16, 0.15, 0.12, 22)),
    filterBodyMat,
  );
  filterHead.position.set(0, 0.22, 0);
  filterGroup.add(filterHead);

  // Pleated Yellow Filter Cartridge inside lower half of canister (`Cartouche filtrante`)
  const pleatCartridge = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.22, 16)),
    filterPleatMat,
    false,
  );
  pleatCartridge.position.set(0, -0.06, 0);
  filterGroup.add(pleatCartridge);

  // Internal Elastomeric Rubber Bladder / Tube (`الكيس/الأنبوب المطاطي الداخلي`) above cartridge:
  // When filter chokes, back-pressure inflates this rubber bladder upward & outward to press the internal Fin de course!
  const filterInternalBladder = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.CapsuleGeometry(0.055, 0.065, 10, 18)),
    filterInternalBladderMat,
    false,
  );
  filterInternalBladder.position.set(0, 0.095, 0.02);
  filterGroup.add(filterInternalBladder);

  // Internal Mechanical `Fin de course` Micro-Switch mounted inside the filter top head right above the rubber bladder!
  const internalFcBody = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.BoxGeometry(0.11, 0.065, 0.075)),
    soldoBlackMat,
    false,
  );
  internalFcBody.position.set(0, 0.21, 0.04);
  filterGroup.add(internalFcBody);

  const internalFcLeverPivot = new THREE.Group();
  internalFcLeverPivot.position.set(-0.045, 0.17, 0.04);
  filterGroup.add(internalFcLeverPivot);
  const internalFcLever = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.BoxGeometry(0.095, 0.014, 0.025)),
    sgChromeBoltMat,
    false,
  );
  internalFcLever.position.set(0.045, 0, 0);
  internalFcLeverPivot.add(internalFcLever);

  // Top Mechanical Pop-up Indicator Pin connected to the internal Fin de course
  const cloggingPopPin = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.1, 14)),
    cloggingPinMat,
    false,
  );
  cloggingPopPin.position.set(0, 0.3, 0);
  filterGroup.add(cloggingPopPin);

  // =========================================================================
  // 5. RIGHT-REAR STATION (X = +1.88, Y = 0.58, Z = -0.08): TEST HYDRAULIC CYLINDER
  //    WITH TOP BRASS `PURGEUR D'AIR` & AIR-BUBBLE `BROUTAGE` DEMO
  // =========================================================================
  const testCylGroup = new THREE.Group();
  testCylGroup.position.set(1.88, 0.58, -0.08);
  rootGroup.add(testCylGroup);

  const testCylBarrelGeo = trackGeo(
    new THREE.CylinderGeometry(0.14, 0.14, 0.72, 20),
  );
  testCylBarrelGeo.rotateZ(Math.PI / 2);
  testCylGroup.add(
    makeMesh('cylinder_air_bleeder', testCylBarrelGeo, cylBodyMat),
  );

  const testRodGeo = trackGeo(
    new THREE.CylinderGeometry(0.058, 0.058, 0.62, 16),
  );
  testRodGeo.rotateZ(Math.PI / 2);
  const testPistonRod = makeMesh(
    'cylinder_air_bleeder',
    testRodGeo,
    rotorChromeMat,
  );
  testPistonRod.position.set(0.36, 0, 0);
  testCylGroup.add(testPistonRod);

  const bleederHex = makeMesh(
    'cylinder_air_bleeder',
    trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 6)),
    bleederBrassMat,
    false,
  );
  bleederHex.position.set(-0.22, 0.19, 0);
  testCylGroup.add(bleederHex);

  const bleederNipple = makeMesh(
    'cylinder_air_bleeder',
    trackGeo(new THREE.ConeGeometry(0.028, 0.08, 12)),
    bleederBrassMat,
    false,
  );
  bleederNipple.position.set(-0.22, 0.28, 0);
  testCylGroup.add(bleederNipple);

  const airBubblesGroup = new THREE.Group();
  airBubblesGroup.position.set(-0.22, 0.34, 0);
  testCylGroup.add(airBubblesGroup);
  const bubbleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.75,
    }),
  );
  for (const [bx, by, br] of [
    [-0.04, 0.02, 0.032],
    [0.03, 0.07, 0.026],
    [0.0, 0.13, 0.038],
  ] as const) {
    const b = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(br, 10, 8)),
      bubbleMat,
    );
    b.position.set(bx, by, 0);
    airBubblesGroup.add(b);
  }

  // =========================================================================
  // 6. BALANCED, PROFESSIONAL 90° HORIZONTAL & VERTICAL PIPING HARNESS
  //    - PIPE 1 (Suction Line): Tank Low Suction Port -> SFERALOCK Ball Valve -> Vane Pump 4-Bolt SAE Side Flange
  //    - PIPE 2 (High-Pressure Discharge): Vane Pump Top Discharge Port -> Limiteur de pression -> N2 Accumulator & Cylinder
  //    - PIPE 3 (Return & Cooling Loop): Limiteur Return -> Radiator HUILE IN -> Radiator HUILE OUT -> Filter -> Tank
  // =========================================================================
  const pipingGroup = new THREE.Group();
  rootGroup.add(pipingGroup);

  // 6A. Suction Pipe from Tank (x = 0.80, y = 0.44, z = 0.46) -> SFERALOCK Valve (x = 0.24) -> 90° elbow into Pump SAE Side Flange (x = -0.51, y = 0.44, z = 0.465)!
  make90PipeToGroup(
    pipingGroup,
    'suction_ball_valve',
    [
      { x: 0.8, y: 0.22, z: 0.46 },
      { x: 0.62, y: 0.22, z: 0.46 },
      { x: 0.62, y: 0.44, z: 0.46 },
      { x: 0.38, y: 0.44, z: 0.46 },
    ],
    0.042,
    pipeSuctionMat,
    0.05,
  );
  make90PipeToGroup(
    pipingGroup,
    'suction_ball_valve',
    [
      { x: 0.1, y: 0.44, z: 0.46 },
      { x: -0.51, y: 0.44, z: 0.46 },
    ],
    0.042,
    pipeSuctionMat,
    0.05,
  );

  // Green Stauff pipe clamps supporting the horizontal suction pipe
  for (const cx of [-0.18, 0.52]) {
    const clamp = makeMesh(
      'suction_ball_valve',
      trackGeo(new THREE.BoxGeometry(0.06, 0.11, 0.09)),
      stauffGreenMat,
      false,
    );
    clamp.position.set(cx, 0.44, 0.46);
    pipingGroup.add(clamp);
  }

  // 6B. High-Pressure Discharge Pipe rising vertically from Vane Pump Top Boss (-0.51, 0.63, 0.28)
  //     through Limiteur de pression (-0.51, 0.88, 0.28) to overhead 90° Bus (y = 1.08) -> Accumulator Bloc de sécurité & Cylinder
  make90PipeToGroup(
    pipingGroup,
    'vane_pump',
    [
      { x: -0.51, y: 0.62, z: 0.28 },
      { x: -0.51, y: 1.08, z: 0.28 },
      { x: -0.51, y: 1.08, z: -0.82 },
      { x: -1.66, y: 1.08, z: -0.82 },
      { x: -1.66, y: 0.79, z: -0.82 },
    ],
    0.032,
    pipeSteelMat,
    0.06,
  );

  make90PipeToGroup(
    pipingGroup,
    'cylinder_air_bleeder',
    [
      { x: -0.51, y: 1.08, z: -0.25 },
      { x: 1.56, y: 1.08, z: -0.25 },
      { x: 1.56, y: 0.72, z: -0.08 },
    ],
    0.026,
    pipeSteelMat,
    0.055,
  );

  // 6C. Return Oil Pipe (HUILE IN) from Limiteur de pression (-0.40, 0.88, 0.28) -> Radiator Hot Oil Inlet (0.98, 1.16, 0.08)
  make90PipeToGroup(
    pipingGroup,
    'oil_cooler_clogging',
    [
      { x: -0.4, y: 0.88, z: 0.28 },
      { x: -0.15, y: 0.88, z: 0.28 },
      { x: -0.15, y: 1.22, z: 0.28 },
      { x: -0.15, y: 1.22, z: 0.08 },
      { x: 1.02, y: 1.22, z: 0.08 },
      { x: 1.02, y: 1.14, z: 0.08 },
    ],
    0.025,
    pipeSuctionMat,
    0.05,
  );

  // 6D. Cooled Oil Pipe (HUILE OUT) from Radiator Outlet (1.42, 1.14, 0.08) -> Mechanical Return Filter Inlet (1.88, 1.24, 0.08)
  make90PipeToGroup(
    pipingGroup,
    'oil_cooler_clogging',
    [
      { x: 1.42, y: 1.14, z: 0.08 },
      { x: 1.42, y: 1.26, z: 0.08 },
      { x: 1.76, y: 1.26, z: 0.08 },
    ],
    0.025,
    pipeSteelMat,
    0.04,
  );

  // ─── Live Update ───
  const update = (state: HydraulicCentralState) => {
    // 1. Cutaways & Exploded Motor/Coupling/Lanterne/Vane-Pump CAD Transition
    accumCutawayCover.visible = !state.accumCutaway;
    pumpFrontCutawayCover.visible = !state.pumpCutaway;
    tankFrontCutawayCover.visible = !state.tankCutaway;

    if (state.motorExplodedView) {
      motorSubGroup.position.x = -0.66;
      couplingSubGroup.position.x = -0.24;
      lanterneSubGroup.position.x = 0.14;
      pumpSubGroup.position.x = 0.66;
    } else {
      motorSubGroup.position.x = 0;
      couplingSubGroup.position.x = 0.25;
      lanterneSubGroup.position.x = 0.25;
      pumpSubGroup.position.x = 0.66;
    }

    // 2. Accumulator N2 Bladder (`Vessie`) TRUE Inward Concave Indentation + Oil Fill + Anti-extrusion Poppet + Gauge + Purge
    const indentRatio = Math.max(
      0,
      Math.min(0.92, state.accumBladderIndentationPct / 100),
    );
    updateVessieInwardIndentation(indentRatio);

    const oilFrac = state.accumSafetyPurged
      ? 0.02
      : Math.max(0.05, indentRatio * 0.95);
    accumOilFillMesh.visible = oilFrac > 0.04;
    accumOilFillMesh.scale.set(0.25 + 0.75 * oilFrac, 1, 1);
    accumOilFillMesh.position.x = -1.17 + 0.88 * (0.25 + 0.75 * oilFrac);

    const vNorm = state.accumGasVolumePct / 100;
    poppetPivot.position.x = vNorm > 0.95 ? -1.42 : -1.31;
    purgeLeverPivot.rotation.y = state.accumSafetyPurged ? Math.PI * 0.5 : 0;

    const pNorm = Math.max(0, Math.min(1, state.systemPressureBar / 250));
    accNeedlePivot.rotation.z = Math.PI * 0.75 - pNorm * Math.PI * 1.5;

    // 3. Electric Motor + Jaw Coupling + Vane Pump Rotor & 8 Sliding Radial Vanes
    couplingSpinGroup.rotation.x = state.pumpShaftAngleRad;
    vaneRotorGroup.rotation.z = state.pumpShaftAngleRad;
    for (const vm of vaneMeshes) {
      const baseA = (vm.userData.baseAngle as number) + state.pumpShaftAngleRad;
      const cosA = Math.cos(baseA);
      const sinA = Math.sin(baseA);
      const camR = 0.128 * Math.hypot(1.12 * cosA, 0.92 * sinA);
      const vaneCenterR = Math.max(0.072, camR - 0.028);
      const localA = vm.userData.baseAngle as number;
      vm.position.set(
        Math.cos(localA) * vaneCenterR,
        Math.sin(localA) * vaneCenterR,
        0,
      );
      vm.rotation.z = localA - Math.PI / 2;
    }

    // 4. SFERALOCK Suction Ball Valve Lever + SOLDO Rotary Drum (`OPEN` green / `CLOSED` red)
    const openRatio = state.suctionValveOpenPct / 100;
    suctionLeverPivot.rotation.y = (1 - openRatio) * (Math.PI * 0.5);
    // Rotate inner drum so GREEN "OPEN" faces +Z when openRatio = 1, and RED "CLOSED" faces +Z when closed!
    soldoRotaryDrum.rotation.y = -Math.PI * 0.5 + (1 - openRatio) * Math.PI;

    // 5. Oil Tank Level, Authentic SG-127 Sight & Thermometer Column, NO->NC Float Contact
    const lvlFrac = Math.max(0.12, Math.min(1, state.oilLevelPct / 100));
    const oilBodyH = (tankH - 0.1) * lvlFrac;
    tankOilFillMesh.scale.set(1, lvlFrac, 1);
    tankOilFillMesh.position.y = -tankH * 0.5 + 0.04 + oilBodyH * 0.5;

    floatRing.position.y = -0.22 + lvlFrac * 0.42;

    sgOilInner.scale.set(1, lvlFrac, 1);
    sgOilInner.position.y = -0.175 + lvlFrac * 0.175;

    // SG-127 Vertical Red Thermometer Capillary Column (-10..100°C)
    const tNorm = Math.max(0.08, Math.min(1, (state.oilTempC + 10) / 110));
    sgThermoBar.scale.set(1, tNorm, 1);
    sgThermoBar.position.y = -0.14 + tNorm * 0.14;

    // NO -> NC Float Contact Beacon (Green when NO / normal, Red when NC / tripped < 35%)
    const isNcTripped = state.floatContactState === 'NC';
    floatContactLedMat.color.setHex(isNcTripped ? 0xef4444 : 0x22c55e);
    floatContactLedMat.emissive.setHex(isNcTripped ? 0xef4444 : 0x16a34a);
    floatContactLedMat.emissiveIntensity = isNcTripped ? 1.45 : 0.75;

    if (state.cavitationActive) {
      liveTankOilMat.color.setHex(0xfde68a);
      liveTankOilMat.emissive.setHex(0xd97706);
      liveTankOilMat.emissiveIntensity = 0.55;
    } else if (state.highTempWarning) {
      liveTankOilMat.color.setHex(0xf97316);
      liveTankOilMat.emissive.setHex(0xdc2626);
      liveTankOilMat.emissiveIntensity = 0.45;
    } else {
      liveTankOilMat.color.setHex(0xf59e0b);
      liveTankOilMat.emissive.setHex(0x92400e);
      liveTankOilMat.emissiveIntensity = 0.25;
    }

    // 6. Mechanical Filter Internal Rubber Bladder/Tube Inflation + Internal Fin de course Lever + Top Pin
    const infNorm = state.filterBladderInflationPct / 100;
    filterInternalBladder.scale.set(
      0.7 + 0.65 * infNorm,
      0.65 + 0.6 * infNorm,
      0.7 + 0.65 * infNorm,
    );
    filterInternalBladder.position.y = 0.08 + 0.045 * infNorm;
    filterInternalBladderMat.color.setHex(
      state.filterCloggedTripped ? 0xef4444 : 0x991b1b,
    );
    filterInternalBladderMat.emissiveIntensity = state.filterCloggedTripped
      ? 0.75
      : 0.2;

    // Expanding internal rubber bladder physically pushes the internal Fin de course lever upward!
    internalFcLeverPivot.rotation.z = state.filterCloggedTripped ? 0.26 : -0.12;

    cloggingPinMat.color.setHex(
      state.filterCloggedTripped ? 0xef4444 : 0x22c55e,
    );
    cloggingPinMat.emissive.setHex(
      state.filterCloggedTripped ? 0xef4444 : 0x16a34a,
    );
    cloggingPinMat.emissiveIntensity = state.filterCloggedTripped ? 1.5 : 0.65;
    cloggingPopPin.position.y = state.filterCloggedTripped ? 0.34 : 0.28;

    // 7. Test Hydraulic Cylinder + Air Bubbles above Purgeur d'air
    testPistonRod.position.x = 0.22 + state.testCylinderStroke * 0.38;
    airBubblesGroup.visible = state.airInCylindersFault;
  };

  const setHighlight = (
    selectedId: HydraulicCentralPartId | null,
    hoveredId: HydraulicCentralPartId | null,
  ) => {
    for (const part of HYDRAULIC_CENTRAL_PARTS) {
      const entries = partMaterials.get(part.id);
      if (!entries) continue;
      const spec = findHydraulicCentralPartById(part.id);
      const isSel = part.id === selectedId;
      const isHov = part.id === hoveredId;
      for (const { mat, baseEmissive } of entries) {
        if (isSel && spec) {
          mat.emissive.set(spec.accent);
          mat.emissiveIntensity = 0.34;
        } else if (isHov && spec) {
          mat.emissive.set(spec.accent);
          mat.emissiveIntensity = 0.18;
        } else {
          mat.emissive.setHex(baseEmissive);
          mat.emissiveIntensity = baseEmissive !== 0 ? 0.25 : 0;
        }
      }
    }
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
    interactables,
    update,
    setHighlight,
    dispose,
  };
}
