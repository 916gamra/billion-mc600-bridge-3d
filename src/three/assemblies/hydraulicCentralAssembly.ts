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
  ctx.font = 'bold 28px monospace';
  ctx.fillText(line1, 160, 54);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 19px monospace';
  ctx.fillText(line2, 160, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  bag.textures.add(tex);
  return tex;
}

function createPortBadgeTexture(
  bag: Bag,
  maxAniso: number,
  letter: string,
  sub: string,
  bgHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 160, 160);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 148, 148);

  ctx.fillStyle = accentHex;
  ctx.textAlign = 'center';
  ctx.font = 'bold 78px monospace';
  ctx.fillText(letter, 80, 96);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(sub, 80, 136);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  bag.textures.add(tex);
  return tex;
}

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

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(8, 434, 144, 18);
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('SG - 127', 80, 484);

  ctx.font = 'bold 22px monospace';
  ctx.fillText('°C', 36, 44);
  ctx.fillText('°F', 124, 44);

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(74, 54, 12, 370);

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

function createSoldoDrumTexture(
  bag: Bag,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#dc2626';
  ctx.textAlign = 'center';
  ctx.font = 'bold 48px monospace';
  ctx.fillText('OPEN', 128, 82);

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

function createDistributorNameplateTexture(
  bag: Bag,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Top brushed stainless band + lower dark technical data band (HISLO / POOCCA 4WE style)
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 512, 108);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 108, 512, 148);

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 250);

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('DIRECTIONAL VALVE', 256, 46);
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = '#1e3a8a';
  ctx.fillText('4WE6D61/CG24N9 · 1 BOBINE', 256, 84);

  // ISO 1219 4/2 Single-Solenoid + Spring-Return Hydraulic Symbol
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  // Left Spring (M zigzag)
  ctx.beginPath();
  ctx.moveTo(90, 162);
  for (let i = 0; i < 6; i++) {
    ctx.lineTo(100 + i * 8, i % 2 === 0 ? 148 : 176);
  }
  ctx.lineTo(148, 162);
  ctx.stroke();

  // Twin Valve Squares
  ctx.strokeRect(148, 132, 92, 60);
  ctx.strokeRect(240, 132, 92, 60);
  // Left box parallel/blocked arrows (rest position)
  ctx.beginPath();
  ctx.moveTo(172, 192);
  ctx.lineTo(172, 132);
  ctx.moveTo(216, 132);
  ctx.lineTo(216, 192);
  ctx.stroke();
  // Right box crossed arrows (energized coil b)
  ctx.beginPath();
  ctx.moveTo(264, 192);
  ctx.lineTo(308, 132);
  ctx.moveTo(264, 132);
  ctx.lineTo(308, 192);
  ctx.stroke();

  // Right Single Solenoid Actuator Box (b)
  ctx.strokeRect(332, 144, 52, 36);
  ctx.beginPath();
  ctx.moveTo(332, 180);
  ctx.lineTo(384, 144);
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('b', 402, 170);

  // Port letters A B / P T + Pressure rating
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('A    B', 240, 126);
  ctx.fillText('P    T', 240, 214);
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'left';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('315 bar Max', 18, 240);
  ctx.textAlign = 'right';
  ctx.fillText('24V DC · P A B T', 494, 240);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  bag.textures.add(tex);
  return tex;
}

/**
 * Full-Physics 3D BILLION Hydraulic Circuit Workbench:
 *  Tank (HM 46 + Crépine + SG-127 + PT100 + NO->NC) ->
 *  SFERALOCK Suction Ball Valve + SOLDO Fin de course ->
 *  18.5 kW Motor + Jaw Coupling + Conical Lanterne + Vane Pump ->
 *  Bloc de pompe (Limiteur général, Électrovanne mise à vide + Pressostat,
 *                 Cutaway Clapet anti-retour, Filtre haute pression) ->
 *  Tee Split (P):
 *    [Branch 1] -> Bloc de sécurité d'accumulateur (Vanne d'isolement, Vanne de purge,
 *                  Soupape de sécurité plombée w/ lead seal, Manometer) <-> Blue N2 Accumulator
 *    [Branch 2] -> Bloc des distributeurs (Engraved P, T, A, B + Sliding Tiroir + 24V Bobines) ->
 *                  Test Cylinder (Ports A/B + Purgeur d'air) ->
 *  Return Bus (T) -> Water/Oil Radiator (4 pipes) -> Return Filter (Bladder + FC) -> Tank!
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
  const isoBlueMat = registerMat('accum_safety_block', {
    color: 0x0284c7,
    roughness: 0.32,
    metalness: 0.3,
  });
  const plombTagMat = registerMat('accum_safety_block', {
    color: 0xfacc15,
    roughness: 0.4,
    metalness: 0.35,
  });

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

  // Bloc de pompe + Clapet + Filtre HP + Électrovanne mise à vide + Pressostat
  const pumpBlockMat = registerMat('pump_valve_block', {
    color: 0x334155,
    roughness: 0.3,
    metalness: 0.82,
    side: THREE.DoubleSide,
  });
  const hpFilterMat = registerMat('pump_valve_block', {
    color: 0x0f766e,
    roughness: 0.34,
    metalness: 0.65,
  });
  const clapetSeatMat = registerMat('pump_valve_block', {
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.88,
  });
  const unloadLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.2,
      roughness: 0.2,
    }),
  );
  const pressostatLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.2,
      roughness: 0.2,
    }),
  );
  const reliefDumpLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.15,
      roughness: 0.2,
    }),
  );
  const reliefMat = registerMat('pressure_relief_valve', {
    color: 0x475569,
    roughness: 0.34,
    metalness: 0.78,
  });

  // Bloc des distributeurs (CNC Subplate Embase P, T, A, B + Blue 4WE Single-Solenoid Valve)
  const distribBlockMat = registerMat('distributor_block', {
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.86,
    side: THREE.DoubleSide,
  });
  const distribValveBodyMat = registerMat('distributor_block', {
    color: 0x1d4ed8,
    roughness: 0.3,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const distribCoilSilverMat = registerMat('distributor_block', {
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.88,
  });
  const distribBlackCapMat = registerMat('distributor_block', {
    color: 0x111827,
    roughness: 0.42,
    metalness: 0.28,
  });
  const distribClearDinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    }),
  );
  const distribOrangeGlandMat = registerMat('distributor_block', {
    color: 0xea580c,
    roughness: 0.38,
    metalness: 0.12,
  });
  const coilA_LedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.15,
      roughness: 0.2,
    }),
  );

  // SFERALOCK + SOLDO Valve Materials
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
      color: 0x18181b,
      emissive: 0x09090b,
      emissiveIntensity: 0.15,
      roughness: 0.72,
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
  const pipePressureMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.2,
      metalness: 0.92,
    }),
  );
  const pipeSuctionMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.28,
      metalness: 0.84,
    }),
  );
  const pipeReturnMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.3,
      metalness: 0.8,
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
  // 1. REAR STATION (X = -0.25, Y = 0.62, Z = -0.88): HORIZONTAL BLUE N2 ACCUMULATOR
  //    + BLOC DE SÉCURITÉ D'ACCUMULATEUR (3 Valves: Vanne d'isolement,
  //      Vanne de purge, Soupape de sécurité plombée + Manomètre)
  // =========================================================================
  const accumGroup = new THREE.Group();
  accumGroup.name = 'HorizontalBlueN2Accumulator';
  accumGroup.position.set(-0.25, 0.62, -0.88);
  rootGroup.add(accumGroup);

  for (const cx of [-0.85, 0.85]) {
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

  const accumBarrelLen = 2.2;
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
  rightDomeBack.position.set(1.1, 0, 0);
  rightDomeBack.rotation.y = Math.PI;
  accumGroup.add(rightDomeBack);

  const leftDomeBack = makeMesh('n2_accumulator', rearDomeGeo, accumBlueMat);
  leftDomeBack.position.set(-1.1, 0, 0);
  leftDomeBack.rotation.y = Math.PI;
  accumGroup.add(leftDomeBack);

  const frontDomeL = makeMesh('n2_accumulator', rearDomeGeo, accumBlueMat);
  frontDomeL.position.set(-1.1, 0, 0);
  accumCutawayCover.add(frontDomeL);

  const frontDomeR = makeMesh('n2_accumulator', rearDomeGeo, accumBlueMat);
  frontDomeR.position.set(1.1, 0, 0);
  accumCutawayCover.add(frontDomeR);

  const n2StemGeo = trackGeo(
    new THREE.CylinderGeometry(0.055, 0.065, 0.22, 16),
  );
  n2StemGeo.rotateZ(Math.PI / 2);
  const n2Stem = makeMesh('n2_accumulator', n2StemGeo, brassMat);
  n2Stem.position.set(1.42, 0, 0);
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
  n2Plaque.position.set(0.56, 0.41, 0.05);
  accumGroup.add(n2Plaque);

  // Red Hydraulic Oil Chamber occupying the left/outer cavity as N2 bladder indents inward
  const accumOilFillGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.258,
      0.258,
      2.14,
      24,
      1,
      false,
      Math.PI * 0.45,
      Math.PI * 1.1,
    ),
  );
  accumOilFillGeo.rotateZ(Math.PI / 2);
  const accumOilFillMesh = makeMesh(
    'accum_bladder',
    accumOilFillGeo,
    liveAccumOilMat,
    false,
  );
  accumOilFillMesh.position.set(-1.07, 0, -0.02);
  accumGroup.add(accumOilFillMesh);

  // Deformable Parametric Elastomer Bladder (`Vessie`) with TRUE Inward Concave Folding
  const vessieRadialSegs = 28;
  const vessieAxialSegs = 26;
  const vessieTotalLen = 2.18;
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
    const bx = vessiePosAttr.getX(i);
    const by = vessiePosAttr.getY(i);
    const bz = vessiePosAttr.getZ(i);
    const uNorm = (bx + vessieTotalLen * 0.5) / vessieTotalLen;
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
      const u = Math.max(
        0,
        Math.min(1, (bx + vessieTotalLen * 0.5) / vessieTotalLen),
      );
      const r0 = Math.hypot(by, bz);
      const theta = Math.atan2(bz, by);
      const tipProximity = Math.pow(1 - u, 1.45);
      const centerDimple =
        r0 < 0.14 ? (1 - r0 / 0.14) * 0.3 * ind * (1 - u) : 0;
      const newX = bx + ind * 0.88 * tipProximity + centerDimple;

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

  // Soupape Anti-Extrusion Poppet at Left Oil Port
  const poppetPivot = new THREE.Group();
  poppetPivot.position.set(-1.24, 0, 0);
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

  // BLOC DE SÉCURITÉ D'ACCUMULATEUR at (-1.83, 0.62, -0.88) -> local x = -1.58
  // Explicitly features all 3 valves + Manometer + Pedestal:
  //   1. Vanne d'isolement (Blue lever on front)
  //   2. Vanne de purge / décharge (Red lever on top-left -> T drain)
  //   3. Soupape de sécurité plombée (Brass cartridge + Yellow/Red Plombage wire seal on rear/top)
  const safetyBlockGroup = new THREE.Group();
  safetyBlockGroup.position.set(-1.58, 0, 0);
  accumGroup.add(safetyBlockGroup);

  const safetyPedestal = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.BoxGeometry(0.24, 0.44, 0.24)),
    accumSteelMat,
  );
  safetyPedestal.position.set(0, -0.4, 0);
  safetyBlockGroup.add(safetyPedestal);

  safetyBlockGroup.add(
    makeMesh(
      'accum_safety_block',
      trackGeo(new THREE.BoxGeometry(0.42, 0.36, 0.34)),
      blockSteelMat,
    ),
  );

  // (1) Vanne d'isolement (Main Isolation Ball Valve - Blue Handle)
  const isoBody = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 14)).rotateX(Math.PI / 2),
    brassMat,
    false,
  );
  isoBody.position.set(0.09, 0.04, 0.19);
  safetyBlockGroup.add(isoBody);

  const isoLeverPivot = new THREE.Group();
  isoLeverPivot.position.set(0.09, 0.04, 0.24);
  safetyBlockGroup.add(isoLeverPivot);
  const isoLever = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.BoxGeometry(0.24, 0.036, 0.036)),
    isoBlueMat,
    false,
  );
  isoLever.position.set(0.08, 0, 0);
  isoLeverPivot.add(isoLever);

  // (2) Vanne de purge / décharge (Red Handle on top-left -> Tank T)
  const purgeStem = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.1, 12)),
    brassMat,
    false,
  );
  purgeStem.position.set(-0.11, 0.2, 0.08);
  safetyBlockGroup.add(purgeStem);

  const purgeLeverPivot = new THREE.Group();
  purgeLeverPivot.position.set(-0.11, 0.25, 0.08);
  safetyBlockGroup.add(purgeLeverPivot);
  const purgeLever = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.BoxGeometry(0.22, 0.032, 0.038)),
    safetyRedMat,
    false,
  );
  purgeLever.position.set(0.07, 0, 0);
  purgeLeverPivot.add(purgeLever);

  // (3) Soupape de sécurité plombée (Lead-sealed safety relief valve on top-right)
  const soupapeHex = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.18, 6)),
    brassMat,
    false,
  );
  soupapeHex.position.set(0.12, 0.25, -0.06);
  safetyBlockGroup.add(soupapeHex);

  const plombSealTag = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 12)).rotateX(Math.PI / 2),
    plombTagMat,
    false,
  );
  plombSealTag.position.set(0.18, 0.28, -0.02);
  safetyBlockGroup.add(plombSealTag);

  const plombWire = makeMesh(
    'accum_safety_block',
    trackGeo(new THREE.TorusGeometry(0.045, 0.006, 6, 14)),
    safetyRedMat,
    false,
  );
  plombWire.position.set(0.14, 0.27, -0.04);
  safetyBlockGroup.add(plombWire);

  // Accumulator Pressure Manometer directly on Bloc de sécurité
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
  accGaugeBezel.position.set(-0.08, 0.04, 0.19);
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
  accDialFace.position.set(-0.08, 0.04, 0.222);
  safetyBlockGroup.add(accDialFace);

  const accNeedlePivot = new THREE.Group();
  accNeedlePivot.position.set(-0.08, 0.04, 0.228);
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
  // 2. FRONT-LEFT STATION (-1.32, 0.44, +0.28):
  //    18.5 kW FINNED MOTOR (w/ B35 Flange & Visible Cooling Fan) +
  //    JAW COUPLING + CORRECTLY TAPERED CONICAL LANTERNE +
  //    POOCCA-STYLE VANE PUMP (Coaxial X-Axis Cutaway + 4-Bolt SAE Ports)
  // =========================================================================
  const powerUnitRoot = new THREE.Group();
  powerUnitRoot.position.set(-1.32, 0.44, 0.28);
  rootGroup.add(powerUnitRoot);

  const motorSubGroup = new THREE.Group();
  powerUnitRoot.add(motorSubGroup);

  // Stator barrel (x ∈ [-0.54, +0.02])
  const statorGeo = trackGeo(
    new THREE.CylinderGeometry(0.236, 0.236, 0.56, 28),
  );
  statorGeo.rotateZ(Math.PI / 2);
  const statorMesh = makeMesh(
    'electric_motor_coupling',
    statorGeo,
    motorAlumMat,
  );
  statorMesh.position.set(-0.26, 0, 0);
  motorSubGroup.add(statorMesh);

  // Radial longitudinal cooling fins around stator (skipping terminal box & feet sectors)
  const finBladeGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.04, 0.011));
  for (let f = 0; f < 22; f++) {
    const a = (f / 22) * Math.PI * 2;
    const ny = Math.cos(a);
    const nz = Math.sin(a);
    if (ny > 0.82 && Math.abs(nz) < 0.45) continue; // clear terminal box
    if (ny < -0.78) continue; // clear B3 feet
    const fin = makeMesh(
      'electric_motor_coupling',
      finBladeGeo,
      motorAlumMat,
      false,
    );
    fin.position.set(-0.26, ny * 0.252, nz * 0.252);
    fin.rotation.x = a;
    motorSubGroup.add(fin);
  }

  // Rear Fan Cowl (`Capot ventilateur`) — properly tapered inward toward rear (-X) with open rear grille!
  const cowlProfile = [
    new THREE.Vector2(0.185, -0.115), // rear ventilated opening lip (-X)
    new THREE.Vector2(0.238, -0.105), // rear chamfered shoulder
    new THREE.Vector2(0.268, -0.055), // outer cowl radius
    new THREE.Vector2(0.268, 0.11), // meets stator rear (+X)
    new THREE.Vector2(0.236, 0.11),
  ];
  const rearCowlGeo = trackGeo(
    new THREE.LatheGeometry(cowlProfile, 28).rotateZ(-Math.PI / 2),
  );
  // Open front-top arc slightly on cowl or leave rear mesh open so fan blades are always visible!
  const rearCowl = makeMesh(
    'electric_motor_coupling',
    rearCowlGeo,
    motorAlumMat,
  );
  rearCowl.position.set(-0.65, 0, 0);
  motorSubGroup.add(rearCowl);

  // Rear cowl protective grille bars (leaves fan clearly visible spinning inside)
  const grillRing = makeMesh(
    'electric_motor_coupling',
    trackGeo(new THREE.TorusGeometry(0.11, 0.008, 8, 22)).rotateY(Math.PI / 2),
    motorFlangeMat,
    false,
  );
  grillRing.position.set(-0.765, 0, 0);
  motorSubGroup.add(grillRing);
  const grillBarGeo = trackGeo(new THREE.BoxGeometry(0.01, 0.37, 0.012));
  for (let g = 0; g < 3; g++) {
    const bar = makeMesh(
      'electric_motor_coupling',
      grillBarGeo,
      motorFlangeMat,
      false,
    );
    bar.position.set(-0.765, 0, 0);
    bar.rotation.x = (g / 3) * Math.PI;
    motorSubGroup.add(bar);
  }

  // Visible 6-Blade Motor Cooling Fan (`Ventilateur`) at x = -0.66 rotating coaxially with shaft!
  const motorFanSpinGroup = new THREE.Group();
  motorFanSpinGroup.position.set(-0.66, 0, 0);
  motorSubGroup.add(motorFanSpinGroup);

  const fanHubGeo = trackGeo(
    new THREE.CylinderGeometry(0.068, 0.068, 0.075, 18),
  );
  fanHubGeo.rotateZ(Math.PI / 2);
  motorFanSpinGroup.add(
    makeMesh('electric_motor_coupling', fanHubGeo, pumpMachinedPadMat, false),
  );

  const motorFanBladeGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.145, 0.014));
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.x = a;
    const blade = makeMesh(
      'electric_motor_coupling',
      motorFanBladeGeo,
      b === 0 ? safetyRedMat : pumpMachinedPadMat,
      false,
    );
    blade.position.set(0, 0.135, 0);
    blade.rotation.y = 0.42; // aerodynamic pitch angle
    bladeHolder.add(blade);
    motorFanSpinGroup.add(bladeHolder);
  }

  // Twin B3 Mounting Feet resting flush on bench (y = -0.44 -> world y = 0.00)
  for (const fz of [-0.205, 0.205]) {
    const footLeg = makeMesh(
      'electric_motor_coupling',
      trackGeo(new THREE.BoxGeometry(0.46, 0.15, 0.11)),
      motorAlumMat,
    );
    footLeg.position.set(-0.26, -0.325, fz);
    motorSubGroup.add(footLeg);

    const footPad = makeMesh(
      'electric_motor_coupling',
      trackGeo(new THREE.BoxGeometry(0.54, 0.04, 0.16)),
      motorFlangeMat,
    );
    footPad.position.set(-0.26, -0.42, fz);
    motorSubGroup.add(footPad);
  }

  // Top Terminal Box (`Boîte à bornes`) + Beveled Lid + M25 Cable Gland
  const termNeck = makeMesh(
    'electric_motor_coupling',
    trackGeo(new THREE.BoxGeometry(0.22, 0.06, 0.2)),
    motorAlumMat,
  );
  termNeck.position.set(-0.18, 0.25, 0);
  motorSubGroup.add(termNeck);

  const termBox = makeMesh(
    'electric_motor_coupling',
    trackGeo(new THREE.BoxGeometry(0.26, 0.12, 0.24)),
    motorAlumMat,
  );
  termBox.position.set(-0.18, 0.33, 0);
  motorSubGroup.add(termBox);

  const termLid = makeMesh(
    'electric_motor_coupling',
    trackGeo(new THREE.BoxGeometry(0.28, 0.028, 0.26)),
    motorFlangeMat,
    false,
  );
  termLid.position.set(-0.18, 0.404, 0);
  motorSubGroup.add(termLid);

  const termGlandGeo = trackGeo(
    new THREE.CylinderGeometry(0.028, 0.028, 0.075, 12),
  ).rotateX(Math.PI / 2);
  const termGland = makeMesh(
    'electric_motor_coupling',
    termGlandGeo,
    soldoBlackMat,
    false,
  );
  termGland.position.set(-0.18, 0.33, 0.15);
  motorSubGroup.add(termGland);

  // Forged lifting lugs (MS803 CAD style)
  for (const lx of [-0.44, -0.06]) {
    const lug = makeMesh(
      'electric_motor_coupling',
      trackGeo(new THREE.BoxGeometry(0.055, 0.065, 0.045)),
      motorAlumMat,
      false,
    );
    lug.position.set(lx, 0.255, 0.14);
    motorSubGroup.add(lug);
  }

  // Large Circular B35 Front Flange on Motor (+X end, facing Lanterne)
  const b35FlangeGeo = trackGeo(
    new THREE.CylinderGeometry(0.34, 0.34, 0.042, 32),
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
    new THREE.CylinderGeometry(0.215, 0.215, 0.026, 26),
  );
  b35SpigotGeo.rotateZ(Math.PI / 2);
  const b35Spigot = makeMesh(
    'electric_motor_coupling',
    b35SpigotGeo,
    motorAlumMat,
    false,
  );
  b35Spigot.position.set(0.07, 0, 0);
  motorSubGroup.add(b35Spigot);

  // Spinning Keyed Motor Drive Shaft
  const motorShaftSpinGroup = new THREE.Group();
  motorShaftSpinGroup.position.set(0.155, 0, 0);
  motorSubGroup.add(motorShaftSpinGroup);

  const motorShaftGeo = trackGeo(
    new THREE.CylinderGeometry(0.04, 0.04, 0.2, 18),
  );
  motorShaftGeo.rotateZ(Math.PI / 2);
  motorShaftSpinGroup.add(
    makeMesh('electric_motor_coupling', motorShaftGeo, rotorChromeMat, false),
  );
  const motorShaftKey = makeMesh(
    'electric_motor_coupling',
    trackGeo(new THREE.BoxGeometry(0.14, 0.016, 0.014)),
    brassMat,
    false,
  );
  motorShaftKey.position.set(0.02, 0.042, 0);
  motorShaftSpinGroup.add(motorShaftKey);

  // Jaw Coupling Sub-Assembly (`Accouplement à mâchoires` w/ Red Polyurethane Star Spider)
  const couplingSubGroup = new THREE.Group();
  couplingSubGroup.position.set(0.25, 0, 0);
  powerUnitRoot.add(couplingSubGroup);

  const couplingSpinGroup = new THREE.Group();
  couplingSubGroup.add(couplingSpinGroup);

  const halfHubGeo = trackGeo(
    new THREE.CylinderGeometry(0.088, 0.088, 0.072, 22),
  );
  halfHubGeo.rotateZ(Math.PI / 2);
  const leftCouplingHub = makeMesh(
    'electric_motor_coupling',
    halfHubGeo,
    couplingHubMat,
    false,
  );
  leftCouplingHub.position.set(-0.058, 0, 0);
  couplingSpinGroup.add(leftCouplingHub);

  const rightCouplingHub = makeMesh(
    'electric_motor_coupling',
    halfHubGeo,
    couplingHubMat,
    false,
  );
  rightCouplingHub.position.set(0.058, 0, 0);
  couplingSpinGroup.add(rightCouplingHub);

  const spiderDiskGeo = trackGeo(
    new THREE.CylinderGeometry(0.09, 0.09, 0.046, 12),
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
    toothR.position.set(
      0.015,
      Math.cos(a + 1.05) * 0.062,
      Math.sin(a + 1.05) * 0.062,
    );
    toothR.rotation.x = a + 1.05;
    couplingSpinGroup.add(toothR);
  }

  // Conical Lanterne Sub-Assembly (LARGE circular B35 flange at -X Motor side -> TAPERS DOWN to SMALL 2-bolt diamond flange at +X Pump side!)
  const lanterneSubGroup = new THREE.Group();
  lanterneSubGroup.position.set(0.25, 0, 0);
  powerUnitRoot.add(lanterneSubGroup);

  const lanterneRearRingGeo = trackGeo(
    new THREE.CylinderGeometry(0.34, 0.34, 0.034, 32),
  );
  lanterneRearRingGeo.rotateZ(Math.PI / 2);
  const lanterneRearRing = makeMesh(
    'electric_motor_coupling',
    lanterneRearRingGeo,
    lanterneSilverMat,
  );
  lanterneRearRing.position.set(-0.168, 0, 0);
  lanterneSubGroup.add(lanterneRearRing);

  // 4 mounting bolts around B35 ring
  const b35BoltGeo = trackGeo(
    new THREE.CylinderGeometry(0.016, 0.016, 0.05, 8).rotateZ(Math.PI / 2),
  );
  for (const [by, bz] of [
    [0.29, 0],
    [-0.29, 0],
    [0, 0.29],
    [0, -0.29],
  ] as const) {
    const b = makeMesh('electric_motor_coupling', b35BoltGeo, darkBoltMat, false);
    b.position.set(-0.175, by, bz);
    lanterneSubGroup.add(b);
  }

  // CRITICAL ORIENTATION: rotateZ(-Math.PI/2) maps +Y (radiusTop = 0.135) -> +X (Pump) and -Y (radiusBottom = 0.275) -> -X (Motor)!
  // Open inspection window spans theta ∈ [-0.26π, +0.26π] facing +Z so spinning jaw coupling is clearly visible!
  const lanterneConeGeo = trackGeo(
    new THREE.CylinderGeometry(
      0.135,
      0.275,
      0.32,
      30,
      1,
      true,
      Math.PI * 0.26,
      Math.PI * 1.48,
    ),
  );
  lanterneConeGeo.rotateZ(-Math.PI / 2);
  lanterneSubGroup.add(
    makeMesh('electric_motor_coupling', lanterneConeGeo, lanterneSilverMat),
  );

  // Extruded 2-Bolt Diamond/Oval SAE-A Pump Mounting Flange at +X end of Lanterne (with true center pilot bore!)
  const diamondFlangeShape = new THREE.Shape();
  diamondFlangeShape.moveTo(-0.175, -0.025);
  diamondFlangeShape.quadraticCurveTo(-0.195, 0, -0.175, 0.025);
  diamondFlangeShape.lineTo(-0.07, 0.115);
  diamondFlangeShape.quadraticCurveTo(0, 0.132, 0.07, 0.115);
  diamondFlangeShape.lineTo(0.175, 0.025);
  diamondFlangeShape.quadraticCurveTo(0.195, 0, 0.175, -0.025);
  diamondFlangeShape.lineTo(0.07, -0.115);
  diamondFlangeShape.quadraticCurveTo(0, -0.132, -0.07, -0.115);
  diamondFlangeShape.closePath();
  const pilotHole = new THREE.Path();
  pilotHole.absarc(0, 0, 0.095, 0, Math.PI * 2, true);
  diamondFlangeShape.holes.push(pilotHole);

  const lanterneFrontFlangeGeo = trackGeo(
    new THREE.ExtrudeGeometry(diamondFlangeShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  lanterneFrontFlangeGeo.rotateY(Math.PI / 2);
  const lanterneFrontFlange = makeMesh(
    'electric_motor_coupling',
    lanterneFrontFlangeGeo,
    motorFlangeMat,
  );
  lanterneFrontFlange.position.set(0.152, 0, 0);
  lanterneSubGroup.add(lanterneFrontFlange);

  // =========================================================================
  // VANE PUMP SUB-ASSEMBLY (Authentic POOCCA PV2R1 / ATOS PFE-31 Balanced Double-Acting)
  //   - Front (-X): Keyed input shaft + pilot spigot (Ø82.55) + 2-bolt diamond flange + visible ball bearing
  //   - Body: Rounded-shoulder dark cast-iron housing (`x ∈ [-0.16, +0.13]`)
  //   - TOP (+Y): TWO machined 4-bolt SAE rectangular pads side-by-side:
  //       • REAR (+X): LARGER 4-bolt SAE Suction pad (`ENTRADA Ø28`, world -0.595, 0.62, 0.28)
  //       • FRONT (-X): SMALLER 4-bolt SAE Discharge pad (`SALIDA Ø15`, world -0.745, 0.62, 0.28)
  //   - Side (-Z): Integrated Section Y-Y pilot/relief cartridge valve
  //   - Rear (+X): Removable cover with 4 heavy corner CHC Allen bolts + blue POOCCA PV2R1 nameplate
  //   - Internal Cartridge (`Cartouche` — slides out in 15-min maintenance mode!):
  //       Balanced Elliptical (Bi-lobed) Cam Ring + 10 Sliding Brass Vanes + Balanced Bronze Pressure Plates
  //       + 2 opposite Blue Suction crescents + 2 opposite Red Discharge crescents!
  // =========================================================================
  const pumpSubGroup = new THREE.Group();
  pumpSubGroup.position.set(0.66, 0, 0);
  powerUnitRoot.add(pumpSubGroup);

  // Spinning Pump Input Shaft + Key (engaged into right Coupling hub)
  const pumpShaftSpinGroup = new THREE.Group();
  pumpShaftSpinGroup.position.set(-0.24, 0, 0);
  pumpSubGroup.add(pumpShaftSpinGroup);

  const pumpShaftGeo = trackGeo(
    new THREE.CylinderGeometry(0.036, 0.036, 0.22, 16),
  );
  pumpShaftGeo.rotateZ(Math.PI / 2);
  pumpShaftSpinGroup.add(
    makeMesh('vane_pump', pumpShaftGeo, rotorChromeMat, false),
  );
  const pumpShaftKey = makeMesh(
    'vane_pump',
    trackGeo(new THREE.BoxGeometry(0.11, 0.014, 0.012)),
    brassMat,
    false,
  );
  pumpShaftKey.position.set(-0.02, 0.038, 0);
  pumpShaftSpinGroup.add(pumpShaftKey);

  // Front Pilot Spigot (Ø82.55 machined steel) + 2-Bolt Diamond Flange on Pump (-X, bolting flush to Lanterne)
  const pumpPilotSpigotGeo = trackGeo(
    new THREE.CylinderGeometry(0.095, 0.095, 0.044, 24),
  ).rotateZ(Math.PI / 2);
  const pumpPilotSpigot = makeMesh(
    'vane_pump',
    pumpPilotSpigotGeo,
    pumpMachinedPadMat,
    false,
  );
  pumpPilotSpigot.position.set(-0.215, 0, 0);
  pumpSubGroup.add(pumpPilotSpigot);

  const pumpDiamondShape = new THREE.Shape();
  pumpDiamondShape.moveTo(-0.18, -0.025);
  pumpDiamondShape.quadraticCurveTo(-0.2, 0, -0.18, 0.025);
  pumpDiamondShape.lineTo(-0.072, 0.118);
  pumpDiamondShape.quadraticCurveTo(0, 0.135, 0.072, 0.118);
  pumpDiamondShape.lineTo(0.18, 0.025);
  pumpDiamondShape.quadraticCurveTo(0.2, 0, 0.18, -0.025);
  pumpDiamondShape.lineTo(0.072, -0.118);
  pumpDiamondShape.quadraticCurveTo(0, -0.135, -0.072, -0.118);
  pumpDiamondShape.closePath();

  const pumpFrontFlangeGeo = trackGeo(
    new THREE.ExtrudeGeometry(pumpDiamondShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    }),
  );
  pumpFrontFlangeGeo.rotateY(Math.PI / 2);
  const pumpFrontFlange = makeMesh(
    'vane_pump',
    pumpFrontFlangeGeo,
    pumpCastMat,
  );
  pumpFrontFlange.position.set(-0.205, 0, 0);
  pumpSubGroup.add(pumpFrontFlange);

  const chcBoltGeo = trackGeo(
    new THREE.CylinderGeometry(0.021, 0.021, 0.046, 12),
  );
  chcBoltGeo.rotateZ(Math.PI / 2);
  for (const bz of [-0.15, 0.15]) {
    const bolt = makeMesh('vane_pump', chcBoltGeo, darkBoltMat, false);
    bolt.position.set(-0.22, 0, bz);
    pumpSubGroup.add(bolt);
  }

  // Visible Front Input Ball Bearing (`Roulement à billes`) right behind pilot flange
  const frontBearingRing = makeMesh(
    'vane_pump',
    trackGeo(new THREE.TorusGeometry(0.056, 0.012, 10, 20)).rotateY(Math.PI / 2),
    rotorChromeMat,
    false,
  );
  frontBearingRing.position.set(-0.155, 0, 0);
  pumpSubGroup.add(frontBearingRing);
  for (let bi = 0; bi < 8; bi++) {
    const ba = (bi / 8) * Math.PI * 2;
    const ball = makeMesh(
      'vane_pump',
      trackGeo(new THREE.SphereGeometry(0.011, 8, 8)),
      sgChromeBoltMat,
      false,
    );
    ball.position.set(-0.155, Math.cos(ba) * 0.056, Math.sin(ba) * 0.056);
    pumpSubGroup.add(ball);
  }

  // Helper: Authentic Rounded-Corner Cast-Iron Pump Housing Profile (YZ plane extruded along X)
  const makeRoundedRectShape = (w: number, h: number, r: number) => {
    const s = new THREE.Shape();
    const hw = w * 0.5;
    const hh = h * 0.5;
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return s;
  };

  // Full closed cast-iron housing sleeve (`!state.pumpCutaway`) using real rounded-shoulder ExtrudeGeometry
  const pumpFullHousingShape = makeRoundedRectShape(0.33, 0.34, 0.052);
  const pumpHousingBore = new THREE.Path();
  pumpHousingBore.absarc(0, 0, 0.132, 0, Math.PI * 2, true);
  pumpFullHousingShape.holes.push(pumpHousingBore);

  const pumpFullHousingGeo = trackGeo(
    new THREE.ExtrudeGeometry(pumpFullHousingShape, {
      depth: 0.285,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  pumpFullHousingGeo.rotateY(Math.PI / 2);

  // Permanent rear/bottom cutaway cradle (`state.pumpCutaway === true`): keeps rear -Z wall, top bridge & bottom saddle solid
  const pumpCutawayShellShape = new THREE.Shape();
  pumpCutawayShellShape.moveTo(0.0, -0.17);
  pumpCutawayShellShape.lineTo(0.115, -0.17);
  pumpCutawayShellShape.quadraticCurveTo(0.165, -0.17, 0.165, -0.12);
  pumpCutawayShellShape.lineTo(0.165, 0.12);
  pumpCutawayShellShape.quadraticCurveTo(0.165, 0.17, 0.115, 0.17);
  pumpCutawayShellShape.lineTo(-0.115, 0.17);
  pumpCutawayShellShape.quadraticCurveTo(-0.165, 0.17, -0.165, 0.12);
  pumpCutawayShellShape.lineTo(-0.165, 0.09);
  pumpCutawayShellShape.lineTo(-0.128, 0.09);
  pumpCutawayShellShape.absarc(0, 0, 0.132, Math.PI * 0.78, -Math.PI * 0.5, true);
  pumpCutawayShellShape.closePath();

  const pumpCutawayShellGeo = trackGeo(
    new THREE.ExtrudeGeometry(pumpCutawayShellShape, {
      depth: 0.285,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.007,
      bevelSegments: 2,
    }),
  );
  pumpCutawayShellGeo.rotateY(Math.PI / 2);
  const pumpCutawayShellMesh = makeMesh(
    'vane_pump',
    pumpCutawayShellGeo,
    pumpCastMat,
  );
  pumpCutawayShellMesh.position.set(-0.16, 0, 0);
  pumpSubGroup.add(pumpCutawayShellMesh);

  // Front closed shell (visible ONLY when !state.pumpCutaway)
  const pumpFrontCutawayCover = new THREE.Group();
  pumpSubGroup.add(pumpFrontCutawayCover);
  const pumpFullHousingMesh = makeMesh(
    'vane_pump',
    pumpFullHousingGeo,
    pumpCastMat,
  );
  pumpFullHousingMesh.position.set(-0.16, 0, 0);
  pumpFrontCutawayCover.add(pumpFullHousingMesh);

  // Authentic Blue POOCCA PV2R1 Nameplate Texture for Rear Cover
  const createPooccaPlateTexture = (): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, 244, 116);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('POOCCA · ATOS', 128, 42);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('VANE PUMP PV2R1', 128, 76);
      ctx.fillStyle = '#bfdbfe';
      ctx.font = '18px monospace';
      ctx.fillText('PMax 210 BAR · 10 PALETTES', 128, 108);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = maxAnisotropy;
    bag.textures.add(tex);
    return tex;
  };

  // Removable Rear Cover Assembly (`pumpRearCoverAssembly`): slides out along +X during 15-min Cartridge Maintenance!
  const pumpRearCoverAssembly = new THREE.Group();
  pumpRearCoverAssembly.position.set(0.13, 0, 0);
  pumpSubGroup.add(pumpRearCoverAssembly);

  const pumpRearPlateGeo = trackGeo(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(0.32, 0.33, 0.046), {
      depth: 0.056,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  pumpRearPlateGeo.rotateY(Math.PI / 2);
  const pumpRearCover = makeMesh('vane_pump', pumpRearPlateGeo, pumpCastMat);
  pumpRearCoverAssembly.add(pumpRearCover);

  // 4 Heavy Corner CHC Allen Socket-Head Bolts clamping rear cover (matching POOCCA PV2R1 photo!)
  const rearChcHexPocketGeo = trackGeo(
    new THREE.CylinderGeometry(0.011, 0.011, 0.014, 6),
  ).rotateZ(Math.PI / 2);
  for (const [cy, cz] of [
    [0.118, 0.116],
    [0.118, -0.116],
    [-0.118, 0.116],
    [-0.118, -0.116],
  ] as const) {
    const cornerBolt = makeMesh('vane_pump', chcBoltGeo, darkBoltMat, false);
    cornerBolt.position.set(0.062, cy, cz);
    pumpRearCoverAssembly.add(cornerBolt);

    const pocket = makeMesh(
      'vane_pump',
      rearChcHexPocketGeo,
      sgChromeBoltMat,
      false,
    );
    pocket.position.set(0.084, cy, cz);
    pumpRearCoverAssembly.add(pocket);
  }

  // Blue POOCCA PV2R1 Nameplate riveted on rear face (+X)
  const pooccaPlateMesh = makeMesh(
    'vane_pump',
    trackGeo(new THREE.PlaneGeometry(0.155, 0.082)),
    trackMat(new THREE.MeshBasicMaterial({ map: createPooccaPlateTexture() })),
    false,
  );
  pooccaPlateMesh.rotation.y = Math.PI / 2;
  pooccaPlateMesh.position.set(0.065, 0, 0);
  pumpRearCoverAssembly.add(pooccaPlateMesh);

  // Integrated Side Valve (`Section Y-Y` in Poocca schematic) mounted on -Z back flank
  const sideValveFlange = makeMesh(
    'vane_pump',
    trackGeo(new THREE.BoxGeometry(0.095, 0.105, 0.028)),
    pumpMachinedPadMat,
    false,
  );
  sideValveFlange.position.set(0.04, -0.02, -0.175);
  pumpSubGroup.add(sideValveFlange);
  const sideValveCap = makeMesh(
    'vane_pump',
    trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.055, 6)).rotateX(
      Math.PI / 2,
    ),
    brassMat,
    false,
  );
  sideValveCap.position.set(0.04, -0.02, -0.21);
  pumpSubGroup.add(sideValveCap);

  // =========================================================================
  // DUAL TOP 4-BOLT SAE MACHINED FLANGE PADS (+Y, matching ALL 5 PV2R1 / ATOS / Doosan photos!)
  //   (A) REAR (+X, local x = +0.065, y = +0.18, z = 0 -> world -0.595, 0.62, 0.28):
  //       LARGER 4-bolt SAE Suction pad (`ENTRADA Ø28`)
  //   (B) FRONT (-X, local x = -0.085, y = +0.18, z = 0 -> world -0.745, 0.62, 0.28):
  //       SMALLER 4-bolt SAE Discharge pad (`SALIDA Ø15`)
  // =========================================================================
  const addTopSaePad = (
    localX: number,
    padW: number,
    padD: number,
    boreR: number,
    boltDx: number,
    boltDz: number,
  ) => {
    // Raised cast pedestal + bright machined steel SAE seating pad
    const castRiser = makeMesh(
      'vane_pump',
      trackGeo(new THREE.BoxGeometry(padW + 0.014, 0.024, padD + 0.014)),
      pumpCastMat,
      false,
    );
    castRiser.position.set(localX, 0.168, 0);
    pumpSubGroup.add(castRiser);

    const machinedPad = makeMesh(
      'vane_pump',
      trackGeo(new THREE.BoxGeometry(padW, 0.018, padD)),
      pumpMachinedPadMat,
      false,
    );
    machinedPad.position.set(localX, 0.184, 0);
    pumpSubGroup.add(machinedPad);

    const boreMesh = makeMesh(
      'vane_pump',
      trackGeo(new THREE.CylinderGeometry(boreR, boreR, 0.024, 18)),
      darkBoltMat,
      false,
    );
    boreMesh.position.set(localX, 0.188, 0);
    pumpSubGroup.add(boreMesh);

    const padBoltGeo = trackGeo(
      new THREE.CylinderGeometry(0.011, 0.011, 0.03, 8),
    );
    for (const [bx, bz] of [
      [-boltDx, -boltDz],
      [boltDx, -boltDz],
      [-boltDx, boltDz],
      [boltDx, boltDz],
    ] as const) {
      const b = makeMesh('vane_pump', padBoltGeo, darkBoltMat, false);
      b.position.set(localX + bx, 0.194, bz);
      pumpSubGroup.add(b);
    }
  };

  // (A) Rear LARGE 4-Bolt SAE Suction Pad (`ENTRADA Ø28`)
  addTopSaePad(0.065, 0.128, 0.176, 0.044, 0.042, 0.064);
  // (B) Front SMALL 4-Bolt SAE Discharge Pad (`SALIDA Ø15`)
  addTopSaePad(-0.085, 0.096, 0.132, 0.028, 0.032, 0.044);

  // =========================================================================
  // COAXIAL BALANCED ELLIPTICAL 10-VANE CARTRIDGE (`Cartouche` — slides out along +X in maintenance mode!)
  //   • Exact analytical bi-lobed ellipse: semi-major `camSemiMajor = 0.122`, semi-minor `camSemiMinor = 0.095`
  //   • 2 opposite Blue Suction crescents + 2 opposite Red Discharge crescents (true hydraulic balance!)
  //   • Front & rear bronze balanced side pressure plates (`Platos equilibrados`)
  //   • 10 radial sliding brass vanes kissing the exact ellipse wall `r(θ)` every frame!
  // =========================================================================
  const internalCartridgeGroup = new THREE.Group();
  internalCartridgeGroup.position.set(0.0, 0, 0);
  pumpSubGroup.add(internalCartridgeGroup);

  const camSemiMajor = 0.122;
  const camSemiMinor = 0.095;
  const camEllipseTilt = Math.PI * 0.25;

  // Real 3D extruded elliptical cam ring (`Anneau de came elliptique`)
  const camOuterShape = new THREE.Shape();
  camOuterShape.absarc(0, 0, 0.132, 0, Math.PI * 2, false);
  const camInnerEllipse = new THREE.Path();
  camInnerEllipse.absellipse(
    0,
    0,
    camSemiMajor,
    camSemiMinor,
    0,
    Math.PI * 2,
    true,
    camEllipseTilt,
  );
  camOuterShape.holes.push(camInnerEllipse);

  const camRingGeo = trackGeo(
    new THREE.ExtrudeGeometry(camOuterShape, {
      depth: 0.115,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
      curveSegments: 32,
    }),
  );
  camRingGeo.rotateY(Math.PI / 2);
  const camRing = makeMesh('vane_pump', camRingGeo, rotorChromeMat, false);
  camRing.position.set(-0.06, 0, 0);
  internalCartridgeGroup.add(camRing);

  // Balanced bronze side pressure plates (`Platos equilibrados` — front & rear of cartridge)
  const pressurePlateGeo = trackGeo(
    new THREE.CylinderGeometry(0.126, 0.126, 0.016, 28),
  ).rotateZ(Math.PI / 2);
  const frontPressurePlate = makeMesh(
    'vane_pump',
    pressurePlateGeo,
    brassMat,
    false,
  );
  frontPressurePlate.position.set(-0.078, 0, 0);
  internalCartridgeGroup.add(frontPressurePlate);

  const rearPressurePlate = makeMesh(
    'vane_pump',
    trackGeo(new THREE.RingGeometry(0.068, 0.126, 28)).rotateY(Math.PI / 2),
    brassMat,
    false,
  );
  rearPressurePlate.position.set(0.064, 0, 0);
  internalCartridgeGroup.add(rearPressurePlate);

  // 2 Opposite Blue Suction Crescents (`ENTRADA`) + 2 Opposite Red Discharge Crescents (`SALIDA`)
  const addBalancedCrescent = (
    startA: number,
    spanA: number,
    mat: THREE.Material,
  ) => {
    const g = trackGeo(
      new THREE.RingGeometry(0.074, 0.116, 18, 1, startA, spanA),
    );
    g.rotateY(Math.PI / 2);
    const m = makeMesh('vane_pump', g, mat, false);
    m.position.set(0.056, 0, 0);
    internalCartridgeGroup.add(m);
  };
  // Suction expanding lobes (2 opposite quadrants)
  addBalancedCrescent(Math.PI * 0.05, Math.PI * 0.4, suctionBlueOilMat);
  addBalancedCrescent(Math.PI * 1.05, Math.PI * 0.4, suctionBlueOilMat);
  // Discharge compressing lobes (2 opposite quadrants)
  addBalancedCrescent(Math.PI * 0.55, Math.PI * 0.4, pressureRedOilMat);
  addBalancedCrescent(Math.PI * 1.55, Math.PI * 0.4, pressureRedOilMat);

  // Coaxial Slotted Rotor + 10 Radial Sliding Brass Vanes (`Section X-X`)
  const vaneRotorGroup = new THREE.Group();
  vaneRotorGroup.position.set(0.0, 0, 0);
  internalCartridgeGroup.add(vaneRotorGroup);

  const rotorCylGeo = trackGeo(
    new THREE.CylinderGeometry(0.074, 0.074, 0.108, 24),
  );
  rotorCylGeo.rotateZ(Math.PI / 2);
  vaneRotorGroup.add(
    makeMesh('vane_pump', rotorCylGeo, rotorChromeMat, false),
  );

  // Central splined drive shaft journal inside rotor
  const rotorSplineCore = makeMesh(
    'vane_pump',
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.132, 12)).rotateZ(
      Math.PI / 2,
    ),
    darkBoltMat,
    false,
  );
  vaneRotorGroup.add(rotorSplineCore);

  const vaneMeshes: THREE.Mesh[] = [];
  const vaneLen = 0.048;
  const vaneGeo = trackGeo(new THREE.BoxGeometry(0.102, vaneLen, 0.0085));
  for (let v = 0; v < 10; v++) {
    const a = (v / 10) * Math.PI * 2;
    const vm = makeMesh('vane_pump', vaneGeo, brassMat, false);
    vm.userData.baseAngle = a;
    vaneRotorGroup.add(vm);
    vaneMeshes.push(vm);
  }

  // =========================================================================
  // 2E. BLOC DE POMPE (-0.64, 0.94, 0.14):
  //     (1) Limiteur de pression général (left side -> Tank T)
  //     (2) Électrovanne de mise à vide + Pressostat (front face)
  //     (3) Cutaway Clapet anti-retour (inline spring + moving poppet cone)
  //     (4) Filtre haute pression (vertical steel HP canister -> Tee P)
  //     (5) Pump Header Manometer (POMPE P0)
  // =========================================================================
  const blocDePompeGroup = new THREE.Group();
  blocDePompeGroup.name = 'BlocDePompe';
  blocDePompeGroup.position.set(-0.64, 0.94, 0.14);
  rootGroup.add(blocDePompeGroup);

  const blocBase = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.BoxGeometry(0.68, 0.26, 0.24)),
    pumpBlockMat,
  );
  blocDePompeGroup.add(blocBase);

  // Mounting stanchion anchoring Bloc de pompe solidly down to bench behind pump
  const blocLeg = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.BoxGeometry(0.14, 0.81, 0.14)),
    accumSteelMat,
  );
  blocLeg.position.set(0.24, -0.535, -0.05);
  blocDePompeGroup.add(blocLeg);

  // (1) Cutaway Limiteur de pression général mounted on Left Flank (-0.43, 0, 0):
  //     Real internal Conical Poppet (`Clapet conique`) + Helical Spring (`Ressort taré`) +
  //     Dashed/Copper Pilot Line (`Pilotage P`) + Rotating Top Adjustment Knob (`Vis de réglage`)!
  const reliefGroup = new THREE.Group();
  reliefGroup.position.set(-0.43, 0.0, 0.0);
  blocDePompeGroup.add(reliefGroup);

  // Rear/Side cutaway housing walls (leaves +Z window open when state.pumpCutaway === true)
  const reliefBackWall = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.BoxGeometry(0.19, 0.21, 0.075)),
    reliefMat,
  );
  reliefBackWall.position.set(0, 0, -0.055);
  reliefGroup.add(reliefBackWall);

  for (const sx of [-0.078, 0.078]) {
    const wall = makeMesh(
      'pressure_relief_valve',
      trackGeo(new THREE.BoxGeometry(0.034, 0.21, 0.145)),
      reliefMat,
      false,
    );
    wall.position.set(sx, 0, 0.015);
    reliefGroup.add(wall);
  }
  for (const sy of [-0.088, 0.088]) {
    const cap = makeMesh(
      'pressure_relief_valve',
      trackGeo(new THREE.BoxGeometry(0.19, 0.034, 0.145)),
      reliefMat,
      false,
    );
    cap.position.set(0, sy, 0.015);
    reliefGroup.add(cap);
  }

  // Removable front cutaway cover (visible only when !state.pumpCutaway)
  const reliefFrontCover = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.BoxGeometry(0.19, 0.21, 0.028)),
    reliefMat,
    false,
  );
  reliefFrontCover.position.set(0, 0, 0.088);
  reliefGroup.add(reliefFrontCover);

  // Internal P gallery (right) + Brass Valve Seat + Live Dump Gallery (left -> T)
  const reliefSeatRing = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.CylinderGeometry(0.042, 0.046, 0.022, 16)),
    brassMat,
    false,
  );
  reliefSeatRing.position.set(0, -0.048, 0.022);
  reliefGroup.add(reliefSeatRing);

  const reliefDumpGalleryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.35,
    }),
  );
  const reliefDumpGallery = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.085, 12)).rotateZ(
      Math.PI / 2,
    ),
    reliefDumpGalleryMat,
    false,
  );
  reliefDumpGallery.position.set(-0.042, -0.015, 0.022);
  reliefGroup.add(reliefDumpGallery);

  // Thin external copper pilot sense loop (`Pilotage`) tapping P pressure up under the conical poppet
  const reliefPilotLoop = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.TorusGeometry(0.048, 0.007, 8, 16, Math.PI * 0.9)),
    brassMat,
    false,
  );
  reliefPilotLoop.position.set(0.055, -0.048, 0.072);
  reliefPilotLoop.rotation.z = -Math.PI * 0.72;
  reliefGroup.add(reliefPilotLoop);

  // Moving Conical Poppet (`Clapet conique` — lifts smoothly along +Y with state.reliefValveLift01)
  const reliefPoppetGroup = new THREE.Group();
  reliefPoppetGroup.position.set(0, -0.022, 0.022);
  reliefGroup.add(reliefPoppetGroup);

  const reliefConeMesh = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.ConeGeometry(0.032, 0.042, 16)).rotateX(Math.PI),
    sgChromeBoltMat,
    false,
  );
  reliefPoppetGroup.add(reliefConeMesh);

  const reliefStemMesh = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.055, 10)),
    sgChromeBoltMat,
    false,
  );
  reliefStemMesh.position.set(0, 0.036, 0);
  reliefPoppetGroup.add(reliefStemMesh);

  // Helical Steel Spring (`Ressort taré`) above poppet (compresses visually as poppet lifts or setpoint rises!)
  const reliefSpringGroup = new THREE.Group();
  reliefSpringGroup.position.set(0, 0.072, 0.022);
  reliefGroup.add(reliefSpringGroup);
  const reliefCoilRingGeo = trackGeo(
    new THREE.TorusGeometry(0.026, 0.0055, 8, 18),
  ).rotateX(Math.PI / 2);
  for (let sc = 0; sc < 5; sc++) {
    const coil = makeMesh(
      'pressure_relief_valve',
      reliefCoilRingGeo,
      rotorChromeMat,
      false,
    );
    coil.position.set(0, -0.016 - sc * 0.015, 0);
    reliefSpringGroup.add(coil);
  }

  // Top Threaded Adjustment Screw + Red Knurled Handwheel (`Vis de réglage 120–190 Bar`)
  const reliefKnobPivot = new THREE.Group();
  reliefKnobPivot.position.set(0, 0.145, 0.015);
  reliefGroup.add(reliefKnobPivot);

  reliefKnobPivot.add(
    makeMesh(
      'pressure_relief_valve',
      trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.075, 12)),
      brassMat,
      false,
    ),
  );
  const reliefKnob = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.052, 16)),
    safetyRedMat,
  );
  reliefKnob.position.set(0, 0.038, 0);
  reliefKnobPivot.add(reliefKnob);

  // Fluted pointer marker on top handwheel so user visibly sees rotation when sliding setpoint!
  const reliefKnobPointer = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.BoxGeometry(0.014, 0.016, 0.055)),
    sgChromeBoltMat,
    false,
  );
  reliefKnobPointer.position.set(0, 0.068, 0.02);
  reliefKnobPivot.add(reliefKnobPointer);

  const reliefDumpLed = makeMesh(
    'pressure_relief_valve',
    trackGeo(new THREE.BoxGeometry(0.045, 0.034, 0.03)),
    reliefDumpLedMat,
    false,
  );
  reliefDumpLed.position.set(0.065, 0.088, 0.095);
  reliefGroup.add(reliefDumpLed);

  // (2) Électrovanne de mise à vide + Pressostat on Front Face
  const unloadCoil = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.12, 16)).rotateZ(
      Math.PI / 2,
    ),
    soldoBlackMat,
  );
  unloadCoil.position.set(-0.18, -0.02, 0.155);
  blocDePompeGroup.add(unloadCoil);

  const unloadLed = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.BoxGeometry(0.055, 0.04, 0.035)),
    unloadLedMat,
    false,
  );
  unloadLed.position.set(-0.18, 0.06, 0.145);
  blocDePompeGroup.add(unloadLed);

  // Pressostat cylinder + DIN connector next to unloading solenoid
  const pressostatBody = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.11, 14)),
    brassMat,
  );
  pressostatBody.position.set(0.02, 0.17, 0.06);
  blocDePompeGroup.add(pressostatBody);

  const pressostatLed = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.BoxGeometry(0.055, 0.055, 0.055)),
    pressostatLedMat,
    false,
  );
  pressostatLed.position.set(0.02, 0.25, 0.06);
  blocDePompeGroup.add(pressostatLed);

  // Pump Header Manometer (POMPE P0) showing drop to ~6 Bar on Mise à vide!
  const pumpGaugeBezel = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.04, 20)).rotateX(
      Math.PI / 2,
    ),
    brassMat,
    false,
  );
  pumpGaugeBezel.position.set(-0.02, -0.02, 0.14);
  blocDePompeGroup.add(pumpGaugeBezel);

  const pumpDialTex = createGaugeTexture(
    bag,
    maxAnisotropy,
    'POMPE P0',
    '250',
    'BAR',
    0.78,
  );
  const pumpDialFace = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.CircleGeometry(0.076, 20)),
    trackMat(new THREE.MeshBasicMaterial({ map: pumpDialTex })),
    false,
  );
  pumpDialFace.position.set(-0.02, -0.02, 0.163);
  blocDePompeGroup.add(pumpDialFace);

  const pumpNeedlePivot = new THREE.Group();
  pumpNeedlePivot.position.set(-0.02, -0.02, 0.168);
  blocDePompeGroup.add(pumpNeedlePivot);
  const pumpNeedle = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.BoxGeometry(0.01, 0.06, 0.004)),
    safetyRedMat,
    false,
  );
  pumpNeedle.position.set(0, 0.022, 0);
  pumpNeedlePivot.add(pumpNeedle);

  // (3) Cutaway Clapet Anti-Retour (top-center of Bloc de pompe: x = 0.16, y = 0.18, z = 0)
  // Solid U-cradle cutaway walls (back wall + floor saddle + left/right collars) so internals never look floating!
  const clapetHousingGroup = new THREE.Group();
  clapetHousingGroup.position.set(0.16, 0.18, 0);
  blocDePompeGroup.add(clapetHousingGroup);

  const clapetBackWall = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.BoxGeometry(0.22, 0.16, 0.04)),
    clapetSeatMat,
  );
  clapetBackWall.position.set(0, 0, -0.068);
  clapetHousingGroup.add(clapetBackWall);

  const clapetBottomSaddle = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.BoxGeometry(0.22, 0.042, 0.16)),
    clapetSeatMat,
  );
  clapetBottomSaddle.position.set(0, -0.068, 0);
  clapetHousingGroup.add(clapetBottomSaddle);

  for (const cx of [-0.095, 0.095]) {
    const collar = makeMesh(
      'pump_valve_block',
      trackGeo(new THREE.CylinderGeometry(0.084, 0.084, 0.032, 20)).rotateZ(
        Math.PI / 2,
      ),
      pumpBlockMat,
      false,
    );
    collar.position.set(cx, 0, 0);
    clapetHousingGroup.add(collar);
  }

  const clapetFrontCover = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.BoxGeometry(0.21, 0.16, 0.036)),
    clapetSeatMat,
  );
  clapetFrontCover.position.set(0, 0, 0.068);
  clapetHousingGroup.add(clapetFrontCover);

  // Internal Poppet Cone + Spring inside Clapet anti-retour
  const clapetSeatRing = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.TorusGeometry(0.056, 0.012, 8, 18)).rotateY(Math.PI / 2),
    pumpMachinedPadMat,
    false,
  );
  clapetSeatRing.position.set(0.1, 0.18, 0);
  blocDePompeGroup.add(clapetSeatRing);

  const clapetPoppetGroup = new THREE.Group();
  clapetPoppetGroup.position.set(0.14, 0.18, 0);
  blocDePompeGroup.add(clapetPoppetGroup);
  const poppetCone = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.ConeGeometry(0.052, 0.075, 16)).rotateZ(Math.PI / 2),
    rotorChromeMat,
    false,
  );
  clapetPoppetGroup.add(poppetCone);

  const clapetSpring = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.065, 10)).rotateZ(
      Math.PI / 2,
    ),
    bleederBrassMat,
    false,
  );
  clapetSpring.position.set(0.065, 0, 0);
  clapetPoppetGroup.add(clapetSpring);

  // (4) Filtre Haute Pression (Filtre HP) directly after Clapet anti-retour at local (0.38, 0.02, 0)
  const hpFilterCan = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.34, 20)),
    hpFilterMat,
  );
  hpFilterCan.position.set(0.38, -0.01, 0);
  blocDePompeGroup.add(hpFilterCan);

  const hpFilterHead = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.BoxGeometry(0.19, 0.12, 0.19)),
    pumpBlockMat,
  );
  hpFilterHead.position.set(0.38, 0.18, 0);
  blocDePompeGroup.add(hpFilterHead);

  const hpFilterBadge = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.PlaneGeometry(0.16, 0.07)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: createPlaqueTexture(
          bag,
          maxAnisotropy,
          'FILTRE HP',
          'HAUTE PRESS.',
          '#0f172a',
          '#14b8a6',
          '#5eead4',
        ),
      }),
    ),
    false,
  );
  hpFilterBadge.position.set(0.38, -0.02, 0.092);
  blocDePompeGroup.add(hpFilterBadge);

  // =========================================================================
  // 3. FRONT-CENTER STATION (0.22, 0.44, +0.46):
  //    AUTHENTIC SFERALOCK SUCTION BALL VALVE + RED C-BRACKET + SOLDO SB01200-2
  // =========================================================================
  const suctionValveGroup = new THREE.Group();
  suctionValveGroup.position.set(0.22, 0.44, 0.46);
  rootGroup.add(suctionValveGroup);

  const valveBarrelGeo = trackGeo(
    new THREE.CylinderGeometry(0.088, 0.088, 0.18, 22),
  );
  valveBarrelGeo.rotateZ(Math.PI / 2);
  suctionValveGroup.add(
    makeMesh('suction_ball_valve', valveBarrelGeo, valveNickelBrassMat),
  );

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

  const stemNeck = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 0.1, 16)),
    valveNickelBrassMat,
  );
  stemNeck.position.set(0, 0.1, 0);
  suctionValveGroup.add(stemNeck);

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

  const suctionLeverPivot = new THREE.Group();
  suctionLeverPivot.position.set(0, 0.16, 0);
  suctionValveGroup.add(suctionLeverPivot);

  suctionLeverPivot.add(
    makeMesh(
      'suction_ball_valve',
      trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.016, 20)),
      sgChromeBoltMat,
      false,
    ),
  );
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

  const soldoBox = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.BoxGeometry(0.26, 0.13, 0.18)),
    soldoBlackMat,
  );
  soldoBox.position.set(0, 0.325, 0);
  suctionValveGroup.add(soldoBox);

  const soldoStickerTex = createSoldoBoxStickerTexture(bag, maxAnisotropy);
  const soldoSticker = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.PlaneGeometry(0.22, 0.085)),
    trackMat(new THREE.MeshBasicMaterial({ map: soldoStickerTex })),
    false,
  );
  soldoSticker.position.set(0, 0.325, 0.092);
  suctionValveGroup.add(soldoSticker);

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

  const soldoClearLid = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.BoxGeometry(0.262, 0.028, 0.182)),
    glassTubeMat,
    false,
  );
  soldoClearLid.position.set(0, 0.404, 0);
  suctionValveGroup.add(soldoClearLid);

  const soldoClearDome = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.CylinderGeometry(0.078, 0.082, 0.1, 24)),
    glassTubeMat,
    false,
  );
  soldoClearDome.position.set(0, 0.468, 0);
  suctionValveGroup.add(soldoClearDome);

  const soldoDrumTex = createSoldoDrumTexture(bag, maxAnisotropy);
  const soldoRotaryDrum = makeMesh(
    'suction_ball_valve',
    trackGeo(new THREE.CylinderGeometry(0.066, 0.066, 0.082, 24)),
    trackMat(new THREE.MeshBasicMaterial({ map: soldoDrumTex })),
    false,
  );
  soldoRotaryDrum.position.set(0, 0.466, 0);
  suctionValveGroup.add(soldoRotaryDrum);

  // =========================================================================
  // 4. CENTER STATION (0.58, 0.84, -0.22): BLOC DES DISTRIBUTEURS (BOBINES)
  //    Engraved P, T, A, B Ports + Sliding Tiroir Spool Cutaway + 24V Bobines
  // =========================================================================
  const distributorGroup = new THREE.Group();
  distributorGroup.name = 'BlocDesDistributeurs';
  distributorGroup.position.set(0.58, 0.84, -0.22);
  rootGroup.add(distributorGroup);

  // Stanchions grounding Bloc des distributeurs cleanly to the bench (y = 0)
  for (const lx of [-0.18, 0.18]) {
    const leg = makeMesh(
      'distributor_block',
      trackGeo(new THREE.BoxGeometry(0.11, 0.72, 0.16)),
      accumSteelMat,
    );
    leg.position.set(lx, -0.48, 0);
    distributorGroup.add(leg);
  }

  // Main CNC Brushed Steel Subplate Manifold (`Embase P, T, A, B`)
  distributorGroup.add(
    makeMesh(
      'distributor_block',
      trackGeo(new THREE.BoxGeometry(0.58, 0.28, 0.28)),
      distribBlockMat,
    ),
  );

  // Machined Hex Port Bosses aligning subplate cleanly to P, T, A, B pipe connections
  const portBossGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.032, 6));
  const portBossP = makeMesh('distributor_block', portBossGeo, brassMat, false);
  portBossP.position.set(-0.18, 0.145, 0);
  distributorGroup.add(portBossP);

  const portBossT = makeMesh('distributor_block', portBossGeo, brassMat, false);
  portBossT.position.set(0.18, 0.145, 0.08);
  distributorGroup.add(portBossT);

  const portBossRightGeo = trackGeo(
    new THREE.CylinderGeometry(0.038, 0.038, 0.032, 6).rotateZ(Math.PI / 2),
  );
  for (const py of [0.06, -0.06]) {
    const boss = makeMesh('distributor_block', portBossRightGeo, brassMat, false);
    boss.position.set(0.295, py, -0.06);
    distributorGroup.add(boss);
  }

  // Yellow Hydrokit-style auxiliary/gauge hex plugs on subplate side & front
  const subplatePlugGeo = trackGeo(
    new THREE.CylinderGeometry(0.022, 0.022, 0.022, 6).rotateX(Math.PI / 2),
  );
  for (const [px, py] of [
    [-0.23, -0.08],
    [0.23, -0.08],
  ] as const) {
    const plug = makeMesh('distributor_block', subplatePlugGeo, plombTagMat, false);
    plug.position.set(px, py, 0.145);
    distributorGroup.add(plug);
  }

  // Engraved High-Contrast Industrial Port Badges: P, T, A, B on Subplate Front
  const pBadge = makeMesh(
    'distributor_block',
    trackGeo(new THREE.PlaneGeometry(0.105, 0.105)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: createPortBadgeTexture(
          bag,
          maxAnisotropy,
          'P',
          'PRESS.',
          '#0f172a',
          '#ef4444',
        ),
      }),
    ),
    false,
  );
  pBadge.position.set(-0.18, 0.045, 0.143);
  distributorGroup.add(pBadge);

  const tBadge = makeMesh(
    'distributor_block',
    trackGeo(new THREE.PlaneGeometry(0.105, 0.105)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: createPortBadgeTexture(
          bag,
          maxAnisotropy,
          'T',
          'TANK',
          '#0f172a',
          '#38bdf8',
        ),
      }),
    ),
    false,
  );
  tBadge.position.set(0.18, 0.045, 0.143);
  distributorGroup.add(tBadge);

  const aBadge = makeMesh(
    'distributor_block',
    trackGeo(new THREE.PlaneGeometry(0.095, 0.095)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: createPortBadgeTexture(
          bag,
          maxAnisotropy,
          'A',
          'VERIN+',
          '#0f172a',
          '#22c55e',
        ),
      }),
    ),
    false,
  );
  aBadge.position.set(-0.055, -0.06, 0.143);
  distributorGroup.add(aBadge);

  const bBadge = makeMesh(
    'distributor_block',
    trackGeo(new THREE.PlaneGeometry(0.095, 0.095)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: createPortBadgeTexture(
          bag,
          maxAnisotropy,
          'B',
          'VERIN-',
          '#0f172a',
          '#f59e0b',
        ),
      }),
    ),
    false,
  );
  bBadge.position.set(0.055, -0.06, 0.143);
  distributorGroup.add(bBadge);

  // Real Blue 4WE CETOP 4/2 Directional Valve Body bolted atop the Steel Subplate
  // Width 0.25 -> x in [-0.125, +0.125] (clears P at x=-0.18 and T at x=+0.18 cleanly!)
  const cetopHousingBack = makeMesh(
    'distributor_block',
    trackGeo(new THREE.BoxGeometry(0.25, 0.16, 0.1)),
    distribValveBodyMat,
  );
  cetopHousingBack.position.set(0, 0.22, -0.05);
  distributorGroup.add(cetopHousingBack);

  const cetopFrontCover = makeMesh(
    'distributor_block',
    trackGeo(new THREE.BoxGeometry(0.25, 0.16, 0.085)),
    distribValveBodyMat,
  );
  cetopFrontCover.position.set(0, 0.22, 0.04);
  distributorGroup.add(cetopFrontCover);

  // 4 Corner CHC Socket-Head Cap Bolts clamping blue 4WE body down to CNC subplate
  const distribChcBoltGeo = trackGeo(
    new THREE.CylinderGeometry(0.013, 0.013, 0.022, 12),
  );
  for (const [bx, bz] of [
    [-0.098, -0.065],
    [0.098, -0.065],
    [-0.098, 0.055],
    [0.098, 0.055],
  ] as const) {
    const bolt = makeMesh(
      'distributor_block',
      distribChcBoltGeo,
      distribBlackCapMat,
      false,
    );
    bolt.position.set(bx, 0.296, bz);
    distributorGroup.add(bolt);
  }

  // Top Engraved Stainless/Black 4WE Nameplate with ISO 1219 Single-Solenoid + Spring Symbol
  const distribNameplate = makeMesh(
    'distributor_block',
    trackGeo(new THREE.PlaneGeometry(0.16, 0.095)).rotateX(-Math.PI / 2),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: createDistributorNameplateTexture(bag, maxAnisotropy),
      }),
    ),
    false,
  );
  distribNameplate.position.set(0, 0.302, -0.01);
  distributorGroup.add(distribNameplate);

  // Sliding Internal Spool (`Tiroir`) + Helical Steel Return Spring (`Ressort de rappel`) visible in Cutaway
  const tiroirSpoolGroup = new THREE.Group();
  tiroirSpoolGroup.position.set(0, 0.22, 0.02);
  distributorGroup.add(tiroirSpoolGroup);

  const spoolStem = makeMesh(
    'distributor_block',
    trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.21, 12)).rotateZ(
      Math.PI / 2,
    ),
    rotorChromeMat,
    false,
  );
  tiroirSpoolGroup.add(spoolStem);

  const landGeo = trackGeo(
    new THREE.CylinderGeometry(0.04, 0.04, 0.032, 16),
  );
  landGeo.rotateZ(Math.PI / 2);
  for (const lx of [-0.065, 0, 0.065]) {
    const land = makeMesh('distributor_block', landGeo, brassMat, false);
    land.position.set(lx, 0, 0);
    tiroirSpoolGroup.add(land);
  }

  // Helical Return Spring on the LEFT (-X) anchored against the hex spring end-cap
  const springPts: THREE.Vector3[] = [];
  const springTurns = 6;
  const springLen = 0.072;
  for (let i = 0; i <= 72; i++) {
    const t = i / 72;
    const ang = t * Math.PI * 2 * springTurns;
    springPts.push(
      new THREE.Vector3(
        t * springLen,
        Math.cos(ang) * 0.026,
        Math.sin(ang) * 0.026,
      ),
    );
  }
  const distribSpringGroup = new THREE.Group();
  distribSpringGroup.position.set(-0.122, 0.22, 0.02);
  distributorGroup.add(distribSpringGroup);
  const distribSpringMesh = makeMesh(
    'distributor_block',
    trackGeo(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(springPts),
        64,
        0.0045,
        8,
        false,
      ),
    ),
    sgChromeBoltMat,
    false,
  );
  distribSpringGroup.add(distribSpringMesh);

  // LEFT SIDE (-X): Black Hexagonal Spring End-Cap (`Capuchon de ressort` — NO second coil!)
  const springEndCap = makeMesh(
    'distributor_block',
    trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.046, 6)).rotateZ(
      Math.PI / 2,
    ),
    distribBlackCapMat,
  );
  springEndCap.position.set(-0.148, 0.22, -0.01);
  distributorGroup.add(springEndCap);

  // RIGHT SIDE (+X): ONE Real 24V DC Solenoid Coil (`Bobine unique`) + Silver Sleeve + Black Fluted Nut + Clear DIN Plug
  const singleCoilSleeve = makeMesh(
    'distributor_block',
    trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.16, 22)).rotateZ(
      Math.PI / 2,
    ),
    distribCoilSilverMat,
  );
  singleCoilSleeve.position.set(0.205, 0.22, -0.01);
  distributorGroup.add(singleCoilSleeve);

  // Black Fluted Locking Hand-Nut (`Écrou moleté noir`) + Manual Override Pin at outer coil end
  const flutedNutCore = makeMesh(
    'distributor_block',
    trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.042, 18)).rotateZ(
      Math.PI / 2,
    ),
    distribBlackCapMat,
  );
  flutedNutCore.position.set(0.305, 0.22, -0.01);
  distributorGroup.add(flutedNutCore);

  const ribGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.01, 0.012));
  for (let r = 0; r < 10; r++) {
    const a = (r / 10) * Math.PI * 2;
    const rib = makeMesh('distributor_block', ribGeo, distribBlackCapMat, false);
    rib.position.set(
      0.305,
      0.22 + Math.cos(a) * 0.047,
      -0.01 + Math.sin(a) * 0.047,
    );
    rib.rotation.x = a;
    distributorGroup.add(rib);
  }

  const manualOverridePin = makeMesh(
    'distributor_block',
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 14)).rotateZ(
      Math.PI / 2,
    ),
    sgChromeBoltMat,
    false,
  );
  manualOverridePin.position.set(0.33, 0.22, -0.01);
  distributorGroup.add(manualOverridePin);

  // Black DIN Socket Base + Translucent Clear DIN 43650 Connector Box + Orange Cable Gland + Live LED
  const dinBaseSaddle = makeMesh(
    'distributor_block',
    trackGeo(new THREE.BoxGeometry(0.072, 0.026, 0.068)),
    distribBlackCapMat,
    false,
  );
  dinBaseSaddle.position.set(0.175, 0.276, -0.01);
  distributorGroup.add(dinBaseSaddle);

  const dinClearBox = makeMesh(
    'distributor_block',
    trackGeo(new THREE.BoxGeometry(0.068, 0.056, 0.066)),
    distribClearDinMat,
    false,
  );
  dinClearBox.position.set(0.175, 0.316, -0.01);
  distributorGroup.add(dinClearBox);

  const dinOrangeGland = makeMesh(
    'distributor_block',
    trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 0.034, 12)).rotateZ(
      Math.PI / 2,
    ),
    distribOrangeGlandMat,
    false,
  );
  dinOrangeGland.position.set(0.224, 0.316, -0.01);
  distributorGroup.add(dinOrangeGland);

  const coilALed = makeMesh(
    'distributor_block',
    trackGeo(new THREE.BoxGeometry(0.034, 0.024, 0.024)),
    coilA_LedMat,
    false,
  );
  coilALed.position.set(0.175, 0.316, -0.01);
  distributorGroup.add(coilALed);

  // =========================================================================
  // 5. FRONT-RIGHT STATION (1.60, 0.42, 0.36):
  //    HM 46 OIL TANK + SG-127 + RADIATEUR (4 PIPES) + RETURN FILTER (BLADDER + FC)
  // =========================================================================
  const tankGroup = new THREE.Group();
  tankGroup.position.set(1.6, 0.42, 0.36);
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

  const tankOilFillMesh = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(tankW - 0.1, tankH - 0.1, tankD - 0.1)),
    liveTankOilMat,
    false,
  );
  tankOilFillMesh.position.set(0, -0.02, 0);
  tankGroup.add(tankOilFillMesh);

  const crepineMesh = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.CylinderGeometry(0.08, 0.095, 0.16, 16)).rotateZ(
      Math.PI / 2,
    ),
    sgChromeBoltMat,
    false,
  );
  crepineMesh.position.set(-0.46, -0.24, 0.12);
  tankGroup.add(crepineMesh);

  // AUTHENTIC SG-127 SIGHT LEVEL & THERMOMETER + PT100 + NO->NC CONTACT
  const sgGroup = new THREE.Group();
  sgGroup.position.set(0.36, 0.02, tankD * 0.5 + 0.045);
  tankGroup.add(sgGroup);

  sgGroup.add(
    makeMesh(
      'oil_tank_sg127',
      trackGeo(new THREE.BoxGeometry(0.16, 0.62, 0.055)),
      sgBlackArmorMat,
      false,
    ),
  );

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

  const sgScaleTex = createSg127ScaleTexture(bag, maxAnisotropy);
  const sgScalePlate = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.PlaneGeometry(0.11, 0.36)),
    trackMat(new THREE.MeshBasicMaterial({ map: sgScaleTex })),
    false,
  );
  sgScalePlate.position.set(0, 0, 0.029);
  sgGroup.add(sgScalePlate);

  const sgThermoBar = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(0.014, 0.28, 0.006)),
    safetyRedMat,
    false,
  );
  sgThermoBar.position.set(0, -0.02, 0.033);
  sgGroup.add(sgThermoBar);

  const sgOilInner = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(0.098, 0.35, 0.018)),
    liveTankOilMat,
    false,
  );
  sgOilInner.position.set(0, 0, 0.036);
  sgGroup.add(sgOilInner);

  const sgFrontLens = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(0.12, 0.38, 0.012)),
    glassTubeMat,
    false,
  );
  sgFrontLens.position.set(0, 0, 0.046);
  sgGroup.add(sgFrontLens);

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

  const floatContactBeacon = makeMesh(
    'oil_tank_sg127',
    trackGeo(new THREE.BoxGeometry(0.07, 0.055, 0.05)),
    floatContactLedMat,
    false,
  );
  floatContactBeacon.position.set(0.13, 0.24, 0.01);
  sgGroup.add(floatContactBeacon);

  // Multi-Tube Water/Oil Radiator (`Radiateur`) atop tank left (-0.26, 0.59, -0.18) -> world (1.34, 1.01, 0.18)
  const radiatorGroup = new THREE.Group();
  radiatorGroup.position.set(-0.26, 0.59, -0.18);
  tankGroup.add(radiatorGroup);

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

  // Counter-Current Water IN (Blue, RIGHT bonnet where Cooled Oil exits) & Water OUT (Cyan, LEFT bonnet where Hot Oil entered)
  // Physically connected via 90° rigid pipes & Électrovanne d'eau down to floor Workshop Water Headers!
  const waterSolenoidLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 1.1,
      roughness: 0.22,
    }),
  );

  // Cold Water IN (Blue) at RIGHT bonnet (+0.31 -> world x = 1.65) -> Électrovanne d'eau -> Floor Supply Header (y = -0.95)
  make90PipeToGroup(
    radiatorGroup,
    'oil_cooler_clogging',
    [
      { x: 0.31, y: -0.06, z: 0.12 },
      { x: 0.31, y: -0.06, z: 0.72 },
      { x: 0.31, y: -0.93, z: 0.72 },
      { x: 0.31, y: -0.93, z: 0.8 },
    ],
    0.024,
    waterInBlueMat,
    0.04,
  );

  // Électrovanne d'eau (24V Water Solenoid Valve) inline on Cold Water IN vertical riser
  const waterEvBody = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.BoxGeometry(0.11, 0.12, 0.095)),
    brassMat,
    false,
  );
  waterEvBody.position.set(0.31, -0.44, 0.72);
  radiatorGroup.add(waterEvBody);

  const waterEvCoil = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.BoxGeometry(0.085, 0.085, 0.085)),
    soldoBlackMat,
    false,
  );
  waterEvCoil.position.set(0.31, -0.44, 0.8);
  radiatorGroup.add(waterEvCoil);

  const waterEvLed = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.BoxGeometry(0.036, 0.028, 0.02)),
    waterSolenoidLedMat,
    false,
  );
  waterEvLed.position.set(0.31, -0.44, 0.845);
  radiatorGroup.add(waterEvLed);

  // Warm Water OUT (Cyan, Counter-Current) at LEFT bonnet (-0.31 -> world x = 1.03) -> Floor Return Header
  make90PipeToGroup(
    radiatorGroup,
    'oil_cooler_clogging',
    [
      { x: -0.31, y: 0.06, z: 0.12 },
      { x: -0.31, y: 0.06, z: 0.72 },
      { x: -0.31, y: -0.93, z: 0.72 },
      { x: -0.31, y: -0.93, z: 0.8 },
    ],
    0.024,
    waterOutCyanMat,
    0.04,
  );

  // Floor-bolted Water Manifold Block + Stauff clamps anchoring BOTH water pipes cleanly to the bench floor
  const floorWaterHeader = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.BoxGeometry(0.84, 0.1, 0.14)),
    tankWallMat,
    false,
  );
  floorWaterHeader.position.set(0, -0.95, 0.8);
  radiatorGroup.add(floorWaterHeader);

  const waterClamp = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.BoxGeometry(0.74, 0.08, 0.08)),
    stauffGreenMat,
    false,
  );
  waterClamp.position.set(0, -0.7, 0.72);
  radiatorGroup.add(waterClamp);

  // Mechanical Return Filter atop tank right (0.40, 0.62, -0.18) -> world (2.00, 1.04, 0.18)
  // Includes: Black Deformable Rubber Sleeve (Manchon) + Internal Fin de course + Spring By-pass Valve (Clapet de dérivation)
  const filterGroup = new THREE.Group();
  filterGroup.position.set(0.4, 0.62, -0.18);
  tankGroup.add(filterGroup);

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

  const filterHead = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.CylinderGeometry(0.16, 0.15, 0.12, 22)),
    filterBodyMat,
  );
  filterHead.position.set(0, 0.22, 0);
  filterGroup.add(filterHead);

  const pleatCartridge = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.22, 16)),
    filterPleatMat,
    false,
  );
  pleatCartridge.position.set(0, -0.06, 0);
  filterGroup.add(pleatCartridge);

  // Deformable Black Nitrile Rubber Sleeve (`Manchon déformable`) inside return filter
  const filterInternalBladder = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.CapsuleGeometry(0.052, 0.065, 10, 18)),
    filterInternalBladderMat,
    false,
  );
  filterInternalBladder.position.set(-0.02, 0.095, 0.02);
  filterGroup.add(filterInternalBladder);

  // Spring-loaded By-pass Relief Valve (`Clapet de dérivation / By-pass`) beside central tube
  const bypassSeat = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 14)),
    brassMat,
    false,
  );
  bypassSeat.position.set(0.065, 0.055, 0.03);
  filterGroup.add(bypassSeat);

  const bypassSpringMesh = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 10)),
    sgChromeBoltMat,
    false,
  );
  bypassSpringMesh.position.set(0.065, 0.11, 0.03);
  filterGroup.add(bypassSpringMesh);

  const bypassPoppetMesh = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.ConeGeometry(0.028, 0.032, 12)).rotateX(Math.PI),
    brassMat,
    false,
  );
  bypassPoppetMesh.position.set(0.065, 0.072, 0.03);
  filterGroup.add(bypassPoppetMesh);

  const internalFcBody = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.BoxGeometry(0.11, 0.065, 0.075)),
    soldoBlackMat,
    false,
  );
  internalFcBody.position.set(-0.02, 0.21, 0.04);
  filterGroup.add(internalFcBody);

  const internalFcLeverPivot = new THREE.Group();
  internalFcLeverPivot.position.set(-0.065, 0.17, 0.04);
  filterGroup.add(internalFcLeverPivot);
  const internalFcLever = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.BoxGeometry(0.095, 0.014, 0.025)),
    sgChromeBoltMat,
    false,
  );
  internalFcLever.position.set(0.045, 0, 0);
  internalFcLeverPivot.add(internalFcLever);

  const cloggingPopPin = makeMesh(
    'oil_cooler_clogging',
    trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.1, 14)),
    cloggingPinMat,
    false,
  );
  cloggingPopPin.position.set(0, 0.3, 0);
  filterGroup.add(cloggingPopPin);

  // =========================================================================
  // 6. RIGHT-REAR STATION (2.06, 0.54, -0.74): TEST HYDRAULIC CYLINDER
  //    COMPLETELY CLEAR OF TANK! Mounted on twin steel pedestals on bench,
  //    with explicit Ports A (cap end), B (rod end), & Top Brass Purgeur d'air
  // =========================================================================
  const testCylGroup = new THREE.Group();
  testCylGroup.position.set(2.06, 0.54, -0.74);
  rootGroup.add(testCylGroup);

  for (const px of [-0.28, 0.28]) {
    const cylPed = makeMesh(
      'cylinder_air_bleeder',
      trackGeo(new THREE.BoxGeometry(0.12, 0.44, 0.22)),
      accumSteelMat,
    );
    cylPed.position.set(px, -0.32, 0);
    testCylGroup.add(cylPed);
  }

  const testCylBarrelGeo = trackGeo(
    new THREE.CylinderGeometry(0.14, 0.14, 0.72, 20),
  );
  testCylBarrelGeo.rotateZ(Math.PI / 2);
  testCylGroup.add(
    makeMesh('cylinder_air_bleeder', testCylBarrelGeo, cylBodyMat),
  );

  // Port A & B machined brass port bosses atop Cylinder Ends
  for (const px of [-0.28, 0.28]) {
    const portBoss = makeMesh(
      'cylinder_air_bleeder',
      trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 6)),
      bleederBrassMat,
      false,
    );
    portBoss.position.set(px, 0.15, 0);
    testCylGroup.add(portBoss);
  }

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
  bleederHex.position.set(-0.08, 0.19, 0);
  testCylGroup.add(bleederHex);

  const bleederNipple = makeMesh(
    'cylinder_air_bleeder',
    trackGeo(new THREE.ConeGeometry(0.028, 0.08, 12)),
    bleederBrassMat,
    false,
  );
  bleederNipple.position.set(-0.08, 0.28, 0);
  testCylGroup.add(bleederNipple);

  const airBubblesGroup = new THREE.Group();
  airBubblesGroup.position.set(-0.08, 0.34, 0);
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
  // 7. STRICT 90° PARALLEL HYDRAULIC PIPING TOPOLOGY:
  //    - Pipe 1 (Suction): Tank Crépine -> SFERALOCK Valve -> Vane Pump SAE Flange
  //    - Pipe 2 (Pump -> Bloc de pompe): Vane Pump Top Boss -> Bloc de pompe
  //    - Pipe 3 (Tee P -> Accum): Filtre HP Exit -> Tee (-0.26, 1.24, -0.22) -> Accum Bloc de sécurité
  //    - Pipe 4 (Tee P -> Distributors): Tee (-0.26, 1.24, -0.22) -> Distributor Port P
  //    - Pipe 5 & 6 (Distributors A & B -> Test Cylinder Ports A & B)
  //    - Pipe 7 (Return Line T): Distributor T + Limiteur/Mise à vide/Purge Return ->
  //      Radiateur HUILE IN -> HUILE OUT -> Mechanical Return Filter -> Tank!
  // =========================================================================
  const pipingGroup = new THREE.Group();
  rootGroup.add(pipingGroup);

  // 7A. Suction Pipe: Tank (0.92, 0.22, 0.46) -> SFERALOCK (0.22, 0.44, 0.46) -> Pump SAE Side (-0.68, 0.44, 0.46)
  make90PipeToGroup(
    pipingGroup,
    'suction_ball_valve',
    [
      { x: 0.92, y: 0.22, z: 0.46 },
      { x: 0.64, y: 0.22, z: 0.46 },
      { x: 0.64, y: 0.44, z: 0.46 },
      { x: 0.36, y: 0.44, z: 0.46 },
    ],
    0.042,
    pipeSuctionMat,
    0.05,
  );
  // 7A. SFERALOCK Suction Valve Outlet (0.08, 0.44, 0.46) -> Top-Rear 4-Bolt SAE Suction Pad (-0.595, 0.62, 0.28)
  //     Clean 90° riser stays at y = 0.69 (< Bloc de pompe bottom 0.81) with zero collisions!
  make90PipeToGroup(
    pipingGroup,
    'suction_ball_valve',
    [
      { x: 0.08, y: 0.44, z: 0.46 },
      { x: -0.595, y: 0.44, z: 0.46 },
      { x: -0.595, y: 0.695, z: 0.46 },
      { x: -0.595, y: 0.695, z: 0.28 },
      { x: -0.595, y: 0.62, z: 0.28 },
    ],
    0.036,
    pipeSuctionMat,
    0.042,
  );

  for (const cx of [-0.26, 0.48]) {
    const clamp = makeMesh(
      'suction_ball_valve',
      trackGeo(new THREE.BoxGeometry(0.06, 0.11, 0.09)),
      stauffGreenMat,
      false,
    );
    clamp.position.set(cx, 0.44, 0.46);
    pipingGroup.add(clamp);
  }

  // 7B. Pump Top-Front 4-Bolt SAE Discharge Pad (-0.745, 0.62, 0.28) -> Bloc de pompe inlet (-0.745, 0.82, 0.14)
  make90PipeToGroup(
    pipingGroup,
    'vane_pump',
    [
      { x: -0.745, y: 0.62, z: 0.28 },
      { x: -0.745, y: 0.74, z: 0.28 },
      { x: -0.745, y: 0.74, z: 0.14 },
      { x: -0.745, y: 0.82, z: 0.14 },
    ],
    0.028,
    pipePressureMat,
    0.036,
  );

  // 7C. Filtre HP Top Outlet (-0.26, 1.18, 0.14) -> Tee P (-0.26, 1.24, -0.22)
  make90PipeToGroup(
    pipingGroup,
    'pump_valve_block',
    [
      { x: -0.26, y: 1.12, z: 0.14 },
      { x: -0.26, y: 1.24, z: 0.14 },
      { x: -0.26, y: 1.24, z: -0.22 },
    ],
    0.03,
    pipePressureMat,
    0.045,
  );

  // Tee Block Visual Brass Fitting at (-0.26, 1.24, -0.22)
  const teeBlock = makeMesh(
    'pump_valve_block',
    trackGeo(new THREE.BoxGeometry(0.095, 0.095, 0.095)),
    brassMat,
    false,
  );
  teeBlock.position.set(-0.26, 1.24, -0.22);
  pipingGroup.add(teeBlock);

  // Branch P1: Tee (-0.26, 1.24, -0.22) -> Accumulator Bloc de sécurité (-1.83, 0.80, -0.88)
  make90PipeToGroup(
    pipingGroup,
    'accum_safety_block',
    [
      { x: -0.26, y: 1.24, z: -0.22 },
      { x: -0.26, y: 1.24, z: -0.88 },
      { x: -1.83, y: 1.24, z: -0.88 },
      { x: -1.83, y: 0.8, z: -0.88 },
    ],
    0.03,
    pipePressureMat,
    0.055,
  );

  // Branch P2: Tee (-0.26, 1.24, -0.22) -> Distributor Manifold Port P (0.40, 0.98, -0.22)
  make90PipeToGroup(
    pipingGroup,
    'distributor_block',
    [
      { x: -0.26, y: 1.24, z: -0.22 },
      { x: 0.4, y: 1.24, z: -0.22 },
      { x: 0.4, y: 0.98, z: -0.22 },
    ],
    0.03,
    pipePressureMat,
    0.05,
  );

  // 7D. Distributor Ports A & B -> Test Cylinder Cap Port A (1.78, 0.68, -0.74) & Rod Port B (2.34, 0.68, -0.74)
  make90PipeToGroup(
    pipingGroup,
    'distributor_block',
    [
      { x: 0.87, y: 0.9, z: -0.28 },
      { x: 1.78, y: 0.9, z: -0.28 },
      { x: 1.78, y: 0.9, z: -0.74 },
      { x: 1.78, y: 0.68, z: -0.74 },
    ],
    0.025,
    pipeSteelMat,
    0.05,
  );
  make90PipeToGroup(
    pipingGroup,
    'distributor_block',
    [
      { x: 0.87, y: 0.78, z: -0.28 },
      { x: 2.34, y: 0.78, z: -0.28 },
      { x: 2.34, y: 0.78, z: -0.74 },
      { x: 2.34, y: 0.68, z: -0.74 },
    ],
    0.025,
    pipeSteelMat,
    0.05,
  );

  // 7E. Return Line T (Distributor Port T -> Radiateur HUILE IN -> HUILE OUT -> Return Filter -> Tank)
  //     PLUS Tank Drain Lines from Limiteur / Mise à vide / Accumulator Purge & Soupape Plombée!
  make90PipeToGroup(
    pipingGroup,
    'oil_cooler_clogging',
    [
      { x: 0.76, y: 0.98, z: -0.14 },
      { x: 0.76, y: 1.18, z: -0.14 },
      { x: 1.18, y: 1.18, z: -0.14 },
      { x: 1.18, y: 1.18, z: 0.18 },
      { x: 1.18, y: 1.1, z: 0.18 },
    ],
    0.026,
    pipeReturnMat,
    0.045,
  );

  // Limiteur & Mise à vide drain line T2 -> merges neatly into Radiator HUILE IN header (1.18, 1.32, 0.18)
  make90PipeToGroup(
    pipingGroup,
    'pressure_relief_valve',
    [
      { x: -1.07, y: 0.94, z: 0.05 },
      { x: -1.07, y: 1.34, z: 0.05 },
      { x: 1.18, y: 1.34, z: 0.05 },
      { x: 1.18, y: 1.18, z: 0.05 },
      { x: 1.18, y: 1.18, z: 0.18 },
    ],
    0.022,
    pipeReturnMat,
    0.05,
  );

  // Accumulator Bloc de sécurité Purge & Soupape Plombée drain line T3 -> merges into Return Header (-1.07, 1.34, 0.05)
  make90PipeToGroup(
    pipingGroup,
    'accum_safety_block',
    [
      { x: -1.94, y: 0.87, z: -0.8 },
      { x: -1.94, y: 1.34, z: -0.8 },
      { x: -1.07, y: 1.34, z: -0.8 },
      { x: -1.07, y: 1.34, z: 0.05 },
    ],
    0.02,
    pipeReturnMat,
    0.05,
  );

  // Cooled Oil Pipe (HUILE OUT) from Radiator (1.50, 1.10, 0.18) -> Mechanical Return Filter Head (1.88, 1.24, 0.18)
  make90PipeToGroup(
    pipingGroup,
    'oil_cooler_clogging',
    [
      { x: 1.5, y: 1.1, z: 0.18 },
      { x: 1.5, y: 1.24, z: 0.18 },
      { x: 1.88, y: 1.24, z: 0.18 },
    ],
    0.026,
    pipeSteelMat,
    0.04,
  );

  // Green Stauff dual-bus clamp supporting overhead Return & P rails
  addClampMesh: {
    const railClamp = makeMesh(
      'pump_valve_block',
      trackGeo(new THREE.BoxGeometry(0.08, 0.14, 0.34)),
      stauffGreenMat,
      false,
    );
    railClamp.position.set(0.06, 1.28, -0.09);
    pipingGroup.add(railClamp);
    break addClampMesh;
  }

  // ─── Live Update ───
  const update = (state: HydraulicCentralState) => {
    // 1. Cutaways & Exploded Motor/Coupling/Lanterne/Pump CAD View + 15-min Cartridge Explode
    accumCutawayCover.visible = !state.accumCutaway;
    pumpFrontCutawayCover.visible = !state.pumpCutaway;
    reliefFrontCover.visible = !state.pumpCutaway;
    clapetFrontCover.visible = !state.pumpCutaway;
    cetopFrontCover.visible = !state.pumpCutaway;
    tankFrontCutawayCover.visible = !state.tankCutaway;

    if (state.motorExplodedView) {
      motorSubGroup.position.x = -0.94;
      couplingSubGroup.position.x = -0.44;
      lanterneSubGroup.position.x = 0.08;
      pumpSubGroup.position.x = 0.66;
    } else {
      motorSubGroup.position.x = 0;
      couplingSubGroup.position.x = 0.25;
      lanterneSubGroup.position.x = 0.25;
      pumpSubGroup.position.x = 0.66;
    }

    // 15-Minute Cartridge Maintenance Mode: unbolts 4 rear CHC bolts and slides rear cover + 10-vane Cartouche out along +X
    pumpRearCoverAssembly.position.x = state.pumpCartridgeExploded ? 0.56 : 0.13;
    internalCartridgeGroup.position.x = state.pumpCartridgeExploded ? 0.27 : 0.0;

    // 2. Accumulator N2 Bladder Inward Concave Indentation + Isolation / Purge Handles + Manometer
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
    accumOilFillMesh.position.x = -1.07 + 0.8 * (0.25 + 0.75 * oilFrac);

    const vNorm = state.accumGasVolumePct / 100;
    poppetPivot.position.x = vNorm > 0.95 ? -1.32 : -1.21;

    // Vanne d'isolement lever (0 = Open aligned, +90° = Isolated closed)
    isoLeverPivot.rotation.z = state.accumIsolated ? Math.PI * 0.5 : 0;
    // Vanne de purge lever (0 = Closed, +90° = Open dumping to Tank T)
    purgeLeverPivot.rotation.y = state.accumSafetyPurged ? Math.PI * 0.5 : 0;

    // Accumulator Manometer shows actual trapped accumPressureBar!
    const accPNorm = Math.max(0, Math.min(1, state.accumPressureBar / 250));
    accNeedlePivot.rotation.z = Math.PI * 0.75 - accPNorm * Math.PI * 1.5;

    // 3. Bloc de pompe: Pump Header Gauge (drops to ~6 Bar on Mise à vide!),
    //    Clapet anti-retour Poppet Lift, Cutaway Limiteur Conical Poppet + Spring + Knob,
    //    Électrovanne mise à vide, Pressostat!
    const pumpPNorm = Math.max(
      0,
      Math.min(1, state.pumpHeaderPressureBar / 250),
    );
    pumpNeedlePivot.rotation.z = Math.PI * 0.75 - pumpPNorm * Math.PI * 1.5;

    // Clapet poppet visibly lifts +X off its seat when open, snaps left against seat when closed!
    clapetPoppetGroup.position.x = state.checkValveOpen ? 0.19 : 0.135;

    // Cutaway Limiteur de pression: conical poppet lifts +Y, spring compresses, dump gallery glows amber/red, handwheel rotates!
    const rLift = Math.max(0, Math.min(1, state.reliefValveLift01 ?? 0));
    const setpointNorm = Math.max(
      0,
      Math.min(1, ((state.reliefSetpointBar ?? 185) - 120) / 70),
    );
    reliefPoppetGroup.position.y = -0.022 + rLift * 0.036;
    reliefSpringGroup.scale.y = Math.max(
      0.52,
      1 - rLift * 0.36 - setpointNorm * 0.1,
    );
    reliefKnobPivot.rotation.y = setpointNorm * Math.PI * 2.5;
    reliefKnobPivot.position.y = 0.155 - setpointNorm * 0.018;
    reliefDumpGalleryMat.color.setHex(
      state.reliefValveDumping ? 0xf59e0b : 0x334155,
    );
    reliefDumpGalleryMat.emissive.setHex(
      state.reliefValveDumping ? 0xd97706 : 0x000000,
    );
    reliefDumpGalleryMat.emissiveIntensity = state.reliefValveDumping
      ? 1.15
      : 0;

    unloadLedMat.color.setHex(state.unloadingValveOpen ? 0x22c55e : 0x334155);
    unloadLedMat.emissive.setHex(state.unloadingValveOpen ? 0x22c55e : 0x000000);
    unloadLedMat.emissiveIntensity = state.unloadingValveOpen ? 1.4 : 0;

    pressostatLedMat.color.setHex(state.pressostatTripped ? 0x38bdf8 : 0x334155);
    pressostatLedMat.emissive.setHex(state.pressostatTripped ? 0x0ea5e9 : 0x000000);
    pressostatLedMat.emissiveIntensity = state.pressostatTripped ? 1.3 : 0;

    reliefDumpLedMat.color.setHex(state.reliefValveDumping ? 0xef4444 : 0x334155);
    reliefDumpLedMat.emissive.setHex(state.reliefValveDumping ? 0xef4444 : 0x000000);
    reliefDumpLedMat.emissiveIntensity = state.reliefValveDumping ? 1.5 : 0;

    // 4. Bloc des distributeurs: Single 24V Solenoid OR Commande Manuelle Pin shifts Tiroir left (-X) against Return Spring!
    tiroirSpoolGroup.position.x = -state.distributorSpoolPos * 0.044;
    distribSpringGroup.scale.x = Math.max(
      0.58,
      1 - Math.abs(state.distributorSpoolPos) * 0.38,
    );
    manualOverridePin.position.x = state.manualOverrideActive ? 0.312 : 0.33;
    const coilActive =
      !state.distributorCoilFault &&
      !state.manualOverrideActive &&
      Math.abs(state.distributorSpoolPos) > 0.25;
    if (state.distributorCoilFault) {
      coilA_LedMat.color.setHex(0xef4444);
      coilA_LedMat.emissive.setHex(0x991b1b);
      coilA_LedMat.emissiveIntensity = 0.65;
    } else {
      coilA_LedMat.color.setHex(coilActive ? 0x22c55e : 0x334155);
      coilA_LedMat.emissive.setHex(coilActive ? 0x22c55e : 0x000000);
      coilA_LedMat.emissiveIntensity = coilActive ? 1.6 : 0;
    }

    // 5. Electric Motor Fan + Motor Shaft + Jaw Coupling + Pump Shaft + Coaxial 10-Vane Elliptical Rotor
    //    ALL rotate coaxially around X with the EXACT SAME direction (-state.pumpShaftAngleRad)!
    const shaftRotX = -state.pumpShaftAngleRad;
    motorFanSpinGroup.rotation.x = shaftRotX;
    motorShaftSpinGroup.rotation.x = shaftRotX;
    couplingSpinGroup.rotation.x = shaftRotX;
    pumpShaftSpinGroup.rotation.x = shaftRotX;
    vaneRotorGroup.rotation.x = shaftRotX;

    // Exact analytical bi-lobed ellipse radius r(θ) so all 10 brass vanes ride flush along the elliptical cam track!
    for (const vm of vaneMeshes) {
      const localA = vm.userData.baseAngle as number;
      const worldA = localA + shaftRotX - camEllipseTilt;
      const cosW = Math.cos(worldA);
      const sinW = Math.sin(worldA);
      const camR =
        (camSemiMajor * camSemiMinor) /
        Math.sqrt(
          camSemiMinor * camSemiMinor * cosW * cosW +
            camSemiMajor * camSemiMajor * sinW * sinW,
        );
      const vaneCenterR = Math.max(0.064, camR - vaneLen * 0.5);
      vm.position.set(
        0,
        Math.cos(localA) * vaneCenterR,
        Math.sin(localA) * vaneCenterR,
      );
      vm.rotation.x = localA;
    }

    // 6. SFERALOCK Suction Ball Valve + SOLDO Rotary Drum
    const openRatio = state.suctionValveOpenPct / 100;
    suctionLeverPivot.rotation.y = (1 - openRatio) * (Math.PI * 0.5);
    soldoRotaryDrum.rotation.y = -Math.PI * 0.5 + (1 - openRatio) * Math.PI;

    // 7. Oil Tank Level, SG-127 Sight & Thermometer Column, NO->NC Float Contact
    const lvlFrac = Math.max(0.12, Math.min(1, state.oilLevelPct / 100));
    const oilBodyH = (tankH - 0.1) * lvlFrac;
    tankOilFillMesh.scale.set(1, lvlFrac, 1);
    tankOilFillMesh.position.y = -tankH * 0.5 + 0.04 + oilBodyH * 0.5;

    floatRing.position.y = -0.22 + lvlFrac * 0.42;

    sgOilInner.scale.set(1, lvlFrac, 1);
    sgOilInner.position.y = -0.175 + lvlFrac * 0.175;

    const tNorm = Math.max(0.08, Math.min(1, (state.oilTempC + 10) / 110));
    sgThermoBar.scale.set(1, tNorm, 1);
    sgThermoBar.position.y = -0.14 + tNorm * 0.14;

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

    // 8. Return Filter Black Rubber Sleeve (`Manchon`) + Internal Fin de course + By-pass Relief Valve
    const infNorm = state.filterBladderInflationPct / 100;
    filterInternalBladder.scale.set(
      0.7 + 0.65 * infNorm,
      0.65 + 0.6 * infNorm,
      0.7 + 0.65 * infNorm,
    );
    filterInternalBladder.position.y = 0.08 + 0.045 * infNorm;
    filterInternalBladderMat.color.setHex(0x18181b);
    filterInternalBladderMat.emissive.setHex(0x09090b);
    filterInternalBladderMat.emissiveIntensity = 0.14;

    internalFcLeverPivot.rotation.z = state.filterCloggedTripped ? 0.26 : -0.12;

    // By-pass poppet visibly lifts upward compressing spring when filterBypassOpen is true!
    bypassPoppetMesh.position.y = state.filterBypassOpen ? 0.105 : 0.072;
    bypassSpringMesh.scale.y = state.filterBypassOpen ? 0.55 : 1.0;
    bypassSpringMesh.position.y = state.filterBypassOpen ? 0.123 : 0.11;

    cloggingPinMat.color.setHex(
      state.filterCloggedTripped ? 0xef4444 : 0x22c55e,
    );
    cloggingPinMat.emissive.setHex(
      state.filterCloggedTripped ? 0xef4444 : 0x16a34a,
    );
    cloggingPinMat.emissiveIntensity = state.filterCloggedTripped ? 1.5 : 0.65;
    cloggingPopPin.position.y = state.filterCloggedTripped ? 0.34 : 0.28;

    // 9. Électrovanne d'eau (Water Solenoid) & Test Hydraulic Cylinder + Air Bubbles
    waterSolenoidLedMat.color.setHex(state.coolerWaterOn ? 0x38bdf8 : 0x334155);
    waterSolenoidLedMat.emissive.setHex(state.coolerWaterOn ? 0x0284c7 : 0x000000);
    waterSolenoidLedMat.emissiveIntensity = state.coolerWaterOn ? 1.35 : 0;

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
