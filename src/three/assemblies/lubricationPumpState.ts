export type LubePumpPartId =
  | 'tank_reservoir'
  | 'filler_cap_strainer'
  | 'ac_motor_220v'
  | 'internal_piston_pump'
  | 'float_level_switch'
  | 'pressure_manometer'
  | 'digital_control_box'
  | 'junction_box_internal'
  | 'brass_outlet_manifold';

export type LubePumpCameraPresetId =
  | 'ISOMETRIC'
  | 'TANK_FLOAT'
  | 'MANOMETER_MOTOR'
  | 'JUNCTION_BOX';

export interface LubePumpState {
  /** 220V AC pulse energized from MC600AM OIL -> EK112T X07 -> EK112T R3 */
  pumpRunning: boolean;
  /** Opens the rear cast-aluminum workshop junction box cover to inspect Domino / Relay / 83106 */
  junctionBoxOpen: boolean;
  /** Simulates low-oil fault dropping the float below LOW and triggering PLC input X10 */
  lowOilFault: boolean;
  /** Normalized oil level inside the 3L polycarbonate tank [0.16 .. 0.88] */
  oilLevelNorm: number;
  /** Discharge pressure read on the 0-50 kg/cm² analog manometer */
  pressureKgCm2: number;
  /** Internal rotor shaft accumulated angle in radians */
  rotorAngleRad: number;
  /** Active lubrication pulse timer in seconds [0 .. 15] */
  runTimerSec: number;
  /** Configured dwell interval in minutes */
  intTimerMin: number;
  /** PLC input X10 (Low Oil Level Alarm) active */
  x10LowOilActive: boolean;
  /** PLC input X11 (Lubrication Pressure Switch OK >= 12 kg/cm²) active */
  x11PressureOk: boolean;
}

export interface LubePumpPartSpec {
  id: LubePumpPartId;
  arabicTitle: string;
  frenchName: string;
  englishName: string;
  accent: string;
  cameraPreset: LubePumpCameraPresetId;
  electricalPath: string;
  spec: string;
  maintenanceNote: string;
}

export interface LubePumpReferenceAsset {
  id: string;
  titleAr: string;
  caption: string;
  path: string;
}

export const INITIAL_LUBE_PUMP_STATE: LubePumpState = {
  pumpRunning: false,
  junctionBoxOpen: false,
  lowOilFault: false,
  oilLevelNorm: 0.74,
  pressureKgCm2: 0,
  rotorAngleRad: 0,
  runTimerSec: 0,
  intTimerMin: 15,
  x10LowOilActive: false,
  x11PressureOk: false,
};

export const LUBE_LOW_OIL_THRESHOLD = 0.24;
export const LUBE_PRESSURE_OK_KG_CM2 = 12.0;
export const LUBE_NOMINAL_PRESSURE_KG_CM2 = 24.5;
export const LUBE_MANOMETER_MAX_KG_CM2 = 50.0;

/**
 * Pure deterministic physics step for the 3L 220V AC Centralized Lubrication Pump.
 * Models oil level dynamics, X10 float alarm interlock, discharge pressure buildup/bleed,
 * and X11 pressure-switch feedback.
 */
export function stepLubricationPump(
  state: LubePumpState,
  dtSec: number,
): LubePumpState {
  const dt = Math.max(0, Math.min(dtSec, 0.25));

  // Oil level dynamics: drains to LOW mark during simulated fault, recovers when refilled
  let nextOil = state.oilLevelNorm;
  if (state.lowOilFault) {
    nextOil = Math.max(0.17, nextOil - dt * 0.65);
  } else {
    const targetOil = state.pumpRunning ? Math.max(0.62, nextOil - dt * 0.004) : 0.74;
    if (nextOil < 0.6) {
      nextOil = Math.min(0.74, nextOil + dt * 0.65);
    } else {
      nextOil = targetOil;
    }
  }
  nextOil = Math.max(0.16, Math.min(0.88, nextOil));

  const x10LowOilActive = state.lowOilFault || nextOil <= LUBE_LOW_OIL_THRESHOLD;

  // Discharge pressure dynamics (kg/cm²): cavitates if tank is empty (X10 active)
  const targetPressure = state.pumpRunning
    ? x10LowOilActive
      ? 2.2
      : LUBE_NOMINAL_PRESSURE_KG_CM2
    : 0;

  let nextPressure = state.pressureKgCm2;
  if (nextPressure < targetPressure) {
    nextPressure = Math.min(targetPressure, nextPressure + dt * 22.0);
  } else if (nextPressure > targetPressure) {
    nextPressure = Math.max(targetPressure, nextPressure - dt * 16.0);
  }

  const x11PressureOk = nextPressure >= LUBE_PRESSURE_OK_KG_CM2;
  const nextRotor = state.pumpRunning
    ? (state.rotorAngleRad + dt * 11.5) % (Math.PI * 2)
    : state.rotorAngleRad;
  const nextRunTimer = state.pumpRunning
    ? Math.min(15.0, state.runTimerSec + dt)
    : 0;

  return {
    ...state,
    oilLevelNorm: Number(nextOil.toFixed(4)),
    pressureKgCm2: Number(nextPressure.toFixed(2)),
    rotorAngleRad: nextRotor,
    runTimerSec: Number(nextRunTimer.toFixed(2)),
    x10LowOilActive,
    x11PressureOk,
  };
}

/**
 * Converts manometer pressure [0..50 kg/cm²] to needle Z-rotation angle (radians).
 * Sweeps clockwise from +135° (0 kg/cm²) to -135° (50 kg/cm²).
 */
export function pressureToNeedleAngleRad(pressureKgCm2: number): number {
  const clamped = Math.max(0, Math.min(LUBE_MANOMETER_MAX_KG_CM2, pressureKgCm2));
  const ratio = clamped / LUBE_MANOMETER_MAX_KG_CM2;
  const startAngle = (135 * Math.PI) / 180;
  const sweep = (270 * Math.PI) / 180;
  return startAngle - ratio * sweep;
}

export const LUBE_PUMP_PARTS: readonly LubePumpPartSpec[] = [
  {
    id: 'tank_reservoir',
    arabicTitle: 'خزان الزيت الشفاف المدرّج (3 لتر)',
    frenchName: 'Réservoir Transparent Gradué 3L (HIGH / LOW)',
    englishName: '3L Clear Polycarbonate Oil Tank',
    accent: '#eab308',
    cameraPreset: 'TANK_FLOAT',
    electricalPath: 'مراقبة بصرية + عوامة مستوى X10',
    spec: 'خزان بولي كربونات شفاف بسعة 3L مدرّج بمستوى HIGH / LOW لتحمّل لزوجة 30cSt–250cSt (زيت Mobil Vactra 3 · ISO G 150).',
    maintenanceNote:
      'تحقّق يومياً (كل 8 ساعات) من بقاء الزيت فوق خط LOW، ولا تخلط زيوتاً مستعملة أو متسخة لتجنّب انسداد موزّعات الركبة.',
  },
  {
    id: 'filler_cap_strainer',
    arabicTitle: 'غطاء التعبئة الأصفر والسلسلة ومصفاة السحب الشبكية',
    frenchName: 'Bouchon de Remplissage Jaune + Chaînette + Tamis',
    englishName: 'Yellow Filler Cap, Retaining Chain & Mesh Strainer',
    accent: '#facc15',
    cameraPreset: 'TANK_FLOAT',
    electricalPath: 'حماية ميكانيكية لخط السحب',
    spec: 'غطاء تعبئة أصفر مضلّع مربوط بسلسلة فولاذية كروية لمنع فقده، يعلو مصفاة أسطوانية شبكية دقيقة مغمورة داخل الخزان.',
    maintenanceNote:
      'نظّف المصفاة الشبكية الداخلية عند كل 3000 ساعة أو عند تباطؤ ارتفاع الضغط في المانومتر.',
  },
  {
    id: 'ac_motor_220v',
    arabicTitle: 'محرك المضخة الكهربائي (220V AC · 50Hz)',
    frenchName: 'Moteur Électrique à Ailettes 220V AC',
    englishName: '220V AC Ribbed Aluminum Pump Motor',
    accent: '#94a3b8',
    cameraPreset: 'MANOMETER_MOTOR',
    electricalPath: 'MC600AM OIL → EK112T X07 → EK112T R3 (220V AC) → Domino',
    spec: 'محرك تحريضي أحادي الطور 220V AC / 50Hz بهيكل ألمنيوم مزعنف للتبريد وحماية حرارية داخلية، يتغذى مباشرة من ريليه EK112T R3.',
    maintenanceNote:
      'لا تشغّل المضخة لفترات متتالية قصيرة جداً؛ الحماية الحرارية الداخلية تفصل مؤقتاً عند ارتفاع الحرارة.',
  },
  {
    id: 'internal_piston_pump',
    arabicTitle: 'مجموعة المضخة الغاطسة وصمام تصريف الضغط',
    frenchName: 'Corps de Pompe Immergé & Clapet de Décharge',
    englishName: 'Submerged Gear/Piston Pump & Relief Valve',
    accent: '#cbd5e1',
    cameraPreset: 'TANK_FLOAT',
    electricalPath: 'محور نقل حركة ميكانيكي من محرك 220V AC',
    spec: 'جسم مضخة ألمنيوم مغمور بالكامل في الزيت مع عمود دوّار وصمام أمان نحاسي لتثبيت الضغط الاسمي عند ~24.5 kg/cm².',
    maintenanceNote:
      'قبل ربط خط التوزيع الرئيسي لأول مرة، شغّل نبضة قصيرة لتفريغ الهواء حتى يتدفق الزيت صافياً من المخرج.',
  },
  {
    id: 'float_level_switch',
    arabicTitle: 'عمود العوامة المغناطيسية لمستوى الزيت (X10)',
    frenchName: 'Flotteur de Niveau d’Huile (Contact X10)',
    englishName: 'Vertical Magnetic Float Level Switch (OIL HI/LL)',
    accent: '#f43f5e',
    cameraPreset: 'TANK_FLOAT',
    electricalPath: 'Float Switch → Domino → MC600AM X10 (24V NPN)',
    spec: 'عمود فولاذي رأسي يحمل عوامة منزلقة تفتح/تغلق التلامس عند هبوط الزيت تحت خط LOW فترسل إنذار X10 إلى MC600AM.',
    maintenanceNote:
      'عند ظهور إنذار نقص زيت التشحيم على الشاشة (X10)، أعد تعبئة الزيت فوراً واختبر حرية انزلاق العوامة.',
  },
  {
    id: 'pressure_manometer',
    arabicTitle: 'مانومتر قياس ضغط التشحيم (0–50 kg/cm²)',
    frenchName: 'Manomètre de Pression (0–50 kg/cm² · 0–5 MPa)',
    englishName: 'Analog Glycerin Pressure Gauge (0–50 kg/cm²)',
    accent: '#38bdf8',
    cameraPreset: 'MANOMETER_MOTOR',
    electricalPath: 'قراءة بصرية موازية لمفتاح الضغط X11 (≥ 12 kg/cm²)',
    spec: 'ساعة ضغط مدرّجة من 0 إلى 50 kg/cm² (ما يعادل 0–5 MPa) مثبّتة على عنق نحاسي فوق خط الطرد لمراقبة كفاءة الضخ.',
    maintenanceNote:
      'الضغط الطبيعي أثناء النبضة يتراوح بين 15 و 28 kg/cm²؛ إذا بقي أقل من 10 kg/cm² افحص وجود تسريب في أنابيب الركبة.',
  },
  {
    id: 'digital_control_box',
    arabicTitle: 'واجهة المؤقت الرقمي ومؤشرات POWER / ALARM',
    frenchName: 'Boîtier de Commande Numérique (RUN / INT)',
    englishName: 'Digital Timer & Status LED Faceplate',
    accent: '#3b82f6',
    cameraPreset: 'ISOMETRIC',
    electricalPath: 'مؤشر أخضر POWER (R3 220V) + مؤشر أحمر ALARM (X10)',
    spec: 'لوحة أمامية زرقاء تعرض زمن الضخ (RUN بالثواني) وزمن الفاصل (INT بالدقائق) مع مصباح أخضر للتشغيل وأحمر للإنذار.',
    maintenanceNote:
      'في تركيب BILLION H 485/140 يتم التحكم بالنبضة عبر بطاقة MC600AM (مخرج OIL → EK112T X07 → R3).',
  },
  {
    id: 'junction_box_internal',
    arabicTitle: 'علبة التوصيل الداخلية (Domino 5P + ريليه + 83106)',
    frenchName: 'Boîte à Bornes Interne (Domino, Relais & Crouzet 83106)',
    englishName: 'Cast-Aluminum Internal Junction Box (Workshop Assembly)',
    accent: '#f59e0b',
    cameraPreset: 'JUNCTION_BOX',
    electricalPath: 'L/N 220V AC (EK112T R3) + PE تأريض + X10/X11 عبر Domino 5P',
    spec: 'غرفة ألمنيوم مصبوبة باللون الأصفر الصناعي تحتوي طبقاً للتركيب الفعلي على: شريط توصيل خماسي (Domino 5P)، ريليه شفاف بملف نحاسي، ميكروسويتش أسود Crouzet 83106، مسمار تأريض PE بسلك أصفر/أخضر، ومانع شد كابل جانبي.',
    maintenanceNote:
      'افصل القاطع الرئيسي DPX³ 160 قبل فتح غطاء علبة التوصيل؛ لوجود جهد متناوب 220V AC قادم من EK112T R3 على أطراف الـ Domino.',
  },
  {
    id: 'brass_outlet_manifold',
    arabicTitle: 'مخرج النحاس الزاوي نحو موزّعات الركبة (Ø6mm)',
    frenchName: 'Raccord Coude Laiton Ø6mm vers Genouillère',
    englishName: 'Right-Angle Brass Compression Outlet Fitting',
    accent: '#d97706',
    cameraPreset: 'MANOMETER_MOTOR',
    electricalPath: 'خط زيت مضغوط نحو الموزّع التقدمي لركبة V',
    spec: 'كوع نحاسي مشكّل بسن M8×1 وصامولة كبس Ø6mm يخرج منه الأنبوب النحاسي نحو مفاصل الركبة المفصلية وجلب الأعمدة.',
    maintenanceNote:
      'تأكد من إحكام صامولة الكبس النحاسية وعدم وجود تندّي زيت حول الكوع أثناء ذروة الضغط.',
  },
] as const;

export const LUBE_PUMP_REFERENCE_ASSETS: readonly LubePumpReferenceAsset[] = [
  {
    id: 'ref_lube_junction_real',
    titleAr: 'العلبة الداخلية الحقيقية بالورشة (Domino + Relay + 83106)',
    caption: 'صورة واقعية لداخل علبة التوصيل: شريط Domino 5P وريليه بملف نحاسي وميكروسويتش Crouzet 83106 وتأريض PE',
    path: '/assets/aistudio/lube_pump_junction_box.jpg',
  },
  {
    id: 'ref_lube_front',
    titleAr: 'مضخة التشحيم المركزية 3L 220V (الواجهة الأمامية)',
    caption: 'الخزان الشفاف المدرّج HIGH/LOW، الغطاء الأصفر بالسلسلة، المحرك المزعنف، والمانومتر 0–50 kg/cm²',
    path: '/assets/aistudio/Screenshot_20261205-115000_Google_263d053c.jpg',
  },
  {
    id: 'ref_lube_iso',
    titleAr: 'منظور مائل للوحة التحكم الرقمية والمحرك والمانومتر',
    caption: 'توزيع الواجهة الزرقاء والمصفاة الشبكية ومخرج النحاس الجانبي',
    path: '/assets/aistudio/Screenshot_20261205-114811_Google_c75384dd.jpg',
  },
  {
    id: 'ref_lube_catalog',
    titleAr: 'تشكيلة المكونات الداخلية والمضخة الغاطسة',
    caption: 'تفاصيل العوامة الداخلية ومجموعة الضخ المغمورة داخل الخزان الشفاف',
    path: '/assets/aistudio/Screenshot_20261205-114931_Google_2a6f9ac5.jpg',
  },
] as const;

export function findLubePumpPartById(
  id: LubePumpPartId | null,
): LubePumpPartSpec | null {
  if (!id) return null;
  return LUBE_PUMP_PARTS.find((p) => p.id === id) ?? null;
}
