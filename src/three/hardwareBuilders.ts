import * as THREE from 'three';
import {
  CabinetComponent,
  CabinetPin,
  CabinetSchema,
  getPinWorldPosition,
} from '../data/cabinetSchema';
import { buildInterfaceRelayBankMesh } from './assemblies/interfaceRelayBankBuilder';
import { WORLD_BOUNDS_CONFIGS } from './worldBounds';

export interface ContactorPlungerHandle {
  group: THREE.Group;
  restZ: number;
  pulledZ: number;
  targetZ: number;
}

export interface ComponentVisualHandle {
  component: CabinetComponent;
  group: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  ledMeshes: Map<string, THREE.MeshStandardMaterial>;
  relayCoilMaterials: Map<string, THREE.MeshStandardMaterial>;
  contactorPlungers: Map<string, ContactorPlungerHandle>;
}

export interface PinVisualHandle {
  componentId: string;
  pin: CabinetPin;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  ledMaterial: THREE.MeshStandardMaterial;
  worldPos: THREE.Vector3;
}

export interface HardwareBuildResult {
  cabinetGroup: THREE.Group;
  ductsGroup: THREE.Group;
  emcZoneGroup: THREE.Group;
  pinLabelsGroup: THREE.Group;
  vfdCoverGroup: THREE.Group;
  componentHandles: Map<string, ComponentVisualHandle>;
  pinHandles: Map<string, PinVisualHandle>;
  interactables: THREE.Object3D[];
  dispose: () => void;
}

function makePinKey(componentId: string, pinId: string): string {
  return `${componentId}::${pinId}`;
}

/**
 * Generates a procedural perforated galvanized steel backplate texture.
 */
function createBackplateTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#242d3a';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const shade = 34 + ((y * 7) % 8);
    ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 18})`;
    ctx.fillRect(0, y, 512, 1);
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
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

  ctx.fillStyle = '#141a24';
  for (let y = 16; y < 512; y += 32) {
    for (let x = 16; x < 512; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6.5, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * High-resolution 2048x2048 silkscreen faceplate texture for the PORCHESON MC600AM
 * main processor unit. Every silkscreen cell, LED ring, barrier legend (X00-X37,
 * Y00-Y32, P1/F1/P2), top-left RULER/PRESSURE/DAC header (01-14), top-right
 * CAN/RS485/POWER table, recessed RS422 PCB window, K0-K5 thermocouples, and
 * T0-T5/OIL/Delta-Y-M strip is mathematically mapped 1:1 from comp.pins offsets.
 */
function createMc600FaceplateTexture(
  comp: CabinetComponent,
  faceW: number,
  faceH: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const S = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const toU = (lx: number) => (lx / faceW + 0.5) * S;
  const toV = (ly: number) => (0.5 - ly / faceH) * S;
  const toW = (dx: number) => (dx / faceW) * S;
  const toH = (dy: number) => (dy / faceH) * S;

  // 1. Authentic Champagne-Gold Brushed Anodized Aluminum Base (calibrated for ACES tone mapping)
  const bgGrad = ctx.createLinearGradient(0, 0, S, S);
  bgGrad.addColorStop(0, '#c89f5d');
  bgGrad.addColorStop(0.5, '#b68943');
  bgGrad.addColorStop(1, '#9e7232');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, S, S);

  // Subtle horizontal brushed metallic sheen
  for (let y = 0; y < S; y += 3) {
    ctx.fillStyle =
      y % 6 === 0 ? 'rgba(255, 244, 214, 0.06)' : 'rgba(62, 40, 12, 0.045)';
    ctx.fillRect(0, y, S, 1.5);
  }

  // Outer perimeter bevel border
  ctx.strokeStyle = '#6b5332';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, S - 8, S - 8);

  const ink = '#1e1b18';
  const mutedInk = '#3a332b';

  // Helper for corner Phillips mounting screws
  const drawCornerScrew = (lx: number, ly: number) => {
    const cx = toU(lx);
    const cy = toV(ly);
    const r = 24;
    ctx.save();
    ctx.fillStyle = '#d4d8df';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy);
    ctx.lineTo(cx + 11, cy);
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx, cy + 11);
    ctx.stroke();
    ctx.restore();
  };
  drawCornerScrew(-1.82, 1.62);
  drawCornerScrew(1.72, 1.64);
  drawCornerScrew(-1.72, -1.72);
  drawCornerScrew(1.76, -1.7);

  // 2. TOP-LEFT 14-PIN TABLE (01 REF+ .. 14 10VG: RULER 动模/螺杆/托模/座台 / PRESSURE / DAC)
  const topLeftCodes = [
    { num: '01', text: 'REF+', dark: true },
    { num: '02', text: '动模 AD1', dark: false },
    { num: '03', text: '螺杆 AD2', dark: false },
    { num: '04', text: '托模 AD3', dark: false },
    { num: '05', text: '座台 AD4', dark: false },
    { num: '06', text: 'AD5', dark: false },
    { num: '07', text: 'AD6', dark: false },
    { num: '08', text: 'ADG', dark: true },
    { num: '09', text: 'AD7', dark: false },
    { num: '10', text: 'AD8', dark: false },
    { num: '11', text: '+24V', dark: true },
    { num: '12', text: '10V P', dark: false },
    { num: '13', text: '10V F', dark: false },
    { num: '14', text: '10VG', dark: true },
  ];
  const cellStepX = 0.108;
  const tlTopV = toV(1.74);
  const tlMidV = toV(1.53);
  const tlBotV = toV(1.4);
  const tlStartX = -1.56 - cellStepX / 2;

  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  topLeftCodes.forEach((cell, idx) => {
    const cx = toU(-1.56 + idx * cellStepX);
    const x0 = toU(tlStartX + idx * cellStepX);
    const cw = toW(cellStepX);
    const numH = 34;

    // Number sub-box
    ctx.strokeRect(x0, tlTopV, cw, numH);
    ctx.fillStyle = ink;
    ctx.font = 'bold 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cell.num, cx, tlTopV + numH / 2 + 1);

    // Label cell (black inverted for REF+, ADG, +24V, 10VG matching real photo)
    const labelY = tlTopV + numH;
    const labelH = tlMidV - labelY;
    if (cell.dark) {
      ctx.fillStyle = ink;
      ctx.fillRect(x0, labelY, cw, labelH);
    }
    ctx.strokeRect(x0, labelY, cw, labelH);

    // Vertical rotated text matching real photo (includes 动模/螺杆/托模/座台)
    ctx.save();
    ctx.translate(cx, labelY + labelH / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = cell.dark ? '#f5e7ce' : ink;
    ctx.font =
      cell.text.length > 5
        ? 'bold 16px "IBM Plex Mono", sans-serif'
        : 'bold 19px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cell.text, 0, 0);
    ctx.restore();
  });

  // Potentiometer wiper schematic below RULER (01 REF+ .. 08 ADG) matching real closeup photo
  const rulerX0 = toU(tlStartX);
  const rulerW = toW(8 * cellStepX);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(rulerX0, tlMidV, rulerW, tlBotV - tlMidV);
  const refCx = toU(-1.56);
  const adgCx = toU(-1.56 + 7 * cellStepX);
  ctx.lineWidth = 2;
  for (let rIdx = 0; rIdx < 4; rIdx++) {
    const ry = tlMidV + 14 + rIdx * 13;
    const wiperX = toU(-1.56 + (rIdx + 1) * cellStepX);
    ctx.beginPath();
    ctx.moveTo(refCx, ry);
    ctx.lineTo(adgCx, ry);
    ctx.stroke();
    // Small potentiometer resistor body + wiper tap down from AD1..AD4
    ctx.fillStyle = '#c89f5d';
    ctx.fillRect(wiperX - 10, ry - 4, 20, 8);
    ctx.strokeRect(wiperX - 10, ry - 4, 20, 8);
    ctx.beginPath();
    ctx.moveTo(wiperX, tlMidV);
    ctx.lineTo(wiperX, ry - 4);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(refCx, tlMidV);
  ctx.lineTo(refCx, tlMidV + 54);
  ctx.moveTo(adgCx, tlMidV);
  ctx.lineTo(adgCx, tlMidV + 54);
  ctx.stroke();

  // Group footers: PRESSURE (09..11), DAC (12..14)
  const drawHeaderFooter = (
    startIdx: number,
    spanCount: number,
    title: string,
  ) => {
    const x0 = toU(tlStartX + startIdx * cellStepX);
    const w = toW(spanCount * cellStepX);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x0, tlMidV, w, tlBotV - tlMidV);
    ctx.fillStyle = ink;
    ctx.font = 'bold 21px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x0 + w / 2, (tlMidV + tlBotV) / 2 + 1);
  };
  drawHeaderFooter(8, 3, 'PRESSURE');
  drawHeaderFooter(11, 3, 'DAC');

  // 3. TOP-RIGHT TABLE (CAN / RS485 / POWER YE-GY)
  const trBlocks = [
    {
      x0: 0.14,
      x1: 0.49,
      title: 'CAN',
      cols: [
        { t: 'CGND', dark: true },
        { t: 'CAL', dark: false },
        { t: 'CAH', dark: false },
      ],
    },
    {
      x0: 0.51,
      x1: 0.86,
      title: 'RS485',
      cols: [
        { t: 'B-', dark: false },
        { t: 'A+', dark: false },
        { t: 'DGND', dark: false },
      ],
    },
    {
      x0: 0.9,
      x1: 1.54,
      title: 'POWER',
      subGroups: ['YE', 'GY'],
      cols: [
        { t: '+24V', dark: false },
        { t: '+24V', dark: false },
        { t: '24VG', dark: false },
        { t: '24VG', dark: false },
      ],
    },
  ];

  for (const blk of trBlocks) {
    const bx0 = toU(blk.x0);
    const bw = toW(blk.x1 - blk.x0);
    const colW = bw / blk.cols.length;
    const subH = blk.subGroups ? 34 : 0;
    const colBotV = tlMidV - subH;

    blk.cols.forEach((c, i) => {
      const cx0 = bx0 + i * colW;
      if (c.dark) {
        ctx.fillStyle = ink;
        ctx.fillRect(cx0, tlTopV, colW, colBotV - tlTopV);
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx0, tlTopV, colW, colBotV - tlTopV);

      ctx.save();
      ctx.translate(cx0 + colW / 2, (tlTopV + colBotV) / 2);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = c.dark ? '#f5e7ce' : ink;
      ctx.font = 'bold 21px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.t, 0, 0);
      ctx.restore();
    });

    if (blk.subGroups) {
      const halfW = bw / 2;
      blk.subGroups.forEach((sg, i) => {
        ctx.strokeRect(bx0 + i * halfW, colBotV, halfW, subH);
        ctx.fillStyle = ink;
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sg, bx0 + i * halfW + halfW / 2, colBotV + subH / 2 + 1);
      });
    }

    ctx.strokeRect(bx0, tlMidV, bw, tlBotV - tlMidV);
    ctx.fillStyle = ink;
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(blk.title, bx0 + bw / 2, (tlMidV + tlBotV) / 2 + 1);
  }

  // 4. TOP-CENTER RECESSED GREEN PCB WINDOW FOR RS422 DB-15F
  const pcbX0 = toU(-0.52);
  const pcbY0 = toV(1.36);
  const pcbW = toW(1.04);
  const pcbH = toH(0.4);
  ctx.fillStyle = '#0d2b1f';
  ctx.fillRect(pcbX0, pcbY0, pcbW, pcbH);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 6;
  ctx.strokeRect(pcbX0, pcbY0, pcbW, pcbH);
  // Subtle PCB copper traces & cylindrical SMD capacitors inside window
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(pcbX0 + 20, pcbY0 + 25 + i * 32);
    ctx.lineTo(pcbX0 + pcbW - 20, pcbY0 + 25 + i * 32);
    ctx.stroke();
  }
  for (const capX of [pcbX0 + 55, pcbX0 + pcbW - 55]) {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(capX, pcbY0 + pcbH * 0.52, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(capX, pcbY0 + pcbH * 0.52, 26, -0.7, 0.7);
    ctx.fill();
  }
  ctx.fillStyle = ink;
  ctx.font = 'bold 34px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('RS422', toU(0), pcbY0 + pcbH + 14);

  // 5. RUN & POWER LED SILKSCREEN HEADERS
  const runBoxX = toU(-1.54);
  const runBoxY = toV(1.38);
  const runBoxW = toW(0.54);
  const runBoxH = toH(0.11);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(runBoxX, runBoxY, runBoxW, runBoxH);
  // Silkscreen LED sockets matching 3D RUN (-1.42, 1.325) & POWER (+1.42, 1.36) LEDs
  ctx.fillStyle = '#2c251d';
  ctx.beginPath();
  ctx.arc(toU(-1.42), toV(1.325), 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(toU(1.42), toV(1.36), 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.font = 'bold 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('RUN', toU(-1.32), toV(1.325));

  ctx.textAlign = 'right';
  ctx.fillText('POWER', toU(1.32), toV(1.36));

  // 6. LEFT DIGITAL INPUT LEGEND FRAME (X00–X37 + XCOM + +24V)
  const leftFrameX0 = toU(-1.58);
  const leftFrameY0 = toV(1.31);
  const leftFrameW = toW(0.64);
  const leftFrameH = toH(2.82);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(leftFrameX0, leftFrameY0, leftFrameW, leftFrameH);

  // Draw black bar headers (+24V above X37, XCOM above X27, X17, X07)
  const drawLeftGroupBar = (ly: number, text: string) => {
    const cy = toV(ly);
    const barX = toU(-1.35);
    const barW = toW(0.36);
    const barH = 30;
    // Polarity '-' square left of bar
    ctx.fillStyle = ink;
    ctx.fillRect(toU(-1.53), cy - 13, 30, 26);
    ctx.fillStyle = '#f5e7ce';
    ctx.font = 'bold 24px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('-', toU(-1.53) + 15, cy + 1);

    // Dashed connector line
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toU(-1.45), cy);
    ctx.lineTo(barX, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Black label pill
    ctx.fillStyle = ink;
    ctx.fillRect(barX, cy - barH / 2, barW, barH);
    ctx.fillStyle = '#f5e7ce';
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, barX + barW / 2, cy + 1);
  };

  drawLeftGroupBar(1.245, '+24V');
  drawLeftGroupBar(0.555, 'XCOM');
  drawLeftGroupBar(-0.135, 'XCOM');
  drawLeftGroupBar(-0.825, 'XCOM');

  const xAppendixLabels: Record<string, string> = {
    X00: 'front door 1',
    X01: 'front door 2',
    X02: 'inj. protect cover',
    X03: 'mold close stop',
    X04: 'electric eye',
    X05: 'feed rpm speed',
    X06: 'before nozzle stop',
    X07: 'after nozzle stop',
    X10: 'lub. oil low',
    X11: 'lub. press low',
    X12: 'safe valve det.',
    X13: 'eject before stop',
    X14: 'eject return stop',
    X15: 'back door 1',
    X16: 'back door 2',
    X17: 'safe door relay',
    X20: 'adjust teeth cnt',
    X21: 'front mold adj.',
    X22: 'back mold adj.',
    X23: 'robot mold close',
    X24: 'robot ejector',
    X25: 'mold area',
    X26: 'door open stop',
    X27: 'motor fault',
    X30: 'core A adv/Cnt',
    X31: 'core A return',
    X32: 'core B adv/Cnt',
    X33: 'core B return',
    X34: 'core C adv/Cnt',
    X35: 'core C return',
    X36: 'core D adv/Cnt',
    X37: 'core D return',
  };

  const yAppendixLabels: Record<string, string> = {
    Y00: 'close (YV3)',
    Y01: 'nozzle adv (YV8)',
    Y02: 'inject (YV5)',
    Y03: 'rot. vis (YV11)',
    Y04: 'ret. vis (YV27)',
    Y05: 'nozzle ret (YV9)',
    Y06: 'open (YV10)',
    Y07: 'eject out (YV14)',
    Y10: 'eject in (YV15)',
    Y11: 'mold thin',
    Y12: 'diff. mold lock',
    Y13: 'mold thick',
    Y14: 'déverr. (YV18)',
    Y15: 'fault alarm',
    Y16: 'low press close',
    Y17: 'verrouill. (YV4)',
    Y20: 'mold open finish',
    Y21: 'ejector finish',
    Y22: 'fully auto',
    Y23: 'nitrogen rechg.',
    Y24: 'nitrogen release',
    Y25: 'blow male',
    Y26: 'blow female',
    Y27: 'core A in',
    Y30: 'core A out',
    Y31: 'core B in',
    Y32: 'core B out',
  };

  // Render every X00..X37 row aligned 1:1 with its 3D pin offset (skip +24V / XCOM group bars already drawn above)
  for (const pin of comp.pins) {
    if (pin.side !== 'left') continue;
    if (pin.type === 'DC_POS' || pin.type === 'DC_GND') continue;
    const cy = toV(pin.offset[1]);
    const digit = pin.code.slice(-1); // '0'..'7'

    // Small numbered square [0]..[7]
    const sqX = toU(-1.54);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(sqX, cy - 12, 26, 24);
    ctx.fillStyle = ink;
    ctx.font = 'bold 19px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(digit, sqX + 13, cy + 1);

    // Silkscreen LED socket circle (3D LED sits right at lx = -1.36)
    ctx.fillStyle = '#2c251d';
    ctx.beginPath();
    ctx.arc(toU(-1.36), cy, 11, 0, Math.PI * 2);
    ctx.fill();

    // Terminal Code X00..X37
    ctx.fillStyle = ink;
    ctx.font = 'bold 26px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(pin.code, toU(-1.28), cy + 1);

    // Subtle dot marker for Cabinet-Pack wired pins
    if (pin.wiringScope === 'CABINET_PACK') {
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(toU(-0.99), cy, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Appendix 6 pin function name printed neatly immediately right of left barrier frame
    const fnLabel = xAppendixLabels[pin.code];
    if (fnLabel) {
      ctx.strokeStyle = 'rgba(24, 20, 17, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(toU(-0.94), cy);
      ctx.lineTo(toU(-0.915), cy);
      ctx.stroke();

      ctx.fillStyle = '#0f1218';
      ctx.font = '700 18px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(fnLabel, toU(-0.905), cy + 1, toW(0.405));
    }
  }

  // 7. RIGHT DIGITAL OUTPUT & PROPORTIONAL LEGEND FRAME (Y00–Y32 + YCOM + P2/F1/P1)
  const rightFrameX0 = toU(0.94);
  const rightFrameY0 = toV(1.38);
  const rightFrameW = toW(0.64);
  const rightFrameH = toH(2.89);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(rightFrameX0, rightFrameY0, rightFrameW, rightFrameH);

  const drawRightGroupBar = (ly: number, text: string) => {
    const cy = toV(ly);
    const barX = toU(0.99);
    const barW = toW(0.35);
    const barH = 30;

    ctx.fillStyle = ink;
    ctx.fillRect(barX, cy - barH / 2, barW, barH);
    ctx.fillStyle = '#f5e7ce';
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, barX + barW / 2, cy + 1);

    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(barX + barW, cy);
    ctx.lineTo(toU(1.46), cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Polarity '+' square right of bar
    ctx.fillStyle = ink;
    ctx.fillRect(toU(1.47), cy - 13, 30, 26);
    ctx.fillStyle = '#f5e7ce';
    ctx.font = 'bold 24px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', toU(1.47) + 15, cy + 1);
  };

  drawRightGroupBar(0.555, 'YCOM');
  drawRightGroupBar(-0.135, 'YCOM');
  drawRightGroupBar(-0.825, 'YCOM');

  for (const pin of comp.pins) {
    if (pin.side !== 'right') continue;
    if (pin.type === 'DC_GND') continue;
    const cy = toV(pin.offset[1]);

    if (pin.type === 'PROP_DAC') {
      if (pin.code.startsWith('+')) {
        // Positive proportional terminal (+P1, +F1, +P2): label, LED socket at lx=+1.36, and [+] block
        ctx.fillStyle = ink;
        ctx.font = 'bold 27px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(pin.code, toU(1.04), cy + 1);

        ctx.fillStyle = '#2c251d';
        ctx.beginPath();
        ctx.arc(toU(1.36), cy, 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = ink;
        ctx.fillRect(toU(1.47), cy - 11, 30, 22);
        ctx.fillStyle = '#f5e7ce';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('+', toU(1.47) + 15, cy + 1);

        const propLabel =
          pin.code === '+P1'
            ? 'P1 Pressure'
            : pin.code === '+F1'
              ? 'F1 Speed'
              : 'P2 Back Press.';
        ctx.fillStyle = '#0f1218';
        ctx.font = '700 18px "IBM Plex Mono", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(propLabel, toU(0.905), cy + 1, toW(0.405));
      } else {
        // Negative proportional return terminal (-P1, -F1, -P2): [-] block aligned 1:1 with screw
        ctx.fillStyle = ink;
        ctx.fillRect(toU(1.47), cy - 11, 30, 22);
        ctx.fillStyle = '#f5e7ce';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('-', toU(1.47) + 15, cy + 1);
      }
      continue;
    }

    const digit = pin.code.slice(-1);
    // Code Y00..Y32
    ctx.fillStyle = ink;
    ctx.font = 'bold 26px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(pin.code, toU(1.29), cy + 1);

    // LED socket circle at lx = +1.36
    ctx.fillStyle = '#2c251d';
    ctx.beginPath();
    ctx.arc(toU(1.36), cy, 11, 0, Math.PI * 2);
    ctx.fill();

    // Small numbered square [0]..[7]
    const sqX = toU(1.45);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(sqX, cy - 12, 26, 24);
    ctx.fillStyle = ink;
    ctx.font = 'bold 19px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(digit, sqX + 13, cy + 1);

    if (pin.wiringScope === 'CABINET_PACK') {
      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.arc(toU(0.99), cy, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Appendix 6 pin function name printed neatly immediately left of right barrier frame
    const fnLabel = yAppendixLabels[pin.code];
    if (fnLabel) {
      ctx.strokeStyle = 'rgba(24, 20, 17, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(toU(0.94), cy);
      ctx.lineTo(toU(0.915), cy);
      ctx.stroke();

      ctx.fillStyle = '#0f1218';
      ctx.font = '700 18px "IBM Plex Mono", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(fnLabel, toU(0.905), cy + 1, toW(0.405));
    }
  }

  // 8. CENTER EMBOSSED "SERVO" PLATE & PORCHESON MC600AM BRANDING
  const servoX = toU(-0.46);
  const servoY = toV(0.42);
  const servoW = toW(0.92);
  const servoH = toH(0.32);
  ctx.fillStyle = 'rgba(255, 248, 232, 0.28)';
  ctx.fillRect(servoX, servoY, servoW, servoH);
  ctx.strokeStyle = 'rgba(120, 88, 42, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(servoX, servoY, servoW, servoH);

  ctx.fillStyle = mutedInk;
  ctx.font = 'bold 34px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('SERVO', toU(0), servoY + servoH + 16);

  // Center QR/Spec Badge subtle engraving
  ctx.fillStyle = 'rgba(30, 27, 24, 0.08)';
  ctx.fillRect(toU(-0.42), toV(-0.28), toW(0.84), toH(0.46));
  ctx.strokeStyle = 'rgba(30, 27, 24, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(toU(-0.42), toV(-0.28), toW(0.84), toH(0.46));
  ctx.fillStyle = mutedInk;
  ctx.font = 'bold 24px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('32 IN · 27 OUT · 6 TC', toU(0), toV(-0.43));
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText('8 AD · P1/F1/P2 · CAN', toU(0), toV(-0.57));

  // Bold PORCHESON MC600AM Centerpiece Logo (matching uploaded photos)
  ctx.fillStyle = '#111111';
  ctx.font = '900 72px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PORCHESON', toU(0), toV(-1.05));
  ctx.font = '900 62px "IBM Plex Mono", monospace';
  ctx.fillText('MC600AM', toU(0), toV(-1.26));

  // 9. BOTTOM-LEFT THERMOCOUPLES K0–K5 (+/-) ALIGNED 1:1 WITH ALL 12 PHYSICAL SCREWS
  const kPosPins = comp.pins.filter(
    (p) => p.type === 'THERMOCOUPLE' && p.code.endsWith('+'),
  );
  const kTopV = toV(-1.46);
  const kBotV = toV(-1.76);
  const kBoxW = toW(0.22);
  kPosPins.forEach((kp) => {
    const centerX = kp.offset[0] + 0.045;
    const cx = toU(centerX);
    const posX = toU(kp.offset[0]);
    const negX = toU(kp.offset[0] + 0.09);
    const x0 = cx - kBoxW / 2;
    const kName = kp.code.slice(0, -1); // K0..K5

    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x0, kTopV, kBoxW, kBotV - kTopV);

    // K0..K5 rotated text matching photo
    ctx.save();
    ctx.translate(cx, kTopV + 44);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = ink;
    ctx.font = 'bold 28px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kName, 0, 0);
    ctx.restore();

    // Thermocouple V-junction schematic lines connecting directly to [+] and [-] screw centers
    ctx.beginPath();
    ctx.moveTo(posX, kBotV - 36);
    ctx.lineTo(cx, kTopV + 78);
    ctx.lineTo(negX, kBotV - 36);
    ctx.stroke();

    // Polarity [+] (outline) directly over Kx+ screw & [-] (filled) directly over Kx- screw
    const sqS = 26;
    ctx.strokeRect(posX - sqS / 2, kBotV - sqS - 8, sqS, sqS);
    ctx.fillStyle = ink;
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', posX, kBotV - sqS / 2 - 7);

    ctx.fillRect(negX - sqS / 2, kBotV - sqS - 8, sqS, sqS);
    ctx.fillStyle = '#f5e7ce';
    ctx.fillText('-', negX, kBotV - sqS / 2 - 7);
  });

  // 10. BOTTOM-RIGHT HEATER / OIL / STAR-DELTA TABLE (+24V T0..T5 NC OIL Δ Y M)
  const brCols = [
    '+24V',
    'T0',
    'T1',
    'T2',
    'T3',
    'T4',
    'T5',
    'NC',
    'OIL',
    'Δ',
    'Y',
    'M',
  ];
  const brX0 = toU(0.48);
  const brW = toW(1.02);
  const brTopV = toV(-1.54);
  const brBotV = toV(-1.76);
  const brColW = brW / brCols.length;
  brCols.forEach((col, i) => {
    const x0 = brX0 + i * brColW;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x0, brTopV, brColW, brBotV - brTopV);
    ctx.save();
    ctx.translate(x0 + brColW / 2, (brTopV + brBotV) / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = ink;
    ctx.font = 'bold 21px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(col, 0, 0);
    ctx.restore();
  });

  // 11. BOTTOM EARTH GROUND SYMBOL + BARCODE / FIRMWARE TAGS
  const earthX = toU(-1.5);
  const earthY = toV(-1.68);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(earthX, earthY, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(earthX, earthY - 22);
  ctx.lineTo(earthX, earthY + 2);
  ctx.moveTo(earthX - 18, earthY + 2);
  ctx.lineTo(earthX + 18, earthY + 2);
  ctx.moveTo(earthX - 12, earthY + 11);
  ctx.lineTo(earthX + 12, earthY + 11);
  ctx.moveTo(earthX - 6, earthY + 20);
  ctx.lineTo(earthX + 6, earthY + 20);
  ctx.stroke();

  // Firmware label sticker bottom-right (matching photo)
  const fwX = toU(1.36);
  const fwY = toV(-1.37);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(fwX, fwY, toW(0.52), toH(0.16));
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(fwX, fwY, toW(0.52), toH(0.16));
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 19px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MC600AM', fwX + toW(0.26), fwY + toH(0.055));
  ctx.font = '600 17px "IBM Plex Mono", monospace';
  ctx.fillText('MK661 V1.15', fwX + toW(0.26), fwY + toH(0.115));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * High-resolution 1536x768 silkscreen faceplate texture for the real EK112T
 * Relay & Heater Isolation Module (matching uploaded ek112t_real_front.jpg 1:1).
 * Every terminal label (L/R3..N, T06..24VG, X10..+YCOM), honeycomb grille,
 * HIGH VOLTAGE triangle, INPUT POWER block, and POW indicator aligns mathematically
 * with comp.pins offsets.
 */
function createEk112tFaceplateTexture(
  comp: CabinetComponent,
  faceW: number,
  faceH: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const W = 1536;
  const H = 768;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const toU = (lx: number) => (lx / faceW + 0.5) * W;
  const toV = (ly: number) => (0.5 - ly / faceH) * H;
  const toW = (dx: number) => (dx / faceW) * W;
  const toH = (dy: number) => (dy / faceH) * H;

  // 1. Matte Charcoal ABS Enclosure Base (matching real EK112T photo)
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#5a6370');
  grad.addColorStop(0.5, '#4b5360');
  grad.addColorStop(1, '#3d4551');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle molded ABS outer lip bevel
  ctx.strokeStyle = '#6c7685';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.strokeStyle = '#2c333d';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  // 4 corner recessed mounting ear accents
  const drawMountNotch = (lx: number, ly: number) => {
    const cx = toU(lx);
    const cy = toV(ly);
    ctx.fillStyle = '#313842';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#737d8c';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy);
    ctx.lineTo(cx + 5, cy);
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx, cy + 5);
    ctx.stroke();
  };
  drawMountNotch(-1.82, 0.71);
  drawMountNotch(-1.82, -0.71);
  drawMountNotch(1.82, 0.71);
  drawMountNotch(1.82, -0.71);

  // 2. Left Vertical Bold "EK112T" Model Branding
  ctx.save();
  ctx.translate(toU(-1.66), toV(-0.04));
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 54px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EK112T', 0, 0);
  ctx.restore();

  // 3. TOP-LEFT 6-PIN HV AC BLOCK (相线/L, R3, R2, R1, R0, 零线/N)
  const hvLabels = ['相线/L', 'R3', 'R2', 'R1', 'R0', '零线/N'];
  const hvPins = comp.pins.filter((p) => p.side === 'top' && p.offset[0] < -0.35);
  const hvBoxX0 = toU(-1.62);
  const hvBoxX1 = toU(-0.4);
  const hvBoxY0 = toV(0.79);
  const hvBoxY1 = toV(0.42);

  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(hvBoxX0, hvBoxY0, hvBoxX1 - hvBoxX0, hvBoxY1 - hvBoxY0);
  ctx.restore();

  hvPins.forEach((pin, idx) => {
    const cx = toU(pin.offset[0]);
    ctx.save();
    ctx.translate(cx, (hvBoxY0 + hvBoxY1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px "IBM Plex Mono", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hvLabels[idx] ?? pin.code, 0, 0);
    ctx.restore();
  });

  // Yellow HIGH VOLTAGE / 高压危险 Warning Block below HV terminals
  const warnCy = toV(0.28);
  // Warning triangle right of text (matching photo)
  const triX = toU(-0.56);
  const triY = warnCy;
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(triX, triY - 26);
  ctx.lineTo(triX + 26, triY + 22);
  ctx.lineTo(triX - 26, triY + 22);
  ctx.closePath();
  ctx.stroke();
  // Lightning bolt inside triangle
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(triX + 2, triY - 12);
  ctx.lineTo(triX - 7, triY + 3);
  ctx.lineTo(triX + 1, triY + 3);
  ctx.lineTo(triX - 4, triY + 16);
  ctx.lineTo(triX + 8, triY - 1);
  ctx.lineTo(triX, triY - 1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#facc15';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px "IBM Plex Mono", monospace';
  ctx.fillText('HIGH VOLTAGE', triX - 36, warnCy - 12);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('高压危险', triX - 36, warnCy + 16);

  // 4. TOP-RIGHT 10-PIN CONTROL & INPUT POWER BLOCK (T06..T00, +TCOM, +24V, 24VG)
  const ctrlPins = comp.pins.filter((p) => p.side === 'top' && p.offset[0] >= -0.35);
  const crBoxX0 = toU(-0.3);
  const crBoxX1 = toU(1.69);
  const crBoxY0 = toV(0.79);
  const crBoxY1 = toV(0.42);
  const pwrSplitX = toU(1.28);

  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(crBoxX0, crBoxY0, crBoxX1 - crBoxX0, crBoxY1 - crBoxY0);
  ctx.beginPath();
  ctx.moveTo(pwrSplitX, crBoxY0);
  ctx.lineTo(pwrSplitX, crBoxY1);
  ctx.stroke();
  ctx.restore();

  ctrlPins.forEach((pin) => {
    const cx = toU(pin.offset[0]);
    ctx.save();
    ctx.translate(cx, (crBoxY0 + crBoxY1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle =
      pin.code === '+24V' ? '#fde047' : pin.code === '24VG' ? '#cbd5e1' : '#f8fafc';
    ctx.font = 'bold 25px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pin.code, 0, 0);
    ctx.restore();
  });

  // INPUT POWER / 电源输入 label below +24V/24VG
  const ipCx = toU(1.48);
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('电源输入', ipCx, toV(0.36));
  ctx.font = 'bold 22px "IBM Plex Mono", monospace';
  ctx.fillText('INPUT', ipCx, toV(0.27));
  ctx.fillText('POWER', ipCx, toV(0.19));

  // 5. CENTER RECESSED HONEYCOMB VENTILATION GRILLE EXPOSING INTERNAL PCB & BLUE RELAYS
  const grX0 = toU(-1.26);
  const grY0 = toV(0.17);
  const grW = toW(2.58);
  const grH = toH(0.42);

  // Dark green PCB substrate visible beneath grille
  ctx.fillStyle = '#0e2c1b';
  ctx.fillRect(grX0, grY0, grW, grH);

  // Internal silver/blue miniature relays on left side of PCB (K11, K9 from photo)
  const relayXCoords = [grX0 + 55, grX0 + 135, grX0 + 215];
  relayXCoords.forEach((rx, i) => {
    ctx.fillStyle = i < 2 ? '#0284c7' : '#cbd5e1';
    ctx.fillRect(rx, grY0 + 30, 56, grH - 60);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(rx + 8, grY0 + 38, 40, 26);
  });

  // Internal green PCB traces & bright optocoupler pads across middle/right
  for (let i = 0; i < 11; i++) {
    const px = grX0 + 295 + i * 64;
    ctx.fillStyle = '#15803d';
    ctx.fillRect(px, grY0 + 26, 44, grH - 52);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(px + 10, grY0 + 48, 24, grH - 96);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(px + 14, grY0 + 32, 16, 10);
    ctx.fillRect(px + 14, grY0 + grH - 42, 16, 10);
  }

  // Honeycomb ABS Webbing Overlay (draw dark grille mask with hexagonal apertures!)
  ctx.save();
  ctx.beginPath();
  ctx.rect(grX0, grY0, grW, grH);
  ctx.clip();

  // Draw crisp hexagonal frame ribs
  const hexR = 23;
  const dxHex = hexR * 1.92;
  const dyHex = hexR * 1.66;
  ctx.strokeStyle = '#38404c';
  ctx.lineWidth = 10;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 24; col++) {
      const cx = grX0 + 24 + col * dxHex + (row % 2 === 1 ? dxHex * 0.5 : 0);
      const cy = grY0 + 24 + row * dyHex;
      ctx.beginPath();
      for (let a = 0; a < 6; a++) {
        const ang = (Math.PI / 3) * a + Math.PI / 6;
        const px = cx + hexR * Math.cos(ang);
        const py = cy + hexR * Math.sin(ang);
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();

  // Outer recessed chamfer frame around honeycomb window
  ctx.strokeStyle = '#252b34';
  ctx.lineWidth = 7;
  ctx.strokeRect(grX0, grY0, grW, grH);
  ctx.strokeStyle = '#6c7583';
  ctx.lineWidth = 2;
  ctx.strokeRect(grX0 - 4, grY0 - 4, grW + 8, grH + 8);

  // 6. BOTTOM 12-PIN SOLENOID & RELAY CHANNEL BLOCK (X10..X00, +YCOM) + POW LED
  const botPins = comp.pins.filter((p) => p.side === 'bottom');
  const btBoxX0 = toU(-1.56);
  const btBoxX1 = toU(1.1);
  const btBoxY0 = toV(-0.34);
  const btBoxY1 = toV(-0.79);

  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(btBoxX0, btBoxY0, btBoxX1 - btBoxX0, btBoxY1 - btBoxY0);
  ctx.restore();

  botPins.forEach((pin) => {
    const cx = toU(pin.offset[0]);
    // Square LED socket window (X10 is glowing red in real photo, X09..X00 dark lenses)
    if (pin.code !== '+YCOM') {
      const sqY = toV(-0.42);
      ctx.fillStyle = pin.code === 'X10' ? '#ef4444' : '#262c35';
      ctx.fillRect(cx - 10, sqY - 11, 20, 22);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 10, sqY - 11, 20, 22);
    }

    // Vertical rotated code X10..X00 / +YCOM
    ctx.save();
    ctx.translate(cx, toV(-0.62));
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = pin.code === '+YCOM' ? '#fde047' : '#f8fafc';
    ctx.font = 'bold 25px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pin.code, 0, 0);
    ctx.restore();
  });

  // Bottom-Right POW LED & Label
  const powX = toU(1.44);
  const powLedY = toV(-0.42);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(powX - 11, powLedY - 12, 22, 24);
  ctx.strokeStyle = '#fca5a5';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(powX - 11, powLedY - 12, 22, 24);

  ctx.save();
  ctx.translate(powX, toV(-0.63));
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('POW', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * High-resolution 1024x2048 texture for the authentic OPEN-COVER internal green PCB
 * (2945487804 / MCU V01.10.00) of the DELTA VFD-VJ Hybrid Servo Controller,
 * matching real cabinet photo delta_vfd_vj_open_pcb.jpg 1:1.
 */
function createDeltaVfdOpenPcbTexture(
  comp: CabinetComponent,
  faceW: number,
  faceH: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const toU = (lx: number) => (lx / faceW + 0.5) * W;
  const toV = (ly: number) => (0.5 - ly / faceH) * H;
  const toW = (dx: number) => (dx / faceW) * W;
  const toH = (dy: number) => (dy / faceH) * H;

  // 1. Brushed Galvanized Inner Sheet-Metal Frame (matching real open-cover photo)
  const metalGrad = ctx.createLinearGradient(0, 0, W, H);
  metalGrad.addColorStop(0, '#c0c8d2');
  metalGrad.addColorStop(0.5, '#adb7c4');
  metalGrad.addColorStop(1, '#94a0b0');
  ctx.fillStyle = metalGrad;
  ctx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 3) {
    ctx.fillStyle =
      y % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.04)';
    ctx.fillRect(0, y, W, 1.5);
  }

  // Dark steel perimeter shadow & top bracket rail
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.fillStyle = '#262d38';
  ctx.fillRect(10, 8, W - 20, 48);

  // Left inner frame DELTA QR sticker (top-left)
  const qrX = toU(-1.14);
  const qrY = toV(1.78);
  const qrW = toW(0.24);
  const qrH = toH(0.32);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(qrX, qrY, qrW, qrH);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX, qrY, qrW, qrH);
  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      if ((r + c * 3 + r * c) % 2 === 0) {
        ctx.fillRect(qrX + 14 + c * 11, qrY + 18 + r * 11, 8, 8);
      }
    }
  }

  // Left lower RFI SWITCH label plate
  const rfiX = toU(-1.14);
  const rfiY = toV(-0.36);
  const rfiW = toW(0.36);
  const rfiH = toH(0.16);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(rfiX, rfiY, rfiW, rfiH);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(rfiX, rfiY, rfiW, rfiH);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 21px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RFI SWITCH', rfiX + rfiW / 2, rfiY + rfiH / 2 + 1);

  // 2. Emerald-Green Main Control PCB (2945487804) occupying center-right
  const pcbX0 = toU(-0.78);
  const pcbY0 = toV(2.26);
  const pcbW = toW(1.78);
  const pcbH = toH(3.74);

  const pcbGrad = ctx.createLinearGradient(pcbX0, pcbY0, pcbX0 + pcbW, pcbY0 + pcbH);
  pcbGrad.addColorStop(0, '#095c36');
  pcbGrad.addColorStop(0.5, '#074b2c');
  pcbGrad.addColorStop(1, '#053b22');
  ctx.fillStyle = pcbGrad;
  ctx.fillRect(pcbX0, pcbY0, pcbW, pcbH);
  ctx.strokeStyle = '#032917';
  ctx.lineWidth = 5;
  ctx.strokeRect(pcbX0, pcbY0, pcbW, pcbH);

  // Realistic copper PCB traces, vias, and SMD IC silhouettes
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const tx = pcbX0 + 36 + i * 38;
    ctx.beginPath();
    ctx.moveTo(tx, pcbY0 + 120);
    ctx.lineTo(tx, pcbY0 + pcbH - 220);
    ctx.stroke();
  }
  for (let j = 0; j < 14; j++) {
    const ty = pcbY0 + 150 + j * 86;
    ctx.beginPath();
    ctx.moveTo(pcbX0 + 28, ty);
    ctx.lineTo(pcbX0 + pcbW - 28, ty);
    ctx.stroke();
  }

  // Top-left white silkscreen PCB Revision "2945487804" + barcode label
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(pcbX0 + 115, pcbY0 + 14, 118, 42);
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 14; i++) {
    ctx.fillRect(pcbX0 + 124 + i * 7, pcbY0 + 20, i % 3 === 0 ? 4 : 2, 28);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('2945487804', pcbX0 + 54, pcbY0 + 92);

  // Main DSP/MCU IC Package with white "V01.10.00" firmware label below keypad
  const mcuX = toU(0.18);
  const mcuY = toV(1.16);
  ctx.fillStyle = '#181c22';
  ctx.fillRect(mcuX - 48, mcuY - 48, 96, 96);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(mcuX - 48, mcuY - 48, 96, 96);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(mcuX - 30, mcuY - 22, 60, 44);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('V01.10.00', mcuX, mcuY + 2);

  // Secondary SMD ICs & silver electrolytic capacitors on left/mid green PCB
  const icSpecs = [
    { x: -0.44, y: 1.38, w: 0.24, h: 0.24 },
    { x: -0.46, y: 0.62, w: 0.22, h: 0.28 },
    { x: -0.05, y: 0.34, w: 0.26, h: 0.22 },
    { x: 0.42, y: -0.18, w: 0.22, h: 0.16 },
  ];
  for (const ic of icSpecs) {
    ctx.fillStyle = '#161b22';
    ctx.fillRect(
      toU(ic.x - ic.w / 2),
      toV(ic.y + ic.h / 2),
      toW(ic.w),
      toH(ic.h),
    );
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      toU(ic.x - ic.w / 2),
      toV(ic.y + ic.h / 2),
      toW(ic.w),
      toH(ic.h),
    );
  }
  for (const [cx, cy, r] of [
    [-0.56, 0.96, 18],
    [-0.44, 0.96, 14],
    [0.52, -0.42, 16],
    [0.62, -0.42, 14],
    [-0.64, -0.84, 15],
  ]) {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(toU(cx), toV(cy), r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(toU(cx), toV(cy), r, -0.7, 0.7);
    ctx.fill();
  }

  // Right-side red/black internal control ribbon harness exiting right edge
  for (let w = 0; w < 8; w++) {
    ctx.strokeStyle = w % 2 === 0 ? '#dc2626' : '#111827';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(toU(0.84), toV(1.62 - w * 0.065));
    ctx.quadraticCurveTo(
      toU(1.06),
      toV(1.62 - w * 0.065),
      toU(1.18),
      toV(1.52 - w * 0.055),
    );
    ctx.stroke();
  }

  // 3. Lower-Center Dual-Row Green Phoenix Control Terminal Silkscreen (aligned 1:1 to comp.pins!)
  const row1Legend = [
    { x: -0.48, t: 'AUI1/P1', c: '#f0abfc' },
    { x: -0.24, t: 'AUI2/F1', c: '#7dd3fc' },
    { x: 0.0, t: 'AUI/P2', c: '#f9a8d4' },
    { x: 0.24, t: 'ACM', c: '#e2e8f0' },
    { x: 0.48, t: 'PS/PRS', c: '#67e8f9' },
  ];
  ctx.fillStyle = 'rgba(4, 34, 20, 0.88)';
  ctx.fillRect(toU(-0.62), toV(-0.36), toW(1.24), toH(0.18));
  row1Legend.forEach((item) => {
    ctx.fillStyle = item.c;
    ctx.font = 'bold 17px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.t, toU(item.x), toV(-0.45));
  });

  const row2Legend = [
    { x: -0.46, t: 'T+ CAN+', c: '#6ee7b7' },
    { x: -0.26, t: 'T- CAN-', c: '#34d399' },
    { x: 0.02, t: 'MI1/RUN', c: '#bef264' },
    { x: 0.28, t: 'R0/CMD', c: '#fda4af' },
  ];
  ctx.fillStyle = 'rgba(4, 34, 20, 0.88)';
  ctx.fillRect(toU(-0.58), toV(-0.78), toW(1.02), toH(0.17));
  row2Legend.forEach((item) => {
    ctx.fillStyle = item.c;
    ctx.font = 'bold 15px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.t, toU(item.x), toV(-0.86));
  });

  // Lower-Right 3-Pin Relay Block Silkscreen (RA/RB/RC)
  ctx.fillStyle = 'rgba(4, 34, 20, 0.9)';
  ctx.fillRect(toU(0.62), toV(-0.52), toW(0.36), toH(0.16));
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 18px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RA RB RC', toU(0.8), toV(-0.6));

  // Lower-Left DB15 Resolver Plug Silkscreen (PG/RES)
  ctx.fillStyle = 'rgba(4, 34, 20, 0.9)';
  ctx.fillRect(toU(-1.06), toV(-0.92), toW(0.42), toH(0.17));
  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 18px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PG / RES', toU(-0.85), toV(-1.0));

  // 4. Bottom Dark Molded Power & Cable-Grommet Deck (y < -1.52) matching photo
  const deckY = toV(-1.5);
  ctx.fillStyle = '#181c23';
  ctx.fillRect(10, deckY, W - 20, H - deckY - 10);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, deckY, W - 20, H - deckY - 10);

  // Authentic Green/White Power Terminal Strip Header ("POWER/电源 · DC/B1-B2 · MOTOR/马达")
  const stripY = toV(-1.58);
  const stripH = toH(0.24);
  ctx.fillStyle = '#0f6a3e';
  ctx.fillRect(24, stripY, W - 48, stripH);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(toU(-1.05), stripY + 6, toW(1.0), stripH * 0.44);
  ctx.fillRect(toU(0.02), stripY + 6, toW(0.38), stripH * 0.44);
  ctx.fillRect(toU(0.42), stripY + 6, toW(0.64), stripH * 0.44);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('R/L1   S/L2   T/L3', toU(-0.56), stripY + stripH * 0.28);
  ctx.fillText('DC B1/B2', toU(0.21), stripY + stripH * 0.28);
  ctx.fillText('U/T1 V/T2 W/T3', toU(0.74), stripY + stripH * 0.28);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px "IBM Plex Mono", sans-serif';
  ctx.fillText('POWER / 电源', toU(-0.56), stripY + stripH * 0.76);
  ctx.fillStyle = '#fde047';
  ctx.fillText('⚠ CAUTION', toU(0.21), stripY + stripH * 0.76);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('MOTOR / 马达', toU(0.74), stripY + stripH * 0.76);

  // Bottom 380V terminal pin silkscreen aligned 1:1 with bottom power pins (y = -2.28)
  const bBarY = toV(-1.92);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fillRect(toU(-1.12), bBarY, toW(2.26), toH(0.56));
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(toU(-1.12), bBarY, toW(2.26), toH(0.56));

  for (const pin of comp.pins) {
    if (pin.offset[1] > -2.0) continue;
    const cx = toU(pin.offset[0]);
    ctx.fillStyle =
      pin.code === 'PE ⏚'
        ? '#4ade80'
        : pin.code === 'U/V/W' || pin.code === 'B1/B2'
          ? '#fb7185'
          : '#facc15';
    ctx.font = 'bold 21px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pin.code, cx, toV(-2.04));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * High-resolution 1024x1600 texture for the removable CLOSED GRAY EXTERIOR FRONT COVER
 * of the DELTA VFD-VJ Hybrid Servo Controller (matching delta_vfd_vj_real.jpg 1:1).
 * Features transparent cutout around the top-right keypad so the 3D keypad sits cleanly proud
 * in both Open and Closed inspection modes.
 */
function createDeltaVfdClosedCoverTexture(
  coverW: number,
  coverH: number,
  coverCenterY: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 1600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const toU = (lx: number) => (lx / coverW + 0.5) * W;
  const toV = (ly: number) => (0.5 - (ly - coverCenterY) / coverH) * H;
  const toW = (dx: number) => (dx / coverW) * W;
  const toH = (dy: number) => (dy / coverH) * H;

  // 1. Matte Dark-Charcoal Powder-Coated Steel Exterior Front Cover
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#555b65');
  bg.addColorStop(0.45, '#464c55');
  bg.addColorStop(1, '#373c44');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 4) {
    ctx.fillStyle =
      y % 8 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(0, y, W, 2);
  }

  ctx.strokeStyle = '#252930';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Horizontal upper/lower cover parting line
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.58)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(14, toV(0.76));
  ctx.lineTo(W - 14, toV(0.76));
  ctx.stroke();

  // Corner Phillips screws
  const drawChassisScrew = (lx: number, ly: number) => {
    const cx = toU(lx);
    const cy = toV(ly);
    ctx.fillStyle = '#1f232a';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy);
    ctx.lineTo(cx + 8, cy);
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx, cy + 8);
    ctx.stroke();
  };
  drawChassisScrew(-1.06, 2.34);
  drawChassisScrew(1.06, 2.34);
  drawChassisScrew(-1.06, -1.34);
  drawChassisScrew(1.06, -1.34);

  // 2. TOP-LEFT AUTHENTIC "DELTA" LOGO
  const logoTriX = toU(-0.82);
  const logoTriY = toV(1.78);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(logoTriX, logoTriY - 34);
  ctx.lineTo(logoTriX + 38, logoTriY + 28);
  ctx.lineTo(logoTriX - 38, logoTriY + 28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#474d56';
  ctx.beginPath();
  ctx.arc(logoTriX - 2, logoTriY + 10, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(logoTriX - 6, logoTriY + 11, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 46px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DELTA', logoTriX + 46, logoTriY + 10);

  // 3. LOWER-RIGHT SILVER "VFD-VJ / HYBRID SERVO CONTROLLER / 油電伺服控制器" NAMEPLATE
  const npX = toU(0.06);
  const npY = toV(-0.34);
  const npW = toW(1.02);
  const npH = toH(0.76);

  ctx.fillStyle = '#dde3ea';
  ctx.beginPath();
  ctx.roundRect(npX, npY, npW, npH, 24);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#14171d';
  ctx.beginPath();
  ctx.roundRect(npX + 18, npY + 18, npW - 36, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 40px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VFD-VJ', npX + npW / 2, npY + 47);

  ctx.fillStyle = '#111827';
  ctx.font = '800 28px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HYBRID SERVO', npX + 24, npY + 106);
  ctx.fillText('CONTROLLER', npX + 24, npY + 138);

  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(npX + 20, npY + 166);
  ctx.lineTo(npX + npW - 20, npY + 166);
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('油電伺服', npX + 24, npY + 204);
  ctx.fillText('控制器', npX + 24, npY + 246);

  const iconCx = npX + npW - 76;
  const iconCy = npY + 224;
  ctx.fillStyle = '#14171d';
  ctx.beginPath();
  ctx.arc(iconCx, iconCy, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  for (let w = -1; w <= 1; w++) {
    ctx.beginPath();
    ctx.moveTo(iconCx - 28, iconCy + w * 14);
    ctx.lineTo(iconCx + 28, iconCy + w * 14);
    ctx.stroke();
  }

  // 4. LOWER-LEFT AUTHENTIC YELLOW-TRIANGLE "⚠ WARNING ⚠" SAFETY BLOCK
  const wnX = toU(-1.06);
  const wnY = toV(-0.62);
  const drawWarnTri = (cx: number, cy: number) => {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 22);
    ctx.lineTo(cx + 22, cy + 16);
    ctx.lineTo(cx - 22, cy + 16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.font = '900 24px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', cx, cy + 4);
  };
  drawWarnTri(wnX + 26, wnY);
  drawWarnTri(wnX + 356, wnY);

  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 30px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WARNING', wnX + 190, wnY + 2);

  const warnLines = [
    '• Read user manual before operation.',
    '• Risk of electric shock. Wait 10 min',
    '  after removing power before servicing.',
    '• Do NOT connect AC power to output',
    '  terminals U/T1, V/T2 and W/T3.',
    '• Use proper grounding (<4Ω PE).',
  ];
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 20px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'left';
  warnLines.forEach((line, idx) => {
    ctx.fillText(line, wnX + 6, wnY + 42 + idx * 30);
  });

  // 5. Cut transparent window around the protruding 3D Keypad module
  const kpCutX = toU(0.01);
  const kpCutY = toV(2.15);
  const kpCutW = toW(1.08);
  const kpCutH = toH(0.78);
  ctx.clearRect(kpCutX, kpCutY, kpCutW, kpCutH);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Crisp 512x384 digital keypad screen texture mounted directly on the protruding 3D
 * DELTA VFD-VJ keypad housing (visible in BOTH Open and Closed front cover states).
 */
function createDeltaVfdKeypadTexture(maxAniso: number): THREE.CanvasTexture {
  const W = 512;
  const H = 384;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Upper 7-Segment Red LED Display Window
  const dispX = 22;
  const dispY = 20;
  const dispW = W - 44;
  const dispH = 148;
  ctx.fillStyle = '#110a0c';
  ctx.fillRect(dispX, dispY, dispW, dispH);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(dispX, dispY, dispW, dispH);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('RUN', dispX + 14, dispY + 34);
  ctx.fillText('FWD', dispX + 14, dispY + 72);
  ctx.fillText('REV', dispX + 14, dispY + 110);

  ctx.font = 'bold 94px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
  ctx.fillText('8888', dispX + 305, dispY + 80);
  ctx.fillStyle = '#ff2a3c';
  ctx.shadowColor = '#ff1e30';
  ctx.shadowBlur = 18;
  ctx.fillText('0', dispX + 305, dispY + 80);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STOP', dispX + 336, dispY + 38);

  ctx.textAlign = 'left';
  ctx.font = 'bold 17px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('L/A IN', dispX + 372, dispY + 26);
  ctx.fillText('L/A OUT', dispX + 372, dispY + 58);
  ctx.fillText('RUN', dispX + 372, dispY + 90);
  ctx.fillText('ERR', dispX + 372, dispY + 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * High-resolution 1024x1280 procedural faceplate texture for the real
 * MEAN WELL LRS-350-24 (24V DC / 14.6A) industrial switching power supply,
 * faithfully matching Screenshot_20261203-025955_Gallery_593d59aa.jpg.
 */
function createLrs350FaceplateTexture(
  comp: CabinetComponent,
  faceW: number,
  faceH: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const toU = (lx: number) => (lx / faceW + 0.5) * W;
  const toV = (ly: number) => (0.5 - ly / faceH) * H;
  const toW = (dx: number) => (dx / faceW) * W;
  const toH = (dy: number) => (dy / faceH) * H;

  // 1. Brushed Anodized Silver Aluminum Enclosure Base (calibrated for studio keylight contrast)
  const metalGrad = ctx.createLinearGradient(0, 0, W, H);
  metalGrad.addColorStop(0, '#9ba6b4');
  metalGrad.addColorStop(0.5, '#8a96a6');
  metalGrad.addColorStop(1, '#788494');
  ctx.fillStyle = metalGrad;
  ctx.fillRect(0, 0, W, H);

  for (let y = 0; y < H; y += 3) {
    ctx.fillStyle =
      y % 6 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.05)';
    ctx.fillRect(0, y, W, 1.5);
  }

  // Outer stamped aluminum chassis rim
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, W - 12, H - 12);

  // 2. Top PORCHESON D2602C01233 White Barcode Sticker (matching photo)
  const bcX = toU(-0.68);
  const bcY = toV(1.19);
  const bcW = toW(1.34);
  const bcH = toH(0.18);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(bcX, bcY, bcW, bcH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.strokeRect(bcX, bcY, bcW, bcH);

  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 28px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('PORCHESON', bcX + 16, bcY + bcH * 0.34);
  ctx.font = 'bold 25px "IBM Plex Mono", monospace';
  ctx.fillText('D2602C01233', bcX + 16, bcY + bcH * 0.72);

  // Crisp vertical barcode bars on right half of sticker
  for (let i = 0; i < 42; i++) {
    const bw = i % 4 === 0 ? 5 : i % 3 === 0 ? 3 : 2;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bcX + 245 + i * 9.5, bcY + 12, bw, bcH - 24);
  }

  // 3. Top-Left Dark Recessed Fan Cavity behind the 3D Stamped Circular Fan Grille
  const fanCx = toU(-0.32);
  const fanCy = toV(0.64);
  const fanR = toW(0.42);
  ctx.fillStyle = '#1e242d';
  ctx.beginPath();
  ctx.arc(fanCx, fanCy, fanR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Two diagonal Phillips screws beside fan grille (matching photo)
  for (const [sx, sy] of [
    [fanCx + fanR * 0.88, fanCy - fanR * 0.86],
    [fanCx - fanR * 0.88, fanCy + fanR * 0.86],
  ]) {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(sx, sy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy);
    ctx.lineTo(sx + 8, sy);
    ctx.moveTo(sx, sy - 8);
    ctx.lineTo(sx, sy + 8);
    ctx.stroke();
  }

  // 4. Two Bright Yellow Industrial Warning Decals on Right Side (matching photo)
  const y1X = toU(0.24);
  const y1Y = toV(0.56);
  const y1W = toW(0.66);
  const y1H = toH(0.52);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.roundRect(y1X, y1Y, y1W, y1H, 14);
  ctx.fill();
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.save();
  ctx.translate(y1X + y1W * 0.52, y1Y + y1H * 0.5);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 18px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AC INPUT VOLTAGE CAN BE', 0, -56);
  ctx.fillText('SELECTED BY SWITCH. CHECK', 0, -32);
  ctx.fillText('INPUT VOLTAGE AVOIDING', 0, -8);
  ctx.fillText('DAMAGE BEFORE POWER ON.', 0, 16);
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('115V / 230V SELECTOR ➔', 0, 48);
  ctx.restore();

  const y2X = toU(0.28);
  const y2Y = toV(-0.06);
  const y2W = toW(0.62);
  const y2H = toH(0.48);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.roundRect(y2X, y2Y, y2W, y2H, 14);
  ctx.fill();
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.save();
  ctx.translate(y2X + y2W * 0.5, y2Y + y2H * 0.5);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#991b1b';
  ctx.font = '900 22px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚠ DANGEROUS ⚠', 0, -48);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 17px "IBM Plex Mono", sans-serif';
  ctx.fillText('Make sure ground (PE)', 0, -16);
  ctx.fillText('connection before power!', 0, 10);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('请务必做好接地保护', 0, 42);
  ctx.restore();

  // 5. Lower Perforated Horizontal Cooling Louvers (compact band above nameplate)
  const louverY0 = toV(-0.42);
  for (let row = 0; row < 3; row++) {
    const ly = louverY0 + row * 24;
    for (const lx of [toU(-0.68), toU(0.08)]) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(lx, ly, toW(0.6), 14, 7);
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // 6. Authentic Bottom "MW MEAN WELL LRS-350-24" High-Contrast Silver Nameplate + Ruled Terminal Legend
  // Starts at ly = -0.64 and ends at ly = -1.16 (strictly above the physical barrier strip at -1.18)
  const npX = toU(-0.94);
  const npY = toV(-0.64);
  const npW = toW(1.88);
  const npH = toH(0.52);
  ctx.fillStyle = '#d5dde6';
  ctx.fillRect(npX, npY, npW, npH);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(npX, npY, npW, npH);

  // Red MW Logo Box & Compliance Marks (left column)
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(npX + 16, npY + 14, 78, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MW', npX + 55, npY + 34);

  ctx.fillStyle = '#111827';
  ctx.font = '900 26px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CE UK', npX + 16, npY + 78);
  ctx.font = 'bold 20px "IBM Plex Mono", sans-serif';
  ctx.fillText('CA', npX + 74, npY + 104);

  // Model & Electrical Ratings (middle/right of upper nameplate)
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 32px "IBM Plex Mono", monospace';
  ctx.fillText('LRS-350-24', npX + 184, npY + 32);
  ctx.font = 'bold 20px "IBM Plex Mono", monospace';
  ctx.fillText('INPUT : 100-120V~ 6.8A / 200-240V~ 3.4A', npX + 184, npY + 66);
  ctx.font = '900 23px "IBM Plex Mono", monospace';
  ctx.fillText('OUTPUT: 24V ⎓ 14.6A (350.4W)', npX + 184, npY + 98);

  // DC OK badge positioned at far-right top corner of nameplate (clear of LED & screws)
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 17px "IBM Plex Mono", monospace';
  ctx.fillText('DC OK', npX + npW - 118, npY + 32);

  // 7. Authentic Ruled Terminal Strip Grid (1:1 aligned directly above the 9 terminal screws!)
  const gridTop = toV(-0.96);
  const gridMid = toV(-1.06);
  const gridBot = toV(-1.16);
  const groupBarH = gridMid - gridTop;
  const pinBarH = gridBot - gridMid;

  // Group cells matching MEAN WELL LRS-350-24 real sticker:
  // [+V ADJ] | [ +V (3 screws) ] | [ -V (3 screws) ] | [ ⏚ PE ] | [ N ] | [ L ]
  const groupCells: Array<{
    x0: number;
    x1: number;
    label: string;
    bg: string;
    fg: string;
  }> = [
    { x0: -0.94, x1: -0.81, label: '+V ADJ', bg: '#cbd5e1', fg: '#0f172a' },
    { x0: -0.81, x1: -0.27, label: '+V', bg: '#fef08a', fg: '#854d0e' },
    { x0: -0.27, x1: 0.27, label: '-V', bg: '#e2e8f0', fg: '#0f172a' },
    { x0: 0.27, x1: 0.45, label: '⏚', bg: '#dcfce7', fg: '#166534' },
    { x0: 0.45, x1: 0.63, label: 'N', bg: '#dbeafe', fg: '#1e3a8a' },
    { x0: 0.63, x1: 0.85, label: 'L', bg: '#fee2e2', fg: '#991b1b' },
  ];

  for (const cell of groupCells) {
    const cx0 = toU(cell.x0);
    const cw = toU(cell.x1) - cx0;
    ctx.fillStyle = cell.bg;
    ctx.fillRect(cx0, gridTop, cw, groupBarH);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx0, gridTop, cw, groupBarH);

    ctx.fillStyle = cell.fg;
    ctx.font = cell.label === '+V ADJ'
      ? '900 15px "IBM Plex Mono", monospace'
      : '900 24px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cell.label, cx0 + cw / 2, gridTop + groupBarH * 0.52);
  }

  // Individual dark terminal header strip directly over each physical screw (1..9)
  const stripLeft = toU(-0.81);
  const stripW = toU(0.85) - stripLeft;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(stripLeft, gridMid, stripW, pinBarH);

  // Subtle trimmer rotation arrow in left +V ADJ lower cell
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(toU(-0.875), gridMid + pinBarH * 0.52, 11, Math.PI * 0.9, Math.PI * 2.15);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('+', toU(-0.845), gridMid + pinBarH * 0.54);

  for (const pin of comp.pins) {
    const cx = toU(pin.offset[0]);
    const color =
      pin.type === 'DC_POS'
        ? '#facc15'
        : pin.code === 'PE ⏚'
          ? '#4ade80'
          : pin.code === 'AC L'
            ? '#f87171'
            : pin.code === 'AC N'
              ? '#60a5fa'
              : '#e2e8f0';
    ctx.fillStyle = color;
    ctx.font = '900 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shortLbl = pin.code.startsWith('+V')
      ? '+V'
      : pin.code.startsWith('-V')
        ? '-V'
        : pin.code === 'PE ⏚'
          ? 'PE⏚'
          : pin.code === 'AC N'
            ? 'N'
            : 'L';
    ctx.fillText(shortLbl, cx, gridMid + pinBarH * 0.54);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Procedural silkscreen texture for the central matte-black actuator housing
 * of an authentic CJX2-3210 / LT4-D3210 contactor ("CJX2 3210" + "10" + window frame).
 */
function createCjx2CenterTexture(
  modelTop: string,
  modelSub: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(0, 0, W, H);

  // Subtle molded relief bevels
  ctx.strokeStyle = '#333b48';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Recessed dark rectangular slot window behind the blue sliding plunger
  ctx.fillStyle = '#090c11';
  ctx.fillRect(36, 178, W - 72, 160);
  ctx.strokeStyle = '#2d3542';
  ctx.lineWidth = 5;
  ctx.strokeRect(36, 178, W - 72, 160);

  // Left-side model silkscreen (CJX2 / 3210)
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 46px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(modelTop, 28, 86);
  ctx.font = 'bold 40px "IBM Plex Mono", sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(modelSub, 28, 134);

  // Right-side auxiliary contact rating "10"
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 44px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('10', W * 0.72, 118);

  // Small molded vent squares on right & lower corners
  ctx.fillStyle = '#0b0f16';
  ctx.fillRect(W - 92, 92, 46, 46);
  ctx.fillRect(W - 92, 368, 46, 46);
  ctx.fillRect(44, 368, 46, 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Procedural silkscreen texture for the Legrand DPX³ 160 4-Pole MCCB
 * (40A · 36kA · 400V~ · Ref 4 200 82) matching Screenshot_20261203-153104_Chrome_Dev_aeedf8f1.jpg.
 */
function createDpx3FaceplateTexture(maxAniso: number): THREE.CanvasTexture {
  const W = 1024;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // 1. Calibrated off-white / light-gray molded Legrand industrial casing (anti-washout under PBR key light)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#c7cfd8');
  bgGrad.addColorStop(0.5, '#bcc5cf');
  bgGrad.addColorStop(1, '#aeb8c4');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Crisp molded housing seams
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.lineTo(W, 290);
  ctx.moveTo(0, 742);
  ctx.lineTo(W, 742);
  ctx.stroke();

  // 2. Upper Cover Mounting Screws (2 metallic Phillips screws) + CE / ME 77 marks
  for (const [sx, sy] of [
    [295, 138],
    [742, 138],
  ]) {
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(sx, sy, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#aeb8c4';
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(sx - 14, sy);
    ctx.lineTo(sx + 14, sy);
    ctx.moveTo(sx, sy - 14);
    ctx.lineTo(sx, sy + 14);
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 50px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CE', 580, 222);
  ctx.font = 'bold 28px "IBM Plex Mono", monospace';
  ctx.fillText('ME 77', 658, 254);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(688, 212, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(746, 212, 17, 0, Math.PI * 2);
  ctx.stroke();

  // 3. Center Ice-Blue Polycarbonate Technical Data Band (y: 300..734)
  const bandGrad = ctx.createLinearGradient(0, 300, 0, 734);
  bandGrad.addColorStop(0, '#9db9d2');
  bandGrad.addColorStop(0.5, '#b2cadf');
  bandGrad.addColorStop(1, '#8eadc9');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(18, 302, W - 36, 430);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 302, W - 36, 430);

  // Bottom-left boxed Neutral pole badge "N"
  ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
  ctx.fillRect(48, 588, 114, 114);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 588, 114, 114);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 76px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 105, 648);

  // Technical Breaking Capacity Table (Cat. A · Ue [V] · Icu [kA])
  const tx = 278;
  const ty = 324;
  const tw = 278;
  const th = 232;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.fillRect(tx, ty, tw, th);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(tx, ty, tw, th);

  ctx.beginPath();
  ctx.moveTo(tx, ty + 40);
  ctx.lineTo(tx + tw, ty + 40);
  ctx.moveTo(tx + 92, ty);
  ctx.lineTo(tx + 92, ty + th - 48);
  ctx.moveTo(tx + 194, ty);
  ctx.lineTo(tx + 194, ty + th - 48);
  ctx.moveTo(tx, ty + th - 48);
  ctx.lineTo(tx + tw, ty + th - 48);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 19px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Cat. A', tx + 46, ty + 21);
  ctx.fillText('Ue [V]', tx + 143, ty + 21);
  ctx.fillText('Icu [kA]', tx + 236, ty + 21);

  ctx.save();
  ctx.translate(tx + 46, ty + 114);
  ctx.rotate(-Math.PI / 2);
  ctx.font = 'bold 15px "IBM Plex Mono", monospace';
  ctx.fillText('IEC/EN 60947-2', 0, -14);
  ctx.fillText('50-60 Hz', 0, 12);
  ctx.restore();

  const rows: Array<[string, string]> = [
    ['220/240', '50'],
    ['380/415', '36'],
    ['440', '25'],
    ['480/500', '12'],
    ['690', '8'],
  ];
  ctx.font = 'bold 20px "IBM Plex Mono", monospace';
  rows.forEach(([ue, icu], i) => {
    const ry = ty + 60 + i * 26;
    ctx.fillText(ue, tx + 143, ry);
    ctx.fillText(icu, tx + 236, ry);
  });
  ctx.font = 'bold 16px "IBM Plex Mono", monospace';
  ctx.fillText('Ics=100%Icu · Uimp=8kV', tx + tw / 2, ty + th - 23);

  // Thermal Adjustment Dial Scale "Ir = x In (0.8 · 0.9 · 1)"
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px "IBM Plex Mono", monospace';
  ctx.fillText('Ir = x In', 415, 588);
  ctx.font = 'bold 19px "IBM Plex Mono", monospace';
  ctx.fillText('0.8   0.9   1', 425, 616);

  // Center Toggle Bay Background + Red ON "I" + Green OFF "O" + Legrand Logo
  ctx.fillStyle = '#090d14';
  ctx.fillRect(588, 388, 108, 218);

  // Red "I" (ON) badge right of toggle
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(704, 392, 64, 72);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px sans-serif';
  ctx.fillText('I', 736, 432);

  // Green "O" (OFF) badge right of toggle
  ctx.fillStyle = '#15803d';
  ctx.fillRect(704, 512, 64, 94);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px sans-serif';
  ctx.fillText('O', 736, 562);

  // Red Legrand accent line & wordmark below toggle
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(596, 624);
  ctx.lineTo(596, 690);
  ctx.lineTo(976, 690);
  ctx.stroke();

  ctx.fillStyle = '#1e293b';
  ctx.font = '900 36px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('legrand', 612, 674);

  // Right Side Main Model Title: DPX³ 160 / 4 200 83 / In=63A + Breaker Schematic + Vertical Red Bar
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 50px sans-serif';
  ctx.fillText('DPX³ 160', 778, 408);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 32px "IBM Plex Mono", monospace';
  ctx.fillText('4 200 83', 784, 462);
  ctx.font = '900 36px "IBM Plex Mono", monospace';
  ctx.fillText('In=63A', 786, 516);

  // Magneto-thermal breaker IEC symbol
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(786, 566);
  ctx.lineTo(900, 566);
  ctx.moveTo(824, 550);
  ctx.lineTo(850, 580);
  ctx.moveTo(850, 550);
  ctx.lineTo(824, 580);
  ctx.stroke();

  // Vertical red status bar on far right
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(930, 510, 34, 126);

  // Bottom 4 molded pole knock-out outlines + pole legend
  const poleLabels = ['N', 'L1', 'L2', 'L3'];
  for (let p = 0; p < 4; p++) {
    const px = 48 + p * 238;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 5;
    ctx.strokeRect(px, 788, 200, 134);
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 34px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(poleLabels[p], px + 100, 856);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * High-resolution 2048x256 faceplate texture for the external bottom
 * BILLION H 485/140 Direct Machine Field Harness Strip (Cable-Gland Manifold).
 */
function createMachineFieldTexture(
  comp: CabinetComponent,
  faceW: number,
  _faceH: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const W = 2048;
  const H = 288;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const toU = (lx: number) => (lx / faceW + 0.5) * W;

  ctx.fillStyle = '#0c1322';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // 7 Color-Coded Direct Machine Field Bays matching the complete 32-channel BILLION harness + PE Earth Rail
  const bays = [
    { x0: -7.64, x1: -2.9, title: 'SAFETY, LIMITS & LUBE (11 X)', color: '#f59e0b' },
    { x0: -2.84, x1: -1.08, title: 'RULERS (AD1·AD2)', color: '#06b6d4' },
    { x0: -1.02, x1: -0.06, title: 'TC K0±', color: '#fbbf24' },
    { x0: 0.0, x1: 5.34, title: 'BILLION SOLENOIDS (12 YV / YP1)', color: '#38bdf8' },
    { x0: 5.4, x1: 6.1, title: 'LUBE', color: '#10b981' },
    { x0: 6.16, x1: 6.8, title: 'PRS', color: '#22d3ee' },
    { x0: 6.86, x1: 7.56, title: 'PE ⏚', color: '#84cc16' },
  ];

  for (const bay of bays) {
    const bx0 = toU(bay.x0);
    const bx1 = toU(bay.x1);
    const bw = bx1 - bx0;
    ctx.fillStyle = 'rgba(20, 30, 48, 0.85)';
    ctx.fillRect(bx0, 12, bw, H - 24);
    ctx.strokeStyle = bay.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx0, 12, bw, H - 24);

    // Bay bottom title banner
    ctx.fillStyle = bay.color;
    ctx.fillRect(bx0, H - 56, bw, 44);
    ctx.fillStyle = '#090d16';
    let titlePx = 20;
    ctx.font = `900 ${titlePx}px "IBM Plex Mono", sans-serif`;
    const maxTitleW = bw - 10;
    const measuredTitle = ctx.measureText(bay.title).width;
    if (measuredTitle > maxTitleW) {
      titlePx = Math.max(12, Math.floor(titlePx * (maxTitleW / measuredTitle)));
      ctx.font = `900 ${titlePx}px "IBM Plex Mono", sans-serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bay.title, (bx0 + bx1) / 2, H - 33);
  }

  // Crisp 2-line terminal cards sized cleanly for 32 channels (0.42 unit min pitch ≈ 56px -> 50px card width)
  const cardW = 50;
  const cardH = 178;
  const cardTop = 30;
  for (const pin of comp.pins) {
    const cx = toU(pin.offset[0]);
    const isPePin = pin.id === 'bm_pe_earth';
    const accent = isPePin
      ? '#facc15'
      : `#${getPinAccentColor(pin).toString(16).padStart(6, '0')}`;

    ctx.fillStyle = isPePin ? '#14532d' : '#09101d';
    ctx.fillRect(cx - cardW / 2, cardTop, cardW, cardH);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - cardW / 2, cardTop, cardW, cardH);

    // Subtle divider between Row 1 (PLC address) and Row 2 (Field element)
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fillRect(cx - cardW / 2 + 5, cardTop + 98, cardW - 10, 2);

    const tokens = pin.code.trim().split(/\s+/);
    const plcLine = tokens[0] ?? pin.code;
    const fieldLine = tokens.slice(1).join(' ') || pin.voltage.split(' ')[0];

    // Row 1: Prominent bold PLC I/O address
    ctx.fillStyle = accent;
    let topPx = 22;
    ctx.font = `900 ${topPx}px "IBM Plex Mono", monospace`;
    const maxLineW = cardW - 6;
    const mTop = ctx.measureText(plcLine).width;
    if (mTop > maxLineW) {
      topPx = Math.max(12, Math.floor(topPx * (maxLineW / mTop)));
      ctx.font = `900 ${topPx}px "IBM Plex Mono", monospace`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plcLine, cx, cardTop + 50);

    // Row 2: Crisp machine field device name
    ctx.fillStyle = '#f1f5f9';
    let botPx = 18;
    ctx.font = `700 ${botPx}px "IBM Plex Mono", sans-serif`;
    const mBot = ctx.measureText(fieldLine).width;
    if (mBot > maxLineW) {
      botPx = Math.max(11, Math.floor(botPx * (maxLineW / mBot)));
      ctx.font = `700 ${botPx}px "IBM Plex Mono", sans-serif`;
    }
    ctx.fillText(fieldLine, cx, cardTop + 138);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates the high-contrast silkscreen faceplate for the Bakelite Mold
 * Dual 3-Resistor Star (Étoile ★ / Y · 380V 3Ph) Heating Junction Panel.
 */
function createMoldStarHeatersTexture(
  comp: CabinetComponent,
  faceW: number,
  _faceH: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 560;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const toU = (lx: number) => (lx / faceW + 0.5) * W;

  // Dark industrial thermal enclosure backdrop
  ctx.fillStyle = '#130e0b';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Two Mold-Half Bays (Left: KM1 Moule Fixe ★, Right: KM2 Moule Mobile ★)
  const banks = [
    {
      x0: -1.28,
      x1: -0.06,
      title: 'KM1 · MOULE FIXE ★',
      sub: '3× RÉSISTANCES ÉTOILE 380V',
      pins: comp.pins.filter((p) => p.id.startsWith('m1_')),
      accent: '#f97316',
    },
    {
      x0: 0.06,
      x1: 1.28,
      title: 'KM2 · MOULE MOBILE ★',
      sub: '3× RÉSISTANCES ÉTOILE 380V',
      pins: comp.pins.filter((p) => p.id.startsWith('m2_')),
      accent: '#fb923c',
    },
  ];

  for (const bank of banks) {
    const bx0 = toU(bank.x0);
    const bx1 = toU(bank.x1);
    const bw = bx1 - bx0;

    ctx.fillStyle = 'rgba(38, 22, 14, 0.92)';
    ctx.fillRect(bx0, 18, bw, H - 36);
    ctx.strokeStyle = bank.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(bx0, 18, bw, H - 36);

    // Top phase terminal badges aligned 1:1 with KM1/KM2 drop wires
    for (const pin of bank.pins) {
      const cx = toU(pin.offset[0]);
      ctx.fillStyle = '#0c0a09';
      ctx.fillRect(cx - 48, 30, 96, 56);
      ctx.strokeStyle = '#fdba74';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 48, 30, 96, 56);

      ctx.fillStyle = '#fde68a';
      ctx.font = '900 24px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pin.code, cx, 58);
    }

    // Bottom bank banner + Star (★ / Y) label
    ctx.fillStyle = bank.accent;
    ctx.fillRect(bx0, H - 108, bw, 90);
    ctx.fillStyle = '#0c0a09';
    ctx.font = '900 28px "IBM Plex Mono", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bank.title, (bx0 + bx1) / 2, H - 78);
    ctx.font = '800 20px "IBM Plex Mono", monospace';
    ctx.fillText(bank.sub, (bx0 + bx1) / 2, H - 42);
  }

  // Subtle center Star (Y) emblem between the two copper neutral bridges
  ctx.fillStyle = '#fbbf24';
  ctx.font = '900 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('POINT ÉTOILE (★ / Y) · 380V 3Ph BAKÉLITE (175°C)', W / 2, H - 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates a compact crisp canvas texture for 3D zone banners and non-PLC pin tags.
 */
function createTagTexture(
  text: string,
  bgHex: string,
  fgHex: string,
  borderHex: string,
  maxAniso: number,
  width = 256,
  height = 64,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(2, 2, width - 4, height - 4);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, width - 4, height - 4);

  ctx.fillStyle = fgHex;
  let fontPx = Math.round(height * 0.48);
  ctx.font = `bold ${fontPx}px "IBM Plex Mono", monospace`;
  const maxTextWidth = width - 24;
  const measured = ctx.measureText(text).width;
  if (measured > maxTextWidth) {
    fontPx = Math.max(11, Math.floor(fontPx * (maxTextWidth / measured)));
    ctx.font = `bold ${fontPx}px "IBM Plex Mono", monospace`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getPinAccentColor(pin: CabinetPin): number {
  switch (pin.type) {
    case 'DC_POS':
      return 0xfacc15;
    case 'DC_GND':
      return 0x94a3b8;
    case 'IN_NPN':
      return 0xf59e0b;
    case 'OUT_24V':
      return 0x38bdf8;
    case 'THERMOCOUPLE':
      return 0xfbbf24;
    case 'ANALOG_IN':
      return 0x06b6d4;
    case 'PROP_DAC':
      return 0xc084fc;
    case 'COMM_BUS':
      return 0x34d399;
    case 'HEATER_MOTOR':
      return 0xf43f5e;
    default:
      return 0x22c55e;
  }
}

/**
 * Builds the complete composite 3D industrial control cabinet, DIN rails, PVC ducts,
 * Manual p.7 vertical EMC separation barrier, and 5 multi-part hardware assemblies
 * including the authentic 89-terminal PORCHESON MC600AM processor faceplate.
 */
export function buildCabinetHardware(
  schema: CabinetSchema,
  maxAniso: number,
): HardwareBuildResult {
  const cabinetGroup = new THREE.Group();
  cabinetGroup.name = 'BillionCabinetRoot';

  const ductsGroup = new THREE.Group();
  ductsGroup.name = 'CableDuctsGroup';

  const emcZoneGroup = new THREE.Group();
  emcZoneGroup.name = 'EmcSeparationOverlay';

  const pinLabelsGroup = new THREE.Group();
  pinLabelsGroup.name = 'PinLabelsGroup';

  const vfdCoverGroup = new THREE.Group();
  vfdCoverGroup.name = 'DeltaVfdFrontCoverGroup';

  const componentHandles = new Map<string, ComponentVisualHandle>();
  const pinHandles = new Map<string, PinVisualHandle>();
  const interactables: THREE.Object3D[] = [];

  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const disposableTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTextures.push(t);
    return t;
  };

  // --- 1. Industrial Rittal-Style Cabinet Shell & Perforated Backplate ---
  const backplateTex = trackTex(createBackplateTexture(maxAniso));
  const backplateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: backplateTex,
      roughness: 0.55,
      metalness: 0.45,
    }),
  );
  const frameSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.72,
    }),
  );
  const dinRailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.24,
      metalness: 0.88,
    }),
  );

  const plateCx = 0.3;
  const plateCy = 0.08;
  const plateW = 20.1;
  const plateH = 8.4;
  const backplate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(plateW, plateH, 0.14)),
    backplateMat,
  );
  backplate.position.set(plateCx, plateCy, -0.09);
  backplate.receiveShadow = true;
  cabinetGroup.add(backplate);

  const wallDepth = 1.08;
  const wallThick = 0.14;
  const topWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(plateW + wallThick * 2, wallThick, wallDepth)),
    frameSteelMat,
  );
  topWall.position.set(plateCx, plateCy + plateH / 2 + wallThick / 2, 0.38);
  cabinetGroup.add(topWall);

  const bottomWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(plateW + wallThick * 2, wallThick, wallDepth)),
    frameSteelMat,
  );
  bottomWall.position.set(plateCx, plateCy - plateH / 2 - wallThick / 2, 0.38);
  cabinetGroup.add(bottomWall);

  const leftWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(wallThick, plateH, wallDepth)),
    frameSteelMat,
  );
  leftWall.position.set(plateCx - plateW / 2 - wallThick / 2, plateCy, 0.38);
  cabinetGroup.add(leftWall);

  const rightWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(wallThick, plateH, wallDepth)),
    frameSteelMat,
  );
  rightWall.position.set(plateCx + plateW / 2 + wallThick / 2, plateCy, 0.38);
  cabinetGroup.add(rightWall);

  // Top Frame Industrial Nameplate
  const nameplateTex = trackTex(
    createTagTexture(
      'BILLION H 485/140 · RELAIS K1–K6 + LRS-350-24 + MC600AM + EK112T + CJX2 KM1/KM2 + DELTA VFD-VJ + DPX³ 160 + RÉPARTITEUR 4P',
      '#0f172a',
      '#f8fafc',
      '#facc15',
      maxAniso,
      1408,
      64,
    ),
  );
  const nameplateMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: nameplateTex,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const nameplateMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(10.6, 0.36)),
    nameplateMat,
  );
  nameplateMesh.position.set(plateCx, plateCy + plateH / 2 + wallThick / 2, 0.93);
  cabinetGroup.add(nameplateMesh);

  // Horizontal DIN mounting rails (spanning full enlarged cabinet width including K1-K6 bay)
  const dinRailYPositions = [1.85, -1.35, -2.25];
  const dinRailGeo = trackGeo(new THREE.BoxGeometry(19.1, 0.14, 0.06));
  const dinFlangeGeo = trackGeo(new THREE.BoxGeometry(19.1, 0.24, 0.02));
  for (const ry of dinRailYPositions) {
    const rail = new THREE.Mesh(dinRailGeo, dinRailMat);
    rail.position.set(plateCx, ry, 0.01);
    cabinetGroup.add(rail);
    const flange = new THREE.Mesh(dinFlangeGeo, dinRailMat);
    flange.position.set(plateCx, ry, -0.01);
    cabinetGroup.add(flange);
  }

  // Grounding studio floor contact shadow
  const contactShadowTex = trackTex(createContactShadowTexture());
  const shadowPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(24.0, 5.8)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
        side: THREE.FrontSide,
      }),
    ),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(
    plateCx,
    WORLD_BOUNDS_CONFIGS.ARMOIRE.floorY + 0.015,
    0.35,
  );
  cabinetGroup.add(shadowPlane);

  // --- 2. Slotted PVC Cable Trunking Ducts ---
  const ductMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b495e,
      roughness: 0.72,
      metalness: 0.08,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  const ductEdgeMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.4,
    }),
  );

  const addDuct = (x: number, y: number, w: number, h: number) => {
    const geo = trackGeo(new THREE.BoxGeometry(w, h, 0.38));
    const mesh = new THREE.Mesh(geo, ductMat);
    mesh.position.set(x, y, 0.56);
    mesh.renderOrder = 2;
    ductsGroup.add(mesh);

    const edges = trackGeo(new THREE.EdgesGeometry(geo));
    const line = new THREE.LineSegments(edges, ductEdgeMat);
    line.position.copy(mesh.position);
    ductsGroup.add(line);
  };

  const { trunkY, trunkX } = schema.channels;
  addDuct(-0.95, trunkY.upperPower, 8.9, 0.26);
  addDuct(-1.95, trunkY.upperRuler, 4.3, 0.2);
  addDuct(-2.95, trunkY.midControl, 1.35, 0.26);
  addDuct(-0.32, trunkY.lowerActuator, 6.4, 0.3);
  addDuct(-0.95, trunkY.bottomBus, 8.9, 0.28);

  addDuct(trunkX.leftFieldBus, 0.05, 0.3, 7.1);
  addDuct(trunkX.midSplitChannel, 0.05, 0.28, 7.1);
  addDuct(trunkX.rightOutputChannel, 0.05, 0.36, 7.1);
  addDuct(trunkX.emcBridgeChannel, 0.15, 0.3, 5.5);

  // Dedicated slotted PVC ducts framing the K1-K6 Interface Relays expansion bay
  addDuct(-7.95, 1.38, 2.96, 0.24);
  addDuct(-7.95, -1.86, 2.96, 0.24);
  addDuct(-6.34, 0.05, 0.24, 7.1);

  cabinetGroup.add(ductsGroup);

  // --- 3. EMC Separation Barrier (Manual p.7) ---
  const emcCopperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.26,
      metalness: 0.86,
    }),
  );

  const verticalEmcBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.08, 7.5, 0.34)),
    emcCopperMat,
  );
  verticalEmcBar.position.set(2.52, 0.08, 0.12);
  emcZoneGroup.add(verticalEmcBar);

  const horizontalEmcBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.1, 0.055, 0.18)),
    emcCopperMat,
  );
  horizontalEmcBar.position.set(-0.35, -1.28, 0.08);
  emcZoneGroup.add(horizontalEmcBar);

  const weakZonePlate = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(11.85, 7.55)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.075,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    ),
  );
  weakZonePlate.position.set(-3.47, 0.08, -0.01);
  emcZoneGroup.add(weakZonePlate);

  const strongZonePlate = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(7.55, 7.6)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.095,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    ),
  );
  strongZonePlate.position.set(6.38, 0.08, -0.01);
  emcZoneGroup.add(strongZonePlate);

  const weakBannerTex = trackTex(
    createTagTexture(
      'EBB ELECTRICITY · 24V DC CONTROL (LRS-350-24 / MC600AM / EK112T / CJX2 KM1-KM2)',
      '#0b2036',
      '#7dd3fc',
      '#0284c7',
      maxAniso,
      896,
      48,
    ),
  );
  const weakBanner = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(6.5, 0.24)),
    trackMat(new THREE.MeshBasicMaterial({ map: weakBannerTex })),
  );
  weakBanner.position.set(-1.85, 4.11, 0.08);
  emcZoneGroup.add(weakBanner);

  const strongBannerTex = trackTex(
    createTagTexture(
      'STRONG ELECTRICITY · DELTA VFD-VJ · LEGRAND DPX³ 160 (63A) · RÉPARTITEUR 4P (L1/L2/L3/N)',
      '#31101c',
      '#fda4af',
      '#f43f5e',
      maxAniso,
      1024,
      48,
    ),
  );
  const strongBanner = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(7.05, 0.24)),
    trackMat(new THREE.MeshBasicMaterial({ map: strongBannerTex })),
  );
  strongBanner.position.set(6.38, 4.11, 0.08);
  emcZoneGroup.add(strongBanner);

  cabinetGroup.add(emcZoneGroup);

  // --- 4. Shared Sub-Part Geometries ---
  const greenPhoenixMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.62,
      metalness: 0.06,
    }),
  );
  const blackBarrierMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161b24,
      roughness: 0.62,
      metalness: 0.14,
    }),
  );
  const acrylicCoverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.12,
      metalness: 0.12,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.42,
      metalness: 0.78,
    }),
  );

  // Standard unit pin geometries
  const stdScrewGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.085, 12));
  const stdPinHitGeo = trackGeo(new THREE.SphereGeometry(0.11, 10, 8));
  const stdHousingGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.18, 0.15));

  // Precision compact geometries for the 100-terminal PORCHESON MC600AM & square EK112T LEDs
  const plcBarrierScrewGeo = trackGeo(
    new THREE.CylinderGeometry(0.025, 0.025, 0.065, 10),
  );
  const plcHeaderScrewGeo = trackGeo(
    new THREE.CylinderGeometry(0.031, 0.031, 0.07, 10),
  );
  const plcBarrierHitGeo = trackGeo(new THREE.SphereGeometry(0.036, 8, 6));
  const plcHeaderHitGeo = trackGeo(new THREE.SphereGeometry(0.052, 8, 6));
  const plcLedGeo = trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.035, 10));
  const ekLedGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.046, 0.024));
  const plcTcMiniGeo = trackGeo(new THREE.BoxGeometry(0.082, 0.14, 0.14));
  const plcGreenMiniGeo = trackGeo(new THREE.BoxGeometry(0.092, 0.14, 0.14));
  const plcGreenWideGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.14));
  const plcBarrierDivGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.012, 0.11));

  const pinHitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const dinClipGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.16, 0.08));

  // --- 5. Build Each Composite Hardware Module ---
  for (const comp of schema.components) {
    const group = new THREE.Group();
    group.name = `component_${comp.id}`;
    group.position.set(comp.position[0], comp.position[1], comp.position[2]);

    const [sx, sy, sz] = comp.size;
    const isLrs = comp.hardwareKind === 'PSU';
    const isPlc = comp.hardwareKind === 'PLC';
    const isEk = comp.hardwareKind === 'EK112T';
    const isVfd = comp.hardwareKind === 'STRONG_POWER';
    const isContactors = comp.hardwareKind === 'CONTACTORS';
    const isRelays = comp.hardwareKind === 'INTERFACE_RELAYS';
    const isBreakerDpx = comp.hardwareKind === 'BREAKER_DPX';
    const isRepartiteur = comp.hardwareKind === 'REPARTITEUR';
    const isMachine = comp.hardwareKind === 'MACHINE_FIELD';
    const isMoldStar = comp.hardwareKind === 'MOLD_STAR_HEATERS';
    const isSculptedUnit = isContactors || isBreakerDpx || isRepartiteur || isRelays;
    const isCustomFaceplate = true;

    const bodyMaterial = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(comp.color),
        roughness: isLrs
          ? 0.28
          : isPlc
            ? 0.34
            : isBreakerDpx
              ? 0.42
              : isVfd
                ? 0.46
                : 0.52,
        metalness: isLrs
          ? 0.78
          : isPlc
            ? 0.66
            : isBreakerDpx
              ? 0.08
              : isVfd
                ? 0.48
                : 0.32,
      }),
    );
    const accentMaterial = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(comp.accent),
        roughness: 0.32,
        metalness: 0.52,
      }),
    );

    // Part 1: Main Chassis Body (sculpted 3D hardware uses custom rear baseplates / multi-tier shells)
    if (isRepartiteur) {
      // Invisible click-target bounding plane so the open 4-bar copper staircase floats cleanly over the perforated backplate
      const repHit = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sx * 0.92, sy * 0.92, 0.04)),
        pinHitMat,
      );
      repHit.position.set(0, 0, -sz / 2 + 0.03);
      repHit.userData = { pickKind: 'component', componentId: comp.id };
      group.add(repHit);
      interactables.push(repHit);
    } else if (isContactors) {
      // Rear DIN mounting baseplate for twin CJX2-3210 contactors
      const kmBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sx * 0.98, sy * 0.82, 0.14)),
        bodyMaterial,
      );
      kmBase.position.set(0, 0, -sz / 2 + 0.07);
      kmBase.castShadow = true;
      kmBase.receiveShadow = true;
      kmBase.userData = { pickKind: 'component', componentId: comp.id };
      group.add(kmBase);
      interactables.push(kmBase);
    } else if (isBreakerDpx) {
      // Molded central body of Legrand DPX³ 160 (leaves top & bottom sculpted 4-pole channels open!)
      const dpxMidBody = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sx, sy * 0.72, sz * 0.88)),
        bodyMaterial,
      );
      dpxMidBody.position.set(0, 0, -0.02);
      dpxMidBody.castShadow = true;
      dpxMidBody.receiveShadow = true;
      dpxMidBody.userData = { pickKind: 'component', componentId: comp.id };
      group.add(dpxMidBody);
      interactables.push(dpxMidBody);

      // Rear molded base spanning full height behind top & bottom terminal bays
      const dpxRear = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sx, sy, 0.24)),
        bodyMaterial,
      );
      dpxRear.position.set(0, 0, -sz / 2 + 0.12);
      dpxRear.castShadow = true;
      dpxRear.userData = { pickKind: 'component', componentId: comp.id };
      group.add(dpxRear);
      interactables.push(dpxRear);
    } else if (isRelays) {
      // Sculpted DIN-rail plug-in interface relays K1–K6 constructed by buildInterfaceRelayBankMesh below
    } else {
      const chassis = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sx, sy, sz)),
        bodyMaterial,
      );
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      chassis.userData = { pickKind: 'component', componentId: comp.id };
      group.add(chassis);
      interactables.push(chassis);

      // Part 2: Rear Chamfered Bezel Frame
      const bezel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sx + 0.05, sy + 0.05, 0.05)),
        darkMetalMat,
      );
      bezel.position.set(0, 0, -sz / 2 + 0.03);
      group.add(bezel);
    }

    // Part 4: Procedural High-Resolution Silkscreen Front Faceplate (1:1 aligned to pins)
    if (!isSculptedUnit) {
      const faceW = sx * 0.985;
      const faceH = sy * 0.985;
      const faceTex = trackTex(
        isPlc
          ? createMc600FaceplateTexture(comp, faceW, faceH, maxAniso)
          : isEk
            ? createEk112tFaceplateTexture(comp, faceW, faceH, maxAniso)
            : isVfd
              ? createDeltaVfdOpenPcbTexture(comp, faceW, faceH, maxAniso)
              : isLrs
                ? createLrs350FaceplateTexture(comp, faceW, faceH, maxAniso)
                : isMoldStar
                  ? createMoldStarHeatersTexture(comp, faceW, faceH, maxAniso)
                  : createMachineFieldTexture(comp, faceW, faceH, maxAniso),
      );
      const faceMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: faceTex,
          roughness: isLrs ? 0.56 : isPlc ? 0.42 : isVfd ? 0.62 : 0.48,
          metalness: isLrs ? 0.2 : isPlc ? 0.24 : isVfd ? 0.14 : 0.14,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      const faceplate = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(faceW, faceH)),
        faceMat,
      );
      faceplate.position.set(0, 0, sz / 2 + 0.012);
      faceplate.userData = { pickKind: 'component', componentId: comp.id };
      group.add(faceplate);
      interactables.push(faceplate);
    }

    // Part 5: Rear DIN Rail Mounting Clips (internal cabinet components only)
    if (!isMachine && !isMoldStar) {
      for (const clipX of [-sx * 0.32, sx * 0.32]) {
        const clip = new THREE.Mesh(dinClipGeo, dinRailMat);
        clip.position.set(clipX, 0, -sz / 2 - 0.04);
        group.add(clip);
      }
    }

    const ledMeshes = new Map<string, THREE.MeshStandardMaterial>();
    const relayCoilMaterials = new Map<string, THREE.MeshStandardMaterial>();

    if (isRelays) {
      buildInterfaceRelayBankMesh({
        comp,
        group,
        maxAniso,
        trackGeo,
        trackMat,
        trackTex,
        relayCoilMaterials,
        ledMeshes,
        interactables,
      });
    }
    const contactorPlungers = new Map<string, ContactorPlungerHandle>();

    // Hardware-Specific Architectural Sub-Assemblies
    if (isLrs) {
      // Authentic MEAN WELL LRS-350-24 Exterior Hardware (matching real photo)
      // 1. Left & Right Stamped Aluminum Side Mounting Ears
      const earGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.26, 0.06));
      for (const ex of [-sx / 2 - 0.07, sx / 2 + 0.07]) {
        for (const ey of [0.68, -0.58]) {
          const ear = new THREE.Mesh(earGeo, dinRailMat);
          ear.position.set(ex, ey, -sz / 2 + 0.06);
          group.add(ear);
        }
      }

      // 2. Top-Left 3D Stamped Circular Fan Grille (concentric rings + radial spokes + center hub)
      const fanCx = -0.32;
      const fanCy = 0.64;
      const fanZ = sz / 2 + 0.024;
      const fanRing1 = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.39, 0.022, 8, 24)),
        dinRailMat,
      );
      fanRing1.position.set(fanCx, fanCy, fanZ);
      group.add(fanRing1);

      const fanRing2 = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.26, 0.018, 8, 22)),
        dinRailMat,
      );
      fanRing2.position.set(fanCx, fanCy, fanZ);
      group.add(fanRing2);

      const fanHub = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.024, 16)),
        dinRailMat,
      );
      fanHub.rotation.x = Math.PI / 2;
      fanHub.position.set(fanCx, fanCy, fanZ);
      group.add(fanHub);

      for (let s = 0; s < 4; s++) {
        const spoke = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.76, 0.028, 0.022)),
          dinRailMat,
        );
        spoke.position.set(fanCx, fanCy, fanZ);
        spoke.rotation.z = (s * Math.PI) / 4;
        group.add(spoke);
      }

      // 3. Bottom Recessed Black 9-Screw Terminal Barrier Strip (top edge at -1.18, strictly below nameplate legend)
      const lrsBotBarrier = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.74, 0.16, 0.18)),
        blackBarrierMat,
      );
      lrsBotBarrier.position.set(0, -1.26, sz / 2 - 0.02);
      group.add(lrsBotBarrier);

      // 4. Brass +V ADJ Potentiometer (far left below +V ADJ cell) & Dual-State DC OK LED (far right next to DC OK badge)
      const vAdj = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.045, 12)),
        emcCopperMat,
      );
      vAdj.rotation.x = Math.PI / 2;
      vAdj.position.set(-0.875, -1.22, sz / 2 + 0.028);
      group.add(vAdj);

      // Dark bezel collar around LRS-350-24 DC OK / Overload Protection LED placed beside top-right DC OK label
      const dcOkBezel = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.062, 0.066, 0.022, 16)),
        blackBarrierMat,
      );
      dcOkBezel.rotation.x = Math.PI / 2;
      dcOkBezel.position.set(0.87, -0.71, sz / 2 + 0.022);
      group.add(dcOkBezel);

      const dcOkMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x4ade80,
          emissive: 0x22c55e,
          emissiveIntensity: 1.0,
          roughness: 0.18,
        }),
      );
      const dcOkLed = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.032, 16)),
        dcOkMat,
      );
      dcOkLed.rotation.x = Math.PI / 2;
      dcOkLed.position.set(0.87, -0.71, sz / 2 + 0.032);
      group.add(dcOkLed);
      ledMeshes.set('dc_ok', dcOkMat);
    } else if (isPlc) {
      // Side gold anodized chassis rails + black dual-row barrier strip carriers + clear acrylic covers
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.05, sy * 0.98, sz + 0.04)),
          accentMaterial,
        );
        rail.position.set(side * (sx / 2 + 0.015), 0, 0);
        group.add(rail);

        // Black barrier strip bed sits cleanly BEHIND the proud 3D screw heads
        const barrier = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.25, 2.94, 0.06)),
          blackBarrierMat,
        );
        barrier.position.set(side * 1.78, -0.05, sz / 2 + 0.02);
        group.add(barrier);

        // Translucent acrylic dust cover floating slightly above screws (non-blocking to raycasts)
        const cover = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.28, 2.98, 0.02)),
          acrylicCoverMat,
        );
        cover.position.set(side * 1.78, -0.05, sz / 2 + 0.13);
        cover.renderOrder = 3;
        cover.raycast = () => {};
        group.add(cover);
      }

      // Top-left 14-pin green Phoenix header carrier bar & top-right comm/power green bar
      const topLeftBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.56, 0.16, 0.2)),
        greenPhoenixMat,
      );
      topLeftBar.position.set(-0.85, 1.88, sz / 2 - 0.02);
      group.add(topLeftBar);

      const topRightBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.42, 0.16, 0.2)),
        greenPhoenixMat,
      );
      topRightBar.position.set(0.84, 1.88, sz / 2 - 0.02);
      group.add(topRightBar);

      // Bottom-left K0-K5 green thermocouple pluggable carrier & bottom-right T0-T5/M carrier
      const botLeftBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.36, 0.16, 0.2)),
        greenPhoenixMat,
      );
      botLeftBar.position.set(-0.63, -1.88, sz / 2 - 0.02);
      group.add(botLeftBar);

      const botRightBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.06, 0.16, 0.2)),
        greenPhoenixMat,
      );
      botRightBar.position.set(1.0, -1.88, sz / 2 - 0.02);
      group.add(botRightBar);

      // Top-center recessed RS422 DB-15F metallic D-sub shell + hex standoffs
      const rs422Flange = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.68, 0.22, 0.08)),
        dinRailMat,
      );
      rs422Flange.position.set(0, 1.14, sz / 2 + 0.04);
      group.add(rs422Flange);

      const rs422Shell = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.09)),
        darkMetalMat,
      );
      rs422Shell.position.set(0, 1.14, sz / 2 + 0.085);
      group.add(rs422Shell);

      const hexNutGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.1, 6));
      for (const hx of [-0.28, 0.28]) {
        const nut = new THREE.Mesh(hexNutGeo, dinRailMat);
        nut.rotation.x = Math.PI / 2;
        nut.position.set(hx, 1.14, sz / 2 + 0.09);
        group.add(nut);
      }

      // Authentic RUN LED (top-left inside silkscreen box) & POWER LED (top-right)
      const runLedMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 0.45,
          roughness: 0.2,
        }),
      );
      const runLed = new THREE.Mesh(plcLedGeo, runLedMat);
      runLed.rotation.x = Math.PI / 2;
      runLed.position.set(-1.42, 1.325, sz / 2 + 0.025);
      group.add(runLed);
      ledMeshes.set('cpu_run', runLedMat);

      const pwrLedMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 0.45,
          roughness: 0.2,
        }),
      );
      const pwrLed = new THREE.Mesh(plcLedGeo, pwrLedMat);
      pwrLed.rotation.x = Math.PI / 2;
      pwrLed.position.set(1.42, 1.36, sz / 2 + 0.025);
      group.add(pwrLed);
      ledMeshes.set('dc_ok', pwrLedMat);
    } else if (isEk) {
      // Authentic EK112T 3 Green Pluggable Phoenix Header Carrier Bars
      const ekTopHvBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.22, 0.17, 0.22)),
        greenPhoenixMat,
      );
      ekTopHvBar.position.set(-1.01, 0.85, sz / 2 - 0.02);
      group.add(ekTopHvBar);

      const ekTopCtrlBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.0, 0.17, 0.22)),
        greenPhoenixMat,
      );
      ekTopCtrlBar.position.set(0.7, 0.85, sz / 2 - 0.02);
      group.add(ekTopCtrlBar);

      const ekBotBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.62, 0.17, 0.22)),
        greenPhoenixMat,
      );
      ekBotBar.position.set(-0.24, -0.85, sz / 2 - 0.02);
      group.add(ekBotBar);

      // Subtle internal glowing relay bars visible behind the center honeycomb window
      const ekChannels = [
        'ek_x06',
        'ek_x05',
        'ek_x04',
        'ek_x03',
        'ek_x02',
        'ek_x01',
        'ek_x00',
      ];
      ekChannels.forEach((pinId, idx) => {
        const rx = -0.56 + idx * 0.215;
        const relayMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x14532d,
            emissive: 0x000000,
            emissiveIntensity: 0,
            roughness: 0.3,
            metalness: 0.2,
          }),
        );
        const relayChip = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.11, 0.16, 0.024)),
          relayMat,
        );
        relayChip.position.set(rx, -0.04, sz / 2 + 0.02);
        relayChip.userData = { pickKind: 'pin', componentId: comp.id, pinId };
        group.add(relayChip);
        interactables.push(relayChip);
        relayCoilMaterials.set(pinId, relayMat);
      });

      // Red POW indicator LED at bottom-right matching photo
      const ekPowMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 0.65,
          roughness: 0.2,
        }),
      );
      const ekPowLed = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.055, 0.055, 0.032)),
        ekPowMat,
      );
      ekPowLed.position.set(1.44, -0.42, sz / 2 + 0.024);
      group.add(ekPowLed);
      ledMeshes.set('dc_ok', ekPowMat);
    } else if (isVfd) {
      // Authentic DELTA VFD-VJ Hybrid Servo Controller 3D Exterior Hardware
      // 1. Dual Top-Mounted Axial Cooling Fans with Circular Wire Guards
      const fanHousingGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 24));
      const fanHubGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.11, 14));
      const fanGuardOuterGeo = trackGeo(new THREE.TorusGeometry(0.36, 0.016, 8, 24));
      const fanGuardInnerGeo = trackGeo(new THREE.TorusGeometry(0.22, 0.014, 8, 20));
      const fanBladeGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.02, 0.1));

      for (const fx of [-0.52, 0.52]) {
        const fanBase = new THREE.Mesh(fanHousingGeo, darkMetalMat);
        fanBase.position.set(fx, sy / 2 + 0.045, 0);
        group.add(fanBase);

        const hub = new THREE.Mesh(fanHubGeo, blackBarrierMat);
        hub.position.set(fx, sy / 2 + 0.055, 0);
        group.add(hub);

        for (let b = 0; b < 3; b++) {
          const blade = new THREE.Mesh(fanBladeGeo, blackBarrierMat);
          blade.position.set(fx, sy / 2 + 0.05, 0);
          blade.rotation.y = (b * Math.PI) / 3;
          group.add(blade);
        }

        const guardOuter = new THREE.Mesh(fanGuardOuterGeo, dinRailMat);
        guardOuter.rotation.x = Math.PI / 2;
        guardOuter.position.set(fx, sy / 2 + 0.105, 0);
        group.add(guardOuter);

        const guardInner = new THREE.Mesh(fanGuardInnerGeo, dinRailMat);
        guardInner.rotation.x = Math.PI / 2;
        guardInner.position.set(fx, sy / 2 + 0.105, 0);
        group.add(guardInner);
      }

      // 2. Protruding 3D Keypad Module (sits flush in BOTH Open PCB and Closed Cover states!)
      const kpCenterX = 0.55;
      const kpCenterY = 1.76;
      const kpFrontZ = sz / 2 + 0.368;

      const kpHousing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.06, 0.76, 0.36)),
        darkMetalMat,
      );
      kpHousing.position.set(kpCenterX, kpCenterY, sz / 2 + 0.184);
      group.add(kpHousing);

      const kpScreenTex = trackTex(createDeltaVfdKeypadTexture(maxAniso));
      const kpScreen = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(1.04, 0.74)),
        trackMat(
          new THREE.MeshBasicMaterial({
            map: kpScreenTex,
            polygonOffset: true,
            polygonOffsetFactor: -1,
          }),
        ),
      );
      kpScreen.position.set(kpCenterX, kpCenterY, kpFrontZ + 0.004);
      group.add(kpScreen);

      // 6 Raised 3D Tactile Colored Buttons with Crisp Printed Front Legends
      const tactileButtons = [
        { x: 0.24, y: 1.65, label: 'RUN', bg: '#16a34a', fg: '#ffffff', sideColor: 0x15803d, pinId: 'pv_ac_drive' },
        { x: 0.55, y: 1.65, label: '▲', bg: '#cbd5e1', fg: '#0f172a', sideColor: 0x94a3b8, pinId: 'pv_p1' },
        { x: 0.86, y: 1.65, label: 'MODE', bg: '#cbd5e1', fg: '#0f172a', sideColor: 0x94a3b8, pinId: 'pv_f1' },
        { x: 0.24, y: 1.49, label: 'STOP', bg: '#dc2626', fg: '#ffffff', sideColor: 0xb91c1c, pinId: 'pv_ol' },
        { x: 0.55, y: 1.49, label: '</▼', bg: '#cbd5e1', fg: '#0f172a', sideColor: 0x94a3b8, pinId: 'pv_p2' },
        { x: 0.86, y: 1.49, label: 'ENTER', bg: '#0284c7', fg: '#ffffff', sideColor: 0x0369a1, pinId: 'pv_can_h' },
      ];
      const vfdBtnGeo = trackGeo(new THREE.BoxGeometry(0.25, 0.12, 0.032));
      const vfdBtnCapGeo = trackGeo(new THREE.PlaneGeometry(0.245, 0.116));
      for (const b of tactileButtons) {
        const bMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: b.sideColor,
            roughness: 0.38,
            metalness: 0.12,
          }),
        );
        const bMesh = new THREE.Mesh(vfdBtnGeo, bMat);
        bMesh.position.set(b.x, b.y, kpFrontZ + 0.018);
        bMesh.userData = { pickKind: 'pin', componentId: comp.id, pinId: b.pinId };
        group.add(bMesh);
        interactables.push(bMesh);

        const capTex = trackTex(
          createTagTexture(b.label, b.bg, b.fg, b.bg, maxAniso, 160, 76),
        );
        const capMesh = new THREE.Mesh(
          vfdBtnCapGeo,
          trackMat(new THREE.MeshBasicMaterial({ map: capTex })),
        );
        capMesh.position.set(b.x, b.y, kpFrontZ + 0.036);
        group.add(capMesh);
      }

      // Live Status Indicator LEDs aligned directly beside RUN/FWD/REV and L/A IN/OUT/RUN/ERR
      const segGlowSpecs: Array<{
        pinId: string;
        x: number;
        y: number;
        color: number;
      }> = [
        { pinId: 'pv_ac_drive', x: 0.21, y: 2.02, color: 0x22c55e },
        { pinId: 'pv_p1', x: 0.21, y: 1.96, color: 0xc084fc },
        { pinId: 'pv_f1', x: 0.21, y: 1.9, color: 0x38bdf8 },
        { pinId: 'pv_p2', x: 0.85, y: 1.96, color: 0xf472b6 },
        { pinId: 'pv_ol', x: 0.85, y: 1.88, color: 0xef4444 },
      ];
      for (const sp of segGlowSpecs) {
        const sMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: sp.color,
            emissive: 0x000000,
            emissiveIntensity: 0,
            roughness: 0.2,
          }),
        );
        const sLed = new THREE.Mesh(plcLedGeo, sMat);
        sLed.rotation.x = Math.PI / 2;
        sLed.position.set(sp.x, sp.y, kpFrontZ + 0.016);
        group.add(sLed);
        relayCoilMaterials.set(sp.pinId, sMat);
        ledMeshes.set(sp.pinId, sMat);
      }

      // 3. Authentic Open-Cover Green PCB 3D Internal Components (matching delta_vfd_vj_open_pcb.jpg)
      // Dual-Row Lower-Center Green Phoenix Control Terminal Blocks
      const vfdRow1Block = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.24, 0.16, 0.095)),
        greenPhoenixMat,
      );
      vfdRow1Block.position.set(0.0, -0.64, sz / 2 + 0.044);
      group.add(vfdRow1Block);

      const vfdRow2Block = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.04, 0.16, 0.095)),
        greenPhoenixMat,
      );
      vfdRow2Block.position.set(-0.08, -1.04, sz / 2 + 0.044);
      group.add(vfdRow2Block);

      // Lower-Right 3-Pin Green Relay Terminal Block (RA/RB/RC)
      const vfdRelayBlock = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.16, 0.095)),
        greenPhoenixMat,
      );
      vfdRelayBlock.position.set(0.8, -0.78, sz / 2 + 0.044);
      group.add(vfdRelayBlock);

      // Black OMRON Output Relay above RA/RB/RC
      const vfdOmronRelay = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.22, 0.34, 0.095)),
        blackBarrierMat,
      );
      vfdOmronRelay.position.set(0.8, -0.34, sz / 2 + 0.048);
      group.add(vfdOmronRelay);

      // Silver Metallic USB-B Programming Port above OMRON relay
      const vfdUsbPort = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.18, 0.18, 0.09)),
        dinRailMat,
      );
      vfdUsbPort.position.set(0.86, 0.14, sz / 2 + 0.045);
      group.add(vfdUsbPort);

      // White Rectangular Ceramic Cement Power Resistor (lower-right PCB)
      const ceramicMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf1f5f9,
          roughness: 0.72,
          metalness: 0.04,
        }),
      );
      const vfdCeramicRes = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.54, 0.2, 0.1)),
        ceramicMat,
      );
      vfdCeramicRes.position.set(0.62, -1.26, sz / 2 + 0.052);
      group.add(vfdCeramicRes);

      // Lower-Left Black DB15 Resolver Connector Hood (PG/RES) + Silver Thumbscrews
      const pgHood = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.38, 0.24, 0.105)),
        blackBarrierMat,
      );
      pgHood.position.set(-0.86, -1.24, sz / 2 + 0.052);
      pgHood.userData = { pickKind: 'pin', componentId: comp.id, pinId: 'pv_pg' };
      group.add(pgHood);
      interactables.push(pgHood);

      for (const sxThumb of [-1.02, -0.7]) {
        const thumb = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.09, 10)),
          dinRailMat,
        );
        thumb.rotation.x = Math.PI / 2;
        thumb.position.set(sxThumb, -1.24, sz / 2 + 0.068);
        group.add(thumb);
      }

      // Lower-Left Recessed RFI SWITCH Green/Black Rocker Assembly
      const rfiFrame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.22, 0.26, 0.05)),
        darkMetalMat,
      );
      rfiFrame.position.set(-0.96, -0.68, sz / 2 + 0.025);
      group.add(rfiFrame);

      const rfiToggle = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.16, 0.065)),
        greenPhoenixMat,
      );
      rfiToggle.position.set(-0.96, -0.68, sz / 2 + 0.045);
      group.add(rfiToggle);

      // 3b. Toggleable CLOSED GRAY EXTERIOR FRONT COVER GROUP (vfdCoverGroup)
      // Sits at world Z = 0.86 (local sz/2 + 0.36) so internal green PCB & all control wire leads tuck cleanly behind cover
      const coverW = sx * 0.99;
      const coverH = 4.02;
      const coverCenterY = 0.51;
      const coverFrontZ = sz / 2 + 0.36;

      const coverTex = trackTex(
        createDeltaVfdClosedCoverTexture(coverW, coverH, coverCenterY, maxAniso),
      );
      const coverFrontMesh = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(coverW, coverH)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: coverTex,
            transparent: true,
            alphaTest: 0.5,
            roughness: 0.48,
            metalness: 0.2,
            polygonOffset: true,
            polygonOffsetFactor: -2,
          }),
        ),
      );
      coverFrontMesh.position.set(0, coverCenterY, coverFrontZ);
      coverFrontMesh.userData = { pickKind: 'component', componentId: comp.id };
      vfdCoverGroup.add(coverFrontMesh);

      // Molded Cover Side Skirts so closed cover encloses PCB cleanly from angled 3D views
      const coverSkirtMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x3b4048,
          roughness: 0.48,
          metalness: 0.28,
        }),
      );
      const skirtDepth = 0.36;
      const skirtZ = sz / 2 + skirtDepth / 2;
      const leftSkirt = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.036, coverH, skirtDepth)),
        coverSkirtMat,
      );
      leftSkirt.position.set(-coverW / 2 + 0.018, coverCenterY, skirtZ);
      vfdCoverGroup.add(leftSkirt);

      const rightSkirt = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.036, coverH, skirtDepth)),
        coverSkirtMat,
      );
      rightSkirt.position.set(coverW / 2 - 0.018, coverCenterY, skirtZ);
      vfdCoverGroup.add(rightSkirt);

      const topSkirt = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(coverW, 0.036, skirtDepth)),
        coverSkirtMat,
      );
      topSkirt.position.set(0, coverCenterY + coverH / 2 - 0.018, skirtZ);
      vfdCoverGroup.add(topSkirt);

      const botSkirt = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(coverW, 0.036, skirtDepth)),
        coverSkirtMat,
      );
      botSkirt.position.set(0, coverCenterY - coverH / 2 + 0.018, skirtZ);
      vfdCoverGroup.add(botSkirt);

      // Mid-Right Recessed Sliding Cover Grip Latch (mounted on the exterior front cover)
      const latchBox = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.72, 0.035)),
        darkMetalMat,
      );
      latchBox.position.set(0.72, 0.26, coverFrontZ + 0.018);
      vfdCoverGroup.add(latchBox);
      for (let r = -2; r <= 2; r++) {
        const rib = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.18, 0.022, 0.018)),
          dinRailMat,
        );
        rib.position.set(0.72, 0.26 + r * 0.055, coverFrontZ + 0.038);
        vfdCoverGroup.add(rib);
      }

      group.add(vfdCoverGroup);

      // 4. Below-Chassis Green EMI Ferrite Rings (on 3Ph U/V/W motor output cables)
      const ferriteMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x16a34a,
          roughness: 0.36,
          metalness: 0.14,
        }),
      );
      const motorCableMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1e2430,
          roughness: 0.58,
          metalness: 0.12,
        }),
      );
      const conduitGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.72, 12));
      for (const cx of [-0.08, 0.22, 0.52]) {
        const conduit = new THREE.Mesh(conduitGeo, motorCableMat);
        conduit.position.set(cx, -sy / 2 - 0.36, 0.04);
        conduit.userData = {
          pickKind: 'pin',
          componentId: comp.id,
          pinId: 'pv_uvw',
        };
        group.add(conduit);
        interactables.push(conduit);
      }
      const bigFerrite = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.2, 0.065, 12, 24)),
        ferriteMat,
      );
      bigFerrite.rotation.x = Math.PI / 2 - 0.25;
      bigFerrite.position.set(0.22, -sy / 2 - 0.42, 0.12);
      bigFerrite.userData = {
        pickKind: 'pin',
        componentId: comp.id,
        pinId: 'pv_uvw',
      };
      group.add(bigFerrite);
      interactables.push(bigFerrite);

      const smallFerrite = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.13, 0.045, 10, 20)),
        ferriteMat,
      );
      smallFerrite.rotation.x = Math.PI / 2 + 0.18;
      smallFerrite.position.set(-0.34, -sy / 2 - 0.32, 0.12);
      group.add(smallFerrite);

      // 5. Below-Chassis Ribbed Extruded Aluminum Braking Resistor (B1/B2)
      const resistorBody = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.78, 0.3, 0.34)),
        dinRailMat,
      );
      resistorBody.position.set(0.08, -sy / 2 - 0.88, 0.02);
      resistorBody.userData = {
        pickKind: 'pin',
        componentId: comp.id,
        pinId: 'pv_b1_b2',
      };
      group.add(resistorBody);
      interactables.push(resistorBody);
      for (let f = -4; f <= 4; f++) {
        const rFin = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.78, 0.022, 0.04)),
          darkMetalMat,
        );
        rFin.position.set(0.08, -sy / 2 - 0.88 + f * 0.03, 0.19);
        group.add(rFin);
      }

      // Bottom Heavy Power Barrier Strip Carrier (aligned with y = -2.28 power pins)
      const vfdBotBarrier = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.18, 0.2, 0.16)),
        blackBarrierMat,
      );
      vfdBotBarrier.position.set(0.02, -2.28, sz / 2 - 0.01);
      group.add(vfdBotBarrier);
    } else if (isContactors) {
      // =========================================================================
      // Authentic Twin CJX2-3210 / LT4-D3210 Industrial Heater Contactors (KM1 & KM2)
      // Matching photos 20261203_155332_197b211d.jpg & 20261203_155245_92e3c15c.jpg
      // =========================================================================
      const cjxLightGrayMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xdbe0e6,
          roughness: 0.46,
          metalness: 0.05,
        }),
      );
      const cjxBlackMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x191d24,
          roughness: 0.54,
          metalness: 0.12,
        }),
      );
      const cjxBluePlateMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x1d4ed8,
          roughness: 0.34,
          metalness: 0.1,
        }),
      );
      const cjxWhiteTagMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf1f5f9,
          roughness: 0.42,
          metalness: 0.04,
        }),
      );

      // Center mechanical interlocking bridge between KM1 & KM2
      const interlockSpacer = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.1, 1.38, 0.56)),
        cjxBlackMat,
      );
      interlockSpacer.position.set(0, -0.02, 0.02);
      group.add(interlockSpacer);

      const cjxCenterTex = trackTex(createCjx2CenterTexture('CJX2', '3210', maxAniso));
      const cjxCenterFaceMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: cjxCenterTex,
          roughness: 0.5,
          metalness: 0.08,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      const coilPlateTex = trackTex(
        createTagTexture(
          '220V 50Hz  M5',
          '#1d4ed8',
          '#ffffff',
          '#1e40af',
          maxAniso,
          384,
          96,
        ),
      );
      const coilPlateFaceMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: coilPlateTex,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      const topTermTex = trackTex(
        createTagTexture(
          '1/L1   3/L2   5/L3   13NO',
          '#dce1e7',
          '#111827',
          '#cbd5e1',
          maxAniso,
          512,
          80,
        ),
      );
      const botTermTex = trackTex(
        createTagTexture(
          '2/T1   4/T2   6/T3   14NO',
          '#dce1e7',
          '#111827',
          '#cbd5e1',
          maxAniso,
          512,
          80,
        ),
      );

      const contactorSpecs = [
        { cx: -0.54, pinId: 'km1_a1', tag: 'KM1 · MOULE FIXE ★' },
        { cx: 0.54, pinId: 'km2_a1', tag: 'KM2 · MOULE MOB. ★' },
      ];

      for (const cs of contactorSpecs) {
        // 1. Main Rear Matte-Black Contactor Housing
        const rearBody = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.98, 2.2, 0.48)),
          cjxBlackMat,
        );
        rearBody.position.set(cs.cx, 0.02, -0.05);
        rearBody.castShadow = true;
        rearBody.receiveShadow = true;
        rearBody.userData = { pickKind: 'component', componentId: comp.id };
        group.add(rearBody);
        interactables.push(rearBody);

        // 2. Top Recessed Light-Gray Coil Terrace (A1 / A2 + Prominent Blue 220V 50Hz M5 Nameplate)
        const coilTerrace = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.94, 0.28, 0.34)),
          cjxLightGrayMat,
        );
        coilTerrace.position.set(cs.cx, 1.03, 0.09);
        group.add(coilTerrace);

        // Separate left A1 and right A2 badges so the center stays 100% open for the blue 220V 50Hz M5 nameplate!
        const a1Tex = trackTex(
          createTagTexture('A1', '#d8dde4', '#0f172a', '#cbd5e1', maxAniso, 128, 64),
        );
        const a2Tex = trackTex(
          createTagTexture('A2', '#d8dde4', '#0f172a', '#cbd5e1', maxAniso, 128, 64),
        );
        const a1Strip = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(0.18, 0.1)),
          trackMat(new THREE.MeshBasicMaterial({ map: a1Tex })),
        );
        a1Strip.position.set(cs.cx - 0.31, 1.15, 0.27);
        group.add(a1Strip);
        const a2Strip = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(0.18, 0.1)),
          trackMat(new THREE.MeshBasicMaterial({ map: a2Tex })),
        );
        a2Strip.position.set(cs.cx + 0.31, 1.15, 0.27);
        group.add(a2Strip);

        // Prominent ROYAL BLUE 220V 50Hz / M5 Coil Voltage Nameplate (clearly readable from front & 3/4 view!)
        const blueCoilBox = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.24)),
          cjxBluePlateMat,
        );
        blueCoilBox.position.set(cs.cx, 1.14, 0.16);
        blueCoilBox.userData = { pickKind: 'pin', componentId: comp.id, pinId: cs.pinId };
        group.add(blueCoilBox);
        interactables.push(blueCoilBox);

        const blueCoilFront = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(0.41, 0.16)),
          coilPlateFaceMat,
        );
        blueCoilFront.position.set(cs.cx, 1.14, 0.285);
        group.add(blueCoilFront);
        const blueCoilTop = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(0.41, 0.18)),
          coilPlateFaceMat,
        );
        blueCoilTop.rotation.x = -Math.PI / 2;
        blueCoilTop.position.set(cs.cx, 1.235, 0.16);
        group.add(blueCoilTop);

        // Dark coil barrier fins flanking A1 and A2
        for (const fx of [-0.46, -0.22, 0.22, 0.46]) {
          const cFin = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.032, 0.26, 0.26)),
            cjxBlackMat,
          );
          cFin.position.set(cs.cx + fx, 1.03, 0.16);
          group.add(cFin);
        }

        // 3. Upper Light-Gray Power Terminal Block (1/L1, 3/L2, 5/L3 + stepped-down 13NO)
        const upperMainBlock = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.73, 0.44, 0.28)),
          cjxLightGrayMat,
        );
        upperMainBlock.position.set(cs.cx - 0.11, 0.72, 0.22);
        group.add(upperMainBlock);

        // Stepped-down right 13NO shoulder
        const upperAuxBlock = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.28)),
          cjxLightGrayMat,
        );
        upperAuxBlock.position.set(cs.cx + 0.35, 0.62, 0.22);
        group.add(upperAuxBlock);

        // Crisp silkscreen strip for 1/L1 3/L2 5/L3 13NO
        const topLabelStrip = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(0.94, 0.14)),
          trackMat(new THREE.MeshBasicMaterial({ map: topTermTex })),
        );
        topLabelStrip.position.set(cs.cx, 0.88, 0.365);
        group.add(topLabelStrip);

        // Deep dark inter-phase separator fins on upper power block
        for (const fx of [-0.46, -0.22, 0.0, 0.22, 0.46]) {
          const pFin = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.03, 0.22, 0.14)),
            cjxBlackMat,
          );
          pFin.position.set(cs.cx + fx, 0.96, 0.31);
          group.add(pFin);
        }

        // 4. Center Matte-Black Actuator Housing (CJX2 3210 + "10" + central armature bay)
        const centerActuator = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.98, 0.94, 0.24)),
          cjxBlackMat,
        );
        centerActuator.position.set(cs.cx, -0.02, 0.29);
        centerActuator.castShadow = true;
        centerActuator.userData = { pickKind: 'pin', componentId: comp.id, pinId: cs.pinId };
        group.add(centerActuator);
        interactables.push(centerActuator);

        const centerFace = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(0.96, 0.92)),
          cjxCenterFaceMat,
        );
        centerFace.position.set(cs.cx, -0.02, 0.414);
        centerFace.userData = { pickKind: 'pin', componentId: comp.id, pinId: cs.pinId };
        group.add(centerFace);
        interactables.push(centerFace);

        // Top central molded guide hood above the blue plunger
        const guideHood = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.32, 0.22, 0.09)),
          cjxBlackMat,
        );
        guideHood.position.set(cs.cx - 0.04, 0.2, 0.44);
        group.add(guideHood);

        // 5. ANIMATED 3D BLUE MECHANICAL SLIDING PLUNGER ("لسان الكونتاكتور")
        // Physically pulls deeply INWARD along -Z when coil A1/A2 is energized in simulation!
        const plungerGroup = new THREE.Group();
        const restZ = 0.485;
        const pulledZ = 0.365;
        plungerGroup.position.set(cs.cx, -0.04, restZ);

        const plungerMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x1d4ed8,
            emissive: 0x000000,
            emissiveIntensity: 0,
            roughness: 0.32,
            metalness: 0.14,
          }),
        );
        const plungerClipMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x2563eb,
            emissive: 0x000000,
            emissiveIntensity: 0,
            roughness: 0.28,
            metalness: 0.18,
          }),
        );

        // Main horizontal blue armature bar
        const plungerBar = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.78, 0.22, 0.12)),
          plungerMat,
        );
        plungerBar.userData = { pickKind: 'pin', componentId: comp.id, pinId: cs.pinId };
        plungerGroup.add(plungerBar);
        interactables.push(plungerBar);

        // Iconic central protruding U-shaped auxiliary contact coupler clip
        const clipLeft = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.065, 0.21, 0.12)),
          plungerClipMat,
        );
        clipLeft.position.set(-0.14, -0.02, 0.06);
        plungerGroup.add(clipLeft);

        const clipRight = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.065, 0.21, 0.12)),
          plungerClipMat,
        );
        clipRight.position.set(0.04, -0.02, 0.06);
        plungerGroup.add(clipRight);

        const clipBottom = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.24, 0.055, 0.12)),
          plungerClipMat,
        );
        clipBottom.position.set(-0.05, -0.1, 0.06);
        plungerGroup.add(clipBottom);

        // Right-side tactile test-press ear on blue plunger
        const rightEar = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.085, 0.15, 0.08)),
          plungerClipMat,
        );
        rightEar.position.set(0.26, -0.03, 0.05);
        plungerGroup.add(rightEar);

        group.add(plungerGroup);
        contactorPlungers.set(cs.pinId, {
          group: plungerGroup,
          restZ,
          pulledZ,
          targetZ: restZ,
        });
        relayCoilMaterials.set(cs.pinId, plungerMat);
        ledMeshes.set(cs.pinId, plungerClipMat);

        // 6. Iconic White Snap-On Label Plate underneath Blue Plunger (KM1 / KM2)
        const whiteTag = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.42, 0.15, 0.06)),
          cjxWhiteTagMat,
        );
        whiteTag.position.set(cs.cx - 0.03, -0.34, 0.43);
        group.add(whiteTag);

        const tagTex = trackTex(
          createTagTexture(cs.tag, '#f8fafc', '#0f172a', '#cbd5e1', maxAniso, 256, 72),
        );
        const tagFace = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(0.4, 0.13)),
          trackMat(new THREE.MeshBasicMaterial({ map: tagTex })),
        );
        tagFace.position.set(cs.cx - 0.03, -0.34, 0.464);
        group.add(tagFace);

        // 7. Lower Light-Gray Power Terminal Block (2/T1, 4/T2, 6/T3 + stepped-up 14NO)
        const lowerMainBlock = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.73, 0.44, 0.28)),
          cjxLightGrayMat,
        );
        lowerMainBlock.position.set(cs.cx - 0.11, -0.82, 0.22);
        group.add(lowerMainBlock);

        const lowerAuxBlock = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.28)),
          cjxLightGrayMat,
        );
        lowerAuxBlock.position.set(cs.cx + 0.35, -0.72, 0.22);
        group.add(lowerAuxBlock);

        // Crisp silkscreen strip for 2/T1 4/T2 6/T3 14NO
        const botLabelStrip = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(0.94, 0.14)),
          trackMat(new THREE.MeshBasicMaterial({ map: botTermTex })),
        );
        botLabelStrip.position.set(cs.cx, -0.98, 0.365);
        group.add(botLabelStrip);

        // Lower inter-phase separator tabs
        for (const fx of [-0.46, -0.22, 0.0, 0.22, 0.46]) {
          const pFin = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.03, 0.14, 0.16)),
            cjxBlackMat,
          );
          pFin.position.set(cs.cx + fx, -1.07, 0.24);
          group.add(pFin);
        }
      }
    } else if (isBreakerDpx) {
      // =========================================================================
      // Authentic 3D Legrand DPX³ 160 4-Pole MCCB (40A · 36kA · 400V~)
      // Matching Screenshot_20261203-153104_Chrome_Dev_aeedf8f1.jpg
      // =========================================================================
      const dpxFaceTex = trackTex(createDpx3FaceplateTexture(maxAniso));
      const dpxFaceMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: dpxFaceTex,
          roughness: 0.42,
          metalness: 0.06,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      const dpxFaceplate = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(sx * 0.98, sy * 0.71)),
        dpxFaceMat,
      );
      dpxFaceplate.position.set(0, 0, sz * 0.44 - 0.008);
      dpxFaceplate.userData = { pickKind: 'component', componentId: comp.id };
      group.add(dpxFaceplate);
      interactables.push(dpxFaceplate);

      // 4 Sculpted Top & 4 Sculpted Bottom Phase-Barrier Channels (5 insulating fins each)
      const finXPositions = [-1.06, -0.52, 0.0, 0.52, 1.06];
      const topBottomFinGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.44, 0.62));
      for (const fx of finXPositions) {
        const topFin = new THREE.Mesh(topBottomFinGeo, bodyMaterial);
        topFin.position.set(fx, 1.21, 0.03);
        topFin.castShadow = true;
        group.add(topFin);

        const botFin = new THREE.Mesh(topBottomFinGeo, bodyMaterial);
        botFin.position.set(fx, -1.21, 0.03);
        botFin.castShadow = true;
        group.add(botFin);
      }

      // Recessed dark terminal cavities + silver-plated busbar lug pads inside all 8 channels
      const cavityGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.36, 0.12));
      const lugPadGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.24, 0.06));
      for (const px of [-0.78, -0.26, 0.26, 0.78]) {
        for (const py of [1.18, -1.18]) {
          const cavity = new THREE.Mesh(cavityGeo, darkMetalMat);
          cavity.position.set(px, py, 0.04);
          group.add(cavity);
          const pad = new THREE.Mesh(lugPadGeo, dinRailMat);
          pad.position.set(px, py, 0.14);
          group.add(pad);
        }
      }

      // Subtle Translucent Light-Blue Polycarbonate Center Shield Strip (low opacity so text stays razor sharp!)
      const blueShieldMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x60a5fa,
          roughness: 0.14,
          metalness: 0.06,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
        }),
      );
      const shieldLeft = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.16, 0.88, 0.05)),
        blueShieldMat,
      );
      shieldLeft.position.set(-0.5, -0.02, sz * 0.44 + 0.03);
      group.add(shieldLeft);

      const shieldRight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.66, 0.88, 0.05)),
        blueShieldMat,
      );
      shieldRight.position.set(0.75, -0.02, sz * 0.44 + 0.03);
      group.add(shieldRight);

      // 3D Recessed Thermal Dial (Ir) + Red Push-to-Trip Button
      const dialWheel = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 14)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 })),
      );
      dialWheel.rotation.x = Math.PI / 2;
      dialWheel.position.set(-0.1, -0.28, sz * 0.44 + 0.02);
      group.add(dialWheel);

      const tripBtn = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.045, 12)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 })),
      );
      tripBtn.rotation.x = Math.PI / 2;
      tripBtn.position.set(-0.26, -0.28, sz * 0.44 + 0.022);
      group.add(tripBtn);

      // Sculpted 3D Heavy Black Molded Toggle Rocker Handle (ON / "I" upward position)
      const toggleMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x111827,
          roughness: 0.36,
          metalness: 0.14,
        }),
      );
      const toggleBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.44, 0.08)),
        darkMetalMat,
      );
      toggleBase.position.set(0.3, -0.02, sz * 0.44 + 0.02);
      group.add(toggleBase);

      const toggleLever = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.2, 0.32, 0.24)),
        toggleMat,
      );
      toggleLever.position.set(0.3, 0.06, sz * 0.44 + 0.14);
      toggleLever.rotation.x = -0.34;
      toggleLever.castShadow = true;
      toggleLever.userData = { pickKind: 'component', componentId: comp.id };
      group.add(toggleLever);
      interactables.push(toggleLever);
    } else if (isRepartiteur) {
      // =========================================================================
      // Authentic 3D 4-Pole Stepped Copper Répartiteur 250A/400A (L1, L2, L3, N)
      // Matching 20261203_155306_159d6dea.jpg & Screenshot_20261203-153020_Chrome_Dev_18f0cea2.jpg
      // =========================================================================
      const insulatorMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xadb5c0,
          roughness: 0.56,
          metalness: 0.06,
        }),
      );
      const copperMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xc97b4b,
          roughness: 0.24,
          metalness: 0.9,
        }),
      );
      const boltSteelMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xdbe4ee,
          roughness: 0.22,
          metalness: 0.88,
        }),
      );
      const washerMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          roughness: 0.3,
          metalness: 0.84,
        }),
      );

      // 1. Dual Stepped Light-Gray Glass-Reinforced Insulating Support Towers (Left & Right)
      const stepRows = [
        { code: 'L1', y: 0.72, z: 0.04, mainLeft: true, tagBg: '#7f1d1d', tagFg: '#fecaca' },
        { code: 'L2', y: 0.24, z: 0.14, mainLeft: false, tagBg: '#7c2d12', tagFg: '#fed7aa' },
        { code: 'L3', y: -0.24, z: 0.24, mainLeft: true, tagBg: '#374151', tagFg: '#f1f5f9' },
        { code: 'N', y: -0.72, z: 0.34, mainLeft: false, tagBg: '#1e3a8a', tagFg: '#bfdbfe' },
      ];

      for (const tx of [-0.84, 0.84]) {
        // Wide rear mounting flange foot
        const foot = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.42, 2.08, 0.07)),
          insulatorMat,
        );
        foot.position.set(tx, 0, -sz / 2 + 0.07);
        foot.userData = { pickKind: 'component', componentId: comp.id };
        group.add(foot);
        interactables.push(foot);

        // 4 Stepped Staircase Insulator Piers holding each copper busbar
        for (const r of stepRows) {
          const pierDepth = r.z - (-sz / 2 + 0.07);
          const pier = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.22, 0.28, Math.max(0.14, pierDepth))),
            insulatorMat,
          );
          pier.position.set(tx, r.y, -sz / 2 + 0.07 + pierDepth / 2);
          pier.castShadow = true;
          group.add(pier);

          // Side retaining cheeks cradling the copper bar
          const cheekTop = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.11)),
            insulatorMat,
          );
          cheekTop.position.set(tx, r.y + 0.1, r.z);
          group.add(cheekTop);

          const cheekBot = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.11)),
            insulatorMat,
          );
          cheekBot.position.set(tx, r.y - 0.1, r.z);
          group.add(cheekBot);
        }
      }

      // 2. Four Solid Electrolytic Copper Busbars + 44 Galvanized Hex/Phillips Bolts & Washers
      const copperBarGeo = trackGeo(new THREE.BoxGeometry(2.74, 0.145, 0.085));
      const smallBoltGeo = trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.075, 6));
      const smallWasherGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.018, 12));
      const bigBoltGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.11, 6));
      const bigWasherGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.024, 14));
      const slotLineGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.01, 0.01));

      for (const r of stepRows) {
        const bar = new THREE.Mesh(copperBarGeo, copperMat);
        bar.position.set(0, r.y, r.z);
        bar.castShadow = true;
        bar.receiveShadow = true;
        bar.userData = { pickKind: 'component', componentId: comp.id };
        group.add(bar);
        interactables.push(bar);

        // Alternating oversized Main Incomer Hex Bolt (Left on L1/L3, Right on L2/N — exact match to real photo!)
        const mainX = r.mainLeft ? -1.14 : 1.14;
        const bigWasher = new THREE.Mesh(bigWasherGeo, washerMat);
        bigWasher.rotation.x = Math.PI / 2;
        bigWasher.position.set(mainX, r.y, r.z + 0.052);
        group.add(bigWasher);

        const bigBolt = new THREE.Mesh(bigBoltGeo, boltSteelMat);
        bigBolt.rotation.x = Math.PI / 2;
        bigBolt.position.set(mainX, r.y, r.z + 0.092);
        group.add(bigBolt);

        // 10 evenly spaced galvanized distribution screws + lock washers along each copper bar
        const startX = r.mainLeft ? -0.9 : -1.14;
        for (let b = 0; b < 10; b++) {
          const bx = startX + b * 0.225;
          const washer = new THREE.Mesh(smallWasherGeo, washerMat);
          washer.rotation.x = Math.PI / 2;
          washer.position.set(bx, r.y, r.z + 0.05);
          group.add(washer);

          const bolt = new THREE.Mesh(smallBoltGeo, boltSteelMat);
          bolt.rotation.x = Math.PI / 2;
          bolt.position.set(bx, r.y, r.z + 0.08);
          group.add(bolt);

          const cross1 = new THREE.Mesh(slotLineGeo, darkMetalMat);
          cross1.position.set(bx, r.y, r.z + 0.118);
          group.add(cross1);
        }

        // Crisp color-coded pole end badge (L1, L2, L3, N) right beside each stepped bar
        const poleTagTex = trackTex(
          createTagTexture(r.code, r.tagBg, r.tagFg, '#cbd5e1', maxAniso, 128, 64),
        );
        const poleTag = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(0.28, 0.15)),
          trackMat(new THREE.MeshBasicMaterial({ map: poleTagTex })),
        );
        poleTag.position.set(r.mainLeft ? 1.44 : -1.44, r.y, r.z + 0.04);
        group.add(poleTag);
      }
    } else if (isMachine) {
      // Steel mounting brackets connecting external bottom harness strip cleanly to cabinet base
      for (const bx of [-4.2, 0, 4.2]) {
        const bracket = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.26)),
          frameSteelMat,
        );
        bracket.position.set(bx, sy / 2 + 0.16, -0.04);
        group.add(bracket);
      }
    } else if (isMoldStar) {
      // =========================================================================
      // Sculpted 3D Dual 3-Resistor Star (Étoile ★ / Y) Mold Heating Junction Box
      // Left Bank: KM1 -> Moule Fixe (R1a, R1b, R1c) | Right Bank: KM2 -> Moule Mobile (R2a, R2b, R2c)
      // Each bank wires 380V T1/T2/T3 down through 3 cylindrical cartridge resistors into a
      // solid electrolytic copper horizontal Star Neutral Bridge Bar (★ Point Étoile)!
      // =========================================================================
      for (const bx of [-0.95, 0.95]) {
        const bracket = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.2, 0.34, 0.24)),
          frameSteelMat,
        );
        bracket.position.set(bx, sy / 2 + 0.16, -0.04);
        group.add(bracket);
      }

      const starCopperMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd97736,
          roughness: 0.24,
          metalness: 0.9,
        }),
      );
      const resistorTubeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xea580c,
          emissive: 0xc2410c,
          emissiveIntensity: 0.42,
          roughness: 0.3,
          metalness: 0.58,
        }),
      );
      const ceramicInsulMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.52,
          metalness: 0.06,
        }),
      );
      const resistorCylGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.46, 16));
      const ceramicCapGeo = trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.065, 16));
      const starBoltGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.075, 6));

      const starBanks = [
        { xs: [-0.87, -0.65, -0.43], centerX: -0.65 },
        { xs: [0.21, 0.43, 0.65], centerX: 0.43 },
      ];

      for (const bank of starBanks) {
        // 3 vertical 3D cylindrical heating resistors connected to T1, T2, T3
        for (const rx of bank.xs) {
          const tube = new THREE.Mesh(resistorCylGeo, resistorTubeMat);
          tube.position.set(rx, 0.06, sz / 2 + 0.085);
          tube.userData = { pickKind: 'component', componentId: comp.id };
          group.add(tube);
          interactables.push(tube);

          // Upper & lower white steatite ceramic thermal insulators
          for (const cy of [0.3, -0.18]) {
            const cap = new THREE.Mesh(ceramicCapGeo, ceramicInsulMat);
            cap.position.set(rx, cy, sz / 2 + 0.085);
            group.add(cap);
          }

          // Vertical copper phase feeder bar from top terminal down to resistor
          const topLead = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.042, 0.36, 0.03)),
            starCopperMat,
          );
          topLead.position.set(rx, 0.5, sz / 2 + 0.055);
          group.add(topLead);

          // Hex nut fastening resistor bottom leg to the common Star neutral busbar
          const nut = new THREE.Mesh(starBoltGeo, dinRailMat);
          nut.rotation.x = Math.PI / 2;
          nut.position.set(rx, -0.27, sz / 2 + 0.115);
          group.add(nut);
        }

        // Solid horizontal copper Star (★ Étoile) neutral tie-bar shorting all 3 resistor far ends together!
        const starBridge = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.62, 0.09, 0.055)),
          starCopperMat,
        );
        starBridge.position.set(bank.centerX, -0.27, sz / 2 + 0.078);
        starBridge.userData = { pickKind: 'component', componentId: comp.id };
        group.add(starBridge);
        interactables.push(starBridge);
      }
    }

    // --- 6. Interactive 3D Terminal Pins, Screws & Precision Status LEDs ---
    const glandCollarGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.074, 0.12, 12));
    const lrsDividerGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.16, 0.19));
    const cjxWellGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.04, 14));
    const cjxScrewGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.055, 12));
    const dpxLugScrewGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.09, 6));
    const repInScrewGeo = trackGeo(new THREE.CylinderGeometry(0.064, 0.064, 0.06, 6));
    const repOutScrewGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.055, 6));

    for (const pin of comp.pins) {
      const [ox, oy, oz] = pin.offset;
      const isPlcBarrier = isPlc && (pin.side === 'left' || pin.side === 'right');
      const isPlcHeader = isPlc && (pin.side === 'top' || pin.side === 'bottom');
      const isPlcTc = isPlc && pin.type === 'THERMOCOUPLE';
      const isPlcBotRight = isPlc && pin.side === 'bottom' && ox > 0.4;
      const isCompactHeader = isPlcHeader || isEk || isVfd || isLrs;
      const isPackWired = pin.wiringScope === 'CABINET_PACK';

      if (isPlcBarrier) {
        const div = new THREE.Mesh(plcBarrierDivGeo, blackBarrierMat);
        div.position.set(ox, oy + 0.036, oz + 0.025);
        group.add(div);
      } else if (isPlcHeader) {
        const miniGeo =
          isPlcTc || isPlcBotRight ? plcTcMiniGeo : plcGreenMiniGeo;
        const hMesh = new THREE.Mesh(miniGeo, greenPhoenixMat);
        hMesh.position.set(ox, oy, oz - 0.04);
        group.add(hMesh);
      } else if (isLrs) {
        // Authentic black barrier cell divider between each of the 9 bottom LRS-350-24 screws
        const div = new THREE.Mesh(lrsDividerGeo, darkMetalMat);
        div.position.set(ox - 0.09, oy, oz - 0.02);
        group.add(div);
      } else if (isEk) {
        const ekPlug = new THREE.Mesh(plcGreenMiniGeo, greenPhoenixMat);
        ekPlug.position.set(ox, oy, oz - 0.04);
        group.add(ekPlug);
      } else if (isVfd) {
        const isPowerBarPin = oy < -2.0;
        const isDb15Pin = pin.id === 'pv_pg';
        if (!isDb15Pin) {
          const vfdTerm = new THREE.Mesh(
            isPowerBarPin ? plcGreenWideGeo : plcGreenMiniGeo,
            isPowerBarPin ? blackBarrierMat : greenPhoenixMat,
          );
          vfdTerm.position.set(ox, oy, oz - 0.02);
          group.add(vfdTerm);
        }
      } else if (isContactors) {
        // Deep dark recessed circular screw well matching real CJX2-3210 terminal ports
        const well = new THREE.Mesh(cjxWellGeo, darkMetalMat);
        well.rotation.x = Math.PI / 2;
        well.position.set(ox, oy, oz + 0.005);
        group.add(well);
      } else if (isBreakerDpx || isRepartiteur) {
        // Channels & copper busbar bolts already sculpted directly in Section 5 above
      } else if (isMachine || isMoldStar) {
        // Metallic PG cable-gland collar along the top of the external BILLION harness & Mold Star box
        const gland = new THREE.Mesh(glandCollarGeo, dinRailMat);
        gland.position.set(ox, oy + 0.03, oz - 0.06);
        group.add(gland);
      } else {
        const housing = new THREE.Mesh(stdHousingGeo, blackBarrierMat);
        housing.position.set(ox, oy, oz - 0.05);
        group.add(housing);
      }

      const accentHex = getPinAccentColor(pin);
      const screwColor =
        isContactors || isBreakerDpx || isRepartiteur
          ? isPackWired
            ? accentHex
            : 0xdbe4ef
          : isCustomFaceplate && !isPackWired
            ? 0xdbe4ef
            : accentHex;

      const pinMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: screwColor,
          roughness: isCustomFaceplate && !isPackWired ? 0.24 : 0.25,
          metalness: isCustomFaceplate && !isPackWired ? 0.84 : 0.72,
          emissive: new THREE.Color(0x000000),
          emissiveIntensity: 0,
        }),
      );

      const screwGeo = isContactors
        ? cjxScrewGeo
        : isBreakerDpx
          ? dpxLugScrewGeo
          : isRepartiteur
            ? pin.id.endsWith('_in')
              ? repInScrewGeo
              : repOutScrewGeo
            : isPlcBarrier || isPlcTc || isPlcBotRight
              ? plcBarrierScrewGeo
              : isCompactHeader
                ? plcHeaderScrewGeo
                : stdScrewGeo;
      const hitGeo =
        isContactors
          ? plcHeaderHitGeo
          : isPlcBarrier || isPlcTc || isPlcBotRight
            ? plcBarrierHitGeo
            : isCompactHeader
              ? plcHeaderHitGeo
              : stdPinHitGeo;

      const pinMesh = new THREE.Mesh(screwGeo, pinMat);
      pinMesh.rotation.x = Math.PI / 2;
      pinMesh.position.set(
        ox,
        oy,
        isPlcBarrier
          ? oz + 0.052
          : isContactors
            ? oz + 0.018
            : isRepartiteur
              ? oz + 0.012
              : oz + 0.035,
      );
      pinMesh.userData = {
        pickKind: 'pin',
        componentId: comp.id,
        pinId: pin.id,
      };
      group.add(pinMesh);

      const pinHit = new THREE.Mesh(hitGeo, pinHitMat);
      pinHit.position.set(
        ox,
        oy,
        isPlcBarrier
          ? oz + 0.058
          : isContactors
            ? oz + 0.025
            : isRepartiteur
              ? oz + 0.02
              : oz + 0.042,
      );
      pinHit.userData = {
        pickKind: 'pin',
        componentId: comp.id,
        pinId: pin.id,
      };
      group.add(pinHit);
      interactables.push(pinHit);

      // Adjacent Pin Status LED (strictly matching real hardware: ONLY X00–X37, Y00–Y32, +P1/+F1/+P2 on MC600AM; X10–X00 on EK112T)
      const pLedMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: isEk && pin.code === 'X10' ? 0xef4444 : 0x334155,
          emissive: isEk && pin.code === 'X10' ? 0xef4444 : 0x000000,
          emissiveIntensity: isEk && pin.code === 'X10' ? 0.55 : 0,
          roughness: 0.22,
        }),
      );

      if (isPlc) {
        const hasPhysicalLed =
          isPlcBarrier &&
          (pin.type === 'IN_NPN' ||
            pin.type === 'OUT_24V' ||
            (pin.type === 'PROP_DAC' && pin.code.startsWith('+')));
        if (hasPhysicalLed) {
          const pLed = new THREE.Mesh(plcLedGeo, pLedMat);
          pLed.rotation.x = Math.PI / 2;
          pLed.scale.set(1.55, 1.4, 1.55);
          pLed.position.set(
            pin.side === 'left' ? -1.36 : 1.36,
            oy,
            sz / 2 + 0.028,
          );
          group.add(pLed);
        }
      } else if (isEk) {
        if (pin.side === 'bottom' && pin.code !== '+YCOM') {
          const pLed = new THREE.Mesh(ekLedGeo, pLedMat);
          pLed.position.set(ox, -0.42, sz / 2 + 0.022);
          group.add(pLed);
        }
      } else if (isVfd) {
        const pLed = new THREE.Mesh(plcLedGeo, pLedMat);
        pLed.rotation.x = Math.PI / 2;
        pLed.position.set(
          ox,
          oy < -2.0 ? oy + 0.13 : oy + 0.105,
          sz / 2 + 0.055,
        );
        group.add(pLed);
      } else if (isMachine) {
        const pLed = new THREE.Mesh(plcLedGeo, pLedMat);
        pLed.rotation.x = Math.PI / 2;
        pLed.position.set(ox, 0.16, sz / 2 + 0.024);
        group.add(pLed);
      }

      const worldTuple = getPinWorldPosition(comp, pin);
      const worldPos = new THREE.Vector3(
        worldTuple[0],
        worldTuple[1],
        worldTuple[2],
      );

      pinHandles.set(makePinKey(comp.id, pin.id), {
        componentId: comp.id,
        pin,
        mesh: pinMesh,
        material: pinMat,
        ledMaterial: pLedMat,
        worldPos,
      });
    }

    cabinetGroup.add(group);
    componentHandles.set(comp.id, {
      component: comp,
      group,
      bodyMaterial,
      accentMaterial,
      ledMeshes,
      relayCoilMaterials,
      contactorPlungers,
    });
  }

  cabinetGroup.add(pinLabelsGroup);

  const dispose = () => {
    for (const g of disposableGeometries) g.dispose();
    for (const m of disposableMaterials) m.dispose();
    for (const t of disposableTextures) t.dispose();
    componentHandles.clear();
    pinHandles.clear();
    interactables.length = 0;
  };

  return {
    cabinetGroup,
    ductsGroup,
    emcZoneGroup,
    pinLabelsGroup,
    vfdCoverGroup,
    componentHandles,
    pinHandles,
    interactables,
    dispose,
  };
}
