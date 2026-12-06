/**
 * Pure deterministic physics, state machine, fault simulation, and real workshop
 * asset catalog for Hydraulic Directional Control Valves (Distributeurs 4/2 & 4/3)
 * and the 6-Station BILLION Manifold Bank connected to double-acting cylinders.
 */

export type DistributorViewMode = 'SINGLE_4_2' | 'DOUBLE_4_3' | 'BANK_MULTI';

export type CenterSpoolType = 'CLOSED' | 'TANDEM_PT';

export type DoubleCoilCommand = 'REPOS' | 'L1_A' | 'L2_B';

export type DistributorFaultType = 'NONE' | 'COIL_BURNT' | 'SPOOL_JAMMED';

export type DistributorPartId =
  | 'valve_body_pabt'
  | 'tiroir_spool'
  | 'return_spring_left'
  | 'return_spring_right'
  | 'coil_a_l1'
  | 'coil_b_l2'
  | 'din_plug_led'
  | 'manual_override_pin'
  | 'subplate_manifold'
  | 'connected_cylinder';

export type DistributorCameraPresetId =
  | 'ISOMETRIC'
  | 'SPOOL_CUTAWAY'
  | 'DIN_COILS'
  | 'CYLINDER_LOAD';

export interface BankStationSpec {
  id: string;
  index: number;
  codeA: string;
  codeB: string;
  titleAr: string;
  subtitleFr: string;
  targetCylinder: 'CLAMP' | 'INJECT' | 'EJECT';
}

export const BANK_STATION_SPECS: readonly BankStationSpec[] = [
  {
    id: 'st_moule',
    index: 0,
    codeA: 'YV3',
    codeB: 'YV10',
    titleAr: 'غلق / فتح القالب',
    subtitleFr: 'MOULE',
    targetCylinder: 'CLAMP',
  },
  {
    id: 'st_verr',
    index: 1,
    codeA: 'YV4',
    codeB: 'YV18',
    titleAr: 'قفل / فك قفل 140T',
    subtitleFr: 'VERR 140T',
    targetCylinder: 'CLAMP',
  },
  {
    id: 'st_buse',
    index: 2,
    codeA: 'YV8',
    codeB: 'YV9',
    titleAr: 'تقدم / تراجع الفوهة',
    subtitleFr: 'BUSE',
    targetCylinder: 'INJECT',
  },
  {
    id: 'st_inject',
    index: 3,
    codeA: 'YV5',
    codeB: 'YV27',
    titleAr: 'حقن / سحب البريمة',
    subtitleFr: 'INJECT',
    targetCylinder: 'INJECT',
  },
  {
    id: 'st_vis',
    index: 4,
    codeA: 'YV11',
    codeB: 'YV16',
    titleAr: 'دوران البريمة / ضغط عام',
    subtitleFr: 'VIS / PR',
    targetCylinder: 'INJECT',
  },
  {
    id: 'st_eject',
    index: 5,
    codeA: 'YV14',
    codeB: 'YV15',
    titleAr: 'خروج / رجوع الطاردة',
    subtitleFr: 'EJECT',
    targetCylinder: 'EJECT',
  },
];

export interface DistributorPartSpec {
  id: DistributorPartId;
  arabicTitle: string;
  frenchName: string;
  accent: string;
  cameraPreset: DistributorCameraPresetId;
  roleArabic: string;
  diagnosticNoteArabic: string;
}

export const DISTRIBUTOR_PARTS: readonly DistributorPartSpec[] = [
  {
    id: 'valve_body_pabt',
    arabicTitle: 'جسم الموزع ومنافذ P · A · B · T',
    frenchName: 'Corps CETOP 3 / NG6 (Orifices P, A, B, T)',
    accent: '#2563eb',
    cameraPreset: 'SPOOL_CUTAWAY',
    roleArabic:
      'الكتلة المعدنية المصبوبة التي تحوي 4 غرف رئيسية: P (دخول الضغط)، A و B (ذهاب وإياب الفيران)، و T (الرجوع للخزان)، وتُثبت على القاعدة بـ 4 براغي CHC.',
    diagnosticNoteArabic:
      'يُفحص إحكام حلقات O-Ring الأربعة عند قاعدة الصمام إذا لوحظ هبوط الضغط أو تسريب زيت من أسفل الموزع.',
  },
  {
    id: 'tiroir_spool',
    arabicTitle: 'المحور المنزلق (Tiroir)',
    frenchName: 'Tiroir cylindrique de distribution',
    accent: '#f59e0b',
    cameraPreset: 'SPOOL_CUTAWAY',
    roleArabic:
      'قلب الموزع الميكانيكي؛ ينزلق أفقياً بفعل دفع البوبينة أو النابض ليصل P بـ A أو B ويوجه الغرفة المقابلة إلى T. في 4/3 يحدد شكل كتفيه نوع الوسط (Centre fermé أو Centre tandem).',
    diagnosticNoteArabic:
      'اتساخ الزيت أو الحرارة المفرطة يسببان التصاق الـ Tiroir (Gommage) فيبقى الفيران عالقاً رغم فصل الكهرباء.',
  },
  {
    id: 'return_spring_left',
    arabicTitle: 'نابض الإرجاع / التوسيط الأيسر (روسول A)',
    frenchName: 'Ressort de rappel / centrage gauche',
    accent: '#94a3b8',
    cameraPreset: 'SPOOL_CUTAWAY',
    roleArabic:
      'في الموزع 4/3 يوجد نابضان متقابلان يُرجعان الـ Tiroir تلقائياً إلى الوضع الأوسط (0) فور انقطاع التيار عن L1 أو L2.',
    diagnosticNoteArabic:
      'كسر النابض يمنع عودة المحور إلى الوضع الأوسط الآمن وقد يُبقي الحركة مستمرة.',
  },
  {
    id: 'return_spring_right',
    arabicTitle: 'نابض الإرجاع الأيمن (روسول B)',
    frenchName: 'Ressort de rappel droit (4/2 Monostable & 4/3)',
    accent: '#64748b',
    cameraPreset: 'SPOOL_CUTAWAY',
    roleArabic:
      'في الموزع 4/2 وحيد البوبينة يوجد هذا النابض الوحيد مقابل البوبينة؛ يفرض وضع الراحة تلقائياً (P→B, A→T) عند غياب 24V.',
    diagnosticNoteArabic:
      'الفرق الجوهري بين 4/2 و4/3: الـ 4/2 يملك بوبينة واحدة وروسولاً واحداً للرجوع الفوري، بينما الـ 4/3 يملك بوبينتين ونابضين لوضع أوسط ثابت.',
  },
  {
    id: 'coil_a_l1',
    arabicTitle: 'البوبينة الأولى L1 (Bobine A · 24V DC)',
    frenchName: 'Bobine Solénoïde L1 / A (24V)',
    accent: '#22c55e',
    cameraPreset: 'DIN_COILS',
    roleArabic:
      'ملف كهرومغناطيسي يحوّل إشارة 24V القادمة من الـ PLC إلى قوة دفع ميكانيكية تزحزح الـ Tiroir إلى الوضع 1 (P→A و B→T).',
    diagnosticNoteArabic:
      'المقاومة السليمة لملف 24V DC تتراوح عادة بين 18 و30 أوم؛ قراءة OL تعني احتراق الملف (Bobine grillée).',
  },
  {
    id: 'coil_b_l2',
    arabicTitle: 'البوبينة الثانية L2 (Bobine B · 24V DC)',
    frenchName: 'Bobine Solénoïde L2 / B (24V — 4/3 uniquement)',
    accent: '#fb923c',
    cameraPreset: 'DIN_COILS',
    roleArabic:
      'توجد فقط في الموزعات ثنائية البوبينة (4/3) لعكس الاتجاه نحو الوضع 2 (P→B و A→T) وإرجاع الفيران للخلف.',
    diagnosticNoteArabic:
      'يُحظر تغذية L1 وL2 معاً في اللحظة نفسها؛ يفرض الـ PLC إنترلوكاً متبادلاً بين مخرجي الحركة.',
  },
  {
    id: 'din_plug_led',
    arabicTitle: 'فيشة Hirschmann DIN الشفافة واللمبة الصغيرة',
    frenchName: 'Prise DIN 43650 transparente + Voyant LED interne',
    accent: '#4ade80',
    cameraPreset: 'DIN_COILS',
    roleArabic:
      'موصل كهربائي قياسي شفاف مقاوم للزيت يحتوي بداخله على لمبة LED صغيرة تضيء لحظياً عند وصول جهد 24V للبوبينة لتشخيص الأعطال بالعين المجردة.',
    diagnosticNoteArabic:
      'إذا أضاءت اللمبة الصغيرة ولم يتحرك الفيران فالعطل ميكانيكي (Tiroir عالق أو ملف محروق داخلياً) وليس من الـ PLC.',
  },
  {
    id: 'manual_override_pin',
    arabicTitle: 'زر الدفع اليدوي (Commande manuelle)',
    frenchName: 'Bouton poussoir de commande manuelle d’urgence',
    accent: '#e2e8f0',
    cameraPreset: 'DIN_COILS',
    roleArabic:
      'مسمار معدني صغير في نهاية الصامولة السوداء المسننة يتيح للفني دفع الـ Tiroir ميكانيكياً بمفك للتحقق من سلامة الدائرة الهيدروليكية دون كهرباء.',
    diagnosticNoteArabic:
      'إذا تحرك الفيران بالضغط اليدوي ولم يتحرك بالـ 24V، تأكد من الفيشة والملف فوراً.',
  },
  {
    id: 'subplate_manifold',
    arabicTitle: 'المجمع المشترك والقاعدة (Embase & Bloc Collecteur)',
    frenchName: 'Bloc collecteur multi-postes (P / T / Limiteur)',
    accent: '#a855f7',
    cameraPreset: 'ISOMETRIC',
    roleArabic:
      'كتلة ألمنيوم أو فولاذ مشغّلة تجمع 6 موزعات في قناة ضغط P واحدة وقناة رجوع T واحدة مع صمام Limiteur de pression، كما في الموزع الكبير على آلة BILLION.',
    diagnosticNoteArabic:
      'يقلّل عدد الخراطيم ويمكّن من استبدال أي موزع 4/3 بسهولة بفك 4 براغي دون فك أنابيب الزيت.',
  },
  {
    id: 'connected_cylinder',
    arabicTitle: 'الفيران مزدوج الفعل (Vérin double effet A/B)',
    frenchName: 'Vérin hydraulique récepteur (Chambres Fond & Tige)',
    accent: '#06b6d4',
    cameraPreset: 'CYLINDER_LOAD',
    roleArabic:
      'يستقبل الزيت المضغوط عبر المنفذ A ليمتد للأمام وعبر المنفذ B لينسحب للخلف؛ يوضح في المشهد الترابط الفيزيائي المباشر مع حركة الـ Tiroir.',
    diagnosticNoteArabic:
      'مع Centre fermé أو Centre tandem يحتفظ الفيران بموضعه عند التوقف في المنتصف، أما في 4/2 فيعود تلقائياً بمجرد فصل L1.',
  },
];

export function findDistributorPartById(
  id: DistributorPartId | null | undefined,
): DistributorPartSpec | undefined {
  if (!id) return undefined;
  return DISTRIBUTOR_PARTS.find((p) => p.id === id);
}

export interface DistributorReferenceAsset {
  id: string;
  title: string;
  subtitle: string;
  path: string;
}

export const DISTRIBUTOR_REFERENCE_ASSETS: readonly DistributorReferenceAsset[] = [
  {
    id: 'ref_distrib_4_2_cutaway',
    title: 'تشريح موزع 4/2 وحيد البوبينة (24V~ + روسول + T·A·P·B)',
    subtitle: 'بوبينة واحدة على اليسار + محور Tiroir + روسول إرجاع وحيد على اليمين',
    path: '/assets/aistudio/hyd_ref_distrib_4_2_cutaway.jpg',
  },
  {
    id: 'ref_distrib_4_3_states',
    title: 'المراحل الثلاث لموزع 4/3 ثنائي البوبينات (Repos / L1 / L2)',
    subtitle: 'تبديل مسار الضغط الأحمر والرجوع الأزرق مع نابضَي التوسيط L1 & L2 24V~',
    path: '/assets/aistudio/hyd_ref_distrib_4_3_states.jpg',
  },
  {
    id: 'ref_distrib_ouesthyd_cutaway',
    title: 'تشريح Ouest Hydraulique المسمّى (Bobine · Tiroir · Hirschmann)',
    subtitle: 'بيان واضح للبوبينتين (A)/(B) والنابضين والوضع الأوسط Centre fermé',
    path: '/assets/aistudio/hyd_ref_distrib_ouesthyd_cutaway.jpg',
  },
  {
    id: 'ref_distrib_eaton_double',
    title: 'موزع EATON Vickers CETOP 3 ثنائي البوبينة (Centre tandem P→T)',
    subtitle: 'أزرق صناعي + 4 براغي CHC + فيشتان DIN + الرمز A B / P T بالوسط الترادفي',
    path: '/assets/aistudio/hyd_ref_distrib_eaton_double.jpg',
  },
  {
    id: 'ref_distrib_hideke_double',
    title: 'موزع Hideke SWH-G02 ثنائي البوبينة بفيشتين شفافتين',
    subtitle: 'بوبينتان متقابلتان a/b بلمبة تشخيص داخل فيشة DIN شفافة ونابضين',
    path: '/assets/aistudio/hyd_ref_distrib_hideke_double.jpg',
  },
  {
    id: 'ref_distrib_4we_hislo',
    title: 'موزع 4WE6 وحيد البوبينة (فيشة DIN شفافة + صامولة مسننة)',
    subtitle: 'التصميم الحقيقي للبوبينة الواحدة مع زر الدفع اليدوي والرمز المطبوع',
    path: '/assets/aistudio/hyd_ref_distrib_4we_hislo.jpg',
  },
  {
    id: 'ref_distrib_subplate',
    title: 'قاعدة التركيب الجانبية Embase والسدادات الصفراء',
    subtitle: 'تركيب الموزع على الكتلة المشتركة مع منافذ التوصيل الجانبية',
    path: '/assets/aistudio/hyd_ref_distrib_subplate.jpg',
  },
  {
    id: 'ref_distrib_symbol_pabt',
    title: 'مقطع القاعدة ومخطط المنافذ P · A · B · T',
    subtitle: 'ربط الضغط والرجوع والمشغّل عبر القنوات الداخلية للقاعدة',
    path: '/assets/aistudio/hyd_ref_distrib_symbol_pabt.jpg',
  },
  {
    id: 'ref_distrib_bank_6',
    title: 'الموزع الكبير: مجمع 6 محطات ثنائية البوبينة مع لمبات DIN مضيئة',
    subtitle: 'تجميعة ألمنيوم حقيقية مع 6 موزعات 4/3 ولمبات حمراء مضيئة داخل الفيشات',
    path: '/assets/aistudio/hyd_ref_distrib_bank_6.jpg',
  },
  {
    id: 'ref_distrib_bank_12',
    title: 'مجمع Hydrodis الصناعي متعدد المحطات بمنافذ جانبية',
    subtitle: 'توزيع مركزي للزيت المضغوط P/T مع سدادات المعايرة والربط المباشر',
    path: '/assets/aistudio/hyd_ref_distrib_bank_12.jpg',
  },
];

export interface DistributorState {
  mode: DistributorViewMode;
  cutawayOpen: boolean;
  centerType: CenterSpoolType;
  /** Command for 4/2 single-solenoid valve (true = L1 ON, false = Spring return Repos) */
  singleCoilOn: boolean;
  /** Command for 4/3 double-solenoid valve */
  doubleCommand: DoubleCoilCommand;
  /** Manual override pins pressed physically with a screwdriver */
  manualOverrideA: boolean;
  manualOverrideB: boolean;
  /** Fault injection for troubleshooting training */
  faultType: DistributorFaultType;
  /** Selected station 0..5 in BANK_MULTI mode */
  selectedStationIndex: number;
  /** Active coil per station in BANK_MULTI mode ('NONE' | 'A' | 'B') */
  bankStationCommands: Array<'NONE' | 'A' | 'B'>;
  /** Auto demo sequence in BANK_MULTI */
  autoCycleBank: boolean;
  autoCycleTimerSec: number;

  // Computed physical telemetry
  /** Continuous normalized spool displacement (-1 = L1/A extended, 0 = Center/Spring Repos, +1 = L2/B retracted) */
  spoolPos: number;
  /** True electrical LED illumination inside DIN plug A & B */
  coilALedOn: boolean;
  coilBLedOn: boolean;
  /** Port states ('P' high pressure red, 'T' tank cyan, 'BLOCKED' dark) */
  portAState: 'P' | 'T' | 'BLOCKED';
  portBState: 'P' | 'T' | 'BLOCKED';
  pumpToTankBypass: boolean;
  /** Single/Double mode test cylinder stroke 0..1 */
  testCylinderPos: number;
  /** 3 connected cylinders in BANK_MULTI mode (0..1) */
  clampCylinderPos: number;
  injectCylinderPos: number;
  ejectCylinderPos: number;
  /** Tank relief / line pressure gauge Bar */
  linePressureBar: number;
  statusArabic: string;
}

export const INITIAL_DISTRIBUTOR_STATE: DistributorState = {
  mode: 'DOUBLE_4_3',
  cutawayOpen: true,
  centerType: 'TANDEM_PT',
  singleCoilOn: false,
  doubleCommand: 'REPOS',
  manualOverrideA: false,
  manualOverrideB: false,
  faultType: 'NONE',
  selectedStationIndex: 0,
  bankStationCommands: ['NONE', 'NONE', 'NONE', 'NONE', 'NONE', 'NONE'],
  autoCycleBank: false,
  autoCycleTimerSec: 0,
  spoolPos: 0,
  coilALedOn: false,
  coilBLedOn: false,
  portAState: 'BLOCKED',
  portBState: 'BLOCKED',
  pumpToTankBypass: true,
  testCylinderPos: 0.45,
  clampCylinderPos: 0.25,
  injectCylinderPos: 0.35,
  ejectCylinderPos: 0.1,
  linePressureBar: 18,
  statusArabic:
    'الوضع الأوسط (Repos · 0): النابضان يثبّتان الـ Tiroir في المنتصف — منفذا A وB محكومان والفيران ثابت، والضغط P يتصرف للخزان T (Centre tandem)',
};

function moveToward(cur: number, target: number, step: number): number {
  if (Math.abs(target - cur) <= step) return target;
  return cur + Math.sign(target - cur) * step;
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function stepDistributorState(
  prev: DistributorState,
  dtRaw: number,
): DistributorState {
  const dt = Math.max(0.001, Math.min(dtRaw, 0.1));
  const next: DistributorState = {
    ...prev,
    bankStationCommands: [...prev.bankStationCommands],
  };

  if (prev.mode === 'SINGLE_4_2') {
    const elecA = prev.singleCoilOn && prev.faultType !== 'COIL_BURNT';
    next.coilALedOn = prev.singleCoilOn;
    next.coilBLedOn = false;

    // 4/2 monostable: -1 = Repos (Spring forces P->B, A->T), +1 = L1 energized (P->A, B->T)
    let targetSpool = -1;
    if (prev.faultType === 'SPOOL_JAMMED') {
      targetSpool = prev.spoolPos;
    } else if (elecA || prev.manualOverrideA) {
      targetSpool = 1;
    } else {
      targetSpool = -1; // Single return spring always snaps back to Repos!
    }

    next.spoolPos = Number(moveToward(prev.spoolPos, targetSpool, dt * 8.5).toFixed(3));
    const energizedZone = next.spoolPos > 0.15;
    next.portAState = energizedZone ? 'P' : 'T';
    next.portBState = energizedZone ? 'T' : 'P';
    next.pumpToTankBypass = false;
    next.linePressureBar = 145;

    const cylDelta = energizedZone ? dt * 0.55 : -dt * 0.65;
    next.testCylinderPos = Number(clamp01(prev.testCylinderPos + cylDelta).toFixed(3));

    if (prev.faultType === 'SPOOL_JAMMED') {
      next.statusArabic =
        'عطل ميكانيكي (Tiroir bloqué): المحور عالق ولا يستجيب لـ L1 ولا لنابض الإرجاع (الروسول)!';
    } else if (prev.faultType === 'COIL_BURNT' && prev.singleCoilOn && !prev.manualOverrideA) {
      next.statusArabic =
        'عطل ملف L1 محترق (Bobine grillée): لا قوة مغناطيسية — الروسول يُرجع الفيران للخلف (اضغط زر الدفع اليدوي للفحص)';
    } else if (energizedZone) {
      next.statusArabic = prev.manualOverrideA
        ? '4/2 تشغيل يدوي (Commande manuelle): تغلب على الروسول — P→A و B→T والفيران يتمدد للأمام'
        : '4/2 وضع العمل (L1 24V نشطة): البوبينة تضغط الروسول — P→A (أحمر) و B→T (أزرق) والفيران يتمدد';
    } else {
      next.statusArabic =
        '4/2 وضع الراحة (فصل 24V): الروسول الوحيد يُرجع الـ Tiroir تلقائياً — P→B و A→T والفيران يعود للخلف فوراً';
    }
    return next;
  }

  if (prev.mode === 'DOUBLE_4_3') {
    const elecA = prev.doubleCommand === 'L1_A' && prev.faultType !== 'COIL_BURNT';
    const elecB = prev.doubleCommand === 'L2_B' && prev.faultType !== 'COIL_BURNT';
    next.coilALedOn = prev.doubleCommand === 'L1_A';
    next.coilBLedOn = prev.doubleCommand === 'L2_B';

    // -1 = L1/A active (P->A, B->T), 0 = Center Repos, +1 = L2/B active (P->B, A->T)
    let targetSpool = 0;
    if (prev.faultType === 'SPOOL_JAMMED') {
      targetSpool = prev.spoolPos;
    } else if ((elecA || prev.manualOverrideA) && !(elecB || prev.manualOverrideB)) {
      targetSpool = -1;
    } else if ((elecB || prev.manualOverrideB) && !(elecA || prev.manualOverrideA)) {
      targetSpool = 1;
    } else {
      targetSpool = 0;
    }

    next.spoolPos = Number(moveToward(prev.spoolPos, targetSpool, dt * 8.5).toFixed(3));

    if (next.spoolPos < -0.25) {
      next.portAState = 'P';
      next.portBState = 'T';
      next.pumpToTankBypass = false;
      next.linePressureBar = 152;
      next.testCylinderPos = Number(clamp01(prev.testCylinderPos + dt * 0.55).toFixed(3));
    } else if (next.spoolPos > 0.25) {
      next.portAState = 'T';
      next.portBState = 'P';
      next.pumpToTankBypass = false;
      next.linePressureBar = 148;
      next.testCylinderPos = Number(clamp01(prev.testCylinderPos - dt * 0.55).toFixed(3));
    } else {
      next.portAState = 'BLOCKED';
      next.portBState = 'BLOCKED';
      next.pumpToTankBypass = prev.centerType === 'TANDEM_PT';
      next.linePressureBar = prev.centerType === 'TANDEM_PT' ? 14 : 162;
    }

    if (prev.faultType === 'SPOOL_JAMMED') {
      next.statusArabic =
        'عطل ميكانيكي (Tiroir bloqué): الـ Tiroir متجمد — نابضا التوسيط عاجزان عن إعادته للوضع 0!';
    } else if (
      prev.faultType === 'COIL_BURNT' &&
      prev.doubleCommand !== 'REPOS' &&
      !prev.manualOverrideA &&
      !prev.manualOverrideB
    ) {
      next.statusArabic =
        'عطل ملف محترق (Bobine grillée): فيشة DIN تعطي أمراً ولكن الملف مقطوع — جرّب زر الدفع اليدوي لفحص الفيران!';
    } else if (next.spoolPos < -0.25) {
      next.statusArabic =
        '4/3 الوضع 1 (L1 / Bobine A): اللمبة الصغيرة مضيئة — P→A (ضغط أحمر) و B→T (رجوع أزرق)، الفيران يتقدم ويضغط النابض الأيمن';
    } else if (next.spoolPos > 0.25) {
      next.statusArabic =
        '4/3 الوضع 2 (L2 / Bobine B): اللمبة الصغيرة مضيئة — P→B (ضغط أحمر) و A→T (رجوع أزرق)، الفيران ينسحب ويضغط النابض الأيسر';
    } else {
      next.statusArabic =
        prev.centerType === 'TANDEM_PT'
          ? '4/3 الوضع الأوسط (0 · Centre tandem): النابضان يوسّطان الـ Tiroir — A وB محكومان لتثبيت الفيران، وP يتصرف مباشرة إلى T (14 Bar)'
          : '4/3 الوضع الأوسط (0 · Centre fermé): النابضان يوسّطان الـ Tiroir — جميع المنافذ P·A·B·T مغلقة والفيران مقفل بمكانه (162 Bar)';
    }
    return next;
  }

  // BANK_MULTI: 6 double-solenoid stations driving 3 visible cylinders on BILLION manifold
  if (prev.autoCycleBank) {
    const t = (prev.autoCycleTimerSec + dt) % 9.0;
    next.autoCycleTimerSec = t;
    if (t < 1.8) {
      next.bankStationCommands = ['A', 'NONE', 'NONE', 'NONE', 'NONE', 'NONE']; // YV3 Close mold
      next.selectedStationIndex = 0;
    } else if (t < 3.0) {
      next.bankStationCommands = ['NONE', 'A', 'NONE', 'NONE', 'NONE', 'NONE']; // YV4 Lock 140T
      next.selectedStationIndex = 1;
    } else if (t < 4.8) {
      next.bankStationCommands = ['NONE', 'NONE', 'NONE', 'A', 'NONE', 'NONE']; // YV5 Inject
      next.selectedStationIndex = 3;
    } else if (t < 6.2) {
      next.bankStationCommands = ['NONE', 'NONE', 'NONE', 'B', 'A', 'NONE']; // YV11/YV27 Dosage
      next.selectedStationIndex = 4;
    } else if (t < 7.6) {
      next.bankStationCommands = ['B', 'B', 'NONE', 'NONE', 'NONE', 'NONE']; // YV10/YV18 Open mold
      next.selectedStationIndex = 0;
    } else {
      next.bankStationCommands = ['NONE', 'NONE', 'NONE', 'NONE', 'NONE', 'A']; // YV14 Eject
      next.selectedStationIndex = 5;
    }
  }

  const cmds = next.bankStationCommands;
  // Station 0 (YV3/YV10) & Station 1 (YV4/YV18) drive Clamp Cylinder
  let clampDir = 0;
  if (cmds[0] === 'A' || cmds[1] === 'A') clampDir += 1;
  if (cmds[0] === 'B' || cmds[1] === 'B') clampDir -= 1;
  next.clampCylinderPos = Number(
    clamp01(prev.clampCylinderPos + clampDir * dt * 0.55).toFixed(3),
  );

  // Station 2 (YV8/YV9), 3 (YV5/YV27), 4 (YV11/YV16) drive Inject/Carriage Cylinder
  let injDir = 0;
  if (cmds[2] === 'A' || cmds[3] === 'A') injDir += 1;
  if (cmds[2] === 'B' || cmds[3] === 'B') injDir -= 1;
  next.injectCylinderPos = Number(
    clamp01(prev.injectCylinderPos + injDir * dt * 0.55).toFixed(3),
  );

  // Station 5 (YV14/YV15) drives Ejector Cylinder
  let ejDir = 0;
  if (cmds[5] === 'A') ejDir += 1;
  if (cmds[5] === 'B') ejDir -= 1;
  next.ejectCylinderPos = Number(
    clamp01(prev.ejectCylinderPos + ejDir * dt * 0.65).toFixed(3),
  );

  const activeLabels: string[] = [];
  BANK_STATION_SPECS.forEach((st, idx) => {
    if (cmds[idx] === 'A') activeLabels.push(st.codeA);
    if (cmds[idx] === 'B') activeLabels.push(st.codeB);
  });

  next.linePressureBar = activeLabels.length > 0 ? 155 : 22;
  next.coilALedOn = cmds[prev.selectedStationIndex] === 'A';
  next.coilBLedOn = cmds[prev.selectedStationIndex] === 'B';
  next.spoolPos =
    cmds[prev.selectedStationIndex] === 'A'
      ? -1
      : cmds[prev.selectedStationIndex] === 'B'
        ? 1
        : 0;
  next.statusArabic =
    activeLabels.length > 0
      ? `الموزع الكبير نشط: ${activeLabels.join(' + ')} — اللمبات الصغيرة مضيئة داخل الفيشات وتدفع الفيرانات المتصلة`
      : 'الموزع الكبير (6 محطات 4/3): جميع المحاور في الوضع الأوسط 0 (Repos) والفيرانات محكومة بانتظار أمر YV';

  return next;
}
