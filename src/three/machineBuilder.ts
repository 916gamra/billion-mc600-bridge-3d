import * as THREE from 'three';
import {
  MACHINE_DIMENSIONS as D,
  MachinePartId,
} from '../data/machineSchema';

import { solveHydroMechanicalClamping } from './assemblies/hydroMechanicalKinematics';
import {
  PlungerLockCylinderHandle,
  buildPlungerLockCylinderAssembly,
} from './assemblies/plungerLockCylinderAssembly';
import {
  VToggleApproachHandle,
  buildVToggleApproachAssembly,
} from './assemblies/vToggleApproachAssembly';
import {
  LubricationPumpHandle,
  buildLubricationPumpAssembly,
} from './assemblies/lubricationPumpAssembly';
import { INITIAL_LUBE_PUMP_STATE } from './assemblies/lubricationPumpState';
import {
  INITIAL_INJECTION_TUNING,
  solveInjectionUnitKinematics,
} from './assemblies/injectionUnitKinematics';
import {
  InjectionValvesHandle,
  buildInjectionValvesAssembly,
} from './assemblies/injectionValvesAssembly';
import {
  InjectionReglettesHandle,
  buildInjectionReglettesAssembly,
} from './assemblies/injectionReglettesAssembly';
import {
  RadialPistonMotorHandle,
  buildRadialPistonMotorAssembly,
} from './assemblies/radialPistonMotorAssembly';
import {
  MachinePipingHandle,
  buildMachinePipingAssembly,
} from './assemblies/machinePipingAssembly';
import {
  MachineSensorHarnessHandle,
  buildMachineSensorHarnessAssembly,
} from './assemblies/machineSensorHarnessAssembly';

export interface MachinePartHandle {
  partId: MachinePartId;
  materials: THREE.MeshStandardMaterial[];
  baseEmissiveHex: number[];
}

export interface MachineBuildResult {
  rootGroup: THREE.Group;
  /** 1. Stationary base frame, hydraulic power pack, oil tank, fixed platens, tie-bars, safety doors */
  baseGroup: THREE.Group;
  /** 2. Articulated clamping unit: moving platen, modular Plunger 140T + Single V-Toggle, split mold, hydraulic ejector */
  clampingGroup: THREE.Group;
  /** 3. Movable injection carriage: hot-oil Bakelite barrel, nozzle, hopper, helical screw, twin cylinders, hydraulic motor */
  injectionGroup: THREE.Group;

  // Phase-2/3 kinematic & inspection sub-groups
  safetyDoorsGroup: THREE.Group;
  frontSafetyDoor: THREE.Group;
  rearSafetyDoor: THREE.Group;
  movingPlatenGroup: THREE.Group;
  plungerLockAssembly: PlungerLockCylinderHandle;
  vToggleApproachAssembly: VToggleApproachHandle;
  movingMoldGroup: THREE.Group;
  fixedMoldGroup: THREE.Group;
  moldEjectorBatteryGroup: THREE.Group;
  moldReturnSpringMeshes: THREE.Mesh[];
  ejectedBakelitePartGroup: THREE.Group;
  ejectorGroup: THREE.Group;
  carriageGroup: THREE.Group;
  barrelGroup: THREE.Group;
  barrelFrontCutawayGroup: THREE.Group;
  screwGroup: THREE.Group;
  clapetRingGroup: THREE.Group;
  clapetFlowMesh: THREE.Mesh;
  meltCushionMesh: THREE.Mesh;
  hopperGroup: THREE.Group;
  hopperPowderFillMesh: THREE.Mesh;
  injectionMotorSledGroup: THREE.Group;
  hydMotorGroup: THREE.Group;
  manifoldGroup: THREE.Group;

  // Dynamic sensor/actuator visual handles
  ad1WiperGroup: THREE.Group;
  ad2WiperGroup: THREE.Group;
  pumpShaftGroup: THREE.Group;
  degasVentGroup: THREE.Group;
  doorCamSpoolGroup: THREE.Group;
  doorCamLedMat: THREE.MeshStandardMaterial;
  solenoidLedMats: Map<string, THREE.MeshStandardMaterial>;
  sensorLedMats: Map<string, THREE.MeshStandardMaterial>;
  heaterGlowMats: THREE.MeshStandardMaterial[];
  lubricationPump: LubricationPumpHandle;
  injectionValvesAssembly: InjectionValvesHandle;
  injectionReglettesAssembly: InjectionReglettesHandle;
  radialPistonMotorAssembly: RadialPistonMotorHandle;
  machinePipingAssembly: MachinePipingHandle;
  machineSensorHarnessAssembly: MachineSensorHarnessHandle;

  partHandles: Map<MachinePartId, MachinePartHandle>;
  interactables: THREE.Object3D[];
  dispose: () => void;
}

/**
 * Pure parametric helix curve along +X for the Bakelite plasticizing screw flights.
 * Negative angular pitch matches right-hand mold feed thread so reverse unscrewing
 * (`screwSpinRad` decreasing) visibly conveys Bakelite forward (`-X`) toward nozzle!
 */
class ScrewHelixCurve extends THREE.Curve<THREE.Vector3> {
  private readonly startX: number;
  private readonly length: number;
  private readonly radius: number;
  private readonly turns: number;

  constructor(startX: number, length: number, radius: number, turns: number) {
    super();
    this.startX = startX;
    this.length = length;
    this.radius = radius;
    this.turns = turns;
  }

  getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const angle = -t * Math.PI * 2 * this.turns;
    const x = this.startX + t * this.length;
    const y = Math.cos(angle) * this.radius;
    const z = Math.sin(angle) * this.radius;
    return optionalTarget.set(x, y, z);
  }
}

interface ResourceTracker {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
}

function trackGeo<T extends THREE.BufferGeometry>(
  tracker: ResourceTracker,
  geo: T,
): T {
  tracker.geometries.add(geo);
  return geo;
}

function trackMat<T extends THREE.Material>(
  tracker: ResourceTracker,
  mat: T,
): T {
  tracker.materials.add(mat);
  return mat;
}

function trackTex<T extends THREE.Texture>(
  tracker: ResourceTracker,
  tex: T,
): T {
  tracker.textures.add(tex);
  return tex;
}

function createNameplateTexture(
  tracker: ResourceTracker,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181e26';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Brushed metallic border & corner rivets
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  // BILLION red header stripe
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(28, 28, 300, 198);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 66px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BILLION', 178, 108);

  ctx.font = '700 22px monospace';
  ctx.fillStyle = '#fecaca';
  ctx.fillText('OYONNAX · FRANCE', 178, 174);

  // Model & technical specs
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 54px monospace';
  ctx.fillText('H 485 / 140', 362, 92);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 26px monospace';
  ctx.fillText('THERMODUR · BAKÉLITE · 140 TONNES', 362, 148);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 21px monospace';
  ctx.fillText('MOTEUR 18.5 kW  |  HUILE ISO HM 46  |  MC600AM', 362, 196);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(tracker, tex);
}

/**
 * Generates an authentic high-resolution replica of the real color-coded BILLION
 * Preventive Maintenance Schedule sticker adhered to the machine frame
 * (5 – 2 – Entretien – Périodicités · Mobilux EP1 / Mobil Vactra 3 / Mobil DTE 25).
 */
function drawPlaqueStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function createPreventivePlaqueTexture(
  tracker: ResourceTracker,
  maxAniso: number,
): THREE.CanvasTexture {
  const W = 1536;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Warm matte industrial vinyl paper (deep ink + thicker vector strokes stay crisp at 3D mip distances)
  ctx.fillStyle = '#d3cec2';
  ctx.fillRect(0, 0, W, H);
  // Subtle industrial parchment tone border inside outer trim
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  const ink = '#090d14';
  const strokePolyline = (pts: ReadonlyArray<[number, number]>, width = 3.2) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
  };

  // Top-left solid ★ + Analog Clock Dial (exact position matching real BILLION sticker)
  ctx.fillStyle = ink;
  drawPlaqueStar(ctx, 146, 56, 17, 7.5);

  const clkX = 96;
  const clkY = 166;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(clkX, clkY, 44, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.lineWidth = i % 3 === 0 ? 4 : 2.5;
    ctx.beginPath();
    ctx.moveTo(clkX + Math.cos(a) * 32, clkY + Math.sin(a) * 32);
    ctx.lineTo(clkX + Math.cos(a) * 42, clkY + Math.sin(a) * 42);
    ctx.stroke();
  }
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(clkX, clkY);
  ctx.lineTo(clkX - 18, clkY - 12);
  ctx.moveTo(clkX, clkY);
  ctx.lineTo(clkX + 20, clkY + 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(clkX, clkY, 4, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal periodicity rails (★, 3000, 1000, 300, 50, 8)
  const rails: Array<{ label: string; y: number }> = [
    { label: '', y: 58 },
    { label: '3000', y: 98 },
    { label: '1000', y: 138 },
    { label: '300', y: 178 },
    { label: '50', y: 218 },
    { label: '8', y: 258 },
  ];
  ctx.fillStyle = ink;
  ctx.font = 'bold 22px "Arial", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const r of rails) {
    if (r.label) ctx.fillText(r.label, 198, r.y);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(r.label ? 204 : 166, r.y);
    ctx.lineTo(1494, r.y);
    ctx.stroke();
  }

  // Exact 36 points with authentic colors + 90-degree stepped orthogonal leader polylines
  type DotDef = {
    n: string;
    x: number;
    y: number;
    fill: string;
    text?: string;
    path: Array<[number, number]>;
  };
  const P = '#b57cc4';
  const O = '#df5b2b';
  const B = '#2589c7';
  const G = '#30a46c';
  const Y = '#dfd082';
  const BR = '#78492a';
  const WH = '#f8fafc';

  const dots: DotDef[] = [
    { n: '1', x: 244, y: 98, fill: O, path: [[244, 114], [244, 676], [516, 676]] },
    { n: '2', x: 274, y: 258, fill: Y, text: ink, path: [[274, 274], [274, 646], [516, 646]] },
    { n: '3', x: 304, y: 218, fill: O, path: [[304, 234], [304, 624], [520, 624]] },
    { n: '4', x: 344, y: 178, fill: P, path: [[344, 194], [344, 412], [534, 412]] },
    { n: '5', x: 376, y: 178, fill: P, path: [[376, 194], [376, 428], [556, 428]] },
    { n: '6', x: 408, y: 178, fill: P, path: [[408, 194], [408, 558], [548, 558]] },
    { n: '7', x: 444, y: 58, fill: WH, text: ink, path: [[444, 74], [444, 386], [492, 386]] },
    { n: '8', x: 484, y: 178, fill: P, path: [[484, 194], [484, 372], [608, 372], [608, 412]] },
    { n: '9', x: 516, y: 178, fill: P, path: [[516, 194], [516, 360], [648, 360], [648, 434]] },
    { n: '10', x: 548, y: 178, fill: P, path: [[548, 194], [548, 348], [678, 348], [678, 466]] },
    { n: '11', x: 580, y: 178, fill: P, path: [[580, 194], [580, 336], [708, 336], [708, 520]] },
    { n: '12', x: 612, y: 178, fill: P, path: [[612, 194], [612, 326], [736, 326], [736, 436]] },
    { n: '13', x: 644, y: 178, fill: P, path: [[644, 194], [644, 316], [766, 316], [766, 440]] },
    { n: '14', x: 676, y: 178, fill: P, path: [[676, 194], [676, 306], [794, 306], [794, 528]] },
    { n: '15', x: 710, y: 258, fill: Y, text: ink, path: [[710, 274], [710, 624], [566, 624]] },
    { n: '16', x: 746, y: 178, fill: P, path: [[746, 194], [746, 338], [818, 338], [818, 482]] },
    { n: '17', x: 778, y: 178, fill: P, path: [[778, 194], [778, 350], [834, 350], [834, 434]] },
    { n: '18', x: 810, y: 178, fill: P, path: [[810, 194], [810, 362], [850, 362], [850, 528]] },
    { n: '19', x: 848, y: 258, fill: G, text: ink, path: [[848, 274], [848, 578], [888, 578]] },
    { n: '20', x: 880, y: 258, fill: G, text: ink, path: [[880, 274], [880, 414], [918, 414]] },
    { n: '21', x: 938, y: 58, fill: WH, text: ink, path: [[938, 74], [938, 594], [1082, 594]] },
    { n: '22', x: 968, y: 58, fill: WH, text: ink, path: [[968, 74], [968, 636], [1048, 636]] },
    { n: '23', x: 998, y: 58, fill: WH, text: ink, path: [[998, 74], [998, 392]] },
    { n: '24', x: 1028, y: 58, fill: WH, text: ink, path: [[1028, 74], [1028, 636]] },
    { n: '25', x: 1058, y: 58, fill: BR, path: [[1058, 74], [1058, 578], [1166, 578]] },
    { n: '26', x: 1102, y: 258, fill: G, text: ink, path: [[1102, 274], [1102, 540], [1152, 540]] },
    { n: '27', x: 1146, y: 178, fill: P, path: [[1146, 194], [1146, 404], [1180, 404]] },
    { n: '28', x: 1180, y: 138, fill: P, path: [[1180, 154], [1180, 376], [1238, 376], [1238, 418]] },
    { n: '29', x: 1218, y: 58, fill: BR, path: [[1218, 74], [1218, 344], [1302, 344], [1302, 412]] },
    { n: '30', x: 1254, y: 138, fill: P, path: [[1254, 154], [1254, 360], [1282, 360], [1282, 434]] },
    { n: '31', x: 1290, y: 178, fill: P, path: [[1290, 194], [1290, 382], [1316, 382], [1316, 446]] },
    { n: '32', x: 1330, y: 58, fill: B, path: [[1330, 74], [1330, 412]] },
    { n: '33', x: 1364, y: 58, fill: WH, text: ink, path: [[1364, 74], [1364, 650], [1328, 650]] },
    { n: '34', x: 1396, y: 98, fill: BR, path: [[1396, 114], [1396, 682], [1318, 682]] },
    { n: '35', x: 1428, y: 98, fill: B, path: [[1428, 114], [1428, 706], [1356, 706]] },
    { n: '36', x: 1462, y: 258, fill: Y, text: ink, path: [[1462, 274], [1462, 668], [1374, 668]] },
  ];

  for (const d of dots) {
    strokePolyline(d.path, 3.0);
  }

  // Detailed BILLION H-Series Machine Cross-Section Outline (center band y = 350..742)
  ctx.fillStyle = '#c4bfb2';
  ctx.fillRect(390, 560, 990, 178);
  ctx.fillRect(508, 392, 448, 172);
  ctx.fillRect(1080, 362, 290, 198);

  // Welded base bed + cutaway windows
  strokePolyline([[388, 560], [1388, 560], [1388, 738], [388, 738], [388, 560]], 3.2);
  // Central drip pocket
  strokePolyline([[664, 594], [798, 594], [798, 728], [664, 728], [664, 594]], 2.6);
  // Left lubrication reservoir tank (Points 1, 2, 3, 15)
  strokePolyline([[512, 608], [574, 608], [574, 718], [512, 718], [512, 608]], 2.8);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(516, 658, 54, 54);
  strokePolyline([[506, 602], [580, 602], [580, 622], [506, 622]], 2.2);

  // Right hydraulic bay (Motor + Pump + Cooler + Suction Strainer)
  strokePolyline([[950, 588], [1372, 588], [1372, 726], [950, 726], [950, 588]], 2.8);
  // Electric motor & pump inside right bay
  strokePolyline([[992, 626], [1166, 626], [1166, 702], [992, 702], [992, 626]], 2.8);
  for (let fx = 1044; fx <= 1142; fx += 14) {
    strokePolyline([[fx, 632], [fx, 696]], 1.8);
  }
  strokePolyline([[1242, 646], [1328, 646], [1328, 694], [1242, 694], [1242, 646]], 2.6);
  // Side oil gauge & breather on far right (Point 36)
  strokePolyline([[1372, 634], [1384, 634], [1384, 698], [1372, 698]], 2.4);

  // Clamping Unit: Stepped Cylinder (left), Rear Platen, Tie-Bars, V-Toggle, Moving Platen, Fixed Platen
  strokePolyline([[298, 434], [344, 434], [344, 412], [486, 412], [486, 546], [344, 546], [344, 524], [298, 524], [298, 434]], 3.2);
  // Locknuts & Rear Platen (Sommier)
  strokePolyline([[486, 386], [566, 386], [566, 560], [486, 560], [486, 386]], 3.4);
  strokePolyline([[466, 396], [486, 396], [486, 432], [466, 432]], 2.6);
  strokePolyline([[466, 524], [486, 524], [486, 560], [466, 560]], 2.6);
  // Moving Platen + Toggle Links
  strokePolyline([[706, 402], [790, 402], [790, 560], [706, 560], [706, 402]], 3.4);
  strokePolyline([[566, 442], [634, 496], [706, 442]], 3.0);
  strokePolyline([[566, 522], [634, 496], [706, 522]], 3.0);
  // Top & Bottom Tie-Bars spanning all platens
  strokePolyline([[566, 408], [946, 408], [946, 424], [566, 424]], 2.8);
  strokePolyline([[566, 536], [946, 536], [946, 552], [566, 552]], 2.8);
  // Fixed Platen & Mold cavity block
  strokePolyline([[908, 388], [954, 388], [954, 560], [908, 560], [908, 388]], 3.4);
  strokePolyline([[818, 416], [908, 416], [908, 544], [818, 544], [818, 416]], 2.6);
  // Cooler Grid (Point 23)
  strokePolyline([[968, 394], [1044, 394], [1044, 476], [968, 476], [968, 394]], 2.8);
  for (let gx = 980; gx <= 1034; gx += 12) {
    strokePolyline([[gx, 402], [gx, 468]], 1.8);
  }
  for (let gy = 410; gy <= 462; gy += 14) {
    strokePolyline([[974, gy], [1038, gy]], 1.8);
  }

  // Injection Unit: Barrel, Tapered Hopper, 5-Star Radial Motor
  strokePolyline([[954, 456], [1166, 456], [1166, 504], [954, 504]], 3.0);
  strokePolyline([[1076, 360], [1192, 360], [1174, 456], [1128, 456], [1076, 360]], 3.0);
  strokePolyline([[1166, 416], [1372, 416], [1372, 528], [1166, 528], [1166, 416]], 3.0);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(1284, 472, 36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(1284, 472, 16, 0, Math.PI * 2);
  ctx.stroke();

  // Draw crisp color-coded numbered dots AFTER lines & machine drawing so dots pop cleanly
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px "Arial", sans-serif';
  for (const d of dots) {
    ctx.fillStyle = d.fill;
    ctx.beginPath();
    ctx.arc(d.x, d.y, 16.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = d.text ?? '#ffffff';
    ctx.fillText(d.n, d.x, d.y + 1);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Bottom Authentic Mobil Legend Table + 8 Vector Pictograms + BILLION Mobil Badge
  // ═══════════════════════════════════════════════════════════════════════════
  const tblY = 762;
  const rowH = 74;
  const c1 = 36;
  const c2 = 216;
  const c3 = 548;
  const c4 = 846;
  const c5 = 1172;

  // Row backgrounds (faithful BILLION sticker color bands)
  const fills: Array<[number, number, number, number, string]> = [
    [c1, tblY, c3 - c1, rowH, '#b57cc4'],
    [c1, tblY + rowH, c3 - c1, rowH, '#df5b2b'],
    [c1, tblY + rowH * 2, c3 - c1, rowH, '#4d9ec9'],
    [c3, tblY, c4 - c3, rowH, '#30a46c'],
    [c3, tblY + rowH, c4 - c3, rowH, '#dcd082'],
    [c3, tblY + rowH * 2, c4 - c3, rowH, '#78492a'],
    [c4, tblY, c5 - c4, rowH * 3, '#d6d2c7'],
  ];
  for (const [x, y, w, h, bg] of fills) {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
  }

  // Crisp table grid borders
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.8;
  ctx.strokeRect(c1, tblY, c5 - c1, rowH * 3);
  for (const cx of [c2, c3, c4]) {
    ctx.beginPath();
    ctx.moveTo(cx, tblY);
    ctx.lineTo(cx, tblY + rowH * 3);
    ctx.stroke();
  }
  for (let r = 1; r <= 2; r++) {
    ctx.beginPath();
    ctx.moveTo(c1, tblY + r * rowH);
    ctx.lineTo(c5, tblY + r * rowH);
    ctx.stroke();
  }

  // Left Col: Lubricant names & Mobil grades
  const lubRows = [
    { name: 'MOBILUX EP 1', sub: 'N.L.G.I. 310-340' },
    { name: 'MOBIL VACTRA 3', sub: 'ISO L G 150' },
    { name: 'MOBIL DTE 25', sub: 'ISO L HM 46' },
  ];
  lubRows.forEach((lr, idx) => {
    const cy = tblY + idx * rowH;
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px "Arial", sans-serif';
    ctx.fillText(lr.name, (c1 + c2) * 0.5, cy + 25);
    ctx.font = 'bold 16px "Arial", sans-serif';
    ctx.fillText(lr.sub, (c1 + c2) * 0.5, cy + 51);
  });

  // Pictogram 1: Grease Gun (Row 1 Col 2)
  strokePolyline([[234, tblY + 56], [308, tblY + 26], [318, tblY + 34], [244, tblY + 64], [234, tblY + 56]], 2.6);
  strokePolyline([[314, tblY + 30], [344, tblY + 18]], 2.4);
  strokePolyline([[284, tblY + 46], [300, tblY + 60]], 2.6);
  // Pictogram 2: Oil Can (Row 2 Col 2)
  const yR2 = tblY + rowH;
  strokePolyline([[244, yR2 + 52], [292, yR2 + 52], [286, yR2 + 28], [250, yR2 + 28], [244, yR2 + 52]], 2.6);
  strokePolyline([[290, yR2 + 34], [340, yR2 + 24]], 2.4);
  strokePolyline([[244, yR2 + 32], [228, yR2 + 38], [244, yR2 + 48]], 2.4);
  // Pictogram 3: Oil Drum / Barrel (Row 3 Col 2)
  const yR3 = tblY + rowH * 2;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(252, yR3 + 37, 13, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  strokePolyline([[252, yR3 + 15], [326, yR3 + 15]], 2.6);
  strokePolyline([[252, yR3 + 59], [326, yR3 + 59]], 2.6);
  ctx.beginPath();
  ctx.ellipse(326, yR3 + 37, 11, 22, 0, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  strokePolyline([[278, yR3 + 15], [278, yR3 + 59]], 2.0);
  strokePolyline([[302, yR3 + 15], [302, yR3 + 59]], 2.0);

  // Col 2 point numbers
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px "Arial", sans-serif';
  ctx.fillText('4 - 5 - 6 - 8 - 9', 446, tblY + 17);
  ctx.fillText('- 10 - 11 - 12 - 13', 446, tblY + 34);
  ctx.fillText('- 14 - 16 - 17 - 18', 446, tblY + 50);
  ctx.fillText('- 27 - 28 - 31', 446, tblY + 65);
  ctx.font = 'bold 20px "Arial", sans-serif';
  ctx.fillText('3', 446, yR2 + 39);
  ctx.fillText('35', 446, yR3 + 39);

  // Col 3 Pictograms + Labels (Green Gloved Hand, Yellow Eye, Brown Diamond Filter)
  // Gloved hand
  strokePolyline([[568, tblY + 18], [626, tblY + 18], [634, tblY + 26], [622, tblY + 34], [634, tblY + 42], [620, tblY + 56], [568, tblY + 56], [568, tblY + 18]], 2.6);
  ctx.fillStyle = ink;
  ctx.font = 'bold 20px "Arial", sans-serif';
  ctx.fillText('19 - 20 - 26', 746, tblY + 38);
  // Eye
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(564, yR2 + 37);
  ctx.quadraticCurveTo(604, yR2 + 16, 644, yR2 + 37);
  ctx.quadraticCurveTo(604, yR2 + 58, 564, yR2 + 37);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(604, yR2 + 37, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillText('2 - 15 - 36', 746, yR2 + 38);
  // Brown Diamond Filter
  strokePolyline([[604, yR3 + 12], [636, yR3 + 37], [604, yR3 + 62], [572, yR3 + 37], [604, yR3 + 12]], 2.6);
  ctx.setLineDash([5, 4]);
  strokePolyline([[574, yR3 + 37], [634, yR3 + 37]], 2.2);
  ctx.setLineDash([]);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('25 - 29 - 34', 746, yR3 + 38);

  // Col 4 Pictograms + Labels (Twin-arrow box, Lab flask+microscope, ★ Specific Maintenance)
  strokePolyline([[874, tblY + 20], [916, tblY + 20], [916, tblY + 56], [874, tblY + 56], [874, tblY + 20]], 2.4);
  strokePolyline([[895, tblY + 8], [895, tblY + 68]], 2.4);
  ctx.fillStyle = ink;
  ctx.font = 'bold 20px "Arial", sans-serif';
  ctx.fillText('1 - 30 - 32', 1054, tblY + 38);

  // Flask + microscope
  strokePolyline([[876, yR2 + 18], [876, yR2 + 34], [862, yR2 + 56], [892, yR2 + 56], [878, yR2 + 34]], 2.4);
  strokePolyline([[912, yR2 + 20], [928, yR2 + 44], [904, yR2 + 56], [934, yR2 + 56]], 2.4);
  ctx.fillText('35', 1054, yR2 + 38);

  // Specific maintenance star cell
  ctx.fillStyle = ink;
  drawPlaqueStar(ctx, 870, yR3 + 22, 14, 6);
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px "Arial", sans-serif';
  ctx.fillText('ENTRETIEN SPECIFIQUE', 1028, yR3 + 17);
  ctx.font = '12px "Arial", sans-serif';
  ctx.fillText('Special maintenance - Spezielle Wartung', 1028, yR3 + 34);
  ctx.font = 'bold 17px "Arial", sans-serif';
  ctx.fillText('7 - 21 - 22 - 23 - 24 - 25 - 29', 1028, yR3 + 52);
  ctx.fillText('- 32 - 33', 1028, yR3 + 67);

  // Far-Right BILLION / Mobil Branding Block
  const bCx = (c5 + W - 32) * 0.5;
  ctx.fillStyle = '#c81e1e';
  ctx.fillRect(c5 + 24, tblY + 12, W - 32 - (c5 + 24) - 18, 66);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 44px "Arial Black", sans-serif';
  ctx.fillText('BILLION', bCx - 8, tblY + 48);

  ctx.fillStyle = ink;
  ctx.font = 'bold 20px "Arial", sans-serif';
  ctx.fillText('préconise les lubrifiants', bCx - 4, tblY + 114);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 52px "Arial Black", sans-serif';
  ctx.fillText('Mobil', bCx - 4, tblY + 176);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(tracker, tex);
}

function createGaugeDialTexture(
  tracker: ResourceTracker,
  label: string,
  maxBar: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Ticks
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const x1 = 128 + Math.cos(a) * 86;
    const y1 = 128 + Math.sin(a) * 86;
    const x2 = 128 + Math.cos(a) * 106;
    const y2 = 128 + Math.sin(a) * 106;
    ctx.strokeStyle = i >= 8 ? '#dc2626' : '#0f172a';
    ctx.lineWidth = i % 2 === 0 ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Needle
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(182, 76);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(128, 128, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 178);
  ctx.font = '700 18px monospace';
  ctx.fillStyle = '#475569';
  ctx.fillText(maxBar, 128, 206);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return trackTex(tracker, tex);
}

function createManifoldPortsTexture(
  tracker: ResourceTracker,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);

  const items = [
    { x: 64, label: 'P', sub: 'PRESSION', col: '#ef4444' },
    { x: 192, label: 'T', sub: 'TANK (RET)', col: '#22c55e' },
    { x: 320, label: 'A', sub: 'VERIN +', col: '#38bdf8' },
    { x: 448, label: 'B', sub: 'VERIN -', col: '#f59e0b' },
  ];
  for (const it of items) {
    ctx.fillStyle = it.col;
    ctx.beginPath();
    ctx.arc(it.x, 48, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#090d14';
    ctx.font = '900 32px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.label, it.x, 49);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 16px monospace';
    ctx.fillText(it.sub, it.x, 98);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(tracker, tex);
}

function createManifoldStationPlateTexture(
  tracker: ResourceTracker,
  codeA: string,
  codeB: string,
  subtitle: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 240);

  // Top code (A coil)
  ctx.fillStyle = '#38bdf8';
  ctx.font = '900 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(codeA, 128, 42);

  // ISO 4/3 3-box center symbol
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 84, 66, 62);
  ctx.strokeRect(94, 84, 68, 62);
  ctx.strokeRect(162, 84, 66, 62);

  // Crossed arrows (box A)
  ctx.beginPath();
  ctx.moveTo(42, 136);
  ctx.lineTo(80, 94);
  ctx.moveTo(42, 94);
  ctx.lineTo(80, 136);
  ctx.stroke();

  // Tandem/Closed center (box 0)
  ctx.beginPath();
  ctx.moveTo(110, 96);
  ctx.lineTo(110, 108);
  ctx.moveTo(146, 96);
  ctx.lineTo(146, 108);
  ctx.moveTo(110, 136);
  ctx.lineTo(110, 124);
  ctx.lineTo(146, 124);
  ctx.lineTo(146, 136);
  ctx.stroke();

  // Parallel arrows (box B)
  ctx.beginPath();
  ctx.moveTo(176, 94);
  ctx.lineTo(176, 136);
  ctx.moveTo(214, 94);
  ctx.lineTo(214, 136);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px monospace';
  ctx.fillText(subtitle, 128, 174);

  // Bottom code (B coil)
  ctx.fillStyle = '#f59e0b';
  ctx.font = '900 34px monospace';
  ctx.fillText(codeB, 128, 214);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(tracker, tex);
}

function createOilBoilerFaceTexture(
  tracker: ResourceTracker,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 492);

  // Header band
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(22, 22, 468, 92);
  ctx.fillStyle = '#0c0a09';
  ctx.font = '900 30px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('THERMORÉGULATEUR 380V', 256, 54);
  ctx.font = '800 18px "IBM Plex Mono", monospace';
  ctx.fillText('HUILE CALOPORTEUSE · AUTONOME', 256, 92);

  // Dual digital PID temperature readout (PV / SV)
  ctx.fillStyle = '#020617';
  ctx.fillRect(42, 134, 428, 150);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 134, 428, 150);

  ctx.fillStyle = '#fb923c';
  ctx.font = '900 58px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('85.0°C', 442, 188);
  ctx.fillStyle = '#22c55e';
  ctx.font = '800 36px "IBM Plex Mono", monospace';
  ctx.fillText('SV 85°C', 442, 248);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.fillText('PV MESURE', 62, 182);
  ctx.fillText('CONSIGNE', 62, 248);

  // Status indicators (POMPE / CHAUFFE 380V / EAU SERPENTIN / FLOTTEUR FC)
  const badges = [
    { x: 42, y: 304, label: 'POMPE ENGR.', fill: '#22c55e', fg: '#052e16' },
    { x: 266, y: 304, label: 'CHAUFFE 380V', fill: '#f97316', fg: '#431407' },
    { x: 42, y: 368, label: 'EAU SERPENTIN', fill: '#0ea5e9', fg: '#082f49' },
    { x: 266, y: 368, label: 'FLOTTEUR FC OK', fill: '#10b981', fg: '#022c22' },
  ];
  for (const b of badges) {
    ctx.fillStyle = b.fill;
    ctx.fillRect(b.x, b.y, 204, 48);
    ctx.fillStyle = b.fg;
    ctx.font = '800 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + 102, b.y + 25);
  }

  // Footer note
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fdba74';
  ctx.font = '700 18px "IBM Plex Mono", monospace';
  ctx.fillText('CIRCUIT FERMÉ · REFROID. EAU FROIDE', 256, 456);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(tracker, tex);
}

function createFloorGridTexture(
  tracker: ResourceTracker,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#111822';
  ctx.fillRect(0, 0, 512, 512);

  // Fine grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Major industrial floor tiles
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 510, 510);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 12);
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(tracker, tex);
}

function createContactShadowTexture(
  tracker: ResourceTracker,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  const grad = ctx.createRadialGradient(256, 128, 36, 256, 128, 236);
  grad.addColorStop(0, 'rgba(2, 6, 14, 0.84)');
  grad.addColorStop(0.62, 'rgba(2, 6, 14, 0.48)');
  grad.addColorStop(1, 'rgba(2, 6, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return trackTex(tracker, tex);
}

function createDiamondPlateTexture(
  tracker: ResourceTracker,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Glossy black enameled diamond-tread steel platform (`tôle larmée noire`)
  ctx.fillStyle = '#141922';
  ctx.fillRect(0, 0, 512, 512);

  const step = 32;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const cx = x + step * 0.5;
      const cy = y + step * 0.5;
      const angle = ((x / step + y / step) % 2 === 0 ? 1 : -1) * (Math.PI / 4);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // Raised metallic diamond lug highlight
      ctx.fillStyle = '#2d3748';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4a5568';
      ctx.beginPath();
      ctx.ellipse(-1.2, -0.8, 7.5, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Subtle folded perimeter bevel border
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 500);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return trackTex(tracker, tex);
}

function createPlatformScaleDisplayTexture(
  tracker: ResourceTracker,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 280;
  const ctx = canvas.getContext('2d')!;

  // Brushed stainless steel outer casing border
  const bgGrad = ctx.createLinearGradient(0, 0, 512, 280);
  bgGrad.addColorStop(0, '#e2e8f0');
  bgGrad.addColorStop(0.5, '#cbd5e1');
  bgGrad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 280);

  // Inner dark charcoal instrument fascia
  ctx.fillStyle = '#334155';
  ctx.fillRect(16, 16, 480, 248);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 480, 248);

  // Header strip
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('BALANCE ÉLECTRONIQUE · MAX 150 kg · d=10 g', 28, 36);

  // Left 3 Red 7-Segment LED Windows (WEIGHT / UNIT / TOTAL) matching photo
  const rows = [
    { label: 'WEIGHT (kg)', val: '  1.25', y: 48, dot: true },
    { label: 'TARE / d(g)', val: '  0.00', y: 118, dot: true },
    { label: 'TOTAL (kg)', val: '  1.25', y: 188, dot: false },
  ];
  for (const r of rows) {
    ctx.fillStyle = '#090d14';
    ctx.fillRect(28, r.y, 232, 56);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, r.y, 232, 56);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(r.label, 35, r.y + 14);

    if (r.dot) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(42, r.y + 36, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing Red 7-Segment LED readout
    ctx.fillStyle = '#ff2a2a';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(r.val, 248, r.y + 46);
    ctx.textAlign = 'left';
  }

  // Right Tactile Keypad (4x4 green/teal/grey membrane keys matching photo)
  const keys = [
    ['7', '8', '9', 'C'],
    ['4', '5', '6', 'ADD'],
    ['1', '2', '3', 'TARE'],
    ['0', '.', 'ZERO', 'M+'],
  ];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const kx = 280 + col * 51;
      const ky = 48 + row * 50;
      const isFunc = col >= 2 && row >= 2;
      ctx.fillStyle = isFunc ? '#0d9488' : '#475569';
      ctx.fillRect(kx, ky, 45, 42);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(kx, ky, 45, 42);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(keys[row][col], kx + 22.5, ky + 26);
    }
  }
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return trackTex(tracker, tex);
}

/**
 * Builds the complete, phase-2-ready 3D Digital Twin of the BILLION H 485/140
 * Bakelite Injection Molding Machine with 3 clean top-level kinematic groups:
 * `baseGroup`, `clampingGroup`, and `injectionGroup`.
 */
export function buildBillionMachine(
  maxAniso = 4,
  enableShadows = true,
): MachineBuildResult {
  const tracker: ResourceTracker = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };

  const partHandles = new Map<MachinePartId, MachinePartHandle>();
  const interactables: THREE.Object3D[] = [];

  // Per-part isolated material factory so highlighting one part never tints another
  const createPartMat = (
    partId: MachinePartId,
    params: THREE.MeshStandardMaterialParameters,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(tracker, new THREE.MeshStandardMaterial(params));
    let handle = partHandles.get(partId);
    if (!handle) {
      handle = { partId, materials: [], baseEmissiveHex: [] };
      partHandles.set(partId, handle);
    }
    handle.materials.push(mat);
    handle.baseEmissiveHex.push(mat.emissive.getHex());
    return mat;
  };

  const makeMesh = (
    partId: MachinePartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = enableShadows && castShadow;
    mesh.receiveShadow = enableShadows && receiveShadow;
    mesh.userData.machinePartId = partId;
    interactables.push(mesh);
    return mesh;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'BILLION_H_485_140_Machine';

  // ═══════════════════════════════════════════════════════════════════════════
  // 0. INDUSTRIAL WORKSHOP FLOOR & CONTACT SHADOW (NON-INTERACTIVE)
  // ═══════════════════════════════════════════════════════════════════════════
  const floorTex = createFloorGridTexture(tracker, maxAniso);
  const floorMesh = new THREE.Mesh(
    trackGeo(tracker, new THREE.PlaneGeometry(42, 30)),
    trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.88,
        metalness: 0.08,
      }),
    ),
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = D.floorY;
  floorMesh.receiveShadow = enableShadows;
  rootGroup.add(floorMesh);

  const shadowMesh = new THREE.Mesh(
    trackGeo(tracker, new THREE.PlaneGeometry(14.8, 4.4)),
    trackMat(
      tracker,
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(tracker),
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.set(0, D.floorY + 0.004, 0);
  rootGroup.add(shadowMesh);

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. MachineBaseGroup (Bâti, Power Pack, Oil Tank, Lubrication, Fixed Platens,
  //    4 Tie-Bars, Manifold, BILLION Red Sliding Safety Doors)
  // ═══════════════════════════════════════════════════════════════════════════
  const baseGroup = new THREE.Group();
  baseGroup.name = 'MachineBaseGroup';
  rootGroup.add(baseGroup);

  // --- 1A. Welded Steel Base Frame (Bâti) ---
  const baseBeigeMat = createPartMat('base_frame', {
    color: 0xc9c3b6,
    roughness: 0.48,
    metalness: 0.2,
  });
  const basePlinthMat = createPartMat('base_frame', {
    color: 0x262d37,
    roughness: 0.62,
    metalness: 0.36,
  });
  const slidewayChromeMat = createPartMat('base_frame', {
    color: 0xd8e0ea,
    roughness: 0.16,
    metalness: 0.92,
  });
  const nameplateMat = createPartMat('base_frame', {
    map: createNameplateTexture(tracker, maxAniso),
    roughness: 0.34,
    metalness: 0.42,
  });

  // 8 anti-vibration leveling pads resting flush on y = 0
  const footPadGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.18, 0.21, D.footHeight, 20),
  );
  const footXs = [-5.75, -2.15, 2.05, 5.75];
  const footZs = [-0.95, 0.95];
  for (const fx of footXs) {
    for (const fz of footZs) {
      const pad = makeMesh('base_frame', footPadGeo, basePlinthMat);
      pad.position.set(fx, D.footHeight * 0.5, fz);
      baseGroup.add(pad);
    }
  }

  // Lower continuous structural sub-plinth (y = 0.14 → 0.42)
  const subPlinth = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(D.baseLength, 0.28, D.baseWidth)),
    basePlinthMat,
  );
  subPlinth.position.set(0, D.footHeight + 0.14, 0);
  baseGroup.add(subPlinth);

  // Top thick welded machine deck plate (y = 1.38 → 1.56)
  const topDeck = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(D.baseLength, 0.18, D.baseWidth)),
    baseBeigeMat,
  );
  topDeck.position.set(0, D.baseTopY - 0.09, 0);
  baseGroup.add(topDeck);

  // Left structural bulkhead column (x ∈ [-6.1, -4.45])
  const leftSkirt = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(1.65, 0.96, D.baseWidth - 0.08)),
    baseBeigeMat,
  );
  leftSkirt.position.set(-5.275, 0.9, 0);
  baseGroup.add(leftSkirt);

  // Center structural pillar under Fixed Platen (x ∈ [-0.35, +0.85])
  const centerPillar = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(1.18, 0.96, D.baseWidth - 0.14)),
    baseBeigeMat,
  );
  centerPillar.position.set(0.25, 0.9, 0);
  baseGroup.add(centerPillar);

  // Rear backing wall along the motor/pump bay so the machine reads solid from behind
  const rearBayWall = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(11.8, 0.96, 0.14)),
    baseBeigeMat,
  );
  rearBayWall.position.set(0, 0.9, -(D.baseWidth * 0.5 - 0.12));
  baseGroup.add(rearBayWall);

  // Front drip tray lip & protective frame pillars (clear of Hydraulic Manifold bay)
  const framePillarGeo = trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.96, 0.16));
  for (const px of [-4.45, -0.82, 2.72, 5.98]) {
    const pil = makeMesh('base_frame', framePillarGeo, baseBeigeMat);
    pil.position.set(px, 0.9, D.baseWidth * 0.5 - 0.12);
    baseGroup.add(pil);
  }

  // Side BILLION H 485/140 Identification Nameplate (mounted cleanly on upper topDeck front face)
  const nameplate = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(1.38, 0.16, 0.028)),
    nameplateMat,
    false,
  );
  nameplate.position.set(-5.27, D.baseTopY - 0.09, D.baseWidth * 0.5 + 0.014);
  baseGroup.add(nameplate);

  // Authentic Color-Coded BILLION Preventive Maintenance Schedule Plaque (5–2 Entretien – Périodicités)
  // Centered vertically on leftSkirt (y = 0.42..1.38) with generous clearance above subPlinth and below topDeck;
  // clicking it opens the full Feuillet 5–18 preventive document.
  const plaqueBezelMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.42,
      metalness: 0.65,
    }),
  );
  const plaqueBezel = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(1.26, 0.84, 0.024)),
    plaqueBezelMat,
    false,
  );
  plaqueBezel.userData.openPreventiveDoc = true;
  plaqueBezel.position.set(-5.27, 0.9, D.baseWidth * 0.5 - 0.024);
  baseGroup.add(plaqueBezel);

  const preventivePlaqueMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xe6e4de,
      map: createPreventivePlaqueTexture(tracker, maxAniso),
      roughness: 0.95,
      metalness: 0.0,
    }),
  );
  const preventivePlaque = makeMesh(
    'base_frame',
    trackGeo(tracker, new THREE.BoxGeometry(1.2, 0.78, 0.012)),
    preventivePlaqueMat,
    false,
  );
  preventivePlaque.name = 'BillionPreventiveMaintenancePlaque';
  preventivePlaque.userData.openPreventiveDoc = true;
  preventivePlaque.position.set(-5.27, 0.9, D.baseWidth * 0.5 - 0.008);
  baseGroup.add(preventivePlaque);

  const plaqueRivetGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.014, 0.014, 0.018, 12));
  for (const [rx, ry] of [
    [-5.87, 1.285],
    [-4.67, 1.285],
    [-5.87, 0.515],
    [-4.67, 0.515],
  ]) {
    const rivet = makeMesh('base_frame', plaqueRivetGeo, slidewayChromeMat, false);
    rivet.rotation.x = Math.PI * 0.5;
    rivet.position.set(rx, ry, D.baseWidth * 0.5 - 0.004);
    baseGroup.add(rivet);
  }

  // Machined Clamping Slideways (Glissières FERMETURE, point 19)
  const clampSlideGeo = trackGeo(tracker, new THREE.BoxGeometry(5.15, 0.11, 0.22));
  for (const sz of [-0.68, 0.68]) {
    const rail = makeMesh('base_frame', clampSlideGeo, slidewayChromeMat);
    rail.position.set(-2.42, D.baseTopY + 0.055, sz);
    baseGroup.add(rail);
  }

  // Machined Injection Carriage Slideways (Glissières INJECTION, point 26)
  const injSlideGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.072, 0.072, 5.3, 20));
  injSlideGeo.rotateZ(Math.PI / 2);
  const injBedGeo = trackGeo(tracker, new THREE.BoxGeometry(5.32, 0.12, 0.22));
  for (const sz of [-0.62, 0.62]) {
    const bed = makeMesh('base_frame', injBedGeo, basePlinthMat);
    bed.position.set(3.44, D.baseTopY + 0.06, sz);
    baseGroup.add(bed);

    const rod = makeMesh('base_frame', injSlideGeo, slidewayChromeMat);
    rod.position.set(3.44, D.baseTopY + 0.16, sz);
    baseGroup.add(rod);
  }

  // --- 1B. Modular Centralized Lubrication Pump (3L 220V AC MIRAN/IGLAN + Workshop Junction Box) ---
  const lubricationPump = buildLubricationPumpAssembly({
    maxAnisotropy: maxAniso,
    embeddedPartId: 'lubrication_unit',
    isSoftwareGl: !enableShadows,
  });
  lubricationPump.rootGroup.position.set(-3.45, 0.42, 0.56);
  lubricationPump.update(INITIAL_LUBE_PUMP_STATE, 0);
  baseGroup.add(lubricationPump.rootGroup);

  for (const obj of lubricationPump.interactables) {
    interactables.push(obj);
  }
  const lubePartHandle = partHandles.get('lubrication_unit') ?? {
    partId: 'lubrication_unit' as MachinePartId,
    materials: [],
    baseEmissiveHex: [],
  };
  partHandles.set('lubrication_unit', lubePartHandle);
  for (const mats of lubricationPump.partMaterials.values()) {
    for (const m of mats) {
      lubePartHandle.materials.push(m);
      lubePartHandle.baseEmissiveHex.push(m.emissive.getHex());
    }
  }

  // (Strict 90°-bent Ø6mm copper lubrication line is routed cleanly inside machinePipingAssembly)

  // --- 1C. Hydraulic Power Pack (18.5 kW Motor + Conical Lanterne + Vane Pump + Suction Ball Valve w/ Sectoriel Fin de course + Long Horizontal Rear Blue N2 Accumulator) ---
  const motorBlueMat = createPartMat('hydraulic_power_pack', {
    color: 0x264b73,
    roughness: 0.42,
    metalness: 0.58,
  });
  const pumpCastMat = createPartMat('hydraulic_power_pack', {
    color: 0x475569,
    roughness: 0.44,
    metalness: 0.72,
  });
  const accumBlueMat = createPartMat('hydraulic_power_pack', {
    color: 0x0284c7,
    roughness: 0.24,
    metalness: 0.35,
  });
  const valveRedMat = createPartMat('hydraulic_power_pack', {
    color: 0xdc2626,
    roughness: 0.36,
    metalness: 0.25,
  });
  const powerBrassMat = createPartMat('hydraulic_power_pack', {
    color: 0xd97706,
    roughness: 0.24,
    metalness: 0.86,
  });
  const powerChromeMat = createPartMat('hydraulic_power_pack', {
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.92,
  });
  const sensorBodyDarkMat = createPartMat('field_sensors', {
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.5,
  });

  const powerPackGroup = new THREE.Group();
  powerPackGroup.name = 'HydraulicPowerPack';
  powerPackGroup.position.set(1.75, 0.42, 0.12);
  baseGroup.add(powerPackGroup);

  // 18.5 kW Electric Motor (horizontal finned stator + B3 feet + B35 front circular flange matching CAD reference)
  const motorBodyGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.31, 0.31, 0.72, 24));
  motorBodyGeo.rotateZ(Math.PI / 2);
  const motorBody = makeMesh('hydraulic_power_pack', motorBodyGeo, motorBlueMat);
  motorBody.position.set(-0.3, 0.44, 0);
  powerPackGroup.add(motorBody);

  // Tapered Rear Fan Cowl (`LatheGeometry` .rotateZ(-PI/2) narrows cleanly toward -X open rear grille)
  const motorCowlProfile = [
    new THREE.Vector2(0.22, -0.115),
    new THREE.Vector2(0.295, -0.095),
    new THREE.Vector2(0.328, -0.04),
    new THREE.Vector2(0.328, 0.11),
    new THREE.Vector2(0.305, 0.11),
  ];
  const motorRearCowlGeo = trackGeo(
    tracker,
    new THREE.LatheGeometry(motorCowlProfile, 26).rotateZ(-Math.PI / 2),
  );
  const motorRearCowl = makeMesh(
    'hydraulic_power_pack',
    motorRearCowlGeo,
    motorBlueMat,
  );
  motorRearCowl.position.set(-0.75, 0.44, 0);
  powerPackGroup.add(motorRearCowl);

  const motorRearGrillRing = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.TorusGeometry(0.13, 0.009, 8, 20)).rotateY(Math.PI / 2),
    powerChromeMat,
    false,
  );
  motorRearGrillRing.position.set(-0.865, 0.44, 0);
  powerPackGroup.add(motorRearGrillRing);

  // Twin B3 mounting feet
  for (const fz of [-0.22, 0.22]) {
    const motorFoot = makeMesh(
      'hydraulic_power_pack',
      trackGeo(tracker, new THREE.BoxGeometry(0.62, 0.14, 0.14)),
      motorBlueMat,
    );
    motorFoot.position.set(-0.3, 0.07, fz);
    powerPackGroup.add(motorFoot);
  }

  // Dense cooling fins around motor housing
  const finGeo = trackGeo(tracker, new THREE.BoxGeometry(0.66, 0.024, 0.68));
  for (let i = 0; i < 8; i++) {
    const fin = makeMesh('hydraulic_power_pack', finGeo, motorBlueMat, false);
    fin.position.set(-0.3, 0.44, 0);
    fin.rotation.x = (i / 8) * Math.PI;
    powerPackGroup.add(fin);
  }

  // Terminal junction box on top of motor with beveled lid
  const motorJBox = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.26, 0.16, 0.24)),
    motorBlueMat,
  );
  motorJBox.position.set(-0.28, 0.82, 0);
  powerPackGroup.add(motorJBox);

  // Large Circular B35 Front Flange on Motor (+X side facing Lanterne)
  const motorB35Flange = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.36, 0.36, 0.045, 28)).rotateZ(Math.PI / 2),
    powerChromeMat,
  );
  motorB35Flange.position.set(0.08, 0.44, 0);
  powerPackGroup.add(motorB35Flange);

  // Conical Lanterne Bell Housing: .rotateZ(-PI/2) puts WIDE end (0.31) on Motor B35 (-X) & NARROW end (0.15) on Pump (+X)!
  // Inspection window spans theta around 0 (+Z) so the spinning jaw coupling & red spider are clearly visible!
  const bellGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.15, 0.31, 0.32, 26, 1, true, Math.PI * 0.24, Math.PI * 1.52),
  );
  bellGeo.rotateZ(-Math.PI / 2);
  const bellHousing = makeMesh('hydraulic_power_pack', bellGeo, powerChromeMat);
  bellHousing.position.set(0.26, 0.44, 0);
  powerPackGroup.add(bellHousing);

  // Synchronized Rotating Axis Group (y = 0.44, z = 0): spins BOTH Motor Rear Cooling Fan & Jaw Coupling identically!
  const pumpShaftGroup = new THREE.Group();
  pumpShaftGroup.name = 'MotorFanAndCouplingShaftGroup';
  pumpShaftGroup.position.set(0, 0.44, 0);
  powerPackGroup.add(pumpShaftGroup);

  const fanHubGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.072, 0.072, 0.07, 16).rotateZ(Math.PI / 2),
  );
  const fanHubMesh = makeMesh('hydraulic_power_pack', fanHubGeo, pumpCastMat, false);
  fanHubMesh.position.set(-0.79, 0, 0);
  pumpShaftGroup.add(fanHubMesh);

  const fanBladeGeo = trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.16, 0.014));
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.position.set(-0.79, 0, 0);
    holder.rotation.x = a;
    const blade = makeMesh(
      'hydraulic_power_pack',
      fanBladeGeo,
      b === 0 ? valveRedMat : powerChromeMat,
      false,
    );
    blade.position.set(0, 0.145, 0);
    blade.rotation.y = 0.4;
    holder.add(blade);
    pumpShaftGroup.add(holder);
  }

  const jawCouplingShaft = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.04, 0.04, 0.34, 14)).rotateZ(Math.PI / 2),
    powerChromeMat,
    false,
  );
  jawCouplingShaft.position.set(0.26, 0, 0);
  pumpShaftGroup.add(jawCouplingShaft);

  for (const hx of [0.205, 0.315]) {
    const jawHub = makeMesh(
      'hydraulic_power_pack',
      trackGeo(tracker, new THREE.CylinderGeometry(0.088, 0.088, 0.072, 18)).rotateZ(Math.PI / 2),
      pumpCastMat,
      false,
    );
    jawHub.position.set(hx, 0, 0);
    pumpShaftGroup.add(jawHub);
  }

  const jawSpiderRed = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.09, 0.09, 0.045, 12)).rotateZ(Math.PI / 2),
    valveRedMat,
    false,
  );
  jawSpiderRed.position.set(0.26, 0, 0);
  pumpShaftGroup.add(jawSpiderRed);

  const jawToothGeo = trackGeo(tracker, new THREE.BoxGeometry(0.048, 0.036, 0.032));
  for (let j = 0; j < 3; j++) {
    const a = (j / 3) * Math.PI * 2;
    const toothL = makeMesh('hydraulic_power_pack', jawToothGeo, pumpCastMat, false);
    toothL.position.set(0.245, Math.cos(a) * 0.062, Math.sin(a) * 0.062);
    toothL.rotation.x = a;
    pumpShaftGroup.add(toothL);

    const toothR = makeMesh('hydraulic_power_pack', jawToothGeo, pumpCastMat, false);
    toothR.position.set(0.275, Math.cos(a + 1.05) * 0.062, Math.sin(a + 1.05) * 0.062);
    toothR.rotation.x = a + 1.05;
    pumpShaftGroup.add(toothR);
  }

  // Stepped Cast-Iron Vane Pump (POOCCA PV2R1 CAD orientation: 2-bolt diamond front flange -X, 4-bolt SAE +Z pad, top +Y discharge, 4-bolt rear cover + cap at +X)
  const pumpDiamondShape = new THREE.Shape();
  pumpDiamondShape.moveTo(-0.185, -0.025);
  pumpDiamondShape.quadraticCurveTo(-0.205, 0, -0.185, 0.025);
  pumpDiamondShape.lineTo(-0.075, 0.12);
  pumpDiamondShape.quadraticCurveTo(0, 0.138, 0.075, 0.12);
  pumpDiamondShape.lineTo(0.185, 0.025);
  pumpDiamondShape.quadraticCurveTo(0.205, 0, 0.185, -0.025);
  pumpDiamondShape.lineTo(0.075, -0.12);
  pumpDiamondShape.quadraticCurveTo(0, -0.138, -0.075, -0.12);
  pumpDiamondShape.closePath();

  const pumpFrontFlangeGeo = trackGeo(
    tracker,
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
    'hydraulic_power_pack',
    pumpFrontFlangeGeo,
    pumpCastMat,
  );
  pumpFrontFlange.position.set(0.415, 0.44, 0);
  powerPackGroup.add(pumpFrontFlange);

  const pumpFlangeBoltGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.018, 0.018, 0.048, 10).rotateZ(Math.PI / 2),
  );
  for (const bz of [-0.15, 0.15]) {
    const fBolt = makeMesh('hydraulic_power_pack', pumpFlangeBoltGeo, sensorBodyDarkMat, false);
    fBolt.position.set(0.405, 0.44, bz);
    powerPackGroup.add(fBolt);
  }

  const makePumpRoundedRect = (w: number, h: number, r: number) => {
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

  const pumpBodyGeo = trackGeo(
    tracker,
    new THREE.ExtrudeGeometry(makePumpRoundedRect(0.33, 0.34, 0.048), {
      depth: 0.27,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
  );
  pumpBodyGeo.rotateY(Math.PI / 2);
  const pumpBody = makeMesh(
    'hydraulic_power_pack',
    pumpBodyGeo,
    pumpCastMat,
  );
  pumpBody.position.set(0.445, 0.44, 0);
  powerPackGroup.add(pumpBody);

  // Authentic Dual TOP 4-Bolt SAE Machined Pads on PV2R1 / ATOS PFE-31 Vane Pump:
  //   (A) REAR (+X, local 0.64, 0.625, 0 -> world 2.39, 1.045, 0.12): LARGER 4-bolt SAE Suction pad (Ø28)
  //   (B) FRONT (-X, local 0.50, 0.625, 0 -> world 2.25, 1.045, 0.12): SMALLER 4-bolt SAE Discharge pad (Ø15)
  const addMachineTopSaePad = (
    lx: number,
    pw: number,
    pd: number,
    boreR: number,
    bdx: number,
    bdz: number,
  ) => {
    const riser = makeMesh(
      'hydraulic_power_pack',
      trackGeo(tracker, new THREE.BoxGeometry(pw + 0.014, 0.026, pd + 0.014)),
      pumpCastMat,
      false,
    );
    riser.position.set(lx, 0.612, 0);
    powerPackGroup.add(riser);

    const pad = makeMesh(
      'hydraulic_power_pack',
      trackGeo(tracker, new THREE.BoxGeometry(pw, 0.018, pd)),
      powerChromeMat,
      false,
    );
    pad.position.set(lx, 0.628, 0);
    powerPackGroup.add(pad);

    const bore = makeMesh(
      'hydraulic_power_pack',
      trackGeo(tracker, new THREE.CylinderGeometry(boreR, boreR, 0.022, 14)),
      sensorBodyDarkMat,
      false,
    );
    bore.position.set(lx, 0.632, 0);
    powerPackGroup.add(bore);

    const bGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.011, 0.011, 0.028, 8));
    for (const [bx, bz] of [
      [-bdx, -bdz],
      [bdx, -bdz],
      [-bdx, bdz],
      [bdx, bdz],
    ] as const) {
      const bolt = makeMesh('hydraulic_power_pack', bGeo, sensorBodyDarkMat, false);
      bolt.position.set(lx + bx, 0.638, bz);
      powerPackGroup.add(bolt);
    }
  };
  addMachineTopSaePad(0.64, 0.122, 0.172, 0.042, 0.04, 0.062);
  addMachineTopSaePad(0.5, 0.092, 0.128, 0.026, 0.03, 0.042);

  // Integrated Side Control/Relief Valve (`Section Y-Y`) on -Z flank of Vane Pump
  const pumpSideValvePad = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.09, 0.1, 0.026)),
    powerChromeMat,
    false,
  );
  pumpSideValvePad.position.set(0.62, 0.42, -0.172);
  powerPackGroup.add(pumpSideValvePad);

  const pumpSideValveHex = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.028, 0.05, 6)).rotateX(Math.PI / 2),
    powerBrassMat,
    false,
  );
  pumpSideValveHex.position.set(0.62, 0.42, -0.205);
  powerPackGroup.add(pumpSideValveHex);

  const pumpRearCoverGeo = trackGeo(
    tracker,
    new THREE.ExtrudeGeometry(makePumpRoundedRect(0.32, 0.33, 0.044), {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.007,
      bevelSegments: 2,
    }),
  );
  pumpRearCoverGeo.rotateY(Math.PI / 2);
  const pumpRearCover = makeMesh('hydraulic_power_pack', pumpRearCoverGeo, pumpCastMat, false);
  pumpRearCover.position.set(0.715, 0.44, 0);
  powerPackGroup.add(pumpRearCover);

  for (const [cy, cz] of [
    [0.12, 0.115],
    [0.12, -0.115],
    [-0.12, 0.115],
    [-0.12, -0.115],
  ] as const) {
    const rBolt = makeMesh('hydraulic_power_pack', pumpFlangeBoltGeo, sensorBodyDarkMat, false);
    rBolt.position.set(0.76, 0.44 + cy, cz);
    powerPackGroup.add(rBolt);
  }

  // Blue POOCCA PV2R1 nameplate on rear cover face (+X)
  const pumpBlueNameplate = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.008, 0.085, 0.145)),
    accumBlueMat,
    false,
  );
  pumpBlueNameplate.position.set(0.77, 0.44, 0);
  powerPackGroup.add(pumpBlueNameplate);

  // Authentic SFERALOCK Suction Ball Valve + Red C-Shaped Steel Bracket + SOLDO SB01200-2 Switch Box (OPEN green)
  const suctionValveGroup = new THREE.Group();
  suctionValveGroup.name = 'SuctionBallValveWithFinDeCourse';
  suctionValveGroup.position.set(0.96, 0.44, 0.02); // world (2.71, 0.86, 0.14) cleanly between tank & vane pump
  powerPackGroup.add(suctionValveGroup);

  const valveBodyGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.068, 0.068, 0.18, 6));
  valveBodyGeo.rotateZ(Math.PI / 2);
  const valveBodyMesh = makeMesh('hydraulic_power_pack', valveBodyGeo, powerChromeMat);
  suctionValveGroup.add(valveBodyMesh);

  // Red C-shaped sheet-metal bracket wrapping around left side (-X) of valve stem
  const cBrkBot = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.02, 0.11)),
    valveRedMat,
    false,
  );
  cBrkBot.position.set(-0.02, 0.08, 0);
  suctionValveGroup.add(cBrkBot);

  const cBrkSide = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.022, 0.11, 0.11)),
    valveRedMat,
    false,
  );
  cBrkSide.position.set(-0.085, 0.13, 0);
  suctionValveGroup.add(cBrkSide);

  const cBrkTop = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.02, 0.12)),
    valveRedMat,
    false,
  );
  cBrkTop.position.set(0, 0.18, 0);
  suctionValveGroup.add(cBrkTop);

  // Blue SFERALOCK Lever between C-bracket plates
  const suctionLever = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.22, 0.024, 0.04)),
    accumBlueMat,
    false,
  );
  suctionLever.position.set(0.09, 0.12, 0.04);
  suctionValveGroup.add(suctionLever);

  // Black SOLDO SB01200-2 Switch Box + M20 Cable Glands + Green OPEN Rotary Drum Dome
  const sectorielBox = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.1, 0.14)),
    sensorBodyDarkMat,
  );
  sectorielBox.position.set(0, 0.24, 0);
  suctionValveGroup.add(sectorielBox);

  const sectorielDomeMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    }),
  );
  const sectorielDome = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.055, 0.058, 0.07, 18)),
    sectorielDomeMat,
    false,
  );
  sectorielDome.position.set(0, 0.325, 0);
  suctionValveGroup.add(sectorielDome);

  // Bloc de pompe (world ~2.43, 0.94, 0.60): Limiteur de pression général + Clapet anti-retour + Filtre HP + Électrovanne mise à vide + Pressostat
  const blocPompeBody = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.38, 0.24, 0.24)),
    pumpCastMat,
  );
  blocPompeBody.position.set(0.68, 0.52, 0.48);
  powerPackGroup.add(blocPompeBody);

  const blocPompeStand = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.28, 0.4, 0.16)),
    pumpCastMat,
  );
  blocPompeStand.position.set(0.68, 0.2, 0.48);
  powerPackGroup.add(blocPompeStand);

  // Side Limiteur de pression général (185 Bar -> T)
  const limiterBody = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.052, 0.052, 0.14, 6)).rotateZ(Math.PI / 2),
    powerBrassMat,
  );
  limiterBody.position.set(0.45, 0.52, 0.48);
  powerPackGroup.add(limiterBody);

  const limiterKnob = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.06, 12)).rotateZ(Math.PI / 2),
    valveRedMat,
    false,
  );
  limiterKnob.position.set(0.36, 0.52, 0.48);
  powerPackGroup.add(limiterKnob);

  // Inline Clapet anti-retour (one-way check valve hex sleeve + top sight cap)
  const clapetBody = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.056, 0.056, 0.12, 6)),
    powerChromeMat,
    false,
  );
  clapetBody.position.set(0.62, 0.69, 0.48);
  powerPackGroup.add(clapetBody);

  // Électrovanne de mise à vide (silver sleeve + fluted nut + translucent DIN plug + gland) & Pressostat
  const miseVideCoil = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.09, 14)).rotateX(Math.PI / 2),
    powerChromeMat,
    false,
  );
  miseVideCoil.position.set(0.56, 0.56, 0.62);
  powerPackGroup.add(miseVideCoil);

  const miseVideNut = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.028, 0.028, 0.024, 12)).rotateX(Math.PI / 2),
    sensorBodyDarkMat,
    false,
  );
  miseVideNut.position.set(0.56, 0.56, 0.675);
  powerPackGroup.add(miseVideNut);

  const miseVideDin = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.044, 0.042, 0.044)),
    trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.16,
        metalness: 0.04,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    ),
    false,
  );
  miseVideDin.position.set(0.56, 0.612, 0.62);
  powerPackGroup.add(miseVideDin);

  const pressostatCyl = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.034, 0.034, 0.1, 12)),
    powerBrassMat,
    false,
  );
  pressostatCyl.position.set(0.76, 0.69, 0.39);
  powerPackGroup.add(pressostatCyl);

  const pumpGauge = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.065, 0.065, 0.04, 16)).rotateX(Math.PI / 2),
    createPartMat('hydraulic_power_pack', {
      map: createGaugeDialTexture(tracker, 'P0 PMP', '210 BAR'),
      roughness: 0.28,
      metalness: 0.22,
    }),
    false,
  );
  pumpGauge.position.set(0.52, 0.68, 0.6);
  powerPackGroup.add(pumpGauge);

  // Filtre haute pression (Filtre HP) vertical canister downstream of Clapet anti-retour
  const filterCan = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.095, 0.095, 0.36, 18)),
    pumpCastMat,
  );
  filterCan.position.set(0.78, 0.48, 0.48);
  powerPackGroup.add(filterCan);

  const filterHeadCollar = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.075, 0.075, 0.07, 6)),
    powerChromeMat,
    false,
  );
  filterHeadCollar.position.set(0.68, 0.68, 0.48);
  powerPackGroup.add(filterHeadCollar);

  // (pumpShaftGroup defined above spins Motor Rear Cooling Fan & Jaw Coupling coaxially)

  // LONG HORIZONTAL REAR BLUE N2 BLADDER ACCUMULATOR (Accumulateur hydropneumatique horizontal à vessie)
  // Positioned cleanly behind rearBayWall (z = -1.36, x ∈ [0.65, 5.25], y = 0.82) — 100% clear of rearSafetyDoor & copper pipes!
  const rearAccumGroup = new THREE.Group();
  rearAccumGroup.name = 'RearHorizontalBlueN2Accumulator';
  baseGroup.add(rearAccumGroup);

  const accumBottleGeo = trackGeo(tracker, new THREE.CapsuleGeometry(0.23, 4.14, 14, 28));
  accumBottleGeo.rotateZ(Math.PI / 2);
  const accumBottle = makeMesh('hydraulic_power_pack', accumBottleGeo, accumBlueMat);
  accumBottle.position.set(2.95, 0.82, -1.36);
  rearAccumGroup.add(accumBottle);

  // N2 Charging Valve Cap on right end (+X) with yellow nitrogen badge collar
  const n2Cap = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.055, 0.065, 0.14, 16)).rotateZ(Math.PI / 2),
    powerBrassMat,
    false,
  );
  n2Cap.position.set(5.28, 0.82, -1.36);
  rearAccumGroup.add(n2Cap);

  // 3 Heavy Steel Cradle Saddles bolting the long blue bottle solidly onto the chassis
  const saddleArmGeo = trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.16, 0.36));
  const saddleCollarGeo = trackGeo(tracker, new THREE.TorusGeometry(0.242, 0.024, 10, 24, Math.PI * 1.35));
  saddleCollarGeo.rotateY(Math.PI / 2);
  for (const sx of [1.35, 2.95, 4.55]) {
    const arm = makeMesh('hydraulic_power_pack', saddleArmGeo, pumpCastMat, false);
    arm.position.set(sx, 0.56, -1.24);
    rearAccumGroup.add(arm);

    const strap = makeMesh('hydraulic_power_pack', saddleCollarGeo, pumpCastMat, false);
    strap.position.set(sx, 0.82, -1.36);
    rearAccumGroup.add(strap);
  }

  // Bloc de Sécurité on left oil-neck end (x = 0.36, y = 0.82, z = -1.36):
  //   1. Vanne d'isolement (blue handle), 2. Vanne de purge (red handle -> Tank T),
  //   3. Soupape de sécurité plombée (brass + lead seal tag), 4. Manomètre ACC N2
  const blocSecBody = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.32, 0.3, 0.26)),
    pumpCastMat,
  );
  blocSecBody.position.set(0.36, 0.82, -1.36);
  rearAccumGroup.add(blocSecBody);

  // 1. Vanne d'isolement (blue lever)
  const isoStem = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.08, 6)),
    powerChromeMat,
    false,
  );
  isoStem.position.set(0.36, 1.01, -1.36);
  rearAccumGroup.add(isoStem);

  const isoLever = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.2, 0.025, 0.04)),
    accumBlueMat,
    false,
  );
  isoLever.position.set(0.44, 1.05, -1.36);
  rearAccumGroup.add(isoLever);

  // 2. Vanne de purge / décharge (red lever + rear drain fitting)
  const blocPurgeHandle = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.04, 0.16, 0.04)),
    valveRedMat,
    false,
  );
  blocPurgeHandle.position.set(0.46, 0.82, -1.52);
  rearAccumGroup.add(blocPurgeHandle);

  // 3. Soupape de sécurité plombée (brass cartridge + yellow lead-seal tag)
  const soupapeHex = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.038, 0.042, 0.12, 6)),
    powerBrassMat,
    false,
  );
  soupapeHex.position.set(0.24, 1.02, -1.36);
  rearAccumGroup.add(soupapeHex);

  const plombTag = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.05, 0.025)),
    valveRedMat,
    false,
  );
  plombTag.position.set(0.24, 1.09, -1.36);
  rearAccumGroup.add(plombTag);

  // 4. Manomètre ACC N2
  const blocGauge = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.095, 0.095, 0.05, 18)).rotateX(Math.PI / 2),
    createPartMat('hydraulic_power_pack', {
      map: createGaugeDialTexture(tracker, 'ACC N2', '210 BAR'),
      roughness: 0.28,
      metalness: 0.22,
    }),
    false,
  );
  blocGauge.position.set(0.24, 0.94, -1.49);
  rearAccumGroup.add(blocGauge);

  // Machined Steel Bulkhead Pass-Through Grommet on rearBayWall where Accumulator High-Pressure Line enters Chassis
  const accumWallGrommet = makeMesh(
    'hydraulic_power_pack',
    trackGeo(tracker, new THREE.CylinderGeometry(0.065, 0.065, 0.18, 14)).rotateX(Math.PI / 2),
    powerChromeMat,
    false,
  );
  accumWallGrommet.position.set(0.97, 1.24, -1.04);
  rearAccumGroup.add(accumWallGrommet);

  // --- 1D. Hydraulic Oil Reservoir (ISO HM 46 + Authentic Black Rectangular SG-127 + PT100 Sonde + NO->NC Contact + Water/Oil Radiator + Mechanical Filter w/ Internal Bladder & FC) ---
  const tankSteelMat = createPartMat('hydraulic_oil_tank', {
    color: 0x3b4554,
    roughness: 0.48,
    metalness: 0.56,
  });
  const oilSightMat = createPartMat('hydraulic_oil_tank', {
    color: 0xf59e0b,
    emissive: 0x92400e,
    emissiveIntensity: 0.28,
    roughness: 0.14,
    metalness: 0.08,
  });
  const tankAccentMat = createPartMat('hydraulic_oil_tank', {
    color: 0x94a3b8,
    roughness: 0.3,
    metalness: 0.8,
  });
  const coolerCopperMat = createPartMat('hydraulic_oil_tank', {
    color: 0xd97736,
    roughness: 0.22,
    metalness: 0.9,
  });
  const waterPortBlueMat = createPartMat('hydraulic_oil_tank', {
    color: 0x0284c7,
    roughness: 0.32,
    metalness: 0.5,
  });
  const waterOutCyanMat = createPartMat('hydraulic_oil_tank', {
    color: 0x06b6d4,
    roughness: 0.32,
    metalness: 0.5,
  });

  const oilTankGroup = new THREE.Group();
  oilTankGroup.name = 'HydraulicOilTank';
  oilTankGroup.position.set(4.36, 0.42, 0.04);
  baseGroup.add(oilTankGroup);

  const oilTankBody = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(3.05, 0.94, 1.98)),
    tankSteelMat,
  );
  oilTankBody.position.set(0, 0.47, 0);
  oilTankGroup.add(oilTankBody);

  // Clean-out access cover plate & bolts on front of tank
  const accessCover = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(1.06, 0.54, 0.06)),
    tankAccentMat,
  );
  accessCover.position.set(-0.56, 0.48, 1.0);
  oilTankGroup.add(accessCover);

  // Authentic Rectangular Black SG-127 Sight Level & Thermometer Gauge (top & bottom chrome hex bolts + °C/°F scale + central red thermometer capillary + NO->NC level contact)
  const sightFrame = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.15, 0.58, 0.065)),
    sensorBodyDarkMat,
  );
  sightFrame.position.set(0.76, 0.5, 1.01);
  oilTankGroup.add(sightFrame);

  for (const by of [0.71, 0.29]) {
    const sgHexBolt = makeMesh(
      'hydraulic_oil_tank',
      trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.04, 6)).rotateX(Math.PI / 2),
      powerChromeMat,
      false,
    );
    sgHexBolt.position.set(0.76, by, 1.045);
    oilTankGroup.add(sgHexBolt);
  }

  const oilColumn = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.095, 0.34, 0.03)),
    oilSightMat,
    false,
  );
  oilColumn.position.set(0.76, 0.49, 1.035);
  oilTankGroup.add(oilColumn);

  const sgThermoCapillary = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.018, 0.28, 0.036)),
    valveRedMat,
    false,
  );
  sgThermoCapillary.position.set(0.76, 0.48, 1.038);
  oilTankGroup.add(sgThermoCapillary);

  // Integrated PT100 Temperature Sonde & NO->NC Level Contact Box beside SG-127
  const sgContactBox = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.1, 0.12, 0.08)),
    sensorBodyDarkMat,
    false,
  );
  sgContactBox.position.set(0.91, 0.68, 1.01);
  oilTankGroup.add(sgContactBox);

  const sgContactLed = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.04, 0.04, 0.03)),
    sectorielDomeMat,
    false,
  );
  sgContactLed.position.set(0.91, 0.68, 1.055);
  oilTankGroup.add(sgContactLed);

  // Multi-Tube Water/Oil Radiator (Radiateur / Échangeur thermique eau-huile, Contre-courant)
  // Bolted solidly to tank front wall via U-brackets, with internal brass Chicanes (baffles) & 6 copper tubes
  const coolerShell = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(
      tracker,
      new THREE.CylinderGeometry(0.125, 0.125, 0.52, 20, 1, true, Math.PI * 0.4, Math.PI * 1.2),
    ).rotateZ(Math.PI / 2),
    tankAccentMat,
  );
  coolerShell.position.set(0.24, 0.42, 1.08);
  oilTankGroup.add(coolerShell);

  const coolerBracketGeo = trackGeo(tracker, new THREE.BoxGeometry(0.08, 0.24, 0.14));
  for (const bx of [0.06, 0.42]) {
    const cBracket = makeMesh('hydraulic_oil_tank', coolerBracketGeo, tankSteelMat, false);
    cBracket.position.set(bx, 0.42, 1.01);
    oilTankGroup.add(cBracket);
  }

  for (const bx of [-0.04, 0.52]) {
    const bonnet = makeMesh(
      'hydraulic_oil_tank',
      trackGeo(tracker, new THREE.CylinderGeometry(0.135, 0.135, 0.06, 18)).rotateZ(Math.PI / 2),
      tankSteelMat,
      false,
    );
    bonnet.position.set(bx, 0.42, 1.08);
    oilTankGroup.add(bonnet);
  }

  for (const ty of [0.37, 0.42, 0.47]) {
    for (const tz of [1.055, 1.115]) {
      const cTube = makeMesh(
        'hydraulic_oil_tank',
        trackGeo(tracker, new THREE.CylinderGeometry(0.014, 0.014, 0.48, 10)).rotateZ(Math.PI / 2),
        coolerCopperMat,
        false,
      );
      cTube.position.set(0.24, ty, tz);
      oilTankGroup.add(cTube);
    }
  }

  // Internal Brass Chicanes (baffles) forcing oil zigzag across copper water tubes
  const radBaffleGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.114, 0.114, 0.012, 16).rotateZ(Math.PI / 2),
  );
  for (const bx of [0.08, 0.2, 0.32, 0.42]) {
    const baffle = makeMesh('hydraulic_oil_tank', radBaffleGeo, powerBrassMat, false);
    baffle.position.set(bx, 0.42, 1.08);
    oilTankGroup.add(baffle);
  }

  // Counter-Current Machined Brass Water Ports:
  //   - RIGHT bonnet (local x = +0.52 -> world 4.88): Cold Water IN (Blue, enters where Cooled Oil exits)
  //   - LEFT bonnet  (local x = -0.04 -> world 4.32): Warm Water OUT (Cyan, exits where Hot Oil entered)
  const radWaterPortGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.032, 0.032, 0.06, 6).rotateX(Math.PI / 2),
  );
  const radWaterInBoss = makeMesh('hydraulic_oil_tank', radWaterPortGeo, waterPortBlueMat, false);
  radWaterInBoss.position.set(0.52, 0.38, 1.19);
  oilTankGroup.add(radWaterInBoss);

  const radWaterOutBoss = makeMesh('hydraulic_oil_tank', radWaterPortGeo, waterOutCyanMat, false);
  radWaterOutBoss.position.set(-0.04, 0.46, 1.19);
  oilTankGroup.add(radWaterOutBoss);

  // Oil IN (from Return Bus T at world y=1.12) & Cooled Oil OUT (to Return Filter at world y=1.20)
  const radOilInRiser = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.026, 0.32, 10)),
    powerBrassMat,
    false,
  );
  radOilInRiser.position.set(0.06, 0.56, 1.08);
  oilTankGroup.add(radOilInRiser);

  const radOilOutRiser = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.026, 0.38, 10)),
    tankAccentMat,
    false,
  );
  radOilOutRiser.position.set(0.42, 0.61, 1.08);
  oilTankGroup.add(radOilOutRiser);

  // Mechanical Return Filter mounted externally on front tank wall (world 5.60, 0.96, 1.15) with Cutaway Window, Internal Rubber Bladder & Internal FC
  const returnFilterShell = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(
      tracker,
      new THREE.CylinderGeometry(0.125, 0.125, 0.26, 20, 1, true, Math.PI * 0.4, Math.PI * 1.2),
    ),
    tankAccentMat,
  );
  returnFilterShell.position.set(1.24, 0.54, 1.11);
  oilTankGroup.add(returnFilterShell);

  const filterCartridgeInner = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CylinderGeometry(0.082, 0.082, 0.14, 14)),
    oilSightMat,
    false,
  );
  filterCartridgeInner.position.set(1.24, 0.48, 1.11);
  oilTankGroup.add(filterCartridgeInner);

  // Black nitrile deformable sleeve (Manchon déformable) + Spring By-pass Relief Valve + Internal Fin de course
  const filterInternalBladderMesh = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CapsuleGeometry(0.044, 0.045, 8, 14)),
    sensorBodyDarkMat,
    false,
  );
  filterInternalBladderMesh.position.set(1.22, 0.59, 1.12);
  oilTankGroup.add(filterInternalBladderMesh);

  const filterBypassPoppet = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.05, 10)),
    powerBrassMat,
    false,
  );
  filterBypassPoppet.position.set(1.29, 0.58, 1.13);
  oilTankGroup.add(filterBypassPoppet);

  const filterInternalFcSwitch = makeMesh(
    'hydraulic_oil_tank',
    trackGeo(tracker, new THREE.BoxGeometry(0.095, 0.05, 0.075)),
    sensorBodyDarkMat,
    false,
  );
  filterInternalFcSwitch.position.set(1.24, 0.67, 1.11);
  oilTankGroup.add(filterInternalFcSwitch);

  // --- 1E. Side Hydraulic Distribution Manifold (الموزع الكبير · 6 Double-Solenoid CETOP 4/3 Stations) ---
  const manifoldGroup = new THREE.Group();
  manifoldGroup.name = 'HydraulicManifoldGroup';
  manifoldGroup.position.set(-1.95, 0.94, D.baseWidth * 0.5 - 0.18);
  baseGroup.add(manifoldGroup);

  const manifoldBlockMat = createPartMat('hydraulic_manifold', {
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.78,
  });
  const manifoldPadMat = createPartMat('hydraulic_manifold', {
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.68,
  });
  const manifoldBrassMat = createPartMat('hydraulic_manifold', {
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.86,
  });

  // Main machined aluminum collector manifold block (exact bounds keep y_world=1.19 top ports & x_world=-1.03 right P/T ports flush)
  const manifoldBlock = makeMesh(
    'hydraulic_manifold',
    trackGeo(tracker, new THREE.BoxGeometry(1.84, 0.5, 0.42)),
    manifoldBlockMat,
  );
  manifoldGroup.add(manifoldBlock);

  // Twin solid steel mounting legs anchoring manifold cleanly to lower plinth (y = 0.42)
  const manLegGeo = trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.28, 0.34));
  for (const lx of [-0.66, 0.66]) {
    const leg = makeMesh('hydraulic_manifold', manLegGeo, manifoldPadMat);
    leg.position.set(lx, -0.38, 0);
    manifoldGroup.add(leg);
  }

  // Top compression collar bosses matching the 7 exact rigid pipe risers in machinePipingAssembly.ts (z_local=+0.14, y_local=+0.26)
  // Includes YV8 (-1.77) & YV9 (-1.61) for the Twin Carriage-Shift Cylinders (`Vérins d'approche pontet / BUSE`)
  const topBossGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.036, 0.032, 6));
  for (const bx of [-0.67, -0.49, -0.19, -0.01, 0.18, 0.34, 0.53]) {
    const boss = makeMesh('hydraulic_manifold', topBossGeo, manifoldBrassMat, false);
    boss.position.set(bx, 0.26, 0.14);
    manifoldGroup.add(boss);
  }

  // Right-face P & T bus hex compression ports (x_local=+0.92 -> x_world=-1.03)
  const sidePortGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.048, 6));
  sidePortGeo.rotateZ(Math.PI / 2);
  for (const [py, pz] of [
    [0.08, -0.02],
    [-0.1, 0.08],
  ] as const) {
    const port = makeMesh('hydraulic_manifold', sidePortGeo, manifoldBrassMat, false);
    port.position.set(0.935, py, pz);
    manifoldGroup.add(port);
  }

  // Left-end Limiteur de pression cartridge + yellow Hydrokit auxiliary cavity plugs
  const leftReliefHex = makeMesh(
    'hydraulic_manifold',
    trackGeo(tracker, new THREE.CylinderGeometry(0.044, 0.044, 0.11, 6)).rotateZ(Math.PI / 2),
    manifoldBrassMat,
    false,
  );
  leftReliefHex.position.set(-0.96, 0.08, 0);
  manifoldGroup.add(leftReliefHex);

  const auxPlugYellowMat = createPartMat('hydraulic_manifold', {
    color: 0xfacc15,
    roughness: 0.38,
    metalness: 0.15,
  });
  const auxPlugGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.026, 0.028, 6));
  auxPlugGeo.rotateZ(Math.PI / 2);
  for (const py of [-0.08, -0.17]) {
    const plug = makeMesh('hydraulic_manifold', auxPlugGeo, auxPlugYellowMat, false);
    plug.position.set(-0.93, py, 0.08);
    manifoldGroup.add(plug);
  }

  // Engraved P · T · A · B Industrial Port Plaque mounted cleanly on front lower bracket between legs
  const plateBracket = makeMesh(
    'hydraulic_manifold',
    trackGeo(tracker, new THREE.BoxGeometry(0.78, 0.19, 0.04)),
    manifoldPadMat,
    false,
  );
  plateBracket.position.set(0, -0.345, 0.14);
  manifoldGroup.add(plateBracket);

  const manifoldPortPlate = makeMesh(
    'hydraulic_manifold',
    trackGeo(tracker, new THREE.PlaneGeometry(0.74, 0.17)),
    createPartMat('hydraulic_manifold', {
      map: createManifoldPortsTexture(tracker, maxAniso),
      roughness: 0.3,
      metalness: 0.25,
    }),
    false,
  );
  manifoldPortPlate.position.set(0, -0.345, 0.163);
  manifoldGroup.add(manifoldPortPlate);

  // 6 Non-Overlapping Double-Solenoid CETOP 4/3 Directional Valves (Vertical Y spool axis on front +Z face)
  // Each coil has a translucent Hirschmann DIN 43650 plug with a glowing small internal LED (مالة صغيرة)
  const solenoidLedMats = new Map<string, THREE.MeshStandardMaterial>();
  const sensorLedMats = new Map<string, THREE.MeshStandardMaterial>();
  const heaterGlowMats: THREE.MeshStandardMaterial[] = [];

  const valveBodyMat = createPartMat('manifold_solenoids', {
    color: 0x1d4ed8, // Classic EATON/Vickers & BILLION industrial CETOP blue
    roughness: 0.36,
    metalness: 0.42,
  });
  const coilSleeveMat = createPartMat('manifold_solenoids', {
    color: 0xd1d5db, // Brushed silver coil jacket
    roughness: 0.24,
    metalness: 0.84,
  });
  const coilFlutedNutMat = createPartMat('manifold_solenoids', {
    color: 0x111827,
    roughness: 0.5,
    metalness: 0.2,
  });
  const dinPlugMat = createPartMat('manifold_solenoids', {
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.15,
  });
  const clearDinPlugMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.04,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  const orangeGlandMat = createPartMat('manifold_solenoids', {
    color: 0xea580c,
    roughness: 0.4,
    metalness: 0.15,
  });
  const brassNutMat = createPartMat('manifold_solenoids', {
    color: 0xd97706,
    roughness: 0.26,
    metalness: 0.86,
  });

  const padGeo = trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.2, 0.04));
  const cetopBodyGeo = trackGeo(tracker, new THREE.BoxGeometry(0.145, 0.175, 0.095));
  const cetopBoltGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.011, 0.011, 0.022, 10));
  cetopBoltGeo.rotateX(Math.PI / 2);
  const coilCylGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.105, 18));
  const flutedNutGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.03, 0.03, 0.028, 16));
  const flutedRibGeo = trackGeo(tracker, new THREE.BoxGeometry(0.008, 0.024, 0.008));
  const overridePinGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.01, 0.01, 0.012, 10));
  const dinBaseGeo = trackGeo(tracker, new THREE.BoxGeometry(0.05, 0.048, 0.02));
  const dinClearGeo = trackGeo(tracker, new THREE.BoxGeometry(0.048, 0.046, 0.042));
  const dinGlandGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.011, 0.013, 0.024, 10));
  const ledGemGeo = trackGeo(tracker, new THREE.BoxGeometry(0.022, 0.024, 0.018));

  // Authentic Porcheson <-> BILLION workshop hydraulic valve table
  const manifoldStations: Array<{
    codes: [string, string];
    subtitle: string;
  }> = [
    { codes: ['YV3', 'YV10'], subtitle: 'MOULE' },     // Y00 Fermeture / Y06-Y14 Ouverture moule
    { codes: ['YV4', 'YV18'], subtitle: 'VERR 140T' }, // Y17 Verrouillage 140T / Y14 Déverrouillage
    { codes: ['YV8', 'YV9'], subtitle: 'BUSE' },       // Y01 Avance / Y05 Recul groupe injecteur
    { codes: ['YV5', 'YV27'], subtitle: 'INJECT' },    // Y02 Injection / Y04 Retour injection VIS
    { codes: ['YV11', 'YV16'], subtitle: 'VIS/PR' },   // Y03 Rotation vis / Pression générale
    { codes: ['YV14', 'YV15'], subtitle: 'EJECT' },    // Y07 Sortie / Y10 Rentrée éjection hydraulique
  ];

  manifoldStations.forEach((station, i) => {
    const sx = -0.7 + i * 0.28;
    const subPlate = makeMesh('hydraulic_manifold', padGeo, manifoldPadMat);
    subPlate.position.set(sx, 0, 0.23);
    manifoldGroup.add(subPlate);

    // Station 2 (YV4/YV18 · Verrouillage 140T): Authentic Modular Clapet Anti-Retour Piloté Sandwich Block + Brass Caps
    if (i === 1) {
      const pilotCheckBlock = makeMesh(
        'hydraulic_manifold',
        trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.165, 0.045)),
        manifoldBrassMat,
        false,
      );
      pilotCheckBlock.position.set(sx, 0, 0.252);
      manifoldGroup.add(pilotCheckBlock);

      for (const sideX of [-0.092, 0.092]) {
        const cap = makeMesh(
          'hydraulic_manifold',
          trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.028, 6)).rotateZ(Math.PI / 2),
          powerChromeMat,
          false,
        );
        cap.position.set(sx + sideX, 0, 0.252);
        manifoldGroup.add(cap);
      }
    }

    // Blue CETOP 4/3 double-solenoid valve body mounted vertically along Y (zero X overlap!)
    const vBody = makeMesh('manifold_solenoids', cetopBodyGeo, valveBodyMat);
    vBody.position.set(sx, 0, 0.295);
    manifoldGroup.add(vBody);

    // 4 Corner CHC Socket Cap Bolts clamping CETOP body onto subplate
    for (const [bx, by] of [
      [-0.056, 0.068],
      [0.056, 0.068],
      [-0.056, -0.068],
      [0.056, -0.068],
    ] as const) {
      const bolt = makeMesh('manifold_solenoids', cetopBoltGeo, dinPlugMat, false);
      bolt.position.set(sx + bx, by, 0.344);
      manifoldGroup.add(bolt);
    }

    // Front Engraved Station Nameplate showing YV_A / YV_B + ISO 4/3 symbol
    const plateMesh = makeMesh(
      'manifold_solenoids',
      trackGeo(tracker, new THREE.PlaneGeometry(0.115, 0.135)),
      trackMat(
        tracker,
        new THREE.MeshBasicMaterial({
          map: createManifoldStationPlateTexture(
            tracker,
            station.codes[0],
            station.codes[1],
            station.subtitle,
            maxAniso,
          ),
        }),
      ),
      false,
    );
    plateMesh.position.set(sx, 0, 0.345);
    manifoldGroup.add(plateMesh);

    // Upper (+1 -> codes[0]) & Lower (-1 -> codes[1]) 24V DC Coils + Fluted Hand-Nuts + Translucent DIN Plugs + Internal Small LEDs
    const sides: Array<{ dir: 1 | -1; code: string }> = [
      { dir: 1, code: station.codes[0] },
      { dir: -1, code: station.codes[1] },
    ];
    for (const s of sides) {
      const coilY = s.dir * 0.14;
      const coil = makeMesh('manifold_solenoids', coilCylGeo, coilSleeveMat);
      coil.position.set(sx, coilY, 0.295);
      manifoldGroup.add(coil);

      // Fluted hand-nut + radial grip ribs + chrome manual override pin at coil outer end
      const nutY = s.dir * 0.207;
      const nut = makeMesh('manifold_solenoids', flutedNutGeo, coilFlutedNutMat, false);
      nut.position.set(sx, nutY, 0.295);
      manifoldGroup.add(nut);

      for (let r = 0; r < 8; r++) {
        const a = (r / 8) * Math.PI * 2;
        const rib = makeMesh('manifold_solenoids', flutedRibGeo, coilFlutedNutMat, false);
        rib.position.set(
          sx + Math.cos(a) * 0.031,
          nutY,
          0.295 + Math.sin(a) * 0.031,
        );
        rib.rotation.y = -a;
        manifoldGroup.add(rib);
      }

      const pin = makeMesh('manifold_solenoids', overridePinGeo, coilSleeveMat, false);
      pin.position.set(sx, s.dir * 0.226, 0.295);
      manifoldGroup.add(pin);

      // Black DIN base + Translucent Hirschmann DIN 43650 Plug + Orange Gland + Internal Glowing LED (مالة صغيرة)
      const dinBase = makeMesh('manifold_solenoids', dinBaseGeo, dinPlugMat, false);
      dinBase.position.set(sx, coilY, 0.336);
      manifoldGroup.add(dinBase);

      const dinClear = makeMesh('manifold_solenoids', dinClearGeo, clearDinPlugMat, false);
      dinClear.position.set(sx, coilY, 0.366);
      manifoldGroup.add(dinClear);

      const gland = makeMesh('manifold_solenoids', dinGlandGeo, orangeGlandMat, false);
      gland.position.set(sx, coilY + s.dir * 0.034, 0.366);
      manifoldGroup.add(gland);

      const ledMat = trackMat(
        tracker,
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x000000,
          emissiveIntensity: 0,
          roughness: 0.22,
          toneMapped: false,
        }),
      );
      solenoidLedMats.set(s.code, ledMat);
      const led = makeMesh('manifold_solenoids', ledGemGeo, ledMat, false);
      led.position.set(sx, coilY, 0.368);
      manifoldGroup.add(led);
    }

    // Rear/Lower Pressure Gauge Test Nipple
    const testPlug = makeMesh(
      'hydraulic_manifold',
      trackGeo(tracker, new THREE.CylinderGeometry(0.02, 0.02, 0.045, 8)),
      manifoldBrassMat,
      false,
    );
    testPlug.rotation.x = Math.PI / 2;
    testPlug.position.set(sx, -0.19, 0.225);
    manifoldGroup.add(testPlug);
  });

  // Top shoulder proportional relief cartridges YP1 (Fermeture/Sécurité) & YV17 (Injection/Vis/Ejection) + Translucent DIN LEDs
  const reliefCartGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.052, 0.052, 0.16, 14));
  const reliefDinBaseGeo = trackGeo(tracker, new THREE.BoxGeometry(0.048, 0.022, 0.048));
  const reliefDinClearGeo = trackGeo(tracker, new THREE.BoxGeometry(0.046, 0.042, 0.046));
  for (const [rx, code] of [
    [-0.36, 'YP1'],
    [-0.14, 'YV17'],
  ] as const) {
    const cart = makeMesh('manifold_solenoids', reliefCartGeo, brassNutMat);
    cart.position.set(rx, 0.33, 0.04);
    manifoldGroup.add(cart);
    const capBase = makeMesh('manifold_solenoids', reliefDinBaseGeo, dinPlugMat, false);
    capBase.position.set(rx, 0.422, 0.04);
    manifoldGroup.add(capBase);
    const capClear = makeMesh('manifold_solenoids', reliefDinClearGeo, clearDinPlugMat, false);
    capClear.position.set(rx, 0.454, 0.04);
    manifoldGroup.add(capClear);
    const rLedMat = trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0x000000,
        emissiveIntensity: 0,
        roughness: 0.22,
        toneMapped: false,
      }),
    );
    solenoidLedMats.set(code, rLedMat);
    const rLed = makeMesh('manifold_solenoids', ledGemGeo, rLedMat, false);
    rLed.position.set(rx, 0.454, 0.045);
    manifoldGroup.add(rLed);
  }

  // Mounted PRS 0-10V Oil Pressure Transducer & Manostats BP01 / BP02 / BP03 on manifold top ridge
  const sensorMetalMat = createPartMat('field_sensors', {
    color: 0xd1d5db,
    roughness: 0.22,
    metalness: 0.9,
  });
  const sensorBodyYellowMat = createPartMat('field_sensors', {
    color: 0xeab308,
    roughness: 0.36,
    metalness: 0.3,
  });
  const rulerTrackMat = createPartMat('field_sensors', {
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.85,
  });

  const prsHex = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.048, 0.048, 0.14, 6)),
    sensorMetalMat,
  );
  prsHex.position.set(-0.74, 0.32, 0.04);
  manifoldGroup.add(prsHex);
  const prsDin = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.075, 0.08, 0.075)),
    dinPlugMat,
  );
  prsDin.position.set(-0.74, 0.42, 0.04);
  manifoldGroup.add(prsDin);

  // BP01 (Pression générale 1), BP02 (Pression de gava), BP03 (Contrôle verrouillage) pressure switches
  const bpGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.13, 12));
  const bpCapGeo = trackGeo(tracker, new THREE.BoxGeometry(0.05, 0.052, 0.05));
  for (const bx of [0.14, 0.3, 0.46]) {
    const bpStem = makeMesh('manifold_solenoids', bpGeo, sensorMetalMat, false);
    bpStem.position.set(bx, 0.31, -0.02);
    manifoldGroup.add(bpStem);
    const bpCap = makeMesh('manifold_solenoids', bpCapGeo, sensorBodyDarkMat, false);
    bpCap.position.set(bx, 0.39, -0.02);
    manifoldGroup.add(bpCap);
  }

  // System Pressure Manometer mounted cleanly on right shoulder of manifold
  const sysGauge = makeMesh(
    'hydraulic_manifold',
    trackGeo(tracker, new THREE.CylinderGeometry(0.105, 0.105, 0.06, 20)),
    createPartMat('hydraulic_manifold', {
      map: createGaugeDialTexture(tracker, 'HYD P1', '210 BAR'),
      roughness: 0.28,
      metalness: 0.24,
    }),
  );
  sysGauge.rotation.x = Math.PI / 2;
  sysGauge.position.set(0.74, 0.32, 0.16);
  manifoldGroup.add(sysGauge);

  // --- 1F. Rear Stationary Platen (Plateau Arrière / Sommier) ---
  const rearPlatenMat = createPartMat('rear_platen', {
    color: 0xbcb6a8,
    roughness: 0.46,
    metalness: 0.32,
  });
  const rearSteelMat = createPartMat('rear_platen', {
    color: 0x475569,
    roughness: 0.36,
    metalness: 0.78,
  });

  const rearPlatenGroup = new THREE.Group();
  rearPlatenGroup.name = 'RearPlatenGroup';
  rearPlatenGroup.position.set(D.rearPlatenX, D.axisY, 0);
  baseGroup.add(rearPlatenGroup);

  const rearMainPlate = makeMesh(
    'rear_platen',
    trackGeo(tracker, new THREE.BoxGeometry(0.38, 1.98, 1.98)),
    rearPlatenMat,
  );
  rearPlatenGroup.add(rearMainPlate);

  // Heavy foot gusset connecting Rear Platen cleanly down to base deck (y = 1.56)
  const rearFootH = D.axisY - 0.99 - D.baseTopY;
  const rearBaseMount = makeMesh(
    'rear_platen',
    trackGeo(tracker, new THREE.BoxGeometry(0.62, rearFootH + 0.12, 1.88)),
    rearSteelMat,
  );
  rearBaseMount.position.set(0, -0.99 - rearFootH * 0.5 + 0.04, 0);
  rearPlatenGroup.add(rearBaseMount);

  // 4 tie-bar locknuts on rear face (point 7)
  const locknutGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.155, 0.155, 0.15, 6));
  locknutGeo.rotateZ(Math.PI / 2);
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const nut = makeMesh('rear_platen', locknutGeo, rearSteelMat);
      nut.position.set(-0.26, sy * D.tieBarHalfY, sz * D.tieBarHalfZ);
      rearPlatenGroup.add(nut);
    }
  }

  // --- 1G. Fixed Center Platen (Plateau Fixe) ---
  const fixedPlatenMat = createPartMat('fixed_platen', {
    color: 0xc4beb0,
    roughness: 0.45,
    metalness: 0.3,
  });
  const fixedSteelMat = createPartMat('fixed_platen', {
    color: 0x3f4a5a,
    roughness: 0.36,
    metalness: 0.76,
  });

  const fixedPlatenGroup = new THREE.Group();
  fixedPlatenGroup.name = 'FixedPlatenGroup';
  fixedPlatenGroup.position.set(D.fixedPlatenX, D.axisY, 0);
  baseGroup.add(fixedPlatenGroup);

  // Build Fixed Platen with real open central sprue bore (4 framed slabs around center hole)
  const fpThick = 0.42;
  const fpTop = makeMesh(
    'fixed_platen',
    trackGeo(tracker, new THREE.BoxGeometry(fpThick, 0.74, 2.08)),
    fixedPlatenMat,
  );
  fpTop.position.set(0, 0.67, 0);
  fixedPlatenGroup.add(fpTop);

  const fpBot = makeMesh(
    'fixed_platen',
    trackGeo(tracker, new THREE.BoxGeometry(fpThick, 0.74, 2.08)),
    fixedPlatenMat,
  );
  fpBot.position.set(0, -0.67, 0);
  fixedPlatenGroup.add(fpBot);

  const fpFront = makeMesh(
    'fixed_platen',
    trackGeo(tracker, new THREE.BoxGeometry(fpThick, 0.6, 0.74)),
    fixedPlatenMat,
  );
  fpFront.position.set(0, 0, 0.67);
  fixedPlatenGroup.add(fpFront);

  const fpBack = makeMesh(
    'fixed_platen',
    trackGeo(tracker, new THREE.BoxGeometry(fpThick, 0.6, 0.74)),
    fixedPlatenMat,
  );
  fpBack.position.set(0, 0, -0.67);
  fixedPlatenGroup.add(fpBack);

  // Recessed nozzle entry ring inside Fixed Platen opening
  const nozzleRingGeo = trackGeo(tracker, new THREE.TorusGeometry(0.28, 0.055, 14, 28));
  nozzleRingGeo.rotateY(Math.PI / 2);
  const nozzleRing = makeMesh('fixed_platen', nozzleRingGeo, fixedSteelMat);
  nozzleRing.position.set(0.18, 0, 0);
  fixedPlatenGroup.add(nozzleRing);

  // Heavy lower bolster anchoring Fixed Platen flush to base deck
  const fpFootH = D.axisY - 1.04 - D.baseTopY;
  const fpFoot = makeMesh(
    'fixed_platen',
    trackGeo(tracker, new THREE.BoxGeometry(0.74, fpFootH + 0.1, 2.04)),
    fixedSteelMat,
  );
  fpFoot.position.set(0, -1.04 - fpFootH * 0.5 + 0.04, 0);
  fixedPlatenGroup.add(fpFoot);

  // 4 tie-bar locknuts on right face of Fixed Platen
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const nut = makeMesh('fixed_platen', locknutGeo, fixedSteelMat);
      nut.position.set(0.28, sy * D.tieBarHalfY, sz * D.tieBarHalfZ);
      fixedPlatenGroup.add(nut);
    }
  }

  // --- 1H. Four Chrome-Plated Horizontal Tie-Bars (4 Colonnes) ---
  const tieBarChromeMat = createPartMat('tie_bars', {
    color: 0xe6edf5,
    roughness: 0.13,
    metalness: 0.96,
  });
  const tieBarLen = D.fixedPlatenX + 0.36 - (D.rearPlatenX - 0.34);
  const tieBarCenterX = (D.fixedPlatenX + 0.36 + (D.rearPlatenX - 0.34)) * 0.5;
  const tieBarGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(D.tieBarRadius, D.tieBarRadius, tieBarLen, 24),
  );
  tieBarGeo.rotateZ(Math.PI / 2);

  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bar = makeMesh('tie_bars', tieBarGeo, tieBarChromeMat);
      bar.position.set(
        tieBarCenterX,
        D.axisY + sy * D.tieBarHalfY,
        sz * D.tieBarHalfZ,
      );
      baseGroup.add(bar);
    }
  }

  // --- 1I. BILLION Red Sliding Safety Doors (Front & Rear) ---
  const safetyDoorsGroup = new THREE.Group();
  safetyDoorsGroup.name = 'SafetyDoorsGroup';
  baseGroup.add(safetyDoorsGroup);

  const billionRedMat = createPartMat('safety_doors', {
    color: 0xc41e22,
    roughness: 0.34,
    metalness: 0.18,
  });
  const doorRailMat = createPartMat('safety_doors', {
    color: 0x334155,
    roughness: 0.35,
    metalness: 0.78,
  });
  const doorHandleMat = createPartMat('safety_doors', {
    color: 0x0f172a,
    roughness: 0.55,
    metalness: 0.25,
  });
  const polycarbonateMat = createPartMat('safety_doors', {
    color: 0xbfe6ff,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Top & bottom stationary guide rails spanning the clamping bay
  const railSpan = 5.45;
  const railCenterX = -2.4;
  for (const side of [-1, 1]) {
    const railZ = side * D.safetyDoorZ;
    const topRail = makeMesh(
      'safety_doors',
      trackGeo(tracker, new THREE.BoxGeometry(railSpan, 0.08, 0.09)),
      doorRailMat,
      false,
    );
    topRail.position.set(railCenterX, D.axisY + 1.18, railZ);
    safetyDoorsGroup.add(topRail);

    const botRail = makeMesh(
      'safety_doors',
      trackGeo(tracker, new THREE.BoxGeometry(railSpan, 0.08, 0.09)),
      doorRailMat,
      false,
    );
    botRail.position.set(railCenterX, D.baseTopY + 0.06, railZ);
    safetyDoorsGroup.add(botRail);
  }

  const buildSlidingDoorLeaf = (name: string, zPos: number): THREE.Group => {
    const door = new THREE.Group();
    door.name = name;
    door.position.set(-1.35, 0, zPos);

    const doorW = 2.68;
    const doorBotY = D.baseTopY + 0.1;
    const doorTopY = D.axisY + 1.14;
    const doorH = doorTopY - doorBotY;
    const frameW = 0.22;
    const depth = 0.065;

    // Top & bottom red steel rails
    const topBar = makeMesh(
      'safety_doors',
      trackGeo(tracker, new THREE.BoxGeometry(doorW, frameW, depth)),
      billionRedMat,
    );
    topBar.position.set(0, doorTopY - frameW * 0.5, 0);
    door.add(topBar);

    const botBar = makeMesh(
      'safety_doors',
      trackGeo(tracker, new THREE.BoxGeometry(doorW, frameW + 0.12, depth)),
      billionRedMat,
    );
    botBar.position.set(0, doorBotY + (frameW + 0.12) * 0.5, 0);
    door.add(botBar);

    // Left & right red stiles
    const innerH = doorH - frameW - (frameW + 0.12);
    const innerCenterY = doorBotY + frameW + 0.12 + innerH * 0.5;
    for (const sx of [-1, 1]) {
      const stile = makeMesh(
        'safety_doors',
        trackGeo(tracker, new THREE.BoxGeometry(frameW, innerH, depth)),
        billionRedMat,
      );
      stile.position.set(sx * (doorW * 0.5 - frameW * 0.5), innerCenterY, 0);
      door.add(stile);
    }

    // Clear polycarbonate viewing pane
    const pane = makeMesh(
      'safety_doors',
      trackGeo(
        tracker,
        new THREE.BoxGeometry(doorW - frameW * 2, innerH, 0.018),
      ),
      polycarbonateMat,
      false,
      false,
    );
    pane.position.set(0, innerCenterY, 0);
    door.add(pane);

    // Ergonomic black vertical grab handle on outer face
    const outSign = Math.sign(zPos);
    const handle = makeMesh(
      'safety_doors',
      trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.026, 0.48, 12)),
      doorHandleMat,
      false,
    );
    handle.position.set(doorW * 0.5 - 0.11, innerCenterY, outSign * 0.09);
    door.add(handle);

    return door;
  };

  const frontSafetyDoor = buildSlidingDoorLeaf('FrontSafetyDoor', D.safetyDoorZ);
  const rearSafetyDoor = buildSlidingDoorLeaf('RearSafetyDoor', -D.safetyDoorZ);
  safetyDoorsGroup.add(frontSafetyDoor, rearSafetyDoor);

  // Signature BILLION Red top protective hood trim framing the safety door rails cleanly
  const doorHeaderTrim = makeMesh(
    'safety_doors',
    trackGeo(tracker, new THREE.BoxGeometry(railSpan, 0.07, 0.11)),
    billionRedMat,
    false,
  );
  doorHeaderTrim.position.set(railCenterX, D.axisY + 1.24, D.safetyDoorZ);
  safetyDoorsGroup.add(doorHeaderTrim);

  // --- 1J. Mounted Physical Field Sensors (LS1/LS3 Front Door, LS2/LS4 Rear Door, AD1 Clamping Ruler, AD2 Injection Ruler) ---
  const addDoorLimitSwitch = (
    name: string,
    x: number,
    y: number,
    z: number,
    pinCodes: [string, string],
  ) => {
    const swGroup = new THREE.Group();
    swGroup.name = name;
    swGroup.position.set(x, y, z);
    baseGroup.add(swGroup);

    const body = makeMesh(
      'field_sensors',
      trackGeo(tracker, new THREE.BoxGeometry(0.12, 0.16, 0.09)),
      sensorBodyYellowMat,
    );
    swGroup.add(body);

    const head = makeMesh(
      'field_sensors',
      trackGeo(tracker, new THREE.BoxGeometry(0.1, 0.07, 0.08)),
      sensorBodyDarkMat,
    );
    head.position.set(0, 0.11, 0);
    swGroup.add(head);

    // Roller lever arm touching door cam
    const roller = makeMesh(
      'field_sensors',
      trackGeo(tracker, new THREE.CylinderGeometry(0.025, 0.025, 0.04, 12)),
      sensorMetalMat,
      false,
    );
    roller.rotation.x = Math.PI / 2;
    roller.position.set(-0.04, 0.16, 0);
    swGroup.add(roller);

    for (let idx = 0; idx < pinCodes.length; idx++) {
      const lMat = trackMat(
        tracker,
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 0.7,
          roughness: 0.2,
        }),
      );
      sensorLedMats.set(pinCodes[idx], lMat);
      const led = makeMesh(
        'field_sensors',
        trackGeo(tracker, new THREE.BoxGeometry(0.032, 0.026, 0.02)),
        lMat,
        false,
      );
      led.position.set(-0.025 + idx * 0.05, 0.02, z > 0 ? 0.05 : -0.05);
      swGroup.add(led);
    }
  };

  // Front safety door dual switches LS1 (X00) & LS3 (X01)
  addDoorLimitSwitch(
    'FrontDoorSwitches_LS1_LS3',
    -0.02,
    D.baseTopY + 0.12,
    D.safetyDoorZ - 0.05,
    ['X00', 'X01'],
  );
  // Rear safety door dual switches LS2 (X15) & LS4 (X16)
  addDoorLimitSwitch(
    'RearDoorSwitches_LS2_LS4',
    -0.02,
    D.baseTopY + 0.12,
    -D.safetyDoorZ + 0.05,
    ['X15', 'X16'],
  );

  // Redundant Mechanical Cam Hydraulic Safety Valve (Distributeur à came) on Front Safety Door Rail
  // Directly dumps pilot hydraulic oil when front door slides open, independently of PLC!
  const doorCamValveGroup = new THREE.Group();
  doorCamValveGroup.name = 'FrontDoorMechanicalCamValve';
  doorCamValveGroup.position.set(-0.34, D.baseTopY + 0.14, D.safetyDoorZ - 0.12);
  baseGroup.add(doorCamValveGroup);

  const camValveBlock = makeMesh(
    'safety_doors',
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.14, 0.12)),
    sensorBodyDarkMat,
  );
  doorCamValveGroup.add(camValveBlock);

  const doorCamLedMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.9,
      roughness: 0.22,
    }),
  );
  const camValveCollar = makeMesh(
    'safety_doors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.04, 12)).rotateX(Math.PI / 2),
    doorCamLedMat,
    false,
  );
  camValveCollar.position.set(0, 0.05, 0.065);
  doorCamValveGroup.add(camValveCollar);

  const doorCamSpoolGroup = new THREE.Group();
  doorCamSpoolGroup.position.set(0, 0.02, 0.075);
  doorCamValveGroup.add(doorCamSpoolGroup);
  const camPlunger = makeMesh(
    'safety_doors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.02, 0.02, 0.08, 12)).rotateX(Math.PI / 2),
    sensorMetalMat,
    false,
  );
  doorCamSpoolGroup.add(camPlunger);
  const camRoller = makeMesh(
    'safety_doors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.026, 0.035, 14)),
    billionRedMat,
    false,
  );
  camRoller.position.set(0, 0, 0.045);
  doorCamSpoolGroup.add(camRoller);

  // AD1 Linear Potentiometer Ruler mounted along clamping bed (+Z side outside tie-bars)
  const ad1TrackLen = 2.65;
  const ad1Track = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(ad1TrackLen, 0.075, 0.085)),
    rulerTrackMat,
  );
  ad1Track.position.set(-3.05, D.baseTopY + 0.16, 0.94);
  baseGroup.add(ad1Track);

  for (const endX of [-3.05 - ad1TrackLen * 0.5, -3.05 + ad1TrackLen * 0.5]) {
    const endBlk = makeMesh(
      'field_sensors',
      trackGeo(tracker, new THREE.BoxGeometry(0.09, 0.12, 0.11)),
      sensorBodyDarkMat,
    );
    endBlk.position.set(endX, D.baseTopY + 0.16, 0.94);
    baseGroup.add(endBlk);
  }

  const ad1WiperGroup = new THREE.Group();
  ad1WiperGroup.name = 'AD1_MoldRulerWiper';
  ad1WiperGroup.position.set(D.movingPlatenOpenX, D.baseTopY + 0.16, 0.94);
  baseGroup.add(ad1WiperGroup);
  const ad1WiperSlider = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.11, 0.13)),
    sensorBodyYellowMat,
  );
  ad1WiperGroup.add(ad1WiperSlider);
  const ad1LinkArm = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.08, 0.08, 0.26)),
    sensorMetalMat,
    false,
  );
  ad1LinkArm.position.set(0, 0.04, -0.15);
  ad1WiperGroup.add(ad1LinkArm);

  // AD2 Linear Potentiometer Ruler mounted along rear injection carriage bed (clear of Carriage Réglette at x = 3.10..4.06)
  const ad2TrackLen = 1.26;
  const ad2Track = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(ad2TrackLen, 0.075, 0.085)),
    rulerTrackMat,
  );
  ad2Track.position.set(4.79, D.baseTopY + 0.24, 0.94);
  baseGroup.add(ad2Track);

  const ad2WiperGroup = new THREE.Group();
  ad2WiperGroup.name = 'AD2_ScrewRulerWiper';
  ad2WiperGroup.position.set(5.1, D.baseTopY + 0.24, 0.92);
  baseGroup.add(ad2WiperGroup);
  const ad2WiperSlider = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.15, 0.11, 0.13)),
    sensorBodyYellowMat,
  );
  ad2WiperGroup.add(ad2WiperSlider);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. ClampingGroup (Moving Platen, 5-Point Double-Toggle, Split Bakelite Mold,
  //    Hydraulic Ejector)
  // ═══════════════════════════════════════════════════════════════════════════
  const clampingGroup = new THREE.Group();
  clampingGroup.name = 'ClampingGroup';
  rootGroup.add(clampingGroup);

  // --- 2A. Moving Platen (Plateau Mobile) ---
  const movingPlatenGroup = new THREE.Group();
  movingPlatenGroup.name = 'MovingPlatenGroup';
  movingPlatenGroup.position.set(D.movingPlatenOpenX, D.axisY, 0);
  clampingGroup.add(movingPlatenGroup);

  const movPlatenMat = createPartMat('moving_platen', {
    color: 0xc5bfb2,
    roughness: 0.44,
    metalness: 0.34,
  });
  const bronzeBushingMat = createPartMat('moving_platen', {
    color: 0xc2812a,
    roughness: 0.26,
    metalness: 0.86,
  });

  const movPlate = makeMesh(
    'moving_platen',
    trackGeo(tracker, new THREE.BoxGeometry(0.36, 1.94, 1.94)),
    movPlatenMat,
  );
  movingPlatenGroup.add(movPlate);

  // 4 long bronze guide sleeves coaxial with the 4 tie-bars (points 13–14, 17–18)
  const sleeveGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.155, 0.155, 0.62, 22));
  sleeveGeo.rotateZ(Math.PI / 2);
  for (const sy of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const sleeve = makeMesh('moving_platen', sleeveGeo, bronzeBushingMat);
      sleeve.position.set(-0.08, sy * D.tieBarHalfY, sz * D.tieBarHalfZ);
      movingPlatenGroup.add(sleeve);
    }
  }

  // Twin bronze lower sliding shoes riding directly on clamping slideways (y = baseTopY + 0.11)
  const shoeBotY = D.baseTopY + 0.11;
  const shoeH = D.axisY - 0.97 - shoeBotY;
  const shoeGeo = trackGeo(tracker, new THREE.BoxGeometry(0.68, Math.max(0.14, shoeH + 0.08), 0.28));
  for (const sz of [-0.68, 0.68]) {
    const shoe = makeMesh('moving_platen', shoeGeo, bronzeBushingMat);
    shoe.position.set(-0.04, -0.97 - shoeH * 0.5 + 0.04, sz);
    movingPlatenGroup.add(shoe);
  }

  // --- 2B. Stationary Rear Hydraulic Ejector Cylinder (`Vérin d'éjection`) + Translating Chrome Push-Rods (`Tiges`) ---
  // Mechanically authentic layout: Cylinder barrel stays 100% FIXED behind Moving Platen & behind V-Toggle pin;
  // ONLY the chrome piston rod + forged crosshead yoke + twin chrome push-rods (passing cleanly above/below
  // movPin at y = ±0.17 through bronze platen bushings) advance into the mold's Batterie d'éjection!
  const ejectorBodyMat = createPartMat('ejector_unit', {
    color: 0x1e40af,
    roughness: 0.34,
    metalness: 0.62,
  });
  const ejectorSteelMat = createPartMat('ejector_unit', {
    color: 0x3b4859,
    roughness: 0.36,
    metalness: 0.78,
  });
  const ejectorChromeMat = createPartMat('ejector_unit', {
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.95,
  });

  // Stationary Hydraulic Cylinder Barrel mounted FIXED on movingPlatenGroup at x = -0.74 (rear end -0.96, front gland -0.52)
  const ejCylGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.115, 0.115, 0.44, 22));
  ejCylGeo.rotateZ(Math.PI / 2);
  const ejCyl = makeMesh('ejector_unit', ejCylGeo, ejectorBodyMat);
  ejCyl.position.set(-0.74, 0, 0);
  movingPlatenGroup.add(ejCyl);

  const ejEndCapGeo = trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.28, 0.28));
  for (const cx of [-0.96, -0.52]) {
    const cap = makeMesh('ejector_unit', ejEndCapGeo, ejectorSteelMat);
    cap.position.set(cx, 0, 0);
    movingPlatenGroup.add(cap);
  }

  // Stationary Front Bronze Gland Seal on cylinder head (-0.485) + 4 cylinder tie-bolts
  const ejGlandGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.068, 0.068, 0.045, 16));
  ejGlandGeo.rotateZ(Math.PI / 2);
  const ejGland = makeMesh('ejector_unit', ejGlandGeo, bronzeBushingMat, false);
  ejGland.position.set(-0.485, 0, 0);
  movingPlatenGroup.add(ejGland);

  // Stationary Cylinder Mounting Standoff Brackets anchoring fixed cylinder to Moving Platen (`y = ±0.26`)
  const ejBracketGeo = trackGeo(tracker, new THREE.BoxGeometry(0.36, 0.05, 0.24));
  for (const sy of [-0.24, 0.24]) {
    const brk = makeMesh('ejector_unit', ejBracketGeo, ejectorSteelMat, false);
    brk.position.set(-0.36, sy, 0);
    movingPlatenGroup.add(brk);
  }

  // Twin Stationary Hydraulic Brass Ports (YV14 Sortie / YV15 Rentrée) atop fixed cylinder barrel
  const ejPortGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.026, 0.07, 8));
  for (const px of [-0.88, -0.6]) {
    const port = makeMesh('ejector_unit', ejPortGeo, bronzeBushingMat, false);
    port.position.set(px, 0.145, 0);
    movingPlatenGroup.add(port);
  }

  // Twin Stationary Machined Bronze Platen Bushing Sleeves (`Fourreaux`) at y = ±0.17 where ONLY chrome push-rods pass through platen!
  const ejBoreBushingGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.052, 0.052, 0.39, 16));
  ejBoreBushingGeo.rotateZ(Math.PI / 2);
  for (const sy of [-0.17, 0.17]) {
    const bush = makeMesh('ejector_unit', ejBoreBushingGeo, bronzeBushingMat, false);
    bush.position.set(0, sy, 0);
    movingPlatenGroup.add(bush);
  }

  // Translating Ejector Rod & Crosshead Group (starts at x = 0, translates ONLY +ejectorTravel along +X!)
  const ejectorGroup = new THREE.Group();
  ejectorGroup.name = 'HydraulicEjectorGroup';
  ejectorGroup.position.set(0, 0, 0); // local to movingPlatenGroup
  movingPlatenGroup.add(ejectorGroup);

  // Central Chrome Piston Rod (`Tige principale`) emerging cleanly from stationary cylinder gland (-0.52) to Crosshead (-0.47)
  const ejMainRodGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.044, 0.044, 0.34, 16));
  ejMainRodGeo.rotateZ(Math.PI / 2);
  const ejMainRod = makeMesh('ejector_unit', ejMainRodGeo, ejectorChromeMat);
  ejMainRod.position.set(-0.62, 0, 0);
  ejectorGroup.add(ejMainRod);

  // Forged Crosshead Yoke (`Traverse d'éjection`) behind V-Toggle pin (travels -0.47 .. -0.31, always clear of movPin at -0.24!)
  const ejPlate = makeMesh(
    'ejector_unit',
    trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.44, 0.18)),
    ejectorSteelMat,
  );
  ejPlate.position.set(-0.47, 0, 0);
  ejectorGroup.add(ejPlate);

  // Twin Mirror-Chrome Ejector Push-Rods (`Tiges d'éjection`) sliding at y = ±0.17 (strictly clearing movPin!)
  // cleanly through Moving Platen bronze bushings directly onto Mold's Batterie d'éjection (`x = +0.355`)
  const ejPushRodGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.84, 14));
  ejPushRodGeo.rotateZ(Math.PI / 2);
  const quickCouplerRingGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.048, 0.048, 0.05, 14));
  quickCouplerRingGeo.rotateZ(Math.PI / 2);
  for (const sy of [-0.17, 0.17]) {
    const pushRod = makeMesh('ejector_unit', ejPushRodGeo, ejectorChromeMat);
    pushRod.position.set(-0.06, sy, 0);
    ejectorGroup.add(pushRod);

    const coupler = makeMesh('ejector_unit', quickCouplerRingGeo, bronzeBushingMat, false);
    coupler.position.set(0.24, sy, 0);
    ejectorGroup.add(coupler);
  }

  // Striker lug on Crosshead Yoke front flank that contacts stationary X14 Fin de course ONLY when fully retracted
  const x14Striker = makeMesh(
    'ejector_unit',
    trackGeo(tracker, new THREE.BoxGeometry(0.06, 0.055, 0.22)),
    bronzeBushingMat,
    false,
  );
  x14Striker.position.set(-0.47, -0.22, 0.19);
  ejectorGroup.add(x14Striker);

  // Stationary Rear Ejector Fin de course (X14) bolted onto MovingPlaten rear bracket (blocks mold close if not tripped!)
  const x14Body = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.1, 0.12, 0.08)),
    sensorBodyYellowMat,
  );
  x14Body.position.set(-0.54, -0.22, 0.28);
  movingPlatenGroup.add(x14Body);

  const x14LedMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    }),
  );
  sensorLedMats.set('X14', x14LedMat);
  const x14Led = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.BoxGeometry(0.028, 0.024, 0.02)),
    x14LedMat,
    false,
  );
  x14Led.position.set(-0.54, -0.19, 0.325);
  movingPlatenGroup.add(x14Led);

  // --- 2C. Split Bakelite Mold (Thermal Insulation Plates + Tasseaux + Internal Ejector Battery + Return Springs) ---
  const moldSteelMat = createPartMat('bakelite_mold', {
    color: 0x4b5563,
    roughness: 0.26,
    metalness: 0.84,
  });
  const moldCavityMat = createPartMat('bakelite_mold', {
    color: 0x1f2937,
    roughness: 0.22,
    metalness: 0.88,
  });
  // Thick Phenolic Thermal Insulation Plates (`Plaques isolantes thermiques`) isolating 175°C mold from platens
  const moldInsulationMat = createPartMat('bakelite_mold', {
    color: 0x92400e,
    roughness: 0.62,
    metalness: 0.08,
  });
  const moldSpringSteelMat = createPartMat('ejector_unit', {
    color: 0xfacc15,
    roughness: 0.28,
    metalness: 0.85,
  });
  const curedBakelitePartMat = createPartMat('bakelite_mold', {
    color: 0x2a1408,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.18,
    roughness: 0.24,
    metalness: 0.12,
  });

  // Moving Mold Half (attached to Moving Platen right face)
  const movingMoldGroup = new THREE.Group();
  movingMoldGroup.name = 'MovingMoldGroup';
  movingMoldGroup.position.set(0.18, 0, 0); // local to movingPlatenGroup (world x = -2.07)
  movingPlatenGroup.add(movingMoldGroup);

  // 1. Thermal Insulation Plate (`Plaque isolante` x = 0.00 .. 0.045)
  const movInsulPlate = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.045, 1.38, 1.38)),
    moldInsulationMat,
  );
  movInsulPlate.position.set(0.0225, 0, 0);
  movingMoldGroup.add(movInsulPlate);

  // 2. Mold Rear Clamping Plate (`Plaque semelle` x = 0.045 .. 0.145)
  const movBackPlate = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.1, 1.32, 1.32)),
    moldSteelMat,
  );
  movBackPlate.position.set(0.095, 0, 0);
  movingMoldGroup.add(movBackPlate);

  // 3. Top & Bottom Spacer Rails (`Tasseaux` x = 0.145 .. 0.445) leaving front/rear cutaway pocket for Ejector Battery!
  const tasseauGeo = trackGeo(tracker, new THREE.BoxGeometry(0.3, 0.18, 1.12));
  for (const ty of [-0.47, 0.47]) {
    const tasseau = makeMesh('bakelite_mold', tasseauGeo, moldSteelMat);
    tasseau.position.set(0.295, ty, 0);
    movingMoldGroup.add(tasseau);
  }

  // 4. Moving Cavity Plate (`Plaque porte-empreinte` x = 0.445 .. 0.66)
  const movCavityBlock = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.215, 1.12, 1.12)),
    moldSteelMat,
  );
  movCavityBlock.position.set(0.5525, 0, 0);
  movingMoldGroup.add(movCavityBlock);

  // 5. Internal Two-Plate Ejector Battery (`Batterie d'éjection`) + Coupling Stud + 4 Chrome Ejectors (`Éjecteurs`)
  const moldEjectorBatteryGroup = new THREE.Group();
  moldEjectorBatteryGroup.name = 'MoldEjectorBatteryGroup';
  movingMoldGroup.add(moldEjectorBatteryGroup);

  const ejBackPlate = makeMesh(
    'ejector_unit',
    trackGeo(tracker, new THREE.BoxGeometry(0.04, 0.72, 0.88)),
    moldCavityMat,
  );
  ejBackPlate.position.set(0.175, 0, 0);
  moldEjectorBatteryGroup.add(ejBackPlate);

  const ejRetainerPlate = makeMesh(
    'ejector_unit',
    trackGeo(tracker, new THREE.BoxGeometry(0.04, 0.72, 0.88)),
    moldSteelMat,
  );
  ejRetainerPlate.position.set(0.215, 0, 0);
  moldEjectorBatteryGroup.add(ejRetainerPlate);

  // Remove obsolete center coupler rod since twin chrome push-rods couple directly onto ejBackPlate at y = ±0.17!
  const ejBushingSeatGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.044, 0.044, 0.03, 14));
  ejBushingSeatGeo.rotateZ(Math.PI / 2);
  for (const sy of [-0.17, 0.17]) {
    const seat = makeMesh('ejector_unit', ejBushingSeatGeo, bronzeBushingMat, false);
    seat.position.set(0.145, sy, 0);
    moldEjectorBatteryGroup.add(seat);
  }

  // 4 Chrome Ejector Pins (`Éjecteurs`) sliding cleanly through movCavityBlock to core face (x = 0.74)
  const ejectorPinGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.525, 12));
  ejectorPinGeo.rotateZ(Math.PI / 2);
  for (const [py, pz] of [
    [-0.17, 0.17],
    [0.17, 0.17],
    [-0.17, -0.17],
    [0.17, -0.17],
  ] as const) {
    const ejPin = makeMesh('ejector_unit', ejectorPinGeo, ejectorChromeMat);
    ejPin.position.set(0.478, py, pz);
    moldEjectorBatteryGroup.add(ejPin);
  }

  // 6. Helical Return Springs (`Ressorts de rappel`) anchored at x = 0.445 pointing toward -X so scale.x compresses cleanly!
  class ReturnSpringHelixCurve extends THREE.Curve<THREE.Vector3> {
    private readonly len: number;
    constructor(len: number) {
      super();
      this.len = len;
    }
    getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
      const a = t * Math.PI * 2 * 5.5;
      return target.set(-t * this.len, Math.cos(a) * 0.046, Math.sin(a) * 0.046);
    }
  }
  const springGeo = trackGeo(
    tracker,
    new THREE.TubeGeometry(new ReturnSpringHelixCurve(0.21), 54, 0.011, 7, false),
  );
  const springPinGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.02, 0.02, 0.25, 10));
  springPinGeo.rotateZ(Math.PI / 2);
  const moldReturnSpringMeshes: THREE.Mesh[] = [];
  for (const [sy, sz] of [
    [0.27, 0.34],
    [-0.27, 0.34],
    [0.27, -0.34],
    [-0.27, -0.34],
  ] as const) {
    const guidePin = makeMesh('ejector_unit', springPinGeo, ejectorChromeMat, false);
    guidePin.position.set(0.32, sy, sz);
    movingMoldGroup.add(guidePin);

    const springMesh = makeMesh('ejector_unit', springGeo, moldSpringSteelMat, false);
    springMesh.position.set(0.445, sy, sz);
    movingMoldGroup.add(springMesh);
    moldReturnSpringMeshes.push(springMesh);
  }

  // Stepped Machined 3D Core (`Noyau usiné`) visible in the mold daylight opening (`x = 0.66 .. 0.74`)
  const coreBase = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.05, 0.56, 0.56)),
    moldCavityMat,
  );
  coreBase.position.set(0.685, 0, 0);
  movingMoldGroup.add(coreBase);

  const coreIsland = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.05, 0.38, 0.38)),
    ejectorSteelMat,
  );
  coreIsland.position.set(0.715, 0, 0);
  movingMoldGroup.add(coreIsland);

  const coreRibV = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.032, 0.34, 0.045)),
    moldCavityMat,
    false,
  );
  coreRibV.position.set(0.742, 0, 0);
  movingMoldGroup.add(coreRibV);

  // 4 Flush Bronze Ejector Pin Bushings (`Fourreaux d'éjecteurs`) machined into Core face
  const ejPinBushingGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.022, 12));
  ejPinBushingGeo.rotateZ(Math.PI / 2);
  for (const [py, pz] of [
    [-0.17, 0.17],
    [0.17, 0.17],
    [-0.17, -0.17],
    [0.17, -0.17],
  ] as const) {
    const pb = makeMesh('bakelite_mold', ejPinBushingGeo, bronzeBushingMat, false);
    pb.position.set(0.712, py, pz);
    movingMoldGroup.add(pb);
  }

  // Realistic Multi-Part 3D Molded Bakelite Phenolic Electrical Housing (`Pièce Bakélite`)
  // Seated on the 3D Core, pushed off by the 4 Chrome Ejectors, then dropping under gravity into the lower chute!
  const ejectedBakelitePartGroup = new THREE.Group();
  ejectedBakelitePartGroup.name = 'EjectedBakelitePartGroup';
  ejectedBakelitePartGroup.position.set(0.775, 0, 0);
  movingMoldGroup.add(ejectedBakelitePartGroup);

  const partShellBack = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.042, 0.44, 0.44)),
    curedBakelitePartMat,
    false,
  );
  ejectedBakelitePartGroup.add(partShellBack);

  const partRimHGeo = trackGeo(tracker, new THREE.BoxGeometry(0.05, 0.048, 0.44));
  const partRimVGeo = trackGeo(tracker, new THREE.BoxGeometry(0.05, 0.35, 0.048));
  for (const sy of [-0.196, 0.196]) {
    const rim = makeMesh('bakelite_mold', partRimHGeo, curedBakelitePartMat, false);
    rim.position.set(0.034, sy, 0);
    ejectedBakelitePartGroup.add(rim);
  }
  for (const sz of [-0.196, 0.196]) {
    const rim = makeMesh('bakelite_mold', partRimVGeo, curedBakelitePartMat, false);
    rim.position.set(0.034, 0, sz);
    ejectedBakelitePartGroup.add(rim);
  }

  const partCenterRib = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.044, 0.36, 0.042)),
    curedBakelitePartMat,
    false,
  );
  partCenterRib.position.set(0.03, 0, 0);
  ejectedBakelitePartGroup.add(partCenterRib);

  const partBossGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.055, 14));
  partBossGeo.rotateZ(Math.PI / 2);
  const partInsertGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.018, 0.018, 0.06, 10));
  partInsertGeo.rotateZ(Math.PI / 2);
  for (const [by, bz] of [
    [-0.125, 0.125],
    [0.125, 0.125],
    [-0.125, -0.125],
    [0.125, -0.125],
  ] as const) {
    const boss = makeMesh('bakelite_mold', partBossGeo, curedBakelitePartMat, false);
    boss.position.set(0.034, by, bz);
    ejectedBakelitePartGroup.add(boss);
    const ins = makeMesh('bakelite_mold', partInsertGeo, bronzeBushingMat, false);
    ins.position.set(0.036, by, bz);
    ejectedBakelitePartGroup.add(ins);
  }

  // Stationary Stainless Lower Parts Drop Chute (`Goulotte de récupération pièces`) beneath mold opening
  const dropChuteGroup = new THREE.Group();
  dropChuteGroup.name = 'MoldPartsDropChute';
  dropChuteGroup.position.set(-1.05, D.baseTopY + 0.06, 0);
  baseGroup.add(dropChuteGroup);

  const chuteRamp = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.92, 0.035, 0.86)),
    ejectorSteelMat,
    false,
  );
  chuteRamp.rotation.x = 0.22;
  dropChuteGroup.add(chuteRamp);
  for (const sx of [-0.46, 0.46]) {
    const sideWall = makeMesh(
      'bakelite_mold',
      trackGeo(tracker, new THREE.BoxGeometry(0.035, 0.14, 0.86)),
      ejectorSteelMat,
      false,
    );
    sideWall.position.set(sx, 0.06, 0);
    dropChuteGroup.add(sideWall);
  }

  // Mold guide leader pins projecting toward fixed mold
  const leaderPinGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.28, 14));
  leaderPinGeo.rotateZ(Math.PI / 2);
  for (const sy of [-0.42, 0.42]) {
    for (const sz of [-0.42, 0.42]) {
      const pin = makeMesh('bakelite_mold', leaderPinGeo, ejectorChromeMat);
      pin.position.set(0.76, sy, sz);
      movingMoldGroup.add(pin);
    }
  }

  // 3-Resistor Star (Étoile ★ / Y · 380V 3Ph) Heating Bank on Moving Mold Half (KM2 · Groupe 2)
  const movMoldHeaterMat = createPartMat('bakelite_mold', {
    color: 0xea580c,
    roughness: 0.3,
    metalness: 0.68,
  });
  const moldStarCopperMat = createPartMat('bakelite_mold', {
    color: 0xd97736,
    roughness: 0.22,
    metalness: 0.9,
  });
  const moldCeramicMat = createPartMat('bakelite_mold', {
    color: 0xe2e8f0,
    roughness: 0.55,
    metalness: 0.06,
  });
  heaterGlowMats.push(movMoldHeaterMat);

  const moldResCylGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.32, 14));
  moldResCylGeo.rotateZ(Math.PI / 2);
  const moldTermPostGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.09, 10));
  const moldStarBarGeo = trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.048, 0.66));
  const moldBaseBlockGeo = trackGeo(tracker, new THREE.BoxGeometry(0.46, 0.05, 0.78));
  const frontStarBackGeo = trackGeo(tracker, new THREE.BoxGeometry(0.42, 0.68, 0.04));
  const frontStarBarGeo = trackGeo(tracker, new THREE.BoxGeometry(0.052, 0.62, 0.042));
  const frontResCylGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.036, 0.28, 14));
  frontResCylGeo.rotateZ(Math.PI / 2);

  const addMoldStarBank = (
    targetGroup: THREE.Group,
    centerX: number,
    starSideDir: -1 | 1,
    resMat: THREE.MeshStandardMaterial,
  ) => {
    // Top 3-resistor Star bank on insulated steatite base (y = 0.56)
    const basePl = makeMesh('bakelite_mold', moldBaseBlockGeo, moldCeramicMat, false);
    basePl.position.set(centerX, 0.585, 0);
    targetGroup.add(basePl);

    for (const rz of [-0.26, 0, 0.26]) {
      const resTube = makeMesh('bakelite_mold', moldResCylGeo, resMat);
      resTube.position.set(centerX, 0.64, rz);
      targetGroup.add(resTube);

      const phPost = makeMesh('bakelite_mold', moldTermPostGeo, moldStarCopperMat, false);
      phPost.position.set(centerX - starSideDir * 0.16, 0.69, rz);
      targetGroup.add(phPost);
    }

    const starBar = makeMesh('bakelite_mold', moldStarBarGeo, moldStarCopperMat);
    starBar.position.set(centerX + starSideDir * 0.17, 0.655, 0);
    targetGroup.add(starBar);

    // Front-face (+Z = 0.56) 3-Resistor Star (★ Étoile) cartridge junction panel clearly visible from operator side
    const fBase = makeMesh('bakelite_mold', frontStarBackGeo, moldCeramicMat, false);
    fBase.position.set(centerX, 0, 0.58);
    targetGroup.add(fBase);

    for (const ry of [-0.22, 0, 0.22]) {
      const fRes = makeMesh('bakelite_mold', frontResCylGeo, resMat);
      fRes.position.set(centerX, ry, 0.618);
      targetGroup.add(fRes);

      const fPost = makeMesh('bakelite_mold', moldTermPostGeo, moldStarCopperMat, false);
      fPost.rotation.x = Math.PI / 2;
      fPost.position.set(centerX - starSideDir * 0.15, ry, 0.635);
      targetGroup.add(fPost);
    }

    // Vertical copper Star (★ Point Étoile) neutral tie-bar shorting all 3 front resistor ends together
    const fStarBar = makeMesh('bakelite_mold', frontStarBarGeo, moldStarCopperMat);
    fStarBar.position.set(centerX + starSideDir * 0.155, 0, 0.635);
    targetGroup.add(fStarBar);
  };

  addMoldStarBank(movingMoldGroup, 0.42, 1, movMoldHeaterMat);

  // Mounted K4 thermocouple probe head clamped onto Moving Mold heater block
  const k4Probe = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10)),
    sensorMetalMat,
    false,
  );
  k4Probe.position.set(0.42, 0.74, 0.44);
  movingMoldGroup.add(k4Probe);

  // Fixed Mold Half (mounted directly against Fixed Platen left face at world x = 0.04)
  const fixedMoldGroup = new THREE.Group();
  fixedMoldGroup.name = 'FixedMoldGroup';
  fixedMoldGroup.position.set(D.fixedPlatenX - 0.21, D.axisY, 0);
  clampingGroup.add(fixedMoldGroup);

  // Thermal Insulation Plate (`Plaque isolante` x = -0.045 .. 0.00) isolating 175°C Fixed Mold from Fixed Platen
  const fixInsulPlate = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.045, 1.38, 1.38)),
    moldInsulationMat,
  );
  fixInsulPlate.position.set(-0.0225, 0, 0);
  fixedMoldGroup.add(fixInsulPlate);

  const fixBackPlate = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.1, 1.32, 1.32)),
    moldSteelMat,
  );
  fixBackPlate.position.set(-0.095, 0, 0);
  fixedMoldGroup.add(fixBackPlate);

  const fixCavityBlock = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.415, 1.12, 1.12)),
    moldSteelMat,
  );
  fixCavityBlock.position.set(-0.3525, 0, 0);
  fixedMoldGroup.add(fixCavityBlock);

  // True Machined Recessed 3D Cavity Pocket (`Empreinte usinée` x = -0.66 .. -0.56) surrounded by 4 steel perimeter walls!
  const fixWallTBGeo = trackGeo(tracker, new THREE.BoxGeometry(0.1, 0.27, 1.12));
  for (const wy of [-0.425, 0.425]) {
    const wall = makeMesh('bakelite_mold', fixWallTBGeo, moldSteelMat);
    wall.position.set(-0.61, wy, 0);
    fixedMoldGroup.add(wall);
  }
  const fixWallLRGeo = trackGeo(tracker, new THREE.BoxGeometry(0.1, 0.58, 0.27));
  for (const wz of [-0.425, 0.425]) {
    const wall = makeMesh('bakelite_mold', fixWallLRGeo, moldSteelMat);
    wall.position.set(-0.61, 0, wz);
    fixedMoldGroup.add(wall);
  }

  // Mirror-polished Recessed Cavity Floor (`Fond d'empreinte` at x = -0.562) + Concentric Cavity Relief + Runners (`Canaux`)
  const cavityFloor = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.BoxGeometry(0.025, 0.58, 0.58)),
    moldCavityMat,
    false,
  );
  cavityFloor.position.set(-0.565, 0, 0);
  fixedMoldGroup.add(cavityFloor);

  // Conical Sprue Bushing (`Carotte`) + Twin Radial Feed Runners (`Canaux d'alimentation`)
  const sprueBushing = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.CylinderGeometry(0.048, 0.028, 0.06, 16)).rotateZ(Math.PI / 2),
    bronzeBushingMat,
    false,
  );
  sprueBushing.position.set(-0.585, 0, 0);
  fixedMoldGroup.add(sprueBushing);

  const sprueHole = makeMesh(
    'bakelite_mold',
    trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.026, 0.075, 14)).rotateZ(Math.PI / 2),
    curedBakelitePartMat,
    false,
  );
  sprueHole.position.set(-0.59, 0, 0);
  fixedMoldGroup.add(sprueHole);

  const runnerGeo = trackGeo(tracker, new THREE.BoxGeometry(0.02, 0.03, 0.42));
  const runnerBar = makeMesh('bakelite_mold', runnerGeo, curedBakelitePartMat, false);
  runnerBar.position.set(-0.58, 0, 0);
  fixedMoldGroup.add(runnerBar);

  // 4 Bronze Leader-Pin Receiving Bushings (`Bagues de guidage`) matching Moving Mold leader pins
  const leaderBushGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.056, 0.056, 0.04, 14));
  leaderBushGeo.rotateZ(Math.PI / 2);
  for (const sy of [-0.42, 0.42]) {
    for (const sz of [-0.42, 0.42]) {
      const lb = makeMesh('bakelite_mold', leaderBushGeo, bronzeBushingMat, false);
      lb.position.set(-0.655, sy, sz);
      fixedMoldGroup.add(lb);
    }
  }

  // Machined Parting-line Micro Gas Vents (`Évents`)
  const ventSlotGeo = trackGeo(tracker, new THREE.BoxGeometry(0.014, 0.02, 0.28));
  for (const vy of [-0.36, 0.36]) {
    const ventSlot = makeMesh('bakelite_mold', ventSlotGeo, ejectorChromeMat, false);
    ventSlot.position.set(-0.662, vy, 0.22);
    fixedMoldGroup.add(ventSlot);
  }

  // 3-Resistor Star (Étoile ★ / Y · 380V 3Ph) Heating Bank on Fixed Mold Half (KM1 · Groupe 1)
  const fixMoldHeaterMat = createPartMat('bakelite_mold', {
    color: 0xea580c,
    roughness: 0.3,
    metalness: 0.68,
  });
  heaterGlowMats.push(fixMoldHeaterMat);
  addMoldStarBank(fixedMoldGroup, -0.38, -1, fixMoldHeaterMat);

  // Mounted K5 thermocouple probe head on Fixed Mold
  const k5Probe = makeMesh(
    'field_sensors',
    trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10)),
    sensorMetalMat,
    false,
  );
  k5Probe.position.set(-0.38, 0.74, 0.44);
  fixedMoldGroup.add(k5Probe);

  // Bakelite Degassing Steam/Gas Vent Plumes at Mold Parting Line (visible ONLY during Degassing Vent)
  const degasVentGroup = new THREE.Group();
  degasVentGroup.name = 'BakeliteDegassingVentGroup';
  degasVentGroup.position.set(D.fixedPlatenX - 0.87, D.axisY, 0);
  degasVentGroup.visible = false;
  clampingGroup.add(degasVentGroup);
  const ventMat = trackMat(
    tracker,
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  for (const [vx, vy, vz, vr] of [
    [0, 0.42, 0.45, 0.12],
    [0, 0.66, 0.28, 0.16],
    [0, 0.56, -0.35, 0.14],
    [0, 0.84, 0.05, 0.18],
  ] as const) {
    const puff = new THREE.Mesh(
      trackGeo(tracker, new THREE.SphereGeometry(vr, 12, 10)),
      ventMat,
    );
    puff.position.set(vx, vy, vz);
    degasVentGroup.add(puff);
  }

  // --- 2D. Modular Hydro-Mechanical Clamping Unit (Massive Plunger Ram 140T + Single V-Toggle + FC1/FC2/BP03/Clapet) ---
  const initClampSol = solveHydroMechanicalClamping(0, 0);

  const plungerLockAssembly = buildPlungerLockCylinderAssembly(
    initClampSol,
    maxAniso,
    enableShadows,
  );
  clampingGroup.add(plungerLockAssembly.rootGroup);

  const vToggleApproachAssembly = buildVToggleApproachAssembly(
    initClampSol,
    movingPlatenGroup,
    maxAniso,
    enableShadows,
  );
  clampingGroup.add(vToggleApproachAssembly.rootGroup);

  const mergeAssemblyParts = (
    asmInteractables: THREE.Object3D[],
    asmMaterials: Map<MachinePartId, THREE.MeshStandardMaterial[]>,
  ) => {
    for (const obj of asmInteractables) {
      interactables.push(obj);
    }
    for (const [partId, mats] of asmMaterials) {
      let handle = partHandles.get(partId);
      if (!handle) {
        handle = { partId, materials: [], baseEmissiveHex: [] };
        partHandles.set(partId, handle);
      }
      for (const m of mats) {
        handle.materials.push(m);
        handle.baseEmissiveHex.push(m.emissive.getHex());
      }
    }
  };

  mergeAssemblyParts(
    plungerLockAssembly.interactables,
    plungerLockAssembly.partMaterials,
  );
  mergeAssemblyParts(
    vToggleApproachAssembly.interactables,
    vToggleApproachAssembly.partMaterials,
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. InjectionCarriageGroup (Carriage, Twin Injection Cylinders, Water-Cooled
  //    Bakelite Barrel + Cutaway, Nozzle, Conical Hopper, Helical Screw, Hyd Motor)
  // ═══════════════════════════════════════════════════════════════════════════
  const injectionGroup = new THREE.Group();
  injectionGroup.name = 'InjectionCarriageGroup';
  rootGroup.add(injectionGroup);

  // --- 3A. Injection Carriage, Slideway Sleds & Twin Hydraulic Injection Cylinders ---
  const carriageGroup = new THREE.Group();
  carriageGroup.name = 'InjectionCarriageSubGroup';
  injectionGroup.add(carriageGroup);

  const carrBeigeMat = createPartMat('injection_carriage', {
    color: 0xc2bcb0,
    roughness: 0.45,
    metalness: 0.3,
  });
  const carrSteelMat = createPartMat('injection_carriage', {
    color: 0x3b4859,
    roughness: 0.34,
    metalness: 0.78,
  });
  const carrChromeMat = createPartMat('injection_carriage', {
    color: 0xe6edf5,
    roughness: 0.14,
    metalness: 0.95,
  });

  // Lower carriage bridge sleds riding directly on the twin cylindrical slideways (y = baseTopY + 0.16)
  const sledY = D.baseTopY + 0.24;
  const frontSled = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.66, 0.26, 1.56)),
    carrSteelMat,
  );
  frontSled.position.set(3.54, sledY, 0);
  carriageGroup.add(frontSled);

  const rearSled = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.56, 0.26, 1.56)),
    carrSteelMat,
  );
  rearSled.position.set(5.54, sledY, 0);
  carriageGroup.add(rearSled);

  // Longitudinal side beams connecting front & rear sleds
  const sideBeamGeo = trackGeo(
    tracker,
    new THREE.BoxGeometry(2.0, 0.2, 0.24),
  );
  for (const sz of [-0.62, 0.62]) {
    const beam = makeMesh('injection_carriage', sideBeamGeo, carrBeigeMat);
    beam.position.set(4.54, sledY, sz);
    carriageGroup.add(beam);
  }

  // Rear Seal & Purge Housing Bridge (`Boîtier de purge & Racleurs` x = 3.26..3.88, behind Hopper!)
  const frontFeedBase = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.56, 0.54, 1.48)),
    carrBeigeMat,
  );
  frontFeedBase.position.set(3.54, 2.18, 0);
  carriageGroup.add(frontFeedBase);

  const frontFeedRearCheek = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.56, 0.44, 0.42)),
    carrBeigeMat,
  );
  frontFeedRearCheek.position.set(3.54, 2.75, -0.53);
  carriageGroup.add(frontFeedRearCheek);

  // Bottom Purge Drop Tray (`Lumière de purge`) under rear barrel before Racleurs seals
  const purgeDropTray = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.38, 0.06, 0.42)),
    carrSteelMat,
    false,
  );
  purgeDropTray.position.set(3.48, 2.48, 0.06);
  carriageGroup.add(purgeDropTray);

  // Symmetrical Front Guide Yoke Frame (`Flasque avant de guidage`, x = 3.80) bolted down onto frontFeedBase & frontSled:
  // Anchors all 4 chrome guide columns (y = D.axisY ± 0.38, z = ±0.46) with zero floating ends!
  const frontGuideCheekGeo = trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.92, 0.34));
  for (const gz of [-0.46, 0.46]) {
    const fCheek = makeMesh('injection_carriage', frontGuideCheekGeo, carrBeigeMat);
    fCheek.position.set(3.8, D.axisY, gz);
    carriageGroup.add(fCheek);
  }
  const frontGuideTopBridge = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.16, 1.26)),
    carrBeigeMat,
  );
  frontGuideTopBridge.position.set(3.8, D.axisY + 0.46, 0);
  carriageGroup.add(frontGuideTopBridge);

  const frontGuideLowerBridge = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.34, 1.48)),
    carrSteelMat,
  );
  frontGuideLowerBridge.position.set(3.78, 2.1, 0);
  carriageGroup.add(frontGuideLowerBridge);

  // Heavy cast clamping collar separating Heated Barrel from Cold Feed Throat & Rear Seal Sleeve (`x = 3.20`)
  const barrelMountCollarGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.28, 0.28, 0.12, 24));
  barrelMountCollarGeo.rotateZ(Math.PI / 2);
  const barrelMountCollar = makeMesh(
    'injection_carriage',
    barrelMountCollarGeo,
    carrSteelMat,
  );
  barrelMountCollar.position.set(3.2, D.axisY, 0);
  carriageGroup.add(barrelMountCollar);

  // Closed-Portal Rear Carriage Frame (`Cadre portique arrière`, x = 5.54) —
  // Central opening (|z| < 0.52) clears the 5-Star Radial Motor travel while anchoring BOTH Twin Cylinders & all 4 Guide Columns!
  const rearYokeBase = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.32, 0.38, 1.6)),
    carrBeigeMat,
  );
  rearYokeBase.position.set(5.54, 2.09, 0);
  carriageGroup.add(rearYokeBase);

  const rearPillarGeo = trackGeo(tracker, new THREE.BoxGeometry(0.32, 1.12, 0.28));
  for (const pz of [-0.66, 0.66]) {
    const pillar = makeMesh('injection_carriage', rearPillarGeo, carrBeigeMat);
    pillar.position.set(5.54, 2.75, pz);
    carriageGroup.add(pillar);
  }

  // Overhead Rear Portal Tie-Beam (`Traverse supérieure portique`) above 5-Star Motor (y = 3.33, clears motor r=0.46)
  const rearTopPortalBeam = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.32, 0.16, 1.6)),
    carrBeigeMat,
  );
  rearTopPortalBeam.position.set(5.54, 3.33, 0);
  carriageGroup.add(rearTopPortalBeam);

  // 4 Bolted Square Steel End-Flanges, Clamping Collars & Chrome Hex Lock-Nuts at BOTH ends (Front Yoke x=3.80 & Rear Portal x=5.54)
  // Positioned proudly outside the yoke/portal faces (zero coplanar Z-fighting!) so all 4 chrome guide columns are solidly anchored.
  const guideFlangePlateGeo = trackGeo(tracker, new THREE.BoxGeometry(0.036, 0.19, 0.19));
  const guideFlangeBoltGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.013, 0.013, 0.056, 6));
  guideFlangeBoltGeo.rotateZ(Math.PI / 2);
  const guideSteppedCollarGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.072, 0.078, 0.064, 16));
  guideSteppedCollarGeo.rotateZ(Math.PI / 2);
  const guideEndLockNutGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.06, 0.06, 0.048, 6));
  guideEndLockNutGeo.rotateZ(Math.PI / 2);
  // Full-thickness machined cantilever ear bracket bridging flush from Rear Portal pillar (z=±0.66) to Guide Column (z=±0.46)
  const rearCantileverBracketGeo = trackGeo(tracker, new THREE.BoxGeometry(0.32, 0.22, 0.34));

  // 4 Hardened Chrome Guide Columns (`Colonnes de guidage`) spanning full length x = 3.67..5.75 through both bolted yokes
  const guideColGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.044, 0.044, 2.08, 18));
  guideColGeo.rotateZ(Math.PI / 2);
  for (const gy of [D.axisY - 0.38, D.axisY + 0.38]) {
    for (const gz of [-0.46, 0.46]) {
      const col = makeMesh('injection_carriage', guideColGeo, carrChromeMat, false);
      col.position.set(4.71, gy, gz);
      carriageGroup.add(col);

      // Front Guide Yoke (x = 3.72..3.88): proud front & rear 4-bolt steel end-flanges + inner collar + outer hex lock-nut
      for (const fx of [3.702, 3.898]) {
        const fPlate = makeMesh('injection_carriage', guideFlangePlateGeo, carrSteelMat, false);
        fPlate.position.set(fx, gy, gz);
        carriageGroup.add(fPlate);
        for (const by of [-0.065, 0.065]) {
          for (const bz of [-0.065, 0.065]) {
            const bolt = makeMesh('injection_carriage', guideFlangeBoltGeo, carrChromeMat, false);
            bolt.position.set(fx, gy + by, gz + bz);
            carriageGroup.add(bolt);
          }
        }
      }
      const fInnerCollar = makeMesh('injection_carriage', guideSteppedCollarGeo, carrSteelMat, false);
      fInnerCollar.position.set(3.948, gy, gz);
      carriageGroup.add(fInnerCollar);
      const fLockNut = makeMesh('injection_carriage', guideEndLockNutGeo, carrChromeMat, false);
      fLockNut.position.set(3.66, gy, gz);
      carriageGroup.add(fLockNut);

      // Rear Portal (x = 5.38..5.70): flush cantilever bridge + front & rear 4-bolt steel end-flanges + inner collar + rear hex lock-nut
      const rArm = makeMesh('injection_carriage', rearCantileverBracketGeo, carrBeigeMat, false);
      rArm.position.set(5.54, gy, gz > 0 ? 0.53 : -0.53);
      carriageGroup.add(rArm);

      for (const rx of [5.362, 5.718]) {
        const rPlate = makeMesh('injection_carriage', guideFlangePlateGeo, carrSteelMat, false);
        rPlate.position.set(rx, gy, gz);
        carriageGroup.add(rPlate);
        for (const by of [-0.065, 0.065]) {
          for (const bz of [-0.065, 0.065]) {
            const bolt = makeMesh('injection_carriage', guideFlangeBoltGeo, carrChromeMat, false);
            bolt.position.set(rx, gy + by, gz + bz);
            carriageGroup.add(bolt);
          }
        }
      }
      const rInnerCollar = makeMesh('injection_carriage', guideSteppedCollarGeo, carrSteelMat, false);
      rInnerCollar.position.set(5.312, gy, gz);
      carriageGroup.add(rInnerCollar);
      const rLockNut = makeMesh('injection_carriage', guideEndLockNutGeo, carrChromeMat, false);
      rLockNut.position.set(5.76, gy, gz);
      carriageGroup.add(rLockNut);
    }
  }

  // Twin Parallel Heavy Hydraulic Injection Cylinder Barrels (`Vérins d'injection`)
  // Supported solidly by: (1) Rear Portal Flange (x=5.46), (2) Welded Lower Cradle Sub-Frame, (3) Mid-Barrel Saddles, & (4) Rear Bolster Pedestals!
  const injCylGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.145, 0.145, 1.24, 24),
  );
  injCylGeo.rotateZ(Math.PI / 2);
  const injGlandFlangeGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.185, 0.185, 0.08, 16),
  );
  injGlandFlangeGeo.rotateZ(Math.PI / 2);

  // Twin Brass Cylinder Air Bleeders (Purgeurs d'air) at top crest of Twin Injection Cylinders
  const injPurgeSeatGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.024, 0.03, 0.04, 6));
  const injPurgeCapGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.018, 0.018, 0.038, 12));
  const injPurgeBrassMat = createPartMat('injection_carriage', {
    color: 0xd97706,
    roughness: 0.26,
    metalness: 0.86,
  });

  // Heavy Welded Twin-Cylinder Cradle Sub-Frame (`Berceau support vérins d'injection`) extending x = 5.54..6.78
  const cradleLongBeamGeo = trackGeo(tracker, new THREE.BoxGeometry(1.26, 0.24, 0.26));
  const cradleMidSaddleGeo = trackGeo(tracker, new THREE.BoxGeometry(0.22, 0.64, 0.26));
  const cradleRearPedestalGeo = trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.72, 0.3));
  const cradleGussetGeo = trackGeo(tracker, new THREE.BoxGeometry(0.76, 0.16, 0.18));

  for (const sz of [-0.66, 0.66]) {
    // Longitudinal lower cradle rail bolted onto rearSled & rearYokeBase
    const cradleRail = makeMesh('injection_carriage', cradleLongBeamGeo, carrSteelMat);
    cradleRail.position.set(6.16, 1.84, sz);
    carriageGroup.add(cradleRail);

    // Angled knee gusset tying cradle rail cleanly into rearSled / rearYokeBase
    const gusset = makeMesh('injection_carriage', cradleGussetGeo, carrSteelMat, false);
    gusset.position.set(5.98, 2.02, sz);
    gusset.rotation.z = -0.22;
    carriageGroup.add(gusset);

    // Mid-barrel steel saddle block cradling cylinder underside directly onto cradle rail
    const midSaddle = makeMesh('injection_carriage', cradleMidSaddleGeo, carrBeigeMat);
    midSaddle.position.set(6.08, 2.28, sz);
    carriageGroup.add(midSaddle);

    // Heavy rear cylinder pedestal bolted from cradle rail up to cylinder rear cap
    const rearPedestal = makeMesh('injection_carriage', cradleRearPedestalGeo, carrBeigeMat);
    rearPedestal.position.set(6.71, 2.28, sz);
    carriageGroup.add(rearPedestal);

    const cyl = makeMesh('injection_carriage', injCylGeo, carrSteelMat);
    cyl.position.set(6.06, D.axisY, sz);
    carriageGroup.add(cyl);

    const gland = makeMesh('injection_carriage', injGlandFlangeGeo, carrChromeMat, false);
    gland.position.set(5.46, D.axisY, sz);
    carriageGroup.add(gland);

    const pSeat = makeMesh('injection_carriage', injPurgeSeatGeo, injPurgeBrassMat, false);
    pSeat.position.set(5.68, D.axisY + 0.165, sz);
    carriageGroup.add(pSeat);

    const pCap = makeMesh('injection_carriage', injPurgeCapGeo, carrChromeMat, false);
    pCap.position.set(5.68, D.axisY + 0.2, sz);
    carriageGroup.add(pCap);
  }

  // Rear Cylinder End Tie-Yoke resting squarely atop both Cradle Rails & Rear Pedestals
  const injRearLowerTie = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.22, 1.6)),
    carrBeigeMat,
  );
  injRearLowerTie.position.set(6.71, 1.88, 0);
  carriageGroup.add(injRearLowerTie);
  const injRearCapGeo = trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.44, 0.32));
  for (const sz of [-0.66, 0.66]) {
    const cap = makeMesh('injection_carriage', injRearCapGeo, carrBeigeMat);
    cap.position.set(6.71, D.axisY, sz);
    carriageGroup.add(cap);
  }

  // Twin Stationary Carriage Shift Cylinder Barrels (`Vérins d'approche pontet`) anchored to Fixed Platen in baseGroup (z = ±0.50, y = 2.26 — ZERO collision with Barrel Support!)
  const shiftCylGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.095, 0.095, 1.44, 18));
  shiftCylGeo.rotateZ(Math.PI / 2);
  const shiftFlangeGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.122, 0.122, 0.065, 16));
  shiftFlangeGeo.rotateZ(Math.PI / 2);
  const shiftPortBossGeo = trackGeo(tracker, new THREE.BoxGeometry(0.078, 0.068, 0.078));
  const shiftRaccordHexGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.026, 0.026, 0.052, 6));
  const shiftMountLugGeo = trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.24, 0.24));
  const shiftRodGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.046, 0.046, 2.28, 14));
  shiftRodGeo.rotateZ(Math.PI / 2);
  const shiftClevisGeo = trackGeo(tracker, new THREE.BoxGeometry(0.12, 0.16, 0.16));
  for (const sz of [-0.5, 0.5]) {
    // Fixed barrel & platen lug on baseGroup
    const lug = makeMesh('base_frame', shiftMountLugGeo, carrSteelMat, false);
    lug.position.set(D.fixedPlatenX + 0.24, D.axisY - 0.48, sz);
    baseGroup.add(lug);

    const sCyl = makeMesh('injection_carriage', shiftCylGeo, carrSteelMat);
    sCyl.position.set(1.18, D.axisY - 0.48, sz);
    baseGroup.add(sCyl);

    // Front & rear machined cylinder end-cap flanges
    for (const fx of [0.49, 1.87]) {
      const flange = makeMesh('injection_carriage', shiftFlangeGeo, carrChromeMat, false);
      flange.position.set(fx, D.axisY - 0.48, sz);
      baseGroup.add(flange);
    }

    // Bottom machined port bosses + brass hex raccords for YV8 (Avance pontet, x=0.58) & YV9 (Recul pontet, x=1.76)
    for (const px of [0.58, 1.76]) {
      const pBoss = makeMesh('injection_carriage', shiftPortBossGeo, carrSteelMat, false);
      pBoss.position.set(px, D.axisY - 0.58, sz);
      baseGroup.add(pBoss);

      const pRaccord = makeMesh('injection_carriage', shiftRaccordHexGeo, injPurgeBrassMat, false);
      pRaccord.position.set(px, D.axisY - 0.635, sz);
      baseGroup.add(pRaccord);
    }

    // Moving telescoping piston rod anchored cleanly onto Front Feed Housing clevis in carriageGroup
    const sClevis = makeMesh('injection_carriage', shiftClevisGeo, carrSteelMat, false);
    sClevis.position.set(3.24, D.axisY - 0.48, sz);
    carriageGroup.add(sClevis);

    const sRod = makeMesh('injection_carriage', shiftRodGeo, carrChromeMat);
    sRod.position.set(2.14, D.axisY - 0.48, sz);
    carriageGroup.add(sRod);
  }

  // Stepped T-Inverted Barrel Front Support Pedestal riding on slideways (`z = ±0.74` base, narrow central web `|z| <= 0.18` -> ZERO collision with approach cylinders at `z = ±0.50`!)
  const barrelSupportSaddle = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.32, 0.18, 1.5)),
    carrSteelMat,
  );
  barrelSupportSaddle.position.set(1.68, D.baseTopY + 0.25, 0);
  carriageGroup.add(barrelSupportSaddle);

  const barrelSupportWeb = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.65, 0.36)),
    carrSteelMat,
  );
  barrelSupportWeb.position.set(1.68, 2.21, 0);
  carriageGroup.add(barrelSupportWeb);

  // --- 3B. Copper Hot-Oil Jacketed Bakelite Barrel (Fourreau), Tapered Nozzle (Buse) & Conical Hopper (Trémie) ---
  const barrelGroup = new THREE.Group();
  barrelGroup.name = 'BarrelAndNozzleGroup';
  injectionGroup.add(barrelGroup);

  const barrelFrontCutawayGroup = new THREE.Group();
  barrelFrontCutawayGroup.name = 'BarrelFrontCutawayShell';
  barrelGroup.add(barrelFrontCutawayGroup);

  const barrelSteelMat = createPartMat('barrel_hopper', {
    color: 0x64748b,
    roughness: 0.28,
    metalness: 0.84,
    side: THREE.DoubleSide,
  });
  // Electrolytic Copper tubing carrying hot thermal oil around the Bakelite barrel & nozzle
  const copperOilTubeMat = createPartMat('barrel_hopper', {
    color: 0xd97736,
    roughness: 0.22,
    metalness: 0.9,
  });
  const brassFittingMat = createPartMat('barrel_hopper', {
    color: 0xb45309,
    roughness: 0.28,
    metalness: 0.86,
  });
  const nozzleChromeMat = createPartMat('barrel_hopper', {
    color: 0xdbe3ec,
    roughness: 0.16,
    metalness: 0.94,
  });
  const hopperSteelMat = createPartMat('barrel_hopper', {
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.76,
    side: THREE.DoubleSide,
  });

  // Tapered Nozzle (Buse, LatheGeometry aligned along X)
  const nozzleLen = D.barrelStartX - D.nozzleTipX;
  const nozzleProfile = [
    new THREE.Vector2(0.035, 0),
    new THREE.Vector2(0.068, 0.04),
    new THREE.Vector2(0.11, nozzleLen * 0.45),
    new THREE.Vector2(0.21, nozzleLen * 0.78),
    new THREE.Vector2(0.26, nozzleLen),
  ];
  const nozzleGeo = trackGeo(tracker, new THREE.LatheGeometry(nozzleProfile, 28));
  nozzleGeo.rotateZ(-Math.PI / 2);
  const nozzleMesh = makeMesh('barrel_hopper', nozzleGeo, nozzleChromeMat);
  nozzleMesh.position.set(D.nozzleTipX, D.axisY, 0);
  barrelGroup.add(nozzleMesh);

  // Main Barrel Split Clamshell (Rear half permanent + Front half toggleable for Cutaway!)
  const barrelLen = D.barrelEndX - D.barrelStartX;
  const barrelCenterX = (D.barrelStartX + D.barrelEndX) * 0.5;

  // Rear 180° barrel trough (z <= 0, always visible so cutaway shows hollow barrel wall behind screw)
  const barrelRearGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.21, 0.21, barrelLen, 24, 1, true, Math.PI / 2, Math.PI),
  );
  barrelRearGeo.rotateZ(Math.PI / 2);
  const barrelRearMesh = makeMesh('barrel_hopper', barrelRearGeo, barrelSteelMat);
  barrelRearMesh.position.set(barrelCenterX, D.axisY, 0);
  barrelGroup.add(barrelRearMesh);

  // Front 180° barrel shell (z >= 0, hidden when barrelCutaway = true!)
  const barrelFrontGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.21, 0.21, barrelLen, 24, 1, true, -Math.PI / 2, Math.PI),
  );
  barrelFrontGeo.rotateZ(Math.PI / 2);
  const barrelFrontMesh = makeMesh('barrel_hopper', barrelFrontGeo, barrelSteelMat);
  barrelFrontMesh.position.set(barrelCenterX, D.axisY, 0);
  barrelFrontCutawayGroup.add(barrelFrontMesh);

  // Copper Hot-Oil Circulation Tubing Coils wrapped around Barrel (Fourreau) — split rear (z<=0) / front (z>=0) for clean Cutaway!
  const barrelCoilRearGeo = trackGeo(
    tracker,
    new THREE.TorusGeometry(0.246, 0.03, 12, 24, Math.PI),
  );
  barrelCoilRearGeo.rotateZ(Math.PI / 2);
  barrelCoilRearGeo.rotateY(-Math.PI / 2); // arc spans z <= 0, y in [-R, +R] (rear half)
  const barrelCoilFrontGeo = trackGeo(
    tracker,
    new THREE.TorusGeometry(0.246, 0.03, 12, 24, Math.PI),
  );
  barrelCoilFrontGeo.rotateZ(Math.PI / 2);
  barrelCoilFrontGeo.rotateY(Math.PI / 2); // arc spans z >= 0, y in [-R, +R] (front cutaway half)

  // Removable front cheek of Rear Seal & Purge Housing (hides cleanly in Cutaway mode!)
  const frontFeedFrontCheek = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.56, 0.44, 0.42)),
    carrBeigeMat,
  );
  frontFeedFrontCheek.position.set(3.54, 2.75, 0.53);
  barrelFrontCutawayGroup.add(frontFeedFrontCheek);

  // Water-Cooled Grooved Feed Zone (`Zone froide · Eau · Rainures longitudinales`) around Hopper at x = 2.86!
  const coldJacketMat = createPartMat('barrel_hopper', {
    color: 0x0284c7,
    roughness: 0.34,
    metalness: 0.68,
    side: THREE.DoubleSide,
  });
  const racleurSealMat = createPartMat('barrel_hopper', {
    color: 0x16a34a,
    roughness: 0.45,
    metalness: 0.2,
  });
  const coldJacketRearGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.255, 0.255, 0.52, 24, 1, true, Math.PI / 2, Math.PI),
  );
  coldJacketRearGeo.rotateZ(Math.PI / 2);
  const coldJacketRear = makeMesh('barrel_hopper', coldJacketRearGeo, coldJacketMat, false);
  coldJacketRear.position.set(D.hopperCenterX, D.axisY, 0);
  barrelGroup.add(coldJacketRear);

  const coldJacketFrontGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.255, 0.255, 0.52, 24, 1, true, -Math.PI / 2, Math.PI),
  );
  coldJacketFrontGeo.rotateZ(Math.PI / 2);
  const coldJacketFront = makeMesh('barrel_hopper', coldJacketFrontGeo, coldJacketMat, false);
  coldJacketFront.position.set(D.hopperCenterX, D.axisY, 0);
  barrelFrontCutawayGroup.add(coldJacketFront);

  // Machined Longitudinal Grooves (`Rainures`) on inner rear bore under Hopper for Differential Friction!
  const grooveGeo = trackGeo(tracker, new THREE.BoxGeometry(0.54, 0.018, 0.02));
  for (const ga of [Math.PI * 0.72, Math.PI * 0.88, Math.PI * 1.12, Math.PI * 1.28]) {
    const groove = makeMesh('barrel_hopper', grooveGeo, carrSteelMat, false);
    groove.position.set(D.hopperCenterX, D.axisY + Math.cos(ga) * 0.16, Math.sin(ga) * 0.16);
    barrelGroup.add(groove);
  }

  // Brass Cold-Water Inlet/Outlet Hex Ports on rear flank of Zone Froide Jacket (`x = 2.74, 2.98; z = -0.26`)
  const coldPortGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.034, 0.034, 0.09, 6));
  coldPortGeo.rotateX(Math.PI / 2);
  for (const wx of [D.hopperCenterX - 0.12, D.hopperCenterX + 0.12]) {
    const wp = makeMesh('barrel_hopper', coldPortGeo, brassFittingMat, false);
    wp.position.set(wx, D.axisY + 0.14, -0.26);
    barrelGroup.add(wp);
  }

  // Twin Rear Scraper Seals (`Racleurs`) at x = 3.84..3.88 riding strictly on smooth rear shaft
  const racleurGeo = trackGeo(tracker, new THREE.TorusGeometry(0.11, 0.022, 10, 22));
  racleurGeo.rotateY(Math.PI / 2);
  for (const rx of [3.84, 3.89]) {
    const seal = makeMesh('barrel_hopper', racleurGeo, racleurSealMat, false);
    seal.position.set(rx, D.axisY, 0);
    barrelGroup.add(seal);
  }

  // Copper Hot-Oil Coils strictly ahead of the Cold Feed Zone (`1.18 .. 2.40`)
  const barrelCoilXs = [
    1.18, 1.32, 1.46, 1.6,
    1.84, 1.98, 2.12, 2.26, 2.4,
  ];
  for (const cx of barrelCoilXs) {
    const rearRing = makeMesh('barrel_hopper', barrelCoilRearGeo, copperOilTubeMat);
    rearRing.position.set(cx, D.axisY, 0);
    barrelGroup.add(rearRing);

    const frontRing = makeMesh('barrel_hopper', barrelCoilFrontGeo, copperOilTubeMat);
    frontRing.position.set(cx, D.axisY, 0);
    barrelFrontCutawayGroup.add(frontRing);
  }

  // Twin Rear/Top Copper Supply (Aller, z=-0.18) & Return (Retour, z=-0.28) Oil Distribution Headers
  // Strictly span heated section x ∈ [1.13, 2.55], stopping cleanly BEFORE Zone Froide water ports (x = 2.74 / 2.98)!
  const jacketCentersX = [1.46, 1.98, 2.36];
  const oilHeaderGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.03, 0.03, 1.42, 12));
  oilHeaderGeo.rotateZ(Math.PI / 2);
  const supplyHeader = makeMesh('barrel_hopper', oilHeaderGeo, copperOilTubeMat, false);
  supplyHeader.position.set(1.84, D.axisY + 0.34, -0.18);
  barrelGroup.add(supplyHeader);

  const returnHeader = makeMesh('barrel_hopper', oilHeaderGeo, copperOilTubeMat, false);
  returnHeader.position.set(1.84, D.axisY + 0.22, -0.28);
  barrelGroup.add(returnHeader);

  const unionGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.04, 0.04, 0.14, 10));
  const supBranchGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10));
  supBranchGeo.rotateX(Math.PI / 2);
  const retBranchGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.18, 10));
  retBranchGeo.rotateX(Math.PI / 2);
  const headerEndHexGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.06, 6));
  headerEndHexGeo.rotateZ(Math.PI / 2);
  for (const jx of [1.18, ...jacketCentersX]) {
    const riser = makeMesh('barrel_hopper', unionGeo, brassFittingMat, false);
    riser.position.set(jx, D.axisY + 0.27, -0.18);
    barrelGroup.add(riser);

    const supBranch = makeMesh('barrel_hopper', supBranchGeo, copperOilTubeMat, false);
    supBranch.position.set(jx, D.axisY + 0.24, -0.12);
    barrelGroup.add(supBranch);

    const retBranch = makeMesh('barrel_hopper', retBranchGeo, copperOilTubeMat, false);
    retBranch.position.set(jx, D.axisY + 0.22, -0.19);
    barrelGroup.add(retBranch);
  }
  for (const [hy, hz] of [
    [D.axisY + 0.34, -0.18],
    [D.axisY + 0.22, -0.28],
  ] as const) {
    const endHex = makeMesh('barrel_hopper', headerEndHexGeo, brassFittingMat, false);
    endHex.position.set(2.55, hy, hz);
    barrelGroup.add(endHex);
  }

  // Rear cutaway Bakelite powder -> molten paste trough bed inside Barrel + dynamic Melt Cushion (`Matelas`)
  const barrelPowderMat = createPartMat('barrel_hopper', {
    color: 0x452b1f,
    roughness: 0.82,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const barrelMeltMat = createPartMat('barrel_hopper', {
    color: 0xb45309,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.3,
    roughness: 0.45,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const troughPowderGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.155, 0.155, 0.72, 18, 1, true, Math.PI / 2, Math.PI),
  );
  troughPowderGeo.rotateZ(Math.PI / 2);
  const troughPowderMesh = makeMesh('barrel_hopper', troughPowderGeo, barrelPowderMat, false);
  troughPowderMesh.position.set(D.hopperCenterX, D.axisY, 0);
  barrelGroup.add(troughPowderMesh);

  const troughMeltGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.155, 0.155, 1.28, 18, 1, true, Math.PI / 2, Math.PI),
  );
  troughMeltGeo.rotateZ(Math.PI / 2);
  const troughMeltMesh = makeMesh('barrel_hopper', troughMeltGeo, barrelMeltMat, false);
  troughMeltMesh.position.set(1.86, D.axisY, 0);
  barrelGroup.add(troughMeltMesh);

  const cushionGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.15, 0.15, 1.0, 20));
  cushionGeo.rotateZ(Math.PI / 2);
  const meltCushionMesh = makeMesh('barrel_hopper', cushionGeo, barrelMeltMat, false);
  meltCushionMesh.position.set(1.3, D.axisY, 0);
  barrelGroup.add(meltCushionMesh);

  // K0 / K1 / K2 / K3 Thermocouples monitoring Barrel Oil-Heated Zones (front flange + 3 barrel zones)
  const tcStemGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10));
  const tcHeadGeo = trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.055, 0.055));
  for (const tcX of [1.18, ...jacketCentersX]) {
    const stem = makeMesh('field_sensors', tcStemGeo, sensorMetalMat, false);
    stem.position.set(tcX, D.axisY + 0.26, 0.14);
    barrelGroup.add(stem);

    const head = makeMesh('field_sensors', tcHeadGeo, sensorBodyDarkMat, false);
    head.position.set(tcX, D.axisY + 0.33, 0.14);
    barrelGroup.add(head);
  }

  // =========================================================================
  // 1K. Standalone External Hot-Oil Boiler / Thermoregulator (Chaudière d'huile autonome)
  // Seated cleanly on workshop floor (y = D.floorY) right beside the injection unit (x = 7.45, z = -0.55);
  // completely independent of the electrical Armoire, pumping hot oil through flexible hoses
  // into the barrel copper tubing!
  // =========================================================================
  const boilerGroup = new THREE.Group();
  boilerGroup.name = 'StandaloneOilBoilerGroup';
  boilerGroup.position.set(7.45, D.floorY, -0.55);
  baseGroup.add(boilerGroup);

  const boilerOrangeMat = createPartMat('oil_thermoregulator', {
    color: 0xc2410c,
    roughness: 0.38,
    metalness: 0.28,
  });
  const boilerDarkMat = createPartMat('oil_thermoregulator', {
    color: 0x273244,
    roughness: 0.44,
    metalness: 0.56,
  });
  const boilerCopperMat = createPartMat('oil_thermoregulator', {
    color: 0xd97736,
    roughness: 0.24,
    metalness: 0.9,
  });
  const boilerGlowMat = createPartMat('oil_thermoregulator', {
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.25,
  });
  const boilerOilGlassMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  const boilerAmberOilMat = createPartMat('oil_thermoregulator', {
    color: 0xd97706,
    emissive: 0x92400e,
    emissiveIntensity: 0.22,
    roughness: 0.2,
    metalness: 0.08,
    transparent: true,
    opacity: 0.78,
  });
  const boilerLimitBlueMat = createPartMat('oil_thermoregulator', {
    color: 0x1d4ed8,
    roughness: 0.36,
    metalness: 0.32,
  });
  const boilerWaterPortMat = createPartMat('oil_thermoregulator', {
    color: 0x0284c7,
    roughness: 0.34,
    metalness: 0.55,
  });
  const boilerFaceMat = createPartMat('oil_thermoregulator', {
    map: createOilBoilerFaceTexture(tracker, maxAniso),
    roughness: 0.36,
    metalness: 0.16,
  });

  // Ground contact shadow under standalone Chaudière d'huile
  const boilerShadow = new THREE.Mesh(
    trackGeo(tracker, new THREE.PlaneGeometry(1.7, 1.4)),
    trackMat(
      tracker,
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(tracker),
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  boilerShadow.rotation.x = -Math.PI / 2;
  boilerShadow.position.set(0, 0.005, 0);
  boilerGroup.add(boilerShadow);

  // 4 industrial caster/leveling feet seated flush on y = 0
  const bFootGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.065, 0.075, 0.1, 14));
  for (const fx of [-0.42, 0.42]) {
    for (const fz of [-0.32, 0.32]) {
      const bf = makeMesh('oil_thermoregulator', bFootGeo, boilerDarkMat);
      bf.position.set(fx, 0.05, fz);
      boilerGroup.add(bf);
    }
  }

  // Heavy steel cabinet base platform (y = 0.10 -> 0.24) + back/top frame framing the cutaway bay
  const boilerBaseDeck = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(1.06, 0.14, 0.84)),
    boilerDarkMat,
  );
  boilerBaseDeck.position.set(0, 0.17, 0);
  boilerGroup.add(boilerBaseDeck);

  const boilerRearPanel = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(1.04, 1.04, 0.12)),
    boilerDarkMat,
  );
  boilerRearPanel.position.set(0, 0.76, -0.35);
  boilerGroup.add(boilerRearPanel);

  const boilerTopDeck = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(1.06, 0.08, 0.82)),
    boilerOrangeMat,
  );
  boilerTopDeck.position.set(0, 1.28, 0);
  boilerGroup.add(boilerTopDeck);

  // Translucent Thermal-Oil Reservoir (`Réservoir Huile caloporteuse`) on left half (`x = -0.24`)
  const resOilFill = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(0.46, 0.62, 0.5)),
    boilerAmberOilMat,
    false,
  );
  resOilFill.position.set(-0.24, 0.56, 0.02);
  boilerGroup.add(resOilFill);

  const resGlassShell = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(0.48, 0.86, 0.52)),
    boilerOilGlassMat,
    false,
  );
  resGlassShell.position.set(-0.24, 0.68, 0.02);
  boilerGroup.add(resGlassShell);

  // Submerged Helical Copper Cooling Coil (`Serpentin eau froide`) visible inside reservoir
  const serpRingGeo = trackGeo(tracker, new THREE.TorusGeometry(0.15, 0.018, 10, 22));
  serpRingGeo.rotateX(Math.PI / 2);
  for (let s = 0; s < 4; s++) {
    const sr = makeMesh('oil_thermoregulator', serpRingGeo, boilerCopperMat, false);
    sr.position.set(-0.28, 0.34 + s * 0.11, 0.02);
    boilerGroup.add(sr);
  }

  // Mechanical Lever Float (`Flotteur à boule + Tige verticale`) keeping Fin de course ABOVE hot lid!
  const floatBall = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.SphereGeometry(0.068, 16, 14)),
    boilerGlowMat,
    false,
  );
  floatBall.position.set(-0.1, 0.86, 0.08);
  boilerGroup.add(floatBall);

  const floatRod = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.CylinderGeometry(0.014, 0.014, 0.72, 10)),
    boilerDarkMat,
    false,
  );
  floatRod.position.set(-0.1, 1.24, 0.08);
  boilerGroup.add(floatRod);

  const floatGland = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.07, 10)),
    boilerCopperMat,
    false,
  );
  floatGland.position.set(-0.1, 1.33, 0.08);
  boilerGroup.add(floatGland);

  // Elevated Dry `Fin de course` Limit Switch mounted on cool-air standoff bracket (`y = 1.56`)
  const fcStandoff = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(0.055, 0.28, 0.065)),
    boilerDarkMat,
    false,
  );
  fcStandoff.position.set(-0.22, 1.46, 0.08);
  boilerGroup.add(fcStandoff);

  const fcBody = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(0.095, 0.13, 0.08)),
    boilerLimitBlueMat,
  );
  fcBody.position.set(-0.22, 1.58, 0.08);
  boilerGroup.add(fcBody);

  const fcLever = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(0.11, 0.02, 0.024)),
    boilerCopperMat,
    false,
  );
  fcLever.position.set(-0.14, 1.6, 0.08);
  boilerGroup.add(fcLever);

  // Cutaway 380V Chaudière Heating Chamber (`Corps de chauffe`, right half `x = +0.24`) w/ 3 glowing Thermoplongeurs
  const boilerDrumShell = makeMesh(
    'oil_thermoregulator',
    trackGeo(
      tracker,
      new THREE.CylinderGeometry(0.17, 0.17, 0.56, 22, 1, true, Math.PI * 0.45, Math.PI * 1.15),
    ),
    boilerOrangeMat,
  );
  boilerDrumShell.position.set(0.24, 0.92, 0.02);
  boilerGroup.add(boilerDrumShell);

  for (const ex of [0.18, 0.24, 0.3]) {
    const elem = makeMesh(
      'oil_thermoregulator',
      trackGeo(tracker, new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10)),
      boilerGlowMat,
      false,
    );
    elem.position.set(ex, 0.92, 0.04);
    boilerGroup.add(elem);
  }

  // Dedicated Gear Circulation Pump (`Pompe à engrenages`) & Motor on right flank (`y = 0.42`)
  const circPumpGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.13, 0.13, 0.36, 18));
  circPumpGeo.rotateZ(Math.PI / 2);
  const circPump = makeMesh('oil_thermoregulator', circPumpGeo, boilerDarkMat);
  circPump.position.set(0.26, 0.42, 0.12);
  boilerGroup.add(circPump);

  // Autonomous 380V Coffret Électrique (`Coffret 380V`) on top right facing forward (+Z)
  const boilerConsole = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.BoxGeometry(0.48, 0.48, 0.36)),
    boilerDarkMat,
  );
  boilerConsole.position.set(0.24, 1.56, 0.08);
  boilerGroup.add(boilerConsole);

  const boilerFace = makeMesh(
    'oil_thermoregulator',
    trackGeo(tracker, new THREE.PlaneGeometry(0.44, 0.44)),
    boilerFaceMat,
    false,
  );
  boilerFace.position.set(0.24, 1.56, 0.265);
  boilerGroup.add(boilerFace);

  // Brass Rear Cold-Water Cooling Ports (`Entrée / Sortie Eau Serpentin`, local z = -0.41 -> world -0.96)
  const cwPortGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.08, 10));
  cwPortGeo.rotateX(Math.PI / 2);
  for (const [wx, wy] of [
    [-0.21, 0.42],
    [-0.07, 0.3],
  ] as const) {
    const wp = makeMesh('oil_thermoregulator', cwPortGeo, boilerWaterPortMat, false);
    wp.position.set(wx, wy, -0.41);
    boilerGroup.add(wp);
  }

  // Brass Supply (Aller) & Return (Retour) top outlet fittings on the Thermorégulateur rear deck
  // (Placed at local (-0.06 / +0.10, 1.36, -0.22) -> world (7.39 / 7.55, 1.44, -0.77), cleanly behind Coffret 380V!)
  for (const fx of [-0.06, 0.1]) {
    const port = makeMesh(
      'oil_thermoregulator',
      trackGeo(tracker, new THREE.CylinderGeometry(0.042, 0.042, 0.18, 12)),
      boilerCopperMat,
    );
    port.position.set(fx, 1.36, -0.22);
    boilerGroup.add(port);
  }

  // (Twin 90° parallel copper thermal-oil pipes + live-flexing braided thermal flexibles are routed inside machinePipingAssembly)

  // --- 3B-bis. Industrial 150kg Electronic Platform Scale (`Balance électronique 150 kg · 30×40 cm · d=10g`)
  //             with Bakelite Weighing Bowl (`غرفية / Bol de dosage Bakélite`) beside the Workshop Wall ---
  const scaleGroup = new THREE.Group();
  scaleGroup.name = 'WorkshopElectronicPlatformScale150kg';
  scaleGroup.position.set(8.42, D.floorY, -0.18);
  scaleGroup.rotation.y = -0.36;
  baseGroup.add(scaleGroup);

  const scaleBlackEnamelMat = createPartMat('barrel_hopper', {
    color: 0x141922,
    roughness: 0.28,
    metalness: 0.68,
  });
  const scaleDiamondPlateMat = createPartMat('barrel_hopper', {
    map: createDiamondPlateTexture(tracker, maxAniso),
    roughness: 0.3,
    metalness: 0.72,
  });
  const scaleStainlessMat = createPartMat('barrel_hopper', {
    color: 0xdbe2ec,
    roughness: 0.22,
    metalness: 0.88,
  });
  const scaleDisplayFaceMat = createPartMat('barrel_hopper', {
    map: createPlatformScaleDisplayTexture(tracker, maxAniso),
    roughness: 0.24,
    metalness: 0.18,
  });
  const scaleCordMat = createPartMat('barrel_hopper', {
    color: 0x0b0f17,
    roughness: 0.65,
    metalness: 0.1,
  });
  const bakeliteDosePowderMat = createPartMat('barrel_hopper', {
    color: 0x6b3a1f,
    emissive: 0x241005,
    emissiveIntensity: 0.18,
    roughness: 0.85,
    metalness: 0.04,
  });

  // Architectural Workshop Side Wall Partition (`Mur d'atelier latéral`) right behind/beside the weighing station
  const wallPartitionGroup = new THREE.Group();
  wallPartitionGroup.name = 'WorkshopWeighingWallPartition';
  wallPartitionGroup.position.set(9.18, D.floorY, -0.24);
  baseGroup.add(wallPartitionGroup);

  const wallUpperPanel = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.14, 3.2, 2.55)),
    trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.78,
        metalness: 0.18,
      }),
    ),
  );
  wallUpperPanel.position.set(0, 1.6, 0);
  wallUpperPanel.receiveShadow = enableShadows;
  wallPartitionGroup.add(wallUpperPanel);

  const wallDadoPanel = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 1.15, 2.57)),
    trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.64,
        metalness: 0.28,
      }),
    ),
  );
  wallDadoPanel.position.set(-0.01, 0.575, 0);
  wallPartitionGroup.add(wallDadoPanel);

  const wallAmberStripe = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.165, 0.075, 2.58)),
    trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.38,
        metalness: 0.2,
      }),
    ),
  );
  wallAmberStripe.position.set(-0.012, 1.16, 0);
  wallPartitionGroup.add(wallAmberStripe);

  // Wall-mounted 220V Industrial Socket Box (`Prise murale atelier`) powering the 150kg scale
  const wallSocketBox = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.08, 0.14, 0.12)),
    scaleStainlessMat,
    false,
  );
  wallSocketBox.position.set(-0.1, 0.72, -0.32);
  wallPartitionGroup.add(wallSocketBox);

  // 1. 4 Adjustable Chrome Leveling Feet (`Pieds réglables chromés`) + Load-Cell Sub-Frame
  const scaleFootPadGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.048, 0.054, 0.026, 18));
  const scaleFootStemGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.018, 0.018, 0.045, 12));
  const scaleCornerBlockGeo = trackGeo(tracker, new THREE.BoxGeometry(0.085, 0.036, 0.085));
  for (const fx of [-0.24, 0.24]) {
    for (const fz of [-0.31, 0.31]) {
      const pad = makeMesh('barrel_hopper', scaleFootPadGeo, scaleStainlessMat, false);
      pad.position.set(fx, 0.013, fz);
      scaleGroup.add(pad);

      const stem = makeMesh('barrel_hopper', scaleFootStemGeo, scaleStainlessMat, false);
      stem.position.set(fx, 0.038, fz);
      scaleGroup.add(stem);

      const cBlock = makeMesh('barrel_hopper', scaleCornerBlockGeo, scaleBlackEnamelMat, false);
      cBlock.position.set(fx, 0.064, fz);
      scaleGroup.add(cBlock);
    }
  }

  // 2. Under-chassis load-cell frame (`Châssis capteur de charge`) + Folded Black Diamond-Plate Platform (`Plateau 30×40 cm en tôle larmée noire`)
  const scaleSubChassis = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.56, 0.045, 0.72)),
    scaleBlackEnamelMat,
  );
  scaleSubChassis.position.set(0, 0.086, 0);
  scaleGroup.add(scaleSubChassis);

  const scalePlatformTop = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.62, 0.072, 0.8)),
    scaleDiamondPlateMat,
  );
  scalePlatformTop.position.set(0, 0.132, 0);
  scaleGroup.add(scalePlatformTop);

  // 3. Rear Folding/Bolted Column Bracket (`Collier de fixation pliant noir`) + Chrome Clamping Bolts
  const mastBaseCollar = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.15, 0.11, 0.15)),
    scaleBlackEnamelMat,
  );
  mastBaseCollar.position.set(0, 0.185, -0.45);
  scaleGroup.add(mastBaseCollar);

  const mastClampBoltGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.014, 0.014, 0.17, 12));
  mastClampBoltGeo.rotateZ(Math.PI / 2);
  for (const by of [0.16, 0.21]) {
    const cBolt = makeMesh('barrel_hopper', mastClampBoltGeo, scaleStainlessMat, false);
    cBolt.position.set(0, by, -0.41);
    scaleGroup.add(cBolt);
  }

  // Curved Black Load-Cell Signal Cable (`Câble capteur noir`) looping out of the platform into the column base (exact detail from photo)
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 0.11, -0.36),
    new THREE.Vector3(0.16, 0.13, -0.39),
    new THREE.Vector3(0.14, 0.21, -0.44),
    new THREE.Vector3(0.03, 0.24, -0.45),
  ]);
  const cordMesh = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.TubeGeometry(cordCurve, 16, 0.009, 8, false)),
    scaleCordMat,
    false,
  );
  scaleGroup.add(cordMesh);

  // 4. Tall Black Vertical Column Mast (`Colonne verticale noire`)
  const scaleColumnMast = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.088, 1.12, 0.088)),
    scaleBlackEnamelMat,
  );
  scaleColumnMast.position.set(0, 0.76, -0.45);
  scaleGroup.add(scaleColumnMast);

  const mastTopBracket = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.11, 0.09, 0.12)),
    scaleBlackEnamelMat,
    false,
  );
  mastTopBracket.position.set(0, 1.33, -0.44);
  scaleGroup.add(mastTopBracket);

  // 5. Angled Brushed-Stainless Indicator Head (`Boîtier afficheur inox incliné`) with 3 Red LED Rows & Tactile Keypad
  const indicatorHeadGroup = new THREE.Group();
  indicatorHeadGroup.position.set(0, 1.41, -0.41);
  indicatorHeadGroup.rotation.x = -0.32;
  scaleGroup.add(indicatorHeadGroup);

  const indicatorShell = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.46, 0.26, 0.1)),
    scaleStainlessMat,
  );
  indicatorHeadGroup.add(indicatorShell);

  const indicatorRearBack = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.42, 0.22, 0.04)),
    scaleBlackEnamelMat,
    false,
  );
  indicatorRearBack.position.set(0, 0, -0.055);
  indicatorHeadGroup.add(indicatorRearBack);

  const indicatorFace = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.PlaneGeometry(0.43, 0.235)),
    scaleDisplayFaceMat,
    false,
  );
  indicatorFace.position.set(0, 0, 0.052);
  indicatorHeadGroup.add(indicatorFace);

  // 6. Industrial Weighing Bowl (`غرفية / Bol de dosage Bakélite`) seated atop the Diamond-Plate Platform + Phenolic Powder Mound & Hand Scoop
  const bowlGroup = new THREE.Group();
  bowlGroup.name = 'BakeliteWeighingBowlGroup';
  bowlGroup.position.set(0, 0.168, 0.03);
  scaleGroup.add(bowlGroup);

  const bowlProfile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.135, 0.0),
    new THREE.Vector2(0.15, 0.025),
    new THREE.Vector2(0.215, 0.165),
    new THREE.Vector2(0.232, 0.175),
    new THREE.Vector2(0.225, 0.185),
    new THREE.Vector2(0.202, 0.172),
    new THREE.Vector2(0.138, 0.022),
    new THREE.Vector2(0.001, 0.022),
  ];
  const weighingBowlMesh = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.LatheGeometry(bowlProfile, 28)),
    scaleStainlessMat,
  );
  bowlGroup.add(weighingBowlMesh);

  // Twin side grab handles on the weighing bowl (`غرفية`)
  const bowlEarGeo = trackGeo(tracker, new THREE.TorusGeometry(0.036, 0.009, 8, 16, Math.PI));
  for (const side of [-1, 1]) {
    const ear = makeMesh('barrel_hopper', bowlEarGeo, scaleStainlessMat, false);
    ear.position.set(side * 0.215, 0.145, 0);
    ear.rotation.z = -side * (Math.PI / 2);
    ear.rotation.y = Math.PI / 2;
    bowlGroup.add(ear);
  }

  // Phenolic Bakelite Powder Fill (`Poudre phénolique Bakélite — 1.25 kg`) inside the bowl
  const powderBaseDisc = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.CylinderGeometry(0.186, 0.138, 0.11, 24)),
    bakeliteDosePowderMat,
    false,
  );
  powderBaseDisc.position.set(0, 0.075, 0);
  bowlGroup.add(powderBaseDisc);

  const powderConeMound = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.ConeGeometry(0.184, 0.075, 24)),
    bakeliteDosePowderMat,
    false,
  );
  powderConeMound.position.set(0, 0.165, 0);
  bowlGroup.add(powderConeMound);

  // Small Stainless Dosing Scoop (`مغرفة الدوزاج`) resting diagonally in the Bakelite powder
  const scoopGroup = new THREE.Group();
  scoopGroup.position.set(0.06, 0.175, 0.04);
  scoopGroup.rotation.set(0.25, 0.4, -0.48);
  bowlGroup.add(scoopGroup);

  const scoopCup = makeMesh(
    'barrel_hopper',
    trackGeo(
      tracker,
      new THREE.CylinderGeometry(0.036, 0.028, 0.095, 16, 1, false, 0, Math.PI * 1.25),
    ).rotateZ(Math.PI / 2),
    scaleStainlessMat,
    false,
  );
  scoopGroup.add(scoopCup);

  const scoopHandle = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.CylinderGeometry(0.009, 0.011, 0.11, 10)).rotateZ(Math.PI / 2),
    scaleBlackEnamelMat,
    false,
  );
  scoopHandle.position.set(0.095, 0.012, 0);
  scoopGroup.add(scoopHandle);

  // Conical Bakelite Feed Hopper (Trémie, mounted squarely atop Central Feed Housing at x = 3.50)
  const hopperGroup = new THREE.Group();
  hopperGroup.name = 'HopperGroup';
  hopperGroup.position.set(D.hopperCenterX, D.axisY + 0.24, 0);
  injectionGroup.add(hopperGroup);

  const throatBlock = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.CylinderGeometry(0.24, 0.26, 0.22, 24)),
    barrelSteelMat,
  );
  throatBlock.position.set(0, 0.14, 0);
  hopperGroup.add(throatBlock);

  const hopperProfile = [
    new THREE.Vector2(0.14, 0.28),
    new THREE.Vector2(0.16, 0.42),
    new THREE.Vector2(0.56, 1.32),
    new THREE.Vector2(0.56, 1.54),
    new THREE.Vector2(0.61, 1.54),
    new THREE.Vector2(0.61, 1.59),
    new THREE.Vector2(0.52, 1.59),
  ];
  const hopperCone = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.LatheGeometry(hopperProfile, 32)),
    hopperSteelMat,
  );
  hopperGroup.add(hopperCone);

  // Stainless hopper top lid & grab handle
  const hopperLid = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.CylinderGeometry(0.6, 0.6, 0.045, 32)),
    hopperSteelMat,
    false,
  );
  hopperLid.position.set(0, 1.61, 0);
  hopperGroup.add(hopperLid);

  const lidHandle = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.05, 0.05)),
    barrelSteelMat,
    false,
  );
  lidHandle.position.set(0, 1.66, 0);
  hopperGroup.add(lidHandle);

  // Recessed Graduated Sight-Glass Window (`Fenêtre de niveau`) mounted FLUSH along the cone slope (+atan2(dr, dy))
  const hopperSlopeRad = Math.atan2(0.56 - 0.16, 1.32 - 0.42);
  const sightMidY = 0.88;
  const sightConeR = 0.16 + 0.4 * ((sightMidY - 0.42) / 0.9);
  const hopperSightGroup = new THREE.Group();
  hopperSightGroup.position.set(0, sightMidY, sightConeR + 0.018);
  hopperSightGroup.rotation.x = hopperSlopeRad;
  hopperGroup.add(hopperSightGroup);

  const hopperWindowFrame = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.21, 0.52, 0.032)),
    barrelSteelMat,
    false,
  );
  hopperSightGroup.add(hopperWindowFrame);

  // Dark recessed empty chamber behind the dynamic Bakelite powder column
  const hopperSightBack = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.44, 0.035)),
    trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        color: 0x0b1018,
        roughness: 0.9,
        metalness: 0.1,
      }),
    ),
    false,
  );
  hopperSightBack.position.set(0, 0, 0.005);
  hopperSightGroup.add(hopperSightBack);

  // Live Depleting Bakelite Phenolic Powder Column (pivot anchored cleanly at bottom edge `y = -0.215`!)
  const powderFillGeo = trackGeo(tracker, new THREE.BoxGeometry(0.132, 0.43, 0.032));
  powderFillGeo.translate(0, 0.215, 0);
  const hopperPowderFillMesh = makeMesh(
    'barrel_hopper',
    powderFillGeo,
    trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        color: 0x6b3a1f,
        emissive: 0x2b1307,
        emissiveIntensity: 0.22,
        roughness: 0.82,
        metalness: 0.04,
      }),
    ),
    false,
  );
  hopperPowderFillMesh.position.set(0, -0.215, 0.012);
  hopperPowderFillMesh.scale.y = 0.86;
  hopperSightGroup.add(hopperPowderFillMesh);

  // Graduated Level Tick Marks (25%, 50%, 75%, 100%)
  const sightTickMat = trackMat(
    tracker,
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
  );
  const sightTickGeo = trackGeo(tracker, new THREE.BoxGeometry(0.038, 0.008, 0.004));
  for (const frac of [0.25, 0.5, 0.75, 1.0]) {
    const tick = new THREE.Mesh(sightTickGeo, sightTickMat);
    tick.position.set(0.048, -0.215 + frac * 0.42, 0.032);
    hopperSightGroup.add(tick);
  }

  // Translucent Acrylic Sight Glass Pane
  const clearSightGlassMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  const hopperWindow = makeMesh(
    'barrel_hopper',
    trackGeo(tracker, new THREE.BoxGeometry(0.144, 0.445, 0.008)),
    clearSightGlassMat,
    false,
  );
  hopperWindow.position.set(0, 0, 0.028);
  hopperSightGroup.add(hopperWindow);

  // --- 3C. Helical Bakelite Screw (Vis) & Coaxial Rear Hydraulic Drive Motor ---
  const screwGroup = new THREE.Group();
  screwGroup.name = 'BakeliteScrewGroup';
  screwGroup.position.set(0, D.axisY, 0);
  injectionGroup.add(screwGroup);

  const screwChromeMat = createPartMat('screw_hyd_motor', {
    color: 0xf1f5f9,
    roughness: 0.12,
    metalness: 0.96,
  });
  const screwFlightMat = createPartMat('screw_hyd_motor', {
    color: 0x38bdf8,
    roughness: 0.2,
    metalness: 0.88,
  });

  // Low-Compression Bakelite Screw (~1.16:1 ratio!) spanning into Moving Radial Motor shaft (5.34)
  // With screwMaxStrokeX = 0.82 and D.hopperCenterX = 2.86:
  //   * Full forward Injection (screwShiftX = -0.82): Pointe tip at 1.14 (> 1.05), flights 1.58..3.02 STILL cover Hopper!
  //   * Full retracted Dosage (screwShiftX = 0.00): Pointe tip at 1.96, flights 2.40..3.84 (~3.8 turns ahead of Hopper, tail before Racleurs 3.84!)
  const screwRootProfile = [
    new THREE.Vector2(0.102, 2.38),
    new THREE.Vector2(0.102, 2.74),
    new THREE.Vector2(0.088, 3.1),
    new THREE.Vector2(0.088, 3.84),
    new THREE.Vector2(0.088, 5.34),
  ];
  const screwCoreGeo = trackGeo(tracker, new THREE.LatheGeometry(screwRootProfile, 22));
  screwCoreGeo.rotateZ(-Math.PI / 2);
  const screwCore = makeMesh('screw_hyd_motor', screwCoreGeo, screwChromeMat);
  screwGroup.add(screwCore);

  // High-contrast axial drive splines on exposed rear shaft so counter-clockwise spin (`Sens anti-horaire`) is unmistakable
  const splineRibMat = createPartMat('screw_hyd_motor', {
    color: 0xf59e0b,
    roughness: 0.24,
    metalness: 0.82,
  });
  const splineRibGeo = trackGeo(tracker, new THREE.BoxGeometry(0.95, 0.036, 0.028));
  for (let s = 0; s < 3; s++) {
    const rib = makeMesh(
      'screw_hyd_motor',
      splineRibGeo,
      s === 0 ? splineRibMat : carrSteelMat,
      false,
    );
    const a = (s * Math.PI * 2) / 3;
    rib.position.set(4.42, Math.cos(a) * 0.092, Math.sin(a) * 0.092);
    rib.rotation.x = a;
    screwGroup.add(rib);
  }

  // Short Conical Bakelite Screw Check Tip (`Pointe courte`, nose at 1.96, base at 2.12) + wings + stem + Siège + sliding Gold Bague!
  const screwTipGeo = trackGeo(tracker, new THREE.ConeGeometry(0.122, 0.16, 22));
  screwTipGeo.rotateZ(Math.PI / 2);
  const screwTip = makeMesh('screw_hyd_motor', screwTipGeo, screwChromeMat);
  screwTip.position.set(2.04, 0, 0);
  screwGroup.add(screwTip);

  const wingGeo = trackGeo(tracker, new THREE.BoxGeometry(0.048, 0.24, 0.026));
  for (let w = 0; w < 3; w++) {
    const wing = makeMesh('screw_hyd_motor', wingGeo, screwChromeMat, false);
    wing.position.set(2.14, 0, 0);
    wing.rotation.x = (w * Math.PI) / 3;
    screwGroup.add(wing);
  }

  const checkStemGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.06, 0.06, 0.22, 16));
  checkStemGeo.rotateZ(Math.PI / 2);
  const checkStem = makeMesh('screw_hyd_motor', checkStemGeo, screwChromeMat, false);
  checkStem.position.set(2.25, 0, 0);
  screwGroup.add(checkStem);

  const clapetRingMat = createPartMat('screw_hyd_motor', {
    color: 0xf59e0b,
    roughness: 0.2,
    metalness: 0.88,
  });
  const clapetRingGroup = new THREE.Group();
  clapetRingGroup.name = 'MachineScrewClapetBague';
  // Sealed center = 2.316 (rear face at 2.360 flush on Siège); Open center = 2.211 (open gap!)
  clapetRingGroup.position.set(2.316, 0, 0);
  screwGroup.add(clapetRingGroup);

  const clapetRingGeo = trackGeo(
    tracker,
    new THREE.CylinderGeometry(0.142, 0.142, 0.088, 20, 1, true),
  );
  clapetRingGeo.rotateZ(Math.PI / 2);
  clapetRingGroup.add(makeMesh('screw_hyd_motor', clapetRingGeo, clapetRingMat, false));

  const bagueRimGeo = trackGeo(tracker, new THREE.TorusGeometry(0.118, 0.024, 10, 20));
  bagueRimGeo.rotateY(Math.PI / 2);
  for (const rx of [-0.032, 0.032]) {
    const rim = makeMesh('screw_hyd_motor', bagueRimGeo, clapetRingMat, false);
    rim.position.set(rx, 0, 0);
    clapetRingGroup.add(rim);
  }

  const clapetSeatGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.132, 0.144, 0.056, 20));
  clapetSeatGeo.rotateZ(Math.PI / 2);
  const clapetSeat = makeMesh('screw_hyd_motor', clapetSeatGeo, carrSteelMat, false);
  clapetSeat.position.set(2.388, 0, 0); // front face at 2.360
  screwGroup.add(clapetSeat);

  // Glowing molten Bakelite pass-through annulus inside Clapet when OPEN during Dosage
  const clapetFlowMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.72,
      roughness: 0.26,
      metalness: 0.08,
    }),
  );
  const clapetFlowGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.11, 0.11, 0.14, 16));
  clapetFlowGeo.rotateZ(Math.PI / 2);
  const clapetFlowMesh = makeMesh('screw_hyd_motor', clapetFlowGeo, clapetFlowMat, false);
  clapetFlowMesh.position.set(2.26, 0, 0);
  clapetFlowMesh.visible = false;
  screwGroup.add(clapetFlowMesh);

  // Long 3D helical Bakelite screw flights (`2.40 .. 3.84`, 12 turns — ALWAYS under Hopper!)
  const helixCurve = new ScrewHelixCurve(2.4, 1.44, 0.142, 12);
  const helixGeo = trackGeo(
    tracker,
    new THREE.TubeGeometry(helixCurve, 210, 0.03, 8, false),
  );
  const helixMesh = makeMesh('screw_hyd_motor', helixGeo, screwFlightMat);
  screwGroup.add(helixMesh);

  // Moving Injection Thrust Crosshead Sled (`Chariot porte-moteur`):
  // Bolted rigidly to the Thrust Bearing Housing, Twin Injection Piston Rods, AND 5-Star Radial Hydraulic Motor
  // so the ENTIRE motor assembly translates 1:1 axially with the Bakelite screw (`injSol.screwShiftX`)!
  const injectionMotorSledGroup = new THREE.Group();
  injectionMotorSledGroup.name = 'InjectionMotorCrossheadSled';
  injectionGroup.add(injectionMotorSledGroup);

  const crossheadPlate = makeMesh(
    'injection_carriage',
    trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.96, 1.52)),
    carrBeigeMat,
  );
  crossheadPlate.position.set(5.1, D.axisY, 0);
  injectionMotorSledGroup.add(crossheadPlate);

  // 4 Machined Golden-Bronze Flanged Linear Guide Bushings (`Bagues de guidage en bronze doré`)
  // riding coaxially on the 4 chrome guide columns with bolted collars, black wiper seals, and brass grease nipples
  const bronzeBushingGoldMat = createPartMat('injection_carriage', {
    color: 0xeab308,
    roughness: 0.22,
    metalness: 0.88,
    emissive: 0x422006,
    emissiveIntensity: 0.08,
  });
  const wiperSealDarkMat = createPartMat('injection_carriage', {
    color: 0x111827,
    roughness: 0.62,
    metalness: 0.15,
  });
  const crossBushingSleeveGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.084, 0.084, 0.44, 20));
  crossBushingSleeveGeo.rotateZ(Math.PI / 2);
  const crossBushingFlangeGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.112, 0.112, 0.04, 20));
  crossBushingFlangeGeo.rotateZ(Math.PI / 2);
  const crossWiperRingGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.062, 0.062, 0.024, 16));
  crossWiperRingGeo.rotateZ(Math.PI / 2);
  const crossFlangeBoltGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.012, 0.012, 0.052, 6));
  crossFlangeBoltGeo.rotateZ(Math.PI / 2);
  const crossGreaseNippleGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.013, 0.015, 0.038, 6));

  for (const gy of [D.axisY - 0.38, D.axisY + 0.38]) {
    for (const gz of [-0.46, 0.46]) {
      // Main golden-bronze linear sleeve protruding 0.10 units cleanly on both sides of crossheadPlate (x = 4.98..5.22)
      const bushSleeve = makeMesh('injection_carriage', crossBushingSleeveGeo, bronzeBushingGoldMat, false);
      bushSleeve.position.set(5.1, gy, gz);
      injectionMotorSledGroup.add(bushSleeve);

      // Bolted golden-bronze flange collars seated flush against both faces of crossheadPlate
      for (const fx of [4.96, 5.24]) {
        const flange = makeMesh('injection_carriage', crossBushingFlangeGeo, bronzeBushingGoldMat, false);
        flange.position.set(fx, gy, gz);
        injectionMotorSledGroup.add(flange);
        for (let b = 0; b < 4; b++) {
          const a = (b * Math.PI) / 2 + Math.PI / 4;
          const fBolt = makeMesh('injection_carriage', crossFlangeBoltGeo, wiperSealDarkMat, false);
          fBolt.position.set(fx, gy + Math.cos(a) * 0.092, gz + Math.sin(a) * 0.092);
          injectionMotorSledGroup.add(fBolt);
        }
      }

      // Outer black rubber dust-wiper seals (`Joints racleurs`) hugging the chrome guide column
      for (const wx of [4.88, 5.32]) {
        const wiper = makeMesh('injection_carriage', crossWiperRingGeo, wiperSealDarkMat, false);
        wiper.position.set(wx, gy, gz);
        injectionMotorSledGroup.add(wiper);
      }

      // Brass lubrication grease nipple (`Graisseur`) on outer bronze housing
      const nipple = makeMesh('injection_carriage', crossGreaseNippleGeo, injPurgeBrassMat, false);
      const ySign = gy > D.axisY ? 1 : -1;
      nipple.position.set(4.92, gy + ySign * 0.095, gz);
      injectionMotorSledGroup.add(nipple);
    }
  }

  // Thrust Bearing Housing (Palier de roulements, point 28) mounted on Crosshead carrying Screw axial load
  const thrustHubGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.25, 0.25, 0.34, 24));
  thrustHubGeo.rotateZ(Math.PI / 2);
  const thrustHub = makeMesh('injection_carriage', thrustHubGeo, carrSteelMat);
  thrustHub.position.set(5.02, D.axisY, 0);
  injectionMotorSledGroup.add(thrustHub);

  // Twin Chrome Injection Cylinder Piston Rods bolted directly to Crosshead side clevises with golden-bronze guide glands
  const injRodGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.062, 0.062, 1.46, 18));
  injRodGeo.rotateZ(Math.PI / 2);
  const rodClevisGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.11, 0.11, 0.16, 18));
  rodClevisGeo.rotateZ(Math.PI / 2);
  const rodBronzeGlandGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.088, 0.088, 0.1, 18));
  rodBronzeGlandGeo.rotateZ(Math.PI / 2);
  for (const sz of [-0.66, 0.66]) {
    const clevis = makeMesh('injection_carriage', rodClevisGeo, bronzeBushingGoldMat, false);
    clevis.position.set(5.1, D.axisY, sz);
    injectionMotorSledGroup.add(clevis);

    for (const gx of [4.95, 5.25]) {
      const gland = makeMesh('injection_carriage', rodBronzeGlandGeo, bronzeBushingGoldMat, false);
      gland.position.set(gx, D.axisY, sz);
      injectionMotorSledGroup.add(gland);
    }

    const rod = makeMesh('injection_carriage', injRodGeo, carrChromeMat);
    rod.position.set(5.83, D.axisY, sz);
    injectionMotorSledGroup.add(rod);
  }

  // Rear 5-Cylinder Star Radial-Piston Hydraulic Screw Motor (INTERMOT / Staffa style, point 32)
  // Bolted FLUSH onto the rear face of the Moving Injection Thrust Crosshead (`injectionMotorSledGroup`)!
  const radialPistonMotorAssembly = buildRadialPistonMotorAssembly(
    maxAniso,
    enableShadows,
  );
  const hydMotorGroup = radialPistonMotorAssembly.rootGroup;
  injectionMotorSledGroup.add(hydMotorGroup);
  mergeAssemblyParts(
    radialPistonMotorAssembly.interactables,
    radialPistonMotorAssembly.partMaterials,
  );
  sensorLedMats.set('X05', radialPistonMotorAssembly.b5LedMat);

  // --- 3D. Modular Bakelite Injection Hydraulic Valve Block & Mechanical Réglettes (FC_INJ/FC_DOS & X06/X07) ---
  const initInjSol = solveInjectionUnitKinematics(
    0,
    1 - INITIAL_INJECTION_TUNING.dosageStopPct / 100,
    INITIAL_INJECTION_TUNING,
  );

  const injectionValvesAssembly = buildInjectionValvesAssembly(
    initInjSol,
    maxAniso,
    enableShadows,
  );
  injectionGroup.add(injectionValvesAssembly.rootGroup);
  mergeAssemblyParts(
    injectionValvesAssembly.interactables,
    injectionValvesAssembly.partMaterials,
  );

  const injectionReglettesAssembly = buildInjectionReglettesAssembly(
    initInjSol,
    maxAniso,
    enableShadows,
  );
  injectionGroup.add(injectionReglettesAssembly.screwRegletteGroup);
  baseGroup.add(injectionReglettesAssembly.carriageRegletteGroup);
  mergeAssemblyParts(
    injectionReglettesAssembly.interactables,
    injectionReglettesAssembly.partMaterials,
  );

  // --- 3E. Organized Parallel 90° Rigid Steel/Copper Piping + Live-Flexing Braided Hoses ---
  const machinePipingAssembly = buildMachinePipingAssembly(enableShadows);
  baseGroup.add(machinePipingAssembly.rootGroup);
  mergeAssemblyParts(
    machinePipingAssembly.interactables,
    machinePipingAssembly.partMaterials,
  );

  // --- 3F. 3 External IP65 Junction Boxes (JB-01..JB-03) + 2-Wire IN/OUT Sensor Harnesses (XV-01..XV-27) ---
  const machineSensorHarnessAssembly = buildMachineSensorHarnessAssembly(
    maxAniso,
    enableShadows,
  );
  baseGroup.add(machineSensorHarnessAssembly.rootGroup);
  mergeAssemblyParts(
    machineSensorHarnessAssembly.interactables,
    machineSensorHarnessAssembly.partMaterials,
  );

  const dispose = () => {
    plungerLockAssembly.dispose();
    vToggleApproachAssembly.dispose();
    lubricationPump.dispose();
    radialPistonMotorAssembly.dispose();
    injectionValvesAssembly.dispose();
    injectionReglettesAssembly.dispose();
    machinePipingAssembly.dispose();
    machineSensorHarnessAssembly.dispose();
    for (const g of tracker.geometries) g.dispose();
    for (const m of tracker.materials) m.dispose();
    for (const t of tracker.textures) t.dispose();
    tracker.geometries.clear();
    tracker.materials.clear();
    tracker.textures.clear();
  };

  return {
    rootGroup,
    baseGroup,
    clampingGroup,
    injectionGroup,
    safetyDoorsGroup,
    frontSafetyDoor,
    rearSafetyDoor,
    movingPlatenGroup,
    plungerLockAssembly,
    vToggleApproachAssembly,
    movingMoldGroup,
    fixedMoldGroup,
    moldEjectorBatteryGroup,
    moldReturnSpringMeshes,
    ejectedBakelitePartGroup,
    ejectorGroup,
    carriageGroup,
    barrelGroup,
    barrelFrontCutawayGroup,
    screwGroup,
    clapetRingGroup,
    clapetFlowMesh,
    meltCushionMesh,
    hopperGroup,
    hopperPowderFillMesh,
    injectionMotorSledGroup,
    hydMotorGroup,
    manifoldGroup,
    ad1WiperGroup,
    ad2WiperGroup,
    pumpShaftGroup,
    degasVentGroup,
    doorCamSpoolGroup,
    doorCamLedMat,
    solenoidLedMats,
    sensorLedMats,
    heaterGlowMats,
    lubricationPump,
    injectionValvesAssembly,
    injectionReglettesAssembly,
    radialPistonMotorAssembly,
    machinePipingAssembly,
    machineSensorHarnessAssembly,
    partHandles,
    interactables,
    dispose,
  };
}
