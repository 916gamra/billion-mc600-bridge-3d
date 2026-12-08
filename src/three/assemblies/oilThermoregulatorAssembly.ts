import * as THREE from 'three';
import {
  OIL_THERMOREGULATOR_PARTS,
  OilThermoregulatorPartId,
  OilThermoregulatorState,
} from './oilThermoregulatorState';
import {
  PipePoint3,
  buildFilleted90PipePolyline,
  buildFlexibleHosePoints,
} from './pipeRoutingMath';

export interface OilThermoregulatorAssemblyHandle {
  rootGroup: THREE.Group;
  interactables: THREE.Object3D[];
  setSubPartHighlight: (
    selected: OilThermoregulatorPartId | null,
    hovered: OilThermoregulatorPartId | null,
  ) => void;
  update: (state: OilThermoregulatorState) => void;
  dispose: () => void;
}

class SerpentinHelixCurve extends THREE.Curve<THREE.Vector3> {
  private readonly radius: number;
  private readonly height: number;
  private readonly turns: number;

  constructor(radius: number, height: number, turns: number) {
    super();
    this.radius = radius;
    this.height = height;
    this.turns = turns;
  }

  getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const a = t * Math.PI * 2 * this.turns;
    return optionalTarget.set(
      Math.cos(a) * this.radius,
      t * this.height,
      Math.sin(a) * this.radius,
    );
  }
}

function drawCoffretTelemetry(
  ctx: CanvasRenderingContext2D,
  state: OilThermoregulatorState,
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = state.floatSwitchOk ? '#ea580c' : '#ef4444';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Header
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(16, 16, w - 32, 64);
  ctx.fillStyle = '#0c0a09';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('THERMORÉGULATEUR 380V', w * 0.5, 44);
  ctx.font = 'bold 17px monospace';
  ctx.fillText('HUILE CALOPORTEUSE · PID AUTONOME', w * 0.5, 69);

  // PID Digital Screen
  ctx.fillStyle = '#020617';
  ctx.fillRect(28, 96, w - 56, 138);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 96, w - 56, 138);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('PV MESURE', 44, 146);
  ctx.fillText('SV CONSIGNE', 44, 208);

  ctx.textAlign = 'right';
  ctx.fillStyle = state.coolingSolenoidOpen
    ? '#38bdf8'
    : state.heatingContactOn
      ? '#fb923c'
      : '#22c55e';
  ctx.font = 'bold 54px monospace';
  ctx.fillText(`${state.oilTempC.toFixed(1)}°C`, w - 44, 154);

  ctx.fillStyle = '#22c55e';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(`${state.setpointC.toFixed(0)}°C`, w - 44, 212);

  // Status badges row
  const badges: Array<{ label: string; on: boolean; color: string }> = [
    { label: 'POMPE', on: state.pumpRunning, color: '#22c55e' },
    { label: 'CHAUFFE 380V', on: state.heatingContactOn, color: '#f97316' },
    { label: 'EAU REFROID.', on: state.coolingSolenoidOpen, color: '#0ea5e9' },
    { label: 'NIVEAU BAS', on: !state.floatSwitchOk, color: '#ef4444' },
  ];
  const bw = (w - 56 - 24) / 2;
  badges.forEach((b, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = 28 + col * (bw + 24);
    const by = 252 + row * 72;
    ctx.fillStyle = b.on ? b.color : '#1e293b';
    ctx.fillRect(bx, by, bw, 56);
    ctx.strokeStyle = b.on ? '#ffffff' : '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, 56);
    ctx.fillStyle = b.on ? '#090d14' : '#64748b';
    ctx.font = 'bold 19px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, bx + bw * 0.5, by + 34);
  });

  // Footer mode banner
  ctx.fillStyle = !state.floatSwitchOk ? '#7f1d1d' : '#1e293b';
  ctx.fillRect(28, 404, w - 56, 76);
  ctx.fillStyle = !state.floatSwitchOk ? '#fecaca' : '#e2e8f0';
  ctx.font = 'bold 19px monospace';
  ctx.textAlign = 'center';
  const modeMsg = !state.powerOn
    ? 'SECTIONNEUR 380V ARRÊT (OFF)'
    : !state.floatSwitchOk
      ? 'FC FLOTTEUR HORS HUILE: COUPURE!'
      : state.coolingSolenoidOpen
        ? 'REFROIDISSEMENT EAU ACTIF'
        : state.heatingContactOn
          ? 'CHAUFFE THERMOPLONGEURS ON'
          : 'MAINTIEN EN CIRCULATION';
  ctx.fillText(modeMsg, w * 0.5, 450);
}

/**
 * Dedicated Standalone 3D Model of the 380V Thermorégulateur d'huile
 * (`Huile caloporteuse`) connected via separated Hot-Oil & Cold-Water flexibles
 * to the BILLION Bakelite Injection Barrel section.
 */
export function buildOilThermoregulatorAssembly(
  maxAnisotropy = 4,
  enableShadows = true,
): OilThermoregulatorAssemblyHandle {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const interactables: THREE.Object3D[] = [];
  const subPartMaterials = new Map<
    OilThermoregulatorPartId,
    THREE.MeshStandardMaterial[]
  >();
  const baseEmissive = new Map<
    THREE.MeshStandardMaterial,
    { hex: number; intensity: number }
  >();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.add(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.add(m);
    return m;
  };

  const makeMat = (
    partId: OilThermoregulatorPartId,
    params: THREE.MeshStandardMaterialParameters,
    allowHighlight = true,
  ): THREE.MeshStandardMaterial => {
    const mat = trackMat(new THREE.MeshStandardMaterial(params));
    if (allowHighlight) {
      const list = subPartMaterials.get(partId) ?? [];
      list.push(mat);
      subPartMaterials.set(partId, list);
      baseEmissive.set(mat, {
        hex: mat.emissive.getHex(),
        intensity: mat.emissiveIntensity,
      });
    }
    return mat;
  };

  const addMesh = (
    parent: THREE.Object3D,
    partId: OilThermoregulatorPartId,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    cast = enableShadows,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = enableShadows;
    m.userData.oilThermoregulatorPartId = partId;
    interactables.push(m);
    parent.add(m);
    return m;
  };

  const rootGroup = new THREE.Group();
  rootGroup.name = 'OilThermoregulatorStudioRoot';

  // --- Shared Industrial Materials ---
  const chassisDarkMat = makeMat('electrical_box_380v', {
    color: 0x263142,
    roughness: 0.45,
    metalness: 0.65,
  });
  const orangeShellMat = makeMat('reservoir_caloporteur', {
    color: 0xc2410c,
    roughness: 0.36,
    metalness: 0.28,
  });
  const stainlessMat = makeMat('reservoir_caloporteur', {
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.85,
  });
  const glassTankMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  const thermalOilMat = makeMat(
    'reservoir_caloporteur',
    {
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.22,
      roughness: 0.22,
      metalness: 0.1,
      transparent: true,
      opacity: 0.78,
    },
    true,
  );
  const floatBallMat = makeMat('float_lever_switch', {
    color: 0xea580c,
    roughness: 0.28,
    metalness: 0.45,
  });
  const floatRodMat = makeMat('float_lever_switch', {
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const limitSwitchBodyMat = makeMat('float_lever_switch', {
    color: 0x1d4ed8,
    roughness: 0.4,
    metalness: 0.22,
  });
  const limitSwitchLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    }),
  );
  const pumpCastMat = makeMat('gear_circulation_pump', {
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.72,
  });
  const pumpGearMat = makeMat('gear_circulation_pump', {
    color: 0xfbbf24,
    roughness: 0.24,
    metalness: 0.88,
  });
  const chaudiereBodyMat = makeMat('boiler_thermoplongeurs', {
    color: 0x475569,
    roughness: 0.36,
    metalness: 0.78,
  });
  const heaterGlowMat = makeMat('boiler_thermoplongeurs', {
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.9,
    roughness: 0.28,
    metalness: 0.35,
  });
  const copperCoilMat = makeMat('cooling_serpentin_water', {
    color: 0xd97736,
    roughness: 0.24,
    metalness: 0.9,
  });
  const waterBlueMat = makeMat('cooling_serpentin_water', {
    color: 0x0284c7,
    roughness: 0.32,
    metalness: 0.55,
  });
  const waterCyanMat = makeMat('cooling_serpentin_water', {
    color: 0x38bdf8,
    roughness: 0.32,
    metalness: 0.52,
  });
  const waterEvLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.1,
      roughness: 0.2,
    }),
  );
  const brassMat = makeMat('barrel_flexibles', {
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.88,
  });
  const pt100Mat = makeMat('pt100_probe', {
    color: 0xa855f7,
    roughness: 0.3,
    metalness: 0.5,
  });
  const barrelSteelMat = makeMat('barrel_flexibles', {
    color: 0x64748b,
    roughness: 0.34,
    metalness: 0.84,
  });
  const barrelCopperMat = makeMat('barrel_flexibles', {
    color: 0xe07a32,
    roughness: 0.24,
    metalness: 0.9,
  });
  const flexOilMat = makeMat('barrel_flexibles', {
    color: 0xc2410c,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.2,
    roughness: 0.45,
    metalness: 0.45,
  });
  const flexWaterMat = makeMat('cooling_serpentin_water', {
    color: 0x0ea5e9,
    roughness: 0.42,
    metalness: 0.28,
  });
  const stauffGreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.52,
      metalness: 0.1,
    }),
  );

  const buildRigid90 = (
    parent: THREE.Object3D,
    partId: OilThermoregulatorPartId,
    pts: readonly PipePoint3[],
    radius: number,
    mat: THREE.Material,
    bendR = 0.035,
  ) => {
    const poly = buildFilleted90PipePolyline(pts, bendR, 5);
    const curvePath = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < poly.length - 1; i++) {
      const a = new THREE.Vector3(poly[i].x, poly[i].y, poly[i].z);
      const b = new THREE.Vector3(poly[i + 1].x, poly[i + 1].y, poly[i + 1].z);
      if (a.distanceTo(b) > 1e-4) curvePath.add(new THREE.LineCurve3(a, b));
    }
    const geo = trackGeo(
      new THREE.TubeGeometry(curvePath, Math.max(18, poly.length * 4), radius, 10, false),
    );
    return addMesh(parent, partId, geo, mat, false);
  };

  const buildFlex = (
    parent: THREE.Object3D,
    partId: OilThermoregulatorPartId,
    start: PipePoint3,
    end: PipePoint3,
    sDir: PipePoint3,
    eDir: PipePoint3,
    radius: number,
    mat: THREE.Material,
    sag = 0.08,
    bulgeZ = -0.08,
  ) => {
    const pts = buildFlexibleHosePoints(start, end, sDir, eDir, sag, bulgeZ, 18);
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
    addMesh(parent, partId, trackGeo(new THREE.TubeGeometry(curve, 24, radius, 10, false)), mat, false);
    const ferruleGeo = trackGeo(new THREE.CylinderGeometry(radius * 1.4, radius * 1.4, 0.045, 6));
    for (const [pos, dir] of [
      [start, sDir],
      [end, eDir],
    ] as const) {
      const m = addMesh(parent, partId, ferruleGeo, brassMat, false);
      m.position.set(pos.x, pos.y, pos.z);
      const v = new THREE.Vector3(dir.x, dir.y, dir.z).normalize();
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. WHEELED 380V THERMOREGULATOR UNIT (x = -0.42, y = 0, z = 0)
  // ═══════════════════════════════════════════════════════════════════════════
  const unitGroup = new THREE.Group();
  unitGroup.position.set(-0.42, 0, 0);
  rootGroup.add(unitGroup);

  // Heavy base frame + 4 industrial caster wheels seated on y = 0
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.36, 0.36]) {
    for (const wz of [-0.26, 0.26]) {
      const wheel = addMesh(unitGroup, 'electrical_box_380v', wheelGeo, chassisDarkMat);
      wheel.position.set(wx, 0.048, wz);
    }
  }
  const basePlate = addMesh(
    unitGroup,
    'electrical_box_380v',
    trackGeo(new THREE.BoxGeometry(0.92, 0.06, 0.68)),
    chassisDarkMat,
  );
  basePlate.position.set(0, 0.12, 0);

  // Rear & left structural cabinet panels (open front & right in Cutaway mode!)
  const backCabinetWall = addMesh(
    unitGroup,
    'electrical_box_380v',
    trackGeo(new THREE.BoxGeometry(0.92, 1.04, 0.04)),
    chassisDarkMat,
  );
  backCabinetWall.position.set(0, 0.67, -0.32);

  const leftCabinetWall = addMesh(
    unitGroup,
    'electrical_box_380v',
    trackGeo(new THREE.BoxGeometry(0.04, 1.04, 0.68)),
    orangeShellMat,
  );
  leftCabinetWall.position.set(-0.44, 0.67, 0);

  // Removable outer cutaway enclosure door (`cutawayDoorGroup`)
  const cutawayDoorGroup = new THREE.Group();
  unitGroup.add(cutawayDoorGroup);
  const frontDoor = addMesh(
    cutawayDoorGroup,
    'reservoir_caloporteur',
    trackGeo(new THREE.BoxGeometry(0.86, 0.72, 0.035)),
    orangeShellMat,
  );
  frontDoor.position.set(0, 0.51, 0.325);
  const rightDoor = addMesh(
    cutawayDoorGroup,
    'reservoir_caloporteur',
    trackGeo(new THREE.BoxGeometry(0.035, 1.04, 0.64)),
    orangeShellMat,
  );
  rightDoor.position.set(0.44, 0.67, 0);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. RESERVOIR D'HUILE CALOPORTEUSE + SUBMERGED SERPENTIN + FLOAT LEVER SWITCH
  // ═══════════════════════════════════════════════════════════════════════════
  const reservoirGroup = new THREE.Group();
  reservoirGroup.position.set(-0.18, 0.44, -0.02);
  unitGroup.add(reservoirGroup);

  const tankW = 0.4;
  const tankH = 0.5;
  const tankD = 0.42;

  const tankBack = addMesh(
    reservoirGroup,
    'reservoir_caloporteur',
    trackGeo(new THREE.BoxGeometry(tankW, tankH, 0.025)),
    stainlessMat,
  );
  tankBack.position.set(0, 0, -tankD * 0.5);

  const tankBottom = addMesh(
    reservoirGroup,
    'reservoir_caloporteur',
    trackGeo(new THREE.BoxGeometry(tankW, 0.025, tankD)),
    stainlessMat,
  );
  tankBottom.position.set(0, -tankH * 0.5, 0);

  const tankTopLid = addMesh(
    reservoirGroup,
    'reservoir_caloporteur',
    trackGeo(new THREE.BoxGeometry(tankW + 0.02, 0.03, tankD + 0.02)),
    stainlessMat,
  );
  tankTopLid.position.set(0, tankH * 0.5 + 0.015, 0);

  const tankGlassFront = addMesh(
    reservoirGroup,
    'reservoir_caloporteur',
    trackGeo(new THREE.BoxGeometry(tankW - 0.03, tankH - 0.03, 0.014)),
    glassTankMat,
    false,
  );
  tankGlassFront.position.set(0, 0, tankD * 0.5);

  // Live Thermal Oil Fill Volume (`Huile caloporteuse`) anchored to bottom
  const oilGeo = trackGeo(new THREE.BoxGeometry(tankW - 0.04, tankH - 0.05, tankD - 0.04));
  oilGeo.translate(0, (tankH - 0.05) * 0.5, 0);
  const oilFillMesh = addMesh(
    reservoirGroup,
    'reservoir_caloporteur',
    oilGeo,
    thermalOilMat,
    false,
  );
  oilFillMesh.position.set(0, -tankH * 0.5 + 0.018, 0);

  // Submerged Copper Cooling Coil (`Serpentin eau froide`) inside Reservoir
  const serpentinCurve = new SerpentinHelixCurve(0.095, 0.24, 5);
  const serpentinMesh = addMesh(
    reservoirGroup,
    'cooling_serpentin_water',
    trackGeo(new THREE.TubeGeometry(serpentinCurve, 80, 0.014, 10, false)),
    copperCoilMat,
    false,
  );
  serpentinMesh.position.set(-0.07, -0.18, -0.02);

  // Rear cold-water inlet/outlet pipes on Serpentin + automatic Électrovanne d'eau
  buildRigid90(
    reservoirGroup,
    'cooling_serpentin_water',
    [
      { x: -0.07, y: -0.18, z: -0.11 },
      { x: -0.07, y: -0.18, z: -0.34 },
      { x: 0.02, y: -0.18, z: -0.34 },
    ],
    0.014,
    waterBlueMat,
  );
  buildRigid90(
    reservoirGroup,
    'cooling_serpentin_water',
    [
      { x: -0.07, y: 0.06, z: -0.11 },
      { x: -0.07, y: 0.06, z: -0.34 },
      { x: 0.14, y: 0.06, z: -0.34 },
    ],
    0.014,
    waterCyanMat,
  );

  // Automatic 24V Cooling Solenoid Valve (`Électrovanne eau froide`) mounted inline on rear Serpentin inlet
  const waterEvBody = addMesh(
    reservoirGroup,
    'cooling_serpentin_water',
    trackGeo(new THREE.BoxGeometry(0.085, 0.085, 0.08)),
    brassMat,
    false,
  );
  waterEvBody.position.set(0.02, -0.18, -0.34);
  const waterEvCoil = addMesh(
    reservoirGroup,
    'cooling_serpentin_water',
    trackGeo(new THREE.BoxGeometry(0.065, 0.07, 0.065)),
    chassisDarkMat,
    false,
  );
  waterEvCoil.position.set(0.02, -0.1, -0.34);
  const waterEvLed = addMesh(
    reservoirGroup,
    'cooling_serpentin_water',
    trackGeo(new THREE.BoxGeometry(0.032, 0.024, 0.024)),
    waterEvLedMat,
    false,
  );
  waterEvLed.position.set(0.02, -0.06, -0.34);

  // Mechanical Ball Float (`Flotteur à boule + Tige`) -> Dry Elevated `Fin de course` ABOVE Tank Roof!
  const floatGland = addMesh(
    reservoirGroup,
    'float_lever_switch',
    trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.055, 8)),
    brassMat,
    false,
  );
  floatGland.position.set(0.11, tankH * 0.5 + 0.04, 0.04);

  const floatAssemblyGroup = new THREE.Group();
  floatAssemblyGroup.position.set(0.11, 0.0, 0.04);
  reservoirGroup.add(floatAssemblyGroup);

  const floatSphere = addMesh(
    floatAssemblyGroup,
    'float_lever_switch',
    trackGeo(new THREE.SphereGeometry(0.055, 18, 14)),
    floatBallMat,
  );
  floatSphere.position.set(0, 0, 0);

  const floatRod = addMesh(
    floatAssemblyGroup,
    'float_lever_switch',
    trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.52, 12)),
    floatRodMat,
    false,
  );
  floatRod.position.set(0, 0.26, 0);

  const floatCamCollar = addMesh(
    floatAssemblyGroup,
    'float_lever_switch',
    trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.032, 14)),
    brassMat,
    false,
  );
  floatCamCollar.position.set(0, 0.49, 0);

  // Cool-Air Standoff Tower & Upper Dry `Fin de course` Switch (well above 150-200°C oil lid!)
  const switchStandoff = addMesh(
    reservoirGroup,
    'float_lever_switch',
    trackGeo(new THREE.BoxGeometry(0.045, 0.26, 0.06)),
    chassisDarkMat,
    false,
  );
  switchStandoff.position.set(0.02, tankH * 0.5 + 0.16, 0.04);

  const limitSwitchBody = addMesh(
    reservoirGroup,
    'float_lever_switch',
    trackGeo(new THREE.BoxGeometry(0.075, 0.11, 0.065)),
    limitSwitchBodyMat,
  );
  limitSwitchBody.position.set(0.02, tankH * 0.5 + 0.26, 0.04);

  const limitSwitchArmPivot = new THREE.Group();
  limitSwitchArmPivot.position.set(0.06, tankH * 0.5 + 0.28, 0.04);
  reservoirGroup.add(limitSwitchArmPivot);
  const leverArm = addMesh(
    limitSwitchArmPivot,
    'float_lever_switch',
    trackGeo(new THREE.BoxGeometry(0.075, 0.016, 0.018)),
    floatRodMat,
    false,
  );
  leverArm.position.set(0.03, 0, 0);

  const limitSwitchLed = addMesh(
    reservoirGroup,
    'float_lever_switch',
    trackGeo(new THREE.BoxGeometry(0.036, 0.028, 0.02)),
    limitSwitchLedMat,
    false,
  );
  limitSwitchLed.position.set(0.02, tankH * 0.5 + 0.26, 0.08);

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. GEAR CIRCULATION PUMP (`Pompe à engrenages`) & 380V CHAUDIÈRE
  // ═══════════════════════════════════════════════════════════════════════════
  const pumpGroup = new THREE.Group();
  pumpGroup.position.set(0.22, 0.28, 0.08);
  unitGroup.add(pumpGroup);

  const pumpBody = addMesh(
    pumpGroup,
    'gear_circulation_pump',
    trackGeo(new THREE.BoxGeometry(0.22, 0.17, 0.15)),
    pumpCastMat,
  );
  void pumpBody;

  const gearSpinA = new THREE.Group();
  gearSpinA.position.set(-0.04, 0, 0.085);
  pumpGroup.add(gearSpinA);
  const gearSpinB = new THREE.Group();
  gearSpinB.position.set(0.04, 0, 0.085);
  pumpGroup.add(gearSpinB);

  const gearHubGeo = trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.025, 16));
  gearHubGeo.rotateX(Math.PI / 2);
  const toothGeo = trackGeo(new THREE.BoxGeometry(0.015, 0.088, 0.022));
  for (const gSpin of [gearSpinA, gearSpinB]) {
    addMesh(gSpin, 'gear_circulation_pump', gearHubGeo, pumpGearMat, false);
    for (let t = 0; t < 4; t++) {
      const tooth = addMesh(gSpin, 'gear_circulation_pump', toothGeo, pumpGearMat, false);
      tooth.rotation.z = (t * Math.PI) / 4;
    }
  }

  // Pump motor housing behind gear head
  const motorGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 18));
  motorGeo.rotateX(Math.PI / 2);
  const pumpMotor = addMesh(pumpGroup, 'gear_circulation_pump', motorGeo, chassisDarkMat);
  pumpMotor.position.set(0, 0, -0.18);

  // Suction pipe: Reservoir bottom -> Gear Pump
  buildRigid90(
    unitGroup,
    'gear_circulation_pump',
    [
      { x: 0.02, y: 0.28, z: -0.02 },
      { x: 0.11, y: 0.28, z: -0.02 },
      { x: 0.11, y: 0.28, z: 0.08 },
    ],
    0.022,
    stainlessMat,
  );

  // 380V Chaudière (`Corps de chauffe` with Cutaway Window exposing 3 Thermoplongeurs + PT100)
  const boilerVesselGroup = new THREE.Group();
  boilerVesselGroup.position.set(0.22, 0.62, -0.02);
  unitGroup.add(boilerVesselGroup);

  const vesselShellGeo = trackGeo(
    new THREE.CylinderGeometry(0.135, 0.135, 0.36, 22, 1, true, Math.PI * 0.45, Math.PI * 1.15),
  );
  const vesselRear = addMesh(
    boilerVesselGroup,
    'boiler_thermoplongeurs',
    vesselShellGeo,
    chaudiereBodyMat,
  );
  void vesselRear;

  const vesselCapGeo = trackGeo(new THREE.CylinderGeometry(0.142, 0.142, 0.036, 22));
  for (const cy of [-0.18, 0.18]) {
    const cap = addMesh(boilerVesselGroup, 'boiler_thermoplongeurs', vesselCapGeo, brassMat);
    cap.position.set(0, cy, 0);
  }

  // 3 U-bent 380V Thermoplongeurs visibly glowing inside the Chaudière
  const elementGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 12));
  for (const [ex, ez] of [
    [-0.045, 0.03],
    [0.0, -0.02],
    [0.045, 0.03],
  ] as const) {
    const rod = addMesh(
      boilerVesselGroup,
      'boiler_thermoplongeurs',
      elementGeo,
      heaterGlowMat,
      false,
    );
    rod.position.set(ex, 0, ez);
  }

  // Sonde PT100 Probe mounted atop Chaudière outlet
  const pt100Stem = addMesh(
    boilerVesselGroup,
    'pt100_probe',
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 10)),
    stainlessMat,
    false,
  );
  pt100Stem.position.set(-0.07, 0.22, 0.04);
  const pt100Head = addMesh(
    boilerVesselGroup,
    'pt100_probe',
    trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.045, 12)),
    pt100Mat,
    false,
  );
  pt100Head.position.set(-0.07, 0.28, 0.04);

  // Pump -> Chaudière -> Top Brass DÉPART Port
  buildRigid90(
    unitGroup,
    'boiler_thermoplongeurs',
    [
      { x: 0.22, y: 0.36, z: 0.08 },
      { x: 0.22, y: 0.44, z: 0.08 },
      { x: 0.22, y: 0.44, z: -0.02 },
    ],
    0.022,
    stainlessMat,
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. 380V COFFRET ÉLECTRIQUE + LIVE PID SCREEN (raised cleanly above PT100 probe)
  // ═══════════════════════════════════════════════════════════════════════════
  const coffretGroup = new THREE.Group();
  coffretGroup.position.set(0.2, 1.18, 0.08);
  unitGroup.add(coffretGroup);

  const coffretBox = addMesh(
    coffretGroup,
    'electrical_box_380v',
    trackGeo(new THREE.BoxGeometry(0.46, 0.46, 0.32)),
    chassisDarkMat,
  );
  void coffretBox;

  const coffretCanvas = document.createElement('canvas');
  coffretCanvas.width = 512;
  coffretCanvas.height = 512;
  const coffretCtx = coffretCanvas.getContext('2d')!;
  const coffretTex = new THREE.CanvasTexture(coffretCanvas);
  coffretTex.colorSpace = THREE.SRGBColorSpace;
  coffretTex.anisotropy = maxAnisotropy;
  textures.add(coffretTex);

  const coffretFace = addMesh(
    coffretGroup,
    'electrical_box_380v',
    trackGeo(new THREE.PlaneGeometry(0.42, 0.42)),
    trackMat(new THREE.MeshBasicMaterial({ map: coffretTex })),
    false,
  );
  coffretFace.position.set(0, 0, 0.163);

  // Side 380V Main Rotary Switch (`Sectionneur 380V`)
  const isolatorKnob = addMesh(
    coffretGroup,
    'electrical_box_380v',
    trackGeo(new THREE.BoxGeometry(0.04, 0.08, 0.03)),
    heaterGlowMat,
    false,
  );
  isolatorKnob.position.set(0.245, -0.08, 0.05);

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. BARREL SAMPLE SECTION + SEPARATED HOT-OIL & COLD-WATER FLEXIBLES
  // ═══════════════════════════════════════════════════════════════════════════
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(1.18, 0.64, 0);
  rootGroup.add(barrelGroup);

  // Machined barrel steel support stanchions seated on floor
  const stanchionGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.62, 0.24));
  for (const sx of [-0.42, 0.56]) {
    const leg = addMesh(barrelGroup, 'barrel_flexibles', stanchionGeo, chassisDarkMat);
    leg.position.set(sx, -0.33, 0);
  }

  // Barrel Cylinder (`Fourreau`)
  const barrelGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 1.38, 22));
  barrelGeo.rotateZ(Math.PI / 2);
  addMesh(barrelGroup, 'barrel_flexibles', barrelGeo, barrelSteelMat);

  // 6 Copper Heating Coils on heated barrel section (local x = -0.52 .. +0.16)
  const coilGeo = trackGeo(new THREE.TorusGeometry(0.188, 0.022, 10, 24));
  coilGeo.rotateY(Math.PI / 2);
  for (const cx of [-0.48, -0.35, -0.22, -0.09, 0.04, 0.16]) {
    const c = addMesh(barrelGroup, 'barrel_flexibles', coilGeo, barrelCopperMat);
    c.position.set(cx, 0, 0);
  }

  // Twin Hot-Oil Copper Headers (`Aller` & `Retour`) ending cleanly at x = -0.56 (world 0.62) — NEVER crossing Zone Froide!
  const hdrGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.8, 12));
  hdrGeo.rotateZ(Math.PI / 2);
  const hdrSupply = addMesh(barrelGroup, 'barrel_flexibles', hdrGeo, barrelCopperMat, false);
  hdrSupply.position.set(-0.18, 0.25, -0.14);
  const hdrReturn = addMesh(barrelGroup, 'barrel_flexibles', hdrGeo, barrelCopperMat, false);
  hdrReturn.position.set(-0.18, 0.16, -0.24);

  // Zone Froide Blue Cooling Jacket + Hopper Throat on right end (local x = +0.46 -> world 1.64)
  const coldJacketGeo = trackGeo(new THREE.CylinderGeometry(0.195, 0.195, 0.34, 22));
  coldJacketGeo.rotateZ(Math.PI / 2);
  const coldJacket = addMesh(barrelGroup, 'cooling_serpentin_water', coldJacketGeo, waterBlueMat);
  coldJacket.position.set(0.48, 0, 0);

  const hopperThroat = addMesh(
    barrelGroup,
    'barrel_flexibles',
    trackGeo(new THREE.CylinderGeometry(0.24, 0.12, 0.36, 20)),
    stainlessMat,
  );
  hopperThroat.position.set(0.48, 0.34, 0);

  // Workshop Cold-Water Nourrice (`Nourrice Eau Froide`) behind barrel at (-0.1, 0.18, -0.58)
  const nourrice = addMesh(
    rootGroup,
    'cooling_serpentin_water',
    trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.14)),
    chassisDarkMat,
  );
  nourrice.position.set(0.24, 0.14, -0.56);
  const stauffPost = addMesh(
    rootGroup,
    'barrel_flexibles',
    trackGeo(new THREE.BoxGeometry(0.05, 0.84, 0.06)),
    chassisDarkMat,
    false,
  );
  stauffPost.position.set(0.18, 0.42, -0.22);
  const stauffBracket = addMesh(
    rootGroup,
    'barrel_flexibles',
    trackGeo(new THREE.BoxGeometry(0.09, 0.16, 0.18)),
    stauffGreenMat,
    false,
  );
  stauffBracket.position.set(0.18, 0.84, -0.19);

  // Brass hex unions on barrel header terminations & cold-water Zone Froide ports
  const ferruleGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.055, 8));
  ferruleGeo.rotateZ(Math.PI / 2);
  for (const [fx, fy, fz] of [
    [0.6, 0.89, -0.14],
    [0.6, 0.8, -0.24],
    [1.58, 0.64, -0.2],
    [1.74, 0.64, -0.2],
  ] as const) {
    const f = addMesh(rootGroup, 'barrel_flexibles', ferruleGeo, brassMat, false);
    f.position.set(fx, fy, fz);
  }

  // Connected Flexibles:
  // 1) Hot-Oil DÉPART Flexible: Chaudière top (-0.20, 0.80, -0.02) -> Barrel Supply Header (0.60, 0.89, -0.14)
  buildFlex(
    rootGroup,
    'barrel_flexibles',
    { x: -0.2, y: 0.8, z: -0.02 },
    { x: 0.6, y: 0.89, z: -0.14 },
    { x: 0.55, y: 0.8, z: -0.15 },
    { x: -0.95, y: 0.1, z: -0.15 },
    0.024,
    flexOilMat,
    0.04,
    -0.06,
  );
  // 2) Hot-Oil RETOUR Flexible: Barrel Return Header (0.60, 0.80, -0.24) -> Reservoir Top Return (-0.54, 0.72, -0.14)
  buildFlex(
    rootGroup,
    'barrel_flexibles',
    { x: 0.6, y: 0.8, z: -0.24 },
    { x: -0.54, y: 0.72, z: -0.14 },
    { x: -0.9, y: -0.1, z: -0.15 },
    { x: 0.2, y: 0.95, z: -0.15 },
    0.024,
    brassMat,
    0.05,
    -0.12,
  );
  // 3) Cold-Water Flexibles to Thermorégulateur Serpentin (`world (-0.58, 0.26, -0.36)` & `(-0.46, 0.50, -0.36)`)
  buildFlex(
    rootGroup,
    'cooling_serpentin_water',
    { x: 0.12, y: 0.22, z: -0.52 },
    { x: -0.58, y: 0.26, z: -0.36 },
    { x: -0.4, y: 0.4, z: 0.2 },
    { x: 0.8, y: 0, z: -0.3 },
    0.015,
    flexWaterMat,
    0.04,
    -0.04,
  );
  buildFlex(
    rootGroup,
    'cooling_serpentin_water',
    { x: 0.26, y: 0.22, z: -0.52 },
    { x: -0.46, y: 0.5, z: -0.36 },
    { x: -0.4, y: 0.4, z: 0.2 },
    { x: 0.8, y: 0, z: -0.3 },
    0.015,
    waterCyanMat,
    0.04,
    -0.05,
  );
  // 4) Cold-Water Flexibles to Barrel Zone Froide (`x = 1.58 / 1.74`) completely clear of Hot Oil!
  buildFlex(
    rootGroup,
    'cooling_serpentin_water',
    { x: 0.34, y: 0.22, z: -0.52 },
    { x: 1.58, y: 0.64, z: -0.2 },
    { x: 0.6, y: 0.35, z: 0.2 },
    { x: -0.2, y: 0, z: -0.95 },
    0.016,
    flexWaterMat,
    0.08,
    -0.12,
  );
  buildFlex(
    rootGroup,
    'cooling_serpentin_water',
    { x: 0.42, y: 0.22, z: -0.52 },
    { x: 1.74, y: 0.64, z: -0.2 },
    { x: 0.6, y: 0.35, z: 0.2 },
    { x: -0.2, y: 0, z: -0.95 },
    0.016,
    waterCyanMat,
    0.1,
    -0.14,
  );

  // --- Highlight + Live State Update ---
  const setSubPartHighlight = (
    selected: OilThermoregulatorPartId | null,
    hovered: OilThermoregulatorPartId | null,
  ) => {
    for (const spec of OIL_THERMOREGULATOR_PARTS) {
      const mats = subPartMaterials.get(spec.id);
      if (!mats) continue;
      const isSel = selected === spec.id;
      const isHov = hovered === spec.id;
      for (const mat of mats) {
        const base = baseEmissive.get(mat);
        if (isSel) {
          mat.emissive.setHex(0xf59e0b);
          mat.emissiveIntensity = 0.52;
        } else if (isHov) {
          mat.emissive.setHex(0x38bdf8);
          mat.emissiveIntensity = 0.34;
        } else if (base) {
          mat.emissive.setHex(base.hex);
          mat.emissiveIntensity = base.intensity;
        }
      }
    }
  };

  let lastDrawSignature = '';
  const update = (state: OilThermoregulatorState) => {
    cutawayDoorGroup.visible = !state.cutawayOpen;

    // 1. Live Thermal Oil fill height & Mechanical Float Lever -> Dry Upper Fin de course
    const lvl = Math.max(0.14, Math.min(0.95, state.oilLevelNorm));
    oilFillMesh.scale.set(1, lvl, 1);
    const oilTopY = -tankH * 0.5 + 0.018 + (tankH - 0.05) * lvl;
    floatAssemblyGroup.position.y = oilTopY;

    // Pivots upper switch lever cleanly when float drops below threshold
    limitSwitchArmPivot.rotation.z = state.floatSwitchOk ? 0.14 : -0.42;
    limitSwitchLedMat.color.setHex(state.floatSwitchOk ? 0x22c55e : 0xef4444);
    limitSwitchLedMat.emissive.setHex(state.floatSwitchOk ? 0x16a34a : 0xdc2626);
    limitSwitchLedMat.emissiveIntensity = state.floatSwitchOk ? 0.95 : 1.5;

    // 2. Gear Circulation Pump rotation
    gearSpinA.rotation.z = state.pumpAngleRad;
    gearSpinB.rotation.z = -state.pumpAngleRad;

    // 3. 380V Thermoplongeurs heat glow & Cooling Solenoid LED
    heaterGlowMat.emissiveIntensity = state.heatingContactOn ? 1.45 : 0.08;
    heaterGlowMat.color.setHex(state.heatingContactOn ? 0xf97316 : 0x475569);

    waterEvLedMat.color.setHex(state.coolingSolenoidOpen ? 0x38bdf8 : 0x334155);
    waterEvLedMat.emissive.setHex(state.coolingSolenoidOpen ? 0x0ea5e9 : 0x000000);
    waterEvLedMat.emissiveIntensity = state.coolingSolenoidOpen ? 1.4 : 0;

    // 4. 380V Isolator handle & Live PID Screen
    isolatorKnob.rotation.x = state.powerOn ? 0 : Math.PI * 0.5;
    const sig = `${state.powerOn}|${state.oilTempC.toFixed(1)}|${state.setpointC.toFixed(0)}|${state.floatSwitchOk}|${state.heatingContactOn}|${state.coolingSolenoidOpen}|${state.pumpRunning}`;
    if (sig !== lastDrawSignature) {
      lastDrawSignature = sig;
      drawCoffretTelemetry(coffretCtx, state);
      coffretTex.needsUpdate = true;
    }
  };

  update({
    powerOn: true,
    cutawayOpen: true,
    setpointC: 90,
    oilTempC: 86.5,
    returnTempC: 84.2,
    oilLevelNorm: 0.78,
    lowOilFault: false,
    bakeliteShearOverheat: false,
    floatSwitchOk: true,
    heatingContactOn: true,
    pumpRunning: true,
    coolingSolenoidOpen: false,
    oilFlowLpm: 28,
    waterFlowLpm: 0,
    pumpAngleRad: 0,
    mode: 'HEATING',
  });

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
    geometries.clear();
    materials.clear();
    textures.clear();
  };

  return {
    rootGroup,
    interactables,
    setSubPartHighlight,
    update,
    dispose,
  };
}
