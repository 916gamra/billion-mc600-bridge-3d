import {
  clamp,
  createPartFinder,
  rampToward,
  wrapAngleRad,
} from './assemblyStateUtils';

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
  const dt = clamp(dtSec, 0, 0.25);

  let nextOil = state.oilLevelNorm;
  if (state.lowOilFault) {
    nextOil = Math.max(0.17, nextOil - dt * 0.65);
  } else if (nextOil < 0.6) {
    nextOil = Math.min(0.74, nextOil + dt * 0.65);
  } else {
    nextOil = state.pumpRunning ? Math.max(0.62, nextOil - dt * 0.004) : 0.74;
  }
  nextOil = clamp(nextOil, 0.16, 0.88);

  const x10LowOilActive = state.lowOilFault || nextOil <= LUBE_LOW_OIL_THRESHOLD;
  const targetPressure = state.pumpRunning
    ? x10LowOilActive
      ? 2.2
      : LUBE_NOMINAL_PRESSURE_KG_CM2
    : 0;
  const nextPressure = rampToward(state.pressureKgCm2, targetPressure, 22.0, 16.0, dt);

  return {
    ...state,
    oilLevelNorm: Number(nextOil.toFixed(4)),
    pressureKgCm2: Number(nextPressure.toFixed(2)),
    rotorAngleRad: state.pumpRunning
      ? wrapAngleRad(state.rotorAngleRad + dt * 11.5)
      : state.rotorAngleRad,
    runTimerSec: state.pumpRunning ? Number(Math.min(15.0, state.runTimerSec + dt).toFixed(2)) : 0,
    x10LowOilActive,
    x11PressureOk: nextPressure >= LUBE_PRESSURE_OK_KG_CM2,
  };
}

/**
 * Converts manometer pressure [0..50 kg/cm²] to needle Z-rotation angle (radians).
 * Sweeps clockwise from +135° (0 kg/cm²) to -135° (50 kg/cm²).
 */
export function pressureToNeedleAngleRad(pressureKgCm2: number): number {
  const ratio = clamp(pressureKgCm2, 0, LUBE_MANOMETER_MAX_KG_CM2) / LUBE_MANOMETER_MAX_KG_CM2;
  return (135 * Math.PI) / 180 - ratio * ((270 * Math.PI) / 180);
}

function lpPart(
  id: LubePumpPartId,
  arabicTitle: string,
  frenchName: string,
  englishName: string,
  accent: string,
  cameraPreset: LubePumpCameraPresetId,
  electricalPath: string,
  spec: string,
  maintenanceNote: string,
): LubePumpPartSpec {
  return { id, arabicTitle, frenchName, englishName, accent, cameraPreset, electricalPath, spec, maintenanceNote };
}

function lpRef(id: string, titleAr: string, caption: string, path: string): LubePumpReferenceAsset {
  return { id, titleAr, caption, path };
}

export const LUBE_PUMP_PARTS: readonly LubePumpPartSpec[] = [
  lpPart(
    'tank_reservoir',
    'خزان الزيت الشفاف المدرّج (3 لتر)',
    'Réservoir Transparent Gradué 3L (HIGH / LOW)',
    '3L Clear Polycarbonate Oil Tank',
    '#eab308',
    'TANK_FLOAT',
    'مراقبة بصرية + عوامة مستوى X10',
    'خزان بولي كربونات شفاف بسعة 3L مدرّج بمستوى HIGH / LOW لتحمّل لزوجة 30cSt–250cSt (زيت Mobil Vactra 3 · ISO G 150).',
    'تحقّق يومياً (كل 8 ساعات) من بقاء الزيت فوق خط LOW، ولا تخلط زيوتاً مستعملة أو متسخة لتجنّب انسداد موزّعات الركبة.',
  ),
  lpPart(
    'filler_cap_strainer',
    'غطاء التعبئة الأصفر والسلسلة ومصفاة السحب الشبكية',
    'Bouchon de Remplissage Jaune + Chaînette + Tamis',
    'Yellow Filler Cap, Retaining Chain & Mesh Strainer',
    '#facc15',
    'TANK_FLOAT',
    'حماية ميكانيكية لخط السحب',
    'غطاء تعبئة أصفر مضلّع مربوط بسلسلة فولاذية كروية لمنع فقده، يعلو مصفاة أسطوانية شبكية دقيقة مغمورة داخل الخزان.',
    'نظّف المصفاة الشبكية الداخلية عند كل 3000 ساعة أو عند تباطؤ ارتفاع الضغط في المانومتر.',
  ),
  lpPart(
    'ac_motor_220v',
    'محرك المضخة الكهربائي (220V AC · 50Hz)',
    'Moteur Électrique à Ailettes 220V AC',
    '220V AC Ribbed Aluminum Pump Motor',
    '#94a3b8',
    'MANOMETER_MOTOR',
    'MC600AM OIL → EK112T X07 → EK112T R3 (220V AC) → Domino',
    'محرك تحريضي أحادي الطور 220V AC / 50Hz بهيكل ألمنيوم مزعنف للتبريد وحماية حرارية داخلية، يتغذى مباشرة من ريليه EK112T R3.',
    'لا تشغّل المضخة لفترات متتالية قصيرة جداً؛ الحماية الحرارية الداخلية تفصل مؤقتاً عند ارتفاع الحرارة.',
  ),
  lpPart(
    'internal_piston_pump',
    'مجموعة المضخة الغاطسة وصمام تصريف الضغط',
    'Corps de Pompe Immergé & Clapet de Décharge',
    'Submerged Gear/Piston Pump & Relief Valve',
    '#cbd5e1',
    'TANK_FLOAT',
    'محور نقل حركة ميكانيكي من محرك 220V AC',
    'جسم مضخة ألمنيوم مغمور بالكامل في الزيت مع عمود دوّار وصمام أمان نحاسي لتثبيت الضغط الاسمي عند ~24.5 kg/cm².',
    'قبل ربط خط التوزيع الرئيسي لأول مرة، شغّل نبضة قصيرة لتفريغ الهواء حتى يتدفق الزيت صافياً من المخرج.',
  ),
  lpPart(
    'float_level_switch',
    'عمود العوامة المغناطيسية لمستوى الزيت (X10)',
    'Flotteur de Niveau d’Huile (Contact X10)',
    'Vertical Magnetic Float Level Switch (OIL HI/LL)',
    '#f43f5e',
    'TANK_FLOAT',
    'Float Switch → Domino → MC600AM X10 (24V NPN)',
    'عمود فولاذي رأسي يحمل عوامة منزلقة تفتح/تغلق التلامس عند هبوط الزيت تحت خط LOW فترسل إنذار X10 إلى MC600AM.',
    'عند ظهور إنذار نقص زيت التشحيم على الشاشة (X10)، أعد تعبئة الزيت فوراً واختبر حرية انزلاق العوامة.',
  ),
  lpPart(
    'pressure_manometer',
    'مانومتر قياس ضغط التشحيم (0–50 kg/cm²)',
    'Manomètre de Pression (0–50 kg/cm² · 0–5 MPa)',
    'Analog Glycerin Pressure Gauge (0–50 kg/cm²)',
    '#38bdf8',
    'MANOMETER_MOTOR',
    'قراءة بصرية موازية لمفتاح الضغط X11 (≥ 12 kg/cm²)',
    'ساعة ضغط مدرّجة من 0 إلى 50 kg/cm² (ما يعادل 0–5 MPa) مثبّتة على عنق نحاسي فوق خط الطرد لمراقبة كفاءة الضخ.',
    'الضغط الطبيعي أثناء النبضة يتراوح بين 15 و 28 kg/cm²؛ إذا بقي أقل من 10 kg/cm² افحص وجود تسريب في أنابيب الركبة.',
  ),
  lpPart(
    'digital_control_box',
    'واجهة المؤقت الرقمي ومؤشرات POWER / ALARM',
    'Boîtier de Commande Numérique (RUN / INT)',
    'Digital Timer & Status LED Faceplate',
    '#3b82f6',
    'ISOMETRIC',
    'مؤشر أخضر POWER (R3 220V) + مؤشر أحمر ALARM (X10)',
    'لوحة أمامية زرقاء تعرض زمن الضخ (RUN بالثواني) وزمن الفاصل (INT بالدقائق) مع مصباح أخضر للتشغيل وأحمر للإنذار.',
    'في تركيب BILLION H 485/140 يتم التحكم بالنبضة عبر بطاقة MC600AM (مخرج OIL → EK112T X07 → R3).',
  ),
  lpPart(
    'junction_box_internal',
    'علبة التوصيل الداخلية (Domino 5P + ريليه + 83106)',
    'Boîte à Bornes Interne (Domino, Relais & Crouzet 83106)',
    'Cast-Aluminum Internal Junction Box (Workshop Assembly)',
    '#f59e0b',
    'JUNCTION_BOX',
    'L/N 220V AC (EK112T R3) + PE تأريض + X10/X11 عبر Domino 5P',
    'غرفة ألمنيوم مصبوبة باللون الأصفر الصناعي تحتوي طبقاً للتركيب الفعلي على: شريط توصيل خماسي (Domino 5P)، ريليه شفاف بملف نحاسي، ميكروسويتش أسود Crouzet 83106، مسمار تأريض PE بسلك أصفر/أخضر، ومانع شد كابل جانبي.',
    'افصل القاطع الرئيسي DPX³ 160 قبل فتح غطاء علبة التوصيل؛ لوجود جهد متناوب 220V AC قادم من EK112T R3 على أطراف الـ Domino.',
  ),
  lpPart(
    'brass_outlet_manifold',
    'مخرج النحاس الزاوي نحو موزّعات الركبة (Ø6mm)',
    'Raccord Coude Laiton Ø6mm vers Genouillère',
    'Right-Angle Brass Compression Outlet Fitting',
    '#d97706',
    'MANOMETER_MOTOR',
    'خط زيت مضغوط نحو الموزّع التقدمي لركبة V',
    'كوع نحاسي مشكّل بسن M8×1 وصامولة كبس Ø6mm يخرج منه الأنبوب النحاسي نحو مفاصل الركبة المفصلية وجلب الأعمدة.',
    'تأكد من إحكام صامولة الكبس النحاسية وعدم وجود تندّي زيت حول الكوع أثناء ذروة الضغط.',
  ),
] as const;

export const LUBE_PUMP_REFERENCE_ASSETS: readonly LubePumpReferenceAsset[] = [
  lpRef(
    'ref_lube_junction_real',
    'العلبة الداخلية الحقيقية بالورشة (Domino + Relay + 83106)',
    'صورة واقعية لداخل علبة التوصيل: شريط Domino 5P وريليه بملف نحاسي وميكروسويتش Crouzet 83106 وتأريض PE',
    '/assets/aistudio/lube_pump_junction_box.jpg',
  ),
  lpRef(
    'ref_lube_front',
    'مضخة التشحيم المركزية 3L 220V (الواجهة الأمامية)',
    'الخزان الشفاف المدرّج HIGH/LOW، الغطاء الأصفر بالسلسلة، المحرك المزعنف، والمانومتر 0–50 kg/cm²',
    '/assets/aistudio/Screenshot_20261205-115000_Google_263d053c.jpg',
  ),
  lpRef(
    'ref_lube_iso',
    'منظور مائل للوحة التحكم الرقمية والمحرك والمانومتر',
    'توزيع الواجهة الزرقاء والمصفاة الشبكية ومخرج النحاس الجانبي',
    '/assets/aistudio/Screenshot_20261205-114811_Google_c75384dd.jpg',
  ),
  lpRef(
    'ref_lube_catalog',
    'تشكيلة المكونات الداخلية والمضخة الغاطسة',
    'تفاصيل العوامة الداخلية ومجموعة الضخ المغمورة داخل الخزان الشفاف',
    '/assets/aistudio/Screenshot_20261205-114931_Google_2a6f9ac5.jpg',
  ),
] as const;

const findLubePumpPart = createPartFinder(LUBE_PUMP_PARTS);

export function findLubePumpPartById(
  id: LubePumpPartId | null,
): LubePumpPartSpec | null {
  return findLubePumpPart(id) ?? null;
}
