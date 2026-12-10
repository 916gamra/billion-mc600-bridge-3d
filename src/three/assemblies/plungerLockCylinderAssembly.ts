import * as THREE from 'three';
import {
  MACHINE_DIMENSIONS as D,
  MachinePartId,
} from '../../data/machineSchema';
import {
  HYDRO_CLAMP_CONSTANTS as C,
  HydroMechanicalClampSolution,
} from './hydroMechanicalKinematics';
import { MachineKinematicSnapshot } from '../machineKinematics';
import { buildAdjustableRollerLeverSwitch } from './limitSwitchBuilder';

export interface PlungerLockCylinderHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  partMaterials: Map<MachinePartId, THREE.MeshStandardMaterial[]>;
  update: (
    solution: HydroMechanicalClampSolution,
    snapshot: MachineKinematicSnapshot,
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

function createBadgeTexture(
  bag: ResourceBag,
  maxAniso: number,
  topText: string,
  subText: string,
  bgHex: string,
  borderHex: string,
  textHex = '#f8fafc',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.font = 'bold 42px monospace';
  ctx.fillText(topText, 128, 60);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(subText, 128, 102);

  const tex = trackTex(bag, new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBp03DialTexture(
  bag: ResourceBag,
  maxAniso: number,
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

  // Pressure arc 0..200 Bar (160 Bar highlighted in amber/emerald)
  const startA = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  for (let bar = 0; bar <= 200; bar += 20) {
    const a = startA + (bar / 200) * sweep;
    const is160 = bar === 160;
    const rOuter = 102;
    const rInner = is160 ? 74 : bar % 40 === 0 ? 80 : 88;
    ctx.strokeStyle = is160 ? '#dc2626' : '#0f172a';
    ctx.lineWidth = is160 ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rInner, cy + Math.sin(a) * rInner);
    ctx.lineTo(cx + Math.cos(a) * rOuter, cy + Math.sin(a) * rOuter);
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('BP03', cx, 96);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('160 Bar', cx, 186);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('140 T LOCK', cx, 212);

  const tex = trackTex(bag, new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createLBarScaleTexture(
  bag: ResourceBag,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 0, 512, 64);

  // Dark recessed adjustment slot in the upper half
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(22, 10, 380, 16);
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 10, 380, 16);

  // Red crush-warning band on right adjustment extreme (> +12mm)
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(410, 4, 96, 56);

  // Millimeter tick marks along lower half
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 20; i++) {
    const x = 32 + i * 22;
    const major = i % 5 === 0;
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 62);
    ctx.lineTo(x, major ? 36 : 48);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText('L-BAR', 458, 38);

  const tex = trackTex(bag, new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Modular 3D Assembly: Massive Rear Plunger Locking Cylinder (Vérin Plongeur 140T)
 *
 * Includes:
 *  - Heavy cast-steel rear cylinder housing (x = -6.42..-5.14) + 4 tie-bolts
 *  - Bolted High-Pressure Bronze Seal Gland (Joints Plongeur) on front of Rear Platen
 *  - Full-bore solid chrome Plunger Ram (Ø0.46, hydraulic-jack style with red max-stroke caution band)
 *  - Translating Plunger Thrust Plate + Rear-Side Overhead Carrier Bridge (moves the entire V-Toggle forward!)
 *  - Pilot-Operated Check Valve (Clapet anti-retour piloté) with live LOCK LED
 *  - Locking Pressure Switch BP03 (Pressostat 160 Bar) with live rotating gauge needle + LED
 *  - Stationary Over-Travel Safety Limit Switch FC2 + moving Thrust Plate striker cam + live alarm LED
 */
export function buildPlungerLockCylinderAssembly(
  initialSolution: HydroMechanicalClampSolution,
  maxAnisotropy: number,
  enableShadows: boolean,
): PlungerLockCylinderHandle {
  const bag: ResourceBag = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'PlungerLockCylinderAssembly';

  const interactables: THREE.Object3D[] = [];
  const partMaterials = new Map<MachinePartId, THREE.MeshStandardMaterial[]>();

  const registerMat = (
    partId: MachinePartId,
    params: THREE.MeshStandardMaterialParameters,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(bag, new THREE.MeshStandardMaterial(params));
    const list = partMaterials.get(partId) ?? [];
    list.push(mat);
    partMaterials.set(partId, list);
    return mat;
  };

  const makeMesh = (
    partId: MachinePartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    castShadow = enableShadows,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = enableShadows;
    m.userData.machinePartId = partId;
    interactables.push(m);
    return m;
  };

  // Materials — isolated per MachinePartId so selecting the 140T plunger never bleeds into toggle_mechanism or field_sensors!
  const castSteelMat = registerMat('plunger_lock_cylinder', {
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.78,
  });
  const machinedSteelMat = registerMat('plunger_lock_cylinder', {
    color: 0x4b5b70,
    roughness: 0.28,
    metalness: 0.84,
  });
  const bronzeSealMat = registerMat('plunger_lock_cylinder', {
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.86,
  });
  const chromeRamMat = registerMat('plunger_lock_cylinder', {
    color: 0xeff5fc,
    roughness: 0.11,
    metalness: 0.96,
  });
  const wiperSealMat = registerMat('plunger_lock_cylinder', {
    color: 0x111827,
    roughness: 0.72,
    metalness: 0.12,
  });
  const cautionRedMat = registerMat('plunger_lock_cylinder', {
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.3,
  });
  const valveBlockMat = registerMat('plunger_lock_cylinder', {
    color: 0x1e293b,
    roughness: 0.32,
    metalness: 0.8,
  });
  const brassFittingMat = registerMat('plunger_lock_cylinder', {
    color: 0xeab308,
    roughness: 0.28,
    metalness: 0.85,
  });
  const sensorDarkMat = registerMat('field_sensors', {
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.65,
  });
  const sensorMachinedMat = registerMat('field_sensors', {
    color: 0x4b5b70,
    roughness: 0.28,
    metalness: 0.84,
  });
  const sensorCastMat = registerMat('field_sensors', {
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.78,
  });
  const sensorChromeMat = registerMat('field_sensors', {
    color: 0xeff5fc,
    roughness: 0.11,
    metalness: 0.96,
  });
  const sensorBrassMat = registerMat('field_sensors', {
    color: 0xeab308,
    roughness: 0.28,
    metalness: 0.85,
  });
  const sensorBronzeMat = registerMat('field_sensors', {
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.86,
  });
  const sensorRedMat = registerMat('field_sensors', {
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.3,
  });

  // Live indicator LED materials (unregistered from generic highlight so their live state color stays true)
  const clapetLedMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    }),
  );
  const bp03LedMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.2,
    }),
  );

  // ─── 1. Stationary Massive Rear Plunger Cylinder Housing (x = -6.42 .. -5.14) ───
  const housingGroup = new THREE.Group();
  housingGroup.name = 'MassivePlungerCylinderHousing';
  rootGroup.add(housingGroup);

  const housingFrontX = D.rearPlatenX - 0.19; // -5.14
  const housingLen = Math.abs(D.clampingCylinderRearX - housingFrontX); // 1.28
  const housingMidX = (D.clampingCylinderRearX + housingFrontX) * 0.5;

  const cylBarrelGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.36, 0.36, housingLen, 30),
  );
  cylBarrelGeo.rotateZ(Math.PI / 2);
  const cylBarrel = makeMesh('plunger_lock_cylinder', cylBarrelGeo, castSteelMat);
  cylBarrel.position.set(housingMidX, D.axisY, 0);
  housingGroup.add(cylBarrel);

  // Heavy reinforcing circumferential ribs on the 140T Plunger barrel
  const ribGeo = trackGeo(bag, new THREE.CylinderGeometry(0.39, 0.39, 0.08, 28));
  ribGeo.rotateZ(Math.PI / 2);
  for (const rx of [housingMidX - 0.34, housingMidX + 0.34]) {
    const rib = makeMesh('plunger_lock_cylinder', ribGeo, machinedSteelMat, false);
    rib.position.set(rx, D.axisY, 0);
    housingGroup.add(rib);
  }

  // Heavy rear end cap + front flange bolted onto Rear Platen
  const rearCap = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.BoxGeometry(0.16, 0.92, 0.92)),
    machinedSteelMat,
  );
  rearCap.position.set(D.clampingCylinderRearX, D.axisY, 0);
  housingGroup.add(rearCap);

  const frontFlange = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.BoxGeometry(0.13, 0.92, 0.92)),
    machinedSteelMat,
  );
  frontFlange.position.set(housingFrontX - 0.05, D.axisY, 0);
  housingGroup.add(frontFlange);

  // 4 Massive Chrome Tie-Bolts clamping the 140T cylinder heads
  const tieBoltGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.032, 0.032, housingLen + 0.22, 12),
  );
  tieBoltGeo.rotateZ(Math.PI / 2);
  const nutGeo = trackGeo(bag, new THREE.CylinderGeometry(0.055, 0.055, 0.06, 6));
  nutGeo.rotateZ(Math.PI / 2);
  for (const sy of [-0.36, 0.36]) {
    for (const sz of [-0.36, 0.36]) {
      const bolt = makeMesh('plunger_lock_cylinder', tieBoltGeo, chromeRamMat, false);
      bolt.position.set(housingMidX, D.axisY + sy, sz);
      housingGroup.add(bolt);

      const nut = makeMesh('plunger_lock_cylinder', nutGeo, machinedSteelMat, false);
      nut.position.set(D.clampingCylinderRearX - 0.1, D.axisY + sy, sz);
      housingGroup.add(nut);
    }
  }

  // Twin Brass Cylinder Air Bleeders (Purgeurs d'air) at highest crest (z = 0, y = D.axisY + 0.36)
  // Positioned at rear & front pressure chambers to purge trapped air pockets causing Broutage
  const purgeSeatGeo = trackGeo(bag, new THREE.CylinderGeometry(0.032, 0.038, 0.05, 6));
  const purgeCapGeo = trackGeo(bag, new THREE.CylinderGeometry(0.024, 0.024, 0.045, 12));
  const purgeNippleGeo = trackGeo(bag, new THREE.CylinderGeometry(0.011, 0.014, 0.03, 10));
  for (const px of [-6.26, -5.32]) {
    const seat = makeMesh('plunger_lock_cylinder', purgeSeatGeo, brassFittingMat, false);
    seat.position.set(px, D.axisY + 0.385, 0);
    housingGroup.add(seat);

    const cap = makeMesh('plunger_lock_cylinder', purgeCapGeo, chromeRamMat, false);
    cap.position.set(px, D.axisY + 0.425, 0);
    housingGroup.add(cap);

    const nipple = makeMesh('plunger_lock_cylinder', purgeNippleGeo, brassFittingMat, false);
    nipple.position.set(px, D.axisY + 0.46, 0);
    housingGroup.add(nipple);
  }

  // ─── 2. High-Pressure Bronze Seal Gland (Joints Plongeur) on Front Face of Rear Platen ───
  const glandCenterX = C.sealGlandFrontX - 0.05; // -4.71 (protrudes cleanly from Rear Platen front -4.76 to -4.66)
  const glandFlangeGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.35, 0.36, 0.1, 28),
  );
  glandFlangeGeo.rotateZ(Math.PI / 2);
  const glandFlange = makeMesh(
    'plunger_lock_cylinder',
    glandFlangeGeo,
    bronzeSealMat,
  );
  glandFlange.position.set(glandCenterX, D.axisY, 0);
  housingGroup.add(glandFlange);

  // Dark nitrile scraper/wiper lip right at the front mouth of the Bronze Seal Gland
  const wiperGeo = trackGeo(
    bag,
    new THREE.TorusGeometry(0.242, 0.022, 12, 28),
  );
  wiperGeo.rotateY(Math.PI / 2);
  const wiperRing = makeMesh('plunger_lock_cylinder', wiperGeo, wiperSealMat, false);
  wiperRing.position.set(C.sealGlandFrontX + 0.008, D.axisY, 0);
  housingGroup.add(wiperRing);

  // 6 Hex retention bolts around the bronze seal gland perimeter
  const glandBoltGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.02, 0.02, 0.05, 6),
  );
  glandBoltGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const gb = makeMesh('plunger_lock_cylinder', glandBoltGeo, chromeRamMat, false);
    gb.position.set(
      C.sealGlandFrontX + 0.015,
      D.axisY + Math.cos(a) * 0.295,
      Math.sin(a) * 0.295,
    );
    housingGroup.add(gb);
  }

  // ─── 3. Pilot-Operated Check Valve (Clapet Anti-Retour Piloté) & BP03 Pressure Switch ───
  const clapetGroup = new THREE.Group();
  clapetGroup.name = 'PilotCheckValveAndBP03Group';
  clapetGroup.position.set(housingMidX, D.axisY + 0.48, 0.16);
  housingGroup.add(clapetGroup);

  // Machined hydraulic manifold block for Clapet anti-retour piloté (left)
  const clapetBlock = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.BoxGeometry(0.36, 0.22, 0.26)),
    valveBlockMat,
  );
  clapetBlock.position.set(-0.22, 0, 0);
  clapetGroup.add(clapetBlock);

  // Brass check-cartridge hex plug + pilot port tube
  const cartridgeHex = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.CylinderGeometry(0.052, 0.052, 0.1, 6)),
    brassFittingMat,
    false,
  );
  cartridgeHex.position.set(-0.22, 0.14, 0);
  clapetGroup.add(cartridgeHex);

  const feedPipeGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.026, 0.026, 0.26, 12),
  );
  for (const px of [-0.3, -0.14]) {
    const pipe = makeMesh('plunger_lock_cylinder', feedPipeGeo, chromeRamMat, false);
    pipe.position.set(px, -0.16, -0.06);
    clapetGroup.add(pipe);
  }

  // Nameplate plaque on front of Clapet block
  const clapetBadgeTex = createBadgeTexture(
    bag,
    maxAnisotropy,
    'CLAPET',
    'PILOTÉ 140T',
    '#0f172a',
    '#10b981',
    '#34d399',
  );
  const clapetBadgeMat = trackMat(
    bag,
    new THREE.MeshBasicMaterial({ map: clapetBadgeTex }),
  );
  const clapetPlaque = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.PlaneGeometry(0.3, 0.13)),
    clapetBadgeMat,
    false,
  );
  clapetPlaque.position.set(-0.22, -0.01, 0.134);
  clapetGroup.add(clapetPlaque);

  // Glowing CLAPET LOCK LED atop the check valve
  const clapetLed = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.CylinderGeometry(0.034, 0.034, 0.055, 14)),
    clapetLedMat,
    false,
  );
  clapetLed.position.set(-0.08, 0.13, 0.08);
  clapetGroup.add(clapetLed);

  // Pressure Switch BP03 (Pressostat 160 Bar · XV-05) with live circular dial & needle (right)
  const tagBp03 = (m: THREE.Object3D) => {
    m.userData.sensorXvCode = 'XV-05';
    m.userData.junctionBoxId = 'JB-01';
  };
  const bp03Stem = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.CylinderGeometry(0.042, 0.048, 0.22, 12)),
    sensorBrassMat,
    false,
  );
  bp03Stem.position.set(0.2, -0.06, 0.04);
  tagBp03(bp03Stem);
  clapetGroup.add(bp03Stem);

  const bp03Body = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.2, 0.16, 0.18)),
    sensorDarkMat,
  );
  bp03Body.position.set(0.2, 0.04, 0.04);
  tagBp03(bp03Body);
  clapetGroup.add(bp03Body);

  // Circular Pressure Gauge Bezel facing operator (+Z)
  const gaugeBezelGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.14, 0.14, 0.07, 24),
  );
  gaugeBezelGeo.rotateX(Math.PI / 2);
  const gaugeBezel = makeMesh(
    'field_sensors',
    gaugeBezelGeo,
    sensorChromeMat,
    false,
  );
  gaugeBezel.position.set(0.2, 0.23, 0.09);
  tagBp03(gaugeBezel);
  clapetGroup.add(gaugeBezel);

  const bp03DialTex = createBp03DialTexture(bag, maxAnisotropy);
  const bp03DialMat = trackMat(
    bag,
    new THREE.MeshBasicMaterial({ map: bp03DialTex }),
  );
  const dialFace = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.CircleGeometry(0.125, 24)),
    bp03DialMat,
    false,
  );
  dialFace.position.set(0.2, 0.23, 0.128);
  tagBp03(dialFace);
  clapetGroup.add(dialFace);

  // Rotating live needle pivot inside BP03 dial
  const bp03NeedlePivot = new THREE.Group();
  bp03NeedlePivot.position.set(0.2, 0.23, 0.133);
  clapetGroup.add(bp03NeedlePivot);
  const needleMesh = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.014, 0.095, 0.006)),
    sensorRedMat,
    false,
  );
  needleMesh.position.set(0, 0.038, 0);
  tagBp03(needleMesh);
  bp03NeedlePivot.add(needleMesh);

  // Live BP03 LED dome
  const bp03Led = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.SphereGeometry(0.036, 14, 12)),
    bp03LedMat,
    false,
  );
  bp03Led.position.set(0.35, 0.11, 0.08);
  tagBp03(bp03Led);
  clapetGroup.add(bp03Led);

  // ─── 4. Stationary Over-Travel Safety Limit Switch FC2 (Authentic Telemecanique ZCY45 Roller-Lever) ───
  // Mounted on a dedicated standalone external steel pedestal bolted to the machine base deck (y = 1.56)
  // at x = C.fc2SwitchX (-3.86) — completely detached from the Rear Platen & Thrust Plate body with a
  // generous independent over-travel margin (+0.20 units beyond full mold lock) before piston seals exit!
  const fc2CamY = 2.26;
  const fc2CamZ = 1.06;
  const fc2Switch = buildAdjustableRollerLeverSwitch({
    bag,
    partId: 'field_sensors',
    code: 'FC2',
    subLabel: 'ZCY45 MAX',
    xvCode: 'XV-04',
    accentHex: '#ef4444',
    leverLength: 0.175,
    maxAniso: maxAnisotropy,
    enableShadows,
    interactables,
    registerMat,
  });
  const fc2SwitchOriginY = fc2CamY - fc2Switch.rollerCenterY;
  fc2Switch.group.position.set(
    C.fc2SwitchX,
    fc2SwitchOriginY,
    fc2CamZ - 0.066,
  );
  housingGroup.add(fc2Switch.group);

  // Independent bolted external steel pedestal column rising cleanly from base deck (y = 1.56 -> shelf)
  // Positioned at z = 0.94 so it clears BOTH the moving Thrust Plate (z <= 0.82) AND front clamping pipes (z = 1.10)!
  const fc2ShelfY = fc2SwitchOriginY - 0.125;
  const fc2PostHeight = Math.max(0.18, fc2ShelfY - D.baseTopY);
  const fc2PedestalFoot = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.22, 0.038, 0.2)),
    sensorMachinedMat,
    false,
  );
  fc2PedestalFoot.position.set(C.fc2SwitchX, D.baseTopY + 0.019, 0.94);
  housingGroup.add(fc2PedestalFoot);

  const fc2FootBoltGeo = trackGeo(bag, new THREE.CylinderGeometry(0.014, 0.014, 0.028, 6));
  for (const bx of [-0.075, 0.075]) {
    for (const bz of [-0.065, 0.065]) {
      const fBolt = makeMesh('field_sensors', fc2FootBoltGeo, sensorChromeMat, false);
      fBolt.position.set(C.fc2SwitchX + bx, D.baseTopY + 0.044, 0.94 + bz);
      housingGroup.add(fBolt);
    }
  }

  const fc2PedestalPost = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.095, fc2PostHeight, 0.095)),
    sensorDarkMat,
  );
  fc2PedestalPost.position.set(
    C.fc2SwitchX,
    D.baseTopY + fc2PostHeight * 0.5,
    0.94,
  );
  housingGroup.add(fc2PedestalPost);

  // Cantilevered steel mounting shelf holding FC2 proud in open air above the horizontal pipe bus
  const fc2MountingShelf = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.18, 0.045, 0.22)),
    sensorMachinedMat,
  );
  fc2MountingShelf.position.set(C.fc2SwitchX, fc2ShelfY, 0.99);
  housingGroup.add(fc2MountingShelf);

  // ─── 4B. Stationary 4-Bolt Clamp Bracket (Bride à 4 vis) & Sliding Inverted Horizontal L-Bar ───
  // Mounted at eye-level mid-flank (y = 2.86..3.06, z = 1.12) proudly clearing all vertical
  // hydraulic pipes (z = 1.00), both chrome tie-bars (y = 2.06 & 3.42), and FC2 (z = 0.86).
  // Stand-off anchor sits cleanly at x = -5.18 right between the x = -5.32 and x = -5.04 pipes!
  const lBarRollerY = 2.86;
  const lBarRollerZ = 1.12;
  const lBarArmY = 3.05;
  const clampBracketX = -5.18;

  // Narrow heavy steel stand-off pedestal bolted flush onto Rear Platen between vertical pipes (-5.32 & -5.04)
  const clampStandoff = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.11, 0.22, 0.22)),
    sensorMachinedMat,
  );
  clampStandoff.position.set(clampBracketX, lBarArmY, lBarRollerZ - 0.14);
  housingGroup.add(clampStandoff);

  // Rear backing block directly behind the sliding L-Bar arm (proud of all vertical pipes at z = 1.05..1.10)
  const clampBase = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.28, 0.2, 0.05)),
    sensorMachinedMat,
  );
  clampBase.position.set(clampBracketX, lBarArmY, lBarRollerZ - 0.048);
  housingGroup.add(clampBase);

  // Front steel clamping plate holding the L-Bar horizontal arm (loosen 4 bolts -> slide -> tighten)
  const clampPlate = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.28, 0.17, 0.03)),
    sensorCastMat,
  );
  clampPlate.position.set(clampBracketX, lBarArmY, lBarRollerZ + 0.038);
  housingGroup.add(clampPlate);

  // 4 Authentic Hex Clamp Bolts (4 Vis de serrage) clearly visible from outside the machine
  const clampBoltGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.018, 0.018, 0.044, 6),
  );
  clampBoltGeo.rotateX(Math.PI / 2);
  const clampWasherGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.026, 0.026, 0.009, 12),
  );
  clampWasherGeo.rotateX(Math.PI / 2);
  for (const bx of [-0.09, 0.09]) {
    for (const by of [-0.052, 0.052]) {
      const washer = makeMesh(
        'field_sensors',
        clampWasherGeo,
        sensorBrassMat,
        false,
      );
      washer.position.set(
        clampBracketX + bx,
        lBarArmY + by,
        lBarRollerZ + 0.056,
      );
      housingGroup.add(washer);

      const bolt = makeMesh(
        'field_sensors',
        clampBoltGeo,
        sensorChromeMat,
        false,
      );
      bolt.position.set(
        clampBracketX + bx,
        lBarArmY + by,
        lBarRollerZ + 0.074,
      );
      housingGroup.add(bolt);
    }
  }

  // Crisp engraved nameplate mounted cleanly atop the 4-bolt clamp bracket (zero pipe occlusion!)
  const clampBadgeTex = createBadgeTexture(
    bag,
    maxAnisotropy,
    'BARRE L',
    '4 VIS RÉGLAGE',
    '#0f172a',
    '#f59e0b',
    '#fbbf24',
  );
  const clampBadgeMat = trackMat(
    bag,
    new THREE.MeshBasicMaterial({ map: clampBadgeTex }),
  );
  const clampBadge = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.PlaneGeometry(0.28, 0.105)),
    clampBadgeMat,
    false,
  );
  clampBadge.position.set(clampBracketX, lBarArmY + 0.145, lBarRollerZ + 0.042);
  housingGroup.add(clampBadge);

  // Sliding Horizontal Inverted L-Bar (Barre en L couchée) — translates along X by solution.lBarShiftX
  const lBarGroup = new THREE.Group();
  lBarGroup.name = 'AdjustableInvertedLBar';
  lBarGroup.position.set(initialSolution.lBarShiftX, 0, 0);
  housingGroup.add(lBarGroup);

  const lBarScaleTex = createLBarScaleTexture(bag, maxAnisotropy);
  const lBarScaleMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      map: lBarScaleTex,
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.55,
    }),
  );

  // Long horizontal arm passing cleanly through the 4-bolt clamp bracket (x = -5.57 .. -4.19)
  const lBarArmLen = 1.38;
  const lBarArmCenterX = C.lBarTipBaseX + C.lBarTipHalfWidth - lBarArmLen * 0.5;
  const lBarArm = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(lBarArmLen, 0.056, 0.044)),
    sensorBronzeMat,
  );
  lBarArm.position.set(lBarArmCenterX, lBarArmY, lBarRollerZ);
  lBarGroup.add(lBarArm);

  // Graduated slotted scale face on front (+Z) side of long horizontal arm
  const lBarScaleFace = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.PlaneGeometry(lBarArmLen - 0.04, 0.05)),
    lBarScaleMat,
    false,
  );
  lBarScaleFace.position.set(lBarArmCenterX, lBarArmY, lBarRollerZ + 0.023);
  lBarGroup.add(lBarScaleFace);

  // Short downward vertical striker leg (exact inverted L tip sitting BETWEEN FC_VER & FC_DEVER!)
  const lBarLegHeight = lBarArmY - (lBarRollerY - 0.075);
  const lBarLeg = makeMesh(
    'field_sensors',
    trackGeo(
      bag,
      new THREE.BoxGeometry(C.lBarTipHalfWidth * 2, lBarLegHeight, 0.052),
    ),
    sensorBrassMat,
  );
  lBarLeg.position.set(
    C.lBarTipBaseX,
    lBarArmY - lBarLegHeight * 0.5 + 0.022,
    lBarRollerZ,
  );
  lBarGroup.add(lBarLeg);

  // Hardened steel impact cheeks on left (FC_VER) & right (FC_DEVER) faces of the short L-Bar leg
  const cheekStripGeo = trackGeo(bag, new THREE.BoxGeometry(0.008, 0.12, 0.056));
  for (const side of [-1, 1]) {
    const impactCheek = makeMesh(
      'field_sensors',
      cheekStripGeo,
      sensorChromeMat,
      false,
    );
    impactCheek.position.set(
      C.lBarTipBaseX + side * (C.lBarTipHalfWidth + 0.001),
      lBarRollerY,
      lBarRollerZ,
    );
    lBarGroup.add(impactCheek);
  }

  // ─── 5. Translating Massive Solid Chrome Plunger Ram + 4-Column Guided Thrust Plate + Carrier Bridge ───
  // Entire group translates along +X by solution.plungerShiftX (0 .. 0.23)!
  const plungerCarrierGroup = new THREE.Group();
  plungerCarrierGroup.name = 'TranslatingPlungerRamAndCarrier';
  plungerCarrierGroup.position.set(initialSolution.plungerShiftX, 0, 0);
  rootGroup.add(plungerCarrierGroup);

  // Massive Full-Bore Solid Chrome Plunger Ram (Ø0.46, stays seated inside 140T cylinder even at full 0.56 safety over-travel!)
  const ramTotalLen = 1.45;
  const ramGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.23, 0.23, ramTotalLen, 32),
  );
  ramGeo.rotateZ(Math.PI / 2);
  const ramMesh = makeMesh('plunger_lock_cylinder', ramGeo, chromeRamMat);
  ramMesh.position.set(C.thrustPlateRearBaseX - ramTotalLen * 0.5 + 0.04, D.axisY, 0);
  plungerCarrierGroup.add(ramMesh);

  // Red painted MAX-STROKE caution band on the chrome Plunger Ram (emerges from bronze seal right before FC2 trips!)
  const cautionBandGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.233, 0.233, 0.048, 28),
  );
  cautionBandGeo.rotateZ(Math.PI / 2);
  const cautionBand = makeMesh(
    'plunger_lock_cylinder',
    cautionBandGeo,
    cautionRedMat,
    false,
  );
  cautionBand.position.set(C.sealGlandFrontX - 0.495, D.axisY, 0);
  plungerCarrierGroup.add(cautionBand);

  // Full-Span Heavy Plunger Thrust Plate (Plateau d'embiellage / Plaque de poussée)
  // Spans across ALL 4 chrome tie-bars (1.64 x 1.64) so the V-Toggle train NEVER floats in air!
  const thrustPlateCenterX = C.thrustPlateRearBaseX + 0.08; // -4.48 (= rearLugBaseX)
  const thrustPlate = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.BoxGeometry(0.2, 1.62, 1.64)),
    castSteelMat,
  );
  thrustPlate.position.set(thrustPlateCenterX, D.axisY, 0);
  plungerCarrierGroup.add(thrustPlate);

  // 4 Heavy Bronze Tie-Bar Guide Bushings (4 Bagues de guidage en bronze sur les 4 colonnes!)
  const guideBushingGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.158, 0.158, 0.3, 24),
  );
  guideBushingGeo.rotateZ(Math.PI / 2);
  const guideCollarGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.185, 0.185, 0.055, 24),
  );
  guideCollarGeo.rotateZ(Math.PI / 2);
  for (const sy of [-D.tieBarHalfY, D.tieBarHalfY]) {
    for (const sz of [-D.tieBarHalfZ, D.tieBarHalfZ]) {
      const bushing = makeMesh(
        'plunger_lock_cylinder',
        guideBushingGeo,
        bronzeSealMat,
      );
      bushing.position.set(thrustPlateCenterX, D.axisY + sy, sz);
      plungerCarrierGroup.add(bushing);

      // Front & rear stepped dust-seal collars on each bronze tie-bar sleeve
      for (const cx of [-0.145, 0.145]) {
        const collar = makeMesh(
          'plunger_lock_cylinder',
          guideCollarGeo,
          machinedSteelMat,
          false,
        );
        collar.position.set(thrustPlateCenterX + cx, D.axisY + sy, sz);
        plungerCarrierGroup.add(collar);
      }
    }
  }

  // Twin Lower Slideway Support Shoes resting flush on the machine base frame deck (y = D.baseTopY)
  const shoeDropH = D.axisY - 0.81 - D.baseTopY;
  if (shoeDropH > 0.06) {
    const legGeo = trackGeo(bag, new THREE.BoxGeometry(0.22, shoeDropH, 0.24));
    const padGeo = trackGeo(bag, new THREE.BoxGeometry(0.32, 0.065, 0.3));
    for (const sz of [-0.64, 0.64]) {
      const leg = makeMesh('plunger_lock_cylinder', legGeo, machinedSteelMat);
      leg.position.set(thrustPlateCenterX, D.baseTopY + shoeDropH * 0.5, sz);
      plungerCarrierGroup.add(leg);

      const bronzePad = makeMesh(
        'plunger_lock_cylinder',
        padGeo,
        bronzeSealMat,
        false,
      );
      bronzePad.position.set(thrustPlateCenterX, D.baseTopY + 0.032, sz);
      plungerCarrierGroup.add(bronzePad);
    }
  }

  // Twin Rear V-Toggle Clevis Ears bolted directly to the front face of Thrust Plate
  const earGeo = trackGeo(bag, new THREE.BoxGeometry(0.28, 0.34, 0.13));
  for (const zOff of [-0.5, 0.5]) {
    const ear = makeMesh('plunger_lock_cylinder', earGeo, machinedSteelMat);
    ear.position.set(C.rearLugBaseX + 0.06, D.axisY, zOff);
    plungerCarrierGroup.add(ear);
  }
  const rearPinGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.076, 0.076, 1.14, 20),
  );
  rearPinGeo.rotateX(Math.PI / 2);
  const rearPin = makeMesh('plunger_lock_cylinder', rearPinGeo, bronzeSealMat);
  rearPin.position.set(C.rearLugBaseX, D.axisY, 0);
  plungerCarrierGroup.add(rearPin);

  // Red-tipped Over-Travel Striker Cam (Doigt de commande FC2) carried on a machined steel cantilever arm
  // protruding from the front (+Z) flank of the Plunger Thrust Plate (z = 0.82 -> 1.06):
  //   - Open (shift 0): cam front at -4.398 (0.54 units short of FC2)
  //   - Normal 140T Zero-Gap Mold Lock (shift 0.34): cam front at -4.058 (wide 0.20-unit safety clearance!)
  //   - FC2 Max Piston Over-Travel (shift 0.538): cam front reaches -3.860 -> physically deflects FC2 red roller!
  const fc2CamTipBaseX = C.fc2SwitchX - C.fc2OvertravelThreshold * C.plungerMaxStroke;
  const strikerArm = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.BoxGeometry(0.11, 0.068, 0.28)),
    machinedSteelMat,
    false,
  );
  strikerArm.position.set(fc2CamTipBaseX - 0.065, fc2CamY, 0.94);
  plungerCarrierGroup.add(strikerArm);

  const strikerCam = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.BoxGeometry(0.14, 0.074, 0.085)),
    cautionRedMat,
    false,
  );
  strikerCam.position.set(fc2CamTipBaseX - 0.07, fc2CamY, fc2CamZ);
  plungerCarrierGroup.add(strikerCam);

  // ─── 5B. Dual Translating Limit Switches (FC_VER Left / LOCK & FC_DEVER Right / OPEN) ───
  // Both switches are bolted rigidly onto the translating Plunger Carrier so they move WITH the ram
  // and straddle the stationary inverted L-Bar tip:
  //   • Plunger advances (+X) -> LEFT switch FC_VER hits left face of L-Bar -> Mold Locked!
  //   • Plunger retracts (-X) -> RIGHT switch FC_DEVER hits right face of L-Bar -> Mold Open / Retract Stop!
  const fcVerSwitch = buildAdjustableRollerLeverSwitch({
    bag,
    partId: 'field_sensors',
    code: 'FC_VER',
    subLabel: 'LOCK / سد',
    xvCode: 'XV-02',
    accentHex: '#22c55e',
    leverLength: 0.145,
    maxAniso: maxAnisotropy,
    enableShadows,
    interactables,
    registerMat,
  });
  fcVerSwitch.group.position.set(
    C.fcVerLocalX,
    lBarRollerY - fcVerSwitch.rollerCenterY,
    lBarRollerZ - 0.066,
  );
  plungerCarrierGroup.add(fcVerSwitch.group);

  const fcDeverSwitch = buildAdjustableRollerLeverSwitch({
    bag,
    partId: 'field_sensors',
    code: 'FC_DEVER',
    subLabel: 'OPEN / فتح',
    xvCode: 'XV-03',
    accentHex: '#38bdf8',
    leverLength: 0.145,
    maxAniso: maxAnisotropy,
    enableShadows,
    interactables,
    registerMat,
  });
  fcDeverSwitch.group.position.set(
    C.fcDeverLocalX,
    lBarRollerY - fcDeverSwitch.rollerCenterY,
    lBarRollerZ - 0.066,
  );
  plungerCarrierGroup.add(fcDeverSwitch.group);

  // Heavy cantilevered steel switch carrier rail bolted solidly to the Plunger Thrust Plate front flank
  const dualRailY = lBarRollerY - fcVerSwitch.rollerCenterY - 0.125;
  const dualRailCenterX = (C.fcVerLocalX + C.fcDeverLocalX) * 0.5;
  const dualRailLen = C.fcDeverLocalX - C.fcVerLocalX + 0.18;
  const dualSwitchRail = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(dualRailLen, 0.055, 0.14)),
    sensorDarkMat,
  );
  dualSwitchRail.position.set(dualRailCenterX, dualRailY, lBarRollerZ - 0.07);
  plungerCarrierGroup.add(dualSwitchRail);

  // Solid transverse gusset arm anchoring the translating switch rail directly into the Plunger Thrust Plate (+Z face at z=0.82)
  const dualRailStrut = makeMesh(
    'field_sensors',
    trackGeo(bag, new THREE.BoxGeometry(0.18, 0.085, 0.34)),
    sensorMachinedMat,
  );
  dualRailStrut.position.set(thrustPlateCenterX - 0.02, dualRailY, 0.94);
  plungerCarrierGroup.add(dualRailStrut);

  // Translating Rear-Side Overhead Carrier Frame (supports Small Approach Cylinder & FC1
  // so they translate rigidly WITH the Plunger Ram, leaving the +Z operator view 100% open!)
  const upperBridgeY = D.axisY + D.tieBarHalfY + 0.2; // 3.62 (clears upper tie-bars cleanly!)
  const rearUprightH = upperBridgeY - (D.axisY - 0.38);
  const rearUpright = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.BoxGeometry(0.2, rearUprightH, 0.16)),
    machinedSteelMat,
  );
  rearUpright.position.set(
    thrustPlateCenterX,
    D.axisY - 0.38 + rearUprightH * 0.5,
    -0.5,
  );
  plungerCarrierGroup.add(rearUpright);

  // Longitudinal overhead carrier rail extending forward above the V-Toggle (at z = -0.32..+0.26)
  const railSpan = 1.62;
  const railStartX = thrustPlateCenterX - 0.06;
  const overheadSpine = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.BoxGeometry(railSpan, 0.14, 0.22)),
    castSteelMat,
  );
  overheadSpine.position.set(railStartX + railSpan * 0.5, upperBridgeY, -0.38);
  plungerCarrierGroup.add(overheadSpine);

  // Cross-cantilever arm for Small Approach Cylinder upper trunnion
  const trunnionLocalX = C.rearLugBaseX + C.approachPivotOffsetX;
  const trunnionLocalY = C.lugY + C.approachPivotOffsetY;
  const trunnionArm = makeMesh(
    'plunger_lock_cylinder',
    trackGeo(bag, new THREE.BoxGeometry(0.28, 0.14, 0.72)),
    machinedSteelMat,
  );
  trunnionArm.position.set(trunnionLocalX, upperBridgeY, -0.1);
  plungerCarrierGroup.add(trunnionArm);

  const cheekDropH = upperBridgeY - trunnionLocalY + 0.1;
  const cheekGeo = trackGeo(bag, new THREE.BoxGeometry(0.22, cheekDropH, 0.07));
  for (const cz of [-0.17, 0.17]) {
    const cheek = makeMesh('plunger_lock_cylinder', cheekGeo, machinedSteelMat, false);
    cheek.position.set(
      trunnionLocalX,
      trunnionLocalY + cheekDropH * 0.5 - 0.04,
      cz,
    );
    plungerCarrierGroup.add(cheek);
  }

  const trunnionPinGeo = trackGeo(
    bag,
    new THREE.CylinderGeometry(0.066, 0.066, 0.46, 18),
  );
  trunnionPinGeo.rotateX(Math.PI / 2);
  const trunnionPin = makeMesh(
    'plunger_lock_cylinder',
    trunnionPinGeo,
    bronzeSealMat,
    false,
  );
  trunnionPin.position.set(trunnionLocalX, trunnionLocalY, 0);
  plungerCarrierGroup.add(trunnionPin);

  const update = (
    solution: HydroMechanicalClampSolution,
    snapshot: MachineKinematicSnapshot,
  ) => {
    // Translate massive chrome Plunger Ram + Thrust Plate + Overhead Carrier + Dual Switches rigidly
    plungerCarrierGroup.position.x = solution.plungerShiftX;

    // Slide the stationary Horizontal Inverted L-Bar through its 4-bolt clamp bracket
    lBarGroup.position.x = solution.lBarShiftX;

    // Live BP03 pressure gauge needle (0 Bar = +135° / 2.35 rad, 200 Bar = -135° / -2.35 rad)
    const pNorm = Math.max(0, Math.min(1, snapshot.plungerPressureBar / 200));
    bp03NeedlePivot.rotation.z = Math.PI * 0.75 - pNorm * Math.PI * 1.5;

    // Live Clapet anti-retour piloté LED (vivid emerald/cyan when hermetically locked at 160 Bar!)
    if (snapshot.pilotCheckValveLocked) {
      clapetLedMat.color.setHex(0x10b981);
      clapetLedMat.emissive.setHex(0x10b981);
      clapetLedMat.emissiveIntensity = 1.45;
    } else if (snapshot.activeSolenoids.includes('YV18')) {
      clapetLedMat.color.setHex(0x38bdf8);
      clapetLedMat.emissive.setHex(0x38bdf8);
      clapetLedMat.emissiveIntensity = 1.1;
    } else {
      clapetLedMat.color.setHex(0x334155);
      clapetLedMat.emissive.setHex(0x000000);
      clapetLedMat.emissiveIntensity = 0;
    }

    // Live BP03 Pressostat LED (green at 160 Bar / amber while pressurizing / dark at 0)
    if (snapshot.bp03PressureReached) {
      bp03LedMat.color.setHex(0x22c55e);
      bp03LedMat.emissive.setHex(0x22c55e);
      bp03LedMat.emissiveIntensity = 1.4;
    } else if (snapshot.plungerPressureBar > 25) {
      bp03LedMat.color.setHex(0xf59e0b);
      bp03LedMat.emissive.setHex(0xf59e0b);
      bp03LedMat.emissiveIntensity = 0.95;
    } else {
      bp03LedMat.color.setHex(0x334155);
      bp03LedMat.emissive.setHex(0x000000);
      bp03LedMat.emissiveIntensity = 0;
    }

    // Live FC_VER (LEFT switch -> deflects LEFT +rad when moving +X into stationary L-Bar left face!)
    const fcVerDeflection = solution.fcVerTripped
      ? Math.min(0.56, Math.max(0.32, solution.fcVerOverlap * 24))
      : 0;
    fcVerSwitch.setDeflection(fcVerDeflection, solution.fcVerTripped, false);

    // Live FC_DEVER (RIGHT switch -> deflects RIGHT -rad when moving -X into stationary L-Bar right face!)
    const fcDeverDeflection = solution.fcDeverTripped
      ? -Math.min(0.56, Math.max(0.32, solution.fcDeverOverlap * 24))
      : 0;
    fcDeverSwitch.setDeflection(fcDeverDeflection, solution.fcDeverTripped, false);

    // Live FC2 Telemecanique ZCY45 Safety Switch: deflects & lights RED ONLY when striker cam physically contacts rubber roller!
    const camFrontX = fc2CamTipBaseX + solution.plungerShiftX;
    const contactPenetration = camFrontX - (C.fc2SwitchX - 0.036);
    const fc2PhysicallyHit =
      snapshot.fc2PlungerMaxLimit || contactPenetration >= 0.018;
    const fc2Deflection = fc2PhysicallyHit
      ? -Math.min(0.62, Math.max(0.35, contactPenetration * 12))
      : 0;
    fc2Switch.setDeflection(fc2Deflection, fc2PhysicallyHit, true);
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
