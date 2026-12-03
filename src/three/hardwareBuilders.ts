import * as THREE from 'three';
import {
  CabinetComponent,
  CabinetPin,
  CabinetSchema,
  getPinWorldPosition,
} from '../data/cabinetSchema';

export interface ComponentVisualHandle {
  component: CabinetComponent;
  group: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
  accentMaterial: THREE.MeshStandardMaterial;
  ledMeshes: Map<string, THREE.MeshStandardMaterial>;
  relayCoilMaterials: Map<string, THREE.MeshStandardMaterial>;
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
  tex.repeat.set(5, 3);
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

  // 2. TOP-LEFT 14-PIN TABLE (01 REF+ .. 14 10VG: RULER / PRESSURE / DAC)
  const topLeftCodes = [
    { num: '01', text: 'REF+', dark: true },
    { num: '02', text: 'AD1', dark: false },
    { num: '03', text: 'AD2', dark: false },
    { num: '04', text: 'AD3', dark: false },
    { num: '05', text: 'AD4', dark: false },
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
  const tlMidV = toV(1.52);
  const tlBotV = toV(1.42);
  const tlStartX = -1.56 - cellStepX / 2;

  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  topLeftCodes.forEach((cell, idx) => {
    const cx = toU(-1.56 + idx * cellStepX);
    const x0 = toU(tlStartX + idx * cellStepX);
    const cw = toW(cellStepX);
    const numH = 38;

    // Number sub-box
    ctx.strokeRect(x0, tlTopV, cw, numH);
    ctx.fillStyle = ink;
    ctx.font = 'bold 21px "IBM Plex Mono", monospace';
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

    // Vertical rotated text matching photo
    ctx.save();
    ctx.translate(cx, labelY + labelH / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = cell.dark ? '#f5e7ce' : ink;
    ctx.font = 'bold 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cell.text, 0, 0);
    ctx.restore();
  });

  // Group footers: RULER (01..08), PRESSURE (09..11), DAC (12..14)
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
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x0 + w / 2, (tlMidV + tlBotV) / 2 + 1);
  };
  drawHeaderFooter(0, 8, 'RULER');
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

  // Render every X00..X37 row aligned 1:1 with its 3D pin offset!
  for (const pin of comp.pins) {
    if (pin.side !== 'left') continue;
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
    const cy = toV(pin.offset[1]);

    if (pin.type === 'PROP_DAC') {
      // Proportional coil schematic +P1/-, +F1/-, +P2/-
      ctx.fillStyle = ink;
      ctx.font = 'bold 27px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${pin.code}`, toU(1.06), cy + 2);

      // LED socket circle at lx = +1.36
      ctx.fillStyle = '#2c251d';
      ctx.beginPath();
      ctx.arc(toU(1.36), cy + 2, 11, 0, Math.PI * 2);
      ctx.fill();

      // Polarity '+' & '-' blocks matching photo
      ctx.fillStyle = ink;
      ctx.fillRect(toU(1.47), cy - 30, 30, 22);
      ctx.fillRect(toU(1.47), cy - 2, 30, 22);
      ctx.fillStyle = '#f5e7ce';
      ctx.font = 'bold 20px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('-', toU(1.47) + 15, cy - 18);
      ctx.fillText('+', toU(1.47) + 15, cy + 10);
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

  // 9. BOTTOM-LEFT THERMOCOUPLES K0–K5 (+/-) ALIGNED WITH PINS
  const kPins = comp.pins.filter((p) => p.type === 'THERMOCOUPLE');
  const kTopV = toV(-1.46);
  const kBotV = toV(-1.76);
  const kBoxW = toW(0.22);
  kPins.forEach((kp) => {
    const cx = toU(kp.offset[0]);
    const x0 = cx - kBoxW / 2;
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
    ctx.fillText(kp.code, 0, 0);
    ctx.restore();

    // Thermocouple V-junction schematic lines
    ctx.beginPath();
    ctx.moveTo(x0 + kBoxW * 0.26, kBotV - 36);
    ctx.lineTo(cx, kTopV + 78);
    ctx.lineTo(x0 + kBoxW * 0.74, kBotV - 36);
    ctx.stroke();

    // Polarity [+] (outline) and [-] (filled)
    const sqS = 26;
    ctx.strokeRect(x0 + 10, kBotV - sqS - 8, sqS, sqS);
    ctx.fillStyle = ink;
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', x0 + 10 + sqS / 2, kBotV - sqS / 2 - 7);

    ctx.fillRect(x0 + kBoxW - sqS - 10, kBotV - sqS - 8, sqS, sqS);
    ctx.fillStyle = '#f5e7ce';
    ctx.fillText('-', x0 + kBoxW - sqS / 2 - 10, kBotV - sqS / 2 - 7);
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
 * High-resolution 1024x2048 silkscreen faceplate texture for the real
 * DELTA VFD-VJ Hybrid Servo Controller (油電伺服控制器, matching delta_vfd_vj_real.jpg 1:1).
 * Includes authentic DELTA logo, digital keypad with glowing red 7-segment "0" display,
 * L/A IN·OUT / RUN / ERR status legend, VFD-VJ silver nameplate with hydraulic wave emblem,
 * yellow-triangle WARNING safety block, and aligned edge terminal codes for all 16 pins.
 */
function createDeltaVfdFaceplateTexture(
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

  // 1. Matte Dark-Charcoal Powder-Coated Steel Chassis Front Panel
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#555b65');
  bg.addColorStop(0.45, '#464c55');
  bg.addColorStop(1, '#373c44');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal brushed/powder-coat micro-grain
  for (let y = 0; y < H; y += 4) {
    ctx.fillStyle =
      y % 8 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(0, y, W, 2);
  }

  // Outer panel seam & upper/lower cover split line
  ctx.strokeStyle = '#252930';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, W - 12, H - 12);

  // Subtle horizontal cover parting line at mid-panel
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(toU(-0.72), toV(0.76));
  ctx.lineTo(W - 14, toV(0.76));
  ctx.stroke();

  // Corner mounting screws (top-right & bottom-right matching photo)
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
  drawChassisScrew(1.06, 2.38);
  drawChassisScrew(1.06, -2.02);

  // 2. TOP-LEFT AUTHENTIC "DELTA" LOGO (white triangle + stylized inner curl + DELTA wordmark)
  const logoTriX = toU(-0.62);
  const logoTriY = toV(1.78);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(logoTriX, logoTriY - 34);
  ctx.lineTo(logoTriX + 38, logoTriY + 28);
  ctx.lineTo(logoTriX - 38, logoTriY + 28);
  ctx.closePath();
  ctx.fill();
  // Inner dark cutout triangle swirl (DELTA emblem)
  ctx.fillStyle = '#474d56';
  ctx.beginPath();
  ctx.arc(logoTriX - 2, logoTriY + 10, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(logoTriX - 6, logoTriY + 11, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 44px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('DELTA', logoTriX + 46, logoTriY + 10);

  // 3. TOP-RIGHT DIGITAL KEYPAD BEZEL (matching photo's red 7-seg "0" + LEDs + 6 button wells)
  const kpX = toU(0.02);
  const kpY = toV(2.14);
  const kpW = toW(1.06);
  const kpH = toH(0.76);

  // Outer recessed dark frame + cyan lower pinstripe
  ctx.fillStyle = '#181c22';
  ctx.fillRect(kpX, kpY, kpW, kpH);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(kpX + 4, kpY + 4, kpW - 8, kpH - 8);

  // 7-Segment LED Display Window
  const dispX = kpX + 18;
  const dispY = kpY + 18;
  const dispW = kpW - 36;
  const dispH = 104;
  ctx.fillStyle = '#110a0c';
  ctx.fillRect(dispX, dispY, dispW, dispH);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(dispX, dispY, dispW, dispH);

  // Left LED labels (RUN / FWD / REV)
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('RUN', dispX + 10, dispY + 26);
  ctx.fillText('FWD', dispX + 10, dispY + 52);
  ctx.fillText('REV', dispX + 10, dispY + 78);

  // Dim ghost 8888 segments + bright glowing red "0" matching photo
  ctx.font = 'bold 74px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
  ctx.fillText('8888', dispX + 245, dispY + 58);
  ctx.fillStyle = '#ff2a3c';
  ctx.shadowColor = '#ff1e30';
  ctx.shadowBlur = 16;
  ctx.fillText('0', dispX + 245, dispY + 58);
  ctx.shadowBlur = 0;

  // STOP indicator + servo mode emblem
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 15px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STOP', dispX + 278, dispY + 32);

  // Right CAN / Servo status legend (L/A IN, L/A OUT, RUN, ERR)
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('L/A IN', dispX + 332, dispY + 20);
  ctx.fillText('L/A OUT', dispX + 332, dispY + 42);
  ctx.fillText('RUN', dispX + 332, dispY + 64);
  ctx.fillText('ERR', dispX + 332, dispY + 86);

  // Printed key legends beneath 3D raised buttons (keeps crisp text even at grazing angles)
  const btnCols = [
    { top: 'RUN', bot: 'STOP', topBg: '#16a34a', botBg: '#dc2626', topFg: '#fff', botFg: '#fff' },
    { top: '▲', bot: '</▼', topBg: '#cbd5e1', botBg: '#cbd5e1', topFg: '#111827', botFg: '#111827' },
    { top: 'MODE', bot: 'ENTER', topBg: '#cbd5e1', botBg: '#0284c7', topFg: '#111827', botFg: '#fff' },
  ];
  const btnW = (dispW - 24) / 3;
  const btnH = 56;
  const row1Y = dispY + dispH + 22;
  const row2Y = row1Y + btnH + 16;
  btnCols.forEach((col, i) => {
    const bx = dispX + i * (btnW + 12);
    ctx.fillStyle = col.topBg;
    ctx.fillRect(bx, row1Y, btnW, btnH);
    ctx.fillStyle = col.topFg;
    ctx.font = 'bold 26px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(col.top, bx + btnW / 2, row1Y + btnH / 2 + 1);

    ctx.fillStyle = col.botBg;
    ctx.fillRect(bx, row2Y, btnW, btnH);
    ctx.fillStyle = col.botFg;
    ctx.font = 'bold 24px "IBM Plex Mono", monospace';
    ctx.fillText(col.bot, bx + btnW / 2, row2Y + btnH / 2 + 1);
  });

  // 4. LOWER-RIGHT SILVER "VFD-VJ / HYBRID SERVO CONTROLLER / 油電伺服控制器" NAMEPLATE
  const npX = toU(0.08);
  const npY = toV(-0.46);
  const npW = toW(0.98);
  const npH = toH(0.72);

  // Rounded silver brushed aluminum badge
  ctx.fillStyle = '#dde3ea';
  ctx.beginPath();
  ctx.roundRect(npX, npY, npW, npH, 24);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Black top pill "VFD-VJ"
  ctx.fillStyle = '#14171d';
  ctx.beginPath();
  ctx.roundRect(npX + 18, npY + 18, npW - 36, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 40px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VFD-VJ', npX + npW / 2, npY + 47);

  // HYBRID SERVO CONTROLLER
  ctx.fillStyle = '#111827';
  ctx.font = '800 28px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HYBRID SERVO', npX + 24, npY + 106);
  ctx.fillText('CONTROLLER', npX + 24, npY + 138);

  // Horizontal black rule
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(npX + 20, npY + 166);
  ctx.lineTo(npX + npW - 20, npY + 166);
  ctx.stroke();

  // Traditional Chinese title "油電伺服 / 控制器" + Hydraulic Wave Circle Icon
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
  // White hydraulic fluid wave lines inside emblem
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  for (let w = -1; w <= 1; w++) {
    ctx.beginPath();
    ctx.moveTo(iconCx - 28, iconCy + w * 14);
    ctx.lineTo(iconCx + 28, iconCy + w * 14);
    ctx.stroke();
  }

  // 5. LOWER-LEFT AUTHENTIC YELLOW-TRIANGLE "⚠ WARNING ⚠" SAFETY BLOCK
  const wnX = toU(-0.62);
  const wnY = toV(-1.42);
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
  drawWarnTri(wnX + 24, wnY);
  drawWarnTri(wnX + 296, wnY);

  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 28px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WARNING', wnX + 160, wnY + 2);

  const warnLines = [
    '• Read user manual before operation.',
    '• Risk of electric shock. Wait 10 min',
    '  after removing power before servicing.',
    '• Do NOT connect AC power to output',
    '  terminals U/T1, V/T2 and W/T3.',
    '• Use proper grounding (<4Ω PE).',
  ];
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'left';
  warnLines.forEach((line, idx) => {
    ctx.fillText(line, wnX + 4, wnY + 38 + idx * 26);
  });

  // 6. LEFT CONTROL & SERVO TERMINAL SILKSCREEN STRIP (10 pins aligned 1:1)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(toU(-1.18), toV(2.14), toW(0.52), toH(4.36));
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(toU(-1.18), toV(2.14), toW(0.52), toH(4.36));

  for (const pin of comp.pins) {
    if (pin.side !== 'left') continue;
    const cy = toV(pin.offset[1]);
    const isPack = pin.wiringScope === 'CABINET_PACK';
    ctx.fillStyle = isPack ? '#fde047' : '#cbd5e1';
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(pin.code, toU(-1.02), cy + 1);
  }

  // 7. BOTTOM 380V POWER & MOTOR TERMINAL BAR SILKSCREEN (6 pins aligned 1:1)
  const bBarY = toV(-2.22);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(toU(-1.12), bBarY, toW(2.26), toH(0.32));
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(toU(-1.12), bBarY, toW(2.26), toH(0.32));

  for (const pin of comp.pins) {
    if (pin.side !== 'bottom') continue;
    const cx = toU(pin.offset[0]);
    ctx.fillStyle =
      pin.code === 'PE ⏚'
        ? '#4ade80'
        : pin.code === 'U/V/W' || pin.code === 'B1/B2'
          ? '#fb7185'
          : '#facc15';
    ctx.font = 'bold 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pin.code, cx, toV(-2.33));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates crisp silkscreen industrial faceplate textures for PW350 and Field I/O.
 */
function createUnitFaceplateTexture(
  comp: CabinetComponent,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  if (comp.hardwareKind === 'PSU') {
    ctx.fillStyle = '#1b2432';
    ctx.fillRect(0, 0, 768, 768);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 5;
    ctx.strokeRect(18, 18, 732, 732);

    // Top ventilated aluminum slots
    ctx.fillStyle = '#0d131d';
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 7; col++) {
        ctx.fillRect(54 + col * 96, 46 + row * 28, 66, 14);
      }
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 64px "IBM Plex Mono", monospace';
    ctx.fillText('PW350', 384, 212);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillText('350W · 24V DC PACK', 384, 254);

    // Clean inner center spec area (leaves generous clearance for left/right silkscreen pin legends)
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(216, 290, 336, 286);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 21px "IBM Plex Mono", monospace';
    ctx.fillText('180–260V AC', 384, 344);
    ctx.fillStyle = '#facc15';
    ctx.fillText('24V DC · 14.6A', 384, 404);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('YE +24V / GY 0V', 384, 464);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('AUX: HMI OUT', 384, 524);

    // Aligned left/right silkscreen pin codes (replaces overlapping floating tags)
    const pwFaceH = comp.size[1] * 0.94;
    for (const pin of comp.pins) {
      const py = (0.5 - pin.offset[1] / pwFaceH) * 768;
      if (pin.side === 'left') {
        ctx.fillStyle = pin.code === 'FG ⏚' ? '#4ade80' : '#fca5a5';
        ctx.font = 'bold 26px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(pin.code, 108, py);
      } else {
        ctx.fillStyle =
          pin.code === '+24V YE'
            ? '#facc15'
            : pin.code === '24VG GY'
              ? '#cbd5e1'
              : '#38bdf8';
        ctx.font = 'bold 24px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(pin.code, 660, py);
      }
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 24px "IBM Plex Mono", monospace';
    ctx.fillText('DC OK · V-ADJ', 384, 650);
    ctx.textAlign = 'left';
  } else {
    ctx.fillStyle = '#222e3e';
    ctx.fillRect(0, 0, 768, 768);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 5;
    ctx.strokeRect(20, 20, 728, 728);

    ctx.fillStyle = '#fb923c';
    ctx.font = 'bold 42px "IBM Plex Mono", monospace';
    ctx.fillText('FIELD I/O', 42, 78);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText('LS1–LS4 · RPM · TC', 42, 114);

    const stripes = [
      { color: '#ef4444', y: 164 },
      { color: '#94a3b8', y: 236 },
      { color: '#eab308', y: 308 },
      { color: '#fde047', y: 380 },
      { color: '#ca8a04', y: 452 },
      { color: '#f97316', y: 524 },
      { color: '#06b6d4', y: 596 },
      { color: '#fbbf24', y: 668 },
    ];
    for (const s of stripes) {
      ctx.fillStyle = s.color;
      ctx.fillRect(42, s.y - 14, 20, 32);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(42, s.y + 26);
      ctx.lineTo(720, s.y + 26);
      ctx.stroke();
    }
  }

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

  const plateCx = 0.05;
  const plateCy = 0.08;
  const plateW = 13.0;
  const plateH = 8.3;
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
      'BILLION H 485/140 · MC600AM (89-PIN) + EK112T (28-PIN) + DELTA VFD-VJ · 18.5kW',
      '#0f172a',
      '#f8fafc',
      '#facc15',
      maxAniso,
      1024,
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
    trackGeo(new THREE.PlaneGeometry(6.6, 0.36)),
    nameplateMat,
  );
  nameplateMesh.position.set(plateCx, plateCy + plateH / 2 + wallThick / 2, 0.93);
  cabinetGroup.add(nameplateMesh);

  // Horizontal DIN mounting rails
  const dinRailYPositions = [1.85, -1.35, -2.25];
  const dinRailGeo = trackGeo(new THREE.BoxGeometry(12.0, 0.14, 0.06));
  const dinFlangeGeo = trackGeo(new THREE.BoxGeometry(12.0, 0.24, 0.02));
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
    trackGeo(new THREE.PlaneGeometry(16.6, 5.8)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    ),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(plateCx, plateCy - plateH / 2 - 0.18, 0.35);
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
    trackGeo(new THREE.PlaneGeometry(8.55, 7.55)),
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
  weakZonePlate.position.set(-1.82, 0.08, -0.01);
  emcZoneGroup.add(weakZonePlate);

  const strongZonePlate = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.55, 7.55)),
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
  strongZonePlate.position.set(4.48, 0.08, -0.01);
  emcZoneGroup.add(strongZonePlate);

  const weakBannerTex = trackTex(
    createTagTexture(
      'EBB ELECTRICITY SECTION · 24V DC CONTROL (PW350 / MC600AM / EK112T)',
      '#0b2036',
      '#7dd3fc',
      '#0284c7',
      maxAniso,
      896,
      48,
    ),
  );
  const weakBanner = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(6.5, 0.27)),
    trackMat(new THREE.MeshBasicMaterial({ map: weakBannerTex })),
  );
  weakBanner.position.set(-1.85, 3.96, 0.06);
  emcZoneGroup.add(weakBanner);

  const strongBannerTex = trackTex(
    createTagTexture(
      'STRONG ELECTRICITY · DELTA VFD-VJ 380V SERVO',
      '#31101c',
      '#fda4af',
      '#f43f5e',
      maxAniso,
      640,
      48,
    ),
  );
  const strongBanner = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.35, 0.27)),
    trackMat(new THREE.MeshBasicMaterial({ map: strongBannerTex })),
  );
  strongBanner.position.set(4.5, 3.96, 0.06);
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
  const stdLedGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10));
  const stdHousingGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.18, 0.15));

  // Precision compact geometries for the 89-terminal PORCHESON MC600AM
  const plcBarrierScrewGeo = trackGeo(
    new THREE.CylinderGeometry(0.025, 0.025, 0.065, 10),
  );
  const plcHeaderScrewGeo = trackGeo(
    new THREE.CylinderGeometry(0.031, 0.031, 0.07, 10),
  );
  const plcBarrierHitGeo = trackGeo(new THREE.SphereGeometry(0.036, 8, 6));
  const plcHeaderHitGeo = trackGeo(new THREE.SphereGeometry(0.052, 8, 6));
  const plcLedGeo = trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.035, 10));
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
    const isPlc = comp.hardwareKind === 'PLC';
    const isEk = comp.hardwareKind === 'EK112T';
    const isVfd = comp.hardwareKind === 'STRONG_POWER';
    const isCustomFaceplate = isPlc || isEk || isVfd;

    const bodyMaterial = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(comp.color),
        roughness: isPlc ? 0.34 : isVfd ? 0.46 : 0.54,
        metalness: isPlc ? 0.66 : isVfd ? 0.48 : 0.36,
      }),
    );
    const accentMaterial = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(comp.accent),
        roughness: 0.32,
        metalness: 0.52,
      }),
    );

    // Part 1: Main Chassis Body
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

    // Part 3: Top Accent Strip (only on generic PSU/Field blocks so custom faceplates stay clean)
    if (!isCustomFaceplate) {
      const accentStrip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sx - 0.1, 0.06, 0.04)),
        accentMaterial,
      );
      accentStrip.position.set(0, sy / 2 - 0.045, sz / 2 + 0.01);
      group.add(accentStrip);
    }

    // Part 4: Procedural Silkscreen Front Faceplate
    const faceW = isCustomFaceplate ? sx * 0.985 : sx * 0.9;
    const faceH = isCustomFaceplate ? sy * 0.985 : sy * 0.92;
    const faceTex = trackTex(
      isPlc
        ? createMc600FaceplateTexture(comp, faceW, faceH, maxAniso)
        : isEk
          ? createEk112tFaceplateTexture(comp, faceW, faceH, maxAniso)
          : isVfd
            ? createDeltaVfdFaceplateTexture(comp, faceW, faceH, maxAniso)
            : createUnitFaceplateTexture(comp, maxAniso),
    );
    const faceMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: faceTex,
        roughness: isPlc ? 0.38 : isVfd ? 0.42 : 0.48,
        metalness: isPlc ? 0.28 : isVfd ? 0.22 : 0.1,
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

    // Part 5: Rear DIN Rail Mounting Clips
    for (const clipX of [-sx * 0.32, sx * 0.32]) {
      const clip = new THREE.Mesh(dinClipGeo, dinRailMat);
      clip.position.set(clipX, 0, -sz / 2 - 0.04);
      group.add(clip);
    }

    const ledMeshes = new Map<string, THREE.MeshStandardMaterial>();
    const relayCoilMaterials = new Map<string, THREE.MeshStandardMaterial>();

    // Hardware-Specific Architectural Sub-Assemblies
    if (comp.hardwareKind === 'PSU') {
      for (let f = -3; f <= 3; f++) {
        const fin = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.05, 0.1, sz * 0.85)),
          dinRailMat,
        );
        fin.position.set(f * 0.18, sy / 2 + 0.04, 0);
        group.add(fin);
      }
      const vAdj = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12)),
        emcCopperMat,
      );
      vAdj.rotation.x = Math.PI / 2;
      vAdj.position.set(-0.18, -0.72, sz / 2 + 0.03);
      group.add(vAdj);

      const dcOkMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x22c55e,
          emissiveIntensity: 0.4,
          roughness: 0.2,
        }),
      );
      const dcOkLed = new THREE.Mesh(stdLedGeo, dcOkMat);
      dcOkLed.rotation.x = Math.PI / 2;
      dcOkLed.position.set(0.16, -0.72, sz / 2 + 0.03);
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
        'ek_y06',
        'ek_y17',
        'ek_y16',
        'ek_y03',
        'ek_y02',
        'ek_y01',
        'ek_y00',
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

      // 2. 3D Hollow Keypad Perimeter Bezel Frame (keeps faceplate's red 7-seg "0" & LEDs 100% visible!)
      const frameZ = sz / 2 + 0.024;
      const kpCenterX = 0.55;
      const kpCenterY = 1.76;
      const kpFrameTop = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.08, 0.032, 0.03)),
        darkMetalMat,
      );
      kpFrameTop.position.set(kpCenterX, kpCenterY + 0.38, frameZ);
      group.add(kpFrameTop);

      const kpFrameBot = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.08, 0.032, 0.03)),
        darkMetalMat,
      );
      kpFrameBot.position.set(kpCenterX, kpCenterY - 0.38, frameZ);
      group.add(kpFrameBot);

      const kpFrameLeft = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.032, 0.78, 0.03)),
        darkMetalMat,
      );
      kpFrameLeft.position.set(kpCenterX - 0.53, kpCenterY, frameZ);
      group.add(kpFrameLeft);

      const kpFrameRight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.032, 0.78, 0.03)),
        darkMetalMat,
      );
      kpFrameRight.position.set(kpCenterX + 0.53, kpCenterY, frameZ);
      group.add(kpFrameRight);

      // 6 Raised 3D Tactile Colored Buttons with Crisp Printed Front Legends
      const tactileButtons = [
        { x: 0.24, y: 1.65, label: 'RUN', bg: '#16a34a', fg: '#ffffff', sideColor: 0x15803d, pinId: 'pv_ac_drive' },
        { x: 0.55, y: 1.65, label: '▲', bg: '#cbd5e1', fg: '#0f172a', sideColor: 0x94a3b8, pinId: 'pv_p1' },
        { x: 0.86, y: 1.65, label: 'MODE', bg: '#cbd5e1', fg: '#0f172a', sideColor: 0x94a3b8, pinId: 'pv_f1' },
        { x: 0.24, y: 1.49, label: 'STOP', bg: '#dc2626', fg: '#ffffff', sideColor: 0xb91c1c, pinId: 'pv_ol' },
        { x: 0.55, y: 1.49, label: '</▼', bg: '#cbd5e1', fg: '#0f172a', sideColor: 0x94a3b8, pinId: 'pv_p2' },
        { x: 0.86, y: 1.49, label: 'ENTER', bg: '#0284c7', fg: '#ffffff', sideColor: 0x0369a1, pinId: 'pv_can' },
      ];
      const vfdBtnGeo = trackGeo(new THREE.BoxGeometry(0.25, 0.12, 0.034));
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
        bMesh.position.set(b.x, b.y, sz / 2 + 0.028);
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
        capMesh.position.set(b.x, b.y, sz / 2 + 0.047);
        group.add(capMesh);
      }

      // Live Status Indicator LEDs aligned directly beside RUN/FWD/REV and L/A IN/OUT/RUN/ERR
      const segGlowSpecs: Array<{
        pinId: string;
        x: number;
        y: number;
        color: number;
      }> = [
        { pinId: 'pv_ac_drive', x: 0.21, y: 2.02, color: 0x22c55e }, // RUN LED
        { pinId: 'pv_p1', x: 0.21, y: 1.96, color: 0xc084fc }, // FWD / P1 load
        { pinId: 'pv_f1', x: 0.21, y: 1.9, color: 0x38bdf8 }, // REV / F1 speed
        { pinId: 'pv_p2', x: 0.85, y: 1.96, color: 0xf472b6 }, // CAN/AUX P2
        { pinId: 'pv_ol', x: 0.85, y: 1.88, color: 0xef4444 }, // ERR / X27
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
        sLed.position.set(sp.x, sp.y, sz / 2 + 0.025);
        group.add(sLed);
        relayCoilMaterials.set(sp.pinId, sMat);
        ledMeshes.set(sp.pinId, sMat);
      }

      // 3. Mid-Right Recessed Sliding Cover Grip Latch
      const latchBox = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.72, 0.05)),
        darkMetalMat,
      );
      latchBox.position.set(0.72, 0.26, sz / 2 + 0.025);
      group.add(latchBox);
      for (let r = -2; r <= 2; r++) {
        const rib = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.18, 0.022, 0.02)),
          dinRailMat,
        );
        rib.position.set(0.72, 0.26 + r * 0.055, sz / 2 + 0.055);
        group.add(rib);
      }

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

      // Bottom Heavy Power Barrier Strip Carrier
      const vfdBotBarrier = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.16, 0.16, 0.16)),
        blackBarrierMat,
      );
      vfdBotBarrier.position.set(0.03, -2.54, sz / 2 - 0.02);
      group.add(vfdBotBarrier);
    } else if (comp.hardwareKind === 'TERMINAL_BLOCK') {
      for (const endY of [-sy / 2 + 0.08, sy / 2 - 0.08]) {
        const clamp = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(sx * 0.92, 0.12, sz + 0.08)),
          darkMetalMat,
        );
        clamp.position.set(0, endY, 0);
        group.add(clamp);
      }
    }

    // --- 6. Interactive 3D Terminal Pins, Screws, Status LEDs & Crisp Tags ---
    for (const pin of comp.pins) {
      const [ox, oy, oz] = pin.offset;
      const isPlcBarrier = isPlc && (pin.side === 'left' || pin.side === 'right');
      const isPlcHeader = isPlc && (pin.side === 'top' || pin.side === 'bottom');
      const isCompactHeader = isPlcHeader || isEk || isVfd;
      const isPackWired = pin.wiringScope === 'CABINET_PACK';

      if (isPlcBarrier) {
        // Fine divider fin between adjacent barrier terminals
        const div = new THREE.Mesh(plcBarrierDivGeo, blackBarrierMat);
        div.position.set(ox, oy + 0.036, oz + 0.025);
        group.add(div);
      } else if (isPlcHeader) {
        const miniGeo =
          pin.type === 'COMM_BUS' || pin.type === 'HEATER_MOTOR'
            ? plcGreenWideGeo
            : plcGreenMiniGeo;
        const hMesh = new THREE.Mesh(miniGeo, greenPhoenixMat);
        hMesh.position.set(ox, oy, oz - 0.04);
        group.add(hMesh);
      } else if (isEk) {
        const ekPlug = new THREE.Mesh(plcGreenMiniGeo, greenPhoenixMat);
        ekPlug.position.set(ox, oy, oz - 0.04);
        group.add(ekPlug);
      } else if (isVfd) {
        const vfdTerm = new THREE.Mesh(
          pin.side === 'bottom' ? plcGreenWideGeo : plcGreenMiniGeo,
          pin.side === 'bottom' ? blackBarrierMat : greenPhoenixMat,
        );
        vfdTerm.position.set(ox, oy, oz - 0.05);
        group.add(vfdTerm);
      } else {
        const housing = new THREE.Mesh(stdHousingGeo, greenPhoenixMat);
        housing.position.set(ox, oy, oz - 0.05);
        group.add(housing);
      }

      const accentHex = getPinAccentColor(pin);
      // Pack-wired screws take vivid brass/signal color; Machine-field ready screws take bright machined steel
      const screwColor =
        isCustomFaceplate && !isPackWired ? 0xdbe4ef : accentHex;

      const pinMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: screwColor,
          roughness: isCustomFaceplate && !isPackWired ? 0.24 : 0.25,
          metalness: isCustomFaceplate && !isPackWired ? 0.82 : 0.72,
          emissive: new THREE.Color(0x000000),
          emissiveIntensity: 0,
        }),
      );

      const screwGeo = isPlcBarrier
        ? plcBarrierScrewGeo
        : isCompactHeader
          ? plcHeaderScrewGeo
          : stdScrewGeo;
      const hitGeo = isPlcBarrier
        ? plcBarrierHitGeo
        : isCompactHeader
          ? plcHeaderHitGeo
          : stdPinHitGeo;

      const pinMesh = new THREE.Mesh(screwGeo, pinMat);
      pinMesh.rotation.x = Math.PI / 2;
      pinMesh.position.set(ox, oy, isPlcBarrier ? oz + 0.052 : oz + 0.035);
      pinMesh.userData = {
        pickKind: 'pin',
        componentId: comp.id,
        pinId: pin.id,
      };
      group.add(pinMesh);

      const pinHit = new THREE.Mesh(hitGeo, pinHitMat);
      pinHit.position.set(ox, oy, isPlcBarrier ? oz + 0.058 : oz + 0.042);
      pinHit.userData = {
        pickKind: 'pin',
        componentId: comp.id,
        pinId: pin.id,
      };
      group.add(pinHit);
      interactables.push(pinHit);

      // Adjacent Pin Status LED
      const pLedMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: isEk && pin.code === 'X10' ? 0xef4444 : 0x334155,
          emissive: isEk && pin.code === 'X10' ? 0xef4444 : 0x000000,
          emissiveIntensity: isEk && pin.code === 'X10' ? 0.55 : 0,
          roughness: 0.25,
        }),
      );
      const pLed = new THREE.Mesh(
        isCustomFaceplate ? plcLedGeo : stdLedGeo,
        pLedMat,
      );
      pLed.rotation.x = Math.PI / 2;

      if (isPlcBarrier) {
        // Align 3D LED directly onto the silkscreen circle at lx = ±1.36!
        pLed.position.set(pin.side === 'left' ? -1.36 : 1.36, oy, sz / 2 + 0.022);
      } else if (isPlcHeader) {
        pLed.position.set(
          ox,
          pin.side === 'top' ? oy - 0.11 : oy + 0.11,
          sz / 2 + 0.022,
        );
      } else if (isEk) {
        if (pin.side === 'bottom' && pin.code !== '+YCOM') {
          // Align directly onto the bottom X10..X00 square LED lenses!
          pLed.position.set(ox, -0.42, sz / 2 + 0.022);
        } else {
          pLed.position.set(
            ox,
            pin.side === 'top' ? oy - 0.09 : oy + 0.09,
            sz / 2 + 0.022,
          );
        }
      } else if (isVfd) {
        pLed.position.set(
          pin.side === 'left' ? ox + 0.08 : ox,
          pin.side === 'bottom' ? oy + 0.09 : oy,
          sz / 2 + 0.024,
        );
      } else {
        const ledOffsetX =
          pin.side === 'left' ? 0.16 : pin.side === 'right' ? -0.16 : 0;
        const ledOffsetY =
          pin.side === 'bottom' ? 0.15 : pin.side === 'top' ? -0.15 : 0;
        pLed.position.set(ox + ledOffsetX, oy + ledOffsetY, oz + 0.02);
      }
      group.add(pLed);

      const worldTuple = getPinWorldPosition(comp, pin);
      const worldPos = new THREE.Vector3(
        worldTuple[0],
        worldTuple[1],
        worldTuple[2],
      );

      // Skip floating 3D pin labels on MC600AM, EK112T, DELTA VFD-VJ, and PW350 since every single
      // terminal code is printed razor-sharp 1:1 directly on their high-res faceplates!
      if (!isCustomFaceplate && comp.hardwareKind !== 'PSU') {
        const isTopOrBottom = pin.side === 'top' || pin.side === 'bottom';
        const tagW = isTopOrBottom ? 0.4 : 0.44;
        const tagH = 0.125;
        const tagTex = trackTex(
          createTagTexture(
            pin.code,
            '#0d1420',
            '#f8fafc',
            `#${accentHex.toString(16).padStart(6, '0')}`,
            maxAniso,
            160,
            48,
          ),
        );
        const tagPlane = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(tagW, tagH)),
          trackMat(
            new THREE.MeshBasicMaterial({
              map: tagTex,
              polygonOffset: true,
              polygonOffsetFactor: -2,
            }),
          ),
        );
        const labelDx =
          pin.side === 'right' ? -0.41 : pin.side === 'left' ? 0.41 : 0;
        const labelDy =
          pin.side === 'bottom' ? 0.24 : pin.side === 'top' ? -0.24 : 0;
        tagPlane.position.set(
          worldPos.x + labelDx,
          worldPos.y + labelDy,
          worldPos.z + 0.085,
        );
        pinLabelsGroup.add(tagPlane);
      }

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
    componentHandles,
    pinHandles,
    interactables,
    dispose,
  };
}
