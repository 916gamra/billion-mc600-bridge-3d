/**
 * Pure deterministic physics, safety interlocks, hydraulic circuit state machine,
 * fault simulation, and reference asset catalog for the BILLION H 485/140
 * Hydraulic Power Pack:
 *  - Reservoir HM 46 (Crépine, SG-127, PT100 Sonde, NO->NC Float Contact)
 *  - SFERALOCK Suction Ball Valve + SOLDO Fin de course
 *  - 18.5 kW Electric Motor + Jaw Coupling + Lanterne + Vane Pump
 *  - Bloc de pompe: Limiteur de pression général, Clapet anti-retour,
 *    Filtre haute pression (HP), Électrovanne de mise à vide + Pressostat
 *  - Té de dérivation (P) ->
 *      (A) Bloc de sécurité d'accumulateur (Vanne d'isolement, Vanne de purge,
 *          Soupape de sécurité plombée, Manomètre) + Horizontal Blue N2 Accumulator
 *      (B) Bloc des distributeurs (P, T, A, B + Sliding Tiroir + 24V Bobines) ->
 *          Actuator Cylinder (w/ Purgeur d'air) -> Return Line T ->
 *          Water/Oil Radiator -> Return Filter (Rubber Bladder + Internal FC) -> Tank
 */

export type HydraulicCentralPartId =
  | 'n2_accumulator'
  | 'accum_bladder'
  | 'accum_safety_block'
  | 'electric_motor_coupling'
  | 'vane_pump'
  | 'pump_valve_block'
  | 'pressure_relief_valve'
  | 'suction_ball_valve'
  | 'distributor_block'
  | 'oil_tank_sg127'
  | 'oil_cooler_clogging'
  | 'cylinder_air_bleeder';

export type HydraulicCentralCameraPresetId =
  | 'ISOMETRIC'
  | 'ACCUMULATOR_CUTAWAY'
  | 'VANE_PUMP_CUTAWAY'
  | 'BLOC_POMPE_DISTRIB'
  | 'SUCTION_INTERLOCK'
  | 'TANK_COOLER_BLEED';

export type HydraulicDemandMode =
  | 'IDLE'
  | 'CLAMP_FAST'
  | 'INJECT_BURST'
  | 'COOLING_CHARGE';

export type HydraulicCircuitPhase =
  | 'STOPPED'
  | 'CHARGING'
  | 'UNLOADED'
  | 'ATTACK'
  | 'PURGED'
  | 'RELIEF_DUMP';

export interface HydraulicCentralState {
  motorRunning: boolean;
  /** Toggles between assembled and exploded CAD view of Motor + Jaw Coupling + Lanterne + Vane Pump */
  motorExplodedView: boolean;
  /** Suction ball valve opening percentage (0..100). <95% trips Fin de course motor lockout! */
  suctionValveOpenPct: number;
  /** Cutaway reveals internal rotating rotor, vanes, Clapet anti-retour & Distributor Tiroir spool */
  pumpCutaway: boolean;
  /** Cutaway reveals internal inward-indenting black N2 Vessie, red oil volume & anti-extrusion poppet */
  accumCutaway: boolean;
  /** Cutaway reveals submerged crépine, NO->NC float contact, integrated sonde, radiator tubes & filter internal rubber bladder */
  tankCutaway: boolean;
  /** Nitrogen pre-charge pressure P0 in Bar (nominal 90 Bar; <55 Bar causes sluggish burst) */
  n2PrechargeBar: number;
  /** Pressostat target charge pressure in Bar (nominal 158 Bar; triggers Électrovanne de mise à vide) */
  pressostatSetpointBar: number;
  /** Fault: ruptured rubber Vessie leaks N2 out / fills gas bag with oil */
  rupturedBladderFault: boolean;
  /** Bloc de sécurité: Vanne d'isolement closed -> isolates Accumulator from P bus while holding trapped pressure */
  accumIsolated: boolean;
  /** Bloc de sécurité: Vanne de purge / décharge open -> safely dumps Accumulator oil to Tank T (0 Bar) */
  accumSafetyPurged: boolean;
  /** Fault: blocked downstream passage forces Limiteur de pression général to dump pump flow to Tank T at 185 Bar */
  circuitBlockedFault: boolean;
  /** Fault: choked Filtre haute pression after Clapet anti-retour raises pump back-pressure & restricts flow */
  hpFilterCloggedFault: boolean;
  /** Hydraulic oil temperature °C (40–55°C ideal; >60°C reduces viscosity -> internal leaks) */
  oilTempC: number;
  /** Water cooling valve to Radiateur / Échangeur eau/huile */
  coolerWaterOn: boolean;
  /** Oil level % in HM 46 tank (NO contact becomes NC <35% unless float bypass cavitation test active) */
  oilLevelPct: number;
  /** Simulates bypassed float / low oil causing suction air-emulsion cavitation (filter bladder fooled!) */
  cavitationDemoFault: boolean;
  /** Simulates choked return filter element: internal rubber tube inflates and trips internal Fin de course */
  filterCloggedFault: boolean;
  /** Trapped air inside clamp/injection cylinders causing jerky Broutage until bled */
  airInCylindersFault: boolean;
  /** Active machine cycle hydraulic demand */
  demandMode: HydraulicDemandMode;

  /** Live computed outputs */
  circuitPhase: HydraulicCircuitPhase;
  pumpShaftAngleRad: number;
  pumpFlowLpm: number;
  accumDischargeLpm: number;
  /** Pressure BEFORE Clapet anti-retour (drops to ~6 Bar during Mise à vide, 0 Bar when stopped) */
  pumpHeaderPressureBar: number;
  /** Pressure on downstream P bus feeding Bloc des distributeurs */
  systemPressureBar: number;
  /** Pressure trapped inside Accumulator (held by Clapet anti-retour or Vanne d'isolement until purged) */
  accumPressureBar: number;
  /** Clapet anti-retour one-way check valve open (true) or snapped closed (false) */
  checkValveOpen: boolean;
  /** Électrovanne de mise à vide energized by Pressostat (unloads pump to Tank at ~6 Bar) */
  unloadingValveOpen: boolean;
  /** Pressostat hysteresis switch active (target charge pressure reached) */
  pressostatTripped: boolean;
  /** Limiteur de pression général open dumping overpressure to Tank T */
  reliefValveDumping: boolean;
  /** Soupape de sécurité plombée on Accumulator open (> 192 Bar) */
  accumSafetyReliefOpen: boolean;
  /** High-pressure filter ΔP after Clapet anti-retour */
  hpFilterDeltaPBar: number;
  /** Normalized sliding Tiroir spool position inside Distributor (-1..+1; 0 = neutral center blocked) */
  distributorSpoolPos: number;
  /** Instantaneous N2 bladder volume % of total shell (100% at P0/V0, ~45% at P2/V2) */
  accumGasVolumePct: number;
  /** Inward concave folding/indentation % of the N2 rubber bladder (0% at V0, up to 82% at P2/V2) */
  accumBladderIndentationPct: number;
  /** Simulated return filter differential pressure ΔP in Bar */
  filterDeltaPBar: number;
  /** Mechanical inflation/opening % of the rubber tube/bladder inside the return filter (0..100%) */
  filterBladderInflationPct: number;
  /** Mechanical Fin de course inside the return filter body actuated by the internal expanding rubber bladder */
  filterInternalLimitSwitch: 'NO' | 'NC';
  /** Spring-loaded By-pass valve (Clapet de dérivation) opens at high ΔP so rubber sleeve never bursts */
  filterBypassOpen: boolean;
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
  nominalPressostatBar: 158,
  pressostatHysteresisBar: 22,
  unloadedIdlePressureBar: 6,
  minOperatingPressureBar: 110,
  maxWorkingPressureBar: 175,
  reliefValveLimitBar: 185,
  accumSafetyReliefBar: 192,
  suctionSwitchMinOpenPct: 95,
  floatCutoffLevelPct: 35,
  idealTempMinC: 40,
  idealTempMaxC: 55,
  highTempWarnC: 60,
  cloggingTripDeltaPBar: 2.5,
  filterBypassOpenDeltaPBar: 3.0,
} as const;

export interface HydraulicCentralReferenceAsset {
  id: string;
  title: string;
  subtitle: string;
  path: string | null;
}

export const HYDRAULIC_CENTRAL_REFERENCE_ASSETS: readonly HydraulicCentralReferenceAsset[] = [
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
    title: 'قارورة الآزوت الزرقاء ومقطعها (Accumulateur 350 bar · 6 L)',
    subtitle: 'الغلاف الفولاذي الأزرق وصمام نفخ غاز N2 العلوي مع الكيس المطاطي الأسود وصمام الخروج',
    path: '/assets/aistudio/hyd_ref_accum_blue_ext.jpg',
  },
  {
    id: 'ref_accum_p0_p1_p2',
    title: 'انكماش الكيس المطاطي للداخل P0/V0 → P1/V1 → P2/V2',
    subtitle: 'انطواء وانكماش كيس الآزوت للداخل بتجاويف مقعرة تحت ضغط الزيت (Faure Technologies)',
    path: '/assets/aistudio/hyd_ref_accum_p0_p1_p2.jpg',
  },
  {
    id: 'ref_accum_cutaway_vessie',
    title: 'تفاصيل أجزاء قارورة الآزوت وصمام Anti-extrusion (مقطع مرقّم 1–8)',
    subtitle: 'تجميع الـ Vessie المطاطية السوداء وصمام غاز N2 وصمام منع الانبثاق السفلي',
    path: '/assets/aistudio/hyd_ref_accum_cutaway.jpg',
  },
  {
    id: 'ref_vane_pump_ext',
    title: 'مضخة الريش الهيدروليكية ومقطعها الهندسي (Pompe à palettes PV2R1)',
    subtitle: 'جسم الزهر بـ 4 براغي CHC + منافذ السحب والدفع + المقطع الطولي والعرضي Section X-X/Y-Y',
    path: '/assets/aistudio/hyd_ref_vane_pump_ext.jpg',
  },
  {
    id: 'ref_vane_pump_schematic',
    title: 'مبدأ عمل مضخة الريش (Rotor excentré · Palettes · Came)',
    subtitle: 'اللامركزية وتمدد حجم السحب (Aspiration) ثم الانضغاط عند الطرد (Refoulement)',
    path: '/assets/aistudio/hyd_ref_vane_pump_schematic.jpg',
  },
  {
    id: 'ref_vane_pump_cutaway',
    title: 'مقطع مضخة الريش (سحب أزرق Inlet / ضغط أحمر Outlet)',
    subtitle: 'حلقة الكامة الإهليلجية وغرف السحب المنخفض الضغط مقابل غرف الدفع عالي الضغط',
    path: '/assets/aistudio/hyd_ref_vane_pump_cutaway.jpg',
  },
  {
    id: 'ref_motor_bell_real',
    title: 'المجموعة المجمّعة الحقيقية: محرك + Lanterne مخروطية + مضخة',
    subtitle: 'وحدة ضخ صناعية متكاملة بفلانشة B35 وعلبة توصيل علوية وبراغي التثبيت',
    path: '/assets/aistudio/hyd_ref_motor_bell_real.jpg',
  },
  {
    id: 'ref_ball_valve_blue',
    title: 'فانة السحب الكروية بذراع أزرق (Robinet à boisseau sphérique)',
    subtitle: 'صمام عزل خط السحب قبل المضخة لحمايتها عند الصيانة وتبديل الفلاتر',
    path: '/assets/aistudio/hyd_ref_ball_valve_blue.jpg',
  },
  {
    id: 'ref_oil_cooler_cutaway',
    title: 'رادياتير الزيت/الماء (مقطع حزمة الأنابيب النحاسية والحواجز Baffles)',
    subtitle: 'المبادل الحراري الأنبوبي الداخلي: عبور الزيت حول الأنابيب النحاسية المبردة بالماء',
    path: '/assets/aistudio/hyd_ref_oil_cooler_cutaway.jpg',
  },
  {
    id: 'ref_oil_cooler_ext',
    title: 'رادياتير التبريد الصناعي (خط الرجوع T · منافذ الزيت والماء)',
    subtitle: 'الأسطوانة الخضراء بحوامل U-brackets ومنافذ الزيت العلوية ومنافذ الماء الجانبية',
    path: '/assets/aistudio/hyd_ref_oil_cooler_ext.jpg',
  },
  {
    id: 'ref_return_filter_visual',
    title: 'فلتر خط الرجوع بمؤشر اختناق بصري أخضر/أحمر (Filtre de retour)',
    subtitle: 'رأس ألومنيوم مدمج بمؤشر ضغط بصري يكشف اختناق الخرطوشة فورياً',
    path: '/assets/aistudio/hyd_ref_return_filter_visual.jpg',
  },
  {
    id: 'ref_return_filter_bypass',
    title: 'مجموعة فلترة IKRON مزدوجة بمؤشر 5 bar وصمام By-pass مدمج',
    subtitle: 'مانوميتر ومؤشر اختناق كهربائي/بصري مع صمام تجاوز لحماية الدائرة من الانفجار',
    path: '/assets/aistudio/hyd_ref_return_filter_bypass.jpg',
  },
  {
    id: 'ref_distrib_4we_hislo',
    title: 'الموزع التوجيهي الأزرق ببوبينة واحدة (4WE6D61/CG24N9 · HISLO)',
    subtitle: 'جسم أزرق بـ 4 براغي + لوحة الرمز الهيدروليكي + كمّ ألومنيوم لبوبينة واحدة + مقبس DIN شفاف وصامولة يدوية سوداء',
    path: '/assets/aistudio/hyd_ref_distrib_4we_hislo.jpg',
  },
  {
    id: 'ref_distrib_subplate',
    title: 'الموزع مركّب على قاعدة Embase المعدنية بمنافذ P · A · B · T',
    subtitle: 'الموزع الأزرق ببوبينة واحدة يميناً وغطاء نابض الإرجاع يساراً فوق كتلة التوزيع المعدنية',
    path: '/assets/aistudio/hyd_ref_distrib_subplate.jpg',
  },
  {
    id: 'ref_distrib_poocca',
    title: 'الموزع 4WE 10D3X ببوبينة واحدة ومقبس DIN موصول الأسلاك',
    subtitle: 'لوحة P·A·B·T والرمز المطبوع + مقبس شفاف بجوان برتقالي وأسلاك 24V DC + صامولة تثبيت البوبينة',
    path: '/assets/aistudio/hyd_ref_distrib_poocca.jpg',
  },
  {
    id: 'ref_distrib_symbol_pabt',
    title: 'مخطط الموزع SWH-G02 بمنافذ P·T·A·B وبوبينة واحدة (b) ونابض إرجاع',
    subtitle: 'الرمز القياسي ISO 1219: نابض الإرجاع يساراً + بوبينة واحدة يميناً + توجيه التدفق بين P وT وA وB',
    path: '/assets/aistudio/hyd_ref_distrib_symbol_pabt.jpg',
  },
];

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
      'قارورة فولاذية زرقاء طويلة موضوعة أفقياً خلف الآلة. تخزّن طاقة الزيت المضغوط عبر ضغط غاز الآزوت (N2) لتوفير تدفق فوري خارق وقت الحقن والغلق السريع مع امتصاص الصدمات الهيدروليكية (Coups de bélier).',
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
      'يفصل الكيس المطاطي الأسود غاز الآزوت عن الزيت. عند دخول الزيت المضغوط عبر كتلة الأمان (P1/V1 → P2/V2) ينكمش الكيس وينطوي للداخل بتجاويف مقعرة حقيقية، بينما يمنع صمام Anti-extrusion انبثاق الكيس عند مخرج القارورة.',
    safetyNoteArabic:
      'إذا تراجعت سرعة الحقن فجأة وارتجف مقياس الضغط نحو الصفر، فهذا يدل غالباً على نقص ضغط شحن الآزوت P0 أو تمزق الكيس الداخلي.',
  },
  {
    id: 'accum_safety_block',
    arabicTitle: 'كتلة أمان القارورة (عزل + Purge + صمام Plombé)',
    frenchName: 'Bloc de Sécurité (Vanne d’isolement + Purge + Soupape Plombée + Manomètre)',
    accent: '#ef4444',
    cameraPreset: 'ACCUMULATOR_CUTAWAY',
    roleArabic:
      'تركّب في مدخل قارورة الآزوت وتضم العناصر الثلاثة الحقيقية: (1) الفانة الرئيسية للعزل (Vanne d’isolement)، (2) روبينيت التفريغ (Vanne de purge) لإرجاع الزيت للخزان T وتصفير المانوميتر، (3) صمام الأمان المختوم بالرصاص (Soupape de sécurité plombée) لحماية القارورة من فرط الضغط والحرارة.',
    safetyNoteArabic:
      'إلزامي قبل أي صيانة: إغلاق Vanne d’isolement أو إيقاف المضخة ثم فتح Vanne de purge لإسقاط المانوميتر إلى 0 Bar! يُمنع فك ختم الـ Plombage لصمام الأمان.',
  },
  {
    id: 'electric_motor_coupling',
    arabicTitle: 'المحرك الكهربائي 18.5 kW والقارنة الفكية والحاضنة (Lanterne)',
    frenchName: 'Moteur 18.5 kW Bride B35 + Accouplement à Mâchoires + Lanterne Conique',
    accent: '#3b82f6',
    cameraPreset: 'VANE_PUMP_CUTAWAY',
    roleArabic:
      'محرك بزعانف تبريد محورية وفلانشة أمامية B35، ينقل العزم عبر قارنة فكية معدنية بنجمة مطاطية حمراء (Accouplement à mâchoires) داخل حاضنة مخروطية (Lanterne) ذات فلانشة تثبيت لمضخة الريش.',
    safetyNoteArabic:
      'يمكنك تفعيل زر «تفكيك/تجميع القارنة» لمعاينة المحرك والعمود والقارنة الفكية والحاضنة المخروطية والمضخة بنفس التصميم الهندسي الأصلي.',
  },
  {
    id: 'vane_pump',
    arabicTitle: 'مضخة الريش الرئيسية بأنبوبي السحب والدفع (Pompe à palettes)',
    frenchName: 'Pompe Hydraulique à Palettes (Bride Aspiration SAE 4-vis & Orifice P)',
    accent: '#0ea5e9',
    cameraPreset: 'VANE_PUMP_CUTAWAY',
    roleArabic:
      'مضخة ريش بخرطوشة مربعة وغطاء خلفي مثبت بـ 4 براغي CHC: تسحب الزيت عبر فلانشة السحب الجانبية (بعد فانة SFERALOCK) وتدفعه من المنفذ العلوي مباشرة نحو كتلة المضخة (Bloc de pompe).',
    safetyNoteArabic:
      'حسّاسة جداً للجفاف والتكهّف (Cavitation): دقيقة واحدة من التشغيل بدون زيت أو بوجود فقاعات هواء تكفي لخدش حلقة الكامة (Came) وإتلاف الريش.',
  },
  {
    id: 'pump_valve_block',
    arabicTitle: 'كتلة المضخة (Clapet anti-retour + فلتر HP + تفريغ Mise à vide)',
    frenchName: 'Bloc de Pompe (Clapet Anti-Retour + Filtre HP + Électrovanne Mise à Vide + Pressostat)',
    accent: '#14b8a6',
    cameraPreset: 'BLOC_POMPE_DISTRIB',
    roleArabic:
      'قلب التحكم مباشرة بعد المضخة: يضم (1) Clapet anti-retour أحادي الاتجاه يحجز ضغط القارورة ويمنع رجوع الزيت للمضخة، (2) فلتر الضغط العالي (Filtre HP) لتنقية الزيت قبل البوبينات، (3) حساس Pressostat وبوبينة التفريغ (Électrovanne de mise à vide) التي تُريح المضخة نحو الخزان عند اكتمال الشحن (~6 Bar) بينما تبقى القارورة مشحونة بفضل الكلابيط!',
    safetyNoteArabic:
      'عطل الـ Clapet anti-retour يسبب رجوع زيت القارورة لتدوير المضخة بالعكس وفقدان الضغط فور تفريغ أو توقف المضخة.',
  },
  {
    id: 'pressure_relief_valve',
    arabicTitle: 'صمام الأمان العام للضغط (Limiteur de pression général)',
    frenchName: 'Limiteur de Pression Principal (160–185 Bar → T)',
    accent: '#f59e0b',
    cameraPreset: 'BLOC_POMPE_DISTRIB',
    roleArabic:
      'مركب على جانب Bloc de pompe؛ إذا وقع انسداد أو بلوكاج وارتفع الضغط فوق الحد المضبوط (185 Bar)، يفتح فوراً ويصرف الزيت الزائد عبر خط T للخزان لمنع انفجار الأنابيب.',
    safetyNoteArabic:
      'عدم العبث بمسمار الضبط بدون مانومتر معاير؛ انسداده يرفع الضغط للحد المدمّر ويسخن الزيت بسرعة.',
  },
  {
    id: 'suction_ball_valve',
    arabicTitle: 'فانة السحب SFERALOCK بحامل أحمر وقاطع SOLDO Fin de course',
    frenchName: 'Robinet SFERALOCK + Support Rouge en C + Boîtier SOLDO SB01200-2 (OPEN/CLOSED)',
    accent: '#22c55e',
    cameraPreset: 'SUCTION_INTERLOCK',
    roleArabic:
      'صمام كروي سداسي الأطراف مركب على أنبوب السحب بين الخزان وفلانشة المضخة، بذراع أزرق SFERALOCK وحامل أحمر على شكل C يحمل علبة قاطع SOLDO بقبة دوارة (أخضر OPEN / أحمر CLOSED).',
    safetyNoteArabic:
      'إنترلوك حماية إجباري: بمجرد تحريك ذراع الفانة عن OPEN يفصل قاطع Fin de course المحرك 18.5 kW فوراً لحماية المضخة من السحب الجاف!',
  },
  {
    id: 'distributor_block',
    arabicTitle: 'كتلة الموزع التوجيهي (P · T · A · B) ببوبينة واحدة + نابض إرجاع',
    frenchName: 'Bloc Distributeur 4WE 4/2 (Embase P, T, A, B · 1 Bobine 24V + Ressort)',
    accent: '#2563eb',
    cameraPreset: 'BLOC_POMPE_DISTRIB',
    roleArabic:
      'يتركّب الموزع الأزرق 4WE بـ 4 براغي فوق قاعدة التوزيع المعدنية (Embase) ذات المنافذ P وT وA وB. يضمّ بوبينة كهربائية واحدة 24V فقط مع مقبس DIN شفاف وصامولة مسنّنة على اليمين، مقابل غطاء نابض الإرجاع السداسي (Ressort de rappel) على اليسار: عند تغذية البوبينة ينزاح الـ Tiroir ليضغط النابض ويمرر الزيت (P→A، B→T)، وعند فصلها يُرجع النابض الـ Tiroir فوراً.',
    safetyNoteArabic:
      'تُحفر الحروف العالمية P (الضغط)، T (الرجوع للخزان)، و A/B (غرفتا الفيران) بوضوح بجانب كل منفذ، ويوجد زر تشغيل يدوي طارئ في طرف البوبينة لاختبار حركة الـ Tiroir بدون كهرباء.',
  },
  {
    id: 'oil_tank_sg127',
    arabicTitle: 'خزان الزيت ومؤشر SG-127 المدمج بسوندة حرارة وكونتكت NO→NC',
    frenchName: 'Réservoir HM 46 + Indicateur SG-127 + Sonde Température + Contact Niveau NO→NC',
    accent: '#eab308',
    cameraPreset: 'TANK_COOLER_BLEED',
    roleArabic:
      'مؤشر SG-127 الأصلي بإطاره الأسود والبرغيين السداسيين الكروم وتدريج °C/°F وأنبوب الحرارة المركزي، مدمج معه سوندة حرارة (PT100) وحساس مستوى NO يتحول إلى NC تحت 35% لقطع المحرك.',
    safetyNoteArabic:
      'تجاوز 60°C يرقّق لزوجة زيت HM 46 فيتسرّب داخلياً داخل الفيرانات والصمامات، وتنخفض سرعة الحقن وقوة القفل.',
  },
  {
    id: 'oil_cooler_clogging',
    arabicTitle: 'رادياتير الزيت (خط T) وفلتر الرجوع بكيس مطاطي وFin de course',
    frenchName: 'Radiateur Eau/Huile (Retour T) & Filtre à Vessie Interne + Fin de Course',
    accent: '#06b6d4',
    cameraPreset: 'TANK_COOLER_BLEED',
    roleArabic:
      'يستقبل خط الرجوع (T) القادم من الموزعات والرادياتير لتبريد الزيت بالماء عبر حزمة الأنابيب النحاسية (HUILE IN/OUT & EAU IN/OUT)، ثم يمر الزيت عبر فلتر الرجوع المزود بغشاء مطاطي أسود قابل للتمدد (Manchon déformable) ينتفخ عند الاختناق ليضغط على قاطع Fin de course الداخلي، مع صمام تجاوز نابضي (By-pass) يحمي الغشاء من الانفجار عند إهمال التنبيه.',
    safetyNoteArabic:
      'عند اختناق الفلتر (Colmatage) ينتفخ الأنبوب المطاطي الداخلي ويفعّل Fin de course (NO→NC)، وإذا استمر ارتفاع الضغط يفتح الـ By-pass عند 3.0 Bar. أما عند التكهّف فيمر مستحلب الهواء بلا ضغط كافٍ لنفخ الغشاء!',
  },
  {
    id: 'cylinder_air_bleeder',
    arabicTitle: 'فيران الاختبار (منفذا A/B) وصمام تنفيس الهواء Purgeur d’air',
    frenchName: 'Vérin Récepteur (Orifices A/B) & Vis de Purge d’Air Sommet',
    accent: '#fb923c',
    cameraPreset: 'TANK_COOLER_BLEED',
    roleArabic:
      'يتلقى الزيت المندفع عبر المنفذ A أو B من كتلة الموزعات ويُرجع زيت الغرفة المقابلة عبر المنفذ الآخر نحو خط T. ويضم في قمته برغي Purgeur d’air لطرد الهواء المسبّب للارتعاش (Broutage).',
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
  pressostatSetpointBar: 158,
  rupturedBladderFault: false,
  accumIsolated: false,
  accumSafetyPurged: false,
  circuitBlockedFault: false,
  hpFilterCloggedFault: false,
  oilTempC: 46,
  coolerWaterOn: true,
  oilLevelPct: 86,
  cavitationDemoFault: false,
  filterCloggedFault: false,
  airInCylindersFault: false,
  demandMode: 'IDLE',
  circuitPhase: 'CHARGING',
  pumpShaftAngleRad: 0,
  pumpFlowLpm: 68,
  accumDischargeLpm: 0,
  pumpHeaderPressureBar: 148,
  systemPressureBar: 145,
  accumPressureBar: 145,
  checkValveOpen: true,
  unloadingValveOpen: false,
  pressostatTripped: false,
  reliefValveDumping: false,
  accumSafetyReliefOpen: false,
  hpFilterDeltaPBar: 0.4,
  distributorSpoolPos: 0,
  accumGasVolumePct: 62,
  accumBladderIndentationPct: 48,
  filterDeltaPBar: 0.45,
  filterBladderInflationPct: 14,
  filterInternalLimitSwitch: 'NO',
  filterBypassOpen: false,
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
    'مرحلة الشحن: المضخة تدفع عبر Clapet anti-retour وفلتر HP لضغط كيس الآزوت (145 Bar)',
};

function moveToward(cur: number, target: number, step: number): number {
  if (Math.abs(target - cur) <= step) return target;
  return cur + Math.sign(target - cur) * step;
}

/**
 * Pure deterministic physics step modeling the full BILLION hydraulic circuit:
 *  Tank -> SFERALOCK Suction Valve (Fin de course) -> Vane Pump ->
 *  Bloc de pompe (Limiteur général, Électrovanne mise à vide + Pressostat,
 *  Clapet anti-retour, Filtre HP) -> Tee (P) ->
 *    [Bloc de sécurité (Vanne d'isolement, Purge, Soupape plombée) <-> N2 Accumulator]
 *    [Bloc des distributeurs (P, T, A, B + Tiroir) <-> Cylinder] ->
 *  Return Line T -> Radiateur -> Filtre de retour (Rubber Bladder + FC) -> Tank.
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
  //    (B) SG-127 integrated level contact: NO when >= 35%, switches to NC < 35%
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

  // 2. Cavitation check (bypassed float / low oil causing suction air emulsion)
  const effectiveOilLevel = prev.cavitationDemoFault
    ? Math.min(prev.oilLevelPct, 28)
    : prev.oilLevelPct;
  next.cavitationActive =
    next.motorRunning && (prev.cavitationDemoFault || effectiveOilLevel < 35);

  // 3. Distributor Tiroir Spool Kinematics (P->A / B->T during ATTACK, 0 neutral in IDLE/CHARGE)
  const isAttackDemand =
    prev.demandMode === 'CLAMP_FAST' || prev.demandMode === 'INJECT_BURST';
  const targetSpoolPos = !next.motorRunning && prev.systemPressureBar < 25
    ? 0
    : prev.demandMode === 'INJECT_BURST'
      ? 1.0
      : prev.demandMode === 'CLAMP_FAST'
        ? 0.8
        : 0;
  next.distributorSpoolPos = Number(
    moveToward(prev.distributorSpoolPos, targetSpoolPos, dt * 6.5).toFixed(2),
  );

  // 4. Oil Temperature Thermal Balance, PT100 Sonde & Water/Oil Radiator
  //    Notice: When Électrovanne de mise à vide unloads pump at ~6 Bar, heat generation drops sharply!
  let heatInputRate = 0;
  if (next.motorRunning) {
    if (prev.circuitBlockedFault) {
      heatInputRate = 3.4; // Limiteur dumping 185 Bar continuously heats oil rapidly!
    } else if (prev.unloadingValveOpen) {
      heatInputRate = 0.45; // Pump resting at ~6 Bar (Mise à vide keeps oil cool!)
    } else {
      heatInputRate = 1.75;
    }
    if (isAttackDemand) heatInputRate += 1.25;
    if (next.cavitationActive) heatInputRate += 1.5;
  } else {
    heatInputRate = -0.8;
  }
  const coolingRate = prev.coolerWaterOn && prev.oilTempC > 38 ? 2.4 : 0.35;
  const targetAmbient = !next.motorRunning
    ? 36
    : prev.circuitBlockedFault
      ? (prev.coolerWaterOn ? 58 : 78)
      : prev.unloadingValveOpen
        ? (prev.coolerWaterOn ? 43 : 56)
        : (prev.coolerWaterOn ? 47 : 69);
  const tempDrift =
    Math.abs(heatInputRate - coolingRate) *
    0.15 *
    Math.sign(targetAmbient - prev.oilTempC);
  next.oilTempC = Math.max(25, Math.min(82, prev.oilTempC + tempDrift * dt));

  next.tempProbeResistanceOhm = Number(
    (100 * (1 + 0.00385 * next.oilTempC)).toFixed(1),
  );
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

  // 5. Vane Pump Shaft Spin & Nominal Pump Output (L/min)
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

  // 6. Pressostat & Électrovanne de mise à vide + Limiteur de pression général + Clapet anti-retour
  const effectivePrecharge = prev.rupturedBladderFault
    ? 0
    : Math.max(15, prev.n2PrechargeBar);
  const setpointBar = Math.max(120, Math.min(175, prev.pressostatSetpointBar));
  const cutInBar = setpointBar - C.pressostatHysteresisBar;
  const leakPenaltyBar = Math.max(0, next.internalLeakagePct - 5) * 1.1;
  const cavPenaltyBar = next.cavitationActive ? 38 : 0;
  const hpFilterThrottleBar = prev.hpFilterCloggedFault ? 28 : 0;

  // Pressostat evaluates P bus pressure when coils are closed (IDLE / COOLING_CHARGE)
  let nextPressostat = prev.pressostatTripped;
  if (
    !next.motorRunning ||
    isAttackDemand ||
    prev.circuitBlockedFault ||
    prev.accumSafetyPurged
  ) {
    nextPressostat = false;
  } else if (prev.systemPressureBar >= setpointBar - cavPenaltyBar - leakPenaltyBar * 0.5) {
    nextPressostat = true;
  } else if (prev.systemPressureBar <= cutInBar) {
    nextPressostat = false;
  }
  next.pressostatTripped = nextPressostat;

  // Électrovanne de mise à vide opens when motor is running and Pressostat says charge is full!
  next.unloadingValveOpen =
    next.motorRunning &&
    nextPressostat &&
    !isAttackDemand &&
    !prev.circuitBlockedFault &&
    !prev.accumSafetyPurged;

  // High-Pressure Filter (Filtre HP) ΔP directly after Clapet anti-retour
  const forwardFlowActive =
    next.motorRunning && !next.unloadingValveOpen && !prev.circuitBlockedFault;
  next.hpFilterDeltaPBar = !forwardFlowActive
    ? 0
    : prev.hpFilterCloggedFault
      ? 4.2
      : Number((0.35 + (next.pumpFlowLpm / 68) * 0.2).toFixed(2));

  // Pump Header Pressure (BEFORE Clapet anti-retour) & Limiteur de pression général
  let targetPumpHeaderBar = 0;
  if (!next.motorRunning) {
    targetPumpHeaderBar = 0;
    next.reliefValveDumping = false;
  } else if (prev.circuitBlockedFault) {
    targetPumpHeaderBar = C.reliefValveLimitBar;
    next.reliefValveDumping = true;
  } else if (next.unloadingValveOpen) {
    targetPumpHeaderBar = C.unloadedIdlePressureBar;
    next.reliefValveDumping = false;
  } else {
    const rawDriveTarget = isAttackDemand
      ? (prev.demandMode === 'INJECT_BURST' ? 156 : 142)
      : setpointBar + 3;
    targetPumpHeaderBar = Math.max(
      35,
      Math.min(
        C.reliefValveLimitBar,
        rawDriveTarget +
          (prev.hpFilterCloggedFault ? 24 : 2) -
          leakPenaltyBar -
          cavPenaltyBar,
      ),
    );
    next.reliefValveDumping = targetPumpHeaderBar >= C.reliefValveLimitBar - 1;
  }
  next.pumpHeaderPressureBar = Math.round(
    moveToward(prev.pumpHeaderPressureBar, targetPumpHeaderBar, dt * 190),
  );

  // Downstream P Bus Pressure & Accumulator Pressure (held by Clapet anti-retour & Vanne d'isolement!)
  const accumCanSupply =
    !prev.accumIsolated && !prev.accumSafetyPurged && !prev.rupturedBladderFault;

  // Check valve opens only when pump drives forward pressure above P bus (never when unloaded at 6 Bar or stopped!)
  const canOpenCheckValve =
    next.motorRunning &&
    !next.unloadingValveOpen &&
    !prev.circuitBlockedFault &&
    next.pumpHeaderPressureBar >= prev.systemPressureBar - 2;
  next.checkValveOpen = canOpenCheckValve;

  let targetSysPressureBar = prev.systemPressureBar;
  let targetAccumBurstLpm = 0;

  if (prev.accumSafetyPurged && !prev.accumIsolated) {
    // Vanne de purge open & accumulator connected -> dumps whole P bus safely to 0 Bar (or 18 Bar if pump running)
    targetSysPressureBar = canOpenCheckValve ? 18 : 0;
    targetAccumBurstLpm = 0;
  } else if (isAttackDemand && (canOpenCheckValve || (accumCanSupply && prev.accumPressureBar > 55))) {
    // Moment d'attaque: Tiroir shifted (P->A, B->T)! Accumulator + Pump combine!
    const n2Health = !accumCanSupply
      ? 0
      : prev.demandMode === 'CLAMP_FAST'
        ? (effectivePrecharge >= 55 ? 0.72 : 0.32)
        : Math.min(1, effectivePrecharge / C.nominalPrechargeBar);
    targetAccumBurstLpm = accumCanSupply ? Math.round(135 * n2Health) : 0;

    const baseAttackP =
      prev.demandMode === 'CLAMP_FAST'
        ? (accumCanSupply && effectivePrecharge >= 55 ? 142 : 96)
        : Math.round(156 * (0.56 + 0.44 * Math.max(0.25, n2Health)));
    targetSysPressureBar = Math.max(
      42,
      baseAttackP - leakPenaltyBar - cavPenaltyBar - hpFilterThrottleBar,
    );
  } else if (canOpenCheckValve) {
    // Charging phase: Pump pushes through Clapet anti-retour & Filtre HP to charge Accumulator to setpoint
    targetSysPressureBar = Math.max(
      45,
      Math.min(
        C.reliefValveLimitBar,
        setpointBar - leakPenaltyBar - cavPenaltyBar - hpFilterThrottleBar * 0.5,
      ),
    );
    targetAccumBurstLpm = 0;
  } else {
    // Clapet anti-retour is CLOSED (Mise à vide OR Motor stopped OR Circuit blocked upstream)!
    // Accumulator holds P bus pressure trapped behind the Clapet anti-retour!
    const trappedDropRate = prev.highTempWarning ? 1.5 : 0.15;
    targetSysPressureBar = prev.rupturedBladderFault
      ? 0
      : prev.accumIsolated
        ? Math.max(0, prev.systemPressureBar - dt * 18) // Tiny line volume without accumulator bleeds down faster
        : Math.max(0, prev.systemPressureBar - trappedDropRate * dt);
    targetAccumBurstLpm = 0;
  }

  next.systemPressureBar = Math.round(
    moveToward(prev.systemPressureBar, targetSysPressureBar, dt * 125),
  );
  next.accumDischargeLpm = Math.round(
    moveToward(prev.accumDischargeLpm, targetAccumBurstLpm, dt * 190),
  );

  // Accumulator trapped internal pressure & Soupape de sécurité plombée
  let targetAccumPressureBar = prev.accumPressureBar;
  if (prev.accumSafetyPurged) {
    // Vanne de purge directly vents Accumulator cavity to Tank T -> 0 Bar!
    targetAccumPressureBar = 0;
  } else if (prev.rupturedBladderFault) {
    targetAccumPressureBar = 0;
  } else if (prev.accumIsolated) {
    // Vanne d'isolement closed -> Accumulator holds its trapped pressure completely isolated!
    targetAccumPressureBar = prev.accumPressureBar;
  } else {
    targetAccumPressureBar = next.systemPressureBar;
  }
  next.accumSafetyReliefOpen = targetAccumPressureBar > C.accumSafetyReliefBar;
  if (next.accumSafetyReliefOpen) {
    targetAccumPressureBar = C.accumSafetyReliefBar;
  }
  next.accumPressureBar = Math.round(
    moveToward(prev.accumPressureBar, targetAccumPressureBar, dt * 145),
  );

  // Polytropic bladder volume ratio V/V0 & true inward concave indentation %
  if (prev.rupturedBladderFault) {
    next.accumGasVolumePct = 12;
    next.accumBladderIndentationPct = 88;
  } else if (
    prev.accumSafetyPurged ||
    next.accumPressureBar <= effectivePrecharge
  ) {
    next.accumGasVolumePct = 100;
    next.accumBladderIndentationPct = 0;
  } else {
    const ratio = effectivePrecharge / Math.max(1, next.accumPressureBar);
    const vPct = Math.round(Math.pow(ratio, 0.8) * 100);
    next.accumGasVolumePct = Math.max(20, Math.min(98, vPct));
    next.accumBladderIndentationPct = Math.round(
      Math.min(82, ((100 - next.accumGasVolumePct) / 80) * 82),
    );
  }

  // 7. Return Line T -> Radiator -> Mechanical Return Filter (Internal Rubber Bladder + Fin de course)
  const returnFlowLpm = isAttackDemand
    ? next.pumpFlowLpm + next.accumDischargeLpm
    : next.motorRunning
      ? next.pumpFlowLpm
      : prev.accumSafetyPurged && prev.accumPressureBar > 5
        ? 45
        : 0;

  if (returnFlowLpm <= 1) {
    next.filterDeltaPBar = 0;
  } else if (prev.filterCloggedFault) {
    next.filterDeltaPBar = 3.2;
  } else if (next.cavitationActive) {
    next.filterDeltaPBar = 0.22; // Air emulsion passes without inflating the filter's rubber bladder!
  } else {
    next.filterDeltaPBar = Number(
      (0.35 + (returnFlowLpm / 68) * 0.18).toFixed(2),
    );
  }
  next.filterBladderInflationPct = Math.max(
    0,
    Math.min(100, Math.round((next.filterDeltaPBar / 3.2) * 100)),
  );
  next.filterCloggedTripped = next.filterDeltaPBar >= C.cloggingTripDeltaPBar;
  next.filterInternalLimitSwitch = next.filterCloggedTripped ? 'NC' : 'NO';
  next.filterBypassOpen = next.filterDeltaPBar >= C.filterBypassOpenDeltaPBar;

  // 8. Test Hydraulic Cylinder Stroke (P->A / B->T) + Air Bleeder (`Broutage`) Physics
  const activeMotion =
    isAttackDemand &&
    (next.motorRunning || (accumCanSupply && next.accumPressureBar > 55));
  if (activeMotion) {
    const baseSpeed = prev.demandMode === 'INJECT_BURST' ? 0.65 : 0.45;
    const effectivePumpContrib = canOpenCheckValve ? next.pumpFlowLpm : 0;
    const boostFactor =
      (effectivePumpContrib + next.accumDischargeLpm) /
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

  // 9. Explicit Circuit State-Machine Phase
  if (prev.accumSafetyPurged) {
    next.circuitPhase = 'PURGED';
  } else if (next.reliefValveDumping) {
    next.circuitPhase = 'RELIEF_DUMP';
  } else if (!next.motorRunning && !activeMotion) {
    next.circuitPhase = 'STOPPED';
  } else if (activeMotion) {
    next.circuitPhase = 'ATTACK';
  } else if (next.unloadingValveOpen) {
    next.circuitPhase = 'UNLOADED';
  } else {
    next.circuitPhase = 'CHARGING';
  }

  // 10. Clear Priority Arabic Engineering Status
  if (next.motorLockedOutReasonAr) {
    next.statusArabic = next.motorLockedOutReasonAr;
  } else if (prev.accumSafetyPurged) {
    next.statusArabic =
      'Vanne de purge مفتوحة: تفريغ زيت القارورة للخزان T (0 Bar) والكيس ممدد P0/V0 بأمان للصيانة';
  } else if (next.reliefValveDumping) {
    next.statusArabic =
      'انسداد الدائرة: صمام الأمان Limiteur de pression يفتح عند 185 Bar ويصرف الزيت للخزان T لحماية الأنابيب!';
  } else if (prev.rupturedBladderFault) {
    next.statusArabic =
      'عطل تمزق كيس الآزوت (Vessie déchirée): فقدان شحنة N2 وضعف شديد في سرعة الحقن!';
  } else if (next.cavitationActive) {
    next.statusArabic =
      'تحذير تكهّف (Cavitation): فقاعات هواء بالزيت — الكيس المطاطي داخل الفلتر لا ينتفخ لأن مستحلب الهواء يمر بلا ضغط!';
  } else if (next.filterCloggedTripped) {
    next.statusArabic = next.filterBypassOpen
      ? 'اختناق حاد بالفلتر (Colmatage): انتفاخ الغشاء المطاطي + تفعيل Fin de course (NC) + فتح صمام By-pass لحماية الكيس!'
      : 'اختناق فلتر الرجوع (Colmatage): انتفاخ الغشاء المطاطي الداخلي وتفعيل قاطع Fin de course (NC)!';
  } else if (prev.hpFilterCloggedFault) {
    next.statusArabic = `اختناق فلتر الضغط العالي (Filtre HP ΔP=${next.hpFilterDeltaPBar} Bar): إعاقة التدفق نحو الموزعات والقارورة!`;
  } else if (next.highTempWarning) {
    next.statusArabic = `تحذير سوندة SG-127 (${Math.round(next.oilTempC)}°C > 60°C · ${next.tempProbeResistanceOhm}Ω): تسرّب داخلي ${next.internalLeakagePct}%!`;
  } else if (prev.airInCylindersFault) {
    next.statusArabic =
      'هواء محبوس داخل الفيران: حركة متقطعة (Broutage) — افتح Purgeur d’air العلوي لتنفيس الهواء!';
  } else if (next.circuitPhase === 'ATTACK') {
    const pFlow = canOpenCheckValve ? next.pumpFlowLpm : 0;
    const isolTag = prev.accumIsolated ? ' (القارورة معزولة!)' : '';
    next.statusArabic = `لحظة الهجوم (Tiroir P→A · رجوع B→T): المضخة ${pFlow} + القارورة ${next.accumDischargeLpm} = ${pFlow + next.accumDischargeLpm} L/min${isolTag}`;
  } else if (next.circuitPhase === 'UNLOADED') {
    next.statusArabic = `اكتمال الشحن (${next.accumPressureBar} Bar): الـ Pressostat فتح بوبينة Mise à vide (ضغط المضخة ${next.pumpHeaderPressureBar} Bar للخزان)، والـ Clapet anti-retour يحفظ القارورة!`;
  } else if (prev.accumIsolated) {
    next.statusArabic = `فانة العزل (Vanne d’isolement) مغلقة: القارورة معزولة وتحتفظ بضغطها (${next.accumPressureBar} Bar)`;
  } else if (!next.motorRunning) {
    next.statusArabic = `المحرك متوقف: الـ Clapet anti-retour مغلق ويحفظ ضغط القارورة (${next.accumPressureBar} Bar)`;
  } else {
    next.statusArabic = `مرحلة الشحن: المضخة (${next.pumpHeaderPressureBar} Bar) → Clapet مفتوح → فلتر HP → ضغط القارورة (${next.accumPressureBar} Bar · انكماش ${next.accumBladderIndentationPct}%)`;
  }

  return next;
}
