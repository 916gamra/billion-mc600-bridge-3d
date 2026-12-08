import * as THREE from 'three';
import { MachinePartId } from '../../data/machineSchema';

export interface LimitSwitchResourceBag {
  geometries: Set<THREE.BufferGeometry>;
  materials: Set<THREE.Material>;
  textures: Set<THREE.Texture>;
}

export interface PlungerRollerSwitchHandle {
  group: THREE.Group;
  /**
   * Call every frame with normalized contact compression [0..1]
   * (0 = no physical contact, > 0.05 = cam physically depressing roller plunger -> LED lights up).
   */
  setContact: (compression01: number, alarmMode?: boolean) => void;
  /** Local Y position of the outer roller contact surface when uncompressed (for exact cam alignment) */
  uncompressedTipY: number;
}

export interface RollerLeverSwitchHandle {
  group: THREE.Group;
  /**
   * Call every frame with signed deflection angle in radians (0 = untouched vertical lever;
   * non-zero = cam physically contacting & pushing rubber roller -> LED lights up).
   */
  setDeflection: (deflectionRad: number, physicallyPressed: boolean, alarmMode?: boolean) => void;
  /** Local Y of the rubber roller wheel center at rest (for exact cam alignment) */
  rollerCenterY: number;
}

function trackGeo<T extends THREE.BufferGeometry>(
  bag: LimitSwitchResourceBag,
  g: T,
): T {
  bag.geometries.add(g);
  return g;
}

function trackMat<T extends THREE.Material>(
  bag: LimitSwitchResourceBag,
  m: T,
): T {
  bag.materials.add(m);
  return m;
}

function trackTex<T extends THREE.Texture>(
  bag: LimitSwitchResourceBag,
  t: T,
): T {
  bag.textures.add(t);
  return t;
}

function createTelemecaniqueLabelTexture(
  bag: LimitSwitchResourceBag,
  maxAniso: number,
  code: string,
  subLabel: string,
  accentHex: string,
  xvCode?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Authentic Telemecanique deep cobalt-navy housing background
  ctx.fillStyle = '#253263';
  ctx.fillRect(0, 0, 256, 192);

  // Iconic left vertical white Telemecanique stripe
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(16, 14, 24, 164);

  // High-contrast code plate on right
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(52, 20, 188, 152);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(52, 20, 188, 152);

  ctx.textAlign = 'center';
  if (xvCode) {
    // High-visibility yellow/black XV-xx industrial sensor tag header
    ctx.fillStyle = '#facc15';
    ctx.fillRect(55, 23, 182, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 30px monospace';
    ctx.fillText(xvCode, 146, 54);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 38px monospace';
    ctx.fillText(code, 146, 114);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 21px monospace';
    ctx.fillText(subLabel, 146, 152);
  } else {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px monospace';
    ctx.fillText(code, 146, 92);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(subLabel, 146, 138);
  }

  const tex = trackTex(bag, new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Type A: Authentic Telemecanique ZCP21 / XCKP "Poussoir à roulette" (Axial Plunger Roller Limit Switch).
 * Designed for direct compression zones (such as V-Toggle 180° straightening FC1).
 *
 * Geometry orientation:
 *  - Body centered around local (0, 0, 0), height 0.19, width 0.11, depth 0.11.
 *  - Silver threaded collar + translating chrome plunger + top metal roller extend along +Y,
 *    reaching uncompressedTipY = +0.215.
 *  - Rotate the returned group around Z by Math.PI if mounting inverted (plunger pointing downward).
 */
export function buildPlungerRollerSwitch(options: {
  bag: LimitSwitchResourceBag;
  partId: MachinePartId;
  code: string;
  subLabel: string;
  xvCode?: string;
  accentHex?: string;
  maxAniso: number;
  enableShadows: boolean;
  interactables: THREE.Object3D[];
  registerMat: (
    partId: MachinePartId,
    params: THREE.MeshStandardMaterialParameters,
  ) => THREE.MeshStandardMaterial;
}): PlungerRollerSwitchHandle {
  const {
    bag,
    partId,
    code,
    subLabel,
    xvCode,
    accentHex = '#22c55e',
    maxAniso,
    enableShadows,
    interactables,
    registerMat,
  } = options;

  const group = new THREE.Group();
  group.name = `Telemecanique_ZCP21_${code}`;

  const bodyBlueMat = registerMat(partId, {
    color: 0x2a3970,
    roughness: 0.42,
    metalness: 0.22,
  });
  const silverMetalMat = registerMat(partId, {
    color: 0xdbe4ef,
    roughness: 0.22,
    metalness: 0.9,
  });
  const darkMetalMat = registerMat(partId, {
    color: 0x1e293b,
    roughness: 0.38,
    metalness: 0.72,
  });
  const whiteStripeMat = registerMat(partId, {
    color: 0xe2e8f0,
    roughness: 0.45,
    metalness: 0.1,
  });
  const ledMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.18,
    }),
  );

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast = enableShadows,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = enableShadows;
    m.userData.machinePartId = partId;
    if (xvCode) {
      m.userData.sensorXvCode = xvCode;
    }
    interactables.push(m);
    parent.add(m);
    return m;
  };

  // Main cobalt-blue industrial body (Telemecanique ZCP21 profile)
  addMesh(group, trackGeo(bag, new THREE.BoxGeometry(0.115, 0.19, 0.105)), bodyBlueMat);

  // Iconic silver mounting ear cutouts & top retention screw on front/back
  const earPlate = addMesh(
    group,
    trackGeo(bag, new THREE.BoxGeometry(0.118, 0.044, 0.098)),
    silverMetalMat,
    false,
  );
  earPlate.position.set(0, 0.064, 0);

  const coverScrew = addMesh(
    group,
    trackGeo(bag, new THREE.CylinderGeometry(0.015, 0.015, 0.012, 12)),
    silverMetalMat,
    false,
  );
  coverScrew.rotation.x = Math.PI / 2;
  coverScrew.position.set(0, 0.048, 0.056);

  // White Telemecanique side stripe
  const stripe = addMesh(
    group,
    trackGeo(bag, new THREE.BoxGeometry(0.016, 0.135, 0.008)),
    whiteStripeMat,
    false,
  );
  stripe.position.set(-0.038, -0.02, 0.053);

  // Crisp engraved front nameplate
  const labelTex = createTelemecaniqueLabelTexture(
    bag,
    maxAniso,
    code,
    subLabel,
    accentHex,
    xvCode,
  );
  const labelMat = trackMat(bag, new THREE.MeshBasicMaterial({ map: labelTex }));
  const plaque = addMesh(
    group,
    trackGeo(bag, new THREE.PlaneGeometry(0.108, 0.082)),
    labelMat,
    false,
  );
  plaque.position.set(0, -0.025, 0.055);

  // Brushed silver threaded plunger collar atop the body
  const collar = addMesh(
    group,
    trackGeo(bag, new THREE.CylinderGeometry(0.036, 0.042, 0.026, 18)),
    silverMetalMat,
    false,
  );
  collar.position.set(0, 0.108, 0);

  // Translating axial steel plunger + top metal roller wheel (depresses along -Y on real contact!)
  const plungerBaseY = 0.118;
  const plungerGroup = new THREE.Group();
  plungerGroup.position.set(0, plungerBaseY, 0);
  group.add(plungerGroup);

  const plungerStem = addMesh(
    plungerGroup,
    trackGeo(bag, new THREE.CylinderGeometry(0.026, 0.026, 0.068, 16)),
    silverMetalMat,
    false,
  );
  plungerStem.position.set(0, 0.034, 0);

  const topRoller = addMesh(
    plungerGroup,
    trackGeo(bag, new THREE.CylinderGeometry(0.026, 0.026, 0.026, 16)),
    silverMetalMat,
    false,
  );
  topRoller.rotation.x = Math.PI / 2;
  topRoller.position.set(0, 0.071, 0);

  const rollerPin = addMesh(
    plungerGroup,
    trackGeo(bag, new THREE.CylinderGeometry(0.008, 0.008, 0.038, 10)),
    darkMetalMat,
    false,
  );
  rollerPin.rotation.x = Math.PI / 2;
  rollerPin.position.set(0, 0.071, 0);

  // Bottom cable gland nut
  const gland = addMesh(
    group,
    trackGeo(bag, new THREE.CylinderGeometry(0.024, 0.028, 0.034, 10)),
    darkMetalMat,
    false,
  );
  gland.position.set(0, -0.112, 0);

  // Live Status LED beacon on front upper corner (lights ONLY on physical contact!)
  const ledDome = addMesh(
    group,
    trackGeo(bag, new THREE.SphereGeometry(0.024, 12, 10)),
    ledMat,
    false,
  );
  ledDome.position.set(0.044, 0.072, 0.056);

  const maxCompressionTravel = 0.052;
  const uncompressedTipY = plungerBaseY + 0.071 + 0.026; // +0.215

  const setContact = (compression01: number, alarmMode = false) => {
    const c = Math.max(0, Math.min(1, compression01));
    plungerGroup.position.y = plungerBaseY - c * maxCompressionTravel;

    const physicallyPressed = c >= 0.15;
    if (physicallyPressed) {
      const hex = alarmMode ? 0xef4444 : 0x22c55e;
      ledMat.color.setHex(hex);
      ledMat.emissive.setHex(hex);
      ledMat.emissiveIntensity = alarmMode ? 1.85 : 1.5;
    } else {
      ledMat.color.setHex(0x334155);
      ledMat.emissive.setHex(0x000000);
      ledMat.emissiveIntensity = 0;
    }
  };

  return {
    group,
    setContact,
    uncompressedTipY,
  };
}

/**
 * Type B: Authentic Telemecanique ZCY45 / XCKJ "Levier à roulette réglable"
 * (Adjustable Slotted Roller-Lever Limit Switch).
 * Designed for sliding/tangential travel zones (Plunger FC2, Screw Réglette FC_INJ/FC_DOS,
 * Carriage Réglette FC_BUSE_AV/FC_BUSE_AR).
 *
 * Geometry orientation:
 *  - Cobalt-blue body centered at local (0, 0, 0), height 0.19, width 0.115, depth 0.105.
 *  - Silver turret head at y = +0.135; slotted stainless lever pivots at (0, +0.145, +0.062)
 *    with black rubber roller wheel extending upward to rollerCenterY = +0.305!
 */
export function buildAdjustableRollerLeverSwitch(options: {
  bag: LimitSwitchResourceBag;
  partId: MachinePartId;
  code: string;
  subLabel: string;
  xvCode?: string;
  accentHex?: string;
  leverLength?: number;
  maxAniso: number;
  enableShadows: boolean;
  interactables: THREE.Object3D[];
  registerMat: (
    partId: MachinePartId,
    params: THREE.MeshStandardMaterialParameters,
  ) => THREE.MeshStandardMaterial;
}): RollerLeverSwitchHandle {
  const {
    bag,
    partId,
    code,
    subLabel,
    xvCode,
    accentHex = '#38bdf8',
    leverLength = 0.175,
    maxAniso,
    enableShadows,
    interactables,
    registerMat,
  } = options;

  const group = new THREE.Group();
  group.name = `Telemecanique_ZCY45_${code}`;

  const bodyBlueMat = registerMat(partId, {
    color: 0x2a3970,
    roughness: 0.42,
    metalness: 0.22,
  });
  const turretMetalMat = registerMat(partId, {
    color: 0xcbd5e1,
    roughness: 0.26,
    metalness: 0.86,
  });
  const stainlessArmMat = registerMat(partId, {
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.92,
  });
  const rubberWheelMat = registerMat(partId, {
    color: 0x111827,
    roughness: 0.78,
    metalness: 0.08,
  });
  const whiteStripeMat = registerMat(partId, {
    color: 0xe2e8f0,
    roughness: 0.45,
    metalness: 0.1,
  });
  const ledMat = trackMat(
    bag,
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.18,
    }),
  );

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast = enableShadows,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = enableShadows;
    m.userData.machinePartId = partId;
    if (xvCode) {
      m.userData.sensorXvCode = xvCode;
    }
    interactables.push(m);
    parent.add(m);
    return m;
  };

  // Cobalt-blue Telemecanique body
  addMesh(group, trackGeo(bag, new THREE.BoxGeometry(0.115, 0.19, 0.105)), bodyBlueMat);

  // White Telemecanique side stripe
  const stripe = addMesh(
    group,
    trackGeo(bag, new THREE.BoxGeometry(0.014, 0.135, 0.008)),
    whiteStripeMat,
    false,
  );
  stripe.position.set(-0.04, -0.02, 0.054);

  // Code nameplate
  const labelTex = createTelemecaniqueLabelTexture(
    bag,
    maxAniso,
    code,
    subLabel,
    accentHex,
    xvCode,
  );
  const labelMat = trackMat(bag, new THREE.MeshBasicMaterial({ map: labelTex }));
  const plaque = addMesh(
    group,
    trackGeo(bag, new THREE.PlaneGeometry(0.108, 0.082)),
    labelMat,
    false,
  );
  plaque.position.set(0, -0.028, 0.056);

  // Silver rotary turret head (ZCKD15 style)
  const turret = addMesh(
    group,
    trackGeo(bag, new THREE.BoxGeometry(0.095, 0.072, 0.095)),
    turretMetalMat,
    false,
  );
  turret.position.set(0, 0.131, 0);

  // Rotary shaft hub protruding forward (+Z)
  const pivotY = 0.14;
  const pivotZ = 0.062;
  const shaftHub = addMesh(
    group,
    trackGeo(bag, new THREE.CylinderGeometry(0.022, 0.022, 0.03, 14)),
    turretMetalMat,
    false,
  );
  shaftHub.rotation.x = Math.PI / 2;
  shaftHub.position.set(0, pivotY, pivotZ - 0.008);

  // Pivoting slotted stainless steel lever arm (ZCY45) + black rubber roller wheel!
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0, pivotY, pivotZ);
  group.add(leverPivot);

  // Twin side rails forming the iconic ZCY45 adjustable slotted arm (extends below pivot too!)
  const tailLen = 0.075;
  const totalArmLen = leverLength + tailLen;
  const armCenterY = (leverLength - tailLen) * 0.5;
  const railGeo = trackGeo(bag, new THREE.BoxGeometry(0.011, totalArmLen, 0.014));
  for (const rx of [-0.016, 0.016]) {
    const rail = addMesh(leverPivot, railGeo, stainlessArmMat, false);
    rail.position.set(rx, armCenterY, 0);
  }
  // Bottom loop cap of ZCY45 arm
  const tailCap = addMesh(
    leverPivot,
    trackGeo(bag, new THREE.BoxGeometry(0.044, 0.02, 0.014)),
    stainlessArmMat,
    false,
  );
  tailCap.position.set(0, -tailLen, 0);

  // Central serrated clamping screw at pivot
  const clampScrew = addMesh(
    leverPivot,
    trackGeo(bag, new THREE.CylinderGeometry(0.018, 0.018, 0.022, 12)),
    turretMetalMat,
    false,
  );
  clampScrew.rotation.x = Math.PI / 2;
  clampScrew.position.set(0, 0, 0.008);

  // Black rubber roller wheel with stainless center axle at tip of lever!
  const wheelOuter = addMesh(
    leverPivot,
    trackGeo(bag, new THREE.CylinderGeometry(0.036, 0.036, 0.024, 18)),
    rubberWheelMat,
    false,
  );
  wheelOuter.rotation.x = Math.PI / 2;
  wheelOuter.position.set(0, leverLength, 0.004);

  const wheelHub = addMesh(
    leverPivot,
    trackGeo(bag, new THREE.CylinderGeometry(0.016, 0.016, 0.028, 12)),
    stainlessArmMat,
    false,
  );
  wheelHub.rotation.x = Math.PI / 2;
  wheelHub.position.set(0, leverLength, 0.004);

  // Bottom M16 cable gland nut (exact twin-wire exit point matching ZCP21)
  const gland = addMesh(
    group,
    trackGeo(bag, new THREE.CylinderGeometry(0.024, 0.028, 0.036, 10)),
    rubberWheelMat,
    false,
  );
  gland.position.set(0, -0.112, 0);

  const glandNut = addMesh(
    group,
    trackGeo(bag, new THREE.CylinderGeometry(0.031, 0.031, 0.014, 6)),
    turretMetalMat,
    false,
  );
  glandNut.position.set(0, -0.098, 0);

  // Live Status LED beacon on top corner of blue body (lights ONLY on physical contact!)
  const ledDome = addMesh(
    group,
    trackGeo(bag, new THREE.SphereGeometry(0.024, 12, 10)),
    ledMat,
    false,
  );
  ledDome.position.set(0.045, 0.072, 0.056);

  const rollerCenterY = pivotY + leverLength;

  const setDeflection = (
    deflectionRad: number,
    physicallyPressed: boolean,
    alarmMode = false,
  ) => {
    leverPivot.rotation.z = deflectionRad;
    if (physicallyPressed) {
      const hex = alarmMode ? 0xef4444 : 0x22c55e;
      ledMat.color.setHex(hex);
      ledMat.emissive.setHex(hex);
      ledMat.emissiveIntensity = alarmMode ? 1.85 : 1.5;
    } else {
      ledMat.color.setHex(0x334155);
      ledMat.emissive.setHex(0x000000);
      ledMat.emissiveIntensity = 0;
    }
  };

  return {
    group,
    setDeflection,
    rollerCenterY,
  };
}
