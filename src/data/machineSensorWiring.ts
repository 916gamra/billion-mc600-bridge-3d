import type { MachineCameraPresetId, MachinePartId } from './machineSchema';
import type { MachineKinematicSnapshot } from '../three/machineKinematics';

export type JunctionBoxId = 'JB-01' | 'JB-02' | 'JB-03';

export type SensorZoneId = 'CLAMPING_REAR' | 'INJECTION_FRONT' | 'HYDRAULIC_LUBE';

export type FieldSensorKind =
  | 'LIMIT_SWITCH'
  | 'PRESSOSTAT'
  | 'INDUCTIVE'
  | 'LINEAR_RULER'
  | 'LEVEL_TEMP'
  | 'COLMATAGE';

export type SensorKinematicMount =
  | 'STATIONARY'
  | 'PLUNGER_CARRIER'
  | 'MOVING_PLATEN'
  | 'INJECTION_CARRIAGE'
  | 'FC_DOS_SADDLE'
  | 'MOTOR_SLED';

export type SensorContactType = 'NO' | 'NC' | 'ANALOG_0_10V' | 'NPN_PULSE';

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
  /** Whether the sensor is fixed on chassis or rides on a moving assembly (requires flexible cable loop) */
  kinematicMount: SensorKinematicMount;
  /** Contact/signal type */
  contactType: SensorContactType;
  /** Feed conductor entering the sensor (IN: +24V / Common / +5V Ref) */
  wireIn: SensorConductorSpec;
  /** Return signal conductor exiting the sensor (OUT: Switched 24V / 0-10V / Pulse -> PLC X) */
  wireOut: SensorConductorSpec;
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

/** Standard industrial conductor colors strictly separating sensor feed (IN) from signal return (OUT) */
export const SENSOR_WIRE_COLORS = {
  /** Sensor feed / supply (IN): warm amber-brown (+24V DC / XCOM / +5V Ref) */
  inHex: '#f59e0b',
  /** Sensor switched/analog return (OUT): crisp sky-cyan (Signal -> MC600AM X/AD) */
  outHex: '#38bdf8',
  /** Safety NC return (OUT): vivid rose-red for E-stop / Door / Overtravel safety loops */
  safetyOutHex: '#fb7185',
  /** Analog 0-10V shielded return (OUT): emerald-teal */
  analogOutHex: '#34d399',
  /** Protective Earth (PE) end-clamp & drain shield */
  peHex: '#84cc16',
} as const;

export const MACHINE_JUNCTION_BOXES: readonly JunctionBoxSpec[] = [
  {
    id: 'JB-01',
    zoneId: 'CLAMPING_REAR',
    partId: 'field_sensors',
    arabicTitle: 'صندوق JB-01 · مؤخرة الآلة (الغلق والركبة والفيران 140T)',
    frenchTitle: 'Boîte de Jonction JB-01 — Fermeture, Genouillère & Plongeur',
    subtitleArabic:
      'يجمع أسلاك المدخل (IN) والمخرج (OUT) لكل حساسات وحدة الغلق والركبة والبارة L والطاردة وأبواب الأمان.',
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
      'يجمع أسلاك المدخل (IN) والمخرج (OUT) لقواطع مسطرة البريمة ومسطرة الفوهة وحساس سرعة المحرك B5 ومسطرة AD2.',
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
      'يجمع أسلاك المدخل (IN) والمخرج (OUT) لحساسات مضخة التشحيم وخزان الزيت SG-127 وفلتر الرجوع وصمام السحب والمجمع الهيدروليكي.',
    accentHex: '#f59e0b',
    worldPosition: { x: 0.25, y: 0.76, z: 1.11 },
    dimensions: { w: 0.62, h: 0.42, d: 0.16 },
    glandCount: 7,
    terminalCount: 16, // 7x2 (IN/OUT) + 2 PE
    cameraPreset: 'JB_HYDRAULIC',
    trunkCableSpec: 'Câble blindé 16×0.75 mm² → Armoire MC600AM (X10–X13 · X17 · PRS · BP01/BP02)',
    enclosureSpec: 'IP65 ABS/PC RAL 7035 · مثبت على العمود الوسطي الخارجي · سكة DIN · 7 Presse-étoupes M20 + 1 M25',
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
  const num = xvCode.slice(3); // "01" .. "27"
  const outHex =
    contactType === 'NC'
      ? SENSOR_WIRE_COLORS.safetyOutHex
      : contactType === 'ANALOG_0_10V'
        ? SENSOR_WIRE_COLORS.analogOutHex
        : SENSOR_WIRE_COLORS.outHex;
  const inDesc =
    contactType === 'ANALOG_0_10V'
      ? '+5V/+24V Ref (IN)'
      : '+24V / XCOM (IN)';
  const outColorName =
    contactType === 'NC'
      ? 'وردي-أحمر أمان (Safety NC)'
      : contactType === 'ANALOG_0_10V'
        ? 'أخضر زمردي تناظري (0-10V)'
        : 'أزرق سماوي إشارة (Signal OUT)';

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
      colorName: 'كهرماني/بني تغذية (Feed IN)',
      colorHex: SENSOR_WIRE_COLORS.inHex,
    },
    wireOut: {
      terminalCode: `B${num}-OUT`,
      sensorPin: pinOut,
      label: `${xvCode} OUT · → ${plcChannel}`,
      colorName: outColorName,
      colorHex: outHex,
    },
    glandSlot,
    routingNoteArabic,
  };
}

/**
 * Complete industrial field-sensor registry (22 sensors: XV-01..XV-09, XV-11..XV-16, XV-21..XV-27).
 * Every sensor has an explicit IN conductor and OUT conductor terminating on its own numbered
 * DIN-rail terminal pair inside one of the 3 external Junction Boxes (JB-01, JB-02, JB-03).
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
    'كابل مرن مزدوج (IN+OUT) يتحرك مع حامل الركبة عبر ذراع علوي ثم مسار 90° نحو JB-01.',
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
    'حلقة كابل مرن مزدوج (IN+OUT) تتبع حركة الفيران Plongeur نحو الحاجز الثابت ثم JB-01.',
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
    'حلقة كابل مرن مزدوج (IN+OUT) موازية لـ XV-02 نحو سكة الكابلات الجانبية ثم JB-01.',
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
    'مسار صلب 90° مزدوج (IN+OUT) ينزل بمحاذاة عمود تثبيت FC2 مباشرة نحو JB-01.',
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
    'سلكان منظمان 90° (IN+OUT) من أعلى أسطوانة 140T بمحاذاة الصفيحة الخلفية نحو JB-01.',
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
    'كابل مرن مزدوج (IN+OUT) يتابع انزلاق الصفيحة المتحركة إلى مجرى القاعدة ثم JB-01.',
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
    'سلكا أمان مزدوجان 90° (IN+OUT) داخل مجرى حافة الشاسيه الأمامية نحو JB-01.',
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
    'سلكا أمان 90° (IN+OUT) يعبران أسفل السطح الحديدي من الجهة الخلفية إلى JB-01.',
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
    'زوج محصّن 90° (IN تغذية + OUT إشارة تناظرية) من الطرف الثابت لمسطرة AD1 نحو JB-01.',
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
    'كابل مرن مزدوج (IN+OUT) يخرج من أسفل FC_INJ ويتحرك مع عربة الحقن نحو JB-02.',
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
    'كابل مرن مزدوج (IN+OUT) يتابع حركة عربة الحقن وانزلاق كامة FC_DOS نحو JB-02.',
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
    'سلكان صلبان 90° (IN+OUT) من أسفل مسطرة الفوهة الثابتة عبر حافة الطاولة نحو JB-02.',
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
    'سلكان صلبان 90° (IN+OUT) موازيان لـ XV-13 داخل مجرى حافة طاولة الحقن نحو JB-02.',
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
    'كابل مرن محصّن مزدوج (IN+OUT) من مؤخرة المحرك الخماسي يتابع حركة اللولب نحو JB-02.',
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
    'زوج محصّن 90° (IN+OUT) قصير ومباشر من طرف مسطرة AD2 الثابتة إلى JB-02.',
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
    'سلكان منظمان 90° (IN+OUT) من علبة مضخة التشحيم على طول العارضة السفلية إلى JB-03.',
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
    'سلكان منظمان 90° (IN+OUT) موازيان لـ XV-21 من مضخة التشحيم نحو JB-03.',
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
    'سلكان منظمان 90° (IN+OUT) من أعلى المجمع الهيدروليكي الجانبي مباشرة إلى JB-03.',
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
    'زوج محصّن 90° (IN+OUT) من مقبس DIN لحساس PRS على المجمع الهيدروليكي نحو JB-03.',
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
    'سلكا أمان 90° (IN+OUT) من علبة SOLDO فوق صمام السحب عبر قاعدة المحرك نحو JB-03.',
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
    'سلكان منظمان 90° (IN+OUT) من علبة SG-127 على واجهة خزان الزيت عبر المجرى السفلي نحو JB-03.',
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
    'سلكان منظمان 90° (IN+OUT) من قاطع الفلتر الخارجي موازيان لـ XV-26 نحو JB-03.',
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
  const seenBoxTerminals = new Set<string>();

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

    if (
      !s.wireIn.terminalCode.endsWith('-IN') ||
      !s.wireOut.terminalCode.endsWith('-OUT') ||
      s.wireIn.terminalCode === s.wireOut.terminalCode ||
      s.wireIn.colorHex === s.wireOut.colorHex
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
    missingBoxRefs,
    invalidConductorPairs,
    isValid,
  };
}
