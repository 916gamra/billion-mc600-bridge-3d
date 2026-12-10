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
  | 'rear_enclosure'
  | 'moving_platen'
  | 'plunger_lock_cylinder'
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
  | 'HYDRAULIC'
  | 'JB_CLAMPING'
  | 'JB_INJECTION'
  | 'JB_HYDRAULIC'
  | 'JB_THERMAL'
  | 'JB_SOLENOIDS'
  | 'JB_POWER';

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
  movingPlatenClosedX: -1.46,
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

function pt(
  code: string,
  interval: string,
  taskArabic: string,
  lubricant?: string,
): MaintenancePointRef {
  return lubricant ? { code, interval, lubricant, taskArabic } : { code, interval, taskArabic };
}

function partSpec(
  id: MachinePartId,
  groupId: MachineAssemblyGroupId,
  arabicTitle: string,
  frenchName: string,
  englishName: string,
  accent: string,
  cameraPreset: MachineCameraPresetId,
  spec: string,
  bakeliteRole: string,
  kinematicRole: string,
  phase2ReadyNote: string,
  maintenancePoints: MaintenancePointRef[],
): MachinePartSpec {
  return {
    id,
    groupId,
    arabicTitle,
    frenchName,
    englishName,
    accent,
    spec,
    bakeliteRole,
    kinematicRole,
    cameraPreset,
    phase2ReadyNote,
    maintenancePoints,
  };
}

export const MACHINE_PARTS: readonly MachinePartSpec[] = [
  // ─── 1. MachineBaseGroup ────────────────────────────────────────────────
  partSpec(
    'base_frame',
    'baseGroup',
    'الشاسيه السفلي والهيكل الثابت',
    'Bâti Mécanosoudé & Glissières',
    'Welded Steel Base Frame & Slideways',
    '#cbd5e1',
    'ISOMETRIC',
    'هيكل فولاذي ملحوم عالي الجساءة · 8 أرجل تسوية مانعة للاهتزاز · مجاري انزلاق مقواة',
    'يمتص قوى رد الفعل الميكانيكية الناتجة عن غلق القالب (140 طن) وحقن الباكيليت عالي الضغط، ويحافظ على المحورية التامة بين وحدة الغلق ووحدة الحقن.',
    'هيكل مرجعي ثابت (Static Base) على مستوى الأرضية Y = 0.',
    'يحتضن مسارات الانزلاق المرجعية (Glissières 19 & 26) التي تنزلق فوقها كل من الصفيحة المتحركة وعربة الحقن في المرحلة الثانية.',
    [
      pt('19', 'كل 8 ساعات', 'تنظيف والحفاظ على نظافة زلاجات وحدة الغلق (FERMETURE).'),
      pt('26', 'كل 8 ساعات', 'تنظيف والحفاظ على نظافة زلاجات وحدة الحقن (INJECTION).'),
    ],
  ),
  partSpec(
    'hydraulic_power_pack',
    'baseGroup',
    'المحرك الكهربائي والمضخة والمركم الهيدروليكي',
    'Moteur 18.5 kW, Pompe & Accumulateur',
    '18.5 kW Electric Motor, Servo Pump & Pressure Accumulator',
    '#3b82f6',
    'HYDRAULIC',
    'محرك 18.5 kW + قارنة مرنة (Accouplement) وحاضنة مخروطية (Lanterne) · مضخة ريشية (Pompe à palettes) · صمام سحب كروي بمفتاح أمان (Fin de course Sectoriel OPEN/CLOSED) · مركم آزوت أفقي أزرق طويل خلفي (Accumulateur à vessie N2) + Bloc de sécurité (عزل + Purge + مانومتر) · محدد ضغط رئيسي (Limiteur de pression 160–200 Bar)',
    'المضخة الريشية تولّد الضغط المستمر بينما يخزّن المركم الآزوتي الخلفي الطويل الزيت المضغوط عبر ضغط كيس غاز النيتروجين (N2 فقط — ممنوع O2!) ليُطلق دفعة التدفق الخارقة لحظة حقن الباكيليت وغلق الركبة ويمتص الضربات الهيدروليكية. إغلاق صمام السحب يفصل المحرك فوراً عبر Fin de course لحماية الريش من الاحتراق الجاف.',
    'المحرك والمضخة والـ Lanterne وصمام السحب داخل التجويف المركزي، مع تمدد قارورة الآزوت الزرقاء الأفقية الطويلة على الواجهة الخلفية للشاسيه.',
    'يمكنك فتح استوديو «المضخة والآزوت» المستقل لتشريح المضخة الريشية وقارورة الآزوت واختبار انخفاض شحن N2 وإغلاق صمام السحب وتفريغ Purge.',
    [
      pt('21', 'صيانة نوعية ★', 'فحص مركم الضغط الهيدروليكي (Accumulateur) دورياً وفق متطلبات السلامة.'),
      pt('22', 'صيانة نوعية ★', 'التحقق الدوري من سلامة عمل المضخة الهيدروليكية وعدم وجود تكهّف.'),
      pt('24', 'صيانة نوعية ★', 'تشحيم محامل المحرك الكهربائي 18.5 kW وفق لوحة المصنّع.'),
      pt('25', 'صيانة نوعية ★', 'استبدال خرطوشة فلتر الضغط عند ظهور مؤشر الانسداد (Colmatage).'),
    ],
  ),
  partSpec(
    'hydraulic_oil_tank',
    'baseGroup',
    'خزان الزيت الهيدروليكي (HM 46)',
    'Réservoir d’Huile Hydraulique ISO HM 46',
    'Hydraulic Oil Reservoir (Mobil DTE 25 / ISO HM 46)',
    '#eab308',
    'HYDRAULIC',
    'خزان مدمج بالشاسيه الأيمن بزيت ISO HM 46 (Mobil DTE 25) · مؤشر مستوى وحرارة SG-127 مع ترمومتر قرصي (40–55°C مثالي) · عوامة مغناطيسية (Flotteur <35%) · مبرد أنبوبي ماء/زيت نحاسي (Échangeur eau/huile) · مؤشر انسداد الفلتر ΔP (Indicateur de colmatage)',
    'يحافظ على لزوجة زيت الهيدروليك في المجال المثالي (40–55°C)؛ تجاوز 60°C يُرقّق الزيت ويسبّب تسريبات داخلية تضعف الغلق وسرعة الحقن، بينما يمنع حساس العوامة تشغيل المضخة على الفراغ (Cavitation) التي قد تخدع حساس ΔP للفلتر.',
    'خزان ثابت مدمج في النصف الأيمن من الشاسيه مع مبرد ماء/زيت ومؤشر SG-127.',
    'مرتبط بدائرة الأمان الحراري ومفتاح مستوى العوامة المغناطيسية ومؤشر Colmatage على الرجوع.',
    [
      pt('36', 'كل 8 ساعات', 'فحص مستوى الزيت الهيدروليكي عبر النافذة البصرية وإكماله عند الحاجة.', 'MOBIL DTE 25 (ISO HM 46)'),
      pt('34', 'كل 3000 ساعة', 'تغيير وتنظيف مصفاة السحب الداخلية (Crépine d’aspiration) للخزان.'),
      pt('35', 'كل 3000 ساعة', 'أخذ عينة من الزيت الهيدروليكي للتحليل المخبري.', 'MOBIL DTE 25 (ISO HM 46)'),
      pt('33', 'كل 15000 ساعة ★', 'استبدال الزيت الهيدروليكي بالكامل (HM 46) بعد 15000 ساعة تشغيل.', 'MOBIL DTE 25 (ISO HM 46)'),
    ],
  ),
  partSpec(
    'lubrication_unit',
    'baseGroup',
    'مضخة التشحيم المركزي الأوتوماتيكي (3L · 220V AC)',
    'Centrale de Graissage Centralisé 3L 220V (MIRAN / IGLAN)',
    'Centralized Lubrication Pump (Mobil Vactra 3 · EK112T R3)',
    '#10b981',
    'HYDRAULIC',
    'خزان شفاف مدرّج 3L (HIGH/LOW) بزيت Mobil Vactra 3 · غطاء أصفر بسلسلة ومصفاة شبكية · محرك 220V AC مزعنف · مانومتر 0–50 kg/cm² · علبة توصيل داخلية (Domino 5P + ريليه ملف نحاسي + ميكروسويتش Crouzet 83106)',
    'تضمن تزييت مفاصل الركبة (Genouillère) وجلب الصفيحة المتحركة بنبضات مضغوطة (~24.5 kg/cm²) لمنع التآكل والانحشار تحت حمل 140 طن.',
    'مجموعة معيارية مستقلة مثبتة أسفل الشاسيه الأيسر وموصولة بأنبوب نحاسي نحو الركبة.',
    'التغذية الكهربائية الفعلية بالورشة: MC600AM OIL → EK112T X07 → ريليه EK112T R3 (220V AC) → علبة Domino 5P داخل المضخة، مع إرجاع إنذار نقص الزيت X10 ومفتاح الضغط X11.',
    [
      pt('2', 'كل 8 ساعات', 'فحص مستوى زيت خزان التزييت المركزي يومياً.', 'MOBIL VACTRA 3 (ISO G 150)'),
      pt('15', 'كل 8 ساعات', 'مراقبة ارتفاع الضغط على مانومتر نظام التزييت المركزي أثناء الضخ.'),
      pt('3', 'كل 50 ساعة', 'إعادة ملء خزان التزييت المركزي بزيت MOBIL VACTRA 3.', 'MOBIL VACTRA 3 (ISO G 150)'),
      pt('1', 'كل 3000 ساعة', 'تفريغ وتنظيف خزان زيت التزييت المركزي بالكامل.'),
    ],
  ),
  partSpec(
    'hydraulic_manifold',
    'baseGroup',
    'المجمع الهيدروليكي الجانبي (كتلة الصمامات)',
    'Bloc Hydraulique de Distribution',
    'Side Hydraulic Distribution Manifold Block',
    '#a855f7',
    'HYDRAULIC',
    'كتلة فولاذية مشغّلة CNC · قواعد تركيب صمامات CETOP NG6/NG10 · مقياس ضغط غليسريني · نقاط فحص',
    'يوزّع الزيت المضغوط نحو أسطوانة الغلق، أسطوانتي الحقن، المحرك الهيدروليكي، والطاردة وفق أوامر صمامات الملفات اللولبية YV.',
    'كتلة ثابتة مثبتة على الجنب الأمامي للشاسيه لسهولة الصيانة.',
    'مجهّز بـ 6 محطات CETOP مطابقة لجدول الورشة (YV3/YV10 · YV4/YV18 · YV8/YV9 · YV5/YV27 · YV11/YV16 · YV14/YV15) مع صمامي الضغط YP1/YV17 ومانوستات BP01–BP03 وحساس PRS 0-10V.',
    [pt('29', 'صيانة نوعية ★', 'فحص خراطيش الترشيح والتأكد من عدم وجود تسريب عند قواعد الصمامات.')],
  ),
  partSpec(
    'rear_platen',
    'baseGroup',
    'الصفيحة الخلفية الثابتة (دعامة الغلق)',
    'Plateau Arrière / Sommier',
    'Stationary Rear Platen & Tie-Bar Locknuts',
    '#94a3b8',
    'CLAMPING',
    'صفيحة زهر/فولاذ مصبوب عالية السماكة · 4 صواميل ضبط وتثبيت للأعمدة · حاضنة الفيران Plongeur العملاق وطوق الجوانات البرونزي (Joints Plongeur) · حامل قاطع الأمان FC2 · مشبك التثبيت بـ 4 براغي (Bride à 4 vis) لبارة حرف L المقلوبة القابلة للضبط من خارج منطقة الخطر',
    'تمثل نقطة الارتكاز الخلفية لأسطوانة الفيران Plongeur العملاق (140 طن)، وتحمل على جانبها الخارجي مشبك الأربعة براغي (Bride à 4 vis) المثبّت للبارة الأفقية بشكل حرف L المقلوب لضبط شوط الغلق والفتح حسب سُمك القالب بأمان تام من خارج الآلة.',
    'ثابتة هيكلياً على الطرف الأيسر للشاسيه وتمر عبر مركزها ساق الفيران Plongeur الصلبة المطلية بالكروم.',
    'تحمل على وجهها الأمامي طوق الجوانات البرونزي، وحساس الأمان الثابت FC2، ومشبك البراغي الأربعة لبارة L الثابتة.',
    [
      pt('4–5', 'كل 300 ساعة', 'تشحيم مشاحم الدعامة الخلفية (Sommier: مشحمة أمامية + مشحمتان خلفيتان).', 'MOBILUX EP1'),
      pt('7', 'صيانة نوعية ★', 'فحص شد صواميل الأعمدة الأربعة (Écrous de colonnes) دورياً.'),
    ],
  ),
  partSpec(
    'fixed_platen',
    'baseGroup',
    'الصفيحة الوسطى الثابتة (حامل القالب الثابت)',
    'Plateau Fixe Central',
    'Heavy Fixed Center Platen',
    '#cbd5e1',
    'CLAMPING',
    'كتلة فولاذية مدعّمة بأضلاع جانبية · فتحة مركزية لفوهة الحقن · ثقوب ربط معيارية لقالب الباكيليت',
    'تفصل منطقة القالب عن منطقة الحقن، وتحمل النصف الثابت من قالب الباكيليت وتمر عبر فتحتها المركزية فوهة أسطوانة الحقن.',
    'جدار ارتكاز ثابت تماماً في مركز الآلة (X = +0.25).',
    'يثبت عليها النصف الثابت للقالب (fixedMoldGroup) وتتوقف عندها فوهة الحقن عند تقدم العربة في المرحلة الثانية.',
    [pt('7', 'صيانة نوعية ★', 'التأكد من إحكام صواميل الأعمدة ومحاذاة فتحة الفوهة المركزية.')],
  ),
  partSpec(
    'tie_bars',
    'baseGroup',
    'الأعمدة الأربعة الموجهة (4 Tie-Bars)',
    '4 Colonnes Chromées de Guidage',
    '4 Chrome-Plated Forged Steel Tie-Bars',
    '#e2e8f0',
    'CLAMPING',
    '4 أعمدة فولاذ مطروقة مطلية بالكروم الصلب · تتحمل شد إجمالي 140 طن (1400 kN) · صواميل قفل طرفية',
    'تضمن توازي الصفيحة المتحركة مع الصفيحة الثابتة بدقة ميكرونية لمنع تسرّب الباكيليت (الرايش / Flash) من خط افتراق القالب.',
    'محاور توجيه أفقية ثابتة تمتد بين الصفيحة الخلفية والصفيحة الوسطى.',
    'توجه الحركة الخطية النقية لـ movingPlatenGroup على المحور X أثناء محاكاة الفتح والغلق.',
    [
      pt('20', 'كل 8 ساعات', 'تنظيف الأعمدة الأربعة والحفاظ على طبقة التزييت الخفيفة وخلوها من غبار الباكيليت.'),
      pt('7', 'صيانة نوعية ★', 'مراقبة تساوي الشد في صواميل الأعمدة الأربعة.'),
    ],
  ),
  partSpec(
    'safety_doors',
    'baseGroup',
    'أبواب الأمان المنزلقة والمنزلقات (أمامي وخلفي)',
    'Portes de Sécurité Coulissantes Asymmetric & Galets (BILLION)',
    'Asymmetric Sliding Safety Doors, Steel Guide Rails & Roller Carriages',
    '#dc2626',
    'ISOMETRIC',
    'باب أمامي أحمر BILLION بنافذة بولي كربونات واسعة ومقبض مريح · باب خلفي غير متناظر بكسوة داكنة ونافذة علوية ومزلاج صيانة · سكك فولاذية ثابتة و4 منزلقات بدحرجات (Galets) لكل باب · أمان مزدوج LS1–LS4 (X00/X01/X15/X16) وكامة هيدروليكية',
    'أمان مزدوج مستقل (Redundant Safety): تمنح السكك الثابتة والمنزلقات حركة انزلاق سلسة، ويحرّر فتح الباب الأمامي كامة Distributeur à came فتُسقط ضغط الزيت فوراً.',
    'البابان والمنزلقات تنزلق وتختفي عند تفعيل الإخفاء، بينما تبقى السكك الفولاذية الثابتة مركبة على الشاسيه.',
    'يعمل مع قاطعي X00/X01 (الباب الأمامي) و X15/X16 (الباب الخلفي) وصمام الكامة الهيدروليكي.',
    [pt('SAFE', 'يومياً قبل التشغيل', 'التأكد من سلاسة منزلقات البابين ونظافة السكك وسلامة قواطع الأمان الميكانيكية والكهربائية.')],
  ),
  partSpec(
    'rear_enclosure',
    'baseGroup',
    'الكادر الخلفي الحديدي الكامل (Capotage Arrière BILLION)',
    'Capotage & Carénage Arrière Complet (Gris Anthracite)',
    'Full Charcoal Rear Protective Frame & Overhead Hood Enclosures',
    '#475569',
    'SIDE_MANUAL',
    'غلاف خلفي كامل من الصاج المطلي بالرمادي الفحمي الداكن (#222730) يغطي مؤخرة أسطوانة 140T والجانب الخلفي مع الصندوقين العلويين المميزين لآلات BILLION',
    'يحمي التقنيين والمكونات الهيدروليكية والكهربائية الخلفية من رذاذ الزيت والحرارة والغبار مع ترك وصول مفتوح لمركم N2 وصناديق التجميع JB-04..JB-06 والباب الخلفي.',
    'كادر ثابت على الشاسيه قابل للإخفاء والإظهار بشكل مستقل كلياً عن أبواب الأمان.',
    'زر «إخفاء الكادر الخلفي» المستقل يتيح فحص الفيران الخلفي وأعمدة الغلق دون إزالة الأبواب أو العكس.',
    [pt('CAPOT-AR', 'شهرياً', 'التأكد من تثبيت ألواح الكادر الخلفي وعدم احتكاكها بالباب الخلفي المنزلق أو أنابيب التبريد.')],
  ),

  // ─── 2. ClampingGroup ───────────────────────────────────────────────────
  partSpec(
    'moving_platen',
    'clampingGroup',
    'الصفيحة المتحركة (حامل القالب المتحرك)',
    'Plateau Mobile',
    'Sliding Moving Platen with Bronze Guide Bushings',
    '#f59e0b',
    'CLAMPING',
    'صفيحة فولاذية مصبوبة مع 4 جلب برونزية للتوجيه على الأعمدة · زلاجات سفلية برونزية · ثقوب تثبيت القالب',
    'تحمل النصف المتحرك من قالب الباكيليت؛ تقترب بسرعة عبر ركبة V ثم تُضغط بقوة 140 طن عبر الفيران Plongeur ليظل القالب محكماً بالكامل دون تنفس (0 رايش) طوال الحقن.',
    'مجموعة حركة خطية (movingPlatenGroup) على الأعمدة الأربعة تتحرك بمرحلتين متسلسلتين (شوط الركبة + شوط Plongeur).',
    'تُدفع خطياً على المحور X عبر محرك الكينماتيك الهيدرو-ميكانيكي solveHydroMechanicalClamping.',
    [pt('13–14, 17–18', 'كل 300 ساعة', 'تشحيم مشاحم الصفيحة المتحركة (4 مشاحم أمامية و4 مشاحم خلفية) بشحم MOBILUX EP1.', 'MOBILUX EP1')],
  ),
  partSpec(
    'plunger_lock_cylinder',
    'clampingGroup',
    'الفيران الخلفي الكبير لقفل 140 طن (Vérin Plongeur)',
    'Vérin Plongeur de Verrouillage 140T & Clapet Piloté',
    '140T Hydraulic Plunger Lock Cylinder, Chrome Ram, Thrust Plate & Pilot Check Valve',
    '#ef4444',
    'CLAMPING',
    'أسطوانة الفيران الخلفي العملاقة 140T (YV4/YV18) بمسامير تنفيس الهواء · طوق الجوانات البرونزي (Joints Plongeur) · الساق الكرومية Ø0.46 ولوحة الدفع رباعية التوجيه · صمام الإحكام Clapet piloté',
    'يتلقى ضغط الزيت (160 Bar · BP03) بعد استقامة ركبة V ليقفل القالب بقوة 140 طن عبر صمام Clapet anti-retour piloté مانعاً تنفس القالب أثناء الحقن، ثم ينسحب أولاً عبر YV18 عند الفتح.',
    'يتقدم ككتلة صلبة مع لوحة الدفع والحامل العلوي أثناء شوط القفل 140T حاملاً قاطعي FC_VER و FC_DEVER فوق البارة L الثابتة.',
    'مرتبط بدوائر YV4/YV18، BP03 (160 Bar)، FC_VER، FC_DEVER، وقاطع الأمان الخلفي FC2.',
    [
      pt('PLONG-140T', 'كل 300 ساعة', 'مراقبة إحكام الجوانات البرونزية للفيران Plongeur وتنفيس الهواء (Purgeurs) والتأكد من عدم تسرّب صمام Clapet piloté.', 'MOBILUX EP1'),
      pt('FC2-SAF', 'شهرياً', 'اختبار قاطع الأمان الأحمر FC2 للتأكد من قطع YV4 قبل خروج الفيران من الجوانات.', 'MOBILUX EP1'),
    ],
  ),
  partSpec(
    'toggle_mechanism',
    'clampingGroup',
    'ركبة V وفيران الاقتراب السريع (Genouillère V & Vérin d’approche)',
    'Genouillère V & Vérin d’Approche Rapide (YV3/YV10)',
    'V-Toggle Linkage Arms, Knuckle Pin & Rapid Approach Cylinder',
    '#fb923c',
    'CLAMPING',
    'أسطوانة الاقتراب السريعة (Vérin d’approche · YV3/YV10) · أذرع الركبة المطروقة بشكل V ومفصل الركبة (Knuckle Pin) · قاطع الاستقامة المباشر ZCP21 (FC1)',
    'تفرد الصفيحة المتحركة بسرعة فائقة حتى تستقيم أذرع V بالكامل وتضغط قاطع FC1؛ وإذا لم تنغلق الركبة قبل انتهاء تراجع Plongeur يحدث تصادم ميكانيكي خطير (ALM-TOGGLE-CRUSH) دون قراءة BP03.',
    'وحدة vToggleApproachAssembly مستقلة التحديد عن الفيران الكبير: تدور الأسطوانة الصغيرة وتُفرد الأذرع الميكانيكية حتى FC1، ثم تنتقل خطياً مع الفيران الكبير.',
    'القاعدة الذهبية لريغلاج البارة L: فرد الركبة حتى FC1 بخلوص 2–5 mm، ثم دفع Plongeur حتى 160 Bar وضبط البارة L بـ 4 براغي.',
    [
      pt('6, 8–10', 'كل 300 ساعة', 'تشحيم مشاحم مفاصل ركبة V ومسامير الدفع (Plateau d’embiellage) بشحم MOBILUX EP1.', 'MOBILUX EP1'),
      pt('BARRE-L', 'عند كل تغيير قالب', 'التحقق من استقامة الركبة عند FC1 وضبط البارة L عبر مشبك الـ 4 براغي لحماية الركبة من التهرّس.'),
    ],
  ),
  partSpec(
    'bakelite_mold',
    'clampingGroup',
    'قالب الباكيليت الساخن (صفائح عزل حراري + 6 مقاومات ★ 380V)',
    'Moule Bakélite Chaud (Plaques Isolantes · Cartouches ★ 380V · Évents)',
    'Thermally Insulated Heated Bakelite Split Mold (Dual 3-Resistor Star Banks)',
    '#f97316',
    'CLAMPING',
    'فولاذ قوالب مقوّى معزول حرارياً عن الصفائح بـ Plaques isolantes (ألواح عازلة سميكة) · تسخين بخرطوشات (Cartouches chauffantes) في مجموعتين نجمة ★ 380V (KM1 + KM2 · 160–185°C) · تغذية عبر Carotte → Canaux → Seuil ومجاري تنفيس دقيقة Évents (0.02–0.05 mm) · تجويف داخلي لـ Batterie d’éjection و Ressorts de rappel',
    'الفرق الجوهري بين الباكيليت (Thermodur) والبلاستيك: يُحقن الباكيليت في قالب ساخن جداً (165–185°C) ليتصلب كيميائياً. تحمي ألواح العزل الحراري (Plaques isolantes) صفائح الآلة وزيت الهيدروليك من الحرارة، بينما تسمح قنوات التهوية الدقيقة (Évents) بخروج الهواء والغازات دون خروج المادة، وتدفع البطارية الداخلية المسامير القاذفة (Éjecteurs) مدعومةً بروسورات الإرجاع (Ressorts de rappel).',
    'مقسّم إلى fixedMoldGroup (ثابت على Plateau Fixe — يغذّى من KM1) و movingMoldGroup (يتحرك مع Plateau Mobile — يغذّى من KM2 ويحتضن Batterie d’éjection + Ressorts de rappel).',
    'تتغذى مجموعتا المقاومات مباشرة من مخارج 2/T1 و 4/T2 و 6/T3 للكونتاكتورين CJX2-3210 (KM1 و KM2) مع مراقبة الحرارة بثيرموكبلات K4/K5.',
    [pt('MOLD ★', 'عند كل تغيير إنتاج', 'تنظيف خط الافتراق ومجاري الـ Évents (0.02–0.05 mm) من بقايا الباكيليت المتصلبة وفحص سلامة جسر النجمة ★ ومقاومة العزل وألواح العزل الحراري.')],
  ),
  partSpec(
    'ejector_unit',
    'clampingGroup',
    'مجموعة الطاردة الهيدروليكية وبطارية القذف والروسورات',
    'Vérin d’Éjection, Accouplement Rapide, Batterie d’Éjection & Ressorts de Rappel',
    'Hydraulic Ejector Cylinder Coupled to Mold Ejector Battery & Return Springs',
    '#facc15',
    'CLAMPING',
    'أسطوانة طرد هيدروليكية (Vérin d’éjection · YV14/YV15) · جلبة وصل سريع (Accouplement rapide) متصلة بـ Batterie d’éjection داخل القالب المتحرك · 4 مسامير طرد (Éjecteurs) · نوابض إرجاع حلزونية (Ressorts de rappel) · قاطع الأمان الخلفي X14',
    'يدفع فيران الطاردة بالآلة البطارية الثنائية داخل القالب المتحرك (Batterie d’éjection) فتخرج المسامير (Éjecteurs) لطرد قطعة الباكيليت الساخنة الصلبة، بينما تنضغط نوابض الإرجاع (Ressorts de rappel) لتُعيد المسامير بالكامل عند التراجع وتحمي القالب حتى عند فكه؛ كما يمنع حساس X14 غلق القالب (ALM-EJECT) قبل تمام التراجع.',
    'يدفع Vérin d’éjection البطارية الداخلية للقالب المتحرك تزامنياً، فتنضغط الـ Ressorts de rappel وتبرز مسامير الـ Éjecteurs من التجويف.',
    'مربوطة مباشرة بإنترلوك الخطر ALM-EJECT في المحاكاة وبصمامي YV14/YV15 وحساسَي X13/X14 وبطارية الطاردة الداخلية بالقالب.',
    [pt('11–12, 16', 'كل 300 ساعة', 'تشحيم مشاحم نظام الطرد الهيدروليكي وفحص عدم انكسار أو ارتخاء Ressorts de rappel وتزييت أعمدة توجيه البطارية بشحم MOBILUX EP1.', 'MOBILUX EP1')],
  ),

  // ─── 3. InjectionCarriageGroup ──────────────────────────────────────────
  partSpec(
    'injection_carriage',
    'injectionGroup',
    'عربة الحقن وأسطوانتا الدفع وتراجع الفوهة (Ponton / Recul Buse)',
    'Chariot d’Injection, Vérins d’Injection & Vérin de Ponton (Recul Buse YV8/YV9)',
    'Sliding Injection Carriage, Twin Injection Cylinders & Nozzle Pullback Cylinders',
    '#38bdf8',
    'INJECTION',
    'عربة منزلقة · أسطوانتا حقن هيدروليكيتان متناظرتان (YV5/YV27) مجهّزتان بمسامير تنفيس الهواء النحاسية (Purgeurs d’air) · أسطوانتا تحريك الفوهة (Vérins de ponton · YV8/YV9)',
    'تقرّب الفوهة نحو القالب عند الحقن (YV8) ثم تسحب العربة للخلف فوراً (Recul buse · YV9) لعزل الفوهة عن القالب الساخن جداً (175°C) ومنع تصلّب الباكيليت داخل رأس الفوهة. عند التوقف الطويل تُسحب الفوهة ويتم التفريغ السريع للهواء (Purge à l’air) مع تبريد الزيت الحراري نحو 50°C.',
    'مجموعة الحركة الرئيسية (injectionGroup) تنزلق على المحور X بين قاطع التقدم FC_BUSE_AV (X06) وقاطع العزل الحراري FC_BUSE_AR (X07).',
    'تحمل على جانبها الأمامي كتلة صمامات الحقن الهيدروليكية والمسطرة العليا لضبط شوط البريمة.',
    [
      pt('27, 31', 'كل 300 ساعة', 'تشحيم مشاحم مجموعة الحقن (Groupe injecteur) بشحم MOBILUX EP1.', 'MOBILUX EP1'),
      pt('28, 30', 'كل 1000 ساعة', 'تشحيم محمل الدفع (Palier de roulements 28) وفك سدادة التصريف (30) لتسهيل مرور الشحم.', 'MOBILUX EP1'),
    ],
  ),
  partSpec(
    'barrel_hopper',
    'injectionGroup',
    'أسطوانة الحقن والمنطقة الباردة المخدّدة (Zone froide à rainures) والقادوس',
    'Fourreau Huile Chaude, Zone Froide Rainurée, Trémie, Racleurs & Lumière de Purge',
    'Hot-Oil Jacketed Bakelite Barrel, Water-Cooled Grooved Throat, Rear Racleurs & Purge Slot',
    '#d97736',
    'INJECTION',
    'أنابيب نحاسية للزيت الساخن (80–100°C) حول الأسطوانة (Fourreau) · عنق تغذية مبرّد بالماء ومخدّد داخلياً (Zone froide à rainures longitudinales) تحت القادوس · مانعات تسرب خلفية (Racleurs) وفتحة تصريف سفلية (Lumière de purge) تحمي المحامل من مسحوق الباكيليت',
    'تعتمد تغذية الباكيليت على الاحتكاك التفاضلي (Friction différentielle): تلتصق البودرة نسبياً بأخاديد المنطقة الباردة المبرّدة بالماء بينما تنزلق بسلاسة على سطح اللولب المصقول فتندفع للأمام بدل الدوران في مكانها. خلف القادوس، تصرّف فتحة Lumière de purge أي غبار متسرب قبل وصوله إلى الـ Racleurs والمحامل.',
    'مثبتة على مقدمة عربة الحقن؛ موقع القادوس (X = 2.86) مضبوط هندسياً لتبقى الفيلات حلزونياً تحته وأمامه حتى في أقصى نقطة أمامية أو خلفية للفيس.',
    'دائرة التسخين بالزيت للأسطوانة مستقلة كهربائياً عن الخزانة (تُضبط من لوحة Chaudière d’huile)، بينما تُراقب ثيرموكبلات K0–K3 حرارة الفوهة والأسطوانة.',
    [pt('CU-OIL', 'أسبوعياً', 'فحص تدفق ماء تبريد عنق القادوس (Zone froide)، تنظيف فتحة Lumière de purge، وفحص سلامة الـ Racleurs والأنابيب النحاسية.')],
  ),
  partSpec(
    'screw_hyd_motor',
    'injectionGroup',
    'بريمة الباكيليت (ضغط منخفض ~1.15:1) والمحرك الهيدروليكي النجمي',
    'Vis Bakélite (Taux 1.15:1 · Pas à Droite · Sens Anti-Horaire) & Moteur Radial 5 Pistons',
    'Low-Compression Bakelite Screw (CCW from Nozzle) & 5-Cylinder Star Hydraulic Motor',
    '#22d3ee',
    'RADIAL_MOTOR',
    'لولب باكيليت بنسب ضغط منخفضة (~1:1 إلى 1.2:1) ورأس مخروطي قصير · فيلتاج يميني (Pas à droite) طويل يبقى دائماً تحت القادوس · دوران عكس عقارب الساعة (Sens anti-horaire من جهة الفوهة) · محرك هيدروليكي نجمي بـ 5 مكابس شعاعية (INTERMOT) وحساس B5 (X05)',
    'عكس فيس البلاستيك، يتميز فيس الباكيليت بقلب شبه متساوي العمق (ضغط منخفض) ورأس مخروطي قصير لمنع احتراق المادة أو تصلبها بالقصّ، مع فيلتاج طويل لا ينكشف خلفه العمود الأملس تحت القادوس أبداً. تحذير حرج: يُمنع منعاً كلياً تدوير الفيس في مكانه والماكينة متوقفة لأن الاحتكاك يرفع الحرارة ويصلّب الباكيليت فوراً؛ بل يجب التفريغ السريع (Purge à l’air) وسحب الفوهة (Recul buse).',
    'يدور عكس عقارب الساعة (من جهة الفوهة) عند التعمار YV11 مع حركة المحرك النجمي ومكابسه الخمسة، ويتوقف عن الدوران تماماً أثناء الحقن YV5.',
    'تُضبط سرعته مباشرة عبر صمام تدفق المحرك (Vitesse Vis) ويقرأ حساس B5 (X05) دورانه نحو بطاقة MC600AM.',
    [pt('32', 'صيانة نوعية ★', 'فحص سلامة المحرك الهيدروليكي النجمي (Drain نظيف)، وتنظيف الفيس بـ Purge à l’air قبل أي توقف طويل.')],
  ),
  partSpec(
    'injection_valves',
    'injectionGroup',
    'كتلة صمامات ضبط الحقن والباكيليت (الضغط المعاكس والتدفق والسرعة)',
    'Bloc de Régulation Injection: Contre-Pression, Débit Injection & Vitesse Vis',
    'Bakelite Hydraulic Control Valves (Back-Pressure + Gauge, Injection Flow, Screw RPM)',
    '#f59e0b',
    'INJECTION',
    '3 صمامات هيدروليكية يدوية مركبة على الجنب الأمامي لعربة الحقن: صمام الضغط المعاكس (Soupape de Contre-Pression 0–35 Bar) بمقبض نحاسي Molette ومانومتر دائري حي 0–40 Bar · صمام سرعة وتدفق الحقن (Régulateur de Débit d’Injection 15–100%) بعجلة زرقاء مدرّجة · صمام سرعة محرك البريمة (Régulateur Vitesse Vis 20–100%)',
    '1) صمام الضغط المعاكس (Contre-pression) يخنق رجوع الزيت من أسطوانة الحقن أثناء تراجع اللولب فيمنع تراجعه بسرعة، يدمج الباكيليت ويطرد الهواء من القادوس ويثبّت وزن الجرعة (تحذير فوق 22 Bar: حرارة القصّ قد تُصلّب الباكيليت داخل الأنبوب!). 2) صمام التدفق (Débit d’injection) يضبط سرعة دفع اللولب للأمام: البطيء جداً (<30%) يُصلّب المادة في القنوات، والسريع جداً (>85%) يسبب احتراقاً بالاحتكاك (Brûlures).',
    'تتحرك الكتلة مع عربة الحقن؛ تدور مقابضها الثلاثة وتتحرك إبرة مانومتر الضغط المعاكس لحظياً مع سلايدرات الضبط وحالة التعبئة.',
    'موصولة بأنابيب هيدروليكية صلبة مباشرة مع خط عودة أسطوانة الحقن (Contre-pression) وخط دفع الحقن (Débit) وخط المحرك الهيدروليكي الخلفي (Vitesse Vis).',
    [pt('VALV-INJ', 'شهرياً', 'تصفير ومعايرة مانومتر الضغط المعاكس (0–40 Bar) والتأكد من سلاسة دوران عجلات الضبط اليدوية دون تسرّب عند الجوانات.')],
  ),
  partSpec(
    'injection_reglettes',
    'injectionGroup',
    'مساطر الضبط الميكانيكية وقواطع Telemecanique ZCY45 (البريمة والفوهة)',
    'Réglettes Graduées, Cales Réglables & 4 Fins de Course Telemecanique ZCY45',
    'Screw & Carriage Graduated Mechanical Rails (Réglettes) with 4 Telemecanique ZCY45 Switches',
    '#06b6d4',
    'INJECTION',
    'مسطرة علوية لشوط البريمة (Réglette Vis 0–180mm) تحمل قاطع نهاية الحقن الثابت FC_INJ وقاطع الجرعة المنزلق FC_DOS المثبّت على كامة قابلة للضبط اليدوي (Cale réglable بمسمار نحاسي) + مسطرة سفلية ثابتة على الشاسيه لعربة الفوهة تحمل X06 (FC_BUSE_AV) و X07 (FC_BUSE_AR)',
    'في آلات BILLION الكلاسيكية يتم تحديد حجم جرعة الباكيليت (Dosage) ميكانيكياً عبر تحريك وتثبيت كامة FC_DOS على المسطرة المدرّجة، بينما يضمن قاطعا X06 و X07 تلامس الفوهة عند الحقن وتراجعها للعزل الحراري عن القالب الساخن. جميع القواطع من طراز Telemecanique ZCY45 (Levier à roulette réglable) المخصّص للانزلاق المماسي وتضيء فقط عند التلامس الفيزيائي الفعلي للكامة مع العجلة المطاطية.',
    'المسطرة العليا تتحرك مع عربة الحقن وتنزلق كامة FC_DOS حياً مع سلايدر الضبط، بينما المسطرة السفلية ثابتة على الشاسيه وتصطدم عجلتاها بكامة مقدمة العربة (0 فراغ هوائي).',
    'ترسل إشارات تلامس فورية (FC_INJ · FC_DOS · X06 · X07) إلى مدخلات بطاقة MC600AM لإيقاف التعبئة وتأكيد وضعية الفوهة.',
    [pt('REG-ZCY45', 'كل 300 ساعة', 'تنظيف مجرى المساطر المدرّجة من غبار الباكيليت، التأكد من شد مسمار كامة FC_DOS، وفحص نعومة دوران عجلات Telemecanique ZCY45.')],
  ),
  partSpec(
    'field_sensors',
    'baseGroup',
    'الحساسات الميدانية وقواطع Telemecanique (ZCP21 & ZCY45 · BP03 · AD1/AD2)',
    'Fins de Course Telemecanique (ZCP21/ZCY45), Pressostat BP03 & Règles AD1/AD2',
    'Authentic Telemecanique ZCP21 (Compression) & ZCY45 (Sliding) Switches, BP03, LS1–LS4, AD1/AD2 & K0–K5',
    '#22c55e',
    'CLAMPING',
    'قاطع ضغط مباشر ZCP21 لـ FC1 فوق ركبة V · قاطعا بارة L المتحركان مع الفيران (Telemecanique ZCY45): FC_VER (الشمال = غلق القالب) و FC_DEVER (اليمين = فتح القالب وتقليص الشوط) يحصران طرف البارة L الثابتة بمشبك 4 براغي · قاطع الأمان الأحمر FC2 (خط أحمر لحماية الجوانات) · حساس BP03 (160 Bar) · مساطر الحقن (FC_INJ/FC_DOS/X06/X07) · قواطع الأبواب LS1–LS4 · AD1/AD2 · B5 · K0–K5',
    'تفرّق الآلة بدقة بين قواطع الإنتاج اليومي (FC_VER و FC_DEVER على البارة L لتكييف الشوط مع سُمك القالب وتوفير وقت الدورة وزيت الهيدروليك) وبين قاطع الأمان الحرج FC2 الذي يقطع YV4 فوراً قبل خروج الفيران من الجوانات حتى لو أُسيء ضبط البارة L أو فُكّ القالب.',
    'تنضغط أسطوانة FC1 وتنحرف أذرع ZCY45 (بما فيها FC_VER نحو اليسار عند الغلق و FC_DEVER نحو اليمين عند الفتح) لحظياً عند الاصطدام الفيزيائي الفعلي بطرف البارة L.',
    'تغطي كافة نقاط الأمان والتزامن في الآلة: الغلق والبارة L (FC1 / FC_VER / FC_DEVER / BP03 / FC2)، الحقن (FC_INJ/FC_DOS/X06/X07)، الأبواب (LS1–LS4)، والدوران (B5).',
    [pt('FC_VER / FC_DEVER / FC2', 'كل 300 ساعة وعند تغيير القالب', 'التأكد من إحكام البراغي الأربعة للبارة L، والتحقق من تلامس FC_DEVER عند الفتح و FC_VER عند 160 Bar، واختبار استجابة قاطع الأمان FC2.')],
  ),
  partSpec(
    'manifold_solenoids',
    'baseGroup',
    'بوبينات الصمامات الهيدروليكية BILLION (YV3–YV27 & BP01–BP03)',
    'Électrovannes BILLION (YV3–YV27), Soupapes YP1/YV17 & Manostats BP',
    '6 CETOP BILLION Solenoid Stations (YV3–YV27), YP1/YV17 Relief & BP01–BP03',
    '#f43f5e',
    'HYDRAULIC',
    'جدول الورشة المعتمد: Y00→YV3 (غلق) · Y17→YV4 (قفل 140T) · Y02→YV5/YV5-1 (حقن) · Y06-Y14→YV10 (فتح) · Y03→YV11 (دوران البريمة) · Y01→YV8 (تقدم الفوهة) · Y05→YV9 (تراجع الفوهة) · Y14→YV18 (فك القفل Déverrouillage) · Y07→YV14 (خروج الطاردة) · Y10→YV15 (تراجع الطاردة) · Y04→YV27 (سحب البريمة) + YP1 · YV16 · YV17 · BP01/BP02/BP03',
    'تحوّل أوامر 24V DC الخارجة من وحدة العزل EK112T إلى توجيه فوري لتدفق الزيت الهيدروليكي وفق جدول مخارج BILLION الحقيقي، بما في ذلك فك القفل YV18 قبل فتح الركبة YV10 أثناء التنفيس.',
    'مربوطة مباشرة بحركات المحاكاة: تضيء بوبينة كل صمام BILLION (YV3, YV4, YV18, YV10, YV8, YV9, YV5, YV11, YV27, YV14, YV15) لحظة تفعيل حركتها الميكانيكية.',
    'متطابقة 100% مع جدول مخارج API Presse (Porcheson MC600AM ↔ BILLION) المرفق في مرجع الصور.',
    [pt('YV / BP', 'شهرياً', 'فحص إحكام مقابس DIN 43650 لبوبينات YV3–YV27 واختبار استجابة مانوستات الضغط BP01 (عام) و BP02 (Gava) و BP03 (قفل 140T).')],
  ),
  partSpec(
    'oil_thermoregulator',
    'baseGroup',
    'مسخّن ومبرّد الزيت الحراري 380V (Thermorégulateur d’huile)',
    'Thermorégulateur 380V · Huile Caloporteuse · Flotteur FC & Serpentin Eau',
    'Standalone 380V Thermal-Oil Thermoregulator (Closed-Loop Heat & Water Cooling)',
    '#ea580c',
    'INJECTION',
    'وحدة 380V مستقلة تعمل بـ Huile caloporteuse في دائرة مغلقة مستمرة: مضخة تروس (Pompe à engrenages) ← شوديير بمقاومات غاطسة (Thermoplongeurs 380V) ← فوهة وأنبوب الحقن ← خزان + عوامة ميكانيكية بقضيب يرفع Fin de course في الهواء البارد + سيرپونتان تبريد بالماء وصمام آلي (Électrovanne)',
    'تضخّ الزيت الحراري باستمرار من الثانية الأولى لتسخين العجينة عند البدء، ثم تفتح تلقائياً صمام الماء البارد داخل السيرپونتان النحاسي عند ارتفاع الحرارة بفعل احتكاك لولب الباكيليت.',
    'وحدة أرضية مستقلة متمركزة بجانب وحدة الحقن ومربوطة بخرطومي ذهاب وعودة حراريين مفصولين 100% عن خراطيم الماء البارد لـ Zone froide.',
    'تمت إضافة استوديو 3D مخصص لمسخن الزيت (تبويب «مسخن الزيت») يتيح فحص العوّامة وقطع 380V وتجربة هبوط الزيت وتبريد السيرپونتان.',
    [pt('FC-NIV / 380V', 'أسبوعياً', 'استخدام زيت Huile caloporteuse فقط (مقاوم للتفحم حتى 200°C)، فحص حرية حركة العوّامة وقاطع Fin de course العلوي البعيد عن الحرارة، ونظافة صمام الماء البارد.')],
  ),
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
