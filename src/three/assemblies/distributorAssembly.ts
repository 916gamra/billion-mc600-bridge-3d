import * as THREE from 'three';
import {
  BANK_STATION_SPECS,
  CenterSpoolType,
  DistributorPartId,
  DistributorState,
  DistributorViewMode,
} from './distributorState';

interface ResourceBag {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
}

export interface DistributorAssemblyHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partMaterials: Map<DistributorPartId, THREE.MeshStandardMaterial[]>;
  update: (state: DistributorState) => void;
  dispose: () => void;
}

function makeHelixSpringGeometry(
  length: number,
  radius: number,
  turns: number,
  wireRadius: number,
): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = turns * 14;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = t * Math.PI * 2 * turns;
    pts.push(
      new THREE.Vector3(t * length, Math.cos(a) * radius, Math.sin(a) * radius),
    );
  }
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts),
    segs,
    wireRadius,
    8,
    false,
  );
}

function makeCylinderClevis(
  bag: ResourceBag,
  makeMesh: (
    partId: DistributorPartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast?: boolean,
  ) => THREE.Mesh,
  partId: DistributorPartId,
  pos: THREE.Vector3,
  bodyLen: number,
  radius: number,
  bodyMat: THREE.Material,
  glassMat: THREE.Material,
  chromeMat: THREE.Material,
  capMat: THREE.Material,
  oilAMat: THREE.MeshStandardMaterial,
  oilBMat: THREE.MeshStandardMaterial,
) {
  const grp = new THREE.Group();
  grp.position.copy(pos);

  // Rear & Front bolted steel end-caps
  const capGeo = new THREE.BoxGeometry(0.08, radius * 2.5, radius * 2.5);
  bag.geometries.add(capGeo);
  const rearCap = makeMesh(partId, capGeo, capMat);
  rearCap.position.set(-bodyLen * 0.5, 0, 0);
  grp.add(rearCap);

  const frontCap = makeMesh(partId, capGeo, capMat);
  frontCap.position.set(bodyLen * 0.5, 0, 0);
  grp.add(frontCap);

  // 4 Tie-rods spanning rear to front cap
  const rodGeo = new THREE.CylinderGeometry(0.012, 0.012, bodyLen + 0.04, 8);
  rodGeo.rotateZ(Math.PI / 2);
  bag.geometries.add(rodGeo);
  const rOff = radius * 0.98;
  for (const [ry, rz] of [
    [rOff, rOff],
    [-rOff, rOff],
    [rOff, -rOff],
    [-rOff, -rOff],
  ] as const) {
    const tr = makeMesh(partId, rodGeo, chromeMat, false);
    tr.position.set(0, ry, rz);
    grp.add(tr);
  }

  // Translucent glass/acrylic barrel shell so internal oil chambers are visible
  const shellGeo = new THREE.CylinderGeometry(radius, radius, bodyLen - 0.08, 24);
  shellGeo.rotateZ(Math.PI / 2);
  bag.geometries.add(shellGeo);
  grp.add(makeMesh(partId, shellGeo, glassMat, false));

  // Internal Chamber A (cap/blind side) & Chamber B (rod side) fluid columns
  const innerLen = bodyLen - 0.12;
  const colGeo = new THREE.CylinderGeometry(radius * 0.78, radius * 0.78, 1, 18);
  colGeo.rotateZ(Math.PI / 2);
  bag.geometries.add(colGeo);

  const chamberAMesh = makeMesh(partId, colGeo, oilAMat, false);
  grp.add(chamberAMesh);

  const chamberBMesh = makeMesh(partId, colGeo, oilBMat, false);
  grp.add(chamberBMesh);

  // Moving piston + chrome rod
  const pistonGroup = new THREE.Group();
  grp.add(pistonGroup);

  const pistonGeo = new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, 0.075, 20);
  pistonGeo.rotateZ(Math.PI / 2);
  bag.geometries.add(pistonGeo);
  pistonGroup.add(makeMesh(partId, pistonGeo, bodyMat, false));

  const rodLen = bodyLen * 0.95;
  const stemGeo = new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, rodLen, 16);
  stemGeo.rotateZ(Math.PI / 2);
  bag.geometries.add(stemGeo);
  const stem = makeMesh(partId, stemGeo, chromeMat, false);
  stem.position.set(rodLen * 0.5, 0, 0);
  pistonGroup.add(stem);

  // Rod clevis eye tip
  const eyeGeo = new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.05, 16);
  eyeGeo.rotateX(Math.PI / 2);
  bag.geometries.add(eyeGeo);
  const eye = makeMesh(partId, eyeGeo, capMat, false);
  eye.position.set(rodLen + 0.025, 0, 0);
  pistonGroup.add(eye);

  const updateStroke = (stroke01: number, portA: 'P' | 'T' | 'BLOCKED', portB: 'P' | 'T' | 'BLOCKED') => {
    const clamped = Math.max(0.06, Math.min(0.94, stroke01));
    const travel = innerLen - 0.08;
    const pistonX = -travel * 0.5 + clamped * travel;
    pistonGroup.position.x = pistonX;

    const lenA = Math.max(0.02, pistonX - -innerLen * 0.5 - 0.04);
    chamberAMesh.scale.set(1, lenA, 1);
    chamberAMesh.position.x = -innerLen * 0.5 + lenA * 0.5;

    const lenB = Math.max(0.02, innerLen * 0.5 - pistonX - 0.04);
    chamberBMesh.scale.set(1, lenB, 1);
    chamberBMesh.position.x = innerLen * 0.5 - lenB * 0.5;

    const applyPortColor = (m: THREE.MeshStandardMaterial, p: 'P' | 'T' | 'BLOCKED') => {
      if (p === 'P') {
        m.color.setHex(0xef4444);
        m.emissive.setHex(0x991b1b);
        m.emissiveIntensity = 0.45;
      } else if (p === 'T') {
        m.color.setHex(0x06b6d4);
        m.emissive.setHex(0x0e7490);
        m.emissiveIntensity = 0.25;
      } else {
        m.color.setHex(0x64748b);
        m.emissive.setHex(0x0f172a);
        m.emissiveIntensity = 0.1;
      }
    };
    applyPortColor(oilAMat, portA);
    applyPortColor(oilBMat, portB);
  };

  return { grp, updateStroke };
}

function drawIsoSymbolCanvas(
  ctx: CanvasRenderingContext2D,
  mode: DistributorViewMode,
  spoolPos: number,
  centerType: CenterSpoolType,
  coilAOn: boolean,
  coilBOn: boolean,
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#0b111b';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  if (mode === 'SINGLE_4_2') {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ISO 1219 · DISTRIBUTEUR 4/2 (1 BOBINE + RESSORT)', w * 0.5, 38);

    const bx = 210;
    const by = 86;
    const bw = 150;
    const bh = 124;

    // Solenoid L1 symbol on left
    ctx.strokeStyle = coilAOn ? '#4ade80' : '#94a3b8';
    ctx.lineWidth = 4;
    ctx.strokeRect(bx - 76, by + 34, 72, 54);
    ctx.beginPath();
    ctx.moveTo(bx - 64, by + 88);
    ctx.lineTo(bx - 16, by + 34);
    ctx.stroke();
    ctx.fillStyle = coilAOn ? '#4ade80' : '#cbd5e1';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('L1 24V', bx - 40, by + 20);

    // Box 1 (Energized: P->A, B->T)
    const activeBox1 = spoolPos > 0.15;
    ctx.fillStyle = activeBox1 ? 'rgba(34,197,94,0.18)' : 'rgba(15,23,42,0.5)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = activeBox1 ? '#4ade80' : '#64748b';
    ctx.lineWidth = activeBox1 ? 5 : 3;
    ctx.strokeRect(bx, by, bw, bh);

    // Crossed arrows (P->A, B->T)
    ctx.strokeStyle = activeBox1 ? '#4ade80' : '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx + 36, by + bh - 12);
    ctx.lineTo(bx + bw - 36, by + 12);
    ctx.moveTo(bx + bw - 36, by + bh - 12);
    ctx.lineTo(bx + 36, by + 12);
    ctx.stroke();

    // Box 0 (Spring Repos: P->B, A->T)
    const bx2 = bx + bw;
    const activeBox0 = !activeBox1;
    ctx.fillStyle = activeBox0 ? 'rgba(56,189,248,0.18)' : 'rgba(15,23,42,0.5)';
    ctx.fillRect(bx2, by, bw, bh);
    ctx.strokeStyle = activeBox0 ? '#38bdf8' : '#64748b';
    ctx.lineWidth = activeBox0 ? 5 : 3;
    ctx.strokeRect(bx2, by, bw, bh);

    ctx.strokeStyle = activeBox0 ? '#38bdf8' : '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx2 + 36, by + 12);
    ctx.lineTo(bx2 + 36, by + bh - 12);
    ctx.moveTo(bx2 + bw - 36, by + bh - 12);
    ctx.lineTo(bx2 + bw - 36, by + 12);
    ctx.stroke();

    // Return spring zig-zag on right
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    let sx = bx2 + bw;
    ctx.moveTo(sx, by + 62);
    for (let k = 0; k < 5; k++) {
      ctx.lineTo(sx + 10 + k * 14, by + (k % 2 === 0 ? 40 : 84));
    }
    ctx.lineTo(sx + 80, by + 62);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('RESSORT', sx + 42, by + 20);

    // Ports A, B, P, T under active box
    const activeX = activeBox1 ? bx : bx2;
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('A', activeX + 36, by - 14);
    ctx.fillText('B', activeX + bw - 36, by - 14);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('P', activeX + 36, by + bh + 28);
    ctx.fillStyle = '#06b6d4';
    ctx.fillText('T', activeX + bw - 36, by + bh + 28);
    return;
  }

  // DOUBLE_4_3 or BANK_MULTI active station diagram
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    centerType === 'TANDEM_PT'
      ? 'ISO 1219 · DISTRIBUTEUR 4/3 (2 BOBINES · CENTRE TANDEM P→T)'
      : 'ISO 1219 · DISTRIBUTEUR 4/3 (2 BOBINES · CENTRE FERMÉ)',
    w * 0.5,
    36,
  );

  const bw = 138;
  const bh = 118;
  const startX = (w - bw * 3) * 0.5;
  const by = 86;

  // Left Coil L1 + Spring
  ctx.strokeStyle = coilAOn ? '#4ade80' : '#94a3b8';
  ctx.lineWidth = 4;
  ctx.strokeRect(startX - 72, by + 18, 66, 46);
  ctx.beginPath();
  ctx.moveTo(startX - 60, by + 64);
  ctx.lineTo(startX - 18, by + 18);
  ctx.stroke();
  ctx.fillStyle = coilAOn ? '#4ade80' : '#cbd5e1';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('L1 (A)', startX - 40, by + 10);

  // Left centering spring
  ctx.strokeStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(startX - 66, by + 94);
  for (let k = 0; k < 4; k++) {
    ctx.lineTo(startX - 54 + k * 12, by + (k % 2 === 0 ? 80 : 108));
  }
  ctx.lineTo(startX - 6, by + 94);
  ctx.stroke();

  const stateIdx = spoolPos < -0.25 ? 0 : spoolPos > 0.25 ? 2 : 1;

  for (let i = 0; i < 3; i++) {
    const bx = startX + i * bw;
    const isAct = i === stateIdx;
    ctx.fillStyle = isAct
      ? i === 1
        ? 'rgba(56,189,248,0.18)'
        : 'rgba(34,197,94,0.2)'
      : 'rgba(15,23,42,0.55)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = isAct ? (i === 1 ? '#38bdf8' : '#4ade80') : '#64748b';
    ctx.lineWidth = isAct ? 5 : 3;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.strokeStyle = isAct ? '#f8fafc' : '#94a3b8';
    ctx.lineWidth = 4;
    if (i === 0) {
      // Parallel P->A, B->T
      ctx.beginPath();
      ctx.moveTo(bx + 36, by + bh - 10);
      ctx.lineTo(bx + 36, by + 10);
      ctx.moveTo(bx + bw - 36, by + 10);
      ctx.lineTo(bx + bw - 36, by + bh - 10);
      ctx.stroke();
    } else if (i === 1) {
      // Center 0
      ctx.beginPath();
      ctx.moveTo(bx + 36, by + 10);
      ctx.lineTo(bx + 36, by + 34);
      ctx.moveTo(bx + 24, by + 34);
      ctx.lineTo(bx + 48, by + 34);

      ctx.moveTo(bx + bw - 36, by + 10);
      ctx.lineTo(bx + bw - 36, by + 34);
      ctx.moveTo(bx + bw - 48, by + 34);
      ctx.lineTo(bx + bw - 24, by + 34);
      if (centerType === 'TANDEM_PT') {
        ctx.moveTo(bx + 36, by + bh - 10);
        ctx.lineTo(bx + 36, by + bh - 38);
        ctx.lineTo(bx + bw - 36, by + bh - 38);
        ctx.lineTo(bx + bw - 36, by + bh - 10);
      } else {
        ctx.moveTo(bx + 36, by + bh - 10);
        ctx.lineTo(bx + 36, by + bh - 34);
        ctx.moveTo(bx + 24, by + bh - 34);
        ctx.lineTo(bx + 48, by + bh - 34);
        ctx.moveTo(bx + bw - 36, by + bh - 10);
        ctx.lineTo(bx + bw - 36, by + bh - 34);
        ctx.moveTo(bx + bw - 48, by + bh - 34);
        ctx.lineTo(bx + bw - 24, by + bh - 34);
      }
      ctx.stroke();
    } else {
      // Crossed P->B, A->T
      ctx.beginPath();
      ctx.moveTo(bx + 36, by + bh - 10);
      ctx.lineTo(bx + bw - 36, by + 10);
      ctx.moveTo(bx + bw - 36, by + bh - 10);
      ctx.lineTo(bx + 36, by + 10);
      ctx.stroke();
    }
  }

  // Right Coil L2 + Spring
  const rx = startX + bw * 3;
  ctx.strokeStyle = coilBOn ? '#fb923c' : '#94a3b8';
  ctx.lineWidth = 4;
  ctx.strokeRect(rx + 6, by + 18, 66, 46);
  ctx.beginPath();
  ctx.moveTo(rx + 18, by + 64);
  ctx.lineTo(rx + 60, by + 18);
  ctx.stroke();
  ctx.fillStyle = coilBOn ? '#fb923c' : '#cbd5e1';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('L2 (B)', rx + 40, by + 10);

  ctx.strokeStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(rx + 6, by + 94);
  for (let k = 0; k < 4; k++) {
    ctx.lineTo(rx + 18 + k * 12, by + (k % 2 === 0 ? 80 : 108));
  }
  ctx.lineTo(rx + 66, by + 94);
  ctx.stroke();

  const actX = startX + stateIdx * bw;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('A', actX + 36, by - 14);
  ctx.fillText('B', actX + bw - 36, by - 14);
  ctx.fillStyle = '#ef4444';
  ctx.fillText('P', actX + 36, by + bh + 26);
  ctx.fillStyle = '#06b6d4';
  ctx.fillText('T', actX + bw - 36, by + bh + 26);
}

function createBankStationPlateTex(
  bag: ResourceBag,
  codeA: string,
  codeB: string,
  subtitle: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 240);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#4ade80';
  ctx.font = '900 34px monospace';
  ctx.fillText(codeA, 128, 42);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 84, 66, 62);
  ctx.strokeRect(94, 84, 68, 62);
  ctx.strokeRect(162, 84, 66, 62);
  ctx.beginPath();
  ctx.moveTo(42, 136);
  ctx.lineTo(80, 94);
  ctx.moveTo(42, 94);
  ctx.lineTo(80, 136);
  ctx.moveTo(110, 96);
  ctx.lineTo(110, 108);
  ctx.moveTo(146, 96);
  ctx.lineTo(146, 108);
  ctx.moveTo(110, 136);
  ctx.lineTo(110, 124);
  ctx.lineTo(146, 124);
  ctx.lineTo(146, 136);
  ctx.moveTo(176, 94);
  ctx.lineTo(176, 136);
  ctx.moveTo(214, 94);
  ctx.lineTo(214, 136);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px monospace';
  ctx.fillText(subtitle, 128, 174);

  ctx.fillStyle = '#fb923c';
  ctx.font = '900 34px monospace';
  ctx.fillText(codeB, 128, 214);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  bag.textures.add(tex);
  return tex;
}

export function buildDistributorAssembly(
  maxAniso: number,
  enableShadows: boolean,
): DistributorAssemblyHandle {
  const bag: ResourceBag = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'DistributorStudioRoot';

  const interactables: THREE.Object3D[] = [];
  const partMaterials = new Map<DistributorPartId, THREE.MeshStandardMaterial[]>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    bag.geometries.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    bag.materials.add(m);
    return m;
  };
  const regPartMat = (
    partId: DistributorPartId,
    opts: THREE.MeshStandardMaterialParameters,
  ) => {
    const mat = trackMat(new THREE.MeshStandardMaterial(opts));
    const list = partMaterials.get(partId) ?? [];
    list.push(mat);
    partMaterials.set(partId, list);
    return mat;
  };

  const makeMesh = (
    partId: DistributorPartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast = true,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.userData.partId = partId;
    m.castShadow = enableShadows && cast;
    m.receiveShadow = enableShadows;
    interactables.push(m);
    return m;
  };

  // Shared industrial materials
  const benchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161f2d,
      roughness: 0.72,
      metalness: 0.35,
    }),
  );
  const subplateAluMat = regPartMat('subplate_manifold', {
    color: 0xbec7d4,
    roughness: 0.28,
    metalness: 0.78,
  });
  const subplateDarkMat = regPartMat('subplate_manifold', {
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.65,
  });
  const valveBlueMat = regPartMat('valve_body_pabt', {
    color: 0x1d4ed8,
    roughness: 0.34,
    metalness: 0.42,
  });
  const cutawayShellYellowMat = regPartMat('valve_body_pabt', {
    color: 0xeab308,
    roughness: 0.48,
    metalness: 0.12,
  });
  const chromeMat = regPartMat('tiroir_spool', {
    color: 0xe2e8f0,
    roughness: 0.16,
    metalness: 0.92,
  });
  const brassMat = regPartMat('tiroir_spool', {
    color: 0xd97706,
    roughness: 0.26,
    metalness: 0.86,
  });
  const springLeftMat = regPartMat('return_spring_left', {
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.88,
  });
  const springRightMat = regPartMat('return_spring_right', {
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.88,
  });
  const coilASilverMat = regPartMat('coil_a_l1', {
    color: 0xd1d5db,
    roughness: 0.24,
    metalness: 0.84,
  });
  const coilBSilverMat = regPartMat('coil_b_l2', {
    color: 0xd1d5db,
    roughness: 0.24,
    metalness: 0.84,
  });
  const darkNutMat = regPartMat('manual_override_pin', {
    color: 0x111827,
    roughness: 0.52,
    metalness: 0.22,
  });
  const overrideChromeMat = regPartMat('manual_override_pin', {
    color: 0xf1f5f9,
    roughness: 0.2,
    metalness: 0.92,
  });
  const dinBaseMat = regPartMat('din_plug_led', {
    color: 0x0f172a,
    roughness: 0.46,
    metalness: 0.18,
  });
  const clearDinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.05,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  const orangeGlandMat = regPartMat('din_plug_led', {
    color: 0xea580c,
    roughness: 0.4,
    metalness: 0.15,
  });
  const yellowPlugMat = regPartMat('subplate_manifold', {
    color: 0xfacc15,
    roughness: 0.35,
    metalness: 0.12,
  });
  const cylBodyMat = regPartMat('connected_cylinder', {
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.68,
  });
  const cylGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );

  // Shared Floor Bench Plinth
  const bench = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.8, 0.12, 2.2)),
    benchMat,
  );
  bench.position.set(0, -0.06, 0);
  bench.receiveShadow = enableShadows;
  rootGroup.add(bench);

  // Shared Live ISO 1219 Display Screen behind valves
  const isoCanvas = document.createElement('canvas');
  isoCanvas.width = 1024;
  isoCanvas.height = 256;
  const isoCtx = isoCanvas.getContext('2d')!;
  const isoTex = new THREE.CanvasTexture(isoCanvas);
  isoTex.colorSpace = THREE.SRGBColorSpace;
  isoTex.anisotropy = Math.min(8, maxAniso);
  bag.textures.add(isoTex);

  const isoBoardStand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.38, 0.62, 0.05)),
    subplateDarkMat,
  );
  isoBoardStand.position.set(-0.22, 1.06, -0.58);
  rootGroup.add(isoBoardStand);

  const isoBoardScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.3, 0.54)),
    trackMat(new THREE.MeshBasicMaterial({ map: isoTex })),
  );
  isoBoardScreen.position.set(-0.22, 1.06, -0.55);
  rootGroup.add(isoBoardScreen);

  const applyOilGalleryColor = (
    mat: THREE.MeshStandardMaterial,
    kind: 'P' | 'T' | 'BLOCKED',
  ) => {
    if (kind === 'P') {
      mat.color.setHex(0xef4444);
      mat.emissive.setHex(0x991b1b);
      mat.emissiveIntensity = 0.55;
    } else if (kind === 'T') {
      mat.color.setHex(0x06b6d4);
      mat.emissive.setHex(0x0e7490);
      mat.emissiveIntensity = 0.32;
    } else {
      mat.color.setHex(0x475569);
      mat.emissive.setHex(0x0f172a);
      mat.emissiveIntensity = 0.08;
    }
  };

  // Helper: build an authentic DIN coil assembly (Silver sleeve + Fluted Nut + Pin + Clear DIN + Internal Small LED)
  const buildSolenoidCoilUnit = (
    partId: DistributorPartId,
    dir: -1 | 1,
    ledMat: THREE.MeshStandardMaterial,
  ) => {
    const unit = new THREE.Group();

    const sleeve = makeMesh(
      partId,
      trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.32, 22)).rotateZ(Math.PI / 2),
      partId === 'coil_a_l1' ? coilASilverMat : coilBSilverMat,
    );
    unit.add(sleeve);

    const nutX = dir * 0.205;
    const nut = makeMesh(
      'manual_override_pin',
      trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.085, 18)).rotateZ(Math.PI / 2),
      darkNutMat,
    );
    nut.position.set(nutX, 0, 0);
    unit.add(nut);

    const ribGeo = trackGeo(new THREE.BoxGeometry(0.072, 0.02, 0.022));
    for (let r = 0; r < 10; r++) {
      const a = (r / 10) * Math.PI * 2;
      const rib = makeMesh('manual_override_pin', ribGeo, darkNutMat, false);
      rib.position.set(nutX, Math.cos(a) * 0.096, Math.sin(a) * 0.096);
      rib.rotation.x = a;
      unit.add(rib);
    }

    const pin = makeMesh(
      'manual_override_pin',
      trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.045, 14)).rotateZ(Math.PI / 2),
      overrideChromeMat,
      false,
    );
    pin.position.set(dir * 0.258, 0, 0);
    unit.add(pin);

    const dinBase = makeMesh(
      'din_plug_led',
      trackGeo(new THREE.BoxGeometry(0.145, 0.05, 0.135)),
      dinBaseMat,
      false,
    );
    dinBase.position.set(-dir * 0.04, 0.125, 0);
    unit.add(dinBase);

    const dinClear = makeMesh(
      'din_plug_led',
      trackGeo(new THREE.BoxGeometry(0.138, 0.118, 0.13)),
      clearDinMat,
      false,
    );
    dinClear.position.set(-dir * 0.04, 0.208, 0);
    unit.add(dinClear);

    const gland = makeMesh(
      'din_plug_led',
      trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.07, 12)).rotateZ(Math.PI / 2),
      orangeGlandMat,
      false,
    );
    gland.position.set(dir * 0.065, 0.208, 0);
    unit.add(gland);

    const ledMesh = makeMesh(
      'din_plug_led',
      trackGeo(new THREE.BoxGeometry(0.065, 0.048, 0.048)),
      ledMat,
      false,
    );
    ledMesh.position.set(-dir * 0.04, 0.208, 0);
    unit.add(ledMesh);

    return { unit, pin };
  };

  // =========================================================================
  // MODE 1: SINGLE_4_2 (1 Bobine L1 on Left + Cutaway T·A·P·B + 1 Right Return Spring + Connected Cylinder)
  // =========================================================================
  const singleGroup = new THREE.Group();
  singleGroup.position.set(0, 0, 0);
  rootGroup.add(singleGroup);

  const sSubplate = makeMesh(
    'subplate_manifold',
    trackGeo(new THREE.BoxGeometry(0.86, 0.22, 0.56)),
    subplateAluMat,
  );
  sSubplate.position.set(-0.78, 0.11, 0);
  singleGroup.add(sSubplate);

  // Side yellow ports on subplate
  for (const py of [0.07, 0.15]) {
    const yp = makeMesh(
      'subplate_manifold',
      trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 6)).rotateX(Math.PI / 2),
      yellowPlugMat,
      false,
    );
    yp.position.set(-0.98, py, 0.29);
    singleGroup.add(yp);
  }

  // Valve rear wall (always visible) + cutaway yellow core + solid front shell (toggled by cutawayOpen)
  const sRearWall = makeMesh(
    'valve_body_pabt',
    trackGeo(new THREE.BoxGeometry(0.62, 0.34, 0.16)),
    valveBlueMat,
  );
  sRearWall.position.set(-0.78, 0.39, -0.09);
  singleGroup.add(sRearWall);

  const sYellowCutaway = makeMesh(
    'valve_body_pabt',
    trackGeo(new THREE.BoxGeometry(0.58, 0.3, 0.06)),
    cutawayShellYellowMat,
    false,
  );
  sYellowCutaway.position.set(-0.78, 0.39, 0.02);
  singleGroup.add(sYellowCutaway);

  const sSolidCoverGroup = new THREE.Group();
  singleGroup.add(sSolidCoverGroup);
  const sFrontCover = makeMesh(
    'valve_body_pabt',
    trackGeo(new THREE.BoxGeometry(0.62, 0.34, 0.18)),
    valveBlueMat,
  );
  sFrontCover.position.set(-0.78, 0.39, 0.08);
  sSolidCoverGroup.add(sFrontCover);

  // 4 corner CHC bolts
  const chcBoltGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12));
  for (const [bx, bz] of [
    [-1.02, -0.14],
    [-0.54, -0.14],
    [-1.02, 0.14],
    [-0.54, 0.14],
  ] as const) {
    const b = makeMesh('valve_body_pabt', chcBoltGeo, darkNutMat, false);
    b.position.set(bx, 0.565, bz);
    sSolidCoverGroup.add(b);
  }

  // Dynamic oil galleries T, A, P, B inside 4/2 cutaway
  const sGalTMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3 }));
  const sGalAMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3 }));
  const sGalPMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }));
  const sGalBMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }));
  const galGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.17, 12));
  for (const [gx, mat] of [
    [-0.96, sGalTMat],
    [-0.84, sGalAMat],
    [-0.72, sGalPMat],
    [-0.6, sGalBMat],
  ] as const) {
    const g = makeMesh('valve_body_pabt', galGeo, mat, false);
    g.position.set(gx, 0.305, 0.08);
    singleGroup.add(g);
  }

  // Sliding Tiroir Spool inside 4/2 valve
  const sSpoolGroup = new THREE.Group();
  sSpoolGroup.position.set(-0.78, 0.42, 0.08);
  singleGroup.add(sSpoolGroup);
  sSpoolGroup.add(
    makeMesh(
      'tiroir_spool',
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 14)).rotateZ(Math.PI / 2),
      chromeMat,
      false,
    ),
  );
  const sLandGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.05, 16)).rotateZ(Math.PI / 2);
  for (const lx of [-0.14, 0, 0.14]) {
    const land = makeMesh('tiroir_spool', sLandGeo, brassMat, false);
    land.position.set(lx, 0, 0);
    sSpoolGroup.add(land);
  }

  // RIGHT: Single Return Spring (`الروسول`) + Hex End Cap (NO second coil!)
  const sSpringGroup = new THREE.Group();
  sSpringGroup.position.set(-0.34, 0.42, 0.08);
  singleGroup.add(sSpringGroup);
  const sSpringMesh = makeMesh(
    'return_spring_right',
    trackGeo(makeHelixSpringGeometry(0.18, 0.046, 7, 0.008)),
    springRightMat,
    false,
  );
  sSpringMesh.position.set(-0.18, 0, 0);
  sSpringGroup.add(sSpringMesh);

  const sHexCap = makeMesh(
    'return_spring_right',
    trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.1, 6)).rotateZ(Math.PI / 2),
    darkNutMat,
  );
  sHexCap.position.set(-0.42, 0.42, 0);
  singleGroup.add(sHexCap);

  // LEFT: Single 24V Coil (L1) + Translucent DIN Plug + Internal Small LED
  const sCoilALedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x000000,
      emissiveIntensity: 0,
      toneMapped: false,
    }),
  );
  const sCoilUnit = buildSolenoidCoilUnit('coil_a_l1', -1, sCoilALedMat);
  sCoilUnit.unit.position.set(-1.26, 0.42, 0);
  singleGroup.add(sCoilUnit.unit);

  // Connected Double-Acting Cylinder for 4/2 + Rigid Pipes A & B
  const sCylOilAMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.25 }));
  const sCylOilBMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25 }));
  const sCylinder = makeCylinderClevis(
    bag,
    makeMesh,
    'connected_cylinder',
    new THREE.Vector3(0.95, 0.34, 0.05),
    0.92,
    0.16,
    cylBodyMat,
    cylGlassMat,
    chromeMat,
    subplateDarkMat,
    sCylOilAMat,
    sCylOilBMat,
  );
  singleGroup.add(sCylinder.grp);

  const sPipeAMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3, metalness: 0.5 }));
  const sPipeBMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, metalness: 0.5 }));
  singleGroup.add(
    makeMesh(
      'connected_cylinder',
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.45, 0.14, 0.28),
            new THREE.Vector3(-0.05, 0.14, 0.35),
            new THREE.Vector3(0.49, 0.34, 0.2),
            new THREE.Vector3(0.52, 0.42, 0.05),
          ]),
          28,
          0.022,
          10,
          false,
        ),
      ),
      sPipeAMat,
      false,
    ),
  );
  singleGroup.add(
    makeMesh(
      'connected_cylinder',
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.45, 0.08, 0.28),
            new THREE.Vector3(0.35, 0.08, 0.36),
            new THREE.Vector3(1.36, 0.14, 0.26),
            new THREE.Vector3(1.36, 0.42, 0.05),
          ]),
          28,
          0.022,
          10,
          false,
        ),
      ),
      sPipeBMat,
      false,
    ),
  );

  // =========================================================================
  // MODE 2: DOUBLE_4_3 (2 Bobines L1/L2 + 2 Centering Springs + T·A·P·B·T + Connected Cylinder)
  // =========================================================================
  const doubleGroup = new THREE.Group();
  doubleGroup.position.set(0, 0, 0);
  rootGroup.add(doubleGroup);

  const dSubplate = makeMesh(
    'subplate_manifold',
    trackGeo(new THREE.BoxGeometry(0.92, 0.22, 0.58)),
    subplateAluMat,
  );
  dSubplate.position.set(-0.78, 0.11, 0);
  doubleGroup.add(dSubplate);

  for (const py of [0.07, 0.15]) {
    const yp = makeMesh(
      'subplate_manifold',
      trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 6)).rotateX(Math.PI / 2),
      yellowPlugMat,
      false,
    );
    yp.position.set(-0.98, py, 0.3);
    doubleGroup.add(yp);
  }

  const dRearWall = makeMesh(
    'valve_body_pabt',
    trackGeo(new THREE.BoxGeometry(0.68, 0.34, 0.16)),
    valveBlueMat,
  );
  dRearWall.position.set(-0.78, 0.39, -0.09);
  doubleGroup.add(dRearWall);

  const dYellowCutaway = makeMesh(
    'valve_body_pabt',
    trackGeo(new THREE.BoxGeometry(0.64, 0.3, 0.06)),
    cutawayShellYellowMat,
    false,
  );
  dYellowCutaway.position.set(-0.78, 0.39, 0.02);
  doubleGroup.add(dYellowCutaway);

  const dSolidCoverGroup = new THREE.Group();
  doubleGroup.add(dSolidCoverGroup);
  const dFrontCover = makeMesh(
    'valve_body_pabt',
    trackGeo(new THREE.BoxGeometry(0.68, 0.34, 0.18)),
    valveBlueMat,
  );
  dFrontCover.position.set(-0.78, 0.39, 0.08);
  dSolidCoverGroup.add(dFrontCover);

  for (const [bx, bz] of [
    [-1.04, -0.14],
    [-0.52, -0.14],
    [-1.04, 0.14],
    [-0.52, 0.14],
  ] as const) {
    const b = makeMesh('valve_body_pabt', chcBoltGeo, darkNutMat, false);
    b.position.set(bx, 0.565, bz);
    dSolidCoverGroup.add(b);
  }

  // 5 Symmetric Galleries T | A | P | B | T matching Unilim / Ouest Hydraulique 4/3 cross-sections
  const dGalT1Mat = trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3 }));
  const dGalAMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3 }));
  const dGalPMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }));
  const dGalBMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3 }));
  const dGalT2Mat = trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.3 }));
  for (const [gx, mat] of [
    [-1.0, dGalT1Mat],
    [-0.89, dGalAMat],
    [-0.78, dGalPMat],
    [-0.67, dGalBMat],
    [-0.56, dGalT2Mat],
  ] as const) {
    const g = makeMesh('valve_body_pabt', galGeo, mat, false);
    g.position.set(gx, 0.305, 0.08);
    doubleGroup.add(g);
  }

  // Sliding Tiroir Spool inside 4/3 valve
  const dSpoolGroup = new THREE.Group();
  dSpoolGroup.position.set(-0.78, 0.42, 0.08);
  doubleGroup.add(dSpoolGroup);
  dSpoolGroup.add(
    makeMesh(
      'tiroir_spool',
      trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.58, 14)).rotateZ(Math.PI / 2),
      chromeMat,
      false,
    ),
  );
  for (const lx of [-0.17, -0.055, 0.055, 0.17]) {
    const land = makeMesh('tiroir_spool', sLandGeo, brassMat, false);
    land.position.set(lx, 0, 0);
    dSpoolGroup.add(land);
  }

  // Dual Centering Springs (Left & Right)
  const dSpringLeftGroup = new THREE.Group();
  dSpringLeftGroup.position.set(-1.12, 0.42, 0.08);
  doubleGroup.add(dSpringLeftGroup);
  const dSpringLeftMesh = makeMesh(
    'return_spring_left',
    trackGeo(makeHelixSpringGeometry(0.14, 0.044, 6, 0.0075)),
    springLeftMat,
    false,
  );
  dSpringLeftGroup.add(dSpringLeftMesh);

  const dSpringRightGroup = new THREE.Group();
  dSpringRightGroup.position.set(-0.44, 0.42, 0.08);
  doubleGroup.add(dSpringRightGroup);
  const dSpringRightMesh = makeMesh(
    'return_spring_right',
    trackGeo(makeHelixSpringGeometry(0.14, 0.044, 6, 0.0075)),
    springRightMat,
    false,
  );
  dSpringRightMesh.position.set(-0.14, 0, 0);
  dSpringRightGroup.add(dSpringRightMesh);

  // LEFT Coil (L1 / A) & RIGHT Coil (L2 / B)
  const dCoilALedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x000000,
      emissiveIntensity: 0,
      toneMapped: false,
    }),
  );
  const dCoilBLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x000000,
      emissiveIntensity: 0,
      toneMapped: false,
    }),
  );
  const dCoilAUnit = buildSolenoidCoilUnit('coil_a_l1', -1, dCoilALedMat);
  dCoilAUnit.unit.position.set(-1.29, 0.42, 0);
  doubleGroup.add(dCoilAUnit.unit);

  const dCoilBUnit = buildSolenoidCoilUnit('coil_b_l2', 1, dCoilBLedMat);
  dCoilBUnit.unit.position.set(-0.27, 0.42, 0);
  doubleGroup.add(dCoilBUnit.unit);

  // Connected Double-Acting Cylinder for 4/3 + Pipes A & B
  const dCylOilAMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.25 }));
  const dCylOilBMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.25 }));
  const dCylinder = makeCylinderClevis(
    bag,
    makeMesh,
    'connected_cylinder',
    new THREE.Vector3(0.95, 0.34, 0.05),
    0.92,
    0.16,
    cylBodyMat,
    cylGlassMat,
    chromeMat,
    subplateDarkMat,
    dCylOilAMat,
    dCylOilBMat,
  );
  doubleGroup.add(dCylinder.grp);

  const dPipeAMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.5 }));
  const dPipeBMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.5 }));
  doubleGroup.add(
    makeMesh(
      'connected_cylinder',
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.38, 0.14, 0.28),
            new THREE.Vector3(-0.02, 0.14, 0.36),
            new THREE.Vector3(0.49, 0.34, 0.2),
            new THREE.Vector3(0.52, 0.42, 0.05),
          ]),
          28,
          0.022,
          10,
          false,
        ),
      ),
      dPipeAMat,
      false,
    ),
  );
  doubleGroup.add(
    makeMesh(
      'connected_cylinder',
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.38, 0.08, 0.28),
            new THREE.Vector3(0.35, 0.08, 0.36),
            new THREE.Vector3(1.36, 0.14, 0.26),
            new THREE.Vector3(1.36, 0.42, 0.05),
          ]),
          28,
          0.022,
          10,
          false,
        ),
      ),
      dPipeBMat,
      false,
    ),
  );

  // =========================================================================
  // MODE 3: BANK_MULTI (6 Double-Solenoid 4/3 Stations + 12 DIN LEDs + 3 Live Cylinders)
  // =========================================================================
  const bankGroup = new THREE.Group();
  bankGroup.position.set(0, 0, 0);
  rootGroup.add(bankGroup);

  const bankManifold = makeMesh(
    'subplate_manifold',
    trackGeo(new THREE.BoxGeometry(2.15, 0.54, 0.44)),
    subplateAluMat,
  );
  bankManifold.position.set(-0.55, 0.44, 0.1);
  bankGroup.add(bankManifold);

  for (const lx of [-1.25, 0.15]) {
    const leg = makeMesh(
      'subplate_manifold',
      trackGeo(new THREE.BoxGeometry(0.18, 0.18, 0.36)),
      subplateDarkMat,
    );
    leg.position.set(lx, 0.09, 0.1);
    bankGroup.add(leg);
  }

  // Side Limiteur + Yellow Hydrokit cavity plugs
  const bankRelief = makeMesh(
    'subplate_manifold',
    trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 6)).rotateZ(Math.PI / 2),
    brassMat,
    false,
  );
  bankRelief.position.set(-1.69, 0.52, 0.1);
  bankGroup.add(bankRelief);

  for (const py of [0.3, 0.4]) {
    const yp = makeMesh(
      'subplate_manifold',
      trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.032, 6)).rotateZ(Math.PI / 2),
      yellowPlugMat,
      false,
    );
    yp.position.set(-1.64, py, 0.2);
    bankGroup.add(yp);
  }

  // Highlight rail showing currently inspected station
  const bankHighlightRing = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.14)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.75,
      }),
    ),
  );
  bankHighlightRing.position.set(-1.35, 0.14, 0.4);
  bankGroup.add(bankHighlightRing);

  const bankCoilLedMats: Array<{ a: THREE.MeshStandardMaterial; b: THREE.MeshStandardMaterial }> = [];
  const bankStationGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.2, 0.11));
  const bankCoilGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.12, 18));
  const bankNutGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.032, 16));
  const bankDinBaseGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.056, 0.025));
  const bankDinClearGeo = trackGeo(new THREE.BoxGeometry(0.058, 0.054, 0.05));
  const bankLedGeo = trackGeo(new THREE.BoxGeometry(0.026, 0.028, 0.022));
  const bankGlandGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.028, 10));

  BANK_STATION_SPECS.forEach((st, idx) => {
    const sx = -1.35 + idx * 0.32;

    const pad = makeMesh(
      'subplate_manifold',
      trackGeo(new THREE.BoxGeometry(0.21, 0.23, 0.04)),
      subplateDarkMat,
    );
    pad.position.set(sx, 0.44, 0.34);
    bankGroup.add(pad);

    const body = makeMesh('valve_body_pabt', bankStationGeo, valveBlueMat);
    body.position.set(sx, 0.44, 0.415);
    bankGroup.add(body);

    const plate = makeMesh(
      'valve_body_pabt',
      trackGeo(new THREE.PlaneGeometry(0.14, 0.16)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: createBankStationPlateTex(bag, st.codeA, st.codeB, st.subtitleFr, maxAniso),
        }),
      ),
      false,
    );
    plate.position.set(sx, 0.44, 0.472);
    bankGroup.add(plate);

    const ledA = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x000000,
        emissiveIntensity: 0,
        toneMapped: false,
      }),
    );
    const ledB = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x000000,
        emissiveIntensity: 0,
        toneMapped: false,
      }),
    );
    bankCoilLedMats.push({ a: ledA, b: ledB });

    for (const [dir, partId, ledMat] of [
      [1, 'coil_a_l1', ledA],
      [-1, 'coil_b_l2', ledB],
    ] as const) {
      const cy = 0.44 + dir * 0.16;
      const coil = makeMesh(
        partId,
        bankCoilGeo,
        partId === 'coil_a_l1' ? coilASilverMat : coilBSilverMat,
      );
      coil.position.set(sx, cy, 0.415);
      bankGroup.add(coil);

      const nut = makeMesh('manual_override_pin', bankNutGeo, darkNutMat, false);
      nut.position.set(sx, 0.44 + dir * 0.235, 0.415);
      bankGroup.add(nut);

      const dBase = makeMesh('din_plug_led', bankDinBaseGeo, dinBaseMat, false);
      dBase.position.set(sx, cy, 0.466);
      bankGroup.add(dBase);

      const dClear = makeMesh('din_plug_led', bankDinClearGeo, clearDinMat, false);
      dClear.position.set(sx, cy, 0.502);
      bankGroup.add(dClear);

      const dGland = makeMesh('din_plug_led', bankGlandGeo, orangeGlandMat, false);
      dGland.position.set(sx, cy + dir * 0.04, 0.502);
      bankGroup.add(dGland);

      const dLed = makeMesh('din_plug_led', bankLedGeo, ledMat, false);
      dLed.position.set(sx, cy, 0.504);
      bankGroup.add(dLed);
    }
  });

  // 3 Connected Hydraulic Cylinders beside the 6-station manifold (Clamp, Inject, Eject)
  const bankCylDefs = [
    { pos: new THREE.Vector3(1.12, 0.68, 0.12), len: 0.68, r: 0.11 },
    { pos: new THREE.Vector3(1.12, 0.38, 0.12), len: 0.68, r: 0.11 },
    { pos: new THREE.Vector3(1.12, 0.1, 0.12), len: 0.56, r: 0.09 },
  ];
  const bankCylHandles = bankCylDefs.map((cfg) => {
    const mA = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.25 }));
    const mB = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.25 }));
    const h = makeCylinderClevis(
      bag,
      makeMesh,
      'connected_cylinder',
      cfg.pos,
      cfg.len,
      cfg.r,
      cylBodyMat,
      cylGlassMat,
      chromeMat,
      subplateDarkMat,
      mA,
      mB,
    );
    bankGroup.add(h.grp);
    // Feed pipes from manifold right face to cylinder
    const pipeMesh = makeMesh(
      'connected_cylinder',
      trackGeo(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.52, cfg.pos.y, 0.12),
            new THREE.Vector3(cfg.pos.x - cfg.len * 0.45, cfg.pos.y, 0.12),
          ]),
          8,
          0.018,
          8,
          false,
        ),
      ),
      chromeMat,
      false,
    );
    bankGroup.add(pipeMesh);
    return h;
  });

  // Dirty key to avoid re-uploading ISO canvas texture unnecessarily
  let lastIsoKey = '';

  const update = (state: DistributorState) => {
    singleGroup.visible = state.mode === 'SINGLE_4_2';
    doubleGroup.visible = state.mode === 'DOUBLE_4_3';
    bankGroup.visible = state.mode === 'BANK_MULTI';

    // Update ISO 1219 screen only when discrete states change
    const isoKey = `${state.mode}|${state.centerType}|${Math.sign(
      Math.abs(state.spoolPos) < 0.2 ? 0 : state.spoolPos,
    )}|${state.coilALedOn}|${state.coilBLedOn}`;
    if (isoKey !== lastIsoKey) {
      lastIsoKey = isoKey;
      drawIsoSymbolCanvas(
        isoCtx,
        state.mode,
        state.spoolPos,
        state.centerType,
        state.coilALedOn,
        state.coilBLedOn,
      );
      isoTex.needsUpdate = true;
    }

    if (state.mode === 'SINGLE_4_2') {
      sSolidCoverGroup.visible = !state.cutawayOpen;
      sYellowCutaway.visible = state.cutawayOpen;

      sSpoolGroup.position.x = -0.78 + state.spoolPos * 0.075;
      // Right return spring compresses when spool shifts right (+1)
      const compScale = state.spoolPos > 0 ? 1 - state.spoolPos * 0.34 : 1.04;
      sSpringGroup.scale.x = compScale;

      sCoilUnit.pin.position.x = -0.258 + (state.manualOverrideA ? 0.035 : 0);

      if (state.coilALedOn) {
        sCoilALedMat.color.setHex(0x4ade80);
        sCoilALedMat.emissive.setHex(0x22c55e);
        sCoilALedMat.emissiveIntensity = 1.9;
      } else {
        sCoilALedMat.color.setHex(0x1e293b);
        sCoilALedMat.emissive.setHex(0x000000);
        sCoilALedMat.emissiveIntensity = 0;
      }

      applyOilGalleryColor(sGalTMat, 'T');
      applyOilGalleryColor(sGalPMat, 'P');
      applyOilGalleryColor(sGalAMat, state.portAState);
      applyOilGalleryColor(sGalBMat, state.portBState);
      applyOilGalleryColor(sPipeAMat, state.portAState);
      applyOilGalleryColor(sPipeBMat, state.portBState);
      sCylinder.updateStroke(state.testCylinderPos, state.portAState, state.portBState);
    } else if (state.mode === 'DOUBLE_4_3') {
      dSolidCoverGroup.visible = !state.cutawayOpen;
      dYellowCutaway.visible = state.cutawayOpen;

      dSpoolGroup.position.x = -0.78 - state.spoolPos * 0.075;
      dSpringLeftGroup.scale.x = state.spoolPos > 0 ? 1 - state.spoolPos * 0.32 : 1;
      dSpringRightGroup.scale.x = state.spoolPos < 0 ? 1 + state.spoolPos * 0.32 : 1;

      dCoilAUnit.pin.position.x = -0.258 + (state.manualOverrideA ? 0.035 : 0);
      dCoilBUnit.pin.position.x = 0.258 - (state.manualOverrideB ? 0.035 : 0);

      if (state.coilALedOn) {
        dCoilALedMat.color.setHex(0x4ade80);
        dCoilALedMat.emissive.setHex(0x22c55e);
        dCoilALedMat.emissiveIntensity = 1.9;
      } else {
        dCoilALedMat.color.setHex(0x1e293b);
        dCoilALedMat.emissive.setHex(0x000000);
        dCoilALedMat.emissiveIntensity = 0;
      }

      if (state.coilBLedOn) {
        dCoilBLedMat.color.setHex(0xfbbf24);
        dCoilBLedMat.emissive.setHex(0xf59e0b);
        dCoilBLedMat.emissiveIntensity = 1.9;
      } else {
        dCoilBLedMat.color.setHex(0x1e293b);
        dCoilBLedMat.emissive.setHex(0x000000);
        dCoilBLedMat.emissiveIntensity = 0;
      }

      applyOilGalleryColor(dGalT1Mat, 'T');
      applyOilGalleryColor(dGalT2Mat, 'T');
      applyOilGalleryColor(dGalPMat, state.pumpToTankBypass ? 'T' : 'P');
      applyOilGalleryColor(dGalAMat, state.portAState);
      applyOilGalleryColor(dGalBMat, state.portBState);
      applyOilGalleryColor(dPipeAMat, state.portAState);
      applyOilGalleryColor(dPipeBMat, state.portBState);
      dCylinder.updateStroke(state.testCylinderPos, state.portAState, state.portBState);
    } else {
      bankHighlightRing.position.x = -1.35 + state.selectedStationIndex * 0.32;

      state.bankStationCommands.forEach((cmd, idx) => {
        const pair = bankCoilLedMats[idx];
        if (!pair) return;
        if (cmd === 'A') {
          pair.a.color.setHex(0x4ade80);
          pair.a.emissive.setHex(0x22c55e);
          pair.a.emissiveIntensity = 1.95;
          pair.b.color.setHex(0x1e293b);
          pair.b.emissive.setHex(0x000000);
          pair.b.emissiveIntensity = 0;
        } else if (cmd === 'B') {
          pair.a.color.setHex(0x1e293b);
          pair.a.emissive.setHex(0x000000);
          pair.a.emissiveIntensity = 0;
          pair.b.color.setHex(0xfbbf24);
          pair.b.emissive.setHex(0xf59e0b);
          pair.b.emissiveIntensity = 1.95;
        } else {
          pair.a.color.setHex(0x1e293b);
          pair.a.emissive.setHex(0x000000);
          pair.a.emissiveIntensity = 0;
          pair.b.color.setHex(0x1e293b);
          pair.b.emissive.setHex(0x000000);
          pair.b.emissiveIntensity = 0;
        }
      });

      const clampPortA =
        state.bankStationCommands[0] === 'A' || state.bankStationCommands[1] === 'A'
          ? 'P'
          : state.bankStationCommands[0] === 'B' || state.bankStationCommands[1] === 'B'
            ? 'T'
            : 'BLOCKED';
      const clampPortB =
        clampPortA === 'P' ? 'T' : clampPortA === 'T' ? 'P' : 'BLOCKED';
      bankCylHandles[0].updateStroke(state.clampCylinderPos, clampPortA, clampPortB);

      const injPortA =
        state.bankStationCommands[2] === 'A' || state.bankStationCommands[3] === 'A'
          ? 'P'
          : state.bankStationCommands[2] === 'B' || state.bankStationCommands[3] === 'B'
            ? 'T'
            : 'BLOCKED';
      const injPortB = injPortA === 'P' ? 'T' : injPortA === 'T' ? 'P' : 'BLOCKED';
      bankCylHandles[1].updateStroke(state.injectCylinderPos, injPortA, injPortB);

      const ejPortA =
        state.bankStationCommands[5] === 'A'
          ? 'P'
          : state.bankStationCommands[5] === 'B'
            ? 'T'
            : 'BLOCKED';
      const ejPortB = ejPortA === 'P' ? 'T' : ejPortA === 'T' ? 'P' : 'BLOCKED';
      bankCylHandles[2].updateStroke(state.ejectCylinderPos, ejPortA, ejPortB);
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
    partMaterials,
    update,
    dispose,
  };
}
