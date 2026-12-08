/**
 * Pure deterministic physics, safety interlocks, and CAD metadata for the
 * standalone 380V Thermal-Oil Thermoregulator (`Thermorégulateur d'huile caloporteuse`)
 * used to heat and cool the Bakelite plasticizing barrel on BILLION H 485/140.
 *
 * Key first-principles engineering truths modeled here:
 *  1. Closed-loop continuous circulation (`Pompe à engrenages`) from Reservoir ->
 *     380V `Chaudière / Thermoplongeurs` -> `Départ` flexible -> Barrel Copper Coils ->
 *     `Retour` flexible -> Reservoir (oil does NOT wait in the tank to warm up first).
 *  2. Thermal oil (`Huile caloporteuse`, e.g. Mobiltherm / Shell Thermia) resists coking
 *     on hot 380V heater rods up to 150–200°C.
 *  3. Mechanical lever float (`Flotteur à boule + tige`) translates reservoir level up
 *     into cool air ABOVE the hot lid so the `Fin de course` switch stays isolated from
 *     150–200°C oil and immediately cuts 380V heaters + pump on low level.
 *  4. Automatic cold-water cooling (`Serpentin eau froide` + `Électrovanne d'eau`)
 *     opens automatically when Bakelite screw shear pushes barrel oil above setpoint!
 */

export type OilThermoregulatorPartId =
  | 'reservoir_caloporteur'
  | 'float_lever_switch'
  | 'gear_circulation_pump'
  | 'boiler_thermoplongeurs'
  | 'cooling_serpentin_water'
  | 'pt100_probe'
  | 'electrical_box_380v'
  | 'barrel_flexibles';

export type OilThermoregulatorCameraPresetId =
  | 'ISOMETRIC'
  | 'CUTAWAY_INTERNALS'
  | 'FLOAT_SAFETY'
  | 'COFFRET_380V'
  | 'FLEXIBLES_BARREL';

export type OilThermoregulatorMode =
  | 'OFF'
  | 'HEATING'
  | 'THERMAL_HOLD'
  | 'COOLING_WATER_ACTIVE'
  | 'LOW_OIL_LOCKOUT';

export interface OilThermoregulatorState {
  /** 380V Main Power Isolator & RUN toggle */
  powerOn: boolean;
  /** Opens front/side housing cutaway to expose internal Reservoir, Float, Chaudière & Serpentin */
  cutawayOpen: boolean;
  /** Target thermal-oil setpoint in °C [50 .. 150], Bakelite standard = 90°C */
  setpointC: number;
  /** Live reservoir & departing oil temperature in °C */
  oilTempC: number;
  /** Live barrel returning oil temperature in °C */
  returnTempC: number;
  /** Normalized thermal oil level inside reservoir [0.15 .. 0.92] */
  oilLevelNorm: number;
  /** Fault simulation: low thermal oil level drops float ball and trips dry Fin de course */
  lowOilFault: boolean;
  /** Process simulation: high-speed Bakelite screw shear adds extra friction heat into barrel */
  bakeliteShearOverheat: boolean;
  /** Dry upper Fin de course contact state (true = oil covers heaters, false = TRIPPED) */
  floatSwitchOk: boolean;
  /** 380V Contactor KM energizing submerged Thermoplongeurs */
  heatingContactOn: boolean;
  /** Gear circulation pump (`Pompe à engrenages`) running state */
  pumpRunning: boolean;
  /** Automatic 24V cold-water cooling solenoid valve open (`Serpentin eau froide`) */
  coolingSolenoidOpen: boolean;
  /** Live circulation flow in L/min */
  oilFlowLpm: number;
  /** Live cooling water flow in L/min when solenoid open */
  waterFlowLpm: number;
  /** Gear pump shaft angle in radians */
  pumpAngleRad: number;
  /** Derived operating mode state machine */
  mode: OilThermoregulatorMode;
}

export const OIL_THERMO_CONSTANTS = {
  ambientTempC: 24,
  minSetpointC: 50,
  maxSetpointC: 150,
  nominalSetpointC: 90,
  /** Below 36% reservoir fill, float ball drops enough to open the upper Fin de course */
  lowOilCutoffNorm: 0.36,
  nominalOilLevelNorm: 0.78,
  faultOilLevelNorm: 0.24,
  heaterHysteresisDeadbandC: 1.2,
  coolingTriggerOffsetC: 2.5,
  coolingResetOffsetC: 0.8,
  nominalFlowLpm: 28,
  nominalWaterLpm: 11.5,
} as const;

export const INITIAL_OIL_THERMOREGULATOR_STATE: OilThermoregulatorState = {
  powerOn: true,
  cutawayOpen: true,
  setpointC: OIL_THERMO_CONSTANTS.nominalSetpointC,
  oilTempC: 86.5,
  returnTempC: 84.2,
  oilLevelNorm: OIL_THERMO_CONSTANTS.nominalOilLevelNorm,
  lowOilFault: false,
  bakeliteShearOverheat: false,
  floatSwitchOk: true,
  heatingContactOn: true,
  pumpRunning: true,
  coolingSolenoidOpen: false,
  oilFlowLpm: OIL_THERMO_CONSTANTS.nominalFlowLpm,
  waterFlowLpm: 0,
  pumpAngleRad: 0,
  mode: 'HEATING',
};

export interface OilThermoregulatorStepInputs {
  powerOn: boolean;
  cutawayOpen: boolean;
  setpointC: number;
  lowOilFault: boolean;
  bakeliteShearOverheat: boolean;
}

/**
 * Pure deterministic closed-loop thermal, hydraulic & safety-interlock solver for the
 * 380V Thermorégulateur d'huile. Enforces:
 *  - Low oil immediately opens the upper Fin de course and locks out 380V heaters + gear pump.
 *  - Normal operation continuously circulates thermal oil through Chaudière -> Barrel -> Retour.
 *  - Screw shear overheat triggers automatic cold-water Serpentin cooling above setpoint + 2.5°C.
 */
export function stepOilThermoregulator(
  prev: OilThermoregulatorState,
  inputs: OilThermoregulatorStepInputs,
  dtRaw: number,
): OilThermoregulatorState {
  const dt = Math.max(0, Math.min(0.1, dtRaw));
  const setpointC = Math.max(
    OIL_THERMO_CONSTANTS.minSetpointC,
    Math.min(OIL_THERMO_CONSTANTS.maxSetpointC, inputs.setpointC),
  );

  // Smooth reservoir level response when simulating leak / low-oil fault
  const targetLevel = inputs.lowOilFault
    ? OIL_THERMO_CONSTANTS.faultOilLevelNorm
    : OIL_THERMO_CONSTANTS.nominalOilLevelNorm;
  const levelDiff = targetLevel - prev.oilLevelNorm;
  const maxLevelStep = dt * 0.48;
  const oilLevelNorm =
    Math.abs(levelDiff) <= maxLevelStep
      ? targetLevel
      : prev.oilLevelNorm + Math.sign(levelDiff) * maxLevelStep;

  // Mechanical lever float -> Upper dry Fin de course (safety interlock)
  const floatSwitchOk = oilLevelNorm >= OIL_THERMO_CONSTANTS.lowOilCutoffNorm;

  const canOperate = inputs.powerOn && floatSwitchOk;
  const pumpRunning = canOperate;

  // Hysteresis control for 380V Thermoplongeurs & automatic cold-water Serpentin
  let heatingContactOn = false;
  let coolingSolenoidOpen = false;

  if (canOperate) {
    if (prev.oilTempC < setpointC - OIL_THERMO_CONSTANTS.heaterHysteresisDeadbandC) {
      heatingContactOn = true;
    } else if (prev.oilTempC < setpointC + 0.4 && prev.heatingContactOn) {
      heatingContactOn = true;
    }

    if (prev.oilTempC >= setpointC + OIL_THERMO_CONSTANTS.coolingTriggerOffsetC) {
      coolingSolenoidOpen = true;
    } else if (
      prev.coolingSolenoidOpen &&
      prev.oilTempC > setpointC + OIL_THERMO_CONSTANTS.coolingResetOffsetC
    ) {
      coolingSolenoidOpen = true;
    }

    // Mutually exclusive: never heat and cool simultaneously
    if (coolingSolenoidOpen) {
      heatingContactOn = false;
    }
  }

  // First-principles thermal energy balance (°C/s)
  const heaterPowerRate = heatingContactOn ? 9.5 : 0;
  const shearInputRate =
    inputs.bakeliteShearOverheat && canOperate ? 11.2 : 0;
  const coolingRemovalRate = coolingSolenoidOpen ? 13.8 : 0;
  const ambientLossRate =
    (prev.oilTempC - OIL_THERMO_CONSTANTS.ambientTempC) * 0.045;

  const netRate =
    heaterPowerRate + shearInputRate - coolingRemovalRate - ambientLossRate;

  const oilTempC = Math.max(
    OIL_THERMO_CONSTANTS.ambientTempC,
    Math.min(185, prev.oilTempC + netRate * dt),
  );

  // Returning oil from barrel is slightly cooler during heating, or hotter during Bakelite shear overheat
  const targetReturnDelta = inputs.bakeliteShearOverheat
    ? 4.2
    : heatingContactOn
      ? -3.4
      : -1.1;
  const targetReturnTemp = Math.max(
    OIL_THERMO_CONSTANTS.ambientTempC,
    oilTempC + targetReturnDelta,
  );
  const returnTempC =
    prev.returnTempC + (targetReturnTemp - prev.returnTempC) * Math.min(1, dt * 4);

  const oilFlowLpm = pumpRunning ? OIL_THERMO_CONSTANTS.nominalFlowLpm : 0;
  const waterFlowLpm = coolingSolenoidOpen
    ? OIL_THERMO_CONSTANTS.nominalWaterLpm
    : 0;
  const pumpAngleRad = pumpRunning
    ? (prev.pumpAngleRad + dt * 11.5) % (Math.PI * 2)
    : prev.pumpAngleRad;

  let mode: OilThermoregulatorMode = 'OFF';
  if (!inputs.powerOn) {
    mode = 'OFF';
  } else if (!floatSwitchOk) {
    mode = 'LOW_OIL_LOCKOUT';
  } else if (coolingSolenoidOpen) {
    mode = 'COOLING_WATER_ACTIVE';
  } else if (heatingContactOn) {
    mode = 'HEATING';
  } else {
    mode = 'THERMAL_HOLD';
  }

  return {
    powerOn: inputs.powerOn,
    cutawayOpen: inputs.cutawayOpen,
    setpointC,
    oilTempC,
    returnTempC,
    oilLevelNorm,
    lowOilFault: inputs.lowOilFault,
    bakeliteShearOverheat: inputs.bakeliteShearOverheat,
    floatSwitchOk,
    heatingContactOn,
    pumpRunning,
    coolingSolenoidOpen,
    oilFlowLpm,
    waterFlowLpm,
    pumpAngleRad,
    mode,
  };
}

export interface OilThermoregulatorPartSpec {
  id: OilThermoregulatorPartId;
  arabicTitle: string;
  frenchName: string;
  englishName: string;
  accent: string;
  cameraPreset: OilThermoregulatorCameraPresetId;
  engineeringPrinciple: string;
  spec: string;
  safetyNote: string;
}

export const OIL_THERMOREGULATOR_PARTS: readonly OilThermoregulatorPartSpec[] = [
  {
    id: 'reservoir_caloporteur',
    arabicTitle: 'خزان الزيت الناقل للحرارة (Huile caloporteuse)',
    frenchName: 'Réservoir d’Huile Thermique Caloporteuse (Mobiltherm / Shell Thermia)',
    englishName: 'Insulated Thermal Oil Reservoir (Non-Hydraulic Heat Transfer Oil)',
    accent: '#f59e0b',
    cameraPreset: 'CUTAWAY_INTERNALS',
    engineeringPrinciple:
      'يستقبل الزيت الراجع (Retour) من أنبوب الحقن ويعوّض التمدد الحراري؛ يُملأ حصراً بزيت ناقل للحرارة (Huile caloporteuse) يتحمّل 150–200°C دون تفحّم أو تكوّن قشرة كربونية فوق المقاومات.',
    spec: 'زيت حراري معدني/اصطناعي خاص (Mobiltherm 605 / Shell Thermia B) · يختلف كلياً عن زيت الهيدروليك HM 46',
    safetyNote:
      'استعمال زيت هيدروليك عادي يسبّب تفحّماً فوق المقاومات (Coking) يمنع انتقال الحرارة ويؤدي لانفجار المقاومة.',
  },
  {
    id: 'float_lever_switch',
    arabicTitle: 'العوّامة والذراع ومفتاح الأمان العلوي (Flotteur + Fin de course)',
    frenchName: 'Flotteur à Boule + Tige Mécanique & Fin de Course Hors Huile',
    englishName: 'Mechanical Ball Float Lever with Elevated Air-Isolated Limit Switch',
    accent: '#22c55e',
    cameraPreset: 'FLOAT_SAFETY',
    engineeringPrinciple:
      'تطفو الكرة داخل الزيت وترفع قضيباً عمودياً يمر عبر غطاء الخزان إلى مفتاح Fin de course مثبّت في الهواء البارد أعلى الخزان لحماية الأسلاك والبلاستيك من حرارة 150–200°C.',
    spec: 'عزل ميكانيكي بالذراع عن حرارة الزيت + قطع فوري لكونتاكتور 380V والمضخة عند هبوط المستوى',
    safetyNote:
      'إذا اشتعلت مقاومات 380V دون تغطية كاملة بالزيت تحترق في ثوانٍ وقد تشعل حريقاً في الخزان.',
  },
  {
    id: 'gear_circulation_pump',
    arabicTitle: 'مضخة التدوير بالتروس (Pompe à engrenages haute T°)',
    frenchName: 'Pompe de Circulation à Engrenages Haute Température',
    englishName: 'High-Temperature Gear Circulation Pump (Continuous Closed Loop)',
    accent: '#38bdf8',
    cameraPreset: 'CUTAWAY_INTERNALS',
    engineeringPrinciple:
      'تسحب الزيت من الخزان وتدفعه باستمرار عبر الشوديير ثم مباشرة إلى أنابيب النحاس فوق أنبوب الفيس (دائرة مغلقة من اللحظة الأولى دون انتظار تسخين الخزان)، وتبقى دائرة حتى بعد قطع المقاومات لتوزيع الحرارة بالتساوي.',
    spec: 'ضخ مستمر 28 L/min · محامل وجوانات Viton/PTFE مقاومة لدرجة حرارة تصل إلى 200°C',
    safetyNote:
      'توقف المضخة أثناء سخونة المقاومات يسبب غلياناً موضعياً وتلفاً فورياً للـ Thermoplongeurs.',
  },
  {
    id: 'boiler_thermoplongeurs',
    arabicTitle: 'الشوديير والمقاومات الغاطسة 380V (Chaudière & Thermoplongeurs)',
    frenchName: 'Corps de Chauffe / Chaudière avec Thermoplongeurs Immergés 380V',
    englishName: '380V Submerged Tubular Heating Elements Vessel',
    accent: '#ef4444',
    cameraPreset: 'CUTAWAY_INTERNALS',
    engineeringPrinciple:
      'حجرة ضغط فولاذية تمر عبرها تدفقات المضخة ملامسةً لمقاومات كهربائية غاطسة 380V، فيلتقط الزيت الحرارة فوراً ويخرج مباشرة عبر منفذ Départ نحو لولب الحقن.',
    spec: '3 مقاومات غاطسة ثلاثية الأطوار 380V (قدرة إجمالية 6–9 kW) · عزل حراري خارجي',
    safetyNote:
      'ممنوع تشغيلها إلا بوجود تدفق مستمر من المضخة وتغطية تامة بالزيت (إشارة Fin de course OK).',
  },
  {
    id: 'cooling_serpentin_water',
    arabicTitle: 'ملف التبريد المائي وصمام الماء الأوتوماتيكي (Serpentin Eau Froide)',
    frenchName: 'Serpentin Cuivre Immergé + Électrovanne d’Eau de Refroidissement',
    englishName: 'Submerged Copper Cooling Coil & Auto Water Solenoid Valve',
    accent: '#0ea5e9',
    cameraPreset: 'CUTAWAY_INTERNALS',
    engineeringPrinciple:
      'في ماكينات الباكيليت، احتكاك الفيس يولّد حرارة زائدة قد تتجاوز 100°C وتصلّب العجينة؛ عندما تقيس الصوندة ارتفاع الحرارة فوق المطلوب، يفتح الجهاز صمام الماء البارد أوتوماتيكياً داخل السيرپونتان النحاسي لتبريد الزيت وإعادته إلى 90°C.',
    spec: 'ملف نحاسي حلزوني مغمور في الزيت + صمام كهرومغناطيسي للماء البارد يفتح تلقائياً عند تجاوز +2.5°C',
    safetyNote:
      'في الإنتاج المستمر للباكيليت، يعمل المسخن على التبريد أكثر من التسخين بسبب حرارة القص الميكانيكي.',
  },
  {
    id: 'pt100_probe',
    arabicTitle: 'حساس الحرارة (Sonde PT100 / Thermocouple)',
    frenchName: 'Sonde de Température PT100 dans le Circuit Huile',
    englishName: 'PT100 Resistance Temperature Detector Probe',
    accent: '#a855f7',
    cameraPreset: 'CUTAWAY_INTERNALS',
    engineeringPrinciple:
      'يقيس حرارة الزيت باستمرار ويرسل الإشارة إلى منظم الحرارة PID في الكوفري: عند بلوغ 90°C يفصل المقاومات ويبقي المضخة دائرة، وعند تجاوز 92.5°C يفتح ماء التبريد.',
    spec: 'PT100 ثلاثي الأسلاك · دقة ±0.5°C · مدى قياس 0–250°C',
    safetyNote:
      'انقطاع السلك يوقف التسخين تلقائياً (Sécurité rupture sonde).',
  },
  {
    id: 'electrical_box_380v',
    arabicTitle: 'الخزانة الكهربائية المصغرة 380V وعداد PID (Coffret 380V)',
    frenchName: 'Coffret Électrique 380V (Sectionneur, Contacteur KM & Régulateur PID)',
    englishName: 'On-Board 380V Electrical Enclosure & PID Temperature Controller',
    accent: '#fb923c',
    cameraPreset: 'COFFRET_380V',
    engineeringPrinciple:
      'وحدة تحكم مستقلة تماماً عن خزانة الآلة الرئيسية (Autonome): تحتوي قاطع 380V، كونتاكتور القدرة للمقاومات، ريليه مضخة التدوير، ومنظم PID ثنائي الشاشة (PV/SV) لمؤشرات التسخين والتبريد وإنذار المستوى.',
    spec: 'تغذية مستقلة 3×380V AC · شاشة PID مزدوجة PV/SV · أضواء Chauffe / Eau / Niveau Bas',
    safetyNote:
      'دائرة التحكم مربوطة على التوالي مع الـ Fin de course العلوي للعوامة.',
  },
  {
    id: 'barrel_flexibles',
    arabicTitle: 'الخرطومان الحراريان والمائيان نحو أنبوب الحقن (Flexibles)',
    frenchName: 'Flexibles Tressés Huile (Départ/Retour) & Eau Froide (Zone Froide)',
    englishName: 'Braided Thermal Oil & Cold-Water Flexibles to Injection Barrel',
    accent: '#f97316',
    cameraPreset: 'FLEXIBLES_BARREL',
    engineeringPrinciple:
      'خرطوم Départ ينقل الزيت الساخن مباشرة من الشوديير إلى لويات النحاس حول أنبوب الحقن وخرطوم Retour يعيده للخزان في مسار منفصل تماماً عن خرطومي الماء البارد المتجهين إلى Zone froide.',
    spec: 'خراطيم فولاذية مجدولة PTFE/Inox للزيت الساخن + خراطيم زرقاء معزولة للماء البارد دون أي تداخل',
    safetyNote:
      'فصل مسار الزيت (80–100°C) عن مسار الماء البارد (Zone froide) يمنع الصدمة الحرارية وتيبس البودرة في القمع.',
  },
] as const;

export function findOilThermoregulatorPartById(
  id: OilThermoregulatorPartId | null | undefined,
): OilThermoregulatorPartSpec | undefined {
  if (!id) return undefined;
  return OIL_THERMOREGULATOR_PARTS.find((p) => p.id === id);
}
