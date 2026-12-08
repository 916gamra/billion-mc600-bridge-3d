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
  const dt = Math.max(0, Math.min(dtSec, 0.25));
  const flowFactor = Math.max(0.2, Math.min(1.0, state.flowValvePct / 100));

  // Supply pressure ramps smoothly when YV11 is energized
  const targetSupply = state.motorRunning ? RADIAL_MOTOR_SPECS.nominalSupplyBar : 0;
  let nextSupply = state.supplyPressureBar;
  if (nextSupply < targetSupply) {
    nextSupply = Math.min(targetSupply, nextSupply + dt * 190);
  } else if (nextSupply > targetSupply) {
    nextSupply = Math.max(targetSupply, nextSupply - dt * 165);
  }

  // Crankcase drain pressure: stays ~0.4-0.8 Bar normally, spikes to 8.5 Bar if Drain line is blocked!
  const targetDrain = state.drainBlockedFault
    ? state.motorRunning
      ? 8.5
      : 4.2
    : state.motorRunning
      ? 0.8
      : 0.4;
  let nextDrain = state.carterDrainBar;
  if (nextDrain < targetDrain) {
    nextDrain = Math.min(targetDrain, nextDrain + dt * 9.5);
  } else if (nextDrain > targetDrain) {
    nextDrain = Math.max(targetDrain, nextDrain - dt * 8.0);
  }

  // Output RPM scales with flow valve setting & drops slightly if crankcase drain backpressure fights pistons
  const drainPenalty = state.drainBlockedFault ? 0.62 : 1.0;
  const targetRpm = state.motorRunning
    ? RADIAL_MOTOR_SPECS.maxRpm * flowFactor * drainPenalty
    : 0;
  let nextRpm = state.rpm;
  if (nextRpm < targetRpm) {
    nextRpm = Math.min(targetRpm, nextRpm + dt * 160);
  } else if (nextRpm > targetRpm) {
    nextRpm = Math.max(targetRpm, nextRpm - dt * 140);
  }

  // Visual angular velocity (rad/s) with optional 0.25x slow-motion inspection mode
  const dirSign = state.direction === 'REVERSE_CHARGE' ? -1 : 1;
  const visualSpeedScale = state.slowMotion ? 0.25 : 1.0;
  // Normalize 110 RPM -> ~5.5 rad/s smooth visual cadence so 5 pistons are crisp & legible at 60Hz
  const omegaRadPerSec = (nextRpm / RADIAL_MOTOR_SPECS.maxRpm) * 5.2 * visualSpeedScale;
  const twoPi = Math.PI * 2;
  const nextAngle =
    ((state.shaftAngleRad + dirSign * omegaRadPerSec * dt) % twoPi + twoPi) % twoPi;

  const deltaP = Math.max(0, nextSupply - nextDrain);
  const nextTorque = state.motorRunning ? computeHydraulicTorqueNm(deltaP) : 0;

  // B5 (X05) inductive sensor reads a 4-tooth target disc on the rear shaft (4 pulses per revolution)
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

export const RADIAL_MOTOR_PARTS: readonly RadialMotorPartSpec[] = [
  {
    id: 'star_crankcase',
    arabicTitle: 'الهيكل النجمي المصبوب وشفة التثبيت الخماسية',
    frenchName: 'Carter Pentagonal en Fonte & Bride de Fixation',
    englishName: 'Cast-Iron 5-Star Crankcase & Front Mounting Flange',
    accent: '#64748b',
    cameraPreset: 'ISOMETRIC',
    hydraulicCircuit: 'تثبيت محوري على حامل البريمة + احتواء زيت العلبة (Carter)',
    spec: 'جسم حديد زهر عالي المتانة (Fonte GS) على شكل نجمة خماسية مع شفة تثبيت أمامية بـ 5 آذان وبراغي Allen لتحمّل عزم دوران يفوق 950 N·m دون التواء.',
    maintenanceNote:
      'راقب إحكام براغي الشفة الأمامية وتأكد من سلامة مانع التسرب الأمامي (Joint Spy) على العمود المسنن لمنع تسرب زيت الهيدروليك نحو البريمة.',
  },
  {
    id: 'radial_cylinders',
    arabicTitle: 'الأسطوانات الخمس الشعاعية ورؤوسها (72°)',
    frenchName: '5 Cylindres Radiaux à 72° & Culasses Boulonnées',
    englishName: '5 Radial Star Cylinders (72° Spacing) & Bolted Heads',
    accent: '#94a3b8',
    cameraPreset: 'ISOMETRIC',
    hydraulicCircuit: 'غرف ضغط مستقلة موزعة بزاوية 72° متناظرة',
    spec: 'خمس أسطوانات شعاعية متعامدة مع محور العمود، تغلق كل واحدة منها بغطاء مربع (Culasse) مثبّت بـ 4 براغي Allen سوداء عالية الشد لتحمّل 140–250 Bar.',
    maintenanceNote:
      'في حال تندّي زيت حول أحد رؤوس الأسطوانات، أعد شدّ البراغي الأربعة بشكل متقاطع أو استبدل حلقة الـ O-Ring الخاصة بالرأس.',
  },
  {
    id: 'eccentric_cam',
    arabicTitle: 'الكامة اللامركزية وعمود الإدارة المسنن',
    frenchName: 'Came Excentrique & Arbre Moteur Cannelé',
    englishName: 'Eccentric Cam Lobe & Splined Output Drive Shaft',
    accent: '#e2e8f0',
    cameraPreset: 'ECCENTRIC_PISTONS',
    hydraulicCircuit: 'تحويل الدفع الشعاعي للمكابس إلى عزم دوراني عالٍ للبريمة',
    spec: 'عمود فولاذي مقسّى يحمل كامة دائرية مُزاحة عن المركز بمقدار اللامركزية (Excentricité e)؛ دفع المكابس المضغوطة على سطحها يولّد عزم دوران سلساً حتى عند سرعات منخفضة جداً.',
    maintenanceNote:
      'يُشحّم سطح الكامة ذاتياً بزيت حوض العلبة (Carter) وبالوسادة الهيدروستاتيكية تحت البييلات؛ حافظ على نظافة زيت الهيدروليك (فلتر ≤ 10µm).',
  },
  {
    id: 'pistons_conrods',
    arabicTitle: 'المكابس الخمسة والحلقات والبييلات الهيدروستاتيكية',
    frenchName: 'Pistons, Segments & Bielles à Patins Hydrostatiques',
    englishName: '5 Steel Pistons, Compression Rings & Bronze Con-Rods',
    accent: '#d97706',
    cameraPreset: 'ECCENTRIC_PISTONS',
    hydraulicCircuit: 'نقل القوة الهيدروليكية من غرفة الزيت إلى الكامة اللامركزية',
    spec: 'مكابس فولاذية بحلقات إحكام مزدوجة (Segments) متصلة ببييلات وأحذية برونزية متوازنة هيدروستاتيكياً تنزلق على الكامة بأقل احتكاك ممكن.',
    maintenanceNote:
      'انخفاض العزم أو تسارع سخونة خط التصريف (Drain) يدل غالباً على تآكل حلقات المكابس (Segments) أو خدش الأحذية البرونزية.',
  },
  {
    id: 'oil_chambers',
    arabicTitle: 'غرف الزيت (ضغط أحمر · رجوع أزرق · Carter أصفر)',
    frenchName: 'Chambres Admission (Rouge), Refoulement (Bleu) & Carter (Jaune)',
    englishName: 'High-Pressure Admission, Return & Crankcase Oil Bath',
    accent: '#ef4444',
    cameraPreset: 'STAR_CUTAWAY',
    hydraulicCircuit: 'دائرة مزدوجة: 2–3 أسطوانات تحت ضغط أحمر مقابل 2–3 في شوط رجوع أزرق',
    spec: 'في كل لحظة يتناوب الموزّع على تغذية نصف الأسطوانات بزيت الضغط العالي (الأحمر) لدفع المكابس نحو المركز، بينما تطرد الأسطوانات المقابلة زيت الرجوع (الأزرق) نحو الخزان، داخل حوض تزييت أصفر (Carter).',
    maintenanceNote:
      'شغّل خيار «حركة بطيئة» مع «فتح المقطع النجمي» لمشاهدة لحظة انقلاب كل أسطوانة عند النقطة الميتة العليا (PMH) والسفلى (PMB).',
  },
  {
    id: 'rotary_distributor',
    arabicTitle: 'الموزّع الدوّار الميكانيكي (Glace) وكتلة YV11 + 0–10 + Roue libre',
    frenchName: 'Distributeur Rotatif Mécanique (Sans Électricité) · YV11 (1 Bobine) · Clapet Roue Libre',
    englishName: 'Mechanical Rotary Distributor (Zero Wires) & Single-Solenoid YV11 Valve Block',
    accent: '#f59e0b',
    cameraPreset: 'DISTRIBUTOR_PORTS',
    hydraulicCircuit: 'YV11 (بوبينة واحدة 4/2) + منظم تدفق 0–10 + Clapet de roue libre → P و T',
    spec: 'موزّع دوّار ميكانيكي مدمج (Glace de distribution + Boisseau) يدور 1:1 مع العمود لتوزيع الضغط (هلال P الأحمر) والرجوع (هلال T الأزرق) دون أي أسلاك كهربائية بالداخل، ويُغذّى من صمام YV11 أحادي البوبينة (اتجاه واحد لتعمير الباكيليت دون تفريغ عكسي يفرّغ الكلابيط) مع منظم 0–10 وClapet de roue libre يمنع ضغط الحقن من تدوير المحرك بالعكس.',
    maintenanceNote:
      'تأكد من سلامة Clapet de roue libre لمنع ارتداد الفيس أثناء الحقن بضغط 150 Bar، وافحص إحكام وصلات P و T النحاسية.',
  },
  {
    id: 'drain_plugs',
    arabicTitle: 'الأنبوب الثالث: خط تصريف العلبة (Drain de carter) وسدادات التنفيس',
    frenchName: '3e Tuyau Fin: Drain de Carter Direct → T (≤ 3 Bar) & Bouchons de Purge',
    englishName: '3rd Thin Crankcase Drain Line (Direct to Tank T) & Valley Bleed Plugs',
    accent: '#dc2626',
    cameraPreset: 'ISOMETRIC',
    hydraulicCircuit: 'تصريف حر مستقل للعلبة مباشرة نحو الخزان T (P_drain ≤ 3 Bar)',
    spec: 'الأنبوب الثالث الرفيع (Drain de carter) ينقل زيت التسرّب الداخلي من علبة المحرك مباشرة إلى الخزان T دون أي صمامات أو قيود، لمنع تراكم الضغط خلف مانع التسرب الأمامي.',
    maintenanceNote:
      'تحذير حرج: انسداد أو طيّ خط التصريف الثالث (Drain) يرفع ضغط العلبة فوق 3 Bar ويؤدي إلى انفجار مانع التسرب الأمامي (Joint Spy) فوراً — اختبر هذا العطل من شريط التحكم!',
  },
  {
    id: 'b5_rpm_sensor',
    arabicTitle: 'حساس سرعة دوران الفيس الحثي B5 (X05)',
    frenchName: 'Capteur Inductif de Rotation Vis B5 (Entrée X05)',
    englishName: 'Inductive Screw RPM Proximity Sensor B5 (MC600AM X05)',
    accent: '#22c55e',
    cameraPreset: 'DISTRIBUTOR_PORTS',
    hydraulicCircuit: 'B5 (24V NPN) → MC600AM X05 (نبضات سرعة البريمة)',
    spec: 'حساس تقاربي حثي مركب على الغطاء الخلفي للمحرك يقرأ أسنان قرص الدوران (4 نبضات/دورة) لإبلاغ وحدة MC600AM بسرعة الفيس الفعلية واكتشاف توقف/انحشار الباكيليت.',
    maintenanceNote:
      'المسافة الهوائية المثالية بين رأس الحساس B5 وقرص الأسنان هي 1.5 إلى 2.5 مم؛ توقف وميض LED الأخضر أثناء تشغيل YV11 يعني انحشار البريمة أو تلف الحساس.',
  },
] as const;

export const RADIAL_MOTOR_REFERENCE_ASSETS: readonly RadialMotorReferenceAsset[] = [
  {
    id: 'ref_radial_exterior',
    titleAr: 'المحرك الحقيقي INTERMOT ذو 5 أسطوانات نجمية',
    caption:
      'الهيكل الحديدي الخارجي بـ 5 رؤوس أسطوانات وبراغي Allen وسدادات التنفيس الحمراء والموزّع الخلفي المائل',
    path: '/assets/aistudio/20261207_143944_be996c66.jpg',
    objectPositionClass: 'object-center',
  },
  {
    id: 'ref_radial_cutaway',
    titleAr: 'المقطع الهيدروليكي الملوّن (Admission / Refoulement / Carter)',
    caption:
      'مقطع unilim.fr المرجعي: غرف الضغط العالي بالأحمر، غرف الرجوع بالأزرق، وحوض تزييت العلبة بالأصفر',
    path: '/assets/aistudio/20261207_144026_e51ec12f.jpg',
    objectPositionClass: 'object-center',
  },
  {
    id: 'ref_radial_diagram',
    titleAr: 'المخطط التفصيلي (Came excentrique · Bielle · Boisseau)',
    caption:
      'تسميات المكونات الميكانيكية الداخلية: الكامة اللامركزية، البييلات، حلقات المكبس، الموزّع الدوّار والمحامل',
    path: '/assets/aistudio/20261207_144106_9f3fdeb0.jpg',
    objectPositionClass: 'object-center',
  },
] as const;

export function findRadialMotorPartById(
  id: RadialMotorPartId | null,
): RadialMotorPartSpec | null {
  if (!id) return null;
  return RADIAL_MOTOR_PARTS.find((p) => p.id === id) ?? null;
}
