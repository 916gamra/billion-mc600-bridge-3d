export type MachineAssemblyGroupId =
  | 'baseGroup'
  | 'clampingGroup'
  | 'injectionGroup';

export type MachinePartId =
  | 'base_frame'
  | 'hydraulic_power_pack'
  | 'hydraulic_oil_tank'
  | 'lubrication_unit'
  | 'hydraulic_manifold'
  | 'rear_platen'
  | 'fixed_platen'
  | 'tie_bars'
  | 'safety_doors'
  | 'moving_platen'
  | 'toggle_mechanism'
  | 'bakelite_mold'
  | 'ejector_unit'
  | 'injection_carriage'
  | 'barrel_hopper'
  | 'screw_hyd_motor'
  | 'field_sensors'
  | 'manifold_solenoids'
  | 'oil_thermoregulator';

export type MachineCameraPresetId =
  | 'ISOMETRIC'
  | 'SIDE_MANUAL'
  | 'CLAMPING'
  | 'INJECTION'
  | 'HYDRAULIC';

export type SafetyDoorsMode = 'CLOSED' | 'OPEN' | 'HIDDEN';

export interface MaintenancePointRef {
  code: string;
  interval: string;
  lubricant?: string;
  taskArabic: string;
}

export interface MachinePartSpec {
  id: MachinePartId;
  groupId: MachineAssemblyGroupId;
  arabicTitle: string;
  frenchName: string;
  englishName: string;
  accent: string;
  spec: string;
  bakeliteRole: string;
  kinematicRole: string;
  cameraPreset: MachineCameraPresetId;
  phase2ReadyNote: string;
  maintenancePoints: MaintenancePointRef[];
}

export interface MachineGroupMeta {
  id: MachineAssemblyGroupId;
  threeGroupName: string;
  arabicTitle: string;
  frenchTitle: string;
  accent: string;
  summary: string;
}

/**
 * Authentic BILLION H-series maintenance cross-section diagram
 * (Feuillet 5-18: H 280/90 à H 1925/300, édition 23/06/88).
 */
export const MACHINE_MANUAL_DIAGRAM_PATH =
  '/assets/aistudio/Screenshot_20261203-145438_Gallery_f2935830.jpg';

/**
 * Single source of truth for BILLION H 485/140 world coordinates (1 unit ≈ 0.5 m).
 * All sub-assemblies reference these exact constants so tie-bars, platens, toggle
 * pivots, barrel axis, and base leveling pads align with zero gaps or clipping.
 */
export const MACHINE_DIMENSIONS = {
  floorY: 0,
  footHeight: 0.14,
  baseTopY: 1.56,
  baseLength: 12.2,
  baseWidth: 2.32,
  /** Horizontal injection & clamping centerline height (Y) */
  axisY: 2.74,
  /** Tie-bar square half-spacing in Y and Z around (axisY, 0) */
  tieBarHalfY: 0.68,
  tieBarHalfZ: 0.68,
  tieBarRadius: 0.088,
  /** Key X stations (Left = Clamping, Right = Injection — matching BILLION manual 5-18) */
  clampingCylinderRearX: -6.42,
  rearPlatenX: -4.95,
  movingPlatenOpenX: -2.25,
  movingPlatenClosedX: -1.62,
  fixedPlatenX: 0.25,
  nozzleTipX: 0.52,
  barrelStartX: 1.05,
  barrelEndX: 3.72,
  hopperCenterX: 3.42,
  carriageFrontX: 3.85,
  carriageRearX: 5.38,
  hydMotorEndX: 6.42,
  /** Safety doors lateral planes (front +Z, rear -Z) */
  safetyDoorZ: 1.32,
  safetyDoorOpenShiftX: -2.25,
} as const;

export const MACHINE_GROUPS: readonly MachineGroupMeta[] = [
  {
    id: 'baseGroup',
    threeGroupName: 'MachineBaseGroup',
    arabicTitle: '1. القاعدة والهيكل الثابت',
    frenchTitle: 'Bâti, Plateaux Fixes & Centrale Hydraulique',
    accent: '#94a3b8',
    summary:
      'الهيكل الحديدي الثابت الحامل للآلة، يضم خزان الزيت الهيدروليكي HM 46، مجموعة المحرك 18.5 kW والمضخة، وحدة التزييت المركزي، الصفيحتين الثابتتين، الأعمدة الأربعة، وأبواب الأمان الحمراء.',
  },
  {
    id: 'clampingGroup',
    threeGroupName: 'ClampingGroup',
    arabicTitle: '2. وحدة الغلق والركبة المفصلية',
    frenchTitle: 'Unité de Fermeture, Genouillère & Moule Bakélite',
    accent: '#f59e0b',
    summary:
      'تتولى حركة الصفيحة المتحركة عبر آلية الركبة المفصلية الواحدة (Single V-Toggle) المثبّتة بنقطة ارتكاز وسطية (Pivot Central) وأسطوانتين هيدروليكيتين لتوليد قوة غلق 140 طن وتنفيذ التنفيس (Degassing).',
  },
  {
    id: 'injectionGroup',
    threeGroupName: 'InjectionCarriageGroup',
    arabicTitle: '3. وحدة الحقن والعربة المتحركة',
    frenchTitle: 'Unité d’Injection, Fourreau Huile Chaude & Vis Bakélite',
    accent: '#38bdf8',
    summary:
      'عربة الحقن المنزلقة على الزلاجات الأفقية، تضم أسطوانة التلدين والفوهة الملتفة بأنابيب نحاسية لتدوير الزيت الحراري الساخن القادم من Chaudière d’huile المستقلة، القادوس المخروطي، البريمة الحلزونية، والمحرك الهيدروليكي الخلفي.',
  },
] as const;

export const MACHINE_PARTS: readonly MachinePartSpec[] = [
  // ─── 1. MachineBaseGroup ────────────────────────────────────────────────
  {
    id: 'base_frame',
    groupId: 'baseGroup',
    arabicTitle: 'الشاسيه السفلي والهيكل الثابت',
    frenchName: 'Bâti Mécanosoudé & Glissières',
    englishName: 'Welded Steel Base Frame & Slideways',
    accent: '#cbd5e1',
    spec: 'هيكل فولاذي ملحوم عالي الجساءة · 8 أرجل تسوية مانعة للاهتزاز · مجاري انزلاق مقواة',
    bakeliteRole:
      'يمتص قوى رد الفعل الميكانيكية الناتجة عن غلق القالب (140 طن) وحقن الباكيليت عالي الضغط، ويحافظ على المحورية التامة بين وحدة الغلق ووحدة الحقن.',
    kinematicRole: 'هيكل مرجعي ثابت (Static Base) على مستوى الأرضية Y = 0.',
    cameraPreset: 'ISOMETRIC',
    phase2ReadyNote:
      'يحتضن مسارات الانزلاق المرجعية (Glissières 19 & 26) التي تنزلق فوقها كل من الصفيحة المتحركة وعربة الحقن في المرحلة الثانية.',
    maintenancePoints: [
      {
        code: '19',
        interval: 'كل 8 ساعات',
        taskArabic: 'تنظيف والحفاظ على نظافة زلاجات وحدة الغلق (FERMETURE).',
      },
      {
        code: '26',
        interval: 'كل 8 ساعات',
        taskArabic: 'تنظيف والحفاظ على نظافة زلاجات وحدة الحقن (INJECTION).',
      },
    ],
  },
  {
    id: 'hydraulic_power_pack',
    groupId: 'baseGroup',
    arabicTitle: 'المحرك الكهربائي والمضخة والمركم الهيدروليكي',
    frenchName: 'Moteur 18.5 kW, Pompe & Accumulateur',
    englishName: '18.5 kW Electric Motor, Servo Pump & Pressure Accumulator',
    accent: '#3b82f6',
    spec: 'محرك 18.5 kW ثلاثي الطور (مُقاد بـ DELTA VFD-VJ) · مضخة هيدروليكية · مركم ضغط آزوتي · مصفاة خط ضغط',
    bakeliteRole:
      'يولّد التدفق والضغط الهيدروليكي المتناسب (P1 / F1) اللازمين لحركة الغلق والحقن السريع للباكيليت قبل بدء التفاعل الحراري (التصلب) داخل القالب.',
    kinematicRole: 'مجموعة ثابتة داخل تجويف الشاسيه المركزي.',
    cameraPreset: 'HYDRAULIC',
    phase2ReadyNote:
      'سترتبط قراءة الضغط والسرعة بمؤشرات P1 و F1 القادمة من بطاقة MC600AM ومغيّر السرعة VFD-VJ.',
    maintenancePoints: [
      {
        code: '21',
        interval: 'صيانة نوعية ★',
        taskArabic: 'فحص مركم الضغط الهيدروليكي (Accumulateur) دورياً وفق متطلبات السلامة.',
      },
      {
        code: '22',
        interval: 'صيانة نوعية ★',
        taskArabic: 'التحقق الدوري من سلامة عمل المضخة الهيدروليكية وعدم وجود تكهّف.',
      },
      {
        code: '24',
        interval: 'صيانة نوعية ★',
        taskArabic: 'تشحيم محامل المحرك الكهربائي 18.5 kW وفق لوحة المصنّع.',
      },
      {
        code: '25',
        interval: 'صيانة نوعية ★',
        taskArabic: 'استبدال خرطوشة فلتر الضغط عند ظهور مؤشر الانسداد (Colmatage).',
      },
    ],
  },
  {
    id: 'hydraulic_oil_tank',
    groupId: 'baseGroup',
    arabicTitle: 'خزان الزيت الهيدروليكي (HM 46)',
    frenchName: 'Réservoir d’Huile Hydraulique ISO HM 46',
    englishName: 'Hydraulic Oil Reservoir (Mobil DTE 25 / ISO HM 46)',
    accent: '#eab308',
    spec: 'سعة مدمجة بالشاسيه الأيمن · زيت ISO L HM 46 (Mobil DTE 25) · مؤشر مستوى بصري · فلتر رجوع ومصفاة سحب',
    bakeliteRole:
      'تخزين وتبريد وترسيب الزيت الهيدروليكي لضمان استقرار اللزوجة ودقة الضغط طوال دورات إنتاج الباكيليت المستمرة.',
    kinematicRole: 'خزان ثابت مدمج في النصف الأيمن من الشاسيه.',
    cameraPreset: 'HYDRAULIC',
    phase2ReadyNote:
      'يحتوي على مؤشر مستوى بصري ومكان حساس حرارة ومستوى الزيت للمرحلة الثالثة.',
    maintenancePoints: [
      {
        code: '36',
        interval: 'كل 8 ساعات',
        lubricant: 'MOBIL DTE 25 (ISO HM 46)',
        taskArabic: 'فحص مستوى الزيت الهيدروليكي عبر النافذة البصرية وإكماله عند الحاجة.',
      },
      {
        code: '34',
        interval: 'كل 3000 ساعة',
        taskArabic: 'تغيير وتنظيف مصفاة السحب الداخلية (Crépine d’aspiration) للخزان.',
      },
      {
        code: '35',
        interval: 'كل 3000 ساعة',
        lubricant: 'MOBIL DTE 25 (ISO HM 46)',
        taskArabic: 'أخذ عينة من الزيت الهيدروليكي للتحليل المخبري.',
      },
      {
        code: '33',
        interval: 'كل 15000 ساعة ★',
        lubricant: 'MOBIL DTE 25 (ISO HM 46)',
        taskArabic: 'استبدال الزيت الهيدروليكي بالكامل (HM 46) بعد 15000 ساعة تشغيل.',
      },
    ],
  },
  {
    id: 'lubrication_unit',
    groupId: 'baseGroup',
    arabicTitle: 'مضخة التشحيم المركزي الأوتوماتيكي (3L · 220V AC)',
    frenchName: 'Centrale de Graissage Centralisé 3L 220V (MIRAN / IGLAN)',
    englishName: 'Centralized Lubrication Pump (Mobil Vactra 3 · EK112T R3)',
    accent: '#10b981',
    spec: 'خزان شفاف مدرّج 3L (HIGH/LOW) بزيت Mobil Vactra 3 · غطاء أصفر بسلسلة ومصفاة شبكية · محرك 220V AC مزعنف · مانومتر 0–50 kg/cm² · علبة توصيل داخلية (Domino 5P + ريليه ملف نحاسي + ميكروسويتش Crouzet 83106)',
    bakeliteRole:
      'تضمن تزييت مفاصل الركبة (Genouillère) وجلب الصفيحة المتحركة بنبضات مضغوطة (~24.5 kg/cm²) لمنع التآكل والانحشار تحت حمل 140 طن.',
    kinematicRole: 'مجموعة معيارية مستقلة مثبتة أسفل الشاسيه الأيسر وموصولة بأنبوب نحاسي نحو الركبة.',
    cameraPreset: 'HYDRAULIC',
    phase2ReadyNote:
      'التغذية الكهربائية الفعلية بالورشة: MC600AM OIL → EK112T X07 → ريليه EK112T R3 (220V AC) → علبة Domino 5P داخل المضخة، مع إرجاع إنذار نقص الزيت X10 ومفتاح الضغط X11.',
    maintenancePoints: [
      {
        code: '2',
        interval: 'كل 8 ساعات',
        lubricant: 'MOBIL VACTRA 3 (ISO G 150)',
        taskArabic: 'فحص مستوى زيت خزان التزييت المركزي يومياً.',
      },
      {
        code: '15',
        interval: 'كل 8 ساعات',
        taskArabic: 'مراقبة ارتفاع الضغط على مانومتر نظام التزييت المركزي أثناء الضخ.',
      },
      {
        code: '3',
        interval: 'كل 50 ساعة',
        lubricant: 'MOBIL VACTRA 3 (ISO G 150)',
        taskArabic: 'إعادة ملء خزان التزييت المركزي بزيت MOBIL VACTRA 3.',
      },
      {
        code: '1',
        interval: 'كل 3000 ساعة',
        taskArabic: 'تفريغ وتنظيف خزان زيت التزييت المركزي بالكامل.',
      },
    ],
  },
  {
    id: 'hydraulic_manifold',
    groupId: 'baseGroup',
    arabicTitle: 'المجمع الهيدروليكي الجانبي (كتلة الصمامات)',
    frenchName: 'Bloc Hydraulique de Distribution',
    englishName: 'Side Hydraulic Distribution Manifold Block',
    accent: '#a855f7',
    spec: 'كتلة فولاذية مشغّلة CNC · قواعد تركيب صمامات CETOP NG6/NG10 · مقياس ضغط غليسريني · نقاط فحص',
    bakeliteRole:
      'يوزّع الزيت المضغوط نحو أسطوانة الغلق، أسطوانتي الحقن، المحرك الهيدروليكي، والطاردة وفق أوامر صمامات الملفات اللولبية YV.',
    kinematicRole: 'كتلة ثابتة مثبتة على الجنب الأمامي للشاسيه لسهولة الصيانة.',
    cameraPreset: 'HYDRAULIC',
    phase2ReadyNote:
      'مجهّز بـ 6 محطات CETOP مطابقة لجدول الورشة (YV3/YV10 · YV4/YV18 · YV8/YV9 · YV5/YV27 · YV11/YV16 · YV14/YV15) مع صمامي الضغط YP1/YV17 ومانوستات BP01–BP03 وحساس PRS 0-10V.',
    maintenancePoints: [
      {
        code: '29',
        interval: 'صيانة نوعية ★',
        taskArabic: 'فحص خراطيش الترشيح والتأكد من عدم وجود تسريب عند قواعد الصمامات.',
      },
    ],
  },
  {
    id: 'rear_platen',
    groupId: 'baseGroup',
    arabicTitle: 'الصفيحة الخلفية الثابتة (دعامة الغلق)',
    frenchName: 'Plateau Arrière / Sommier',
    englishName: 'Stationary Rear Platen & Tie-Bar Locknuts',
    accent: '#94a3b8',
    spec: 'صفيحة زهر/فولاذ مصبوب عالية السماكة · 4 صواميل ضبط وتثبيت للأعمدة · حوامل مفاصل الركبة الخلفية',
    bakeliteRole:
      'تمثل نقطة الارتكاز الخلفية لأسطوانة الغلق وأذرع الركبة المفصلية، وتتحمل كامل رد فعل شد الأعمدة الأربعة أثناء الإغلاق.',
    kinematicRole: 'ثابتة هيكلياً على الطرف الأيسر للشاسيه (مع إمكانية ضبط سمك القالب ميكانيكياً).',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'تمثل نقطة التثبيت الثابتة لقاعدة أذرع الركبة الخلفية (upperRearLink / lowerRearLink) وأسطوانة الغلق.',
    maintenancePoints: [
      {
        code: '4–5',
        interval: 'كل 300 ساعة',
        lubricant: 'MOBILUX EP1',
        taskArabic: 'تشحيم مشاحم الدعامة الخلفية (Sommier: مشحمة أمامية + مشحمتان خلفيتان).',
      },
      {
        code: '7',
        interval: 'صيانة نوعية ★',
        taskArabic: 'فحص شد صواميل الأعمدة الأربعة (Écrous de colonnes) دورياً.',
      },
    ],
  },
  {
    id: 'fixed_platen',
    groupId: 'baseGroup',
    arabicTitle: 'الصفيحة الوسطى الثابتة (حامل القالب الثابت)',
    frenchName: 'Plateau Fixe Central',
    englishName: 'Heavy Fixed Center Platen',
    accent: '#cbd5e1',
    spec: 'كتلة فولاذية مدعّمة بأضلاع جانبية · فتحة مركزية لفوهة الحقن · ثقوب ربط معيارية لقالب الباكيليت',
    bakeliteRole:
      'تفصل منطقة القالب عن منطقة الحقن، وتحمل النصف الثابت من قالب الباكيليت وتمر عبر فتحتها المركزية فوهة أسطوانة الحقن.',
    kinematicRole: 'جدار ارتكاز ثابت تماماً في مركز الآلة (X = +0.25).',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'يثبت عليها النصف الثابت للقالب (fixedMoldGroup) وتتوقف عندها فوهة الحقن عند تقدم العربة في المرحلة الثانية.',
    maintenancePoints: [
      {
        code: '7',
        interval: 'صيانة نوعية ★',
        taskArabic: 'التأكد من إحكام صواميل الأعمدة ومحاذاة فتحة الفوهة المركزية.',
      },
    ],
  },
  {
    id: 'tie_bars',
    groupId: 'baseGroup',
    arabicTitle: 'الأعمدة الأربعة الموجهة (4 Tie-Bars)',
    frenchName: '4 Colonnes Chromées de Guidage',
    englishName: '4 Chrome-Plated Forged Steel Tie-Bars',
    accent: '#e2e8f0',
    spec: '4 أعمدة فولاذ مطروقة مطلية بالكروم الصلب · تتحمل شد إجمالي 140 طن (1400 kN) · صواميل قفل طرفية',
    bakeliteRole:
      'تضمن توازي الصفيحة المتحركة مع الصفيحة الثابتة بدقة ميكرونية لمنع تسرّب الباكيليت (الرايش / Flash) من خط افتراق القالب.',
    kinematicRole: 'محاور توجيه أفقية ثابتة تمتد بين الصفيحة الخلفية والصفيحة الوسطى.',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'توجه الحركة الخطية النقية لـ movingPlatenGroup على المحور X أثناء محاكاة الفتح والغلق.',
    maintenancePoints: [
      {
        code: '20',
        interval: 'كل 8 ساعات',
        taskArabic: 'تنظيف الأعمدة الأربعة والحفاظ على طبقة التزييت الخفيفة وخلوها من غبار الباكيليت.',
      },
      {
        code: '7',
        interval: 'صيانة نوعية ★',
        taskArabic: 'مراقبة تساوي الشد في صواميل الأعمدة الأربعة.',
      },
    ],
  },
  {
    id: 'safety_doors',
    groupId: 'baseGroup',
    arabicTitle: 'أبواب الأمان المنزلقة (أمامي وخلفي)',
    frenchName: 'Portes de Sécurité Coulissantes (BILLION Rouge)',
    englishName: 'BILLION Red Sliding Safety Doors with Polycarbonate Glazing',
    accent: '#dc2626',
    spec: 'إطار فولاذي مطلي بأحمر BILLION الصناعي · نوافذ بولي كربونات شفافة مقاومة للصدمات · قضبان انزلاق علوية وسفلية',
    bakeliteRole:
      'تحمي المشغّل من منطقة انطباق القالب الساخن (160–185°C) وحركة الركبة العنيفة، وتمنع أي حركة هيدروليكية إذا فُتح الباب.',
    kinematicRole: 'مجموعة فرعية قابلة للانزلاق/الإخفاء داخل baseGroup لتسهيل الفحص.',
    cameraPreset: 'ISOMETRIC',
    phase2ReadyNote:
      'المرحلة الثالثة: سيتم تثبيت حساسات أمان الباب الأمامي (X00/X01) والخلفي (X15/X16) وسقاطة الأمان الهيدروليكي.',
    maintenancePoints: [
      {
        code: 'SAFE',
        interval: 'يومياً قبل التشغيل',
        taskArabic: 'التأكد من سلاسة انزلاق البابين وسلامة قواطع الأمان الميكانيكية والكهربائية.',
      },
    ],
  },

  // ─── 2. ClampingGroup ───────────────────────────────────────────────────
  {
    id: 'moving_platen',
    groupId: 'clampingGroup',
    arabicTitle: 'الصفيحة المتحركة (حامل القالب المتحرك)',
    frenchName: 'Plateau Mobile',
    englishName: 'Sliding Moving Platen with Bronze Guide Bushings',
    accent: '#f59e0b',
    spec: 'صفيحة فولاذية مصبوبة مع 4 جلب برونزية للتوجيه على الأعمدة · زلاجات سفلية برونزية · ثقوب تثبيت القالب',
    bakeliteRole:
      'تحمل النصف المتحرك من قالب الباكيليت وتنقله بسلاسة على الأعمدة الأربعة للفتح والإغلاق وتوليد ضغط الإطباق النهائي.',
    kinematicRole: 'مجموعة حركة خطية (movingPlatenGroup) تتحرك على المحور X داخل clampingGroup.',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'جاهزة للتحريك المباشر عبر إحداثي X المرتبط بدالة زاوية الركبة (Toggle Kinematics) في المرحلة الثانية.',
    maintenancePoints: [
      {
        code: '13–14, 17–18',
        interval: 'كل 300 ساعة',
        lubricant: 'MOBILUX EP1',
        taskArabic: 'تشحيم مشاحم الصفيحة المتحركة (4 مشاحم أمامية و4 مشاحم خلفية) بشحم MOBILUX EP1.',
      },
    ],
  },
  {
    id: 'toggle_mechanism',
    groupId: 'clampingGroup',
    arabicTitle: 'آلية الركبة المفردة V وأسطوانتا الغلق (Single V-Toggle)',
    frenchName: 'Genouillère Simple en V, Ancrage Central & 2 Vérins Hydrauliques',
    englishName: 'Single V-Toggle Linkage, Center Pivot & Dual Clamping Cylinders',
    accent: '#fb923c',
    spec: 'ركبة مفصلية واحدة على شكل V · نقطة تثبيت وسطية (Pivot Central) · الأسطوانة الكبيرة (Vérin Principal) · الأسطوانة الصغيرة المساعدة (Vérin Secondaire)',
    bakeliteRole:
      'تنثني على شكل حرف V عند فتح القالب وتستقيم عند الغلق لتثبيت 140 طن؛ وأثناء التنفيس (Degassing) تتراجع الأسطوانة الكبيرة أولاً ثم تنثني الركبة بعكس اتجاه الإغلاق لتفريغ الغازات.',
    kinematicRole:
      'ميكانيزم كينماتيكي كامل: تراجع Vérin Principal يسبق انثناء ركبة V وحركة Vérin Secondaire.',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'مرتبطة لحظياً بمحاكاة الغلق، الفتح، والتنفيس الفعلي للباكيليت عبر معادلات مثلثات صلبة دقيقة.',
    maintenancePoints: [
      {
        code: '6, 8–10',
        interval: 'كل 300 ساعة',
        lubricant: 'MOBILUX EP1',
        taskArabic: 'تشحيم مشاحم صفيحة ومفاصل الركبة (Plateau d’embiellage: 4 أمامية و4 خلفية).',
      },
    ],
  },
  {
    id: 'bakelite_mold',
    groupId: 'clampingGroup',
    arabicTitle: 'قالب الباكيليت الساخن (مجموعتا مقاومات نجمة ★ 380V)',
    frenchName: 'Moule Bakélite Chaud (2×3 Résistances en Étoile ★ 380V)',
    englishName: 'Heated Thermoset Bakelite Split Mold (Dual 3-Resistor Star Banks)',
    accent: '#f97316',
    spec: 'فولاذ قوالب مقوّى · مجموعتا تسخين منفصلتان (KM1 للنصف الثابت + KM2 للنصف المتحرك) · كل مجموعة تضم 3 مقاومات مربوطة على شكل نجمة (Étoile ★ / Y) بجهد 380V ثلاثي الطور (165–185°C)',
    bakeliteRole:
      'الفرق الجوهري بين الباكيليت (Thermodur) والبلاستيك: في البلاستيك يكون القالب بارداً لتجميد المادة، أما في الباكيليت فيكون القالب ساخناً جداً لأن الحرارة العالية هي التي تُصلّب المادة وتفصلها كيميائياً (Curing). كل فاز 380V يغذي طرف مقاومة بينما تُربط الأطراف المقابلة للمقاومات الثلاث معاً في نقطة النجمة المشتركة ★.',
    kinematicRole:
      'مقسّم إلى fixedMoldGroup (ثابت على Plateau Fixe — يغذّى من KM1) و movingMoldGroup (يتحرك مع Plateau Mobile — يغذّى من KM2).',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'تتغذى مجموعتا المقاومات مباشرة من مخارج 2/T1 و 4/T2 و 6/T3 للكونتاكتورين CJX2-3210 (KM1 و KM2) مع مراقبة الحرارة بثيرموكبلات K4/K5.',
    maintenancePoints: [
      {
        code: 'MOLD ★',
        interval: 'عند كل تغيير إنتاج',
        taskArabic: 'تنظيف خط الافتراق وقنوات التهوية من بقايا الباكيليت المتصلبة وفحص سلامة جسر النجمة ★ ومقاومة العزل للمقاومات الست.',
      },
    ],
  },
  {
    id: 'ejector_unit',
    groupId: 'clampingGroup',
    arabicTitle: 'مجموعة الطاردة الهيدروليكية',
    frenchName: 'Système d’Éjection Hydraulique',
    englishName: 'Central Hydraulic Ejector Cylinder & Plate',
    accent: '#facc15',
    spec: 'أسطوانة طرد هيدروليكية خلف الصفيحة المتحركة · قضيب دفع مركزي · دليلا توجيه متوازيان',
    bakeliteRole:
      'تدفع قطع الباكيليت المتصلبة خارج تجويف القالب المتحرك فور فتح القالب بنعومة لتفادي كسر القطع الهشة.',
    kinematicRole: 'مجموعة فرعية (ejectorGroup) تتحرك مع الصفيحة المتحركة ولها شوط دفع مستقل.',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'المرحلة الثانية/الثالثة: سيتحرك شوط الطاردة للأمام والخلف بإشارتي الصمامين YV07/YV10 وحساسي النهاية X13/X14.',
    maintenancePoints: [
      {
        code: '11–12, 16',
        interval: 'كل 300 ساعة',
        lubricant: 'MOBILUX EP1',
        taskArabic: 'تشحيم مشاحم نظام الطرد الهيدروليكي بشحم MOBILUX EP1.',
      },
    ],
  },

  // ─── 3. InjectionCarriageGroup ──────────────────────────────────────────
  {
    id: 'injection_carriage',
    groupId: 'injectionGroup',
    arabicTitle: 'عربة الحقن وأسطوانتا الدفع الهيدروليكي',
    frenchName: 'Chariot d’Injection & Vérins d’Injection',
    englishName: 'Sliding Injection Carriage, Twin Injection Cylinders & Shift Cylinders',
    accent: '#38bdf8',
    spec: 'عربة منزلقة على زلاجات أفقية · أسطوانتا حقن هيدروليكيتان متناظرتان · أسطوانتا تقريب العربة · محمل دفعي',
    bakeliteRole:
      'تقرّب الفوهة نحو القالب وتدفع البريمة للأمام بضغط وتدفق مضبوطين لحقن عجينة الباكيليت داخل تجويف القالب الساخن.',
    kinematicRole:
      'مجموعة الحركة الرئيسية (injectionGroup) القابلة للتقدم والتراجع على المحور X نحو الصفيحة الثابتة.',
    cameraPreset: 'INJECTION',
    phase2ReadyNote:
      'تضم مجموعة فرعية لعربة الدفع الخلفية لتحريك البريمة خطياً أثناء شوط الحقن والتلقيم في المرحلة الثانية.',
    maintenancePoints: [
      {
        code: '27, 31',
        interval: 'كل 300 ساعة',
        lubricant: 'MOBILUX EP1',
        taskArabic: 'تشحيم مشاحم مجموعة الحقن (Groupe injecteur) بشحم MOBILUX EP1.',
      },
      {
        code: '28, 30',
        interval: 'كل 1000 ساعة',
        lubricant: 'MOBILUX EP1',
        taskArabic: 'تشحيم محمل الدفع (Palier de roulements 28) وفك سدادة التصريف (30) لتسهيل مرور الشحم.',
      },
    ],
  },
  {
    id: 'barrel_hopper',
    groupId: 'injectionGroup',
    arabicTitle: 'أسطوانة الحقن والفوهة (أنابيب نحاسية للزيت الساخن) والقادوس',
    frenchName: 'Fourreau & Buse à Serpentin Cuivre (Huile Chaude) + Trémie',
    englishName: 'Copper Hot-Oil Jacketed Bakelite Barrel, Nozzle & Conical Hopper',
    accent: '#d97736',
    spec: 'أنابيب نحاسية ملتفة حول الأسطوانة (Fourreau) والفوهة (Buse) لتدوير الزيت الحراري الساخن (75–95°C) من Chaudière d’huile المستقلة · قادوس مخروطي لتغذية مسحوق الباكيليت',
    bakeliteRole:
      'في آلة حقن الباكيليت يتم تسخين الحاقن واللولب عبر تدوير زيت حراري ساخن في أنابيب نحاسية تلتف حول الأسطوانة والفوهة بدقة حرارية ناعمة تُبقي العجينة لدنة قابلة للحقن دون أن تتصلّب مبكراً قبل دخولها القالب الساخن.',
    kinematicRole:
      'مثبتة على مقدمة عربة الحقن ومربوطة بخراطيم مرنة حرارية إلى Chaudière d’huile الخارجية؛ تدعم وضع المقطع العرضي (Barrel Cutaway) لكشف البريمة الحلزونية.',
    cameraPreset: 'INJECTION',
    phase2ReadyNote:
      'دائرة التسخين بالزيت للأسطوانة مستقلة كهربائياً عن الخزانة (تُضبط من لوحة Chaudière d’huile)، بينما تُراقب ثيرموكبلات K0–K3 حرارة الفوهة والأسطوانة.',
    maintenancePoints: [
      {
        code: 'CU-OIL',
        interval: 'أسبوعياً',
        taskArabic: 'فحص إحكام وصلات الأنابيب النحاسية والخراطيم الحرارية وتدفق الزيت الساخن القادم من Chaudière d’huile لتفادي تصلّب الباكيليت داخل Fourreau.',
      },
    ],
  },
  {
    id: 'screw_hyd_motor',
    groupId: 'injectionGroup',
    arabicTitle: 'البريمة الحلزونية والمحرك الهيدروليكي الخلفي',
    frenchName: 'Vis de Plastification & Moteur Hydraulique',
    englishName: 'Helical Bakelite Screw & Coaxial Rear Hydraulic Drive Motor',
    accent: '#22d3ee',
    spec: 'بريمة باكيليت ذات نسبة انضغاط منخفضة ومطلية بالكروم · محرك هيدروليكي عالي العزم مركب محورياً بالخلف',
    bakeliteRole:
      'تدوّر البريمة لسحب مسحوق الباكيليت من القادوس وتلدينه بالقصّ المحسوب تحت ضغط خلفي (P2) دون رفع حرارته لحد التصلب المبكر.',
    kinematicRole:
      'مجموعة فرعية (screwGroup) قابلة للدوران حول المحور X وللتراجع/التقدم الخطي أثناء التلقيم والحقن.',
    cameraPreset: 'INJECTION',
    phase2ReadyNote:
      'المرحلة الثانية: دوران البريمة في طور التلقيم؛ المرحلة الثالثة: تركيب حساس سرعة البريمة الحثي X05 على المحور الخلفي.',
    maintenancePoints: [
      {
        code: '32',
        interval: 'صيانة نوعية ★',
        taskArabic: 'فحص سلامة عمل المحرك الهيدروليكي الخلفي (Moteur hydraulique) وخط التصريف (Drain) ومستوى الضوضاء.',
      },
    ],
  },
  {
    id: 'field_sensors',
    groupId: 'baseGroup',
    arabicTitle: 'الحساسات الميدانية والمساطر الخطية (LS · B5 · AD1/AD2 · K0–K5)',
    frenchName: 'Capteurs de Sécurité, Règles Linéaires & Thermocouples',
    englishName: 'Mounted Safety Switches (LS1–LS4), AD1/AD2 Rulers, B5 RPM, K0–K5 & PRS',
    accent: '#22c55e',
    spec: 'قواطع الأبواب LS1/LS3 (X00/X01) و LS2/LS4 (X15/X16) · مسطرة الغلق AD1 · مسطرة الحقن AD2 · حساس البريمة الحثي B5 (X05) · ثيرموكبلات K0–K5 · حساس الضغط PRS',
    bakeliteRole:
      'تراقب سلامة الأبواب، شوط ركبة V بدقة، سرعة تلدين البريمة لمنع احتراق الباكيليت، ودرجات حرارة الفوهة والأسطوانة والقالب.',
    kinematicRole:
      'تتحرك منزلقات المسطرتين AD1 و AD2 لحظياً مع الصفيحة المتحركة والبريمة، وتضيء مؤشرات X00–X14 تزامنياً.',
    cameraPreset: 'ISOMETRIC',
    phase2ReadyNote:
      'مثبتة ميكانيكياً على مواضعها الفعلية بالآلة ومرتبطة بأسلاك المداخل في بطاقة MC600AM.',
    maintenancePoints: [
      {
        code: 'B5 / LS',
        interval: 'كل 300 ساعة',
        taskArabic: 'فحص الخلوص الهوائي لحساس البريمة B5 (1.5–2.5mm) ونظافة عجلات قواطع LS1–LS4.',
      },
    ],
  },
  {
    id: 'manifold_solenoids',
    groupId: 'baseGroup',
    arabicTitle: 'بوبينات الصمامات الهيدروليكية BILLION (YV3–YV27 & BP01–BP03)',
    frenchName: 'Électrovannes BILLION (YV3–YV27), Soupapes YP1/YV17 & Manostats BP',
    englishName: '6 CETOP BILLION Solenoid Stations (YV3–YV27), YP1/YV17 Relief & BP01–BP03',
    accent: '#f43f5e',
    spec: 'جدول الورشة المعتمد: Y00→YV3 (غلق) · Y17→YV4 (قفل 140T) · Y02→YV5/YV5-1 (حقن) · Y06-Y14→YV10 (فتح) · Y03→YV11 (دوران البريمة) · Y01→YV8 (تقدم الفوهة) · Y05→YV9 (تراجع الفوهة) · Y14→YV18 (فك القفل Déverrouillage) · Y07→YV14 (خروج الطاردة) · Y10→YV15 (تراجع الطاردة) · Y04→YV27 (سحب البريمة) + YP1 · YV16 · YV17 · BP01/BP02/BP03',
    bakeliteRole:
      'تحوّل أوامر 24V DC الخارجة من وحدة العزل EK112T إلى توجيه فوري لتدفق الزيت الهيدروليكي وفق جدول مخارج BILLION الحقيقي، بما في ذلك فك القفل YV18 قبل فتح الركبة YV10 أثناء التنفيس.',
    kinematicRole:
      'مربوطة مباشرة بحركات المحاكاة: تضيء بوبينة كل صمام BILLION (YV3, YV4, YV18, YV10, YV8, YV9, YV5, YV11, YV27, YV14, YV15) لحظة تفعيل حركتها الميكانيكية.',
    cameraPreset: 'HYDRAULIC',
    phase2ReadyNote:
      'متطابقة 100% مع جدول مخارج API Presse (Porcheson MC600AM ↔ BILLION) المرفق في مرجع الصور.',
    maintenancePoints: [
      {
        code: 'YV / BP',
        interval: 'شهرياً',
        taskArabic: 'فحص إحكام مقابس DIN 43650 لبوبينات YV3–YV27 واختبار استجابة مانوستات الضغط BP01 (عام) و BP02 (Gava) و BP03 (قفل 140T).',
      },
    ],
  },
  {
    id: 'oil_thermoregulator',
    groupId: 'baseGroup',
    arabicTitle: 'وحدة تسخين وضخ الزيت المستقلة (Chaudière d’huile autonome)',
    frenchName: 'Chaudière d’Huile Thermique Autonome & Pompe de Circulation',
    englishName: 'Standalone External Thermal Oil Boiler & Circulator (Off-Cabinet)',
    accent: '#ea580c',
    spec: 'وحدة تسخين زيت حراري خارجية مستقلة بمضخة تدوير ولوحة تحكم ومنظم حرارة خاص بها (غير مربوطة بخزانة الكهرباء الرئيسية) · تغذي الأنابيب النحاسية حول الأسطوانة والفوهة',
    bakeliteRole:
      'تسخّن الزيت الحراري وتضخّه باستمرار عبر الأنابيب النحاسية الملتفة حول الفوهة وأسطوانة التلدين (Fourreau) للحفاظ على استقرار حرارة عجينة الباكيليت دون تدخّل بطاقة MC600AM.',
    kinematicRole:
      'وحدة أرضية مستقلة متمركزة بجانب/خلف وحدة الحقن ومربوطة بخرطومي ذهاب وعودة حراريين إلى مجمع الأنابيب النحاسية.',
    cameraPreset: 'INJECTION',
    phase2ReadyNote:
      'وحدة مستقلة تماماً (Standalone / Autonome): لها قاطعها وإعداداتها ومنظّمها الحراري الخاص خارج خزانة BILLION الكهربائية.',
    maintenancePoints: [
      {
        code: 'CHAUD.',
        interval: 'كل 50 ساعة',
        taskArabic: 'فحص مستوى الزيت الحراري في خزان Chaudière d’huile وسلامة مضخة التدوير وضبط حرارة الذهاب (75–95°C) حسب نوع مسحوق الباكيليت.',
      },
    ],
  },
] as const;

export function findMachinePartById(
  partId: MachinePartId | null | undefined,
): MachinePartSpec | undefined {
  if (!partId) return undefined;
  return MACHINE_PARTS.find((p) => p.id === partId);
}

export function findMachineGroupById(
  groupId: MachineAssemblyGroupId,
): MachineGroupMeta | undefined {
  return MACHINE_GROUPS.find((g) => g.id === groupId);
}
