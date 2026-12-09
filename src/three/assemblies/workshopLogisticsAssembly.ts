import * as THREE from 'three';
import { MachinePartId } from '../../data/machineSchema';
import { WORLD_BOUNDS_CONFIGS } from '../worldBounds';

export interface WorkshopLogisticsHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partMaterials: Map<MachinePartId, THREE.MeshStandardMaterial[]>;
  dispose: () => void;
}

interface ResourceBag {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
}

function trackGeo<T extends THREE.BufferGeometry>(bag: ResourceBag, g: T): T {
  bag.geometries.add(g);
  return g;
}

function trackMat<T extends THREE.Material>(bag: ResourceBag, m: T): T {
  bag.materials.add(m);
  return m;
}

function trackTex<T extends THREE.Texture>(bag: ResourceBag, t: T): T {
  bag.textures.add(t);
  return t;
}

function createContactShadowTexture(bag: ResourceBag): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 120);
  grad.addColorStop(0, 'rgba(2, 6, 14, 0.7)');
  grad.addColorStop(0.55, 'rgba(2, 6, 14, 0.34)');
  grad.addColorStop(1, 'rgba(2, 6, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return trackTex(bag, tex);
}

function createDiamondPlateTexture(
  bag: ResourceBag,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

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

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 500);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(bag, tex);
}

function createScaleDisplayTexture(
  bag: ResourceBag,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 280;
  const ctx = canvas.getContext('2d')!;

  const bgGrad = ctx.createLinearGradient(0, 0, 512, 280);
  bgGrad.addColorStop(0, '#e2e8f0');
  bgGrad.addColorStop(0.5, '#cbd5e1');
  bgGrad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 280);

  ctx.fillStyle = '#334155';
  ctx.fillRect(16, 16, 480, 248);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 480, 248);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('BALANCE ÉLECTRONIQUE · MAX 150 kg · d=10 g', 28, 36);

  const rows = [
    { label: 'WEIGHT (kg)', val: '  0.00', y: 48, dot: true },
    { label: 'TARE / d(g)', val: '  0.00', y: 118, dot: true },
    { label: 'TOTAL (kg)', val: '  0.00', y: 188, dot: false },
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
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(42, r.y + 36, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#ff2a2a';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(r.val, 248, r.y + 46);
    ctx.textAlign = 'left';
  }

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
  tex.anisotropy = Math.min(8, maxAniso);
  return trackTex(bag, tex);
}

/**
 * Builds the clean Workshop Electronic Platform Scale (150 kg) positioned flush
 * against the actual Right Room Wall (x = 9.65, z = 0.68) with wall-mounted 220V
 * industrial power outlet and clean black diamond-plate weighing deck.
 */
export function buildWorkshopLogisticsAssembly(
  maxAniso: number,
  enableShadows: boolean,
): WorkshopLogisticsHandle {
  const bag: ResourceBag = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };

  const partMaterials = new Map<MachinePartId, THREE.MeshStandardMaterial[]>();
  const interactables: THREE.Object3D[] = [];

  const createMat = (
    params: THREE.MeshStandardMaterialParameters,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(bag, new THREE.MeshStandardMaterial(params));
    const list = partMaterials.get('barrel_hopper') ?? [];
    list.push(mat);
    partMaterials.set('barrel_hopper', list);
    return mat;
  };

  const makeMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    labelArabic: string,
    castShadow = true,
    receiveShadow = true,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = enableShadows && castShadow;
    mesh.receiveShadow = enableShadows && receiveShadow;
    mesh.userData.machinePartId = 'barrel_hopper';
    mesh.userData.workshopPropLabel = labelArabic;
    interactables.push(mesh);
    return mesh;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'WorkshopLogisticsAssembly';

  const contactTex = createContactShadowTexture(bag);
  const contactMat = trackMat(
    bag,
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  const scaleBlackEnamelMat = createMat({
    color: 0x141922,
    roughness: 0.28,
    metalness: 0.65,
  });
  const scaleDiamondPlateMat = createMat({
    map: createDiamondPlateTexture(bag, maxAniso),
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0.7,
  });
  const scaleStainlessMat = createMat({
    color: 0xdbe2ec,
    roughness: 0.22,
    metalness: 0.85,
  });
  const scaleCordMat = createMat({
    color: 0x0b0f17,
    roughness: 0.65,
    metalness: 0.1,
  });
  const scaleDisplayFaceMat = createMat({
    map: createScaleDisplayTexture(bag, maxAniso),
    color: 0xffffff,
    roughness: 0.24,
    metalness: 0.16,
  });

  // Compute exact Right Room Wall X from WORLD_BOUNDS_CONFIGS.MACHINE (single source of truth)
  const machineRoom = WORLD_BOUNDS_CONFIGS.MACHINE;
  const rightWallX = machineRoom.center[0] + machineRoom.roomWidth / 2;
  const outletX = rightWallX - 0.12;
  const scaleX = rightWallX - 0.74;

  // 220V Industrial Socket Box mounted flush on Right Room Wall (inward of dado)
  const wallSocketBox = makeMesh(
    trackGeo(bag, new THREE.BoxGeometry(0.08, 0.16, 0.14)),
    scaleStainlessMat,
    'مأخذ كهرباء الميزان 220V على جدار الغرفة',
    false,
    true,
  );
  wallSocketBox.position.set(outletX, 0.78, 0.12);
  rootGroup.add(wallSocketBox);

  const wallPowerCordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(outletX - 0.04, 0.76, 0.12),
    new THREE.Vector3(outletX - 0.1, 0.42, 0.24),
    new THREE.Vector3(outletX - 0.23, 0.14, 0.36),
    new THREE.Vector3(scaleX + 0.27, 0.12, 0.48),
  ]);
  const wallPowerCord = makeMesh(
    trackGeo(bag, new THREE.TubeGeometry(wallPowerCordCurve, 18, 0.011, 8, false)),
    scaleCordMat,
    'كابل تغذية الميزان 220V',
    false,
    false,
  );
  rootGroup.add(wallPowerCord);

  // Clean 150 kg Electronic Platform Scale flush against Right Room Wall
  const scaleGroup = new THREE.Group();
  scaleGroup.name = 'WorkshopElectronicPlatformScale150kg';
  scaleGroup.position.set(scaleX, 0, 0.68);
  scaleGroup.rotation.y = -Math.PI * 0.5;
  rootGroup.add(scaleGroup);

  const scaleShadow = new THREE.Mesh(
    trackGeo(bag, new THREE.PlaneGeometry(0.95, 1.25)),
    contactMat,
  );
  scaleShadow.rotation.x = -Math.PI / 2;
  scaleShadow.position.set(0, 0.012, -0.05);
  scaleShadow.renderOrder = 1;
  scaleGroup.add(scaleShadow);

  const footPadGeo = trackGeo(bag, new THREE.CylinderGeometry(0.048, 0.054, 0.026, 16));
  const footStemGeo = trackGeo(bag, new THREE.CylinderGeometry(0.018, 0.018, 0.045, 12));
  const cornerBlockGeo = trackGeo(bag, new THREE.BoxGeometry(0.085, 0.036, 0.085));
  for (const fx of [-0.24, 0.24]) {
    for (const fz of [-0.31, 0.31]) {
      const pad = makeMesh(footPadGeo, scaleStainlessMat, 'ميزان أرضي إلكتروني 150 kg', false);
      pad.position.set(fx, 0.013, fz);
      scaleGroup.add(pad);

      const stem = makeMesh(footStemGeo, scaleStainlessMat, 'ميزان أرضي إلكتروني 150 kg', false);
      stem.position.set(fx, 0.038, fz);
      scaleGroup.add(stem);

      const blk = makeMesh(cornerBlockGeo, scaleBlackEnamelMat, 'ميزان أرضي إلكتروني 150 kg', false);
      blk.position.set(fx, 0.064, fz);
      scaleGroup.add(blk);
    }
  }

  const scaleSubChassis = makeMesh(
    trackGeo(bag, new THREE.BoxGeometry(0.56, 0.045, 0.72)),
    scaleBlackEnamelMat,
    'ميزان أرضي إلكتروني 150 kg',
  );
  scaleSubChassis.position.set(0, 0.086, 0);
  scaleGroup.add(scaleSubChassis);

  const scalePlatformTop = makeMesh(
    trackGeo(bag, new THREE.BoxGeometry(0.64, 0.072, 0.82)),
    scaleDiamondPlateMat,
    'منصة الميزان الفولاذية (150 kg)',
  );
  scalePlatformTop.position.set(0, 0.145, 0);
  scaleGroup.add(scalePlatformTop);

  const mastBaseCollar = makeMesh(
    trackGeo(bag, new THREE.BoxGeometry(0.15, 0.11, 0.15)),
    scaleBlackEnamelMat,
    'ميزان أرضي إلكتروني 150 kg',
  );
  mastBaseCollar.position.set(0, 0.185, -0.46);
  scaleGroup.add(mastBaseCollar);

  const clampBoltGeo = trackGeo(bag, new THREE.CylinderGeometry(0.014, 0.014, 0.17, 12));
  clampBoltGeo.rotateZ(Math.PI / 2);
  for (const by of [0.16, 0.21]) {
    const bolt = makeMesh(clampBoltGeo, scaleStainlessMat, 'ميزان أرضي إلكتروني 150 kg', false);
    bolt.position.set(0, by, -0.42);
    scaleGroup.add(bolt);
  }

  const loadCellCordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 0.11, -0.37),
    new THREE.Vector3(0.16, 0.13, -0.4),
    new THREE.Vector3(0.14, 0.21, -0.45),
    new THREE.Vector3(0.03, 0.24, -0.46),
  ]);
  const loadCellCord = makeMesh(
    trackGeo(bag, new THREE.TubeGeometry(loadCellCordCurve, 14, 0.009, 8, false)),
    scaleCordMat,
    'كابل خلية الوزن',
    false,
  );
  scaleGroup.add(loadCellCord);

  const scaleColumnMast = makeMesh(
    trackGeo(bag, new THREE.BoxGeometry(0.088, 1.09, 0.088)),
    scaleBlackEnamelMat,
    'عمود شاشة الميزان',
  );
  scaleColumnMast.position.set(0, 0.785, -0.46);
  scaleGroup.add(scaleColumnMast);

  const mastTopBracket = makeMesh(
    trackGeo(bag, new THREE.BoxGeometry(0.11, 0.09, 0.12)),
    scaleBlackEnamelMat,
    'عمود شاشة الميزان',
    false,
  );
  mastTopBracket.position.set(0, 1.375, -0.45);
  scaleGroup.add(mastTopBracket);

  const indicatorHeadGroup = new THREE.Group();
  indicatorHeadGroup.position.set(0, 1.44, -0.41);
  indicatorHeadGroup.rotation.x = -0.32;
  scaleGroup.add(indicatorHeadGroup);

  const indicatorShell = makeMesh(
    trackGeo(bag, new THREE.BoxGeometry(0.46, 0.26, 0.1)),
    scaleStainlessMat,
    'شاشة قراءة الوزن الرقمية (150 kg)',
  );
  indicatorHeadGroup.add(indicatorShell);

  const indicatorBack = makeMesh(
    trackGeo(bag, new THREE.BoxGeometry(0.42, 0.22, 0.036)),
    scaleBlackEnamelMat,
    'شاشة قراءة الوزن الرقمية (150 kg)',
    false,
  );
  indicatorBack.position.set(0, 0, -0.068);
  indicatorHeadGroup.add(indicatorBack);

  const indicatorFace = makeMesh(
    trackGeo(bag, new THREE.PlaneGeometry(0.43, 0.235)),
    scaleDisplayFaceMat,
    'شاشة قراءة الوزن الرقمية (150 kg)',
    false,
  );
  indicatorFace.position.set(0, 0, 0.056);
  indicatorHeadGroup.add(indicatorFace);

  return {
    rootGroup,
    interactables,
    partMaterials,
    dispose: () => {
      for (const g of bag.geometries) g.dispose();
      for (const m of bag.materials) m.dispose();
      for (const t of bag.textures) t.dispose();
      bag.geometries.clear();
      bag.materials.clear();
      bag.textures.clear();
    },
  };
}
