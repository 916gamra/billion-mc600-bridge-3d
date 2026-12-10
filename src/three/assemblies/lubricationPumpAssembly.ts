import * as THREE from 'three';
import {
  LubePumpPartId,
  LubePumpState,
  findLubePumpPartById,
  pressureToNeedleAngleRad,
} from './lubricationPumpState';

export interface LubricationPumpBuildOptions {
  maxAnisotropy?: number;
  /**
   * When embedded inside the full BILLION machine scene, pass 'lubrication_unit'
   * so machine raycasting maps all meshes to the parent MachinePartId.
   * When omitted (standalone studio mode), each sub-assembly carries its own LubePumpPartId.
   */
  embeddedPartId?: string;
  isSoftwareGl?: boolean;
}

export interface LubricationPumpHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partMaterials: Map<LubePumpPartId, THREE.MeshStandardMaterial[]>;
  update: (state: LubePumpState, dtSec: number) => void;
  setHighlight: (
    selectedPart: LubePumpPartId | null,
    hoveredPart: LubePumpPartId | null,
  ) => void;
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

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

/**
 * Generates authentic front tank screen-print decal (HIGH / LOW red ticks,
 * viscosity caution 30cSt-250cSt, MIRAN / IGLAN industrial markings).
 */
function createTankScaleTexture(bag: ResourceBag, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Left red graduation scale (HIGH -> LOW)
  const scaleX = 115;
  ctx.strokeStyle = '#dc2626';
  ctx.fillStyle = '#dc2626';
  ctx.lineWidth = 4;

  ctx.font = 'bold 34px monospace';
  ctx.fillText('HIGH', scaleX - 8, 128);

  for (let i = 0; i <= 14; i++) {
    const y = 152 + i * 33;
    const isMajor = i % 2 === 0;
    ctx.beginPath();
    ctx.moveTo(scaleX, y);
    ctx.lineTo(scaleX + (isMajor ? 145 : 75), y);
    ctx.stroke();
  }

  ctx.font = 'bold 34px monospace';
  ctx.fillText('LOW', scaleX, 658);

  // Right industrial CAUTION block (matching MIRAN 3L tank photo)
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('CAUTION  ·  تنبيه', 540, 145);

  ctx.fillStyle = '#991b1b';
  ctx.font = '600 22px monospace';
  const lines = [
    '1. Bleed air from outlet before work',
    '2. Oil viscosity: 30cSt - 250cSt',
    '   Mobil Vactra 3 (ISO L G 150)',
    '3. Use clean oil only — clean mesh',
    '   strainer if flow rate drops',
    '4. Motor thermal auto-protection',
    '   220V AC · 50Hz · EK112T R3',
  ];
  lines.forEach((line, idx) => {
    ctx.fillText(line, 505, 198 + idx * 42);
  });

  // Bottom-right MIRAN / BILLION H485 badge
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText('MIRAN · 3L', 590, 625);
  ctx.font = '600 22px monospace';
  ctx.fillText('GRAISSAGE CENTRALISE', 555, 662);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 4);
  return trackTex(bag, tex);
}

/**
 * Generates perforated stainless steel strainer mesh texture.
 */
function createStrainerMeshTexture(bag: ResourceBag): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#1e293b';
  const step = 12;
  for (let y = 6; y < 256; y += step) {
    for (let x = 6; x < 256; x += step) {
      ctx.beginPath();
      ctx.arc(x + ((y / step) % 2) * 4, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return trackTex(bag, tex);
}

/**
 * Generates authentic 0-50 kg/cm² / 0-700 PSI analog manometer dial texture.
 */
function createManometerDialTexture(bag: ResourceBag, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  // Off-white gauge face
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  // Outer PSI ring (red/slate subtle)
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, (135 * Math.PI) / 180, (405 * Math.PI) / 180);
  ctx.stroke();

  // Green operating band (12 - 30 kg/cm²)
  const startDeg = 135;
  const sweepDeg = 270;
  const bandStart = ((startDeg + (12 / 50) * sweepDeg) * Math.PI) / 180;
  const bandEnd = ((startDeg + (30 / 50) * sweepDeg) * Math.PI) / 180;
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 198, bandStart, bandEnd);
  ctx.stroke();

  // Red overpressure band (40 - 50 kg/cm²)
  const redStart = ((startDeg + (40 / 50) * sweepDeg) * Math.PI) / 180;
  const redEnd = ((startDeg + sweepDeg) * Math.PI) / 180;
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 198, redStart, redEnd);
  ctx.stroke();

  // Ticks & numbers 0, 10, 20, 30, 40, 50 kg/cm²
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= 50; v += 2) {
    const rad = ((startDeg + (v / 50) * sweepDeg) * Math.PI) / 180;
    const isMajor = v % 10 === 0;
    const rOuter = 190;
    const rInner = isMajor ? 156 : 172;
    ctx.strokeStyle = v >= 40 ? '#b91c1c' : '#0f172a';
    ctx.lineWidth = isMajor ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
    ctx.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
    ctx.stroke();

    if (isMajor) {
      ctx.fillStyle = v >= 40 ? '#b91c1c' : '#0f172a';
      ctx.font = 'bold 34px monospace';
      ctx.fillText(
        String(v),
        cx + Math.cos(rad) * 124,
        cy + Math.sin(rad) * 124,
      );
    }
  }

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESSURE', cx, cy - 52);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('MIRAN', cx, cy + 70);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('kg/cm²', cx, cy + 104);
  ctx.font = '600 18px monospace';
  ctx.fillText('0 - 5 MPa', cx, cy + 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 4);
  return trackTex(bag, tex);
}

/**
 * Generates blue front faceplate for the MIRAN / IGLAN digital controller box.
 */
function createControllerFaceplateTexture(
  bag: ResourceBag,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Royal industrial blue background
  ctx.fillStyle = '#1e4fa3';
  ctx.fillRect(0, 0, 512, 384);

  // Subtle metallic white inner border
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 484, 356);

  // Header brand
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MIRAN · IGLAN', 256, 62);

  // Dual black 7-segment display windows (RUN / INT)
  ctx.fillStyle = '#090d14';
  ctx.fillRect(46, 92, 186, 84);
  ctx.fillRect(280, 92, 186, 84);

  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('RUN (SEC)', 139, 114);
  ctx.fillText('INT (MIN)', 373, 114);

  ctx.fillStyle = '#ef4444';
  ctx.font = 'bold 46px monospace';
  ctx.fillText('015', 139, 158);
  ctx.fillText('015', 373, 158);

  // Labels under real 3D LED domes
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('POWER', 112, 266);
  ctx.fillText('ALARM', 400, 266);

  // 4 tactile keypad buttons at bottom
  const btnLabels = ['SET', '▲', '▼', 'RST'];
  btnLabels.forEach((lbl, i) => {
    const bx = 66 + i * 100;
    ctx.fillStyle = i === 0 ? '#16a34a' : i === 3 ? '#dc2626' : '#0284c7';
    ctx.fillRect(bx, 294, 76, 52);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, 294, 76, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(lbl, bx + 38, 327);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 4);
  return trackTex(bag, tex);
}

/**
 * Generates crisp Crouzet 83106 label on the micro-switch inside the junction box.
 */
function createMicroswitchTexture(bag: ResourceBag): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#3f3f46';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fillStyle = '#d4d4d8';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CROUZET', 128, 48);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('83106', 128, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return trackTex(bag, tex);
}

/**
 * Generates yellow-and-green striped PE protective earth cable texture.
 */
function createEarthWireTexture(bag: ResourceBag): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#16a34a';
  for (let x = -32; x < 160; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 12, 0);
    ctx.lineTo(x + 26, 32);
    ctx.lineTo(x + 14, 32);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return trackTex(bag, tex);
}

/**
 * Modular, reusable procedural 3D builder for the 3L 220V AC Centralized
 * Lubrication Pump (`Pompe de Graissage` MIRAN/IGLAN + real workshop cast-aluminum
 * internal junction box with Domino 5P, copper-coil relay, and Crouzet 83106).
 *
 * Local coordinate origin: centered in X/Z, base rubber feet flush at Y = 0.
 * Overall envelope: ~0.78W × 0.88H × 0.50D.
 */
export function buildLubricationPumpAssembly(
  options: LubricationPumpBuildOptions = {},
): LubricationPumpHandle {
  const maxAniso = options.maxAnisotropy ?? 4;
  const embeddedPartId = options.embeddedPartId;

  const bag: ResourceBag = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'CentralLubricationPump3L';

  const interactables: THREE.Object3D[] = [];
  const partMaterials = new Map<LubePumpPartId, THREE.MeshStandardMaterial[]>();
  const baseEmissiveHex = new Map<THREE.MeshStandardMaterial, number>();

  const registerMat = <T extends THREE.MeshStandardMaterial>(
    subPartId: LubePumpPartId,
    mat: T,
  ): T => {
    trackMat(bag, mat);
    const list = partMaterials.get(subPartId) ?? [];
    list.push(mat);
    partMaterials.set(subPartId, list);
    baseEmissiveHex.set(mat, mat.emissive.getHex());
    return mat;
  };

  const attachMesh = (
    subPartId: LubePumpPartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = true,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.userData = embeddedPartId
      ? {
          partId: embeddedPartId,
          machinePartId: embeddedPartId,
          lubeSubPartId: subPartId,
        }
      : { lubePartId: subPartId };
    interactables.push(mesh);
    return mesh;
  };

  // ── Shared Industrial PBR Materials ───────────────────────────────────────
  const castAlumTankFlangeMat = registerMat(
    'tank_reservoir',
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.36,
      metalness: 0.78,
    }),
  );
  const darkGasketMat = registerMat(
    'tank_reservoir',
    new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.82,
      metalness: 0.08,
    }),
  );
  const tankGlassMat = registerMat(
    'tank_reservoir',
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      roughness: 0.09,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const amberOilMat = registerMat(
    'tank_reservoir',
    new THREE.MeshStandardMaterial({
      color: 0xd9921e,
      roughness: 0.16,
      metalness: 0.05,
      transparent: true,
      opacity: 0.68,
    }),
  );
  const oilMeniscusMat = registerMat(
    'tank_reservoir',
    new THREE.MeshStandardMaterial({
      color: 0xf5b942,
      roughness: 0.1,
      metalness: 0.12,
      transparent: true,
      opacity: 0.84,
    }),
  );
  const hexBoltMat = registerMat(
    'tank_reservoir',
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );

  // ── 1. Clear 3L Graduated Tank & Cast Aluminum Top Flange ──────────────────
  const tankW = 0.64;
  const tankD = 0.42;
  const tankH = 0.46;
  const footH = 0.024;
  const flangeY = footH + tankH; // 0.484

  // Bottom molded polycarbonate base pad + 4 corner feet
  const footGeo = trackGeo(bag, new THREE.CylinderGeometry(0.036, 0.042, footH, 14));
  for (const fx of [-0.25, 0.25]) {
    for (const fz of [-0.15, 0.15]) {
      const foot = attachMesh('tank_reservoir', footGeo, darkGasketMat, false);
      foot.position.set(fx, footH / 2, fz);
      rootGroup.add(foot);
    }
  }

  // Clear rounded polycarbonate tank shell (extruded along Z then rotated upright)
  const tankShape = createRoundedRectShape(tankW, tankD, 0.045);
  const tankGeo = trackGeo(
    bag,
    new THREE.ExtrudeGeometry(tankShape, {
      depth: tankH,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    }),
  );
  tankGeo.rotateX(-Math.PI / 2);
  const tankMesh = attachMesh('tank_reservoir', tankGeo, tankGlassMat, false);
  tankMesh.position.set(0, footH, 0);
  tankMesh.renderOrder = 6;
  rootGroup.add(tankMesh);

  // Tank bottom interior clear floor tint
  const tankBottomFloor = attachMesh(
    'tank_reservoir',
    trackGeo(bag, new THREE.BoxGeometry(tankW - 0.04, 0.014, tankD - 0.04)),
    castAlumTankFlangeMat,
    false,
  );
  tankBottomFloor.position.set(0, footH + 0.008, 0);
  rootGroup.add(tankBottomFloor);

  // Front graduated HIGH/LOW & CAUTION decal printed on clear tank face
  const tankDecalMat = trackMat(
    bag,
    new THREE.MeshBasicMaterial({
      map: createTankScaleTexture(bag, maxAniso),
      transparent: true,
      depthWrite: false,
    }),
  );
  const tankDecal = new THREE.Mesh(
    trackGeo(bag, new THREE.PlaneGeometry(tankW - 0.05, tankH - 0.04)),
    tankDecalMat,
  );
  tankDecal.position.set(0, footH + tankH * 0.5, tankD / 2 + 0.013);
  tankDecal.renderOrder = 7;
  rootGroup.add(tankDecal);

  // Dynamic Amber Mobil Vactra 3 Oil Volume inside tank
  const oilMaxH = tankH - 0.06;
  const oilVolumeGroup = new THREE.Group();
  oilVolumeGroup.position.set(0, footH + 0.016, 0);
  rootGroup.add(oilVolumeGroup);

  const oilBodyGeo = trackGeo(
    bag,
    new THREE.BoxGeometry(tankW - 0.055, oilMaxH, tankD - 0.055),
  );
  oilBodyGeo.translate(0, oilMaxH / 2, 0);
  const oilBodyMesh = attachMesh('tank_reservoir', oilBodyGeo, amberOilMat, false);
  oilBodyMesh.renderOrder = 3;
  oilVolumeGroup.add(oilBodyMesh);

  const oilSurfaceMesh = attachMesh(
    'tank_reservoir',
    trackGeo(bag, new THREE.PlaneGeometry(tankW - 0.058, tankD - 0.058)),
    oilMeniscusMat,
    false,
  );
  oilSurfaceMesh.rotation.x = -Math.PI / 2;
  oilSurfaceMesh.position.y = oilMaxH;
  oilSurfaceMesh.renderOrder = 4;
  oilVolumeGroup.add(oilSurfaceMesh);

  // Black rubber sealing gasket under top flange
  const gasketMesh = attachMesh(
    'tank_reservoir',
    trackGeo(bag, new THREE.BoxGeometry(tankW + 0.03, 0.016, tankD + 0.03)),
    darkGasketMat,
  );
  gasketMesh.position.set(0, flangeY + 0.008, 0);
  rootGroup.add(gasketMesh);

  // Die-cast aluminum top flange plate
  const flangeH = 0.042;
  const flangeTopY = flangeY + 0.016 + flangeH; // 0.542
  const flangeMesh = attachMesh(
    'tank_reservoir',
    trackGeo(bag, new THREE.BoxGeometry(tankW + 0.06, flangeH, tankD + 0.05)),
    castAlumTankFlangeMat,
  );
  flangeMesh.position.set(0, flangeY + 0.016 + flangeH / 2, 0);
  rootGroup.add(flangeMesh);

  // Left & right mounting ear brackets
  const earGeo = trackGeo(bag, new THREE.BoxGeometry(0.055, 0.022, 0.11));
  for (const sx of [-1, 1]) {
    const ear = attachMesh('tank_reservoir', earGeo, castAlumTankFlangeMat);
    ear.position.set(sx * (tankW / 2 + 0.045), flangeTopY - 0.012, -0.11);
    rootGroup.add(ear);
  }

  // 4 corner hex bolts clamping the top flange
  const boltGeo = trackGeo(bag, new THREE.CylinderGeometry(0.016, 0.016, 0.018, 6));
  for (const bx of [-0.31, 0.31]) {
    for (const bz of [-0.19, 0.19]) {
      const bolt = attachMesh('tank_reservoir', boltGeo, hexBoltMat, false);
      bolt.position.set(bx, flangeTopY + 0.009, bz);
      rootGroup.add(bolt);
    }
  }

  // ── 2. Yellow Ribbed Filler Cap + Stainless Ball-Chain + Mesh Strainer ────
  const yellowCapMat = registerMat(
    'filler_cap_strainer',
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.34,
      metalness: 0.08,
    }),
  );
  const strainerMeshMat = registerMat(
    'filler_cap_strainer',
    new THREE.MeshStandardMaterial({
      map: createStrainerMeshTexture(bag),
      color: 0xe2e8f0,
      roughness: 0.38,
      metalness: 0.72,
    }),
  );
  const chainSteelMat = registerMat(
    'filler_cap_strainer',
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.22,
      metalness: 0.92,
    }),
  );

  const fillerX = -0.21;
  const fillerZ = 0.115;

  // Cap collar & main ribbed lid
  const capBase = attachMesh(
    'filler_cap_strainer',
    trackGeo(bag, new THREE.CylinderGeometry(0.056, 0.062, 0.022, 20)),
    yellowCapMat,
  );
  capBase.position.set(fillerX, flangeTopY + 0.011, fillerZ);
  rootGroup.add(capBase);

  const capTop = attachMesh(
    'filler_cap_strainer',
    trackGeo(bag, new THREE.CylinderGeometry(0.05, 0.054, 0.032, 20)),
    yellowCapMat,
  );
  capTop.position.set(fillerX, flangeTopY + 0.036, fillerZ);
  rootGroup.add(capTop);

  // Knurled grip ribs around yellow cap
  const ribGeo = trackGeo(bag, new THREE.BoxGeometry(0.008, 0.03, 0.012));
  for (let r = 0; r < 10; r++) {
    const a = (r / 10) * Math.PI * 2;
    const rib = attachMesh('filler_cap_strainer', ribGeo, yellowCapMat, false);
    rib.position.set(
      fillerX + Math.cos(a) * 0.052,
      flangeTopY + 0.036,
      fillerZ + Math.sin(a) * 0.052,
    );
    rib.rotation.y = -a;
    rootGroup.add(rib);
  }

  // Hanging stainless steel ball-chain (InstancedMesh, 18 links along catenary)
  const chainBallGeo = trackGeo(bag, new THREE.SphereGeometry(0.0065, 8, 8));
  const chainInst = new THREE.InstancedMesh(chainBallGeo, chainSteelMat, 18);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const cx =
      t < 0.35
        ? THREE.MathUtils.lerp(fillerX - 0.048, -tankW / 2 - 0.038, t / 0.35)
        : -tankW / 2 - 0.038 + Math.sin((t - 0.35) * Math.PI) * 0.018;
    const cy =
      t < 0.35
        ? flangeTopY + 0.035 - (t / 0.35) * 0.045
        : flangeTopY - 0.01 - ((t - 0.35) / 0.65) * 0.25;
    const cz = fillerZ + (t < 0.35 ? 0 : Math.sin(t * 4) * 0.008);
    dummy.position.set(cx, cy, cz);
    dummy.updateMatrix();
    chainInst.setMatrixAt(i, dummy.matrix);
  }
  chainInst.instanceMatrix.needsUpdate = true;
  chainInst.userData = embeddedPartId
    ? {
        partId: embeddedPartId,
        machinePartId: embeddedPartId,
        lubeSubPartId: 'filler_cap_strainer',
      }
    : { lubePartId: 'filler_cap_strainer' };
  interactables.push(chainInst);
  rootGroup.add(chainInst);

  // Internal cylindrical perforated mesh suction strainer basket directly under filler cap
  const strainerH = 0.24;
  const strainerCyl = attachMesh(
    'filler_cap_strainer',
    trackGeo(bag, new THREE.CylinderGeometry(0.048, 0.045, strainerH, 20)),
    strainerMeshMat,
    false,
  );
  strainerCyl.position.set(fillerX, flangeY - strainerH / 2, fillerZ);
  strainerCyl.renderOrder = 2;
  rootGroup.add(strainerCyl);

  const strainerBottomCap = attachMesh(
    'filler_cap_strainer',
    trackGeo(bag, new THREE.CylinderGeometry(0.048, 0.048, 0.016, 18)),
    chainSteelMat,
    false,
  );
  strainerBottomCap.position.set(fillerX, flangeY - strainerH - 0.008, fillerZ);
  rootGroup.add(strainerBottomCap);

  // ── 3. Vertical Magnetic Float Level Switch Rod (X10) ────────────────────
  const floatRodMat = registerMat(
    'float_level_switch',
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.9,
    }),
  );
  const floatBobMat = registerMat(
    'float_level_switch',
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.2,
    }),
  );
  const floatRingMat = registerMat(
    'float_level_switch',
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      roughness: 0.3,
      metalness: 0.15,
    }),
  );

  const tagX10Float = (m: THREE.Object3D) => {
    m.userData.sensorXvCode = 'XV-21';
    m.userData.junctionBoxId = 'JB-03';
  };
  const floatX = -0.11;
  const floatZ = 0.11;
  const floatRodH = tankH - 0.07;
  const floatRod = attachMesh(
    'float_level_switch',
    trackGeo(bag, new THREE.CylinderGeometry(0.0075, 0.0075, floatRodH, 12)),
    floatRodMat,
    false,
  );
  floatRod.position.set(floatX, flangeY - floatRodH / 2, floatZ);
  tagX10Float(floatRod);
  rootGroup.add(floatRod);

  // Sliding magnetic float assembly driven by state.oilLevelNorm
  const floatBobGroup = new THREE.Group();
  floatBobGroup.position.set(floatX, footH + 0.25, floatZ);
  rootGroup.add(floatBobGroup);

  const floatBob = attachMesh(
    'float_level_switch',
    trackGeo(bag, new THREE.CylinderGeometry(0.026, 0.026, 0.044, 16)),
    floatBobMat,
    false,
  );
  tagX10Float(floatBob);
  floatBobGroup.add(floatBob);

  const floatAccentRing = attachMesh(
    'float_level_switch',
    trackGeo(bag, new THREE.CylinderGeometry(0.028, 0.028, 0.01, 16)),
    floatRingMat,
    false,
  );
  tagX10Float(floatAccentRing);
  floatBobGroup.add(floatAccentRing);

  // Lower limit E-clip stop on float rod
  const floatStop = attachMesh(
    'float_level_switch',
    trackGeo(bag, new THREE.CylinderGeometry(0.016, 0.016, 0.01, 12)),
    floatRodMat,
    false,
  );
  floatStop.position.set(floatX, footH + 0.06, floatZ);
  tagX10Float(floatStop);
  rootGroup.add(floatStop);

  // ── 4. Internal Submerged Piston Pump + Relief Valve + Steel Pickup ──────
  const pumpAlumMat = registerMat(
    'internal_piston_pump',
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.34,
      metalness: 0.82,
    }),
  );
  const pumpBrassMat = registerMat(
    'internal_piston_pump',
    new THREE.MeshStandardMaterial({
      color: 0xd4a024,
      roughness: 0.28,
      metalness: 0.86,
    }),
  );

  const pumpX = 0.05;
  const pumpZ = 0.01;

  // Vertical machined pump column submerged inside tank
  const pumpColumn = attachMesh(
    'internal_piston_pump',
    trackGeo(bag, new THREE.CylinderGeometry(0.056, 0.056, 0.28, 20)),
    pumpAlumMat,
    false,
  );
  pumpColumn.position.set(pumpX, flangeY - 0.145, pumpZ);
  rootGroup.add(pumpColumn);

  // Spinning rotor shaft visible in lower pump window
  const rotorShaftGroup = new THREE.Group();
  rotorShaftGroup.position.set(pumpX, flangeY - 0.31, pumpZ);
  rootGroup.add(rotorShaftGroup);

  const rotorShaft = attachMesh(
    'internal_piston_pump',
    trackGeo(bag, new THREE.CylinderGeometry(0.022, 0.022, 0.1, 12)),
    hexBoltMat,
    false,
  );
  rotorShaftGroup.add(rotorShaft);

  const rotorCrossPin = attachMesh(
    'internal_piston_pump',
    trackGeo(bag, new THREE.BoxGeometry(0.068, 0.014, 0.014)),
    pumpBrassMat,
    false,
  );
  rotorShaftGroup.add(rotorCrossPin);

  // Bottom submerged gear-pump pickup housing
  const pickupBlock = attachMesh(
    'internal_piston_pump',
    trackGeo(bag, new THREE.BoxGeometry(0.16, 0.075, 0.13)),
    pumpAlumMat,
    false,
  );
  pickupBlock.position.set(pumpX + 0.04, footH + 0.062, pumpZ);
  rootGroup.add(pickupBlock);

  // Brass relief valve body & hex cap protruding horizontally from pump column
  const reliefValve = attachMesh(
    'internal_piston_pump',
    trackGeo(bag, new THREE.CylinderGeometry(0.018, 0.018, 0.095, 6)),
    pumpBrassMat,
    false,
  );
  reliefValve.rotation.z = Math.PI / 2;
  reliefValve.position.set(pumpX + 0.088, flangeY - 0.11, pumpZ + 0.02);
  rootGroup.add(reliefValve);

  // Stainless steel vertical return/discharge riser pipe inside tank
  const riserPipe = attachMesh(
    'internal_piston_pump',
    trackGeo(bag, new THREE.CylinderGeometry(0.012, 0.012, 0.33, 12)),
    floatRodMat,
    false,
  );
  riserPipe.position.set(pumpX + 0.15, flangeY - 0.17, pumpZ + 0.02);
  rootGroup.add(riserPipe);

  // Top brass bleed/check hex plug on flange right above pump column
  const topHexPlug = attachMesh(
    'internal_piston_pump',
    trackGeo(bag, new THREE.CylinderGeometry(0.022, 0.022, 0.062, 6)),
    pumpBrassMat,
  );
  topHexPlug.position.set(pumpX - 0.04, flangeTopY + 0.031, 0.095);
  rootGroup.add(topHexPlug);

  // ── 5. Ribbed 220V AC Aluminum Motor Cylinder ────────────────────────────
  const motorSilverMat = registerMat(
    'ac_motor_220v',
    new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.3,
      metalness: 0.84,
    }),
  );
  const motorCapMat = registerMat(
    'ac_motor_220v',
    new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.4,
      metalness: 0.72,
    }),
  );

  const motorX = 0.095;
  const motorZ = -0.055;
  const motorH = 0.265;
  const motorR = 0.092;

  const motorCore = attachMesh(
    'ac_motor_220v',
    trackGeo(bag, new THREE.CylinderGeometry(motorR, motorR, motorH, 24)),
    motorSilverMat,
  );
  motorCore.position.set(motorX, flangeTopY + motorH / 2, motorZ);
  rootGroup.add(motorCore);

  // 16 vertical aluminum cooling fins (InstancedMesh)
  const finGeo = trackGeo(bag, new THREE.BoxGeometry(0.008, motorH - 0.04, 0.018));
  const finsInst = new THREE.InstancedMesh(finGeo, motorSilverMat, 16);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    dummy.position.set(
      motorX + Math.cos(a) * (motorR + 0.005),
      flangeTopY + motorH / 2,
      motorZ + Math.sin(a) * (motorR + 0.005),
    );
    dummy.rotation.set(0, -a + Math.PI / 2, 0);
    dummy.updateMatrix();
    finsInst.setMatrixAt(i, dummy.matrix);
  }
  finsInst.instanceMatrix.needsUpdate = true;
  finsInst.userData = embeddedPartId
    ? {
        partId: embeddedPartId,
        machinePartId: embeddedPartId,
        lubeSubPartId: 'ac_motor_220v',
      }
    : { lubePartId: 'ac_motor_220v' };
  interactables.push(finsInst);
  rootGroup.add(finsInst);

  // Domed top motor end-bell
  const motorDome = attachMesh(
    'ac_motor_220v',
    trackGeo(bag, new THREE.CylinderGeometry(motorR * 0.84, motorR, 0.032, 24)),
    motorCapMat,
  );
  motorDome.position.set(motorX, flangeTopY + motorH + 0.016, motorZ);
  rootGroup.add(motorDome);

  // ── 6. Analog Pressure Manometer (0-50 kg/cm²) with Live Needle ──────────
  const gaugeBezelMat = registerMat(
    'pressure_manometer',
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.34,
      metalness: 0.65,
    }),
  );
  const gaugeBrassMat = registerMat(
    'pressure_manometer',
    new THREE.MeshStandardMaterial({
      color: 0xd9a126,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const gaugeDialMat = registerMat(
    'pressure_manometer',
    new THREE.MeshStandardMaterial({
      map: createManometerDialTexture(bag, maxAniso),
      roughness: 0.32,
      metalness: 0.05,
    }),
  );
  const gaugeNeedleMat = registerMat(
    'pressure_manometer',
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.28,
      metalness: 0.2,
    }),
  );

  const gaugeX = 0.205;
  const gaugeZ = 0.075;
  const gaugeCenterY = flangeTopY + 0.165;
  const gaugeR = 0.078;

  // Vertical brass stem & hex nut connecting manometer to manifold block
  const gaugeStem = attachMesh(
    'pressure_manometer',
    trackGeo(bag, new THREE.CylinderGeometry(0.015, 0.015, 0.095, 12)),
    gaugeBrassMat,
  );
  gaugeStem.position.set(gaugeX, flangeTopY + 0.048, gaugeZ);
  rootGroup.add(gaugeStem);

  const gaugeHexNut = attachMesh(
    'pressure_manometer',
    trackGeo(bag, new THREE.CylinderGeometry(0.023, 0.023, 0.026, 6)),
    gaugeBrassMat,
  );
  gaugeHexNut.position.set(gaugeX, flangeTopY + 0.068, gaugeZ);
  rootGroup.add(gaugeHexNut);

  // Cylindrical black steel case facing +Z
  const gaugeGroup = new THREE.Group();
  gaugeGroup.position.set(gaugeX, gaugeCenterY, gaugeZ);
  gaugeGroup.rotation.y = -0.14;
  rootGroup.add(gaugeGroup);

  const gaugeCaseGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(gaugeR, gaugeR, 0.054, 28),
  );
  gaugeCaseGeo.rotateX(Math.PI / 2);
  const gaugeCase = attachMesh('pressure_manometer', gaugeCaseGeo, gaugeBezelMat);
  gaugeGroup.add(gaugeCase);

  // White graduated dial face
  const dialDisc = attachMesh(
    'pressure_manometer',
    trackGeo(bag, new THREE.CircleGeometry(gaugeR * 0.87, 28)),
    gaugeDialMat,
    false,
  );
  dialDisc.position.z = 0.028;
  gaugeGroup.add(dialDisc);

  // Live rotating red needle pivot
  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, 0, 0.032);
  needlePivot.rotation.z = pressureToNeedleAngleRad(0);
  gaugeGroup.add(needlePivot);

  const needleBlade = attachMesh(
    'pressure_manometer',
    trackGeo(bag, new THREE.BoxGeometry(0.0055, gaugeR * 0.72, 0.003)),
    gaugeNeedleMat,
    false,
  );
  needleBlade.position.y = gaugeR * 0.24;
  needlePivot.add(needleBlade);

  const needleCap = attachMesh(
    'pressure_manometer',
    trackGeo(bag, new THREE.CylinderGeometry(0.009, 0.009, 0.007, 14)),
    gaugeBezelMat,
    false,
  );
  needleCap.rotation.x = Math.PI / 2;
  needlePivot.add(needleCap);

  // ── 7. Blue/Silver Digital Control Box (Front-Left Upper Deck) ───────────
  const ctrlAlumMat = registerMat(
    'digital_control_box',
    new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.34,
      metalness: 0.78,
    }),
  );
  const ctrlFaceMat = registerMat(
    'digital_control_box',
    new THREE.MeshStandardMaterial({
      map: createControllerFaceplateTexture(bag, maxAniso),
      roughness: 0.32,
      metalness: 0.14,
    }),
  );
  const powerLedMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x166534,
      emissive: 0x16a34a,
      emissiveIntensity: 0.22,
      roughness: 0.18,
    }),
  );
  const alarmLedMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.18,
    }),
  );

  const ctrlW = 0.245;
  const ctrlH = 0.215;
  const ctrlD = 0.125;
  const ctrlX = -0.145;
  const ctrlY = flangeTopY + ctrlH / 2;
  const ctrlZ = -0.025;

  const ctrlBox = attachMesh(
    'digital_control_box',
    trackGeo(bag, new THREE.BoxGeometry(ctrlW, ctrlH, ctrlD)),
    ctrlAlumMat,
  );
  ctrlBox.position.set(ctrlX, ctrlY, ctrlZ);
  rootGroup.add(ctrlBox);

  const ctrlFace = attachMesh(
    'digital_control_box',
    trackGeo(bag, new THREE.PlaneGeometry(ctrlW - 0.024, ctrlH - 0.024)),
    ctrlFaceMat,
    false,
  );
  ctrlFace.position.set(ctrlX, ctrlY, ctrlZ + ctrlD / 2 + 0.002);
  rootGroup.add(ctrlFace);

  // Real 3D POWER (green) & ALARM (red) LED indicators protruding from blue panel
  const ledGeo = trackGeo(bag, new THREE.SphereGeometry(0.009, 12, 12));
  const powerLed = attachMesh('digital_control_box', ledGeo, powerLedMat, false);
  powerLed.position.set(ctrlX - 0.06, ctrlY - 0.015, ctrlZ + ctrlD / 2 + 0.005);
  rootGroup.add(powerLed);

  const alarmLed = attachMesh('digital_control_box', ledGeo, alarmLedMat, false);
  alarmLed.position.set(ctrlX + 0.06, ctrlY - 0.015, ctrlZ + ctrlD / 2 + 0.005);
  rootGroup.add(alarmLed);

  // ── 8. Far-Right Brass Elbow Outlet Manifold (M8 / Ø6mm) ────────────────
  const outletBrassMat = registerMat(
    'brass_outlet_manifold',
    new THREE.MeshStandardMaterial({
      color: 0xd49b24,
      roughness: 0.26,
      metalness: 0.88,
    }),
  );
  const outletAlumMat = registerMat(
    'brass_outlet_manifold',
    new THREE.MeshStandardMaterial({
      color: 0xbac4d1,
      roughness: 0.36,
      metalness: 0.78,
    }),
  );

  // Horizontal aluminum manifold runner from motor/gauge out to right edge
  const manifoldRunner = attachMesh(
    'brass_outlet_manifold',
    trackGeo(bag, new THREE.CylinderGeometry(0.024, 0.024, 0.2, 14)),
    outletAlumMat,
  );
  manifoldRunner.rotation.z = Math.PI / 2;
  manifoldRunner.position.set(0.24, flangeTopY + 0.032, 0.075);
  rootGroup.add(manifoldRunner);

  // Brass right-angle elbow block + compression nut
  const elbowBody = attachMesh(
    'brass_outlet_manifold',
    trackGeo(bag, new THREE.BoxGeometry(0.044, 0.044, 0.04)),
    outletBrassMat,
  );
  elbowBody.position.set(0.352, flangeTopY + 0.032, 0.075);
  rootGroup.add(elbowBody);

  const elbowNut = attachMesh(
    'brass_outlet_manifold',
    trackGeo(bag, new THREE.CylinderGeometry(0.021, 0.021, 0.036, 6)),
    outletBrassMat,
  );
  elbowNut.position.set(0.356, flangeTopY + 0.068, 0.075);
  rootGroup.add(elbowNut);

  const outletStub = attachMesh(
    'brass_outlet_manifold',
    trackGeo(bag, new THREE.CylinderGeometry(0.01, 0.01, 0.055, 12)),
    outletBrassMat,
  );
  outletStub.position.set(0.356, flangeTopY + 0.105, 0.075);
  rootGroup.add(outletStub);

  // ── 9. Openable Workshop Internal Junction Box (Domino 5P + Relay + 83106) ─
  // Positioned cleanly on the rear (-Z) upper service side, facing -Z so opening
  // the hinged yellow-ochre cast aluminum cover exposes every real workshop component!
  const jboxWallMat = registerMat(
    'junction_box_internal',
    new THREE.MeshStandardMaterial({
      color: 0xc29b27, // Industrial ochre-yellow painted cast aluminum rim
      roughness: 0.52,
      metalness: 0.42,
    }),
  );
  const jboxInnerAlumMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0xd4d8de, // Raw cast aluminum interior floor
      roughness: 0.44,
      metalness: 0.72,
    }),
  );
  const dominoPlasticMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x181a1f,
      roughness: 0.52,
      metalness: 0.12,
    }),
  );
  const screwBrassMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.92,
    }),
  );
  const copperCoilMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0xc25b16,
      roughness: 0.24,
      metalness: 0.88,
    }),
  );
  const relayClearCaseMat = trackMat(
    bag,
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.1,
      metalness: 0.04,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  const microswitchMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      map: createMicroswitchTexture(bag),
      roughness: 0.42,
      metalness: 0.12,
    }),
  );
  const redWireMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.08 }),
  );
  const blueWireMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.42, metalness: 0.08 }),
  );
  const blackWireMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.46, metalness: 0.08 }),
  );
  const yellowWireMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36, metalness: 0.1 }),
  );
  const yvBobbinMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.25 }),
  );
  const yvCoilLedMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.22,
    }),
  );
  const earthWireMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      map: createEarthWireTexture(bag),
      roughness: 0.46,
      metalness: 0.06,
    }),
  );
  const capacitorBlueMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.32, metalness: 0.25 }),
  );

  // Junction box local frame: centered on rear face (-Z), local +Z points OUTWARD (-world Z)
  const jboxGroup = new THREE.Group();
  jboxGroup.name = 'WorkshopJunctionBox';
  jboxGroup.position.set(-0.07, flangeTopY + 0.115, -0.155);
  jboxGroup.rotation.y = Math.PI; // local +Z faces world -Z
  rootGroup.add(jboxGroup);

  const jbW = 0.265;
  const jbH = 0.185;
  const jbD = 0.085;
  const wallT = 0.011;

  // Backplate (interior cast aluminum floor)
  const jbBack = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(jbW, jbH, wallT)),
    jboxInnerAlumMat,
  );
  jbBack.position.set(0, 0, -jbD / 2 + wallT / 2);
  jboxGroup.add(jbBack);

  // 4 cast yellow-ochre perimeter walls forming an open cavity
  const jbTop = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(jbW, wallT, jbD)),
    jboxWallMat,
  );
  jbTop.position.set(0, jbH / 2 - wallT / 2, 0);
  jboxGroup.add(jbTop);

  const jbBottom = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(jbW, wallT, jbD)),
    jboxWallMat,
  );
  jbBottom.position.set(0, -jbH / 2 + wallT / 2, 0);
  jboxGroup.add(jbBottom);

  const jbLeft = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(wallT, jbH - wallT * 2, jbD)),
    jboxWallMat,
  );
  jbLeft.position.set(-jbW / 2 + wallT / 2, 0, 0);
  jboxGroup.add(jbLeft);

  const jbRight = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(wallT, jbH - wallT * 2, jbD)),
    jboxWallMat,
  );
  jbRight.position.set(jbW / 2 - wallT / 2, 0, 0);
  jboxGroup.add(jbRight);

  // 4 corner threaded boss pillars inside the rim
  const bossGeo = trackGeo(bag, new THREE.CylinderGeometry(0.01, 0.01, jbD - 0.008, 12));
  bossGeo.rotateX(Math.PI / 2);
  for (const cx of [-jbW / 2 + 0.017, jbW / 2 - 0.017]) {
    for (const cy of [-jbH / 2 + 0.017, jbH / 2 - 0.017]) {
      const boss = attachMesh('junction_box_internal', bossGeo, jboxWallMat, false);
      boss.position.set(cx, cy, 0);
      jboxGroup.add(boss);
    }
  }

  // 9a. 5-Way Black Screw Terminal Block ("Domino 5P") mounted vertically at center-right
  const dominoX = 0.025;
  const dominoY = -0.008;
  const dominoZ = -jbD / 2 + wallT + 0.014;
  const dominoBody = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(0.036, 0.118, 0.024)),
    dominoPlasticMat,
  );
  dominoBody.position.set(dominoX, dominoY, dominoZ);
  jboxGroup.add(dominoBody);

  // 10 metallic Domino terminal screws (2 columns × 5 poles)
  const dominoScrewGeo = trackGeo(bag, new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 10));
  dominoScrewGeo.rotateX(Math.PI / 2);
  for (let row = 0; row < 5; row++) {
    const sy = dominoY + 0.044 - row * 0.022;
    for (const sx of [-0.009, 0.009]) {
      const scr = attachMesh('junction_box_internal', dominoScrewGeo, screwBrassMat, false);
      scr.position.set(dominoX + sx, sy, dominoZ + 0.013);
      jboxGroup.add(scr);
    }
  }

  // 9b. Internal YV-LUBE Activation Solenoid Coil (بوبينة YV للتشغيل · 24V DC: +V Red / -V Blue) + Transparent Relay + Blue Cap
  const relayX = -0.068;
  const relayY = 0.038;
  const relayZ = -jbD / 2 + wallT + 0.02;

  const yvBobbinBase = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(0.044, 0.06, 0.012)),
    yvBobbinMat,
    false,
  );
  yvBobbinBase.position.set(relayX, relayY, relayZ - 0.012);
  jboxGroup.add(yvBobbinBase);

  const copperCoil = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.CylinderGeometry(0.014, 0.014, 0.042, 16)),
    copperCoilMat,
    false,
  );
  copperCoil.position.set(relayX, relayY, relayZ);
  jboxGroup.add(copperCoil);

  const yvCoilCorePin = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.CylinderGeometry(0.0055, 0.0055, 0.052, 12)),
    screwBrassMat,
    false,
  );
  yvCoilCorePin.position.set(relayX, relayY, relayZ);
  jboxGroup.add(yvCoilCorePin);

  const yvCoilLed = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(0.01, 0.01, 0.008)),
    yvCoilLedMat,
    false,
  );
  yvCoilLed.position.set(relayX + 0.012, relayY - 0.02, relayZ + 0.016);
  jboxGroup.add(yvCoilLed);

  const relayCase = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(0.038, 0.056, 0.034)),
    relayClearCaseMat,
    false,
  );
  relayCase.position.set(relayX, relayY, relayZ);
  relayCase.renderOrder = 5;
  jboxGroup.add(relayCase);

  const blueCap = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.CylinderGeometry(0.009, 0.009, 0.026, 14)),
    capacitorBlueMat,
    false,
  );
  blueCap.rotation.x = Math.PI / 2;
  blueCap.position.set(relayX + 0.032, relayY + 0.006, relayZ - 0.002);
  jboxGroup.add(blueCap);

  // 9c. Black Crouzet 83106 Micro-Switch (XV-22 / X11 Pressure Switch, middle-left below YV coil)
  const tagX11Pressure = (m: THREE.Object3D) => {
    m.userData.sensorXvCode = 'XV-22';
    m.userData.junctionBoxId = 'JB-03';
  };
  const swX = -0.054;
  const swY = -0.018;
  const swZ = -jbD / 2 + wallT + 0.014;
  const microswitch = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(0.062, 0.026, 0.02)),
    microswitchMat,
  );
  microswitch.position.set(swX, swY, swZ);
  tagX11Pressure(microswitch);
  jboxGroup.add(microswitch);

  // Two silver mounting screws & brass spade terminals on 83106
  for (const mx of [-0.016, 0.016]) {
    const ms = attachMesh('junction_box_internal', dominoScrewGeo, screwBrassMat, false);
    ms.position.set(swX + mx, swY, swZ + 0.011);
    tagX11Pressure(ms);
    jboxGroup.add(ms);
  }
  for (const ty of [-0.006, 0.006]) {
    const lug = attachMesh(
      'junction_box_internal',
      trackGeo(bag, new THREE.BoxGeometry(0.014, 0.004, 0.006)),
      pumpBrassMat,
      false,
    );
    lug.position.set(swX + 0.037, swY + ty, swZ);
    tagX11Pressure(lug);
    jboxGroup.add(lug);
  }

  // 9d. Protective Earth (PE) Ground Stud & Red Crimp Ring at bottom center
  const peStud = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.CylinderGeometry(0.008, 0.008, 0.018, 6)),
    screwBrassMat,
    false,
  );
  peStud.rotation.x = Math.PI / 2;
  peStud.position.set(-0.022, -0.064, -jbD / 2 + wallT + 0.009);
  jboxGroup.add(peStud);

  const peCrimp = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.CylinderGeometry(0.0045, 0.0045, 0.018, 8)),
    redWireMat,
    false,
  );
  peCrimp.rotation.z = Math.PI / 2;
  peCrimp.position.set(-0.036, -0.064, -jbD / 2 + wallT + 0.009);
  jboxGroup.add(peCrimp);

  // 9e. Three Dedicated Threaded Cable Glands (Presse-étoupes) on Right Wall matching the 3 Pump Circuits:
  //   1) Top gland (y = +0.042): YV-LUBE Solenoid 24V DC (+V Red / -V Blue -> JB-05)
  //   2) Mid gland (y =  0.000): 220V AC Motor Supply (P1 Phase + N Neutral + PE -> JB-06)
  //   3) Bot gland (y = -0.042): XV-21 / XV-22 Sensors (IN Black / OUT Yellow -> JB-03)
  const glandGeo = trackGeo(bag, new THREE.CylinderGeometry(0.015, 0.017, 0.034, 14));
  glandGeo.rotateZ(Math.PI / 2);
  for (const gy of [0.042, 0.0, -0.042]) {
    const gland = attachMesh('junction_box_internal', glandGeo, dominoPlasticMat);
    gland.position.set(jbW / 2 + 0.014, gy, 0);
    jboxGroup.add(gland);
  }

  // 9f. Complete 3-Circuit Internal Wiring:
  //   - YV-LUBE Coil (24V DC): Red (+V) + Blue (-V) -> Top Gland (JB-05)
  //   - 220V Motor Supply: Red (P1) + Blue (N) + Green/Yellow (PE) -> Mid Gland (JB-06)
  //   - XV Sensors (X10 Level + X11 Crouzet): Black (IN) + Yellow (OUT) -> Bottom Gland (JB-03)
  const addInternalWire = (pts: [number, number, number][], mat: THREE.Material, radius = 0.0034) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const wire = attachMesh(
      'junction_box_internal',
      trackGeo(bag, new THREE.TubeGeometry(curve, 16, radius, 6, false)),
      mat,
      false,
    );
    jboxGroup.add(wire);
  };

  // Circuit 1 — Internal YV-LUBE Solenoid Coil (+24V Red & -0V Blue) -> Domino Row 1-2 -> Top Gland (to JB-05)
  addInternalWire(
    [
      [relayX - 0.008, relayY + 0.026, relayZ + 0.006],
      [-0.015, 0.07, 0.014],
      [dominoX - 0.014, dominoY + 0.044, dominoZ + 0.006],
    ],
    redWireMat,
    0.0036,
  );
  addInternalWire(
    [
      [dominoX + 0.016, dominoY + 0.044, dominoZ + 0.006],
      [0.085, 0.056, 0.01],
      [jbW / 2 - 0.012, 0.046, 0.004],
    ],
    redWireMat,
    0.0036,
  );
  addInternalWire(
    [
      [relayX + 0.01, relayY + 0.024, relayZ + 0.004],
      [-0.005, 0.058, 0.008],
      [dominoX - 0.014, dominoY + 0.022, dominoZ + 0.004],
    ],
    blueWireMat,
    0.0036,
  );
  addInternalWire(
    [
      [dominoX + 0.016, dominoY + 0.022, dominoZ + 0.004],
      [0.088, 0.036, 0.008],
      [jbW / 2 - 0.012, 0.038, 0.002],
    ],
    blueWireMat,
    0.0036,
  );

  // Circuit 2 — 220V AC Motor Supply (P1 Red Phase + N Blue Neutral + PE) -> Domino Row 3 -> Mid Gland (to JB-06)
  addInternalWire(
    [
      [relayX + 0.032, relayY + 0.002, relayZ + 0.002],
      [0.0, 0.008, 0.012],
      [dominoX - 0.014, dominoY, dominoZ + 0.006],
    ],
    redWireMat,
    0.0038,
  );
  addInternalWire(
    [
      [dominoX + 0.016, dominoY, dominoZ + 0.006],
      [0.082, 0.006, 0.012],
      [jbW / 2 - 0.012, 0.004, 0.004],
    ],
    redWireMat,
    0.0038,
  );
  addInternalWire(
    [
      [dominoX + 0.016, dominoY - 0.022, dominoZ + 0.004],
      [0.082, -0.014, 0.008],
      [jbW / 2 - 0.012, -0.004, 0.002],
    ],
    blueWireMat,
    0.0038,
  );

  // Circuit 3 — XV-21 / XV-22 Sensors (IN Black + OUT Yellow from Float & Crouzet 83106) -> Bottom Gland (to JB-03)
  addInternalWire(
    [
      [-jbW / 2 + 0.02, -0.022, 0.004],
      [-0.095, -0.056, 0.012],
      [-0.025, -0.046, 0.014],
      [dominoX - 0.016, dominoY - 0.044, dominoZ + 0.004],
    ],
    blackWireMat,
    0.0036,
  );
  addInternalWire(
    [
      [dominoX + 0.016, dominoY - 0.044, dominoZ + 0.004],
      [0.082, -0.048, 0.01],
      [jbW / 2 - 0.012, -0.045, 0.003],
    ],
    blackWireMat,
    0.0036,
  );
  addInternalWire(
    [
      [swX + 0.038, swY + 0.006, swZ + 0.004],
      [-0.004, -0.024, 0.01],
      [dominoX - 0.016, dominoY - 0.022, dominoZ + 0.006],
    ],
    yellowWireMat,
    0.0035,
  );
  addInternalWire(
    [
      [dominoX + 0.016, dominoY - 0.032, dominoZ + 0.006],
      [0.084, -0.034, 0.012],
      [jbW / 2 - 0.012, -0.038, 0.004],
    ],
    yellowWireMat,
    0.0035,
  );

  // Green/yellow striped PE protective earth wire from earth stud -> mid 220V gland
  addInternalWire(
    [
      [-0.022, -0.064, -jbD / 2 + wallT + 0.012],
      [0.032, -0.062, 0.016],
      [0.09, -0.026, 0.012],
      [jbW / 2 - 0.012, -0.008, 0.004],
    ],
    earthWireMat,
    0.0038,
  );

  // 9g. Hinged Cast-Aluminum Inspection Cover (pivots upward 112° when junctionBoxOpen = true)
  const coverHingeGroup = new THREE.Group();
  coverHingeGroup.position.set(0, jbH / 2 - 0.005, jbD / 2);
  jboxGroup.add(coverHingeGroup);

  const coverPlate = attachMesh(
    'junction_box_internal',
    trackGeo(bag, new THREE.BoxGeometry(jbW + 0.006, jbH + 0.004, 0.012)),
    jboxWallMat,
  );
  coverPlate.position.set(0, -jbH / 2 + 0.005, 0.006);
  coverHingeGroup.add(coverPlate);

  // 4 stainless cover screws on outer face of lid
  for (const cx of [-jbW / 2 + 0.017, jbW / 2 - 0.017]) {
    for (const cy of [-jbH / 2 + 0.017, jbH / 2 - 0.017]) {
      const lidScrew = attachMesh(
        'junction_box_internal',
        dominoScrewGeo,
        screwBrassMat,
        false,
      );
      lidScrew.position.set(cx, cy - jbH / 2 + 0.005, 0.014);
      coverHingeGroup.add(lidScrew);
    }
  }

  // ── Live Animation & Highlight Handlers ───────────────────────────────────
  let coverAngle = 0;

  const update = (state: LubePumpState, dtSec: number) => {
    // 1. Dynamic oil volume & meniscus height
    oilBodyMesh.scale.y = state.oilLevelNorm;
    oilSurfaceMesh.position.y = oilMaxH * state.oilLevelNorm;

    // 2. Vertical float-level bob tracks oil level closely
    const floatMinY = footH + 0.085;
    const floatMaxY = footH + oilMaxH - 0.025;
    floatBobGroup.position.y = THREE.MathUtils.lerp(
      floatMinY,
      floatMaxY,
      Math.max(0, Math.min(1, (state.oilLevelNorm - 0.16) / 0.72)),
    );

    // 3. Internal pump rotor shaft spin
    rotorShaftGroup.rotation.y = state.rotorAngleRad;

    // 4. Analog manometer needle deflection
    needlePivot.rotation.z = pressureToNeedleAngleRad(state.pressureKgCm2);

    // 5. POWER (green), ALARM (red) front LEDs + internal YV-LUBE solenoid activation LED
    powerLedMat.emissive.setHex(state.pumpRunning ? 0x22c55e : 0x15803d);
    powerLedMat.emissiveIntensity = state.pumpRunning ? 1.55 : 0.25;

    yvCoilLedMat.color.setHex(state.pumpRunning ? 0xf97316 : 0x334155);
    yvCoilLedMat.emissive.setHex(state.pumpRunning ? 0xf97316 : 0x000000);
    yvCoilLedMat.emissiveIntensity = state.pumpRunning ? 1.5 : 0;

    if (state.x10LowOilActive) {
      alarmLedMat.emissive.setHex(0xef4444);
      alarmLedMat.emissiveIntensity = 1.65;
    } else {
      alarmLedMat.emissive.setHex(0x000000);
      alarmLedMat.emissiveIntensity = 0;
    }

    // 6. Smoothly open/close hinged workshop junction box cover
    const targetAngle = state.junctionBoxOpen ? -1.96 : 0; // opens upward/away (~112°)
    if (options.isSoftwareGl || dtSec <= 0) {
      coverAngle = targetAngle;
    } else {
      coverAngle = THREE.MathUtils.damp(coverAngle, targetAngle, 9.0, dtSec);
    }
    coverHingeGroup.rotation.x = coverAngle;
  };

  const setHighlight = (
    selectedPart: LubePumpPartId | null,
    hoveredPart: LubePumpPartId | null,
  ) => {
    for (const [pid, mats] of partMaterials) {
      const spec = findLubePumpPartById(pid);
      const isSelected = pid === selectedPart;
      const isHovered = pid === hoveredPart;
      for (const mat of mats) {
        const baseHex = baseEmissiveHex.get(mat) ?? 0;
        if (isSelected && spec) {
          mat.emissive.set(spec.accent);
          mat.emissiveIntensity = 0.28;
        } else if (isHovered && spec) {
          mat.emissive.set(spec.accent);
          mat.emissiveIntensity = 0.14;
        } else {
          mat.emissive.setHex(baseHex);
          mat.emissiveIntensity = baseHex !== 0 ? 0.2 : 0;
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
    partMaterials,
    update,
    setHighlight,
    dispose,
  };
}
