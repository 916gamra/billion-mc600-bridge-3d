import type { MachineCameraPresetId, MachinePartId } from './machineSchema';
import type { MachineKinematicSnapshot } from '../three/machineKinematics';

export type JunctionBoxId =
  | 'JB-01'
  | 'JB-02'
  | 'JB-03'
  | 'JB-04'
  | 'JB-05'
  | 'JB-06';

export type JunctionBoxKind = 'SENSORS' | 'SOLENOIDS_YV' | 'POWER_380_220';

export type SensorZoneId =
  | 'CLAMPING_REAR'
  | 'INJECTION_FRONT'
  | 'HYDRAULIC_LUBE'
  | 'THERMAL_SONDES'
  | 'SOLENOID_VALVES'
  | 'MACHINE_POWER';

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
  boxKind: JunctionBoxKind;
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
  /** Number of cable glands along bottom/top edges */
  glandCount: number;
  /** Total DIN-rail modular screw terminals */
  terminalCount: number;
  /** Dedicated camera preset focusing cleanly on this junction box */
  cameraPreset: MachineCameraPresetId;
  /** Trunk cable specification running from this Junction Box to the Main Armoire */
  trunkCableSpec: string;
  /** Enclosure ingress protection & hardware spec */
  enclosureSpec: string;
}

export interface SolenoidConductorSpec {
  /** Exact DIN terminal code inside JB-05 (e.g. "Y01-+", "Y01--") */
  terminalCode: string;
  /** DIN 43650 / coil pin number ("Pin 1 (+V)" / "Pin 2 (-V)") */
  coilPin: string;
  /** Polarity label */
  polarity: '+V' | '-V';
  /** Arabic/French insulation color label */
  colorName: string;
  /** Strict hex color: Red (#ef4444) for +V, Blue (#3b82f6) for -V */
  colorHex: string;
}

export interface MachineSolenoidCircuitSpec {
  /** Official solenoid valve coil tag (YV3..YV27, YP1, YV17, YV-LUBE) */
  yvCode: string;
  /** Always JB-05 */
  boxId: 'JB-05';
  /** Target MC600AM / EK112T output channel */
  plcOutput: string;
  /** Associated 3D MachinePartId for cross-highlighting */
  machinePartId: MachinePartId;
  /** Arabic technical name */
  arabicName: string;
  /** French industrial designation */
  frenchName: string;
  /** Physical mounting location */
  mountLocation: 'MANIFOLD_UPPER' | 'MANIFOLD_LOWER' | 'MANIFOLD_TOP_RELIEF' | 'LUBE_PUMP_INTERNAL';
  /** Positive supply conductor (+24V DC · Red) */
  wirePlus: SolenoidConductorSpec;
  /** Negative return conductor (-0V DC · Blue) */
  wireMinus: SolenoidConductorSpec;
  /** Colored rubber end-ring & tracer stripe on the black corrugated gorge */
  conduitMarker: ConduitMarkerSpec;
  /** 0-based M20 gland slot on JB-05 */
  glandSlot: number;
  /** Concise physical routing description in Arabic */
  routingNoteArabic: string;
}

export type PowerSupplyVoltage = '380V_3PH' | '220V_1PH';

export interface PowerConductorSpec {
  /** Exact power DIN terminal code inside JB-06 (e.g. "M1-U", "KM1-V", "LP-P1", "LP-N") */
  terminalCode: string;
  /** Electrical 380V three-phase (U/V/W) or 220V single-phase (P1/N) conductor label */
  phaseLabel: 'U' | 'V' | 'W' | 'P1' | 'N';
  /** Arabic/French insulation color name */
  colorName: string;
  /** Standard industrial conductor hex color */
  colorHex: string;
}

export interface MachinePowerCircuitSpec {
  /** Power circuit identifier (PWR-M1, PWR-KM1, PWR-KM2, PWR-LUBE) */
  circuitId: string;
  /** Always JB-06 */
  boxId: 'JB-06';
  /** Armoire switchgear source (VFD-VJ / KM1 / KM2 / R3-220V) */
  armoireSource: string;
  /** Associated 3D MachinePartId */
  machinePartId: MachinePartId;
  /** Arabic technical name */
  arabicName: string;
  /** French industrial designation */
  frenchName: string;
  /** Voltage & phase topology: 380V 3-phase (3 wires) or 220V single-phase (P1 + N) */
  voltage: PowerSupplyVoltage;
  /** Conductor cross-section spec (e.g. "4G6 mm²" / "3G1.5 mm²") */
  cableSectionSpec: string;
  /** Whether the power conduit is rigid or flexes with the moving platen */
  kinematicMount: 'STATIONARY' | 'MOVING_PLATEN';
  /** Active phase/neutral conductors (3 for 380V, 2 for 220V P1+N) */
  conductors: readonly PowerConductorSpec[];
  /** Colored end-ferrule identifying this heavy power corrugated gorge */
  conduitMarker: ConduitMarkerSpec;
  /** 0-based M25/M32 gland slot on JB-06 */
  glandSlot: number;
  /** Concise physical routing note in Arabic */
  routingNoteArabic: string;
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

export const SOLENOID_WIRE_COLORS = {
  /** Solenoid coil +V (+24V DC) feed conductor: Red */
  plusHex: '#ef4444',
  plusNameAr: 'أحمر (+V / +24V)',
  /** Solenoid coil -V (-0V DC) return conductor: Blue */
  minusHex: '#3b82f6',
  minusNameAr: 'أزرق (-V / -0V)',
} as const;

export const POWER_WIRE_COLORS = {
  uHex: '#92400e',
  uNameAr: 'بني (U · 380V)',
  vHex: '#111827',
  vNameAr: 'أسود (V · 380V)',
  wHex: '#64748b',
  wNameAr: 'رمادي (W · 380V)',
  p1Hex: '#dc2626',
  p1NameAr: 'أحمر طور (P1 · 220V)',
  nHex: '#2563eb',
  nNameAr: 'أزرق حيادي (N · 220V)',
  peHex: '#84cc16',
} as const;

/** 15 distinct high-contrast rubber ferrule colors for JB-05 solenoid conduits */
const SOLENOID_CONDUIT_RING_PALETTE = [
  { colorHex: '#ef4444', colorNameAr: 'حلقة حمراء (Rouge)' },
  { colorHex: '#f97316', colorNameAr: 'حلقة برتقالية (Orange)' },
  { colorHex: '#f59e0b', colorNameAr: 'حلقة عنبرية (Ambre)' },
  { colorHex: '#eab308', colorNameAr: 'حلقة صفراء (Jaune)' },
  { colorHex: '#84cc16', colorNameAr: 'حلقة ليمونية (Lime)' },
  { colorHex: '#22c55e', colorNameAr: 'حلقة خضراء (Vert)' },
  { colorHex: '#10b981', colorNameAr: 'حلقة زمردية (Émeraude)' },
  { colorHex: '#14b8a6', colorNameAr: 'حلقة فيروزية (Turquoise)' },
  { colorHex: '#06b6d4', colorNameAr: 'حلقة سماوية (Cyan)' },
  { colorHex: '#0ea5e9', colorNameAr: 'حلقة أزرق فاتح (Bleu Ciel)' },
  { colorHex: '#3b82f6', colorNameAr: 'حلقة زرقاء (Bleu)' },
  { colorHex: '#6366f1', colorNameAr: 'حلقة نيلية (Indigo)' },
  { colorHex: '#a855f7', colorNameAr: 'حلقة بنفسجية (Violet)' },
  { colorHex: '#ec4899', colorNameAr: 'حلقة وردية (Rose)' },
  { colorHex: '#f8fafc', colorNameAr: 'حلقة بيضاء (Blanc · تشحيم)' },
] as const;

export const MACHINE_JUNCTION_BOXES: readonly JunctionBoxSpec[] = [
  {
    id: 'JB-01',
    boxKind: 'SENSORS',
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
    boxKind: 'SENSORS',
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
    boxKind: 'SENSORS',
    zoneId: 'HYDRAULIC_LUBE',
    partId: 'field_sensors',
    arabicTitle: 'صندوق JB-03 · الدائرة الهيدروليكية والتشحيم والخزان والفلاتر',
    frenchTitle: 'Boîte de Jonction JB-03 — Centrale Hydraulique, Graissage, Réservoir & Filtres',
    subtitleArabic:
      'يستقبل 7 أنابيب غورجي سوداء معلمة بحلقات ملونة، ويفرز داخل الصندوق سلكين لكل حساس: أسود (IN) وأصفر (OUT).',
    accentHex: '#f59e0b',
    worldPosition: { x: 0.25, y: 0.76, z: 1.2 },
    dimensions: { w: 0.62, h: 0.42, d: 0.16 },
    glandCount: 7,
    terminalCount: 16, // 7x2 (IN/OUT) + 2 PE
    cameraPreset: 'JB_HYDRAULIC',
    trunkCableSpec: 'Câble blindé 16×0.75 mm² → Armoire MC600AM (X10–X13 · X17 · PRS · BP01/BP02)',
    enclosureSpec: 'IP65 ABS/PC RAL 7035 · مثبت على العمود الوسطي الخارجي · سكة DIN · 7 Presse-étoupes M20 + 1 M25',
  },
  {
    id: 'JB-04',
    boxKind: 'SENSORS',
    zoneId: 'THERMAL_SONDES',
    partId: 'field_sensors',
    arabicTitle: 'صندوق JB-04 (الجانب الخلفي) · صوندات الحرارة (خزان الزيت + القالبين K4/K5)',
    frenchTitle: 'Boîte de Jonction JB-04 (Face Arrière) — Sondes Thermiques (Huile & Moules K4/K5)',
    subtitleArabic:
      'مثبت على الجانب الخلفي للآلة لتفادي الاكتظاظ، ومخصص لصوندات الحرارة XV-31..XV-33 فقط: يستقبل أنبوب خزان الزيت وكابلي القوالب المضفّرين بأسلاك أسود (IN / +) وأصفر (OUT / -).',
    accentHex: '#f43f5e',
    worldPosition: { x: -0.46, y: 0.86, z: -1.25 },
    dimensions: { w: 0.44, h: 0.36, d: 0.16 },
    glandCount: 3,
    terminalCount: 8, // 3x2 (IN/OUT) + 2 PE
    cameraPreset: 'JB_THERMAL',
    trunkCableSpec: 'Câble blindé compensation + PT100 8×0.75 mm² → Armoire MC600AM (T_HUILE · K4 · K5)',
    enclosureSpec: 'IP65 ABS/PC RAL 7035 (Face Arrière) · حامل فولاذي مخصص لصوندات الحرارة · سكة DIN · 3 Presse-étoupes M20 + 1 M25',
  },
  {
    id: 'JB-05',
    boxKind: 'SOLENOIDS_YV',
    zoneId: 'SOLENOID_VALVES',
    partId: 'manifold_solenoids',
    arabicTitle: 'صندوق JB-05 (الجانب الخلفي) · بوبينات YV وبوبينة التشحيم (صفّان DIN · 24V DC)',
    frenchTitle: 'Boîte de Jonction JB-05 (Face Arrière) — 2 Rangées DIN Bobines YV & YV-LUBE (24V DC)',
    subtitleArabic:
      'مثبت على الجانب الخلفي للآلة لتفادي الاكتظاظ، بصفّين كبيرين من البورنيات (8 علوية + 7 سفلية) لوضوح كامل لكل بوبينة YV وبوبينة التشحيم بسلكين: أحمر (+V) وأزرق (-V).',
    accentHex: '#ef4444',
    worldPosition: { x: -1.65, y: 0.86, z: -1.26 },
    dimensions: { w: 0.98, h: 0.64, d: 0.18 },
    glandCount: 15,
    terminalCount: 34, // Row 1: 8x2 + 2 PE = 18; Row 2: 7x2 + 2 PE = 16 -> 34 Bornes
    cameraPreset: 'JB_SOLENOIDS',
    trunkCableSpec: 'Câble multiconducteur 32×1.0 mm² (+24V Rouge / -0V Bleu) → Armoire EK112T / Relais K1–K6',
    enclosureSpec: 'IP65 ABS/PC RAL 7035 Grand Format · غطاء شفاف · صفّان DIN 35mm (+V أحمر / -V أزرق) · 15 Presse-étoupes M20 + 1 M32',
  },
  {
    id: 'JB-06',
    boxKind: 'POWER_380_220',
    zoneId: 'MACHINE_POWER',
    partId: 'hydraulic_power_pack',
    arabicTitle: 'صندوق JB-06 (الجانب الخلفي) · علبة القدرة (380V ثلاثي الطور U·V·W + 220V التشحيم)',
    frenchTitle: 'Boîte de Puissance JB-06 (Face Arrière) — Moteur 18.5kW 380V (U·V·W), Résistances Moules & Graissage 220V',
    subtitleArabic:
      'مثبتة على الجانب الخلفي للآلة لتفادي الاكتظاظ، تجمع كابلات القدرة الكبيرة: 3 أسلاك 380V (U·V·W) للمحرك ومقاومات القالبين (تتفرّع بوضوح إلى رؤوس المقاومات الثلاث ★ Étoile من أعلى القالب) وسلكي 220V (P1 + N) للتشحيم.',
    accentHex: '#f97316',
    worldPosition: { x: -3.22, y: 0.86, z: -1.26 },
    dimensions: { w: 0.64, h: 0.44, d: 0.17 },
    glandCount: 4,
    terminalCount: 14, // (3+3+3) 380V U/V/W + 2 (220V P1/N) + 3 PE
    cameraPreset: 'JB_POWER',
    trunkCableSpec: 'Câbles armés Puissance 4G6 + 2×4G4 (380V U·V·W) + 3G1.5 (220V P1·N) → Armoire DPX³ / VFD-VJ / KM1–KM2 / R3',
    enclosureSpec: 'IP65 Haute Puissance ⚡ 400V AC (Face Arrière) · Borniers céramique/DIN 16 mm² (U·V·W / P1·N) · 4 Presse-étoupes M25/M32 + 1 M40',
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

function makeSolenoidCircuit(
  yvCode: string,
  plcOutput: string,
  machinePartId: MachinePartId,
  arabicName: string,
  frenchName: string,
  mountLocation: MachineSolenoidCircuitSpec['mountLocation'],
  glandSlot: number,
  routingNoteArabic: string,
): MachineSolenoidCircuitSpec {
  const num = String(glandSlot + 1).padStart(2, '0');
  const ring =
    SOLENOID_CONDUIT_RING_PALETTE[glandSlot % SOLENOID_CONDUIT_RING_PALETTE.length];
  return {
    yvCode,
    boxId: 'JB-05',
    plcOutput,
    machinePartId,
    arabicName,
    frenchName,
    mountLocation,
    wirePlus: {
      terminalCode: `Y${num}-+V`,
      coilPin: 'Pin 1 (+V)',
      polarity: '+V',
      colorName: SOLENOID_WIRE_COLORS.plusNameAr,
      colorHex: SOLENOID_WIRE_COLORS.plusHex,
    },
    wireMinus: {
      terminalCode: `Y${num}--V`,
      coilPin: 'Pin 2 (-V)',
      polarity: '-V',
      colorName: SOLENOID_WIRE_COLORS.minusNameAr,
      colorHex: SOLENOID_WIRE_COLORS.minusHex,
    },
    conduitMarker: {
      colorHex: ring.colorHex,
      colorNameAr: ring.colorNameAr,
      ringCode: `Y${num}`,
    },
    glandSlot,
    routingNoteArabic,
  };
}

/**
 * All 15 24V DC Solenoid Valve Coils (12 CETOP 4/3 Manifold Coils + YP1 + YV17 + Internal Lubrication Pump YV-LUBE)
 * routed via black corrugated `gorge` conduits into Junction Box JB-05 with Red (+V) and Blue (-V) conductors.
 */
export const MACHINE_SOLENOID_CIRCUITS: readonly MachineSolenoidCircuitSpec[] = [
  makeSolenoidCircuit(
    'YV3',
    'Y00',
    'manifold_solenoids',
    'بوبينة إغلاق القالب (Fermeture Moule)',
    'Bobine YV3 — Fermeture Moule (CETOP St.1 Haut)',
    'MANIFOLD_UPPER',
    0,
    'تخرج من قابس DIN العلوي للمحطة 1 عبر غورجي أسود بحلقة حمراء إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV10',
    'Y06',
    'manifold_solenoids',
    'بوبينة فتح القالب (Ouverture Moule)',
    'Bobine YV10 — Ouverture Moule (CETOP St.1 Bas)',
    'MANIFOLD_LOWER',
    1,
    'تخرج من قابس DIN السفلي للمحطة 1 عبر غورجي أسود بحلقة برتقالية إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV4',
    'Y17',
    'manifold_solenoids',
    'بوبينة قفل الفيران 140 طن (Verrouillage 140T)',
    'Bobine YV4 — Verrouillage Plongeur 140T (CETOP St.2 Haut)',
    'MANIFOLD_UPPER',
    2,
    'تخرج من قابس DIN العلوي للمحطة 2 عبر غورجي أسود بحلقة عنبرية إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV18',
    'Y14',
    'manifold_solenoids',
    'بوبينة فك قفل الفيران 140 طن (Déverrouillage)',
    'Bobine YV18 — Déverrouillage 140T (CETOP St.2 Bas)',
    'MANIFOLD_LOWER',
    3,
    'تخرج من قابس DIN السفلي للمحطة 2 عبر غورجي أسود بحلقة صفراء إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV8',
    'Y01',
    'manifold_solenoids',
    'بوبينة تقدم عربة الحقن والفوهة (Avance Buse)',
    'Bobine YV8 — Avance Groupe Injection (CETOP St.3 Haut)',
    'MANIFOLD_UPPER',
    4,
    'تخرج من قابس DIN العلوي للمحطة 3 عبر غورجي أسود بحلقة ليمونية إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV9',
    'Y05',
    'manifold_solenoids',
    'بوبينة رجوع عربة الحقن (Recul Buse)',
    'Bobine YV9 — Recul Groupe Injection (CETOP St.3 Bas)',
    'MANIFOLD_LOWER',
    5,
    'تخرج من قابس DIN السفلي للمحطة 3 عبر غورجي أسود بحلقة خضراء إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV5',
    'Y02',
    'manifold_solenoids',
    'بوبينة حقن الباكليت (Injection)',
    'Bobine YV5 — Injection Bakélite (CETOP St.4 Haut)',
    'MANIFOLD_UPPER',
    6,
    'تخرج من قابس DIN العلوي للمحطة 4 عبر غورجي أسود بحلقة زمردية إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV27',
    'Y04',
    'manifold_solenoids',
    'بوبينة سحب الفيس / إزالة الضغط (Décompression)',
    'Bobine YV27 — Retour Vis / Décompression (CETOP St.4 Bas)',
    'MANIFOLD_LOWER',
    7,
    'تخرج من قابس DIN السفلي للمحطة 4 عبر غورجي أسود بحلقة فيروزية إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV11',
    'Y03',
    'manifold_solenoids',
    'بوبينة دوران المحرك الهيدروليكي للفيس (Dosage Vis)',
    'Bobine YV11 — Rotation Vis / Dosage (CETOP St.5 Haut)',
    'MANIFOLD_UPPER',
    8,
    'تخرج من قابس DIN العلوي للمحطة 5 عبر غورجي أسود بحلقة سماوية إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV16',
    'Y12',
    'manifold_solenoids',
    'بوبينة الضغط العام والتحويل (Pression Générale)',
    'Bobine YV16 — Pression Générale / Commutation (CETOP St.5 Bas)',
    'MANIFOLD_LOWER',
    9,
    'تخرج من قابس DIN السفلي للمحطة 5 عبر غورجي أسود بحلقة أزرق فاتح إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV14',
    'Y07',
    'manifold_solenoids',
    'بوبينة خروج الدافعات (Sortie Éjecteur)',
    'Bobine YV14 — Sortie Éjection Hydraulique (CETOP St.6 Haut)',
    'MANIFOLD_UPPER',
    10,
    'تخرج من قابس DIN العلوي للمحطة 6 عبر غورجي أسود بحلقة زرقاء إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV15',
    'Y10',
    'manifold_solenoids',
    'بوبينة رجوع الدافعات (Rentrée Éjecteur)',
    'Bobine YV15 — Rentrée Éjection Hydraulique (CETOP St.6 Bas)',
    'MANIFOLD_LOWER',
    11,
    'تخرج من قابس DIN السفلي للمحطة 6 عبر غورجي أسود بحلقة نيلية إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YP1',
    'DA1',
    'manifold_solenoids',
    'بوبينة الصمام التناسبي للضغط (Valve Proportionnelle Pression)',
    'Bobine YP1 — Valve Proportionnelle Pression / Sécurité',
    'MANIFOLD_TOP_RELIEF',
    12,
    'تخرج من رأس الخرطوشة العلوية على الموزع عبر غورجي أسود بحلقة بنفسجية إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV17',
    'Y15',
    'manifold_solenoids',
    'بوبينة تحديد ضغط الحقن والفيس (Limiteur Injection/Vis)',
    'Bobine YV17 — Valve Limiteur Injection / Vis / Éjection',
    'MANIFOLD_TOP_RELIEF',
    13,
    'تخرج من رأس الخرطوشة العلوية YV17 عبر غورجي أسود بحلقة وردية إلى JB-05 (+V أحمر / -V أزرق).',
  ),
  makeSolenoidCircuit(
    'YV-LUBE',
    'Y13',
    'lubrication_unit',
    'بوبينة التشغيل الداخلية لمضخة التشحيم المركزية',
    'Bobine Interne YV-LUBE — Commande Électrovanne / Relais Pompe de Graissage',
    'LUBE_PUMP_INTERNAL',
    14,
    'تخرج من البوبينة الداخلية لمضخة التشحيم عبر غورجي أسود بحلقة بيضاء بمحاذاة الحامل السفلي إلى JB-05 (+V أحمر / -V أزرق).',
  ),
] as const;

/**
 * Machine Power Circuits collected in Junction Box JB-06:
 *  - 380V 3-Phase (3 wires L1/L2/L3 + PE): Main Hydraulic Motor 18.5 kW + Fixed Mold Heaters KM1 + Moving Mold Heaters KM2
 *  - 220V 1-Phase (2 wires P1 + N + PE): Centralized Lubrication Pump Motor
 */
export const MACHINE_POWER_CIRCUITS: readonly MachinePowerCircuitSpec[] = [
  {
    circuitId: 'PWR-M1',
    boxId: 'JB-06',
    armoireSource: 'VFD-VJ / DPX³ 160 (U · V · W)',
    machinePartId: 'hydraulic_power_pack',
    arabicName: 'المحرك الرئيسي للمضخة الهيدروليكية (18.5 kW · 380V U·V·W)',
    frenchName: 'Moteur Principal Pompe Hydraulique 18.5 kW — 380V Triphasé (U · V · W)',
    voltage: '380V_3PH',
    cableSectionSpec: '4G6 mm² (U + V + W + PE)',
    kinematicMount: 'STATIONARY',
    conductors: [
      { terminalCode: 'M1-U', phaseLabel: 'U', colorName: POWER_WIRE_COLORS.uNameAr, colorHex: POWER_WIRE_COLORS.uHex },
      { terminalCode: 'M1-V', phaseLabel: 'V', colorName: POWER_WIRE_COLORS.vNameAr, colorHex: POWER_WIRE_COLORS.vHex },
      { terminalCode: 'M1-W', phaseLabel: 'W', colorName: POWER_WIRE_COLORS.wNameAr, colorHex: POWER_WIRE_COLORS.wHex },
    ],
    conduitMarker: {
      colorHex: '#f97316',
      colorNameAr: 'حلقة برتقالية قدرة (380V U·V·W محرك)',
      ringCode: 'P01',
    },
    glandSlot: 0,
    routingNoteArabic:
      'كابل قدرة كبير 4G6 يحمل 3 أسلاك 380V (U·V·W) معزولاً بغورجي سميك من علبة توصيل المحرك الهيدروليكي 18.5kW إلى JB-06.',
  },
  {
    circuitId: 'PWR-KM1',
    boxId: 'JB-06',
    armoireSource: 'KM1 (380V Étoile ★ Moule Fixe · U·V·W)',
    machinePartId: 'bakelite_mold',
    arabicName: 'مقاومات تسخين القالب الثابت (KM1 · 380V U·V·W · دخول علوي)',
    frenchName: 'Résistances Chauffantes Moule Fixe KM1 — 380V Triphasé ★ (U · V · W · Entrée Supérieure)',
    voltage: '380V_3PH',
    cableSectionSpec: '4G4 mm² Haute Température (U + V + W + PE)',
    kinematicMount: 'STATIONARY',
    conductors: [
      { terminalCode: 'KM1-U', phaseLabel: 'U', colorName: POWER_WIRE_COLORS.uNameAr, colorHex: POWER_WIRE_COLORS.uHex },
      { terminalCode: 'KM1-V', phaseLabel: 'V', colorName: POWER_WIRE_COLORS.vNameAr, colorHex: POWER_WIRE_COLORS.vHex },
      { terminalCode: 'KM1-W', phaseLabel: 'W', colorName: POWER_WIRE_COLORS.wNameAr, colorHex: POWER_WIRE_COLORS.wHex },
    ],
    conduitMarker: {
      colorHex: '#ef4444',
      colorNameAr: 'حلقة حمراء حرارية (380V U·V·W قالب ثابت)',
      ringCode: 'P02',
    },
    glandSlot: 1,
    routingNoteArabic:
      'كابل كبير 380V (U·V·W) يدخل من أعلى القالب الثابت ويرتفع فوق سكة الأبواب بالكامل (y=4.08) لتفادي انحصاره عند غلق الباب، ثم ينزل على عمود البلاتو الثابت إلى JB-06.',
  },
  {
    circuitId: 'PWR-KM2',
    boxId: 'JB-06',
    armoireSource: 'KM2 (380V Étoile ★ Moule Mobile · U·V·W)',
    machinePartId: 'bakelite_mold',
    arabicName: 'مقاومات تسخين القالب المتحرك (KM2 · 380V U·V·W · دخول علوي مرن)',
    frenchName: 'Résistances Chauffantes Moule Mobile KM2 — 380V Triphasé ★ (U · V · W · Entrée Supérieure)',
    voltage: '380V_3PH',
    cableSectionSpec: '4G4 mm² Flexible Silicone (U + V + W + PE)',
    kinematicMount: 'MOVING_PLATEN',
    conductors: [
      { terminalCode: 'KM2-U', phaseLabel: 'U', colorName: POWER_WIRE_COLORS.uNameAr, colorHex: POWER_WIRE_COLORS.uHex },
      { terminalCode: 'KM2-V', phaseLabel: 'V', colorName: POWER_WIRE_COLORS.vNameAr, colorHex: POWER_WIRE_COLORS.vHex },
      { terminalCode: 'KM2-W', phaseLabel: 'W', colorName: POWER_WIRE_COLORS.wNameAr, colorHex: POWER_WIRE_COLORS.wHex },
    ],
    conduitMarker: {
      colorHex: '#eab308',
      colorNameAr: 'حلقة صفراء حرارية (380V U·V·W قالب متحرك)',
      ringCode: 'P03',
    },
    glandSlot: 2,
    routingNoteArabic:
      'كابل مرن 380V (U·V·W) يركب في أعلى القالب المتحرك ويقوّس علوياً فوق الأبواب بالكامل (y=4.14) بعيداً عن مسار الغلق وصولاً إلى JB-06.',
  },
  {
    circuitId: 'PWR-LUBE',
    boxId: 'JB-06',
    armoireSource: 'R3 / Disjoncteur 220V (P1 + N)',
    machinePartId: 'lubrication_unit',
    arabicName: 'محرك مضخة التشحيم المركزية (220V · سلك P1 + N)',
    frenchName: 'Moteur Pompe de Graissage 3L — 220V AC Monophasé (Phase P1 + Neutre N)',
    voltage: '220V_1PH',
    cableSectionSpec: '3G1.5 mm² (P1 Phase + N Neutre + PE)',
    kinematicMount: 'STATIONARY',
    conductors: [
      { terminalCode: 'LP-P1', phaseLabel: 'P1', colorName: POWER_WIRE_COLORS.p1NameAr, colorHex: POWER_WIRE_COLORS.p1Hex },
      { terminalCode: 'LP-N', phaseLabel: 'N', colorName: POWER_WIRE_COLORS.nNameAr, colorHex: POWER_WIRE_COLORS.nHex },
    ],
    conduitMarker: {
      colorHex: '#38bdf8',
      colorNameAr: 'حلقة زرقاء (220V P1+N تشحيم)',
      ringCode: 'P04',
    },
    glandSlot: 3,
    routingNoteArabic:
      'غورجي أسود بحلقة زرقاء يحمل سلكي تغذية محرك مضخة التشحيم 220V (طور P1 + حيادي N) على الحامل السفلي وصولاً إلى JB-06.',
  },
] as const;

export function getSensorsByJunctionBox(
  boxId: JunctionBoxId,
): readonly MachineFieldSensorSpec[] {
  return MACHINE_FIELD_SENSORS.filter((s) => s.boxId === boxId);
}

export function getSolenoidsByJunctionBox(
  boxId: JunctionBoxId,
): readonly MachineSolenoidCircuitSpec[] {
  return MACHINE_SOLENOID_CIRCUITS.filter((c) => c.boxId === boxId);
}

export function getPowerCircuitsByJunctionBox(
  boxId: JunctionBoxId,
): readonly MachinePowerCircuitSpec[] {
  return MACHINE_POWER_CIRCUITS.filter((c) => c.boxId === boxId);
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

export function isSolenoidCircuitLiveActive(
  circuit: MachineSolenoidCircuitSpec,
  snapshot: MachineKinematicSnapshot,
): boolean {
  if (circuit.yvCode === 'YV-LUBE') {
    return snapshot.systemPressureBar > 5 || snapshot.activeSolenoids.length > 0;
  }
  return snapshot.activeSolenoids.includes(circuit.yvCode);
}

export function isPowerCircuitLiveActive(
  circuit: MachinePowerCircuitSpec,
  snapshot: MachineKinematicSnapshot,
): boolean {
  switch (circuit.circuitId) {
    case 'PWR-M1':
      return snapshot.systemPressureBar > 2 || snapshot.activeSolenoids.length > 0;
    case 'PWR-KM1':
    case 'PWR-KM2':
      return snapshot.barrelTempC >= 80;
    case 'PWR-LUBE':
      return snapshot.systemPressureBar > 5 || snapshot.activeSolenoids.length > 0;
    default:
      return false;
  }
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
  totalSolenoids: number;
  totalPowerCircuits: number;
  totalConductors: number;
  movingSensorCount: number;
  stationarySensorCount: number;
  invalidXvCodes: string[];
  duplicateXvCodes: string[];
  duplicateTerminals: string[];
  duplicateConduitRings: string[];
  missingBoxRefs: string[];
  invalidConductorPairs: string[];
  invalidSolenoidPairs: string[];
  invalidPowerCircuits: string[];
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
  const invalidSolenoidPairs: string[] = [];
  const invalidPowerCircuits: string[] = [];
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

  // Audit JB-05 Solenoid Coils (strict Red +V / Blue -V)
  const seenYv = new Set<string>();
  for (const sol of MACHINE_SOLENOID_CIRCUITS) {
    if (!boxIds.has(sol.boxId)) {
      missingBoxRefs.push(`${sol.yvCode}->${sol.boxId}`);
    }
    if (seenYv.has(sol.yvCode)) {
      invalidSolenoidPairs.push(`DUP:${sol.yvCode}`);
    }
    seenYv.add(sol.yvCode);

    const plusKey = `${sol.boxId}:${sol.wirePlus.terminalCode}`;
    const minusKey = `${sol.boxId}:${sol.wireMinus.terminalCode}`;
    if (seenBoxTerminals.has(plusKey)) duplicateTerminals.push(plusKey);
    if (seenBoxTerminals.has(minusKey)) duplicateTerminals.push(minusKey);
    seenBoxTerminals.add(plusKey);
    seenBoxTerminals.add(minusKey);

    const ringKey = `${sol.boxId}:${sol.conduitMarker.colorHex}`;
    if (seenBoxRingColors.has(ringKey)) duplicateConduitRings.push(ringKey);
    seenBoxRingColors.add(ringKey);

    if (
      sol.wirePlus.polarity !== '+V' ||
      sol.wireMinus.polarity !== '-V' ||
      sol.wirePlus.colorHex !== SOLENOID_WIRE_COLORS.plusHex ||
      sol.wireMinus.colorHex !== SOLENOID_WIRE_COLORS.minusHex
    ) {
      invalidSolenoidPairs.push(sol.yvCode);
    }
  }

  // Audit JB-06 Power Circuits (380V = 3 wires L1/L2/L3, 220V = 2 wires P1/N)
  let powerConductorCount = 0;
  for (const pwr of MACHINE_POWER_CIRCUITS) {
    if (!boxIds.has(pwr.boxId)) {
      missingBoxRefs.push(`${pwr.circuitId}->${pwr.boxId}`);
    }
    const ringKey = `${pwr.boxId}:${pwr.conduitMarker.colorHex}`;
    if (seenBoxRingColors.has(ringKey)) duplicateConduitRings.push(ringKey);
    seenBoxRingColors.add(ringKey);

    powerConductorCount += pwr.conductors.length;
    for (const c of pwr.conductors) {
      const tKey = `${pwr.boxId}:${c.terminalCode}`;
      if (seenBoxTerminals.has(tKey)) duplicateTerminals.push(tKey);
      seenBoxTerminals.add(tKey);
    }

    const labels = pwr.conductors.map((c) => c.phaseLabel).join(',');
    if (pwr.voltage === '380V_3PH' && labels !== 'U,V,W') {
      invalidPowerCircuits.push(pwr.circuitId);
    }
    if (pwr.voltage === '220V_1PH' && labels !== 'P1,N') {
      invalidPowerCircuits.push(pwr.circuitId);
    }
  }

  const isValid =
    invalidXvCodes.length === 0 &&
    duplicateXvCodes.length === 0 &&
    duplicateTerminals.length === 0 &&
    duplicateConduitRings.length === 0 &&
    missingBoxRefs.length === 0 &&
    invalidConductorPairs.length === 0 &&
    invalidSolenoidPairs.length === 0 &&
    invalidPowerCircuits.length === 0;

  return {
    totalBoxes: MACHINE_JUNCTION_BOXES.length,
    totalSensors: MACHINE_FIELD_SENSORS.length,
    totalSolenoids: MACHINE_SOLENOID_CIRCUITS.length,
    totalPowerCircuits: MACHINE_POWER_CIRCUITS.length,
    totalConductors:
      MACHINE_FIELD_SENSORS.length * 2 +
      MACHINE_SOLENOID_CIRCUITS.length * 2 +
      powerConductorCount,
    movingSensorCount,
    stationarySensorCount,
    invalidXvCodes,
    duplicateXvCodes,
    duplicateTerminals,
    duplicateConduitRings,
    missingBoxRefs,
    invalidConductorPairs,
    invalidSolenoidPairs,
    invalidPowerCircuits,
    isValid,
  };
}
