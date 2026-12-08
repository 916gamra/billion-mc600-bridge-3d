import {
  clamp,
  createPartFinder,
  rampToward,
  wrapAngleRad,
} from './assemblyStateUtils';

export type RadialMotorPartId =
  | 'star_crankcase'
  | 'radial_cylinders'
  | 'eccentric_cam'
  | 'pistons_conrods'
  | 'oil_chambers'
  | 'rotary_distributor'
  | 'drain_plugs'
  | 'b5_rpm_sensor';

export type RadialMotorCameraPresetId =
  | 'ISOMETRIC'
  | 'STAR_CUTAWAY'
  | 'ECCENTRIC_PISTONS'
  | 'DISTRIBUTOR_PORTS';

export type RadialMotorDirection = 'REVERSE_CHARGE' | 'FORWARD_PURGE';

export interface RadialMotorState {
  /** Solenoid YV11 (MC600AM Y03) energized to drive the screw hydraulic motor */
  motorRunning: boolean;
  /** Default REVERSE_CHARGE = unscrewing Bakelite charging (Dévissage) */
  direction: RadialMotorDirection;
  /** Peels open outer cast-iron star housing & rear distributor to show live pistons & oil */
  cutawayOpen: boolean;
  /** 0.25x slow motion for inspecting piston reciprocation & RED/BLUE valve switching */
  slowMotion: boolean;
  /** Manual flow control valve setting (`Vitesse Vis`) in percent [20 .. 100] */
  flowValvePct: number;
  /** Simulates clogged crankcase Drain line (raising Carter pressure > 3 Bar) */
  drainBlockedFault: boolean;
  /** Supply pressure at SAE port A/B in Bar [0 .. 145] */
  supplyPressureBar: number;
  /** Crankcase drain line pressure in Bar [0.3 .. 8.5] */
  carterDrainBar: number;
  /** Live output shaft angular speed in RPM */
  rpm: number;
  /** First-principles hydraulic output torque in N·m: T = (ΔP × Vg) / (20π) × η_m */
  torqueNm: number;
  /** Accumulated shaft angle in radians */
  shaftAngleRad: number;
  /** Inductive proximity sensor B5 (MC600AM X05) live pulse state */
  b5PulseActive: boolean;
}

export interface RadialMotorPartSpec {
  id: RadialMotorPartId;
  arabicTitle: string;
  frenchName: string;
  englishName: string;
  accent: string;
  cameraPreset: RadialMotorCameraPresetId;
  hydraulicCircuit: string;
  spec: string;
  maintenanceNote: string;
}

export interface RadialMotorReferenceAsset {
  id: string;
  titleAr: string;
  caption: string;
  path: string;
  objectPositionClass: string;
}

/** Authentic BILLION H 485/140 INTERMOT-style 5-cylinder radial piston motor constants */
export const RADIAL_MOTOR_SPECS = {
  /** Geometric displacement Vg in cm³/rev (typical 5-star motor for Ø55–65mm Bakelite screw) */
  displacementCcPerRev: 485,
  /** Nominal supply pressure during Bakelite plasticizing in Bar */
  nominalSupplyBar: 135,
  /** Mechanical-hydraulic efficiency η_m */
  mechanicalEfficiency: 0.92,
  /** Maximum RPM at 100% Vitesse Vis flow setting */
  maxRpm: 110,
  /** Safe crankcase drain pressure limit in Bar (above 3 Bar risks shaft lip-seal blowout) */
  maxSafeDrainBar: 3.0,
} as const;

export const INITIAL_RADIAL_MOTOR_STATE: RadialMotorState = {
  motorRunning: false,
  direction: 'REVERSE_CHARGE',
  cutawayOpen: false,
  slowMotion: false,
  flowValvePct: 65,
  drainBlockedFault: false,
  supplyPressureBar: 0,
  carterDrainBar: 0.4,
  rpm: 0,
  torqueNm: 0,
  shaftAngleRad: 0.42,
  b5PulseActive: false,
};

/**
 * Computes hydraulic shaft torque in N·m from differential pressure ΔP (Bar)
 * and displacement Vg (cm³/rev):
 *   T [N·m] = (ΔP [Bar] × Vg [cm³/rev]) / (20 × π) × η_m
 * Dimensional verification:
 *   1 Bar = 10^5 N/m², 1 cm³ = 10^-6 m³ ⇒ ΔP·Vg = 0.1 N·m/rev = (0.1 / 2π) N·m/rad = 1/(20π).
 */
export function computeHydraulicTorqueNm(
  deltaPBar: number,
  displacementCcPerRev = RADIAL_MOTOR_SPECS.displacementCcPerRev,
  efficiency = RADIAL_MOTOR_SPECS.mechanicalEfficiency,
): number {
  const safeDp = Math.max(0, deltaPBar);
  const rawTorque = (safeDp * displacementCcPerRev) / (20 * Math.PI);
  return Number((rawTorque * efficiency).toFixed(1));
}

/**
 * Pure deterministic physics step for the standalone 5-Cylinder Star Radial-Piston Hydraulic Motor.
 * Models YV11 supply pressure buildup, Vitesse Vis flow-rate RPM scaling, crankcase drain backpressure fault,
 * reverse/forward shaft integration, real torque calculation, and B5 (X05) inductive pulse generation.
 */
export function stepRadialMotor(
  state: RadialMotorState,
  dtSec: number,
): RadialMotorState {
  const dt = clamp(dtSec, 0, 0.25);
  const flowFactor = clamp(state.flowValvePct / 100, 0.2, 1.0);

  const nextSupply = rampToward(
    state.supplyPressureBar,
    state.motorRunning ? RADIAL_MOTOR_SPECS.nominalSupplyBar : 0,
    190,
    165,
    dt,
  );
  const targetDrain = state.drainBlockedFault
    ? state.motorRunning
      ? 8.5
      : 4.2
    : state.motorRunning
      ? 0.8
      : 0.4;
  const nextDrain = rampToward(state.carterDrainBar, targetDrain, 9.5, 8.0, dt);

  const drainPenalty = state.drainBlockedFault ? 0.62 : 1.0;
  const targetRpm = state.motorRunning
    ? RADIAL_MOTOR_SPECS.maxRpm * flowFactor * drainPenalty
    : 0;
  const nextRpm = rampToward(state.rpm, targetRpm, 160, 140, dt);

  const dirSign = state.direction === 'REVERSE_CHARGE' ? -1 : 1;
  const visualSpeedScale = state.slowMotion ? 0.25 : 1.0;
  const omegaRadPerSec = (nextRpm / RADIAL_MOTOR_SPECS.maxRpm) * 5.2 * visualSpeedScale;
  const twoPi = Math.PI * 2;
  const nextAngle = wrapAngleRad(state.shaftAngleRad + dirSign * omegaRadPerSec * dt);

  const deltaP = Math.max(0, nextSupply - nextDrain);
  const nextTorque = state.motorRunning ? computeHydraulicTorqueNm(deltaP) : 0;

  const toothPhase = ((nextAngle * 4) / twoPi) % 1;
  const b5PulseActive = nextRpm > 1.5 && toothPhase < 0.45;

  return {
    ...state,
    supplyPressureBar: Number(nextSupply.toFixed(1)),
    carterDrainBar: Number(nextDrain.toFixed(2)),
    rpm: Number(nextRpm.toFixed(1)),
    torqueNm: nextTorque,
    shaftAngleRad: nextAngle,
    b5PulseActive,
  };
}

function rmPart(
  id: RadialMotorPartId,
  arabicTitle: string,
  frenchName: string,
  englishName: string,
  accent: string,
  cameraPreset: RadialMotorCameraPresetId,
  hydraulicCircuit: string,
  spec: string,
  maintenanceNote: string,
): RadialMotorPartSpec {
  return { id, arabicTitle, frenchName, englishName, accent, cameraPreset, hydraulicCircuit, spec, maintenanceNote };
}

function rmRef(
  id: string,
  titleAr: string,
  caption: string,
  path: string,
): RadialMotorReferenceAsset {
  return { id, titleAr, caption, path, objectPositionClass: 'object-center' };
}

export const RADIAL_MOTOR_PARTS: readonly RadialMotorPartSpec[] = [
  rmPart(
    'star_crankcase',
    'الهيكل النجمي المصبوب وشفة التثبيت الخماسية',
    'Carter Pentagonal en Fonte & Bride de Fixation',
    'Cast-Iron 5-Star Crankcase & Front Mounting Flange',
    '#64748b',
    'ISOMETRIC',
    'تثبيت محوري على حامل البريمة + احتواء زيت العلبة (Carter)',
    'جسم حديد زهر عالي المتانة (Fonte GS) على شكل نجمة خماسية مع شفة تثبيت أمامية بـ 5 آذان وبراغي Allen لتحمّل عزم دوران يفوق 950 N·m دون التواء.',
    'راقب إحكام براغي الشفة الأمامية وتأكد من سلامة مانع التسرب الأمامي (Joint Spy) على العمود المسنن لمنع تسرب زيت الهيدروليك نحو البريمة.',
  ),
  rmPart(
    'radial_cylinders',
    'الأسطوانات الخمس الشعاعية ورؤوسها (72°)',
    '5 Cylindres Radiaux à 72° & Culasses Boulonnées',
    '5 Radial Star Cylinders (72° Spacing) & Bolted Heads',
    '#94a3b8',
    'ISOMETRIC',
    'غرف ضغط مستقلة موزعة بزاوية 72° متناظرة',
    'خمس أسطوانات شعاعية متعامدة مع محور العمود، تغلق كل واحدة منها بغطاء مربع (Culasse) مثبّت بـ 4 براغي Allen سوداء عالية الشد لتحمّل 140–250 Bar.',
    'في حال تندّي زيت حول أحد رؤوس الأسطوانات، أعد شدّ البراغي الأربعة بشكل متقاطع أو استبدل حلقة الـ O-Ring الخاصة بالرأس.',
  ),
  rmPart(
    'eccentric_cam',
    'الكامة اللامركزية وعمود الإدارة المسنن',
    'Came Excentrique & Arbre Moteur Cannelé',
    'Eccentric Cam Lobe & Splined Output Drive Shaft',
    '#e2e8f0',
    'ECCENTRIC_PISTONS',
    'تحويل الدفع الشعاعي للمكابس إلى عزم دوراني عالٍ للبريمة',
    'عمود فولاذي مقسّى يحمل كامة دائرية مُزاحة عن المركز بمقدار اللامركزية (Excentricité e)؛ دفع المكابس المضغوطة على سطحها يولّد عزم دوران سلساً حتى عند سرعات منخفضة جداً.',
    'يُشحّم سطح الكامة ذاتياً بزيت حوض العلبة (Carter) وبالوسادة الهيدروستاتيكية تحت البييلات؛ حافظ على نظافة زيت الهيدروليك (فلتر ≤ 10µm).',
  ),
  rmPart(
    'pistons_conrods',
    'المكابس الخمسة والحلقات والبييلات الهيدروستاتيكية',
    'Pistons, Segments & Bielles à Patins Hydrostatiques',
    '5 Steel Pistons, Compression Rings & Bronze Con-Rods',
    '#d97706',
    'ECCENTRIC_PISTONS',
    'نقل القوة الهيدروليكية من غرفة الزيت إلى الكامة اللامركزية',
    'مكابس فولاذية بحلقات إحكام مزدوجة (Segments) متصلة ببييلات وأحذية برونزية متوازنة هيدروستاتيكياً تنزلق على الكامة بأقل احتكاك ممكن.',
    'انخفاض العزم أو تسارع سخونة خط التصريف (Drain) يدل غالباً على تآكل حلقات المكابس (Segments) أو خدش الأحذية البرونزية.',
  ),
  rmPart(
    'oil_chambers',
    'غرف الزيت (ضغط أحمر · رجوع أزرق · Carter أصفر)',
    'Chambres Admission (Rouge), Refoulement (Bleu) & Carter (Jaune)',
    'High-Pressure Admission, Return & Crankcase Oil Bath',
    '#ef4444',
    'STAR_CUTAWAY',
    'دائرة مزدوجة: 2–3 أسطوانات تحت ضغط أحمر مقابل 2–3 في شوط رجوع أزرق',
    'في كل لحظة يتناوب الموزّع على تغذية نصف الأسطوانات بزيت الضغط العالي (الأحمر) لدفع المكابس نحو المركز، بينما تطرد الأسطوانات المقابلة زيت الرجوع (الأزرق) نحو الخزان، داخل حوض تزييت أصفر (Carter).',
    'شغّل خيار «حركة بطيئة» مع «فتح المقطع النجمي» لمشاهدة لحظة انقلاب كل أسطوانة عند النقطة الميتة العليا (PMH) والسفلى (PMB).',
  ),
  rmPart(
    'rotary_distributor',
    'الموزّع الدوّار الميكانيكي (Glace) وكتلة YV11 + 0–10 + Roue libre',
    'Distributeur Rotatif Mécanique (Sans Électricité) · YV11 (1 Bobine) · Clapet Roue Libre',
    'Mechanical Rotary Distributor (Zero Wires) & Single-Solenoid YV11 Valve Block',
    '#f59e0b',
    'DISTRIBUTOR_PORTS',
    'YV11 (بوبينة واحدة 4/2) + منظم تدفق 0–10 + Clapet de roue libre → P و T',
    'موزّع دوّار ميكانيكي مدمج (Glace de distribution + Boisseau) يدور 1:1 مع العمود لتوزيع الضغط (هلال P الأحمر) والرجوع (هلال T الأزرق) دون أي أسلاك كهربائية بالداخل، ويُغذّى من صمام YV11 أحادي البوبينة (اتجاه واحد لتعمير الباكيليت دون تفريغ عكسي يفرّغ الكلابيط) مع منظم 0–10 وClapet de roue libre يمنع ضغط الحقن من تدوير المحرك بالعكس.',
    'تأكد من سلامة Clapet de roue libre لمنع ارتداد الفيس أثناء الحقن بضغط 150 Bar، وافحص إحكام وصلات P و T النحاسية.',
  ),
  rmPart(
    'drain_plugs',
    'الأنبوب الثالث: خط تصريف العلبة (Drain de carter) وسدادات التنفيس',
    '3e Tuyau Fin: Drain de Carter Direct → T (≤ 3 Bar) & Bouchons de Purge',
    '3rd Thin Crankcase Drain Line (Direct to Tank T) & Valley Bleed Plugs',
    '#dc2626',
    'ISOMETRIC',
    'تصريف حر مستقل للعلبة مباشرة نحو الخزان T (P_drain ≤ 3 Bar)',
    'الأنبوب الثالث الرفيع (Drain de carter) ينقل زيت التسرّب الداخلي من علبة المحرك مباشرة إلى الخزان T دون أي صمامات أو قيود، لمنع تراكم الضغط خلف مانع التسرب الأمامي.',
    'تحذير حرج: انسداد أو طيّ خط التصريف الثالث (Drain) يرفع ضغط العلبة فوق 3 Bar ويؤدي إلى انفجار مانع التسرب الأمامي (Joint Spy) فوراً — اختبر هذا العطل من شريط التحكم!',
  ),
  rmPart(
    'b5_rpm_sensor',
    'حساس سرعة دوران الفيس الحثي B5 (X05)',
    'Capteur Inductif de Rotation Vis B5 (Entrée X05)',
    'Inductive Screw RPM Proximity Sensor B5 (MC600AM X05)',
    '#22c55e',
    'DISTRIBUTOR_PORTS',
    'B5 (24V NPN) → MC600AM X05 (نبضات سرعة البريمة)',
    'حساس تقاربي حثي مركب على الغطاء الخلفي للمحرك يقرأ أسنان قرص الدوران (4 نبضات/دورة) لإبلاغ وحدة MC600AM بسرعة الفيس الفعلية واكتشاف توقف/انحشار الباكيليت.',
    'المسافة الهوائية المثالية بين رأس الحساس B5 وقرص الأسنان هي 1.5 إلى 2.5 مم؛ توقف وميض LED الأخضر أثناء تشغيل YV11 يعني انحشار البريمة أو تلف الحساس.',
  ),
] as const;

export const RADIAL_MOTOR_REFERENCE_ASSETS: readonly RadialMotorReferenceAsset[] = [
  rmRef(
    'ref_radial_exterior',
    'المحرك الحقيقي INTERMOT ذو 5 أسطوانات نجمية',
    'الهيكل الحديدي الخارجي بـ 5 رؤوس أسطوانات وبراغي Allen وسدادات التنفيس الحمراء والموزّع الخلفي المائل',
    '/assets/aistudio/20261207_143944_be996c66.jpg',
  ),
  rmRef(
    'ref_radial_cutaway',
    'المقطع الهيدروليكي الملوّن (Admission / Refoulement / Carter)',
    'مقطع unilim.fr المرجعي: غرف الضغط العالي بالأحمر، غرف الرجوع بالأزرق، وحوض تزييت العلبة بالأصفر',
    '/assets/aistudio/20261207_144026_e51ec12f.jpg',
  ),
  rmRef(
    'ref_radial_diagram',
    'المخطط التفصيلي (Came excentrique · Bielle · Boisseau)',
    'تسميات المكونات الميكانيكية الداخلية: الكامة اللامركزية، البييلات، حلقات المكبس، الموزّع الدوّار والمحامل',
    '/assets/aistudio/20261207_144106_9f3fdeb0.jpg',
  ),
] as const;

const findRadialMotorPart = createPartFinder(RADIAL_MOTOR_PARTS);

export function findRadialMotorPartById(
  id: RadialMotorPartId | null,
): RadialMotorPartSpec | null {
  return findRadialMotorPart(id) ?? null;
}
