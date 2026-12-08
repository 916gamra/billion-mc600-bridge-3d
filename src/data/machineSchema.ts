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
  | 'injection_valves'
  | 'injection_reglettes'
  | 'field_sensors'
  | 'manifold_solenoids'
  | 'oil_thermoregulator';

export type MachineCameraPresetId =
  | 'ISOMETRIC'
  | 'SIDE_MANUAL'
  | 'CLAMPING'
  | 'INJECTION'
  | 'RADIAL_MOTOR'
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
 * Local offline workshop reference photos of the two authentic Telemecanique limit switches:
 *  - ZCP21 / XCKP (Poussoir à roulette): axial roller plunger for direct compression (FC1).
 *  - ZCY45 / XCKJ (Levier à roulette réglable): slotted roller lever for sliding cams (FC2, Réglettes).
 */
export const TELEMECANIQUE_ZCP21_PHOTO_PATH =
  '/assets/aistudio/20261207_144345_49bc50c0.jpg';
export const TELEMECANIQUE_ZCY45_PHOTO_PATH =
  '/assets/aistudio/20261207_144404_6f8be180.jpg';

/**
 * Local offline reference photos of the authentic 5-Cylinder Star Radial-Piston Hydraulic Screw Motor
 * (INTERMOT / Staffa type) used on BILLION injection molding presses.
 */
export const RADIAL_MOTOR_EXTERIOR_PHOTO_PATH =
  '/assets/aistudio/20261207_143944_be996c66.jpg';
export const RADIAL_MOTOR_CUTAWAY_PHOTO_PATH =
  '/assets/aistudio/20261207_144026_e51ec12f.jpg';
export const RADIAL_MOTOR_DIAGRAM_PHOTO_PATH =
  '/assets/aistudio/20261207_144106_9f3fdeb0.jpg';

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
  hopperCenterX: 2.86,
  barrelEndX: 3.74,
  carriageFrontX: 3.76,
  carriageRearX: 5.44,
  hydMotorEndX: 6.68,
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
    arabicTitle: '2. وحدة الغلق الهيدرو-ميكانيكي (Plongeur + Genouillère)',
    frenchTitle: 'Fermeture Hydro-Mécanique (Vérin Plongeur 140T & Genouillère V)',
    accent: '#f59e0b',
    summary:
      'نظام الإغلاق الهيدرو-ميكانيكي الأصيل لآلات BILLION: أسطوانة صغيرة (Vérin d’approche) تفرد ركبة V حتى لمس FC1، ثم يدفع الفيران العملاق (Vérin plongeur 140T) كامل الركبة والبلاتو حتى BP03 (160 Bar) مع إحكام تام بصمام Clapet لمنع تنفس القالب أثناء الحقن.',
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
    spec: 'محرك 18.5 kW + قارنة مرنة (Accouplement) وحاضنة مخروطية (Lanterne) · مضخة ريشية (Pompe à palettes) · صمام سحب كروي بمفتاح أمان (Fin de course Sectoriel OPEN/CLOSED) · مركم آزوت أفقي أزرق طويل خلفي (Accumulateur à vessie N2) + Bloc de sécurité (عزل + Purge + مانومتر) · محدد ضغط رئيسي (Limiteur de pression 160–200 Bar)',
    bakeliteRole:
      'المضخة الريشية تولّد الضغط المستمر بينما يخزّن المركم الآزوتي الخلفي الطويل الزيت المضغوط عبر ضغط كيس غاز النيتروجين (N2 فقط — ممنوع O2!) ليُطلق دفعة التدفق الخارقة لحظة حقن الباكيليت وغلق الركبة ويمتص الضربات الهيدروليكية. إغلاق صمام السحب يفصل المحرك فوراً عبر Fin de course لحماية الريش من الاحتراق الجاف.',
    kinematicRole: 'المحرك والمضخة والـ Lanterne وصمام السحب داخل التجويف المركزي، مع تمدد قارورة الآزوت الزرقاء الأفقية الطويلة على الواجهة الخلفية للشاسيه.',
    cameraPreset: 'HYDRAULIC',
    phase2ReadyNote:
      'يمكنك فتح استوديو «المضخة والآزوت» المستقل لتشريح المضخة الريشية وقارورة الآزوت واختبار انخفاض شحن N2 وإغلاق صمام السحب وتفريغ Purge.',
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
    spec: 'خزان مدمج بالشاسيه الأيمن بزيت ISO HM 46 (Mobil DTE 25) · مؤشر مستوى وحرارة SG-127 مع ترمومتر قرصي (40–55°C مثالي) · عوامة مغناطيسية (Flotteur <35%) · مبرد أنبوبي ماء/زيت نحاسي (Échangeur eau/huile) · مؤشر انسداد الفلتر ΔP (Indicateur de colmatage)',
    bakeliteRole:
      'يحافظ على لزوجة زيت الهيدروليك في المجال المثالي (40–55°C)؛ تجاوز 60°C يُرقّق الزيت ويسبّب تسريبات داخلية تضعف الغلق وسرعة الحقن، بينما يمنع حساس العوامة تشغيل المضخة على الفراغ (Cavitation) التي قد تخدع حساس ΔP للفلتر.',
    kinematicRole: 'خزان ثابت مدمج في النصف الأيمن من الشاسيه مع مبرد ماء/زيت ومؤشر SG-127.',
    cameraPreset: 'HYDRAULIC',
    phase2ReadyNote:
      'مرتبط بدائرة الأمان الحراري ومفتاح مستوى العوامة المغناطيسية ومؤشر Colmatage على الرجوع.',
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
    spec: 'صفيحة زهر/فولاذ مصبوب عالية السماكة · 4 صواميل ضبط وتثبيت للأعمدة · حاضنة الفيران Plongeur العملاق وطوق الجوانات البرونزي (Joints Plongeur) · حامل قاطع الأمان FC2 · مشبك التثبيت بـ 4 براغي (Bride à 4 vis) لبارة حرف L المقلوبة القابلة للضبط من خارج منطقة الخطر',
    bakeliteRole:
      'تمثل نقطة الارتكاز الخلفية لأسطوانة الفيران Plongeur العملاق (140 طن)، وتحمل على جانبها الخارجي مشبك الأربعة براغي (Bride à 4 vis) المثبّت للبارة الأفقية بشكل حرف L المقلوب لضبط شوط الغلق والفتح حسب سُمك القالب بأمان تام من خارج الآلة.',
    kinematicRole: 'ثابتة هيكلياً على الطرف الأيسر للشاسيه وتمر عبر مركزها ساق الفيران Plongeur الصلبة المطلية بالكروم.',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'تحمل على وجهها الأمامي طوق الجوانات البرونزي، وحساس الأمان الثابت FC2، ومشبك البراغي الأربعة لبارة L الثابتة.',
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
    spec: 'إطار فولاذي بأحمر BILLION · نوافذ بولي كربونات · أمان مزدوج: قواطع كهربائية LS1–LS4 (X00/X01/X15/X16) + صمام أمان هيدروليكي ميكانيكي بالكامة (Distributeur à came) مباشرة على سكة الباب الأمامي',
    bakeliteRole:
      'أمان مزدوج مستقل (Redundant Safety): حتى لو تعطل الـ PLC أو التحمت ملامسات الكهرباء، فتح الباب يحرّر كامة Distributeur à came فتُسقط ضغط الزيت للخزان وتمنع حركة القالب فوراً.',
    kinematicRole: 'مجموعة قابلة للانزلاق/الإخفاء مع ضغط فيزيائي فعلي لـ Distributeur à came عند انغلاق الباب الأمامي.',
    cameraPreset: 'ISOMETRIC',
    phase2ReadyNote:
      'يعمل مع قاطعي X00/X01 (الباب الأمامي) و X15/X16 (الباب الخلفي) وصمام الكامة الهيدروليكي الميكانيكي.',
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
      'تحمل النصف المتحرك من قالب الباكيليت؛ تقترب بسرعة عبر ركبة V ثم تُضغط بقوة 140 طن عبر الفيران Plongeur ليظل القالب محكماً بالكامل دون تنفس (0 رايش) طوال الحقن.',
    kinematicRole: 'مجموعة حركة خطية (movingPlatenGroup) على الأعمدة الأربعة تتحرك بمرحلتين متسلسلتين (شوط الركبة + شوط Plongeur).',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'تُدفع خطياً على المحور X عبر محرك الكينماتيك الهيدرو-ميكانيكي solveHydroMechanicalClamping.',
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
    arabicTitle: 'نظام الغلق الهيدرو-ميكانيكي (Plongeur 140T + ركبة V + Clapet)',
    frenchName: 'Fermeture Hydro-Mécanique: Vérin Plongeur 140T, Genouillère V & Clapet Piloté',
    englishName: 'BILLION Hydro-Mechanical Clamping (Approach Cylinder + 140T Plunger Ram + Pilot Check Valve)',
    accent: '#fb923c',
    spec: 'أسطوانة صغيرة سريعة (Vérin d’approche · YV3/YV10) لفرد ركبة V حتى FC1 · فيران خلفي عملاق (Vérin plongeur 140T) بمسامير تنفيس هواء (Purgeurs d’air) · بارة L نائمة قابلة للضبط بمشبك 4 براغي بين قاطعين متحركين معكوسين: FC_VER (الشمال = القالب مسدود) و FC_DEVER (اليمين = القالب مفتوح) · صمام Clapet piloté · BP03 (160 Bar) · قاطع الأمان FC2',
    bakeliteRole:
      'منطق العمل المعكوس: البارة L ثابتة في الشاسيه بينما يتحرك القاطعان FC_VER و FC_DEVER مع حامل الفيران؛ فعند تقدم الفيران (YV4) يصطدم القاطع الشمال FC_VER بلسان البارة L ليؤكد الغلق مع BP03 (160 Bar)، وعند التراجع (YV18) يصطدم القاطع اليمين FC_DEVER فيوقف التراجع مبكراً لتوفير الوقت والزيت. تحذير ميكانيكي حرج: إذا تقدّمت البارة L أكثر من اللازم (+12 mm) فإن الفيران لا يرجع كفاية، فتصطدم الركبة بالقالب قبل استقامتها FC1 بقوة ميكانيكية عمياء (Cric) وحساس BP03 = 0 Bar لا يراقب فيران الركبة!',
    kinematicRole:
      'وحدتان معياريتان (plungerLockCylinderAssembly + vToggleApproachAssembly): تسلسل YV3→FC1→YV4→FC_VER/BP03/Clapet عند الغلق، و YV18→FC_DEVER→YV10 عند الفتح، مع حماية ALM-TOGGLE-CRUSH و FC2 و X14.',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'القاعدة الذهبية لريغلاج البارة L: (1) إبقاء Plongeur متراجعاً وفرد الركبة يدوياً حتى FC1 مع وجود خلوص 2–5 mm بين نصفي القالب؛ (2) تقديم Plongeur ببطء حتى التلامس ووصول BP03 إلى 160 Bar؛ (3) فك البراغي الأربعة من الخارج وتمرير البارة L حتى يلمس طرفها القاطع الشمال FC_VER ثم إعادة الشد.',
    maintenancePoints: [
      {
        code: '6, 8–10',
        interval: 'كل 300 ساعة',
        lubricant: 'MOBILUX EP1',
        taskArabic: 'تشحيم مشاحم مفاصل الركبة ومراقبة إحكام الجوانات البرونزية للفيران Plongeur وعدم تسرّب صمام Clapet.',
      },
      {
        code: 'BARRE-L',
        interval: 'عند كل تغيير قالب',
        taskArabic: 'ضبط بارة حرف L بمشبك الـ 4 براغي وفق القاعدة الذهبية للتحقق من عدم اصطدام الركبة قبل FC1 وحماية القالب من التهرّس.',
      },
    ],
  },
  {
    id: 'bakelite_mold',
    groupId: 'clampingGroup',
    arabicTitle: 'قالب الباكيليت الساخن (صفائح عزل حراري + 6 مقاومات ★ 380V)',
    frenchName: 'Moule Bakélite Chaud (Plaques Isolantes · Cartouches ★ 380V · Évents)',
    englishName: 'Thermally Insulated Heated Bakelite Split Mold (Dual 3-Resistor Star Banks)',
    accent: '#f97316',
    spec: 'فولاذ قوالب مقوّى معزول حرارياً عن الصفائح بـ Plaques isolantes (ألواح عازلة سميكة) · تسخين بخرطوشات (Cartouches chauffantes) في مجموعتين نجمة ★ 380V (KM1 + KM2 · 160–185°C) · تغذية عبر Carotte → Canaux → Seuil ومجاري تنفيس دقيقة Évents (0.02–0.05 mm) · تجويف داخلي لـ Batterie d’éjection و Ressorts de rappel',
    bakeliteRole:
      'الفرق الجوهري بين الباكيليت (Thermodur) والبلاستيك: يُحقن الباكيليت في قالب ساخن جداً (165–185°C) ليتصلب كيميائياً. تحمي ألواح العزل الحراري (Plaques isolantes) صفائح الآلة وزيت الهيدروليك من الحرارة، بينما تسمح قنوات التهوية الدقيقة (Évents) بخروج الهواء والغازات دون خروج المادة، وتدفع البطارية الداخلية المسامير القاذفة (Éjecteurs) مدعومةً بروسورات الإرجاع (Ressorts de rappel).',
    kinematicRole:
      'مقسّم إلى fixedMoldGroup (ثابت على Plateau Fixe — يغذّى من KM1) و movingMoldGroup (يتحرك مع Plateau Mobile — يغذّى من KM2 ويحتضن Batterie d’éjection + Ressorts de rappel).',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'تتغذى مجموعتا المقاومات مباشرة من مخارج 2/T1 و 4/T2 و 6/T3 للكونتاكتورين CJX2-3210 (KM1 و KM2) مع مراقبة الحرارة بثيرموكبلات K4/K5.',
    maintenancePoints: [
      {
        code: 'MOLD ★',
        interval: 'عند كل تغيير إنتاج',
        taskArabic: 'تنظيف خط الافتراق ومجاري الـ Évents (0.02–0.05 mm) من بقايا الباكيليت المتصلبة وفحص سلامة جسر النجمة ★ ومقاومة العزل وألواح العزل الحراري.',
      },
    ],
  },
  {
    id: 'ejector_unit',
    groupId: 'clampingGroup',
    arabicTitle: 'مجموعة الطاردة الهيدروليكية وبطارية القذف والروسورات',
    frenchName: 'Vérin d’Éjection, Accouplement Rapide, Batterie d’Éjection & Ressorts de Rappel',
    englishName: 'Hydraulic Ejector Cylinder Coupled to Mold Ejector Battery & Return Springs',
    accent: '#facc15',
    spec: 'أسطوانة طرد هيدروليكية (Vérin d’éjection · YV14/YV15) · جلبة وصل سريع (Accouplement rapide) متصلة بـ Batterie d’éjection داخل القالب المتحرك · 4 مسامير طرد (Éjecteurs) · نوابض إرجاع حلزونية (Ressorts de rappel) · قاطع الأمان الخلفي X14',
    bakeliteRole:
      'يدفع فيران الطاردة بالآلة البطارية الثنائية داخل القالب المتحرك (Batterie d’éjection) فتخرج المسامير (Éjecteurs) لطرد قطعة الباكيليت الساخنة الصلبة، بينما تنضغط نوابض الإرجاع (Ressorts de rappel) لتُعيد المسامير بالكامل عند التراجع وتحمي القالب حتى عند فكه؛ كما يمنع حساس X14 غلق القالب (ALM-EJECT) قبل تمام التراجع.',
    kinematicRole: 'يدفع Vérin d’éjection البطارية الداخلية للقالب المتحرك تزامنياً، فتنضغط الـ Ressorts de rappel وتبرز مسامير الـ Éjecteurs من التجويف.',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'مربوطة مباشرة بإنترلوك الخطر ALM-EJECT في المحاكاة وبصمامي YV14/YV15 وحساسَي X13/X14 وبطارية الطاردة الداخلية بالقالب.',
    maintenancePoints: [
      {
        code: '11–12, 16',
        interval: 'كل 300 ساعة',
        lubricant: 'MOBILUX EP1',
        taskArabic: 'تشحيم مشاحم نظام الطرد الهيدروليكي وفحص عدم انكسار أو ارتخاء Ressorts de rappel وتزييت أعمدة توجيه البطارية بشحم MOBILUX EP1.',
      },
    ],
  },

  // ─── 3. InjectionCarriageGroup ──────────────────────────────────────────
  {
    id: 'injection_carriage',
    groupId: 'injectionGroup',
    arabicTitle: 'عربة الحقن وأسطوانتا الدفع وتراجع الفوهة (Ponton / Recul Buse)',
    frenchName: 'Chariot d’Injection, Vérins d’Injection & Vérin de Ponton (Recul Buse YV8/YV9)',
    englishName: 'Sliding Injection Carriage, Twin Injection Cylinders & Nozzle Pullback Cylinders',
    accent: '#38bdf8',
    spec: 'عربة منزلقة · أسطوانتا حقن هيدروليكيتان متناظرتان (YV5/YV27) مجهّزتان بمسامير تنفيس الهواء النحاسية (Purgeurs d’air) · أسطوانتا تحريك الفوهة (Vérins de ponton · YV8/YV9)',
    bakeliteRole:
      'تقرّب الفوهة نحو القالب عند الحقن (YV8) ثم تسحب العربة للخلف فوراً (Recul buse · YV9) لعزل الفوهة عن القالب الساخن جداً (175°C) ومنع تصلّب الباكيليت داخل رأس الفوهة. عند التوقف الطويل تُسحب الفوهة ويتم التفريغ السريع للهواء (Purge à l’air) مع تبريد الزيت الحراري نحو 50°C.',
    kinematicRole:
      'مجموعة الحركة الرئيسية (injectionGroup) تنزلق على المحور X بين قاطع التقدم FC_BUSE_AV (X06) وقاطع العزل الحراري FC_BUSE_AR (X07).',
    cameraPreset: 'INJECTION',
    phase2ReadyNote:
      'تحمل على جانبها الأمامي كتلة صمامات الحقن الهيدروليكية والمسطرة العليا لضبط شوط البريمة.',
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
    arabicTitle: 'أسطوانة الحقن والمنطقة الباردة المخدّدة (Zone froide à rainures) والقادوس',
    frenchName: 'Fourreau Huile Chaude, Zone Froide Rainurée, Trémie, Racleurs & Lumière de Purge',
    englishName: 'Hot-Oil Jacketed Bakelite Barrel, Water-Cooled Grooved Throat, Rear Racleurs & Purge Slot',
    accent: '#d97736',
    spec: 'أنابيب نحاسية للزيت الساخن (80–100°C) حول الأسطوانة (Fourreau) · عنق تغذية مبرّد بالماء ومخدّد داخلياً (Zone froide à rainures longitudinales) تحت القادوس · مانعات تسرب خلفية (Racleurs) وفتحة تصريف سفلية (Lumière de purge) تحمي المحامل من مسحوق الباكيليت',
    bakeliteRole:
      'تعتمد تغذية الباكيليت على الاحتكاك التفاضلي (Friction différentielle): تلتصق البودرة نسبياً بأخاديد المنطقة الباردة المبرّدة بالماء بينما تنزلق بسلاسة على سطح اللولب المصقول فتندفع للأمام بدل الدوران في مكانها. خلف القادوس، تصرّف فتحة Lumière de purge أي غبار متسرب قبل وصوله إلى الـ Racleurs والمحامل.',
    kinematicRole:
      'مثبتة على مقدمة عربة الحقن؛ موقع القادوس (X = 2.86) مضبوط هندسياً لتبقى الفيلات حلزونياً تحته وأمامه حتى في أقصى نقطة أمامية أو خلفية للفيس.',
    cameraPreset: 'INJECTION',
    phase2ReadyNote:
      'دائرة التسخين بالزيت للأسطوانة مستقلة كهربائياً عن الخزانة (تُضبط من لوحة Chaudière d’huile)، بينما تُراقب ثيرموكبلات K0–K3 حرارة الفوهة والأسطوانة.',
    maintenancePoints: [
      {
        code: 'CU-OIL',
        interval: 'أسبوعياً',
        taskArabic: 'فحص تدفق ماء تبريد عنق القادوس (Zone froide)، تنظيف فتحة Lumière de purge، وفحص سلامة الـ Racleurs والأنابيب النحاسية.',
      },
    ],
  },
  {
    id: 'screw_hyd_motor',
    groupId: 'injectionGroup',
    arabicTitle: 'بريمة الباكيليت (ضغط منخفض ~1.15:1) والمحرك الهيدروليكي النجمي',
    frenchName: 'Vis Bakélite (Taux 1.15:1 · Pas à Droite · Sens Anti-Horaire) & Moteur Radial 5 Pistons',
    englishName: 'Low-Compression Bakelite Screw (CCW from Nozzle) & 5-Cylinder Star Hydraulic Motor',
    accent: '#22d3ee',
    spec: 'لولب باكيليت بنسب ضغط منخفضة (~1:1 إلى 1.2:1) ورأس مخروطي قصير · فيلتاج يميني (Pas à droite) طويل يبقى دائماً تحت القادوس · دوران عكس عقارب الساعة (Sens anti-horaire من جهة الفوهة) · محرك هيدروليكي نجمي بـ 5 مكابس شعاعية (INTERMOT) وحساس B5 (X05)',
    bakeliteRole:
      'عكس فيس البلاستيك، يتميز فيس الباكيليت بقلب شبه متساوي العمق (ضغط منخفض) ورأس مخروطي قصير لمنع احتراق المادة أو تصلبها بالقصّ، مع فيلتاج طويل لا ينكشف خلفه العمود الأملس تحت القادوس أبداً. تحذير حرج: يُمنع منعاً كلياً تدوير الفيس في مكانه والماكينة متوقفة لأن الاحتكاك يرفع الحرارة ويصلّب الباكيليت فوراً؛ بل يجب التفريغ السريع (Purge à l’air) وسحب الفوهة (Recul buse).',
    kinematicRole:
      'يدور عكس عقارب الساعة (من جهة الفوهة) عند التعمار YV11 مع حركة المحرك النجمي ومكابسه الخمسة، ويتوقف عن الدوران تماماً أثناء الحقن YV5.',
    cameraPreset: 'RADIAL_MOTOR',
    phase2ReadyNote:
      'تُضبط سرعته مباشرة عبر صمام تدفق المحرك (Vitesse Vis) ويقرأ حساس B5 (X05) دورانه نحو بطاقة MC600AM.',
    maintenancePoints: [
      {
        code: '32',
        interval: 'صيانة نوعية ★',
        taskArabic: 'فحص سلامة المحرك الهيدروليكي النجمي (Drain نظيف)، وتنظيف الفيس بـ Purge à l’air قبل أي توقف طويل.',
      },
    ],
  },
  {
    id: 'injection_valves',
    groupId: 'injectionGroup',
    arabicTitle: 'كتلة صمامات ضبط الحقن والباكيليت (الضغط المعاكس والتدفق والسرعة)',
    frenchName: 'Bloc de Régulation Injection: Contre-Pression, Débit Injection & Vitesse Vis',
    englishName: 'Bakelite Hydraulic Control Valves (Back-Pressure + Gauge, Injection Flow, Screw RPM)',
    accent: '#f59e0b',
    spec: '3 صمامات هيدروليكية يدوية مركبة على الجنب الأمامي لعربة الحقن: صمام الضغط المعاكس (Soupape de Contre-Pression 0–35 Bar) بمقبض نحاسي Molette ومانومتر دائري حي 0–40 Bar · صمام سرعة وتدفق الحقن (Régulateur de Débit d’Injection 15–100%) بعجلة زرقاء مدرّجة · صمام سرعة محرك البريمة (Régulateur Vitesse Vis 20–100%)',
    bakeliteRole:
      '1) صمام الضغط المعاكس (Contre-pression) يخنق رجوع الزيت من أسطوانة الحقن أثناء تراجع اللولب فيمنع تراجعه بسرعة، يدمج الباكيليت ويطرد الهواء من القادوس ويثبّت وزن الجرعة (تحذير فوق 22 Bar: حرارة القصّ قد تُصلّب الباكيليت داخل الأنبوب!). 2) صمام التدفق (Débit d’injection) يضبط سرعة دفع اللولب للأمام: البطيء جداً (<30%) يُصلّب المادة في القنوات، والسريع جداً (>85%) يسبب احتراقاً بالاحتكاك (Brûlures).',
    kinematicRole:
      'تتحرك الكتلة مع عربة الحقن؛ تدور مقابضها الثلاثة وتتحرك إبرة مانومتر الضغط المعاكس لحظياً مع سلايدرات الضبط وحالة التعبئة.',
    cameraPreset: 'INJECTION',
    phase2ReadyNote:
      'موصولة بأنابيب هيدروليكية صلبة مباشرة مع خط عودة أسطوانة الحقن (Contre-pression) وخط دفع الحقن (Débit) وخط المحرك الهيدروليكي الخلفي (Vitesse Vis).',
    maintenancePoints: [
      {
        code: 'VALV-INJ',
        interval: 'شهرياً',
        taskArabic: 'تصفير ومعايرة مانومتر الضغط المعاكس (0–40 Bar) والتأكد من سلاسة دوران عجلات الضبط اليدوية دون تسرّب عند الجوانات.',
      },
    ],
  },
  {
    id: 'injection_reglettes',
    groupId: 'injectionGroup',
    arabicTitle: 'مساطر الضبط الميكانيكية وقواطع Telemecanique ZCY45 (البريمة والفوهة)',
    frenchName: 'Réglettes Graduées, Cales Réglables & 4 Fins de Course Telemecanique ZCY45',
    englishName: 'Screw & Carriage Graduated Mechanical Rails (Réglettes) with 4 Telemecanique ZCY45 Switches',
    accent: '#06b6d4',
    spec: 'مسطرة علوية لشوط البريمة (Réglette Vis 0–180mm) تحمل قاطع نهاية الحقن الثابت FC_INJ وقاطع الجرعة المنزلق FC_DOS المثبّت على كامة قابلة للضبط اليدوي (Cale réglable بمسمار نحاسي) + مسطرة سفلية ثابتة على الشاسيه لعربة الفوهة تحمل X06 (FC_BUSE_AV) و X07 (FC_BUSE_AR)',
    bakeliteRole:
      'في آلات BILLION الكلاسيكية يتم تحديد حجم جرعة الباكيليت (Dosage) ميكانيكياً عبر تحريك وتثبيت كامة FC_DOS على المسطرة المدرّجة، بينما يضمن قاطعا X06 و X07 تلامس الفوهة عند الحقن وتراجعها للعزل الحراري عن القالب الساخن. جميع القواطع من طراز Telemecanique ZCY45 (Levier à roulette réglable) المخصّص للانزلاق المماسي وتضيء فقط عند التلامس الفيزيائي الفعلي للكامة مع العجلة المطاطية.',
    kinematicRole:
      'المسطرة العليا تتحرك مع عربة الحقن وتنزلق كامة FC_DOS حياً مع سلايدر الضبط، بينما المسطرة السفلية ثابتة على الشاسيه وتصطدم عجلتاها بكامة مقدمة العربة (0 فراغ هوائي).',
    cameraPreset: 'INJECTION',
    phase2ReadyNote:
      'ترسل إشارات تلامس فورية (FC_INJ · FC_DOS · X06 · X07) إلى مدخلات بطاقة MC600AM لإيقاف التعبئة وتأكيد وضعية الفوهة.',
    maintenancePoints: [
      {
        code: 'REG-ZCY45',
        interval: 'كل 300 ساعة',
        taskArabic: 'تنظيف مجرى المساطر المدرّجة من غبار الباكيليت، التأكد من شد مسمار كامة FC_DOS، وفحص نعومة دوران عجلات Telemecanique ZCY45.',
      },
    ],
  },
  {
    id: 'field_sensors',
    groupId: 'baseGroup',
    arabicTitle: 'الحساسات الميدانية وقواطع Telemecanique (ZCP21 & ZCY45 · BP03 · AD1/AD2)',
    frenchName: 'Fins de Course Telemecanique (ZCP21/ZCY45), Pressostat BP03 & Règles AD1/AD2',
    englishName: 'Authentic Telemecanique ZCP21 (Compression) & ZCY45 (Sliding) Switches, BP03, LS1–LS4, AD1/AD2 & K0–K5',
    accent: '#22c55e',
    spec: 'قاطع ضغط مباشر ZCP21 لـ FC1 فوق ركبة V · قاطعا بارة L المتحركان مع الفيران (Telemecanique ZCY45): FC_VER (الشمال = غلق القالب) و FC_DEVER (اليمين = فتح القالب وتقليص الشوط) يحصران طرف البارة L الثابتة بمشبك 4 براغي · قاطع الأمان الأحمر FC2 (خط أحمر لحماية الجوانات) · حساس BP03 (160 Bar) · مساطر الحقن (FC_INJ/FC_DOS/X06/X07) · قواطع الأبواب LS1–LS4 · AD1/AD2 · B5 · K0–K5',
    bakeliteRole:
      'تفرّق الآلة بدقة بين قواطع الإنتاج اليومي (FC_VER و FC_DEVER على البارة L لتكييف الشوط مع سُمك القالب وتوفير وقت الدورة وزيت الهيدروليك) وبين قاطع الأمان الحرج FC2 الذي يقطع YV4 فوراً قبل خروج الفيران من الجوانات حتى لو أُسيء ضبط البارة L أو فُكّ القالب.',
    kinematicRole:
      'تنضغط أسطوانة FC1 وتنحرف أذرع ZCY45 (بما فيها FC_VER نحو اليسار عند الغلق و FC_DEVER نحو اليمين عند الفتح) لحظياً عند الاصطدام الفيزيائي الفعلي بطرف البارة L.',
    cameraPreset: 'CLAMPING',
    phase2ReadyNote:
      'تغطي كافة نقاط الأمان والتزامن في الآلة: الغلق والبارة L (FC1 / FC_VER / FC_DEVER / BP03 / FC2)، الحقن (FC_INJ/FC_DOS/X06/X07)، الأبواب (LS1–LS4)، والدوران (B5).',
    maintenancePoints: [
      {
        code: 'FC_VER / FC_DEVER / FC2',
        interval: 'كل 300 ساعة وعند تغيير القالب',
        taskArabic: 'التأكد من إحكام البراغي الأربعة للبارة L، والتحقق من تلامس FC_DEVER عند الفتح و FC_VER عند 160 Bar، واختبار استجابة قاطع الأمان FC2.',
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
    arabicTitle: 'مسخّن ومبرّد الزيت الحراري 380V (Thermorégulateur d’huile)',
    frenchName: 'Thermorégulateur 380V · Huile Caloporteuse · Flotteur FC & Serpentin Eau',
    englishName: 'Standalone 380V Thermal-Oil Thermoregulator (Closed-Loop Heat & Water Cooling)',
    accent: '#ea580c',
    spec: 'وحدة 380V مستقلة تعمل بـ Huile caloporteuse في دائرة مغلقة مستمرة: مضخة تروس (Pompe à engrenages) ← شوديير بمقاومات غاطسة (Thermoplongeurs 380V) ← فوهة وأنبوب الحقن ← خزان + عوامة ميكانيكية بقضيب يرفع Fin de course في الهواء البارد + سيرپونتان تبريد بالماء وصمام آلي (Électrovanne)',
    bakeliteRole:
      'تضخّ الزيت الحراري باستمرار من الثانية الأولى لتسخين العجينة عند البدء، ثم تفتح تلقائياً صمام الماء البارد داخل السيرپونتان النحاسي عند ارتفاع الحرارة بفعل احتكاك لولب الباكيليت.',
    kinematicRole:
      'وحدة أرضية مستقلة متمركزة بجانب وحدة الحقن ومربوطة بخرطومي ذهاب وعودة حراريين مفصولين 100% عن خراطيم الماء البارد لـ Zone froide.',
    cameraPreset: 'INJECTION',
    phase2ReadyNote:
      'تمت إضافة استوديو 3D مخصص لمسخن الزيت (تبويب «مسخن الزيت») يتيح فحص العوّامة وقطع 380V وتجربة هبوط الزيت وتبريد السيرپونتان.',
    maintenancePoints: [
      {
        code: 'FC-NIV / 380V',
        interval: 'أسبوعياً',
        taskArabic: 'استخدام زيت Huile caloporteuse فقط (مقاوم للتفحم حتى 200°C)، فحص حرية حركة العوّامة وقاطع Fin de course العلوي البعيد عن الحرارة، ونظافة صمام الماء البارد.',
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
