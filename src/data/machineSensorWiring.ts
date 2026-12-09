import type { MachineCameraPresetId, MachinePartId } from './machineSchema';
import type { MachineKinematicSnapshot } from '../three/machineKinematics';

export type JunctionBoxId = 'JB-01' | 'JB-02' | 'JB-03' | 'JB-04';

export type SensorZoneId =
  | 'CLAMPING_REAR'
  | 'INJECTION_FRONT'
  | 'HYDRAULIC_LUBE'
  | 'THERMAL_SONDES';

export type FieldSensorKind =
  | 'LIMIT_SWITCH'
  | 'PRESSOSTAT'
  | 'INDUCTIVE'
  | 'LINEAR_RULER'
  | 'LEVEL_TEMP'
  | 'COLMATAGE'
  | 'THERMAL_PROBE';

export type SensorKinematicMount =
  | 'STATIONARY'
  | 'PLUNGER_CARRIER'
  | 'MOVING_PLATEN'
  | 'INJECTION_CARRIAGE'
  | 'FC_DOS_SADDLE'
  | 'MOTOR_SLED';

export type SensorContactType =
  | 'NO'
  | 'NC'
  | 'ANALOG_0_10V'
  | 'NPN_PULSE'
  | 'PT100_TC';

export interface SensorConductorSpec {
  /** Exact terminal block designation inside the zone Junction Box (e.g. "B01-IN", "B01-OUT") */
  terminalCode: string;
  /** Physical screw/pin on the sensor body (e.g. "13", "14", "21", "22", "1+", "4-OUT") */
  sensorPin: string;
  /** Short technical label */
  label: string;
  /** Arabic/English insulation color description */
  colorName: string;
  /** Hex color used consistently in 3D cables, terminal markers, and UI badges */
  colorHex: string;
}

export interface ConduitMarkerSpec {
  /** Distinct high-contrast color for the rubber ferrule rings at both conduit ends & longitudinal tracer line */
  colorHex: string;
  /** Arabic/French color name for technician tracing along the black corrugated gorge */
  colorNameAr: string;
  /** Identification ring code matching the bornier pair (e.g. "B01") */
  ringCode: string;
}

export interface MachineFieldSensorSpec {
  /** Official numbered field sensor tag (XV-01 .. XV-99) */
  xvCode: string;
  /** Zone junction box collecting this sensor's IN & OUT wires */
  boxId: JunctionBoxId;
  /** Logical machine zone */
  zoneId: SensorZoneId;
  /** Existing functional/electrical diagram symbol (FC1, FC_VER, X14, B5, BP03, etc.) */
  deviceCode: string;
  /** Target MC600AM PLC input / channel */
  plcChannel: string;
  /** Associated 3D MachinePartId for cross-highlighting */
  machinePartId: MachinePartId;
  /** Arabic technical name */
  arabicName: string;
  /** French industrial designation */
  frenchName: string;
  /** Functional category */
  kind: FieldSensorKind;
  /** Whether the sensor is fixed on chassis or rides on a moving assembly (requires flexible corrugated gorge loop) */
  kinematicMount: SensorKinematicMount;
  /** Contact/signal type */
  contactType: SensorContactType;
  /** Feed conductor entering the sensor inside the black gorge (IN: Black) */
  wireIn: SensorConductorSpec;
  /** Return signal conductor exiting the sensor inside the black gorge (OUT: Yellow) */
  wireOut: SensorConductorSpec;
  /** Colored rubber end-rings & longitudinal tracer stripe identifying this black gorge conduit */
  conduitMarker: ConduitMarkerSpec;
  /** Dedicated M20 cable gland slot index (0-based) on the zone Junction Box */
  glandSlot: number;
  /** Concise physical routing description in Arabic */
  routingNoteArabic: string;
}

export interface JunctionBoxSpec {
  id: JunctionBoxId;
  zoneId: SensorZoneId;
  partId: MachinePartId;
  arabicTitle: string;
  frenchTitle: string;
  subtitleArabic: string;
  accentHex: string;
  /** Exterior chassis mounting center in machine world coordinates */
  worldPosition: { x: number; y: number; z: number };
  /** Enclosure dimensions (width, height, depth) */
  dimensions: { w: number; h: number; d: number };
  /** Number of M20 sensor cable glands along bottom/top edges */
  glandCount: number;
  /** Total DIN-rail modular screw terminals (2 per sensor + 2 PE earth clamps) */
  terminalCount: number;
  /** Dedicated camera preset focusing cleanly on this junction box */
  cameraPreset: MachineCameraPresetId;
  /** Trunk cable specification running from this Junction Box to the Main Armoire */
  trunkCableSpec: string;
  /** Enclosure ingress protection & hardware spec */
  enclosureSpec: string;
}

/**
 * Local workshop reference photos of IP65 DIN-rail terminal junction boxes & cable glands
 * attached by the user.
 */
export const JUNCTION_BOX_REFERENCE_PHOTOS = [
  {
    id: 'jb_ref_lsp',
    titleArabic: 'صندوق تجميع IP65 بغطاء شفاف ومفصلات + Presse-étoupes',
    caption: 'LSP IP65 Junction Box · Transparent Lid · DIN Terminal Blocks · Cable Glands',
    path: '/assets/aistudio/Screenshot_20261208-182038_Chrome_Dev_608beae2.jpg',
  },
  {
    id: 'jb_ref_kdm',
    titleArabic: 'صف بورنيات DIN مرقّمة مع مشبكي التأريض PE أخضر/أصفر',
    caption: 'KDM Steel Terminal Box · Numbered Borniers + Green/Yellow PE End Clamps',
    path: '/assets/aistudio/Screenshot_20261208-181938_Chrome_Dev_a8f21584.jpg',
  },
  {
    id: 'jb_ref_idis',
    titleArabic: 'بورنيات 20 نقطة على سكة DIN مع صف مداخل الكابلات M20',
    caption: '20-Terminal DIN Rail Junction Box · Bottom M20 Cable Glands (Presse-étoupes)',
    path: '/assets/aistudio/Screenshot_20261208-182009_Chrome_Dev_cb889aa1.jpg',
  },
  {
    id: 'jb_ref_viox',
    titleArabic: 'علب تجميع صناعية بمقاسات متعددة حسب عدد الحساسات',
    caption: 'VIOX Electric Cast-Grey Industrial Junction Boxes with Terminal Strips',
    path: '/assets/aistudio/Screenshot_20261208-181915_Chrome_Dev_36e75bae.jpg',
  },
] as const;

/**
 * Local workshop reference photos of the 2 industrial thermal probe families (`Sondes thermiques`):
 *  - Oil Tank Immersion PT100/TC Probe with DIN Form B spherical terminal head (VINSON)
 *  - Mold Heater Threaded Wzp-291 Probe with NPT hex screw, spring strain relief & braided metal cable
 */
export const THERMAL_PROBE_REFERENCE_PHOTOS = [
  {
    id: 'probe_ref_tank_head',
    titleArabic: 'صوندة خزان الزيت PT100 بطارق طويل غاطس ورأس كروي مغطى (DIN Form B)',
    caption: 'VINSON PT100 Immersion Probe · Long Stainless Stem + Cast Spherical Head',
    path: '/assets/aistudio/Screenshot_20261208-215351_Chrome_Dev_a86180ca.jpg',
  },
  {
    id: 'probe_ref_mold_dims',
    titleArabic: 'صوندة القالب Wzp-291 برأس برغي NPT ونابض وخيط معدني مضفّر مقاوم لـ 500°C',
    caption: 'Wzp-291 Mold Probe · NPT Hex Thread + Spring Relief + Braided Shield Lead',
    path: '/assets/aistudio/Screenshot_20261208-215433_Chrome_Dev_12e1f684.jpg',
  },
  {
    id: 'probe_ref_mold_leads',
    titleArabic: 'تفاصيل طرفي +/- والجديلة المعدنية المرنة لصوندة مقاومات القالب K4/K5',
    caption: 'Wzp-291 Metal Braided Compensation Cable with +/- Fork Terminations',
    path: '/assets/aistudio/Screenshot_20261208-215418_Chrome_Dev_017811bb.jpg',
  },
] as const;

/** Standard industrial conductor colors inside JB-01..03 & black corrugated conduits: Black (IN) + Yellow (OUT) */
export const SENSOR_WIRE_COLORS = {
  /** Sensor feed / supply inside black gorge & bornier (IN): Black */
  inHex: '#111827',
  /** Sensor switched/analog return inside black gorge & bornier (OUT): Yellow */
  outHex: '#facc15',
  /** External corrugated protective tube (Gaine annelée / Gorge): Matte Black */
  gorgeBlackHex: '#0b0f17',
  /** Protective Earth (PE) end-clamp & drain shield */
  peHex: '#84cc16',
} as const;

/** Distinct high-contrast rubber marker collar & tracer palette per M20 gland slot inside each Junction Box */
export const CONDUIT_RING_PALETTE = [
  { colorHex: '#ef4444', colorNameAr: 'حلقة حمراء (Rouge)' },
  { colorHex: '#3b82f6', colorNameAr: 'حلقة زرقاء (Bleu)' },
  { colorHex: '#22c55e', colorNameAr: 'حلقة خضراء (Vert)' },
  { colorHex: '#f97316', colorNameAr: 'حلقة برتقالية (Orange)' },
  { colorHex: '#06b6d4', colorNameAr: 'حلقة سماوية (Cyan)' },
  { colorHex: '#a855f7', colorNameAr: 'حلقة بنفسجية (Violet)' },
  { colorHex: '#ec4899', colorNameAr: 'حلقة وردية (Rose)' },
  { colorHex: '#f8fafc', colorNameAr: 'حلقة بيضاء (Blanc)' },
  { colorHex: '#84cc16', colorNameAr: 'حلقة ليمونية (Lime)' },
] as const;

export const MACHINE_JUNCTION_BOXES: readonly JunctionBoxSpec[] = [
  {
    id: 'JB-01',
    zoneId: 'CLAMPING_REAR',
    partId: 'field_sensors',
    arabicTitle: 'صندوق JB-01 · مؤخرة الآلة (الغلق والركبة والفيران 140T)',
    frenchTitle: 'Boîte de Jonction JB-01 — Fermeture, Genouillère & Plongeur',
    subtitleArabic:
      'يستقبل 9 أنابيب غورجي سوداء معلمة بحلقات ملونة، ويفرز داخل الصندوق سلكين لكل حساس: أسود (IN) وأصفر (OUT).',
    accentHex: '#22c55e',
    worldPosition: { x: -4.08, y: 0.9, z: 1.11 },
    dimensions: { w: 0.62, h: 0.44, d: 0.16 },
    glandCount: 9,
    terminalCount: 20, // 9x2 (IN/OUT) + 2 PE
    cameraPreset: 'JB_CLAMPING',
    trunkCableSpec: 'Câble blindé 20×0.75 mm² → Armoire MC600AM (X00–X04 · X14–X16 · AD1)',
    enclosureSpec: 'IP65 ABS/PC RAL 7035 · غطاء شفاف بمفصلات · سكة DIN 35mm · 9 Presse-étoupes M20 + 1 M32',
  },
  {
    id: 'JB-02',
    zoneId: 'INJECTION_FRONT',
    partId: 'field_sensors',
    arabicTitle: 'صندوق JB-02 · مقدمة الآلة (طاولة الحقن والمحرك الهيدروليكي)',
    frenchTitle: 'Boîte de Jonction JB-02 — Chariot d’Injection, Réglettes & Moteur 5 Pistons',
    subtitleArabic:
      'يستقبل 6 أنابيب غورجي سوداء معلمة بحلقات ملونة، ويفرز داخل الصندوق سلكين لكل حساس: أسود (IN) وأصفر (OUT).',
    accentHex: '#38bdf8',
    worldPosition: { x: 5.88, y: 1.98, z: 1.09 },
    dimensions: { w: 0.56, h: 0.42, d: 0.16 },
    glandCount: 6,
    terminalCount: 14, // 6x2 (IN/OUT) + 2 PE
    cameraPreset: 'JB_INJECTION',
    trunkCableSpec: 'Câble blindé 14×0.75 mm² → Armoire MC600AM (X05–X07 · FC_INJ · FC_DOS · AD2)',
    enclosureSpec: 'IP65 ABS/PC RAL 7035 · حامل فولاذي خارجي على الشاسيه · سكة DIN · 6 Presse-étoupes M20 + 1 M25',
  },
  {
    id: 'JB-03',
    zoneId: 'HYDRAULIC_LUBE',
    partId: 'field_sensors',
    arabicTitle: 'صندوق JB-03 · الدائرة الهيدروليكية والتشحيم والخزان والفلاتر',
    frenchTitle: 'Boîte de Jonction JB-03 — Centrale Hydraulique, Graissage, Réservoir & Filtres',
    subtitleArabic:
      'يستقبل 7 أنابيب غورجي سوداء معلمة بحلقات ملونة، ويفرز داخل الصندوق سلكين لكل حساس: أسود (IN) وأصفر (OUT).',
    accentHex: '#f59e0b',
    worldPosition: { x: 0.25, y: 0.76, z: 1.11 },
    dimensions: { w: 0.62, h: 0.42, d: 0.16 },
    glandCount: 7,
    terminalCount: 16, // 7x2 (IN/OUT) + 2 PE
    cameraPreset: 'JB_HYDRAULIC',
    trunkCableSpec: 'Câble blindé 16×0.75 mm² → Armoire MC600AM (X10–X13 · X17 · PRS · BP01/BP02)',
    enclosureSpec: 'IP65 ABS/PC RAL 7035 · مثبت على العمود الوسطي الخارجي · سكة DIN · 7 Presse-étoupes M20 + 1 M25',
  },
  {
    id: 'JB-04',
    zoneId: 'THERMAL_SONDES',
    partId: 'field_sensors',
    arabicTitle: 'صندوق JB-04 · صوندات الحرارة (خزان الزيت + القالب المتحرك والثابت)',
    frenchTitle: 'Boîte de Jonction JB-04 — Sondes Thermiques (Réservoir Huile & Moules K4/K5)',
    subtitleArabic:
      'صندوق مخصص لصوندات الحرارة XV-31..XV-33 فقط: يستقبل أنبوب خزان الزيت وكابلي القوالب المضفّرين، ويفرز لكل صوندة سلكين: أسود (IN / +) وأصفر (OUT / -).',
    accentHex: '#f43f5e',
    worldPosition: { x: 1.48, y: 0.77, z: 1.11 },
    dimensions: { w: 0.44, h: 0.36, d: 0.16 },
    glandCount: 3,
    terminalCount: 8, // 3x2 (IN/OUT) + 2 PE
    cameraPreset: 'JB_THERMAL',
    trunkCableSpec: 'Câble blindé compensation + PT100 8×0.75 mm² → Armoire MC600AM (T_HUILE · K4 · K5)',
    enclosureSpec: 'IP65 ABS/PC RAL 7035 · حامل فولاذي مخصص لصوندات الحرارة · سكة DIN · 3 Presse-étoupes M20 + 1 M25',
  },
] as const;

function makeSensor(
  xvCode: string,
  boxId: JunctionBoxId,
  zoneId: SensorZoneId,
  deviceCode: string,
  plcChannel: string,
  machinePartId: MachinePartId,
  arabicName: string,
  frenchName: string,
  kind: FieldSensorKind,
  kinematicMount: SensorKinematicMount,
  contactType: SensorContactType,
  glandSlot: number,
  pinIn: string,
  pinOut: string,
  routingNoteArabic: string,
): MachineFieldSensorSpec {
  const num = xvCode.slice(3); // "01" .. "33"
  const inDesc =
    contactType === 'PT100_TC'
      ? 'Sonde + / PT100 (IN)'
      : contactType === 'ANALOG_0_10V'
        ? '+5V/+24V Ref (IN)'
        : '+24V / XCOM (IN)';
  const ringSpec = CONDUIT_RING_PALETTE[glandSlot % CONDUIT_RING_PALETTE.length];

  return {
    xvCode,
    boxId,
    zoneId,
    deviceCode,
    plcChannel,
    machinePartId,
    arabicName,
    frenchName,
    kind,
    kinematicMount,
    contactType,
    wireIn: {
      terminalCode: `B${num}-IN`,
      sensorPin: pinIn,
      label: `${xvCode} IN · ${inDesc}`,
      colorName: 'سلك أسود (Noir · IN)',
      colorHex: SENSOR_WIRE_COLORS.inHex,
    },
    wireOut: {
      terminalCode: `B${num}-OUT`,
      sensorPin: pinOut,
      label: `${xvCode} OUT · → ${plcChannel}`,
      colorName: 'سلك أصفر (Jaune · OUT)',
      colorHex: SENSOR_WIRE_COLORS.outHex,
    },
    conduitMarker: {
      colorHex: ringSpec.colorHex,
      colorNameAr: ringSpec.colorNameAr,
      ringCode: `B${num}`,
    },
    glandSlot,
    routingNoteArabic,
  };
}

/**
 * Complete industrial field-sensor registry (25 sensors: XV-01..XV-09, XV-11..XV-16, XV-21..XV-27, XV-31..XV-33).
 * Every sensor has an explicit IN conductor and OUT conductor terminating on its own numbered
 * DIN-rail terminal pair inside one of the 4 external Junction Boxes (JB-01 .. JB-04).
 */
export const MACHINE_FIELD_SENSORS: readonly MachineFieldSensorSpec[] = [
  // ═══ ZONE 1: JB-01 (CLAMPING / REAR / TOGGLE / PLUNGER / DOORS — XV-01 .. XV-09) ═══
  makeSensor(
    'XV-01',
    'JB-01',
    'CLAMPING_REAR',
    'FC1',
    'X03',
    'field_sensors',
    'قاطع استقامة ركبة V (Telemecanique ZCP21)',
    'Fin de course Genouillère Droite 180° (FC1)',
    'LIMIT_SWITCH',
    'PLUNGER_CARRIER',
    'NO',
    0,
    '13 (COM)',
    '14 (NO)',
    'أنبوب غورجي أسود (IN أسود + OUT أصفر بداخله) بحلقة مطاطية حمراء في الطرفين، يتحرك مع الركبة ثم يسلك مساراً متوازياً 90° نحو JB-01.',
  ),
  makeSensor(
    'XV-02',
    'JB-01',
    'CLAMPING_REAR',
    'FC_VER',
    'X02',
    'field_sensors',
    'قاطع قفل القالب على بارة L — شمال (ZCY45)',
    'Fin de course Verrouillage Plongeur / Barre L (FC_VER)',
    'LIMIT_SWITCH',
    'PLUNGER_CARRIER',
    'NO',
    1,
    '13 (COM)',
    '14 (NO)',
    'أنبوب غورجي أسود بحلقة زرقاء في الطرفين يخرج مرناً مع حركة Plongeur ثم يمتد متوازياً بزاوية 90° إلى JB-01.',
  ),
  makeSensor(
    'XV-03',
    'JB-01',
    'CLAMPING_REAR',
    'FC_DEVER',
    'X04',
    'field_sensors',
    'قاطع فك القفل على بارة L — يمين (ZCY45)',
    'Fin de course Déverrouillage Plongeur / Barre L (FC_DEVER)',
    'LIMIT_SWITCH',
    'PLUNGER_CARRIER',
    'NO',
    2,
    '13 (COM)',
    '14 (NO)',
    'أنبوب غورجي أسود بحلقة خضراء في الطرفين موازٍ تماماً لـ XV-02 نحو سكة الكابلات ثم JB-01.',
  ),
  makeSensor(
    'XV-04',
    'JB-01',
    'CLAMPING_REAR',
    'FC2',
    'X02-SAFE',
    'field_sensors',
    'قاطع الأمان الأقصى لشوط الفيران Plongeur (ZCY45)',
    'Fin de course Sécurité Fin de Course Plongeur 140T (FC2)',
    'LIMIT_SWITCH',
    'STATIONARY',
    'NC',
    3,
    '21 (NC)',
    '22 (NC)',
    'أنبوب غورجي أسود بحلقة برتقالية في الطرفين ينزل بزوايا 90° بمحاذاة عمود FC2 مباشرة نحو JB-01.',
  ),
  makeSensor(
    'XV-05',
    'JB-01',
    'CLAMPING_REAR',
    'BP03',
    'X03-BP03',
    'field_sensors',
    'مانوستات ضغط قفل الفيران الكبير 160 Bar',
    'Pressostat Verrouillage 140T / 160 Bar (BP03)',
    'PRESSOSTAT',
    'STATIONARY',
    'NO',
    4,
    '1 (COM)',
    '4 (NO)',
    'أنبوب غورجي أسود بحلقة سماوية في الطرفين ينزل من أعلى أسطوانة 140T بمحاذاة الصفيحة الخلفية بزاوية 90° إلى JB-01.',
  ),
  makeSensor(
    'XV-06',
    'JB-01',
    'CLAMPING_REAR',
    'X14',
    'X14',
    'ejector_unit',
    'قاطع أمان تراجع الطاردة الخلفي على البلاتو المتحرك',
    'Fin de course Éjecteur Rentré sur Plateau Mobile (X14)',
    'LIMIT_SWITCH',
    'MOVING_PLATEN',
    'NO',
    5,
    '13 (COM)',
    '14 (NO)',
    'أنبوب غورجي أسود بحلقة بنفسجية في الطرفين يتابع انزلاق البلاتو المتحرك ثم يدخل سكة 90° متوازية نحو JB-01.',
  ),
  makeSensor(
    'XV-07',
    'JB-01',
    'CLAMPING_REAR',
    'LS1/LS3',
    'X00/X01',
    'safety_doors',
    'قاطعا أمان الباب الأمامي المنزلق',
    'Interrupteurs Sécurité Porte Avant (LS1 / LS3)',
    'LIMIT_SWITCH',
    'STATIONARY',
    'NC',
    6,
    '21 (NC)',
    '22 (NC)',
    'أنبوب غورجي أسود بحلقة وردية في الطرفين يمتد أفقياً متوازياً في مجرى حافة الشاسيه الأمامية نحو JB-01.',
  ),
  makeSensor(
    'XV-08',
    'JB-01',
    'CLAMPING_REAR',
    'LS2/LS4',
    'X15/X16',
    'safety_doors',
    'قاطعا أمان الباب الخلفي المنزلق',
    'Interrupteurs Sécurité Porte Arrière (LS2 / LS4)',
    'LIMIT_SWITCH',
    'STATIONARY',
    'NC',
    7,
    '21 (NC)',
    '22 (NC)',
    'أنبوب غورجي أسود بحلقة بيضاء في الطرفين يعبر أسفل الإطار الحديدي بزوايا 90° من الباب الخلفي إلى JB-01.',
  ),
  makeSensor(
    'XV-09',
    'JB-01',
    'CLAMPING_REAR',
    'AD1',
    'AD1',
    'field_sensors',
    'مسطرة قياس شوط القالب المتحرك (0–10V)',
    'Règle Potentiométrique Fermeture Moule (AD1)',
    'LINEAR_RULER',
    'STATIONARY',
    'ANALOG_0_10V',
    8,
    '1 (+5V)',
    '2 (SIG)',
    'أنبوب غورجي أسود بحلقة ليمونية في الطرفين يربط طرف مسطرة AD1 الثابت متوازياً مع المسارات إلى JB-01.',
  ),

  // ═══ ZONE 2: JB-02 (INJECTION / CARRIAGE / RÉGLETTES / RADIAL MOTOR — XV-11 .. XV-16) ═══
  makeSensor(
    'XV-11',
    'JB-02',
    'INJECTION_FRONT',
    'FC_INJ',
    'X08-INJ',
    'injection_reglettes',
    'قاطع نهاية الحقن على مسطرة البريمة (ZCY45)',
    'Fin de course Fin d’Injection sur Réglette Vis (FC_INJ)',
    'LIMIT_SWITCH',
    'INJECTION_CARRIAGE',
    'NO',
    0,
    '13 (COM)',
    '14 (NO)',
    'أنبوب غورجي أسود بحلقة حمراء في الطرفين يتحرك بمرونة مع عربة الحقن نحو مشط التثبيت ثم بزاوية 90° إلى JB-02.',
  ),
  makeSensor(
    'XV-12',
    'JB-02',
    'INJECTION_FRONT',
    'FC_DOS',
    'X09-DOS',
    'injection_reglettes',
    'قاطع نهاية التعمار المنزلق على مسطرة البريمة (ZCY45)',
    'Fin de course Dosage Réglable sur Réglette Vis (FC_DOS)',
    'LIMIT_SWITCH',
    'FC_DOS_SADDLE',
    'NO',
    1,
    '13 (COM)',
    '14 (NO)',
    'أنبوب غورجي أسود بحلقة زرقاء في الطرفين موازٍ لـ XV-11 يتابع انزلاق كامة FC_DOS ثم يدخل JB-02 من الأعلى.',
  ),
  makeSensor(
    'XV-13',
    'JB-02',
    'INJECTION_FRONT',
    'X06',
    'X06',
    'injection_reglettes',
    'قاطع تقدم الفوهة على القالب (FC_BUSE_AV · ZCY45)',
    'Fin de course Buse Avancée en Contact Moule (X06)',
    'LIMIT_SWITCH',
    'STATIONARY',
    'NO',
    2,
    '13 (COM)',
    '14 (NO)',
    'أنبوب غورجي أسود بحلقة خضراء في الطرفين يمتد بمسار 90° متوازٍ على حافة الطاولة ليدخل JB-02 من الأسفل.',
  ),
  makeSensor(
    'XV-14',
    'JB-02',
    'INJECTION_FRONT',
    'X07',
    'X07',
    'injection_reglettes',
    'قاطع تراجع الفوهة للعزل الحراري (FC_BUSE_AR · ZCY45)',
    'Fin de course Buse Reculée Isolation Thermique (X07)',
    'LIMIT_SWITCH',
    'STATIONARY',
    'NO',
    3,
    '13 (COM)',
    '14 (NO)',
    'أنبوب غورجي أسود بحلقة برتقالية في الطرفين موازٍ تماماً لـ XV-13 داخل مجرى حافة طاولة الحقن نحو JB-02.',
  ),
  makeSensor(
    'XV-15',
    'JB-02',
    'INJECTION_FRONT',
    'B5',
    'X05',
    'screw_hyd_motor',
    'حساس سرعة دوران المحرك الهيدروليكي الخماسي (Inductive)',
    'Capteur Inductif Vitesse Vis Moteur Radial 5 Pistons (B5 / X05)',
    'INDUCTIVE',
    'MOTOR_SLED',
    'NPN_PULSE',
    4,
    'BN (+24V)',
    'BK (PULSE)',
    'أنبوب غورجي أسود بحلقة سماوية في الطرفين من مؤخرة المحرك الخماسي نحو مشط JB-02 العلوي بزاوية 90°.',
  ),
  makeSensor(
    'XV-16',
    'JB-02',
    'INJECTION_FRONT',
    'AD2',
    'AD2',
    'field_sensors',
    'مسطرة قياس شوط الحقن والتعمار (0–10V)',
    'Règle Potentiométrique Course Vis Injection (AD2)',
    'LINEAR_RULER',
    'STATIONARY',
    'ANALOG_0_10V',
    5,
    '1 (+5V)',
    '2 (SIG)',
    'أنبوب غورجي أسود بحلقة بنفسجية في الطرفين يمتد أفقياً بزاوية 90° من طرف مسطرة AD2 الثابتة إلى أسفل JB-02.',
  ),

  // ═══ ZONE 3: JB-03 (HYDRAULIC / LUBRICATION / TANK / FILTERS — XV-21 .. XV-27) ═══
  makeSensor(
    'XV-21',
    'JB-03',
    'HYDRAULIC_LUBE',
    'X10',
    'X10',
    'lubrication_unit',
    'حساس مستوى زيت مضخة التشحيم المركزي (3L)',
    'Contact Niveau Bas Centrale de Graissage 3L (X10)',
    'LEVEL_TEMP',
    'STATIONARY',
    'NC',
    0,
    'COM (L)',
    'NC (ALM)',
    'أنبوب غورجي أسود بحلقة حمراء في الطرفين يمتد أفقياً بزاوية 90° من مضخة التشحيم على العارضة السفلية إلى JB-03.',
  ),
  makeSensor(
    'XV-22',
    'JB-03',
    'HYDRAULIC_LUBE',
    'X11',
    'X11',
    'lubrication_unit',
    'مفتاح ضغط التشحيم المركزي Crouzet (24.5 kg/cm²)',
    'Pressostat Graissage Centralisé Crouzet 83106 (X11)',
    'PRESSOSTAT',
    'STATIONARY',
    'NO',
    1,
    '1 (COM)',
    '4 (NO)',
    'أنبوب غورجي أسود بحلقة زرقاء في الطرفين موازٍ لـ XV-21 من مضخة التشحيم على العارضة السفلية إلى JB-03.',
  ),
  makeSensor(
    'XV-23',
    'JB-03',
    'HYDRAULIC_LUBE',
    'BP01/BP02',
    'BP01/BP02',
    'hydraulic_manifold',
    'مانوستات الضغط الهيدروليكي العام و Gava على المجمع',
    'Manostats Pression Générale & Gavage Bloc CETOP (BP01/BP02)',
    'PRESSOSTAT',
    'STATIONARY',
    'NO',
    2,
    '1 (COM)',
    '4 (NO)',
    'أنبوب غورجي أسود بحلقة خضراء في الطرفين ينزل بزوايا 90° من أعلى المجمع الهيدروليكي ثم يدخل أسفل JB-03.',
  ),
  makeSensor(
    'XV-24',
    'JB-03',
    'HYDRAULIC_LUBE',
    'PRS',
    'PRS (0-10V)',
    'hydraulic_manifold',
    'حساس الضغط الهيدروليكي التناسبي 0–10V',
    'Capteur de Pression Hydraulique Proportionnel 0–10V (PRS)',
    'PRESSOSTAT',
    'STATIONARY',
    'ANALOG_0_10V',
    3,
    '1 (+24V)',
    '2 (0-10V)',
    'أنبوب غورجي أسود بحلقة برتقالية في الطرفين موازٍ لـ XV-23 من حساس PRS على المجمع الهيدروليكي نحو JB-03.',
  ),
  makeSensor(
    'XV-25',
    'JB-03',
    'HYDRAULIC_LUBE',
    'FC_ASP',
    'X12-ASP',
    'hydraulic_power_pack',
    'قاطع صمام سحب المضخة الريشية (SOLDO SB01200-2)',
    'Fin de course Vanne d’Aspiration Pompe à Palettes (FC_ASP)',
    'LIMIT_SWITCH',
    'STATIONARY',
    'NC',
    4,
    '21 (NC)',
    '22 (NC)',
    'أنبوب غورجي أسود بحلقة سماوية في الطرفين يخرج بزوايا 90° من علبة SOLDO فوق صمام السحب عبر المجرى السفلي إلى JB-03.',
  ),
  makeSensor(
    'XV-26',
    'JB-03',
    'HYDRAULIC_LUBE',
    'SG-127',
    'X13-OIL',
    'hydraulic_oil_tank',
    'عوامة مستوى وحرارة خزان الزيت الهيدروليكي (HM 46)',
    'Flotteur Niveau & Sonde Température Réservoir SG-127',
    'LEVEL_TEMP',
    'STATIONARY',
    'NC',
    5,
    '1 (COM)',
    '2 (NC)',
    'أنبوب غورجي أسود بحلقة بنفسجية في الطرفين يمتد أفقياً بزاوية 90° من SG-127 على واجهة الخزان نحو أسفل JB-03.',
  ),
  makeSensor(
    'XV-27',
    'JB-03',
    'HYDRAULIC_LUBE',
    'FC_FILT',
    'X17-FILT',
    'hydraulic_oil_tank',
    'حساس انسداد فلتر الرجوع الهيدروليكي (ΔP Colmatage)',
    'Indicateur Électrique de Colmatage Filtre Retour (FC_FILT)',
    'COLMATAGE',
    'STATIONARY',
    'NO',
    6,
    '13 (COM)',
    '14 (NO)',
    'أنبوب غورجي أسود بحلقة وردية في الطرفين موازٍ لـ XV-26 من قاطع انسداد الفلتر الخارجي نحو JB-03.',
  ),

  // ═══ ZONE 4: JB-04 (DEDICATED THERMAL PROBES / SONDES THERMIQUES — XV-31 .. XV-33) ═══
  makeSensor(
    'XV-31',
    'JB-04',
    'THERMAL_SONDES',
    'SONDE_HUILE',
    'AI-THUILE',
    'hydraulic_oil_tank',
    'صوندة حرارة خزان الزيت الهيدروليكي (طارق طويل داخل الخزان + رأس كروي DIN خارجي)',
    'Sonde PT100 Immersion Réservoir Huile — Tête Sphérique DIN Forme B (XV-31)',
    'THERMAL_PROBE',
    'STATIONARY',
    'PT100_TC',
    2,
    '+ (PT100)',
    '- (PT100)',
    'صوندة فولاذية طويلة غاطسة عمودياً داخل زيت الخزان (تظهر عبر نافذة الفحص) تنتهي خارج الخزان برأس كروي مغطى (DIN Form B) يخرج منه غورجي أسود بحلقة خضراء نحو JB-04.',
  ),
  makeSensor(
    'XV-32',
    'JB-04',
    'THERMAL_SONDES',
    'K4 (Moule Mob.)',
    'TC-K4 / KM2',
    'bakelite_mold',
    'صوندة حرارة مقاومات القالب المتحرك (رأس برغي NPT + نابض + خيط معدني مضفّر)',
    'Sonde Thermique Moule Mobile Wzp-291 — Filetage NPT + Câble Tressé (K4 / XV-32)',
    'THERMAL_PROBE',
    'MOVING_PLATEN',
    'PT100_TC',
    0,
    '+ (K4)',
    '- (K4)',
    'صوندة Wzp-291 مثبتة برأس برغي فولاذي على بلوك مقاومات القالب المتحرك (KM2) مع نابض مرن وخيط معدني مضفّر طويل يتحرك مع القالب بزاوية 90° نحو JB-04 بحلقة حمراء.',
  ),
  makeSensor(
    'XV-33',
    'JB-04',
    'THERMAL_SONDES',
    'K5 (Moule Fix.)',
    'TC-K5 / KM1',
    'bakelite_mold',
    'صوندة حرارة مقاومات القالب الثابت (رأس برغي NPT + نابض + خيط معدني مضفّر)',
    'Sonde Thermique Moule Fixe Wzp-291 — Filetage NPT + Câble Tressé (K5 / XV-33)',
    'THERMAL_PROBE',
    'STATIONARY',
    'PT100_TC',
    1,
    '+ (K5)',
    '- (K5)',
    'صوندة Wzp-291 مثبتة برأس برغي فولاذي على بلوك مقاومات القالب الثابت (KM1) مع نابض مرن وخيط معدني مضفّر متوازٍ مع XV-32 بزاوية 90° نحو JB-04 بحلقة زرقاء.',
  ),
] as const;

export function getSensorsByJunctionBox(
  boxId: JunctionBoxId,
): readonly MachineFieldSensorSpec[] {
  return MACHINE_FIELD_SENSORS.filter((s) => s.boxId === boxId);
}

export function findJunctionBoxById(
  boxId: JunctionBoxId,
): JunctionBoxSpec | undefined {
  return MACHINE_JUNCTION_BOXES.find((b) => b.id === boxId);
}

export function findFieldSensorByXvCode(
  xvCode: string,
): MachineFieldSensorSpec | undefined {
  return MACHINE_FIELD_SENSORS.find((s) => s.xvCode === xvCode);
}

/**
 * Pure deterministic evaluator returning whether a given XV-xx field sensor is
 * currently energized/closed in the live machine simulation snapshot.
 */
export function isFieldSensorLiveActive(
  sensor: MachineFieldSensorSpec,
  snapshot: MachineKinematicSnapshot,
): boolean {
  const inputs = new Set(snapshot.activeInputs);
  switch (sensor.xvCode) {
    case 'XV-01':
      return snapshot.fc1ToggleStraight;
    case 'XV-02':
      return snapshot.fcVerLocked;
    case 'XV-03':
      return snapshot.fcDeverUnlocked;
    case 'XV-04':
      return !snapshot.fc2PlungerMaxLimit; // NC safety loop: closed = SAFE, opens on overtravel
    case 'XV-05':
      return snapshot.bp03PressureReached;
    case 'XV-06':
      return inputs.has('X14');
    case 'XV-07':
      return inputs.has('X00') || inputs.has('X01');
    case 'XV-08':
      return inputs.has('X15') || inputs.has('X16');
    case 'XV-09':
      return true; // AD1 continuous analog reading
    case 'XV-11':
      return snapshot.fcInjContact;
    case 'XV-12':
      return snapshot.fcDosContact;
    case 'XV-13':
      return snapshot.fcBuseAvContact;
    case 'XV-14':
      return snapshot.fcBuseArContact;
    case 'XV-15':
      return inputs.has('X05');
    case 'XV-16':
      return true; // AD2 continuous analog reading
    case 'XV-21':
    case 'XV-22':
    case 'XV-25':
    case 'XV-26':
      return true; // Healthy NC/OK hydraulic & lube monitoring loops
    case 'XV-23':
    case 'XV-24':
      return snapshot.systemPressureBar > 5;
    case 'XV-27':
      return false; // Colmatage NO alarm contact stays open when filter is clean
    case 'XV-31':
      return true; // Tank oil PT100 immersion probe continuously monitors HM 46 temperature
    case 'XV-32':
    case 'XV-33':
      return snapshot.barrelTempC >= 80; // Mold thermal probes active when Bakelite heaters heat the mold
    default:
      return false;
  }
}

export interface MachineSensorWiringAuditReport {
  totalBoxes: number;
  totalSensors: number;
  totalConductors: number;
  movingSensorCount: number;
  stationarySensorCount: number;
  invalidXvCodes: string[];
  duplicateXvCodes: string[];
  duplicateTerminals: string[];
  duplicateConduitRings: string[];
  missingBoxRefs: string[];
  invalidConductorPairs: string[];
  isValid: boolean;
}

const XV_CODE_REGEX = /^XV-(0[1-9]|[1-9][0-9])$/;

export function auditMachineSensorWiring(): MachineSensorWiringAuditReport {
  const boxIds = new Set<string>(MACHINE_JUNCTION_BOXES.map((b) => b.id));
  const seenXv = new Set<string>();
  const duplicateXvCodes: string[] = [];
  const invalidXvCodes: string[] = [];
  const missingBoxRefs: string[] = [];
  const invalidConductorPairs: string[] = [];
  const duplicateTerminals: string[] = [];
  const duplicateConduitRings: string[] = [];
  const seenBoxTerminals = new Set<string>();
  const seenBoxRingColors = new Set<string>();

  let movingSensorCount = 0;
  let stationarySensorCount = 0;

  for (const s of MACHINE_FIELD_SENSORS) {
    if (!XV_CODE_REGEX.test(s.xvCode)) {
      invalidXvCodes.push(s.xvCode);
    }
    if (seenXv.has(s.xvCode)) {
      duplicateXvCodes.push(s.xvCode);
    }
    seenXv.add(s.xvCode);

    if (!boxIds.has(s.boxId)) {
      missingBoxRefs.push(`${s.xvCode}->${s.boxId}`);
    }

    const inKey = `${s.boxId}:${s.wireIn.terminalCode}`;
    const outKey = `${s.boxId}:${s.wireOut.terminalCode}`;
    if (seenBoxTerminals.has(inKey)) duplicateTerminals.push(inKey);
    if (seenBoxTerminals.has(outKey)) duplicateTerminals.push(outKey);
    seenBoxTerminals.add(inKey);
    seenBoxTerminals.add(outKey);

    const ringKey = `${s.boxId}:${s.conduitMarker.colorHex}`;
    if (seenBoxRingColors.has(ringKey)) duplicateConduitRings.push(ringKey);
    seenBoxRingColors.add(ringKey);

    if (
      !s.wireIn.terminalCode.endsWith('-IN') ||
      !s.wireOut.terminalCode.endsWith('-OUT') ||
      s.wireIn.terminalCode === s.wireOut.terminalCode ||
      s.wireIn.colorHex !== SENSOR_WIRE_COLORS.inHex ||
      s.wireOut.colorHex !== SENSOR_WIRE_COLORS.outHex
    ) {
      invalidConductorPairs.push(s.xvCode);
    }

    if (s.kinematicMount === 'STATIONARY') {
      stationarySensorCount += 1;
    } else {
      movingSensorCount += 1;
    }
  }

  const isValid =
    invalidXvCodes.length === 0 &&
    duplicateXvCodes.length === 0 &&
    duplicateTerminals.length === 0 &&
    duplicateConduitRings.length === 0 &&
    missingBoxRefs.length === 0 &&
    invalidConductorPairs.length === 0;

  return {
    totalBoxes: MACHINE_JUNCTION_BOXES.length,
    totalSensors: MACHINE_FIELD_SENSORS.length,
    totalConductors: MACHINE_FIELD_SENSORS.length * 2,
    movingSensorCount,
    stationarySensorCount,
    invalidXvCodes,
    duplicateXvCodes,
    duplicateTerminals,
    duplicateConduitRings,
    missingBoxRefs,
    invalidConductorPairs,
    isValid,
  };
}
