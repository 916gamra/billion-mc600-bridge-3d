/**
 * Pure deterministic physics, safety interlocks, fault simulation, and reference
 * asset catalog for the BILLION H 485/140 Hydraulic Power Pack, Horizontal Blue
 * Nitrogen Bladder Accumulator, Suction Valve Limit Switch (SFERALOCK + SOLDO),
 * HM 46 Reservoir (SG-127 + Integrated Sonde + NO→NC Float Contact + Water/Oil
 * Radiator + Filter Internal Rubber Bladder & Internal Fin de Course), and
 * Cylinder Air Bleeders.
 */

export type HydraulicCentralPartId =
  | 'n2_accumulator'
  | 'accum_bladder'
  | 'accum_safety_block'
  | 'electric_motor_coupling'
  | 'vane_pump'
  | 'pressure_relief_valve'
  | 'suction_ball_valve'
  | 'oil_tank_sg127'
  | 'oil_cooler_clogging'
  | 'cylinder_air_bleeder';

export type HydraulicCentralCameraPresetId =
  | 'ISOMETRIC'
  | 'ACCUMULATOR_CUTAWAY'
  | 'VANE_PUMP_CUTAWAY'
  | 'SUCTION_INTERLOCK'
  | 'TANK_COOLER_BLEED';

export type HydraulicDemandMode =
  | 'IDLE'
  | 'CLAMP_FAST'
  | 'INJECT_BURST'
  | 'COOLING_CHARGE';

export interface HydraulicCentralState {
  motorRunning: boolean;
  /** Toggles between assembled and exploded CAD view of Motor + Jaw Coupling + Lanterne + Vane Pump */
  motorExplodedView: boolean;
  /** Suction ball valve opening percentage (0..100). <95% trips Fin de course motor lockout! */
  suctionValveOpenPct: number;
  /** Cutaway reveals internal rotating rotor, vanes, blue suction & red pressure zones */
  pumpCutaway: boolean;
  /** Cutaway reveals internal inward-indenting black N2 Vessie, red oil volume & anti-extrusion poppet */
  accumCutaway: boolean;
  /** Cutaway reveals submerged crépine, NO->NC float contact, integrated sonde, radiator tubes & filter internal rubber bladder */
  tankCutaway: boolean;
  /** Nitrogen pre-charge pressure P0 in Bar (nominal 90 Bar; <55 Bar causes sluggish burst) */
  n2PrechargeBar: number;
  /** Fault: ruptured rubber Vessie leaks N2 out / fills gas bag with oil */
  rupturedBladderFault: boolean;
  /** Maintenance lock: accumulator safety dump valve opened (P_oil = 0 Bar safe to service) */
  accumSafetyPurged: boolean;
  /** Hydraulic oil temperature °C (40–55°C ideal; >60°C reduces viscosity -> internal leaks) */
  oilTempC: number;
  /** Water cooling valve to Radiateur / Échangeur eau/huile */
  coolerWaterOn: boolean;
  /** Oil level % in HM 46 tank (NO contact becomes NC <35% unless float bypass cavitation test active) */
  oilLevelPct: number;
  /** Simulates bypassed float / low oil causing suction air-emulsion cavitation (filter bladder fooled!) */
  cavitationDemoFault: boolean;
  /** Simulates choked filter element: internal rubber tube inflates and trips internal Fin de course */
  filterCloggedFault: boolean;
  /** Trapped air inside clamp/injection cylinders causing jerky Broutage until bled */
  airInCylindersFault: boolean;
  /** Active machine cycle hydraulic demand */
  demandMode: HydraulicDemandMode;
  /** Live computed outputs */
  pumpShaftAngleRad: number;
  pumpFlowLpm: number;
  accumDischargeLpm: number;
  systemPressureBar: number;
  /** Instantaneous N2 bladder volume % of total shell (100% at P0/V0, ~45% at P2/V2) */
  accumGasVolumePct: number;
  /** Inward concave folding/indentation % of the N2 rubber bladder (0% at V0, up to 75% at P2/V2) */
  accumBladderIndentationPct: number;
  /** Simulated filter differential pressure ΔP in Bar */
  filterDeltaPBar: number;
  /** Mechanical inflation/opening % of the rubber tube/bladder inside the filter (0..100%) */
  filterBladderInflationPct: number;
  /** Mechanical Fin de course inside the filter body actuated by the internal expanding rubber bladder */
  filterInternalLimitSwitch: 'NO' | 'NC';
  /** Level sensor contact integrated with SG-127/tank: 'NO' when level OK, becomes 'NC' when oil drops < 35% */
  floatContactState: 'NO' | 'NC';
  /** Integrated SG-127 temperature probe (Sonde PT100) electrical resistance in Ohms */
  tempProbeResistanceOhm: number;
  /** Radiator (Échangeur eau/huile) port temperatures (°C) across Oil IN/OUT and Water IN/OUT pipes */
  coolerOilInTempC: number;
  coolerOilOutTempC: number;
  coolerWaterInTempC: number;
  coolerWaterOutTempC: number;
  /** Internal leakage loss % due to high temperature (>60°C) */
  internalLeakagePct: number;
  /** Actuator stroke progress 0..1 (for live air-bleeder Broutage cylinder demo) */
  testCylinderStroke: number;
  testCylinderVelocityFactor: number;
  /** Safety trip flags */
  suctionValveSwitchTripped: boolean;
  lowLevelFloatTripped: boolean;
  cavitationActive: boolean;
  filterCloggedTripped: boolean;
  highTempWarning: boolean;
  motorLockedOutReasonAr: string | null;
  statusArabic: string;
}

export const HYDRAULIC_CENTRAL_CONSTANTS = {
  nominalMotorKw: 18.5,
  nominalPumpFlowLpm: 68,
  nominalPrechargeBar: 90,
  minOperatingPressureBar: 110,
  maxWorkingPressureBar: 175,
  reliefValveLimitBar: 185,
  suctionSwitchMinOpenPct: 95,
  floatCutoffLevelPct: 35,
  idealTempMinC: 40,
  idealTempMaxC: 55,
  highTempWarnC: 60,
  cloggingTripDeltaPBar: 2.5,
} as const;

export const HYDRAULIC_CENTRAL_REFERENCE_ASSETS = [
  {
    id: 'ref_motor_bell_exploded',
    title: 'المفكّك: المحرك ← القارنة (Accouplement) ← Lanterne ← مضخة الريش',
    subtitle: 'التصميم الأصلي لربط المحرك بالحاضنة المخروطية ومضخة الريش ذات فلانشة السحب',
    path: '/assets/aistudio/20261206_020146_cb2ed071.jpg',
  },
  {
    id: 'ref_motor_bell_cad',
    title: 'التجميع الكامل: المحرك + الحاضنة المخروطية (Lanterne) + المضخة',
    subtitle: 'تموضع فلانشة السحب الجانبية (4 براغي) ومنفذ الدفع العلوي للمضخة',
    path: '/assets/aistudio/20261206_020105_cb105b81.jpg',
  },
  {
    id: 'ref_ball_valve_limit_box',
    title: 'فانة السحب SFERALOCK مع حامل أحمر وعلبة Fin de course (SOLDO OPEN)',
    subtitle: 'صمام كروي سداسي الأطراف + ذراع أزرق + حامل C أحمر + قبة خضراء/حمراء دوارة',
    path: '/assets/aistudio/20261206_020014_ad9c6b86.jpg',
  },
  {
    id: 'ref_sight_gauge_sg127',
    title: 'مؤشر المستوى والحرارة SG-127 الأصلي (+ سوندة حرارة وكونتكت NO→NC)',
    subtitle: 'إطار أسود ببرغيين سداسيين + تدريج °C/°F وأنبوب حرارة مركزي مدمج',
    path: '/assets/aistudio/20261206_015940_286fe677.jpg',
  },
  {
    id: 'ref_accum_blue_ext',
    title: 'قارورة الآزوت الزرقاء (Accumulateur 2.5L–50L)',
    subtitle: 'صمام نفخ غاز N2 العلوي والغلاف الفولاذي الأزرق',
    path: '/assets/aistudio/Screenshot_20261206-012947_Chrome_Dev_75794530.jpg',
  },
  {
    id: 'ref_accum_p0_p1_p2',
    title: 'انكماش الكيس المطاطي للداخل P0/V0 → P1/V1 → P2/V2',
    subtitle: 'انطواء وانكماش كيس الآزوت للداخل تحت ضغط الزيت + صمام Anti-extrusion',
    path: '/assets/aistudio/Screenshot_20261206-013025_Chrome_Dev_a9654f8c.jpg',
  },
  {
    id: 'ref_accum_cutaway_vessie',
    title: 'مقطع قارورة الآزوت الزرقاء (كيس Vessie الداخلي)',
    subtitle: 'الكيس المطاطي الأسود لغاز الآزوت N2 فقط (ممنوع الأكسجين)',
    path: '/assets/aistudio/Screenshot_20261206-012958_Chrome_Dev_dfa2af81.jpg',
  },
  {
    id: 'ref_vane_pump_ext',
    title: 'مضخة الريش الهيدروليكية (Pompe à palettes)',
    subtitle: 'الهيكل الحديدي ومنافذ السحب الجانبي والضغط العلوي',
    path: '/assets/aistudio/Screenshot_20261206-012156_Chrome_Dev_1f0bcb25.jpg',
  },
  {
    id: 'ref_vane_pump_schematic',
    title: 'مبدأ عمل مضخة الريش (Rotor · Palettes · Came)',
    subtitle: 'اللامركزية وتمدد الحجرات أثناء السحب وانضغاطها عند الطرد',
    path: '/assets/aistudio/Screenshot_20261206-012356_Chrome_Dev_e9ce523c.jpg',
  },
  {
    id: 'ref_vane_pump_cutaway',
    title: 'مقطع مضخة الريش (سحب أزرق / ضغط أحمر)',
    subtitle: 'غرف السحب المنخفضة الضغط وغرف الضغط العالي',
    path: '/assets/aistudio/Screenshot_20261206-012252_Chrome_Dev_4ab1cbeb.jpg',
  },
  {
    id: 'ref_motor_bell_real',
    title: 'المجموعة المجمّعة: محرك كهربائي + قارنة + مضخة',
    subtitle: 'الصورة الواقعية لوحدة الضخ الرئيسية',
    path: '/assets/aistudio/Screenshot_20261206-012436_Chrome_Dev_1bcc6380.jpg',
  },
  {
    id: 'ref_ball_valve_blue',
    title: 'فانة السحب الكروية (Robinet à boisseau sphérique)',
    subtitle: 'صمام العزل قبل المضخة في خط السحب',
    path: '/assets/aistudio/Screenshot_20261206-012614_Chrome_Dev_a0ebc4e8.jpg',
  },
] as const;

export interface HydraulicCentralPartSpec {
  id: HydraulicCentralPartId;
  arabicTitle: string;
  frenchName: string;
  accent: string;
  cameraPreset: HydraulicCentralCameraPresetId;
  roleArabic: string;
  safetyNoteArabic: string;
}

export const HYDRAULIC_CENTRAL_PARTS: readonly HydraulicCentralPartSpec[] = [
  {
    id: 'n2_accumulator',
    arabicTitle: 'قارورة الآزوت الأفقية الزرقاء (Accumulateur N2)',
    frenchName: 'Accumulateur Hydropneumatique Horizontal (Vessie Azote N2)',
    accent: '#2563eb',
    cameraPreset: 'ACCUMULATOR_CUTAWAY',
    roleArabic:
      'قارورة فولاذية زرقاء طويلة موضوعة أفقياً خلف الآلة (تصل لقرابة نصف طول الماكينة). تخزّن طاقة الزيت المضغوط عبر ضغط غاز الآزوت (N2) لتوفير تدفق فوري خارق وقت الحقن والغلق السريع مع امتصاص الصدمات الهيدروليكية (Coups de bélier).',
    safetyNoteArabic:
      'تحذير أمان قاتل: يُملأ بغاز الآزوت الجاف (N2) حصراً! يُمنع نهائياً استخدام الأكسجين أو الهواء المضغوط لأنه يتفاعل مع الزيت تحت الضغط ويفجّر القارورة.',
  },
  {
    id: 'accum_bladder',
    arabicTitle: 'الكيس المطاطي المنكمش للداخل وصمام Anti-extrusion',
    frenchName: 'Vessie Élastomère N2 (Indentation P0/V0 → P2/V2) & Soupape Anti-Extrusion',
    accent: '#64748b',
    cameraPreset: 'ACCUMULATOR_CUTAWAY',
    roleArabic:
      'يفصل الكيس المطاطي الأسود غاز الآزوت عن الزيت. عند P0/V0 يملأ الكيس القارورة؛ وعند دخول الزيت المضغوط (P1/V1 → P2/V2) ينكمش الكيس وينطوي للداخل بتجاويف مقعرة حقيقية (وليس مجرد تقلص منتظم)، بينما يمنع صمام Anti-extrusion السفلي انبثاق الكيس.',
    safetyNoteArabic:
      'إذا تراجعت سرعة الحقن فجأة وارتجف مقياس الضغط نحو الصفر، فهذا يدل غالباً على نقص ضغط شحن الآزوت P0 أو تمزق الكيس الداخلي.',
  },
  {
    id: 'accum_safety_block',
    arabicTitle: 'كتلة أمان القارورة (Bloc de sécurité & Purge N2)',
    frenchName: 'Bloc de Sécurité d’Accumulateur (Vanne d’isolement + Purge + Manomètre)',
    accent: '#ef4444',
    cameraPreset: 'ACCUMULATOR_CUTAWAY',
    roleArabic:
      'تربط مخرج القارورة بالدائرة الرئيسية عبر أنابيب 90° متوازنة وتضم صمام العزل اليدوي ومفتاح التفريغ (Purge) ومقياس الضغط المباشر.',
    safetyNoteArabic:
      'إلزامي قبل أي صيانة: إيقاف المضخة وفتح صمام Purge لتفريغ ضغط الزيت المخزون في القارورة إلى الصفر (0 Bar) قبل فك أي أنبوب.',
  },
  {
    id: 'electric_motor_coupling',
    arabicTitle: 'المحرك الكهربائي 18.5 kW والقارنة الفكية والحاضنة (Lanterne)',
    frenchName: 'Moteur 18.5 kW Bride B35 + Accouplement à Mâchoires + Lanterne Conique',
    accent: '#3b82f6',
    cameraPreset: 'VANE_PUMP_CUTAWAY',
    roleArabic:
      'محرك بزعانف تبريد محورية وفلانشة أمامية B35، ينقل العزم عبر قارنة فكية معدنية بنجمة مطاطية حمراء (Accouplement à mâchoires) داخل حاضنة مخروطية (Lanterne) ذات فلانشة تثبيت ثنائية البراغي لمضخة الريش.',
    safetyNoteArabic:
      'يمكنك تفعيل زر «تفكيك/تجميع القارنة» لمعاينة المحرك والعمود والقارنة الفكية والحاضنة المخروطية والمضخة بنفس التصميم الهندسي الأصلي.',
  },
  {
    id: 'vane_pump',
    arabicTitle: 'مضخة الريش الرئيسية بأنبوبي السحب والدفع (Pompe à palettes)',
    frenchName: 'Pompe Hydraulique à Palettes (Bride Aspiration SAE 4-vis & Orifice Refoulement)',
    accent: '#0ea5e9',
    cameraPreset: 'VANE_PUMP_CUTAWAY',
    roleArabic:
      'مضخة ريش بخرطوشة مربعة وغطاء خلفي مثبت بـ 4 براغي CHC: يدخلها أنبوب السحب الأوفقي من الخزان عبر فانة SFERALOCK إلى فلانشة السحب الجانبية (4 براغي)، ويخرج من أعلاها أنبوب الدفع الرأسي عالي الضغط نحو صمام الأمان والقارورة والبلوك.',
    safetyNoteArabic:
      'حسّاسة جداً للجفاف والتكهّف (Cavitation): دقيقة واحدة من التشغيل بدون زيت أو بوجود فقاعات هواء تكفي لخدش حلقة الكامة (Came) وإتلاف الريش.',
  },
  {
    id: 'pressure_relief_valve',
    arabicTitle: 'صمام الأمان العام للضغط (Limiteur de pression général)',
    frenchName: 'Limiteur de Pression Principal (160–200 Bar)',
    accent: '#f59e0b',
    cameraPreset: 'VANE_PUMP_CUTAWAY',
    roleArabic:
      'مركب على خط الدفع الخارج من أعلى المضخة؛ يُضبط عند الحد الأقصى (185 Bar) ليحمي الأنابيب والمضخة والمحرك بتصريف الزيت الزائد عبر أنبوب راجع متعامد 90° إلى الخزان.',
    safetyNoteArabic:
      'عدم العبث بمسمار الضبط بدون مانومتر معاير؛ انسداده يرفع الضغط للحد المدمّر.',
  },
  {
    id: 'suction_ball_valve',
    arabicTitle: 'فانة السحب SFERALOCK بحامل أحمر وقاطع SOLDO Fin de course',
    frenchName: 'Robinet SFERALOCK + Support Rouge en C + Boîtier SOLDO SB01200-2 (OPEN/CLOSED)',
    accent: '#22c55e',
    cameraPreset: 'SUCTION_INTERLOCK',
    roleArabic:
      'صمام كروي سداسي الأطراف مركب على أنبوب السحب بين الخزان وفلانشة المضخة، بذراع أزرق SFERALOCK وحامل فولاذي أحمر على شكل حرف C يحمل علبة قاطع SOLDO السوداء المزودة بمدخلي كابل وقبة علوية شفافة دوارة (أخضر OPEN / أحمر CLOSED).',
    safetyNoteArabic:
      'إنترلوك حماية إجباري: بمجرد تحريك ذراع الفانة، تدور الأسطوانة داخل القبة الشفافة من OPEN الأخضر إلى CLOSED الأحمر ويفصل قاطع Fin de course المحرك 18.5 kW فوراً!',
  },
  {
    id: 'oil_tank_sg127',
    arabicTitle: 'خزان الزيت ومؤشر SG-127 المدمج بسوندة حرارة وكونتكت NO→NC',
    frenchName: 'Réservoir HM 46 + Indicateur SG-127 + Sonde Température + Contact Niveau NO→NC',
    accent: '#eab308',
    cameraPreset: 'TANK_COOLER_BLEED',
    roleArabic:
      'مؤشر SG-127 الأصلي بإطاره الأسود المستطيل والبرغيين السداسيين الكروم وتدريج °C/°F المزدوج وأنبوب الحرارة الزجاجي المركزي، مدمج معه في الخلف سوندة حرارة كهربائية (PT100) وحساس مستوى ذو تماس NO (مفتوح في الوضع الطبيعي) يتحول فوراً إلى NC (مغلق) عند نزول النيفو تحت 35% لقطع المحرك.',
    safetyNoteArabic:
      'تجاوز 60°C يرقّق لزوجة زيت HM 46 فيتسرّب داخلياً داخل الفيرانات والصمامات، وتنخفض سرعة الحقن وقوة القفل وتحترق الجوانات.',
  },
  {
    id: 'oil_cooler_clogging',
    arabicTitle: 'رادياتير الزيت (أنابيب زيت وماء) وفلتر بكيس مطاطي وFin de course داخلي',
    frenchName: 'Radiateur Eau/Huile (In/Out) & Filtre à Vessie Interne + Fin de Course Mécanique',
    accent: '#06b6d4',
    cameraPreset: 'TANK_COOLER_BLEED',
    roleArabic:
      'رادياتير تبريد الزيت بحزمة أنابيب نحاسية داخلية ومسار واضح لأنبوبي دخول وخروج الزيت الساخن/المبرّد وأنبوبي دخول وخروج ماء التبريد. وبجانبه الفلتر الميكانيكي الذي يحتوي بداخله على كيس/أنبوب مطاطي ينتفخ وينفتح عند اختناق الفلتر ليضغط مباشرة على قاطع Fin de course داخل رأس الفلتر نفسه.',
    safetyNoteArabic:
      'عند اختناق الفلتر (Colmatage) يرتفع الضغط قبل الخرطوشة فينفتح الأنبوب المطاطي الداخلي ويفعّل Fin de course الداخلي (NO→NC)، بينما عند التكهّف يمر مستحلب الهواء دون انتفاخ الكيس المطاطي.',
  },
  {
    id: 'cylinder_air_bleeder',
    arabicTitle: 'صمام تنفيس الهواء من الفيرانات (Purgeur d’air)',
    frenchName: 'Vis de Purge d’Air sur Sommets des Vérins Hydrauliques',
    accent: '#fb923c',
    cameraPreset: 'TANK_COOLER_BLEED',
    roleArabic:
      'يُثبّت في أعلى نقطة من فيران الغلق وفيرانات الحقن لطرد الهواء المحبوس بعد تغيير زيت أو فك خرطوم، لأن الهواء القابل للانضغاط يسبب ارتعاش الحركة (Broutage).',
    safetyNoteArabic:
      'يُفتح برفق بضغط منخفض حتى يتوقف صوت الفحيح ويخرج زيت صافٍ خالٍ من الفقاعات.',
  },
];

export function findHydraulicCentralPartById(
  id: HydraulicCentralPartId | null | undefined,
): HydraulicCentralPartSpec | undefined {
  if (!id) return undefined;
  return HYDRAULIC_CENTRAL_PARTS.find((p) => p.id === id);
}

export const INITIAL_HYDRAULIC_CENTRAL_STATE: HydraulicCentralState = {
  motorRunning: true,
  motorExplodedView: false,
  suctionValveOpenPct: 100,
  pumpCutaway: true,
  accumCutaway: true,
  tankCutaway: true,
  n2PrechargeBar: 90,
  rupturedBladderFault: false,
  accumSafetyPurged: false,
  oilTempC: 46,
  coolerWaterOn: true,
  oilLevelPct: 86,
  cavitationDemoFault: false,
  filterCloggedFault: false,
  airInCylindersFault: false,
  demandMode: 'IDLE',
  pumpShaftAngleRad: 0,
  pumpFlowLpm: 68,
  accumDischargeLpm: 0,
  systemPressureBar: 145,
  accumGasVolumePct: 62,
  accumBladderIndentationPct: 48,
  filterDeltaPBar: 0.45,
  filterBladderInflationPct: 14,
  filterInternalLimitSwitch: 'NO',
  floatContactState: 'NO',
  tempProbeResistanceOhm: 117.7,
  coolerOilInTempC: 51,
  coolerOilOutTempC: 45,
  coolerWaterInTempC: 18,
  coolerWaterOutTempC: 24,
  internalLeakagePct: 2,
  testCylinderStroke: 0.25,
  testCylinderVelocityFactor: 1,
  suctionValveSwitchTripped: false,
  lowLevelFloatTripped: false,
  cavitationActive: false,
  filterCloggedTripped: false,
  highTempWarning: false,
  motorLockedOutReasonAr: null,
  statusArabic:
    'المضخة تدور بانتظام · كيس الآزوت منكمش للداخل تحت ضغط الشحن (145 Bar) · كونتكت المستوى NO سليم · الحرارة 46°C',
};

function moveToward(cur: number, target: number, step: number): number {
  if (Math.abs(target - cur) <= step) return target;
  return cur + Math.sign(target - cur) * step;
}

/**
 * Pure deterministic physics step for the hydraulic power pack, horizontal N2
 * bladder accumulator (inward bladder indentation under P0*V0 = P*V^n), SFERALOCK
 * suction ball-valve SOLDO Fin de course motor interlock, SG-127 integrated
 * temperature probe + NO->NC float contact, water/oil radiator thermal circuit,
 * mechanical filter internal rubber bladder + internal Fin de course, and cylinder air bleeder.
 */
export function stepHydraulicCentral(
  prev: HydraulicCentralState,
  dtRaw: number,
): HydraulicCentralState {
  const C = HYDRAULIC_CENTRAL_CONSTANTS;
  const dt = Math.max(0.001, Math.min(dtRaw, 0.1));
  const next: HydraulicCentralState = { ...prev };

  // 1. Hard Electrical Interlocks:
  //    (A) Suction valve SOLDO Fin de course (< 95% open locks out motor)
  //    (B) Tank level contact integrated with SG-127: Normally Open (NO) when oil >= 35%,
  //        switches to Closed (NC) when oil level drops below 35%!
  const suctionTripped = prev.suctionValveOpenPct < C.suctionSwitchMinOpenPct;
  const levelBelowCutoff = prev.oilLevelPct < C.floatCutoffLevelPct;
  next.floatContactState = levelBelowCutoff ? 'NC' : 'NO';

  const floatTripped = !prev.cavitationDemoFault && levelBelowCutoff;
  next.suctionValveSwitchTripped = suctionTripped;
  next.lowLevelFloatTripped = floatTripped;

  if (suctionTripped) {
    next.motorRunning = false;
    next.motorLockedOutReasonAr =
      'إنترلوك Fin de course فانة السحب (SOLDO): الصمام غير مفتوح 100% — فصل المحرك 18.5 kW لحماية الريش!';
  } else if (floatTripped) {
    next.motorRunning = false;
    next.motorLockedOutReasonAr =
      'إنترلوك حساس نيفو الخزان: تحوّل الكونتكت من NO إلى NC عند نزول الزيت تحت 35% — فصل المحرك لمنع التكهّف!';
  } else {
    next.motorLockedOutReasonAr = null;
  }

  // 2. Cavitation check (low oil level when float contact is bypassed, OR suction cavitation demo)
  const effectiveOilLevel = prev.cavitationDemoFault
    ? Math.min(prev.oilLevelPct, 28)
    : prev.oilLevelPct;
  next.cavitationActive =
    next.motorRunning && (prev.cavitationDemoFault || effectiveOilLevel < 35);

  // 3. Oil Temperature Thermal Balance, Integrated Sonde PT100 & Water/Oil Radiator (IN/OUT)
  let heatInputRate = next.motorRunning ? 1.8 : -0.8;
  if (next.demandMode === 'INJECT_BURST') heatInputRate += 1.5;
  if (next.cavitationActive) heatInputRate += 1.6;
  const coolingRate = prev.coolerWaterOn && prev.oilTempC > 38 ? 2.4 : 0.35;
  const targetAmbient = prev.coolerWaterOn ? 46 : 68;
  const tempDrift =
    Math.abs(heatInputRate - coolingRate) *
    0.15 *
    Math.sign(targetAmbient - prev.oilTempC);
  next.oilTempC = Math.max(25, Math.min(82, prev.oilTempC + tempDrift * dt));

  // PT100 Sonde integrated with SG-127: R(T) = 100 * (1 + 0.00385 * T) Ohms
  next.tempProbeResistanceOhm = Number(
    (100 * (1 + 0.00385 * next.oilTempC)).toFixed(1),
  );

  // Radiator (Échangeur thermique eau/huile) inlet/outlet temperatures
  next.coolerOilInTempC = Math.round(next.oilTempC + (next.motorRunning ? 5 : 1));
  next.coolerOilOutTempC = Math.round(
    prev.coolerWaterOn
      ? Math.max(28, next.coolerOilInTempC - 6)
      : next.coolerOilInTempC - 1,
  );
  next.coolerWaterInTempC = 18;
  next.coolerWaterOutTempC = prev.coolerWaterOn
    ? Math.round(18 + Math.max(2, (next.coolerOilInTempC - 24) * 0.22))
    : 20;

  next.highTempWarning = next.oilTempC >= C.highTempWarnC;
  const overTemp = Math.max(0, next.oilTempC - C.idealTempMaxC);
  next.internalLeakagePct = Math.round(
    Math.min(34, 2 + overTemp * 1.15 + (prev.rupturedBladderFault ? 6 : 0)),
  );

  // 4. Vane Pump Shaft Spin & Flow Output (L/min)
  const cavFlowLoss = next.cavitationActive ? 0.58 : 1.0;
  const leakLoss = 1 - next.internalLeakagePct / 100;
  const targetPumpFlow = next.motorRunning
    ? Math.round(C.nominalPumpFlowLpm * cavFlowLoss * leakLoss)
    : 0;
  next.pumpFlowLpm = moveToward(prev.pumpFlowLpm, targetPumpFlow, dt * 160);

  if (next.motorRunning) {
    next.pumpShaftAngleRad =
      (prev.pumpShaftAngleRad + dt * 14.5) % (Math.PI * 200);
  }

  // 5. Mechanical Filter with Internal Rubber Bladder/Tube + Internal Fin de course
  //    When the filter cartridge chokes (Colmatage), back-pressure inflates the internal
  //    rubber tube inside the filter housing, physically depressing the internal Fin de course!
  if (!next.motorRunning) {
    next.filterDeltaPBar = 0;
  } else if (prev.filterCloggedFault) {
    next.filterDeltaPBar = 3.2;
  } else if (next.cavitationActive) {
    next.filterDeltaPBar = 0.22; // Air emulsion passes without inflating the filter's rubber bladder!
  } else {
    next.filterDeltaPBar = Number(
      (0.42 + (next.pumpFlowLpm / 68) * 0.15).toFixed(2),
    );
  }
  next.filterBladderInflationPct = Math.max(
    0,
    Math.min(100, Math.round((next.filterDeltaPBar / 3.2) * 100)),
  );
  next.filterCloggedTripped = next.filterDeltaPBar >= C.cloggingTripDeltaPBar;
  next.filterInternalLimitSwitch = next.filterCloggedTripped ? 'NC' : 'NO';

  // 6. Horizontal Blue N2 Accumulator Physics (Inward Bladder Indentation P0*V0 -> P1*V1 -> P2*V2)
  const effectivePrecharge = prev.rupturedBladderFault
    ? 0
    : Math.max(15, prev.n2PrechargeBar);

  let targetPressureBar = 18;
  let targetAccumBurstLpm = 0;

  if (prev.accumSafetyPurged) {
    targetPressureBar = next.motorRunning ? 22 : 0;
    targetAccumBurstLpm = 0;
  } else if (!next.motorRunning) {
    targetPressureBar = prev.rupturedBladderFault
      ? 0
      : Math.max(0, prev.systemPressureBar - dt * 6);
    targetAccumBurstLpm = 0;
  } else {
    const leakPenaltyBar = Math.max(0, next.internalLeakagePct - 5) * 1.1;
    const cavPenaltyBar = next.cavitationActive ? 38 : 0;

    if (prev.demandMode === 'COOLING_CHARGE' || prev.demandMode === 'IDLE') {
      targetPressureBar = Math.max(
        45,
        Math.min(
          C.reliefValveLimitBar,
          165 - leakPenaltyBar - cavPenaltyBar,
        ),
      );
      targetAccumBurstLpm = 0;
    } else if (prev.demandMode === 'CLAMP_FAST') {
      const n2BoostReady =
        !prev.rupturedBladderFault && effectivePrecharge >= 55;
      targetAccumBurstLpm = n2BoostReady
        ? 95
        : Math.round(effectivePrecharge * 0.45);
      targetPressureBar = Math.max(
        55,
        (n2BoostReady ? 142 : 84) - leakPenaltyBar - cavPenaltyBar,
      );
    } else {
      const n2Health = prev.rupturedBladderFault
        ? 0
        : Math.min(1, effectivePrecharge / C.nominalPrechargeBar);
      targetAccumBurstLpm = Math.round(135 * n2Health);
      targetPressureBar = Math.max(
        50,
        Math.round(
          158 * (0.58 + 0.42 * n2Health) - leakPenaltyBar - cavPenaltyBar,
        ),
      );
    }
  }

  next.systemPressureBar = Math.round(
    moveToward(prev.systemPressureBar, targetPressureBar, dt * 110),
  );
  next.accumDischargeLpm = Math.round(
    moveToward(prev.accumDischargeLpm, targetAccumBurstLpm, dt * 180),
  );

  // Polytropic bladder volume ratio V/V0 & true inward concave indentation %
  if (prev.rupturedBladderFault) {
    next.accumGasVolumePct = 12;
    next.accumBladderIndentationPct = 88;
  } else if (
    prev.accumSafetyPurged ||
    next.systemPressureBar <= effectivePrecharge
  ) {
    next.accumGasVolumePct = 100;
    next.accumBladderIndentationPct = 0;
  } else {
    const ratio = effectivePrecharge / Math.max(1, next.systemPressureBar);
    const vPct = Math.round(Math.pow(ratio, 0.8) * 100);
    next.accumGasVolumePct = Math.max(20, Math.min(98, vPct));
    // Inward concave folding depth increases smoothly as gas volume decreases from 100% down to 20%
    next.accumBladderIndentationPct = Math.round(
      Math.min(82, ((100 - next.accumGasVolumePct) / 80) * 82),
    );
  }

  // 7. Test Hydraulic Cylinder Stroke + Air Bleeder (`Broutage`) Physics
  const activeMotion =
    next.motorRunning &&
    (prev.demandMode === 'CLAMP_FAST' || prev.demandMode === 'INJECT_BURST');
  if (activeMotion) {
    const baseSpeed = prev.demandMode === 'INJECT_BURST' ? 0.65 : 0.45;
    const boostFactor =
      (next.pumpFlowLpm + next.accumDischargeLpm) /
      (C.nominalPumpFlowLpm + 80);
    const osc = prev.airInCylindersFault
      ? 0.25 + 1.45 * Math.max(0, Math.sin(next.pumpShaftAngleRad * 1.4))
      : 1.0;
    next.testCylinderVelocityFactor = Number(osc.toFixed(2));
    next.testCylinderStroke =
      (prev.testCylinderStroke +
        dt * baseSpeed * Math.max(0.35, boostFactor) * osc) %
      1;
  } else {
    next.testCylinderVelocityFactor = prev.airInCylindersFault ? 0.3 : 1.0;
  }

  // 8. Clear Priority Arabic Status
  if (next.motorLockedOutReasonAr) {
    next.statusArabic = next.motorLockedOutReasonAr;
  } else if (prev.accumSafetyPurged) {
    next.statusArabic =
      'صمام تفريغ القارورة Purge مفتوح: ضغط القارورة مفرّغ (0 Bar) والكيس ممدد P0/V0 وآمن للصيانة';
  } else if (prev.rupturedBladderFault) {
    next.statusArabic =
      'عطل تمزق كيس الآزوت (Vessie déchirée): انطواء الكيس وفقدان شحنة N2 وضعف شديد في سرعة الحقن!';
  } else if (next.cavitationActive) {
    next.statusArabic =
      'تحذير تكهّف خطير (Cavitation): فقاعات هواء بالزيت — الكيس المطاطي داخل الفلتر لا ينتفخ لأن مستحلب الهواء يمر بلا ضغط!';
  } else if (next.filterCloggedTripped) {
    next.statusArabic =
      'اختناق الفلتر (Colmatage): انتفاخ الكيس/الأنبوب المطاطي داخل الفلتر وتفعيل قاطع Fin de course الداخلي (NC)!';
  } else if (next.highTempWarning) {
    next.statusArabic = `تحذير سوندة حرارة SG-127 (${Math.round(next.oilTempC)}°C > 60°C · ${next.tempProbeResistanceOhm}Ω): انخفاض اللزوجة وتسرّب داخلي ${next.internalLeakagePct}%!`;
  } else if (prev.airInCylindersFault) {
    next.statusArabic =
      'هواء محبوس داخل الفيرانات: حركة متقطعة (Broutage) — افتح Purgeur d’air العلوي لتنفيس الهواء!';
  } else if (prev.demandMode === 'INJECT_BURST') {
    next.statusArabic = `تفريغ قارورة الآزوت لحقن فائق السرعة (${next.pumpFlowLpm} + ${next.accumDischargeLpm} = ${next.pumpFlowLpm + next.accumDischargeLpm} L/min)`;
  } else if (prev.demandMode === 'CLAMP_FAST') {
    next.statusArabic = `إغلاق سريع مدعوم بقارورة الآزوت (${next.accumDischargeLpm} L/min) مع امتصاص الصدمات`;
  } else {
    next.statusArabic = `شحن مستقر لقارورة الآزوت (${next.systemPressureBar} Bar · انكماش الكيس للداخل ${next.accumBladderIndentationPct}%) · كونتكت النيفو ${next.floatContactState} · الزيت ${Math.round(next.oilTempC)}°C`;
  }

  return next;
}
