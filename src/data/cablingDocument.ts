import {
  CABINET_SCHEMA,
  CabinetComponent,
  CabinetPin,
  CabinetWire,
  CircuitDomain,
  SignalCategory,
} from './cabinetSchema';
import {
  MACHINE_FIELD_SENSORS,
  MachineFieldSensorSpec,
} from './machineSensorWiring';

export type CablingDomain = 'CABINET_INTERNAL' | 'MACHINE_FIELD';

export type CablingVoltageClass =
  | '24V_DC'
  | '220V_AC'
  | '380V_AC'
  | 'ANALOG'
  | 'TC'
  | 'CAN';

export type CablingSignalRole =
  | 'POWER'
  | 'SOLENOID'
  | 'HEATER_CMD'
  | 'SAFETY_LS'
  | 'RELAY_COIL'
  | 'RELAY_CONTACT'
  | 'SENSOR_X'
  | 'ANALOG_RULER'
  | 'THERMOCOUPLE'
  | 'COMM_BUS'
  | 'MOTOR_CMD';

export type PinGroupCategory =
  | 'POWER_24V'
  | 'INPUT_X'
  | 'OUTPUT_Y'
  | 'RELAY_COIL'
  | 'RELAY_CONTACT'
  | 'ANALOG_RULER'
  | 'THERMOCOUPLE'
  | 'COMM_BUS'
  | 'POWER_AC';

export type ConductorSection =
  | '0.5'
  | '0.75'
  | '1.0'
  | '1.5'
  | '2.5'
  | '4.0'
  | '6.0'
  | '10.0';

export type JunctionBoxTag =
  | ''
  | 'JB-01'
  | 'JB-02'
  | 'JB-03'
  | 'JB-04'
  | 'JB-05'
  | 'JB-06'
  | 'DIRECT';

export type CablingSourceOfTruth = 'MANUAL' | 'FIELD_PHOTO' | 'IMPORTED';

export interface CablingEndpoint {
  component: string;
  pin: string;
  direction: CabinetPin['direction'];
}

export type CablingNodeKind =
  | 'DISTRIBUTION'
  | 'COMMON_RETURN'
  | 'SIGNAL_SPLIT'
  | 'POWER_BUS';

export interface CablingNodeAnchor {
  component: string;
  pin: string;
}

export interface CablingNode {
  nodeId: string;
  label: string;
  voltageClass: CablingVoltageClass;
  domain: CablingDomain;
  kind: CablingNodeKind;
  anchor: CablingNodeAnchor;
  allowOverride: boolean;
  note: string;
  active: boolean;
  verified: boolean;
}

export type CablingNodeDraft = Omit<
  CablingNode,
  'nodeId' | 'allowOverride' | 'note' | 'active' | 'verified'
> &
  Partial<
    Pick<CablingNode, 'allowOverride' | 'note' | 'active' | 'verified'>
  >;

export interface CablingLink {
  linkId: string;
  domain: CablingDomain;
  voltageClass: CablingVoltageClass;
  from: CablingEndpoint;
  to: CablingEndpoint;
  signalRole: CablingSignalRole;
  wireColor: string;
  conductorSection: ConductorSection;
  cableTag: string;
  junctionBox: JunctionBoxTag;
  sourceOfTruth: CablingSourceOfTruth;
  lastVerifiedAt: string | null;
  groupId: string;
  nodeId?: string;
  note: string;
  verified: boolean;
  active: boolean;
}

export type CablingLinkDraft = Omit<
  CablingLink,
  | 'linkId'
  | 'conductorSection'
  | 'cableTag'
  | 'junctionBox'
  | 'sourceOfTruth'
  | 'lastVerifiedAt'
  | 'groupId'
  | 'nodeId'
> &
  Partial<
    Pick<
      CablingLink,
      | 'conductorSection'
      | 'cableTag'
      | 'junctionBox'
      | 'sourceOfTruth'
      | 'lastVerifiedAt'
      | 'groupId'
      | 'nodeId'
    >
  >;

export interface CablingDocumentPolicy {
  hideReferenceWhenCustomActive: boolean;
  requireVerificationForSimulation: boolean;
}

export interface CablingDocument {
  version: 2;
  machine: string;
  controller: string;
  plantLocation: string;
  author: string;
  createdAt: string;
  updatedAt: string;
  policy: CablingDocumentPolicy;
  nodes: CablingNode[];
  links: CablingLink[];
}

export interface CablingSnapshotRecord {
  id: string;
  label: string;
  savedAt: string;
  linkCount: number;
  verifiedCount: number;
  document: CablingDocument;
}

export const MAX_BRANCHES_PER_PIN = 5;

export interface ValidationIssue {
  code:
    | 'SELF_LOOP'
    | 'INVALID_ENDPOINT'
    | 'VOLTAGE_MISMATCH'
    | 'STRONG_WEAK_NO_ISOLATION'
    | 'DIRECTION_CONFLICT'
    | 'DUPLICATE_LINK'
    | 'MAX_BRANCHES_EXCEEDED'
    | 'EK112T_SINK_INFO'
    | 'RELAY_COIL_POLARITY_WARN'
    | 'MULTI_DROP_INFO'
    | 'NODE_MEMBER_INFO'
    | 'NODE_VOLTAGE_MISMATCH'
    | 'NODE_MISSING_WARN'
    | 'SECTION_UNDERSIZED_WARN'
    | 'FIELD_UNSPECIFIED_WARN'
    | 'MISSING_PAIR_WARN';
  severity: 'error' | 'warning' | 'info';
  messageAr: string;
  messageFr?: string;
}

export interface LinkValidationResult {
  valid: boolean;
  isMultiDrop: boolean;
  requiresNodePrompt: boolean;
  existingNodeForAnchor?: CablingNode;
  issues: ValidationIssue[];
}

export interface CablingCounters {
  total: number;
  active: number;
  verified: number;
  unverified: number;
  cabinetInternal: number;
  machineField: number;
  nodesCount: number;
  activeNodesCount: number;
  byVoltage: Record<CablingVoltageClass, number>;
}

export interface CablingAuditFinding {
  id: string;
  linkId?: string;
  nodeId?: string;
  code: ValidationIssue['code'];
  severity: ValidationIssue['severity'];
  messageAr: string;
  messageFr?: string;
}

export interface ComponentCoverageSummary {
  componentId: string;
  shortLabel: string;
  totalPins: number;
  documentedPins: number;
  verifiedLinks: number;
  totalLinks: number;
}

export interface NodeAuditSummary {
  node: CablingNode;
  anchorPinCode: string;
  anchorComponentLabel: string;
  memberLinks: CablingLink[];
  activeMemberCount: number;
  verifiedMemberCount: number;
  hasVoltageConflict: boolean;
}

export interface CablingDocumentAudit {
  errorCount: number;
  warningCount: number;
  infoCount: number;
  unverifiedCount: number;
  multiDropSources: {
    componentId: string;
    pinId: string;
    pinCode: string;
    linkIds: string[];
    nodeId?: string;
  }[];
  nodesSummary: NodeAuditSummary[];
  mc600amUndocumentedPins: EditablePinDescriptor[];
  missingPairs: CablingAuditFinding[];
  findings: CablingAuditFinding[];
  componentCoverage: ComponentCoverageSummary[];
}

export interface EditablePinDescriptor {
  componentId: string;
  componentName: string;
  pinId: string;
  code: string;
  label: string;
  arabicFunction: string;
  direction: CabinetPin['direction'];
  group: PinGroupCategory;
  voltageLabel: string;
  allowedVoltages: CablingVoltageClass[];
  circuitDomain: CircuitDomain;
  isDryContact: boolean;
  isRelayCoil: boolean;
  isVirtualMachineSensor: boolean;
}

export interface EditableComponentDescriptor {
  id: string;
  name: string;
  arabicTitle: string;
  shortLabel: string;
  circuitDomain: CircuitDomain;
  domains: CablingDomain[];
  pins: EditablePinDescriptor[];
}

export const CABLING_STORAGE_KEY = 'billion_h485_cabling_doc_v1';
export const CABLING_SNAPSHOTS_STORAGE_KEY = 'billion_h485_cabling_snapshots_v2';

export const CONDUCTOR_SECTIONS: readonly ConductorSection[] = [
  '0.5',
  '0.75',
  '1.0',
  '1.5',
  '2.5',
  '4.0',
  '6.0',
  '10.0',
];

export const JUNCTION_BOX_OPTIONS: readonly { value: JunctionBoxTag; labelAr: string }[] = [
  { value: '', labelAr: 'داخل الخزانة (بدون علبة)' },
  { value: 'DIRECT', labelAr: 'مباشر إلى الآلة' },
  { value: 'JB-01', labelAr: 'JB-01 (وحدة الغلق / القالب)' },
  { value: 'JB-02', labelAr: 'JB-02 (وحدة الحقن / الفيس)' },
  { value: 'JB-03', labelAr: 'JB-03 (الهيدروليك / التشحيم)' },
  { value: 'JB-04', labelAr: 'JB-04 (صوندات الحرارة TC/PT100)' },
  { value: 'JB-05', labelAr: 'JB-05 (بوبينات YV · +24V أحمر / -0V أزرق)' },
  { value: 'JB-06', labelAr: 'JB-06 (قدرة 380V محرك ومقاومات + 220V تشحيم)' },
];

export const SOURCE_OF_TRUTH_LABELS_AR: Record<CablingSourceOfTruth, string> = {
  MANUAL: 'فحص ميداني يدوي',
  FIELD_PHOTO: 'موثّق من صورة الخزانة',
  IMPORTED: 'مستورد من ملف JSON',
};

export const DEFAULT_CABLING_POLICY: CablingDocumentPolicy = {
  hideReferenceWhenCustomActive: false,
  requireVerificationForSimulation: false,
};

export const CABLING_DOMAIN_LABELS_AR: Record<CablingDomain, string> = {
  CABINET_INTERNAL: 'كابلاج داخلي (Armoire)',
  MACHINE_FIELD: 'كابلاج ميداني (الآلة XV)',
};

export const CABLING_NODE_KIND_LABELS_AR: Record<CablingNodeKind, string> = {
  DISTRIBUTION: 'عقدة توزيع (1 ← N)',
  COMMON_RETURN: 'مسار عودة مشترك (0V / COM)',
  SIGNAL_SPLIT: 'تفريع إشارة (Signal Split)',
  POWER_BUS: 'قضيب تغذية مشترك (Power Bus)',
};

export const CABLING_NODE_KIND_DESC_AR: Record<CablingNodeKind, string> = {
  DISTRIBUTION: 'مخرج واحد يغذي عدة أحمال أو ملفات متوازية.',
  COMMON_RETURN: 'تجميع خطوط الرجوع المشتركة (0V / XCOM / Neutral).',
  SIGNAL_SPLIT: 'توزيع إشارة تحكم أو حساس على أكثر من مدخل.',
  POWER_BUS: 'توزيع جهد تغذية رئيسي (+24V DC أو طور AC).',
};

export const PIN_DIRECTION_SHORT_AR: Record<CabinetPin['direction'], string> = {
  SUPPLY: 'تغذية',
  INPUT: 'مدخل',
  OUTPUT: 'مخرج',
  ANALOG: 'تماثلي',
  COIL_IN: 'ملف',
  DAC_OUT: 'تناسبي',
  COMM: 'اتصال',
  AC_DRIVE: 'قدرة AC',
};

export const PIN_GROUP_ORDER: readonly PinGroupCategory[] = [
  'POWER_24V',
  'INPUT_X',
  'OUTPUT_Y',
  'RELAY_COIL',
  'RELAY_CONTACT',
  'ANALOG_RULER',
  'THERMOCOUPLE',
  'COMM_BUS',
  'POWER_AC',
];

export const VOLTAGE_CLASS_DOT_COLORS: Record<CablingVoltageClass, string> = {
  '24V_DC': '#f59e0b',
  '220V_AC': '#f97316',
  '380V_AC': '#ef4444',
  ANALOG: '#06b6d4',
  TC: '#10b981',
  CAN: '#8b5cf6',
};

export const VOLTAGE_CLASS_LABELS_AR: Record<CablingVoltageClass, string> = {
  '24V_DC': '24V DC (تحكم / ملفات)',
  '220V_AC': '220V AC (ملفات KM / تشحيم)',
  '380V_AC': '380V AC (قدرة ثلاثي الطور)',
  ANALOG: 'تماثلي 0–10V (مساطر / ضغط)',
  TC: 'ثيرموكبل mV (حرارة K-Type)',
  CAN: 'اتصال CAN / RS485',
};

export const SIGNAL_ROLE_LABELS_AR: Record<CablingSignalRole, string> = {
  POWER: 'تغذية طاقة',
  RELAY_COIL: 'ملف ريليه (A1/A2)',
  RELAY_CONTACT: 'تلامس ريليه (COM/NO/NC)',
  SOLENOID: 'صمام هيدروليكي (YV)',
  HEATER_CMD: 'أمر تسخين / كونتاكتور',
  SAFETY_LS: 'حساس أمان (LS/FC)',
  SENSOR_X: 'مدخل حساس رقمي (X)',
  ANALOG_RULER: 'مسطرة خطية / ضغط',
  THERMOCOUPLE: 'حساس حرارة (TC)',
  COMM_BUS: 'ناقل اتصال (CAN/RS485)',
  MOTOR_CMD: 'أمر محرك / مغير سرعة',
};

export const PIN_GROUP_LABELS_AR: Record<PinGroupCategory, string> = {
  POWER_24V: 'تغذية 24V DC / 0V',
  INPUT_X: 'مداخل رقمية X / حساسات',
  OUTPUT_Y: 'مخارج تحكم Y / صمامات',
  RELAY_COIL: 'ملفات الريليه (A1 / A2)',
  RELAY_CONTACT: 'تلامسات الريليه (COM / NO / NC)',
  ANALOG_RULER: 'مساطر خطية وتماثلي (AD / DAC)',
  THERMOCOUPLE: 'ثيرموكبلات الحرارة (K0–K5)',
  COMM_BUS: 'اتصال (CAN / RS485)',
  POWER_AC: 'قدرة وتحكم 220V / 380V AC',
};

export const WIRE_COLOR_SWATCHES: readonly { hex: string; labelAr: string }[] = [
  { hex: '#facc15', labelAr: 'أصفر (+24V)' },
  { hex: '#94a3b8', labelAr: 'رمادي (0V / Sink)' },
  { hex: '#38bdf8', labelAr: 'أزرق سماوي (إشارة X/Y)' },
  { hex: '#22c55e', labelAr: 'أخضر (أمان / ريليه)' },
  { hex: '#f97316', labelAr: 'برتقالي (أمر تسخين)' },
  { hex: '#ef4444', labelAr: 'أحمر (220V AC L / طوارئ)' },
  { hex: '#3b82f6', labelAr: 'أزرق داكن (220V Neutral)' },
  { hex: '#a855f7', labelAr: 'بنفسجي (تناسبي / CAN)' },
  { hex: '#92400e', labelAr: 'بني (طور L1 380V)' },
  { hex: '#1e293b', labelAr: 'أسود (طور L2/L3)' },
];

export const JUNCTION_BOX_OPTIONS_FR: readonly { value: JunctionBoxTag; labelFr: string }[] = [
  { value: '', labelFr: 'Interne armoire (sans boîte)' },
  { value: 'DIRECT', labelFr: 'Direct vers machine' },
  { value: 'JB-01', labelFr: 'JB-01 (Fermeture / Moule)' },
  { value: 'JB-02', labelFr: 'JB-02 (Injection / Vis)' },
  { value: 'JB-03', labelFr: 'JB-03 (Hydraulique / Graissage)' },
  { value: 'JB-04', labelFr: 'JB-04 (Sondes TC / PT100)' },
  { value: 'JB-05', labelFr: 'JB-05 (Électrovannes YV · +24V / -0V)' },
  { value: 'JB-06', labelFr: 'JB-06 (Puissance 380V + Graissage 220V)' },
];

export const CABLING_DOMAIN_LABELS_FR: Record<CablingDomain, string> = {
  CABINET_INTERNAL: 'Armoire interne',
  MACHINE_FIELD: 'Terrain machine (XV)',
};

export const CABLING_NODE_KIND_LABELS_FR: Record<CablingNodeKind, string> = {
  DISTRIBUTION: 'Nœud de distribution (1 → N)',
  COMMON_RETURN: 'Retour commun (0V / COM)',
  SIGNAL_SPLIT: 'Dérivation signal (Split)',
  POWER_BUS: 'Bus d’alimentation (+24V / AC)',
};

export const CABLING_NODE_KIND_DESC_FR: Record<CablingNodeKind, string> = {
  DISTRIBUTION: 'Une sortie alimente plusieurs bobines ou charges en parallèle.',
  COMMON_RETURN: 'Point de regroupement des retours communs (0V / XCOM / Neutre).',
  SIGNAL_SPLIT: 'Répartition d’un signal capteur ou commande vers plusieurs entrées.',
  POWER_BUS: 'Distribution d’alimentation principale (+24V DC ou phase AC).',
};

export const PIN_DIRECTION_SHORT_FR: Record<CabinetPin['direction'], string> = {
  SUPPLY: 'ALIM',
  INPUT: 'ENTRÉE',
  OUTPUT: 'SORTIE',
  ANALOG: 'ANALO',
  COIL_IN: 'BOBINE',
  DAC_OUT: 'PROP',
  COMM: 'BUS',
  AC_DRIVE: 'PUISS',
};

export const VOLTAGE_CLASS_LABELS_FR: Record<CablingVoltageClass, string> = {
  '24V_DC': '24V DC (Contrôle / Bobines)',
  '220V_AC': '220V AC (Bobines KM / Graissage)',
  '380V_AC': '380V AC (Puissance triphasée)',
  ANALOG: 'Analogique 0–10V (Règles / Pression)',
  TC: 'Thermocouple mV (K-Type)',
  CAN: 'Bus CAN / RS485',
};

export const SIGNAL_ROLE_LABELS_FR: Record<CablingSignalRole, string> = {
  POWER: 'Alimentation',
  RELAY_COIL: 'Bobine relais (A1/A2)',
  RELAY_CONTACT: 'Contact sec (COM/NO/NC)',
  SOLENOID: 'Électrovanne (YV)',
  HEATER_CMD: 'Chauffe / Contacteur',
  SAFETY_LS: 'Sécurité porte (LS/FC)',
  SENSOR_X: 'Capteur TOR (X)',
  ANALOG_RULER: 'Règle linéaire / Pression',
  THERMOCOUPLE: 'Sonde thermique (TC)',
  COMM_BUS: 'Bus communication (CAN/RS485)',
  MOTOR_CMD: 'Variateur / Moteur',
};

export const PIN_GROUP_LABELS_FR: Record<PinGroupCategory, string> = {
  POWER_24V: 'Alimentation 24V DC / 0V',
  INPUT_X: 'Entrées TOR X / Capteurs',
  OUTPUT_Y: 'Sorties commande Y / Vannes',
  RELAY_COIL: 'Bobines relais (A1 / A2)',
  RELAY_CONTACT: 'Contacts relais (COM / NO / NC)',
  ANALOG_RULER: 'Règles & Analogique (AD / DAC)',
  THERMOCOUPLE: 'Thermocouples (K0–K5)',
  COMM_BUS: 'Communication (CAN / RS485)',
  POWER_AC: 'Puissance & Commande 220V / 380V AC',
};

export const WIRE_COLOR_SWATCHES_FR: readonly { hex: string; labelFr: string }[] = [
  { hex: '#facc15', labelFr: 'Jaune (+24V)' },
  { hex: '#94a3b8', labelFr: 'Gris (0V / Sink)' },
  { hex: '#38bdf8', labelFr: 'Bleu ciel (Signal X/Y)' },
  { hex: '#22c55e', labelFr: 'Vert (Sécurité / Relais)' },
  { hex: '#f97316', labelFr: 'Orange (Chauffe)' },
  { hex: '#ef4444', labelFr: 'Rouge (220V L / Urgence)' },
  { hex: '#3b82f6', labelFr: 'Bleu foncé (Neutre 220V)' },
  { hex: '#a855f7', labelFr: 'Violet (Prop / CAN)' },
  { hex: '#92400e', labelFr: 'Marron (Phase L1 380V)' },
  { hex: '#1e293b', labelFr: 'Noir (Phase L2/L3)' },
];

const SHORT_COMPONENT_NAMES_FR: Record<string, string> = {
  lrs350_24: 'LRS-350-24 (24V)',
  mc600am: 'MC600AM (PLC)',
  ek112t: 'EK112T (Isolation)',
  relays_k_bank: 'Relais K1–K6',
  heater_contactors: 'KM1 / KM2',
  power_valves: 'DELTA VFD-VJ',
  dpx3_160: 'DPX³ 160',
  repartiteur_4p: 'Répartiteur 4P',
  mold_star_heaters: 'Résistances Moule ★',
  billion_machine: 'Faisceau BILLION',
  machine_xv_sensors: 'Capteurs Machine (XV-01..XV-33)',
};

export function getComponentShortLabelFr(componentId: string, fallback?: string): string {
  return SHORT_COMPONENT_NAMES_FR[componentId] ?? fallback ?? componentId;
}

const SHORT_COMPONENT_NAMES: Record<string, string> = {
  lrs350_24: 'LRS-350-24 (24V)',
  mc600am: 'MC600AM (PLC)',
  ek112t: 'EK112T (عزل)',
  relays_k_bank: 'Relais K1–K6',
  heater_contactors: 'KM1 / KM2',
  power_valves: 'DELTA VFD-VJ',
  dpx3_160: 'DPX³ 160',
  repartiteur_4p: 'Répartiteur 4P',
  mold_star_heaters: 'مقاومات القالب ★',
  billion_machine: 'حزمة آلة BILLION',
  machine_xv_sensors: 'حساسات وصوندات الآلة (XV-01..XV-33)',
};

function inferPinVoltages(
  comp: CabinetComponent,
  pin: CabinetPin,
): {
  allowedVoltages: CablingVoltageClass[];
  group: PinGroupCategory;
  isDryContact: boolean;
  isRelayCoil: boolean;
} {
  const v = pin.voltage.toLowerCase();
  const isRelayBank = comp.id === 'relays_k_bank';
  const isRelayCoil =
    isRelayBank && (pin.id.endsWith('_a1') || pin.id.endsWith('_a2'));
  const isDryContact =
    isRelayBank &&
    (pin.id.endsWith('com') || pin.id.endsWith('no') || pin.id.endsWith('nc'));

  if (isRelayCoil) {
    return {
      allowedVoltages: ['24V_DC'],
      group: 'RELAY_COIL',
      isDryContact: false,
      isRelayCoil: true,
    };
  }
  if (isDryContact) {
    return {
      allowedVoltages: ['24V_DC', '220V_AC'],
      group: 'RELAY_CONTACT',
      isDryContact: true,
      isRelayCoil: false,
    };
  }

  // VFD fault dry contact RA/RB/RC can switch 24V DC control return safely
  if (comp.id === 'power_valves' && pin.id === 'pv_ol') {
    return {
      allowedVoltages: ['24V_DC'],
      group: 'INPUT_X',
      isDryContact: true,
      isRelayCoil: false,
    };
  }

  if (pin.type === 'THERMOCOUPLE' || v.includes('mv') || v.includes('k-type')) {
    return {
      allowedVoltages: ['TC'],
      group: 'THERMOCOUPLE',
      isDryContact: false,
      isRelayCoil: false,
    };
  }
  if (pin.type === 'COMM_BUS' || v.includes('can') || v.includes('rs485') || v.includes('rs422')) {
    return {
      allowedVoltages: ['CAN'],
      group: 'COMM_BUS',
      isDryContact: false,
      isRelayCoil: false,
    };
  }
  if (
    pin.type === 'ANALOG_IN' ||
    pin.type === 'PROP_DAC' ||
    v.includes('0–10v') ||
    v.includes('0-10v') ||
    v.includes('±10v') ||
    v.includes('wiper') ||
    v.includes('analog') ||
    v.includes('ref')
  ) {
    return {
      allowedVoltages: ['ANALOG'],
      group: 'ANALOG_RULER',
      isDryContact: false,
      isRelayCoil: false,
    };
  }
  if (v.includes('380v') || v.includes('400v') || v.includes('3ph') || v.includes('dc bus')) {
    return {
      allowedVoltages: ['380V_AC'],
      group: 'POWER_AC',
      isDryContact: false,
      isRelayCoil: false,
    };
  }
  if (v.includes('220v') || v.includes('230v') || v.includes('ac')) {
    return {
      allowedVoltages: ['220V_AC'],
      group: 'POWER_AC',
      isDryContact: false,
      isRelayCoil: false,
    };
  }

  if (pin.type === 'DC_POS' || pin.type === 'DC_GND') {
    return {
      allowedVoltages: ['24V_DC'],
      group: 'POWER_24V',
      isDryContact: false,
      isRelayCoil: false,
    };
  }
  if (pin.type === 'IN_NPN') {
    return {
      allowedVoltages: ['24V_DC'],
      group: 'INPUT_X',
      isDryContact: false,
      isRelayCoil: false,
    };
  }
  if (pin.type === 'OUT_24V' || pin.type === 'COIL') {
    return {
      allowedVoltages: ['24V_DC'],
      group: 'OUTPUT_Y',
      isDryContact: false,
      isRelayCoil: false,
    };
  }

  return {
    allowedVoltages: ['24V_DC'],
    group: 'POWER_24V',
    isDryContact: false,
    isRelayCoil: false,
  };
}

function sensorToEditablePins(sensor: MachineFieldSensorSpec): EditablePinDescriptor[] {
  const isThermal =
    sensor.kind === 'THERMAL_PROBE' || sensor.contactType === 'PT100_TC';
  const isAnalog =
    !isThermal &&
    (sensor.contactType === 'ANALOG_0_10V' || sensor.kind === 'LINEAR_RULER');
  const vClass: CablingVoltageClass = isThermal
    ? 'TC'
    : isAnalog
      ? 'ANALOG'
      : '24V_DC';
  const group: PinGroupCategory = isThermal
    ? 'THERMOCOUPLE'
    : isAnalog
      ? 'ANALOG_RULER'
      : 'INPUT_X';
  const voltageLabel = isThermal
    ? 'PT100 / Thermocouple'
    : isAnalog
      ? '0–10V Analog'
      : '24V DC';

  return [
    {
      componentId: 'machine_xv_sensors',
      componentName: SHORT_COMPONENT_NAMES.machine_xv_sensors,
      pinId: `${sensor.xvCode.toLowerCase()}_out`,
      code: `${sensor.xvCode} (${sensor.deviceCode}) OUT`,
      label: `${sensor.xvCode} · ${sensor.deviceCode} → ${sensor.plcChannel} (${sensor.boxId} ${sensor.wireOut.terminalCode})`,
      arabicFunction: `${sensor.arabicName} — مخرج إشارة ${sensor.plcChannel}`,
      direction: isAnalog || isThermal ? 'ANALOG' : 'OUTPUT',
      group,
      voltageLabel,
      allowedVoltages: [vClass],
      circuitDomain: 'CONTROL_WEAK',
      isDryContact: false,
      isRelayCoil: false,
      isVirtualMachineSensor: true,
    },
    {
      componentId: 'machine_xv_sensors',
      componentName: SHORT_COMPONENT_NAMES.machine_xv_sensors,
      pinId: `${sensor.xvCode.toLowerCase()}_in`,
      code: `${sensor.xvCode} (${sensor.deviceCode}) IN`,
      label: `${sensor.xvCode} · ${sensor.deviceCode} IN (${sensor.boxId} ${sensor.wireIn.terminalCode})`,
      arabicFunction: `${sensor.arabicName} — مدخل تغذية (${sensor.wireIn.label})`,
      direction: 'INPUT',
      group: isThermal ? 'THERMOCOUPLE' : isAnalog ? 'ANALOG_RULER' : 'POWER_24V',
      voltageLabel,
      allowedVoltages: [vClass],
      circuitDomain: 'CONTROL_WEAK',
      isDryContact: false,
      isRelayCoil: false,
      isVirtualMachineSensor: true,
    },
  ];
}

let cachedCatalog: EditableComponentDescriptor[] | null = null;
let cachedPinMap: Map<string, EditablePinDescriptor> | null = null;

export function getEditableCablingCatalog(): EditableComponentDescriptor[] {
  if (cachedCatalog) return cachedCatalog;

  const components: EditableComponentDescriptor[] = CABINET_SCHEMA.components.map((comp) => {
    const isFieldHarness =
      comp.id === 'billion_machine' || comp.id === 'mold_star_heaters';
    const isFieldBridge =
      comp.id === 'mc600am' ||
      comp.id === 'ek112t' ||
      comp.id === 'relays_k_bank' ||
      comp.id === 'lrs350_24' ||
      comp.id === 'heater_contactors' ||
      comp.id === 'power_valves';

    const domains: CablingDomain[] = isFieldHarness
      ? ['MACHINE_FIELD']
      : isFieldBridge
        ? ['CABINET_INTERNAL', 'MACHINE_FIELD']
        : ['CABINET_INTERNAL'];

    return {
      id: comp.id,
      name: comp.name,
      arabicTitle: comp.arabicTitle,
      shortLabel: SHORT_COMPONENT_NAMES[comp.id] ?? comp.name,
      circuitDomain: comp.circuitDomain,
      domains,
      pins: comp.pins.map((p) => {
        const meta = inferPinVoltages(comp, p);
        return {
          componentId: comp.id,
          componentName: SHORT_COMPONENT_NAMES[comp.id] ?? comp.name,
          pinId: p.id,
          code: p.code,
          label: p.label,
          arabicFunction: p.arabicFunction,
          direction: p.direction,
          group: meta.group,
          voltageLabel: p.voltage,
          allowedVoltages: meta.allowedVoltages,
          circuitDomain: comp.circuitDomain,
          isDryContact: meta.isDryContact,
          isRelayCoil: meta.isRelayCoil,
          isVirtualMachineSensor: false,
        };
      }),
    };
  });

  // Add formal Machine XV-01..XV-33 Field Sensors & Thermal Probes catalog for MACHINE_FIELD domain
  components.push({
    id: 'machine_xv_sensors',
    name: 'BILLION H 485/140 Field Sensors & Thermal Probes (XV-01..XV-33 · JB-01..JB-04)',
    arabicTitle: 'حساسات وصوندات جسم الآلة المرقمة (XV-01..XV-33 عبر JB-01 .. JB-04)',
    shortLabel: SHORT_COMPONENT_NAMES.machine_xv_sensors,
    circuitDomain: 'CONTROL_WEAK',
    domains: ['MACHINE_FIELD'],
    pins: MACHINE_FIELD_SENSORS.flatMap(sensorToEditablePins),
  });

  cachedCatalog = components;
  cachedPinMap = new Map();
  for (const c of components) {
    for (const p of c.pins) {
      cachedPinMap.set(`${c.id}::${p.pinId}`, p);
    }
  }
  return components;
}

export function findEditablePin(
  componentId: string,
  pinId: string,
): EditablePinDescriptor | undefined {
  if (!cachedPinMap) getEditableCablingCatalog();
  return cachedPinMap?.get(`${componentId}::${pinId}`);
}

export function suggestVoltageClass(
  fromPin?: EditablePinDescriptor,
  toPin?: EditablePinDescriptor,
): CablingVoltageClass {
  if (fromPin && toPin) {
    const common = fromPin.allowedVoltages.find((v) =>
      toPin.allowedVoltages.includes(v),
    );
    if (common) return common;
  }
  if (fromPin?.allowedVoltages[0]) return fromPin.allowedVoltages[0];
  if (toPin?.allowedVoltages[0]) return toPin.allowedVoltages[0];
  return '24V_DC';
}

export function suggestSignalRole(
  fromPin?: EditablePinDescriptor,
  toPin?: EditablePinDescriptor,
): CablingSignalRole {
  if (fromPin?.isRelayCoil || toPin?.isRelayCoil) return 'RELAY_COIL';
  if (fromPin?.isDryContact || toPin?.isDryContact) return 'RELAY_CONTACT';
  if (fromPin?.group === 'THERMOCOUPLE' || toPin?.group === 'THERMOCOUPLE') {
    return 'THERMOCOUPLE';
  }
  if (fromPin?.group === 'COMM_BUS' || toPin?.group === 'COMM_BUS') {
    return 'COMM_BUS';
  }
  if (fromPin?.group === 'ANALOG_RULER' || toPin?.group === 'ANALOG_RULER') {
    return 'ANALOG_RULER';
  }
  if (fromPin?.group === 'POWER_24V' || fromPin?.group === 'POWER_AC') {
    return 'POWER';
  }
  if (fromPin?.isVirtualMachineSensor || toPin?.group === 'INPUT_X') {
    return 'SENSOR_X';
  }
  if (toPin?.componentId === 'heater_contactors' || toPin?.componentId === 'mold_star_heaters') {
    return 'HEATER_CMD';
  }
  return 'SOLENOID';
}

export function suggestConductorSection(
  voltageClass: CablingVoltageClass,
  role?: CablingSignalRole,
): ConductorSection {
  if (voltageClass === '380V_AC') {
    return role === 'MOTOR_CMD' ? '4.0' : '2.5';
  }
  if (voltageClass === '220V_AC') {
    return role === 'HEATER_CMD' || role === 'POWER' ? '1.5' : '1.0';
  }
  if (voltageClass === 'ANALOG' || voltageClass === 'TC' || voltageClass === 'CAN') {
    return '0.5';
  }
  return role === 'POWER' ? '1.0' : '0.75';
}

export function suggestWireColor(
  voltageClass: CablingVoltageClass,
  role?: CablingSignalRole,
): string {
  if (voltageClass === '380V_AC') return '#92400e';
  if (voltageClass === '220V_AC') return '#ef4444';
  if (voltageClass === 'ANALOG' || voltageClass === 'CAN') return '#a855f7';
  if (voltageClass === 'TC') return '#f97316';
  if (role === 'POWER') return '#facc15';
  if (role === 'RELAY_COIL' || role === 'RELAY_CONTACT' || role === 'SAFETY_LS') {
    return '#22c55e';
  }
  if (role === 'HEATER_CMD') return '#f97316';
  return '#38bdf8';
}

export function nextLinkId(links: readonly CablingLink[]): string {
  let maxNum = 0;
  for (const l of links) {
    const match = /^L-(\d+)$/.exec(l.linkId);
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  return `L-${String(maxNum + 1).padStart(3, '0')}`;
}

export function nextNodeId(nodes: readonly CablingNode[]): string {
  let maxNum = 0;
  for (const n of nodes) {
    const match = /^N-(\d+)$/.exec(n.nodeId);
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }
  return `N-${String(maxNum + 1).padStart(3, '0')}`;
}

export function suggestNodeKind(
  anchorPin: EditablePinDescriptor,
  voltageClass: CablingVoltageClass,
): CablingNodeKind {
  const hay = `${anchorPin.code} ${anchorPin.pinId} ${anchorPin.arabicFunction}`.toLowerCase();
  if (
    /0v|gnd|com|xcom|vneg|_n\b|neutral/.test(hay) &&
    voltageClass !== '380V_AC'
  ) {
    return 'COMMON_RETURN';
  }
  if (
    anchorPin.direction === 'SUPPLY' ||
    voltageClass === '380V_AC' ||
    voltageClass === '220V_AC'
  ) {
    return 'POWER_BUS';
  }
  if (
    anchorPin.direction === 'INPUT' ||
    anchorPin.direction === 'ANALOG' ||
    anchorPin.direction === 'COMM'
  ) {
    return 'SIGNAL_SPLIT';
  }
  return 'DISTRIBUTION';
}

export function suggestNodeLabel(
  anchorPin: EditablePinDescriptor,
  kind: CablingNodeKind,
): string {
  switch (kind) {
    case 'POWER_BUS':
      return `تغذية مشتركة ${anchorPin.code}`;
    case 'COMMON_RETURN':
      return `مشترك ${anchorPin.code}`;
    case 'SIGNAL_SPLIT':
      return `تفريع إشارة ${anchorPin.code}`;
    default:
      return `عقدة توزيع ${anchorPin.code}`;
  }
}

export function suggestNodeLabelFr(
  anchorPin: EditablePinDescriptor,
  kind: CablingNodeKind,
): string {
  switch (kind) {
    case 'POWER_BUS':
      return `Bus alim ${anchorPin.code}`;
    case 'COMMON_RETURN':
      return `Commun ${anchorPin.code}`;
    case 'SIGNAL_SPLIT':
      return `Dérivation ${anchorPin.code}`;
    default:
      return `Nœud ${anchorPin.code}`;
  }
}

export function countBranchesForPin(
  links: readonly CablingLink[],
  componentId: string,
  pinId: string,
  ignoreLinkId?: string,
): number {
  let count = 0;
  for (const l of links) {
    if (l.linkId === ignoreLinkId) continue;
    if (
      (l.from.component === componentId && l.from.pin === pinId) ||
      (l.to.component === componentId && l.to.pin === pinId)
    ) {
      count++;
    }
  }
  return count;
}

export function createCablingNode(
  draft: CablingNodeDraft,
  existingNodes: readonly CablingNode[] = [],
): CablingNode {
  return {
    nodeId: nextNodeId(existingNodes),
    label: draft.label.trim().slice(0, 64) || `عقدة ${nextNodeId(existingNodes)}`,
    voltageClass: draft.voltageClass,
    domain: draft.domain,
    kind: draft.kind,
    anchor: {
      component: draft.anchor.component,
      pin: draft.anchor.pin,
    },
    allowOverride: draft.allowOverride ?? true,
    note: (draft.note ?? '').trim().slice(0, 220),
    active: draft.active ?? true,
    verified: draft.verified ?? false,
  };
}

export function createCablingLink(
  draft: CablingLinkDraft,
  existingLinks: readonly CablingLink[] = [],
  now = new Date(),
): CablingLink {
  const isoDate = now.toISOString().slice(0, 10);
  const cleanNodeId =
    draft.nodeId && /^N-\d{1,4}$/.test(draft.nodeId.trim())
      ? draft.nodeId.trim()
      : undefined;
  return {
    linkId: nextLinkId(existingLinks),
    domain: draft.domain,
    voltageClass: draft.voltageClass,
    from: draft.from,
    to: draft.to,
    signalRole: draft.signalRole,
    wireColor: draft.wireColor,
    conductorSection:
      draft.conductorSection ??
      suggestConductorSection(draft.voltageClass, draft.signalRole),
    cableTag: (draft.cableTag ?? '').trim().slice(0, 32),
    junctionBox: draft.junctionBox ?? '',
    sourceOfTruth: draft.sourceOfTruth ?? 'MANUAL',
    lastVerifiedAt: draft.verified ? (draft.lastVerifiedAt ?? isoDate) : null,
    groupId: (draft.groupId ?? '').trim().slice(0, 24),
    ...(cleanNodeId ? { nodeId: cleanNodeId } : {}),
    note: draft.note.trim().slice(0, 220),
    verified: draft.verified,
    active: draft.active,
  };
}

/**
 * Atomically creates a Gathering Node (CablingNode) anchored on `anchor`, binds all
 * existing compatible links touching `anchor` to that nodeId, and appends the new
 * branch link bound to the same node. Rejects cleanly if electrical safety validation fails.
 */
export function createNodeAndBindBranch(
  doc: CablingDocument,
  anchor: CablingNodeAnchor,
  newLinkDraft: CablingLinkDraft,
  nodeOptions?: {
    kind?: CablingNodeKind;
    label?: string;
    note?: string;
  },
  now = new Date(),
):
  | { ok: true; document: CablingDocument; node: CablingNode; link: CablingLink }
  | { ok: false; validation: LinkValidationResult } {
  const anchorMeta = findEditablePin(anchor.component, anchor.pin);
  const kind =
    nodeOptions?.kind ??
    (anchorMeta
      ? suggestNodeKind(anchorMeta, newLinkDraft.voltageClass)
      : 'DISTRIBUTION');
  const label =
    nodeOptions?.label?.trim() ||
    (anchorMeta ? suggestNodeLabel(anchorMeta, kind) : `عقدة ${anchor.pin}`);

  const newNode = createCablingNode(
    {
      label,
      voltageClass: newLinkDraft.voltageClass,
      domain: newLinkDraft.domain,
      kind,
      anchor,
      allowOverride: true,
      note: nodeOptions?.note ?? '',
      active: true,
      verified: false,
    },
    doc.nodes,
  );

  const nextNodes = [...doc.nodes, newNode];
  const draftWithNode: CablingLinkDraft = {
    ...newLinkDraft,
    nodeId: newNode.nodeId,
  };

  // Validate against strict electrical invariants (node NEVER bypasses voltage or Strong↔Weak errors)
  const validation = validateCablingLink(
    draftWithNode,
    doc.links,
    undefined,
    nextNodes,
  );
  if (!validation.valid) {
    return { ok: false, validation };
  }

  // Bind existing compatible sibling links touching the same anchor pin
  const updatedExistingLinks = doc.links.map((l) => {
    const touchesAnchor =
      (l.from.component === anchor.component && l.from.pin === anchor.pin) ||
      (l.to.component === anchor.component && l.to.pin === anchor.pin);
    if (
      touchesAnchor &&
      !l.nodeId &&
      l.voltageClass === newNode.voltageClass
    ) {
      return { ...l, nodeId: newNode.nodeId };
    }
    return l;
  });

  const newLink = createCablingLink(draftWithNode, updatedExistingLinks, now);
  const isoDate = now.toISOString().slice(0, 10);

  return {
    ok: true,
    node: newNode,
    link: newLink,
    document: {
      ...doc,
      updatedAt: isoDate,
      nodes: nextNodes,
      links: [...updatedExistingLinks, newLink],
    },
  };
}

/**
 * Cleanly dissolves a CablingNode and clears dangling nodeId references from member links.
 */
export function dissolveNodeInDocument(
  doc: CablingDocument,
  nodeId: string,
  now = new Date(),
): CablingDocument {
  return {
    ...doc,
    updatedAt: now.toISOString().slice(0, 10),
    nodes: doc.nodes.filter((n) => n.nodeId !== nodeId),
    links: doc.links.map((l) => {
      if (l.nodeId !== nodeId) return l;
      const copy: CablingLink = { ...l };
      delete copy.nodeId;
      return copy;
    }),
  };
}

export interface AdaptivePinConnection {
  link: CablingLink;
  role: 'OUT' | 'IN';
  peerComponentId: string;
  peerComponentLabel: string;
  peerPinId: string;
  peerPinCode: string;
  peerArabicFunction: string;
  node?: CablingNode;
}

export interface AdaptiveComponentGraph {
  componentId: string;
  linksByPin: Map<string, AdaptivePinConnection[]>;
  nodesByPin: Map<string, CablingNode[]>;
  connectedPeerCounts: Map<string, number>;
  connectedPeerIdsRanked: string[];
  totalLinks: number;
  documentedPinCount: number;
}

/**
 * Builds the live bidirectional adaptive wiring graph for any selected component.
 * Links created while editing another component (e.g., MC600AM → EK112T) automatically
 * appear under the corresponding pins of EK112T with peer rankings for dropdown prioritization.
 */
export function buildAdaptiveComponentGraph(
  doc: CablingDocument,
  componentId: string,
): AdaptiveComponentGraph {
  const linksByPin = new Map<string, AdaptivePinConnection[]>();
  const nodesByPin = new Map<string, CablingNode[]>();
  const connectedPeerCounts = new Map<string, number>();
  const nodeById = new Map<string, CablingNode>();
  const compLabelById = new Map<string, string>();

  for (const c of getEditableCablingCatalog()) {
    compLabelById.set(c.id, c.shortLabel);
  }
  for (const n of doc.nodes) {
    nodeById.set(n.nodeId, n);
    if (n.anchor.component === componentId) {
      const bucket = nodesByPin.get(n.anchor.pin) ?? [];
      bucket.push(n);
      nodesByPin.set(n.anchor.pin, bucket);
    }
  }

  let totalLinks = 0;

  for (const link of doc.links) {
    const isFrom = link.from.component === componentId;
    const isTo = link.to.component === componentId;
    if (!isFrom && !isTo) continue;

    totalLinks++;
    const node = link.nodeId ? nodeById.get(link.nodeId) : undefined;

    if (isFrom) {
      const peerMeta = findEditablePin(link.to.component, link.to.pin);
      const entry: AdaptivePinConnection = {
        link,
        role: 'OUT',
        peerComponentId: link.to.component,
        peerComponentLabel:
          compLabelById.get(link.to.component) ?? link.to.component,
        peerPinId: link.to.pin,
        peerPinCode: peerMeta?.code ?? link.to.pin,
        peerArabicFunction: peerMeta?.arabicFunction ?? '',
        node,
      };
      const arr = linksByPin.get(link.from.pin) ?? [];
      arr.push(entry);
      linksByPin.set(link.from.pin, arr);

      if (link.to.component !== componentId) {
        connectedPeerCounts.set(
          link.to.component,
          (connectedPeerCounts.get(link.to.component) ?? 0) + 1,
        );
      }
      if (node) {
        const pinNodes = nodesByPin.get(link.from.pin) ?? [];
        if (!pinNodes.some((x) => x.nodeId === node.nodeId)) {
          pinNodes.push(node);
          nodesByPin.set(link.from.pin, pinNodes);
        }
      }
    }

    if (isTo) {
      const peerMeta = findEditablePin(link.from.component, link.from.pin);
      const entry: AdaptivePinConnection = {
        link,
        role: 'IN',
        peerComponentId: link.from.component,
        peerComponentLabel:
          compLabelById.get(link.from.component) ?? link.from.component,
        peerPinId: link.from.pin,
        peerPinCode: peerMeta?.code ?? link.from.pin,
        peerArabicFunction: peerMeta?.arabicFunction ?? '',
        node,
      };
      const arr = linksByPin.get(link.to.pin) ?? [];
      arr.push(entry);
      linksByPin.set(link.to.pin, arr);

      if (link.from.component !== componentId) {
        connectedPeerCounts.set(
          link.from.component,
          (connectedPeerCounts.get(link.from.component) ?? 0) + 1,
        );
      }
      if (node) {
        const pinNodes = nodesByPin.get(link.to.pin) ?? [];
        if (!pinNodes.some((x) => x.nodeId === node.nodeId)) {
          pinNodes.push(node);
          nodesByPin.set(link.to.pin, pinNodes);
        }
      }
    }
  }

  const connectedPeerIdsRanked = Array.from(connectedPeerCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

  return {
    componentId,
    linksByPin,
    nodesByPin,
    connectedPeerCounts,
    connectedPeerIdsRanked,
    totalLinks,
    documentedPinCount: linksByPin.size,
  };
}

export interface TargetPinCompatibility {
  pin: EditablePinDescriptor;
  isCompatible: boolean;
  sharedVoltages: CablingVoltageClass[];
  incompatibleReasonAr?: string;
  incompatibleReasonFr?: string;
}

/**
 * Evaluates candidate destination pins on `targetComp` relative to `sourcePin`.
 * By default returns only electrically compatible pins; set `includeIncompatible = true`
 * to expose all pins with clear incompatibility badges.
 */
export function getCompatibleTargetPins(
  sourcePin: EditablePinDescriptor,
  targetComp: EditableComponentDescriptor,
  includeIncompatible = false,
): TargetPinCompatibility[] {
  const results: TargetPinCompatibility[] = [];

  for (const candidate of targetComp.pins) {
    if (
      candidate.componentId === sourcePin.componentId &&
      candidate.pinId === sourcePin.pinId
    ) {
      continue;
    }

    const sharedVoltages = candidate.allowedVoltages.filter((v) =>
      sourcePin.allowedVoltages.includes(v),
    );
    let isCompatible = sharedVoltages.length > 0;
    let incompatibleReasonAr: string | undefined;
    let incompatibleReasonFr: string | undefined;

    if (!isCompatible) {
      incompatibleReasonAr = `تعارض جهد (${candidate.allowedVoltages.join('/')})`;
      incompatibleReasonFr = `Conflit tension (${candidate.allowedVoltages.join('/')})`;
    } else {
      // Check Strong Electric ↔ Weak Control isolation guard on the best shared voltage
      const primaryV = sharedVoltages[0];
      const isStrongWeak =
        (sourcePin.circuitDomain === 'STRONG_ELECTRIC' &&
          candidate.circuitDomain === 'CONTROL_WEAK') ||
        (sourcePin.circuitDomain === 'CONTROL_WEAK' &&
          candidate.circuitDomain === 'STRONG_ELECTRIC');
      const isAllowedInterface =
        primaryV === 'CAN' ||
        primaryV === 'ANALOG' ||
        sourcePin.isDryContact ||
        candidate.isDryContact ||
        (sourcePin.componentId === 'power_valves' &&
          sourcePin.pinId === 'pv_mi1') ||
        (candidate.componentId === 'power_valves' &&
          candidate.pinId === 'pv_mi1');

      if (
        isStrongWeak &&
        !isAllowedInterface &&
        (primaryV === '380V_AC' || primaryV === '220V_AC')
      ) {
        isCompatible = false;
        incompatibleReasonAr = 'يتطلب عزل جلفاني (تيار قوي ↔ تحكم ضعيف)';
        incompatibleReasonFr = 'Isolation galvanique requise (Fort ↔ Faible)';
      }
    }

    if (isCompatible || includeIncompatible) {
      results.push({
        pin: candidate,
        isCompatible,
        sharedVoltages,
        incompatibleReasonAr,
        incompatibleReasonFr,
      });
    }
  }

  return results;
}

export function groupEditablePins(
  pins: readonly EditablePinDescriptor[],
  locale: 'ar' | 'fr' = 'ar',
): { group: PinGroupCategory; label: string; pins: EditablePinDescriptor[] }[] {
  const buckets = new Map<PinGroupCategory, EditablePinDescriptor[]>();
  for (const p of pins) {
    const arr = buckets.get(p.group);
    if (arr) arr.push(p);
    else buckets.set(p.group, [p]);
  }
  const out: {
    group: PinGroupCategory;
    label: string;
    pins: EditablePinDescriptor[];
  }[] = [];
  for (const g of PIN_GROUP_ORDER) {
    const list = buckets.get(g);
    if (list && list.length > 0) {
      out.push({
        group: g,
        label: locale === 'fr' ? PIN_GROUP_LABELS_FR[g] : PIN_GROUP_LABELS_AR[g],
        pins: list,
      });
    }
  }
  return out;
}

export function getUndocumentedPinsForComponent(
  doc: CablingDocument,
  componentId: string,
): EditablePinDescriptor[] {
  const comp = getEditableCablingCatalog().find((c) => c.id === componentId);
  if (!comp) return [];
  const touched = new Set<string>();
  for (const l of doc.links) {
    if (l.from.component === componentId) touched.add(l.from.pin);
    if (l.to.component === componentId) touched.add(l.to.pin);
  }
  return comp.pins.filter((p) => !touched.has(p.pinId));
}

/**
 * Pure electrical & EMC safety validation engine for Cabling Editor Mode.
 * Enforces voltage compatibility, direction sanity, Strong↔Weak galvanic isolation,
 * Gathering Node (CablingNode) validation & multi-drop prompting, conductor section sizing,
 * field-box clarity, and EK112T sink / relay coil polarity guidance.
 *
 * SAFETY INVARIANT: A CablingNode (allowOverride) NEVER bypasses VOLTAGE_MISMATCH,
 * STRONG_WEAK_NO_ISOLATION, SELF_LOOP, or INVALID_ENDPOINT.
 */
export function validateCablingLink(
  draft: CablingLinkDraft,
  existingLinks: readonly CablingLink[] = [],
  ignoreLinkId?: string,
  existingNodes: readonly CablingNode[] = [],
): LinkValidationResult {
  const issues: ValidationIssue[] = [];

  if (
    draft.from.component === draft.to.component &&
    draft.from.pin === draft.to.pin
  ) {
    issues.push({
      code: 'SELF_LOOP',
      severity: 'error',
      messageAr: 'لا يمكن ربط الطرف بنفسه (Self-loop ممنوع).',
      messageFr: 'Boucle locale interdite : une borne ne peut pas être reliée à elle-même.',
    });
    return { valid: false, isMultiDrop: false, requiresNodePrompt: false, issues };
  }

  const fromMeta = findEditablePin(draft.from.component, draft.from.pin);
  const toMeta = findEditablePin(draft.to.component, draft.to.pin);

  if (!fromMeta || !toMeta) {
    issues.push({
      code: 'INVALID_ENDPOINT',
      severity: 'error',
      messageAr: 'أحد المكوّنات أو الأطراف المختارة غير معرّف في الخزانة أو الآلة.',
      messageFr: 'Composant ou borne introuvable dans le référentiel armoire/machine.',
    });
    return { valid: false, isMultiDrop: false, requiresNodePrompt: false, issues };
  }

  // 1. Voltage compatibility check
  const fromAllows = fromMeta.allowedVoltages.includes(draft.voltageClass);
  const toAllows = toMeta.allowedVoltages.includes(draft.voltageClass);
  if (!fromAllows || !toAllows) {
    issues.push({
      code: 'VOLTAGE_MISMATCH',
      severity: 'error',
      messageAr: `تعارض في فئة الجهد (${draft.voltageClass}): الطرف ${fromMeta.code} يقبل [${fromMeta.allowedVoltages.join(' / ')}] والطرف ${toMeta.code} يقبل [${toMeta.allowedVoltages.join(' / ')}].`,
      messageFr: `Incompatibilité tension (${draft.voltageClass}) : ${fromMeta.code} accepte [${fromMeta.allowedVoltages.join('/')}], ${toMeta.code} accepte [${toMeta.allowedVoltages.join('/')}].`,
    });
  }

  // 2. Strong Electric ↔ Weak Control isolation guard (EMC & safety)
  const isStrongWeakPair =
    (fromMeta.circuitDomain === 'STRONG_ELECTRIC' &&
      toMeta.circuitDomain === 'CONTROL_WEAK') ||
    (fromMeta.circuitDomain === 'CONTROL_WEAK' &&
      toMeta.circuitDomain === 'STRONG_ELECTRIC');

  const isAllowedStrongWeakInterface =
    draft.voltageClass === 'CAN' ||
    draft.voltageClass === 'ANALOG' ||
    fromMeta.isDryContact ||
    toMeta.isDryContact ||
    (fromMeta.componentId === 'power_valves' && fromMeta.pinId === 'pv_mi1') ||
    (toMeta.componentId === 'power_valves' && toMeta.pinId === 'pv_mi1');

  if (
    isStrongWeakPair &&
    !isAllowedStrongWeakInterface &&
    (draft.voltageClass === '380V_AC' || draft.voltageClass === '220V_AC')
  ) {
    issues.push({
      code: 'STRONG_WEAK_NO_ISOLATION',
      severity: 'error',
      messageAr:
        'ممنوع ربط دائرة التيار القوي (220V/380V AC) مباشرة بدائرة التحكم الضعيف (MC600AM) دون طبقة عزل جلفاني عبر EK112T أو ريليهات K1–K6.',
      messageFr:
        'Liaison directe Puissance (220V/380V AC) ↔ Contrôle faible (MC600AM) interdite sans isolation galvanique (EK112T ou Relais K1–K6).',
    });
  }

  // 3. Direction compatibility (soft warning for unconventional direction pairs)
  const sourceDirs = new Set<CabinetPin['direction']>([
    'OUTPUT',
    'SUPPLY',
    'DAC_OUT',
    'COMM',
    'AC_DRIVE',
  ]);
  const sinkDirs = new Set<CabinetPin['direction']>([
    'INPUT',
    'COIL_IN',
    'ANALOG',
    'COMM',
    'AC_DRIVE',
  ]);

  const involvesDryContact = fromMeta.isDryContact || toMeta.isDryContact;
  const involvesSupplyRail =
    fromMeta.direction === 'SUPPLY' || toMeta.direction === 'SUPPLY';

  if (
    !involvesDryContact &&
    !involvesSupplyRail &&
    !sourceDirs.has(fromMeta.direction) &&
    !sinkDirs.has(toMeta.direction)
  ) {
    issues.push({
      code: 'DIRECTION_CONFLICT',
      severity: 'warning',
      messageAr: `تحقق من اتجاه الإشارة: المصدر (${fromMeta.direction}) نحو الوجهة (${toMeta.direction}) — المسار القياسي يكون من مخرج/تغذية إلى مدخل/ملف.`,
      messageFr: `Sens de signal atypique (${fromMeta.direction} → ${toMeta.direction}) : vérifiez que la source alimente bien l’entrée.`,
    });
  } else if (
    !involvesDryContact &&
    fromMeta.direction === 'INPUT' &&
    toMeta.direction === 'INPUT'
  ) {
    issues.push({
      code: 'DIRECTION_CONFLICT',
      severity: 'warning',
      messageAr: 'كلا الطرفين عبارة عن مداخل (INPUT → INPUT)؛ تأكد أن أحدهما يمثل مصدراً أو تماساً.',
      messageFr: 'Deux entrées reliées (INPUT → INPUT) : vérifiez la présence d’une source ou d’un contact sec.',
    });
  }

  // 4. EK112T Sink (negative common cut) → Relay K1–K6 Coil helpful engineering feedback
  if (
    fromMeta.componentId === 'ek112t' &&
    toMeta.componentId === 'relays_k_bank' &&
    toMeta.isRelayCoil
  ) {
    if (toMeta.pinId.endsWith('_a2')) {
      issues.push({
        code: 'EK112T_SINK_INFO',
        severity: 'info',
        messageAr:
          'ربط مثالي: مخرج EK112T السالب (Sink) يغذي الطرف السالب A2 لملف الريليه (مع تغذية A1 بـ +24V DC مشترك لحماية دايود Flyback).',
        messageFr:
          'Câblage conforme : sortie EK112T (Sink) vers bobine A2 du relais (avec +24V commun sur A1 pour diode roue libre).',
      });
    } else if (toMeta.pinId.endsWith('_a1')) {
      issues.push({
        code: 'RELAY_COIL_POLARITY_WARN',
        severity: 'warning',
        messageAr:
          'تنبيه قطبية: إذا كان مخرج EK112T يقطع المسار السالب (Sink / 0V)، يُفضّل ربطه بـ A2 وتغذية A1 بـ +24V DC من LRS-350-24.',
        messageFr:
          'Polarité bobine : si EK112T coupe le 0V (Sink), raccordez-le sur A2 et alimentez A1 en +24V DC.',
      });
    }
  }

  // 5. Duplicate exact pair warning
  const hasDuplicate = existingLinks.some(
    (l) =>
      l.linkId !== ignoreLinkId &&
      l.from.component === draft.from.component &&
      l.from.pin === draft.from.pin &&
      l.to.component === draft.to.component &&
      l.to.pin === draft.to.pin,
  );
  if (hasDuplicate) {
    issues.push({
      code: 'DUPLICATE_LINK',
      severity: 'warning',
      messageAr: 'يوجد رابط مطابق مسبقاً بين نفس الطرفين في الجدول.',
      messageFr: 'Doublon détecté : cette liaison exacte existe déjà.',
    });
  }

  // 5b. Enforce max 5 branches per physical terminal pin
  const fromBranchCount = countBranchesForPin(
    existingLinks,
    draft.from.component,
    draft.from.pin,
    ignoreLinkId,
  );
  const toBranchCount = countBranchesForPin(
    existingLinks,
    draft.to.component,
    draft.to.pin,
    ignoreLinkId,
  );
  if (fromBranchCount >= MAX_BRANCHES_PER_PIN) {
    issues.push({
      code: 'MAX_BRANCHES_EXCEEDED',
      severity: 'error',
      messageAr: `بلغ الطرف ${fromMeta.code} الحد الأقصى (${MAX_BRANCHES_PER_PIN} فروع كحد أقصى لكل طرف).`,
      messageFr: `Limite atteinte sur ${fromMeta.code} : maximum ${MAX_BRANCHES_PER_PIN} branches par borne.`,
    });
  } else if (toBranchCount >= MAX_BRANCHES_PER_PIN) {
    issues.push({
      code: 'MAX_BRANCHES_EXCEEDED',
      severity: 'error',
      messageAr: `بلغ الطرف الوجهة ${toMeta.code} الحد الأقصى (${MAX_BRANCHES_PER_PIN} فروع كحد أقصى لكل طرف).`,
      messageFr: `Limite atteinte sur la borne cible ${toMeta.code} : maximum ${MAX_BRANCHES_PER_PIN} branches.`,
    });
  }

  // 6. Multi-drop & Gathering Node (CablingNode) awareness
  const siblingFromTargets = existingLinks.filter(
    (l) =>
      l.linkId !== ignoreLinkId &&
      l.from.component === draft.from.component &&
      l.from.pin === draft.from.pin &&
      !(l.to.component === draft.to.component && l.to.pin === draft.to.pin),
  );
  const siblingToSources = existingLinks.filter(
    (l) =>
      l.linkId !== ignoreLinkId &&
      l.to.component === draft.to.component &&
      l.to.pin === draft.to.pin &&
      !(l.from.component === draft.from.component && l.from.pin === draft.from.pin),
  );
  const isMultiDrop = siblingFromTargets.length > 0 || siblingToSources.length > 0;

  const existingNodeForAnchor = existingNodes.find(
    (n) =>
      (n.anchor.component === draft.from.component &&
        n.anchor.pin === draft.from.pin) ||
      (n.anchor.component === draft.to.component &&
        n.anchor.pin === draft.to.pin),
  );

  let requiresNodePrompt = false;

  if (draft.nodeId) {
    const linkedNode = existingNodes.find((n) => n.nodeId === draft.nodeId);
    if (!linkedNode) {
      issues.push({
        code: 'NODE_MISSING_WARN',
        severity: 'warning',
        messageAr: `العقدة المشار إليها (${draft.nodeId}) غير مسجلة في سجل العقد؛ يُفضّل إنشاؤها أو ربطها بعقدة قائمة.`,
        messageFr: `Nœud (${draft.nodeId}) introuvable dans le registre.`,
      });
    } else if (linkedNode.voltageClass !== draft.voltageClass) {
      // Safety invariant: node member voltage MUST match node voltageClass
      issues.push({
        code: 'NODE_VOLTAGE_MISMATCH',
        severity: 'error',
        messageAr: `تعارض جهد مع العقدة ${linkedNode.nodeId} (${linkedNode.label}): العقدة تعمل بـ ${linkedNode.voltageClass} بينما السلك ${draft.voltageClass}.`,
        messageFr: `Conflit tension avec ${linkedNode.nodeId} (${linkedNode.label}) : Nœud en ${linkedNode.voltageClass}, fil en ${draft.voltageClass}.`,
      });
    } else {
      issues.push({
        code: 'NODE_MEMBER_INFO',
        severity: 'info',
        messageAr: `فرع موثّق ضمن عقدة التجميع ${linkedNode.nodeId} (${linkedNode.label} · ${CABLING_NODE_KIND_LABELS_AR[linkedNode.kind]}).`,
        messageFr: `Branche rattachée au nœud commun ${linkedNode.nodeId} (${linkedNode.label}).`,
      });
    }
  } else if (isMultiDrop) {
    const branchCount = Math.max(
      siblingFromTargets.length,
      siblingToSources.length,
    ) + 1;
    const sharedCode =
      siblingFromTargets.length > 0 ? fromMeta.code : toMeta.code;
    requiresNodePrompt = true;
    issues.push({
      code: 'MULTI_DROP_INFO',
      severity: 'info',
      messageAr: `توزيع متعدد (Multi-drop): الطرف ${sharedCode} مشترك بين ${branchCount} فروع؛ يُنصح بتوثيقه كـ «عقدة تجميع (Node)» لتوحيد التمثيل 3D والمحاكاة.`,
      messageFr: `Point commun détecté sur ${sharedCode} (${branchCount} branches) : associez un Nœud commun pour unifier la vue 3D et la simulation.`,
    });
  }

  // 7. Conductor cross-section safety check for AC power circuits
  if (draft.conductorSection) {
    const sectionMm2 = Number(draft.conductorSection);
    if (draft.voltageClass === '380V_AC' && sectionMm2 < 2.5) {
      issues.push({
        code: 'SECTION_UNDERSIZED_WARN',
        severity: 'warning',
        messageAr: `مقطع السلك (${draft.conductorSection} mm²) صغير لدائرة قدرة 380V AC؛ يُنصح بمقطع 2.5 mm² على الأقل.`,
        messageFr: `Section (${draft.conductorSection} mm²) faible pour 380V AC : 2.5 mm² minimum recommandé.`,
      });
    } else if (
      draft.voltageClass === '220V_AC' &&
      (draft.signalRole === 'HEATER_CMD' || draft.signalRole === 'POWER') &&
      sectionMm2 < 1.0
    ) {
      issues.push({
        code: 'SECTION_UNDERSIZED_WARN',
        severity: 'warning',
        messageAr: `مقطع السلك (${draft.conductorSection} mm²) صغير لتغذية أو تسخين 220V AC؛ يُنصح بمقطع 1.5 mm².`,
        messageFr: `Section (${draft.conductorSection} mm²) faible pour 220V AC : 1.5 mm² recommandé.`,
      });
    }
  }

  // 8. MACHINE_FIELD traceability check (encourage JB / cableTag / specific XV endpoint)
  if (draft.domain === 'MACHINE_FIELD') {
    const hasSpecificFieldEndpoint =
      fromMeta.isVirtualMachineSensor ||
      toMeta.isVirtualMachineSensor ||
      fromMeta.componentId === 'mold_star_heaters' ||
      toMeta.componentId === 'mold_star_heaters';
    const hasFieldTracking = Boolean(
      draft.junctionBox ||
        (draft.cableTag && draft.cableTag.trim().length > 0) ||
        draft.note.trim().length > 0,
    );
    if (!hasSpecificFieldEndpoint && !hasFieldTracking) {
      issues.push({
        code: 'FIELD_UNSPECIFIED_WARN',
        severity: 'warning',
        messageAr:
          'رابط ميداني (MACHINE_FIELD) بدون تحديد علبة التجميع (JB-01..JB-06) أو وسم الكابل أو حساس XV.',
        messageFr:
          'Liaison terrain sans boîte de jonction (JB-01..JB-06), repère câble ou capteur XV.',
      });
    }
  }

  const valid = !issues.some((i) => i.severity === 'error');
  return {
    valid,
    isMultiDrop,
    requiresNodePrompt,
    ...(existingNodeForAnchor ? { existingNodeForAnchor } : {}),
    issues,
  };
}

export function computeCablingCounters(doc: CablingDocument): CablingCounters {
  const byVoltage: Record<CablingVoltageClass, number> = {
    '24V_DC': 0,
    '220V_AC': 0,
    '380V_AC': 0,
    ANALOG: 0,
    TC: 0,
    CAN: 0,
  };
  let active = 0;
  let verified = 0;
  let cabinetInternal = 0;
  let machineField = 0;

  for (const link of doc.links) {
    byVoltage[link.voltageClass]++;
    if (link.active) active++;
    if (link.verified) verified++;
    if (link.domain === 'CABINET_INTERNAL') cabinetInternal++;
    else machineField++;
  }

  const nodesList = doc.nodes ?? [];
  const activeNodesCount = nodesList.filter((n) => n.active).length;

  return {
    total: doc.links.length,
    active,
    verified,
    unverified: doc.links.length - verified,
    cabinetInternal,
    machineField,
    nodesCount: nodesList.length,
    activeNodesCount,
    byVoltage,
  };
}

export function auditCablingDocument(doc: CablingDocument): CablingDocumentAudit {
  const findings: CablingAuditFinding[] = [];
  const missingPairs: CablingAuditFinding[] = [];
  const sourceMap = new Map<string, { componentId: string; pinId: string; linkIds: string[] }>();
  const nodesList = doc.nodes ?? [];

  let errorCount = 0;
  let warningCount = 0;
  let infoCount = 0;
  let unverifiedCount = 0;

  for (const link of doc.links) {
    if (!link.verified) unverifiedCount++;
    const check = validateCablingLink(link, doc.links, link.linkId, nodesList);
    for (const iss of check.issues) {
      findings.push({
        id: `${link.linkId}:${iss.code}`,
        linkId: link.linkId,
        code: iss.code,
        severity: iss.severity,
        messageAr: iss.messageAr,
        ...(iss.messageFr ? { messageFr: iss.messageFr } : {}),
      });
      if (iss.severity === 'error') errorCount++;
      else if (iss.severity === 'warning') warningCount++;
      else infoCount++;
    }

    const srcKey = `${link.from.component}::${link.from.pin}`;
    const existing = sourceMap.get(srcKey);
    if (existing) {
      existing.linkIds.push(link.linkId);
    } else {
      sourceMap.set(srcKey, {
        componentId: link.from.component,
        pinId: link.from.pin,
        linkIds: [link.linkId],
      });
    }
  }

  // Document-level pair completeness checks:
  // 1) CAN bus H / L pair
  const canLinks = doc.links.filter((l) => l.voltageClass === 'CAN');
  if (canLinks.length > 0) {
    const hasCanH = canLinks.some(
      (l) => /canh|can_h|_h\b/i.test(l.from.pin) || /canh|can_h|_h\b/i.test(l.to.pin),
    );
    const hasCanL = canLinks.some(
      (l) => /canl|can_l|_l\b/i.test(l.from.pin) || /canl|can_l|_l\b/i.test(l.to.pin),
    );
    if (hasCanH !== hasCanL) {
      const finding: CablingAuditFinding = {
        id: 'pair:CAN_HL',
        code: 'MISSING_PAIR_WARN',
        severity: 'warning',
        messageAr: hasCanH
          ? 'ناقل CAN غير مكتمل: تم توثيق CAN-H بدون خط CAN-L المقابل.'
          : 'ناقل CAN غير مكتمل: تم توثيق CAN-L بدون خط CAN-H المقابل.',
        messageFr: hasCanH
          ? 'Bus CAN incomplet : CAN-H câblé sans son fil différentiel CAN-L.'
          : 'Bus CAN incomplet : CAN-L câblé sans son fil différentiel CAN-H.',
      };
      missingPairs.push(finding);
      findings.push(finding);
      warningCount++;
    }
  }

  // 2) Thermocouple +/- pair by groupId (or overall if no groupId)
  const tcGroups = new Map<string, CablingLink[]>();
  for (const l of doc.links) {
    if (l.voltageClass !== 'TC') continue;
    const key = l.groupId || `${l.from.component}->${l.to.component}`;
    const bucket = tcGroups.get(key);
    if (bucket) bucket.push(l);
    else tcGroups.set(key, [l]);
  }
  for (const [groupKey, groupLinks] of tcGroups.entries()) {
    if (groupLinks.length % 2 === 1) {
      const finding: CablingAuditFinding = {
        id: `pair:TC:${groupKey}`,
        code: 'MISSING_PAIR_WARN',
        severity: 'warning',
        messageAr: `دائرة ثيرموكبل (${groupKey}) تحتوي على سلك فردي واحد (${groupLinks.length})؛ تأكد من توثيق طرفي القياس (+/-).`,
        messageFr: `Thermocouple (${groupKey}) impair (${groupLinks.length} fil) : vérifiez les deux pôles (+/-).`,
      };
      missingPairs.push(finding);
      findings.push(finding);
      warningCount++;
    }
  }

  // 3) 380V AC 3-phase completeness by groupId (when explicitly grouped)
  const ac3Groups = new Map<string, CablingLink[]>();
  for (const l of doc.links) {
    if (l.voltageClass !== '380V_AC') continue;
    const key = l.groupId || `${l.from.component}->${l.to.component}`;
    const bucket = ac3Groups.get(key);
    if (bucket) bucket.push(l);
    else ac3Groups.set(key, [l]);
  }
  for (const [groupKey, groupLinks] of ac3Groups.entries()) {
    if (groupLinks.length > 0 && groupLinks.length < 3) {
      const finding: CablingAuditFinding = {
        id: `pair:3PH:${groupKey}`,
        code: 'MISSING_PAIR_WARN',
        severity: 'warning',
        messageAr: `مجموعة القدرة ثلاثية الطور 380V (${groupKey}) موثّقة بـ ${groupLinks.length} أطوار فقط بدلاً من 3 أطوار (L1/L2/L3 أو U/V/W).`,
        messageFr: `Circuit triphasé 380V (${groupKey}) incomplet : ${groupLinks.length}/3 phases (L1/L2/L3 ou U/V/W).`,
      };
      missingPairs.push(finding);
      findings.push(finding);
      warningCount++;
    }
  }

  const multiDropSources = Array.from(sourceMap.values())
    .filter((entry) => entry.linkIds.length > 1)
    .map((entry) => {
      const matchedNode = nodesList.find(
        (n) =>
          n.anchor.component === entry.componentId &&
          n.anchor.pin === entry.pinId,
      );
      return {
        ...entry,
        pinCode:
          findEditablePin(entry.componentId, entry.pinId)?.code ?? entry.pinId,
        ...(matchedNode ? { nodeId: matchedNode.nodeId } : {}),
      };
    });

  const catalog = getEditableCablingCatalog();
  const compById = new Map(catalog.map((c) => [c.id, c]));

  const nodesSummary: NodeAuditSummary[] = nodesList.map((node) => {
    const memberLinks = doc.links.filter((l) => l.nodeId === node.nodeId);
    const anchorMeta = findEditablePin(node.anchor.component, node.anchor.pin);
    return {
      node,
      anchorPinCode: anchorMeta?.code ?? node.anchor.pin,
      anchorComponentLabel:
        compById.get(node.anchor.component)?.shortLabel ?? node.anchor.component,
      memberLinks,
      activeMemberCount: memberLinks.filter((l) => l.active).length,
      verifiedMemberCount: memberLinks.filter((l) => l.verified).length,
      hasVoltageConflict: memberLinks.some(
        (l) => l.voltageClass !== node.voltageClass,
      ),
    };
  });

  const mc600amUndocumentedPins = getUndocumentedPinsForComponent(
    doc,
    'mc600am',
  );

  const componentCoverage: ComponentCoverageSummary[] = catalog.map((comp) => {
    const touchedPins = new Set<string>();
    let totalLinks = 0;
    let verifiedLinks = 0;
    for (const l of doc.links) {
      const hitsFrom = l.from.component === comp.id;
      const hitsTo = l.to.component === comp.id;
      if (hitsFrom) touchedPins.add(l.from.pin);
      if (hitsTo) touchedPins.add(l.to.pin);
      if (hitsFrom || hitsTo) {
        totalLinks++;
        if (l.verified) verifiedLinks++;
      }
    }
    return {
      componentId: comp.id,
      shortLabel: comp.shortLabel,
      totalPins: comp.pins.length,
      documentedPins: touchedPins.size,
      verifiedLinks,
      totalLinks,
    };
  });

  return {
    errorCount,
    warningCount,
    infoCount,
    unverifiedCount,
    multiDropSources,
    nodesSummary,
    mc600amUndocumentedPins,
    missingPairs,
    findings,
    componentCoverage,
  };
}

export function createEmptyCablingDocument(now = new Date()): CablingDocument {
  const iso = now.toISOString().slice(0, 10);
  return {
    version: 2,
    machine: 'BILLION H 485/140',
    controller: 'MC600AM',
    plantLocation: 'Atelier Bakélite',
    author: '',
    createdAt: iso,
    updatedAt: iso,
    policy: { ...DEFAULT_CABLING_POLICY },
    nodes: [],
    links: [],
  };
}

export function formatCablingExportFilename(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `armoire-cabling-${y}${m}${d}.json`;
}

export function formatCablingCsvFilename(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `armoire-cabling-${y}${m}${d}.csv`;
}

export function serializeCablingDocument(doc: CablingDocument): string {
  return JSON.stringify(doc, null, 2);
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Generates an RFC-4180 UTF-8 BOM CSV wire schedule ready for Excel / workshop printing.
 */
export function serializeCablingDocumentToCsv(doc: CablingDocument): string {
  const headers = [
    'LinkID',
    'Domain',
    'VoltageClass',
    'FromComponent',
    'FromPin',
    'ToComponent',
    'ToPin',
    'SignalRole',
    'Section_mm2',
    'CableTag',
    'JunctionBox',
    'GroupID',
    'NodeID',
    'WireColor',
    'Verified',
    'Active3D',
    'SourceOfTruth',
    'LastVerifiedAt',
    'Note',
  ];

  const rows = doc.links.map((link) => {
    const fromPin = findEditablePin(link.from.component, link.from.pin);
    const toPin = findEditablePin(link.to.component, link.to.pin);
    return [
      link.linkId,
      link.domain,
      link.voltageClass,
      fromPin?.componentName ?? link.from.component,
      fromPin?.code ?? link.from.pin,
      toPin?.componentName ?? link.to.component,
      toPin?.code ?? link.to.pin,
      link.signalRole,
      link.conductorSection,
      link.cableTag,
      link.junctionBox,
      link.groupId,
      link.nodeId ?? '',
      link.wireColor,
      link.verified ? 'YES' : 'NO',
      link.active ? 'YES' : 'NO',
      link.sourceOfTruth,
      link.lastVerifiedAt ?? '',
      link.note,
    ]
      .map((cell) => escapeCsvCell(String(cell)))
      .join(',');
  });

  return `\uFEFF${headers.join(',')}\r\n${rows.join('\r\n')}`;
}

const VALID_DOMAINS = new Set<CablingDomain>([
  'CABINET_INTERNAL',
  'MACHINE_FIELD',
]);
const VALID_VOLTAGES = new Set<CablingVoltageClass>([
  '24V_DC',
  '220V_AC',
  '380V_AC',
  'ANALOG',
  'TC',
  'CAN',
]);
const VALID_ROLES = new Set<CablingSignalRole>([
  'POWER',
  'SOLENOID',
  'HEATER_CMD',
  'SAFETY_LS',
  'RELAY_COIL',
  'RELAY_CONTACT',
  'SENSOR_X',
  'ANALOG_RULER',
  'THERMOCOUPLE',
  'COMM_BUS',
  'MOTOR_CMD',
]);

const VALID_SECTIONS = new Set<ConductorSection>(CONDUCTOR_SECTIONS);
const VALID_JBS = new Set<JunctionBoxTag>([
  '',
  'DIRECT',
  'JB-01',
  'JB-02',
  'JB-03',
  'JB-04',
  'JB-05',
  'JB-06',
]);
const VALID_SOURCES = new Set<CablingSourceOfTruth>([
  'MANUAL',
  'FIELD_PHOTO',
  'IMPORTED',
]);
const VALID_NODE_KINDS = new Set<CablingNodeKind>([
  'DISTRIBUTION',
  'COMMON_RETURN',
  'SIGNAL_SPLIT',
  'POWER_BUS',
]);

export function parseAndValidateCablingDocument(
  rawJson: string,
): { ok: true; document: CablingDocument } | { ok: false; errorAr: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      errorAr: 'صيغة ملف JSON غير صالحة؛ تعذّر تحليل الملف.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, errorAr: 'بنية ملف الكابلاج غير صالحة.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1 && obj.version !== 2) {
    return {
      ok: false,
      errorAr: 'إصدار ملف الكابلاج غير مدعوم (المتوقع version: 1 أو 2).',
    };
  }
  if (!Array.isArray(obj.links)) {
    return { ok: false, errorAr: 'حقل links مفقود أو ليس مصفوفة.' };
  }
  if (obj.links.length > 400) {
    return { ok: false, errorAr: 'عدد الروابط يتجاوز الحد الأقصى المسموح (400).' };
  }

  // Parse optional Gathering Nodes (backward-compatible with v1 and earlier v2 documents)
  const cleanNodes: CablingNode[] = [];
  const seenNodeIds = new Set<string>();
  if (Array.isArray(obj.nodes)) {
    for (let i = 0; i < Math.min(obj.nodes.length, 150); i++) {
      const rawNode = obj.nodes[i] as Record<string, unknown> | null;
      if (!rawNode || typeof rawNode !== 'object') continue;
      const anchorRaw = rawNode.anchor as Record<string, unknown> | null;
      if (
        !anchorRaw ||
        typeof anchorRaw.component !== 'string' ||
        typeof anchorRaw.pin !== 'string'
      ) {
        continue;
      }
      const anchorMeta = findEditablePin(anchorRaw.component, anchorRaw.pin);
      if (!anchorMeta) continue;

      const rawNodeId =
        typeof rawNode.nodeId === 'string' && /^N-\d{1,4}$/.test(rawNode.nodeId)
          ? rawNode.nodeId
          : nextNodeId(cleanNodes);
      const nodeId = seenNodeIds.has(rawNodeId)
        ? nextNodeId(cleanNodes)
        : rawNodeId;
      seenNodeIds.add(nodeId);

      const voltageClass: CablingVoltageClass = VALID_VOLTAGES.has(
        rawNode.voltageClass as CablingVoltageClass,
      )
        ? (rawNode.voltageClass as CablingVoltageClass)
        : anchorMeta.allowedVoltages[0] ?? '24V_DC';

      const domain: CablingDomain = VALID_DOMAINS.has(
        rawNode.domain as CablingDomain,
      )
        ? (rawNode.domain as CablingDomain)
        : 'CABINET_INTERNAL';

      const kind: CablingNodeKind = VALID_NODE_KINDS.has(
        rawNode.kind as CablingNodeKind,
      )
        ? (rawNode.kind as CablingNodeKind)
        : suggestNodeKind(anchorMeta, voltageClass);

      cleanNodes.push({
        nodeId,
        label:
          typeof rawNode.label === 'string' && rawNode.label.trim()
            ? rawNode.label.trim().slice(0, 64)
            : suggestNodeLabel(anchorMeta, kind),
        voltageClass,
        domain,
        kind,
        anchor: {
          component: anchorMeta.componentId,
          pin: anchorMeta.pinId,
        },
        allowOverride:
          rawNode.allowOverride === undefined
            ? true
            : Boolean(rawNode.allowOverride),
        note:
          typeof rawNode.note === 'string'
            ? rawNode.note.trim().slice(0, 220)
            : '',
        active: rawNode.active === undefined ? true : Boolean(rawNode.active),
        verified: Boolean(rawNode.verified),
      });
    }
  }

  const cleanLinks: CablingLink[] = [];
  const seenIds = new Set<string>();
  const today = new Date().toISOString().slice(0, 10);

  for (let i = 0; i < obj.links.length; i++) {
    const item = obj.links[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') {
      return { ok: false, errorAr: `الرابط رقم ${i + 1} غير صالح.` };
    }
    const domain = item.domain as CablingDomain;
    const voltageClass = item.voltageClass as CablingVoltageClass;
    const fromRaw = item.from as Record<string, unknown> | null;
    const toRaw = item.to as Record<string, unknown> | null;

    if (!VALID_DOMAINS.has(domain)) {
      return {
        ok: false,
        errorAr: `نطاق غير صالح في الرابط رقم ${i + 1} (${String(item.domain)}).`,
      };
    }
    if (!VALID_VOLTAGES.has(voltageClass)) {
      return {
        ok: false,
        errorAr: `فئة جهد غير صالحة في الرابط رقم ${i + 1} (${String(item.voltageClass)}).`,
      };
    }
    if (
      !fromRaw ||
      !toRaw ||
      typeof fromRaw.component !== 'string' ||
      typeof fromRaw.pin !== 'string' ||
      typeof toRaw.component !== 'string' ||
      typeof toRaw.pin !== 'string'
    ) {
      return {
        ok: false,
        errorAr: `أطراف المصدر أو الوجهة ناقصة في الرابط رقم ${i + 1}.`,
      };
    }

    const fromPinMeta = findEditablePin(fromRaw.component, fromRaw.pin);
    const toPinMeta = findEditablePin(toRaw.component, toRaw.pin);
    if (!fromPinMeta || !toPinMeta) {
      return {
        ok: false,
        errorAr: `الرابط رقم ${i + 1} يشير إلى طرف غير موجود (${fromRaw.component}.${fromRaw.pin} → ${toRaw.component}.${toRaw.pin}).`,
      };
    }

    const rawId =
      typeof item.linkId === 'string' && /^L-\d{1,4}$/.test(item.linkId)
        ? item.linkId
        : nextLinkId(cleanLinks);
    const linkId = seenIds.has(rawId) ? nextLinkId(cleanLinks) : rawId;
    seenIds.add(linkId);

    const roleCandidate = item.signalRole as CablingSignalRole;
    const signalRole: CablingSignalRole = VALID_ROLES.has(roleCandidate)
      ? roleCandidate
      : suggestSignalRole(fromPinMeta, toPinMeta);

    const wireColor =
      typeof item.wireColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.wireColor)
        ? item.wireColor
        : suggestWireColor(voltageClass, signalRole);

    const sectionCandidate = item.conductorSection as ConductorSection;
    const conductorSection: ConductorSection = VALID_SECTIONS.has(sectionCandidate)
      ? sectionCandidate
      : suggestConductorSection(voltageClass, signalRole);

    const jbCandidate = item.junctionBox as JunctionBoxTag;
    const junctionBox: JunctionBoxTag = VALID_JBS.has(jbCandidate)
      ? jbCandidate
      : '';

    const sourceCandidate = item.sourceOfTruth as CablingSourceOfTruth;
    const sourceOfTruth: CablingSourceOfTruth = VALID_SOURCES.has(sourceCandidate)
      ? sourceCandidate
      : 'MANUAL';

    const verified = Boolean(item.verified);
    const lastVerifiedAt =
      typeof item.lastVerifiedAt === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.lastVerifiedAt)
        ? item.lastVerifiedAt
        : verified
          ? today
          : null;

    const cableTag =
      typeof item.cableTag === 'string' ? item.cableTag.trim().slice(0, 32) : '';
    const groupId =
      typeof item.groupId === 'string' ? item.groupId.trim().slice(0, 24) : '';
    const nodeId =
      typeof item.nodeId === 'string' &&
      /^N-\d{1,4}$/.test(item.nodeId.trim()) &&
      seenNodeIds.has(item.nodeId.trim())
        ? item.nodeId.trim()
        : undefined;
    const note =
      typeof item.note === 'string' ? item.note.trim().slice(0, 220) : '';

    const link: CablingLink = {
      linkId,
      domain,
      voltageClass,
      from: {
        component: fromPinMeta.componentId,
        pin: fromPinMeta.pinId,
        direction: fromPinMeta.direction,
      },
      to: {
        component: toPinMeta.componentId,
        pin: toPinMeta.pinId,
        direction: toPinMeta.direction,
      },
      signalRole,
      wireColor,
      conductorSection,
      cableTag,
      junctionBox,
      sourceOfTruth,
      lastVerifiedAt,
      groupId,
      ...(nodeId ? { nodeId } : {}),
      note,
      verified,
      active: item.active === undefined ? true : Boolean(item.active),
    };

    const check = validateCablingLink(link, cleanLinks, undefined, cleanNodes);
    if (!check.valid) {
      const firstErr = check.issues.find((iss) => iss.severity === 'error');
      return {
        ok: false,
        errorAr: `فشل التحقق الكهربائي للرابط ${linkId}: ${firstErr?.messageAr ?? 'خطأ غير محدد'}`,
      };
    }

    cleanLinks.push(link);
  }

  const rawPolicy =
    obj.policy && typeof obj.policy === 'object' && !Array.isArray(obj.policy)
      ? (obj.policy as Record<string, unknown>)
      : {};

  return {
    ok: true,
    document: {
      version: 2,
      machine:
        typeof obj.machine === 'string' && obj.machine.trim()
          ? obj.machine.trim().slice(0, 80)
          : 'BILLION H 485/140',
      controller:
        typeof obj.controller === 'string' && obj.controller.trim()
          ? obj.controller.trim().slice(0, 80)
          : 'MC600AM',
      plantLocation:
        typeof obj.plantLocation === 'string' && obj.plantLocation.trim()
          ? obj.plantLocation.trim().slice(0, 80)
          : 'Atelier Bakélite',
      author:
        typeof obj.author === 'string' ? obj.author.trim().slice(0, 60) : '',
      createdAt:
        typeof obj.createdAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.createdAt)
          ? obj.createdAt
          : today,
      updatedAt: today,
      policy: {
        hideReferenceWhenCustomActive: Boolean(
          rawPolicy.hideReferenceWhenCustomActive,
        ),
        requireVerificationForSimulation: Boolean(
          rawPolicy.requireVerificationForSimulation,
        ),
      },
      nodes: cleanNodes,
      links: cleanLinks,
    },
  };
}

export function loadCablingDocumentFromStorage(): CablingDocument {
  if (typeof window === 'undefined') return createEmptyCablingDocument();
  try {
    const raw = window.localStorage.getItem(CABLING_STORAGE_KEY);
    if (!raw) return createEmptyCablingDocument();
    const res = parseAndValidateCablingDocument(raw);
    return res.ok ? res.document : createEmptyCablingDocument();
  } catch {
    return createEmptyCablingDocument();
  }
}

export function saveCablingDocumentToStorage(doc: CablingDocument): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CABLING_STORAGE_KEY,
      serializeCablingDocument(doc),
    );
  } catch {
    // Ignore storage quota exceptions gracefully
  }
}

export function loadCablingSnapshots(): CablingSnapshotRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CABLING_SNAPSHOTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: CablingSnapshotRecord[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const docCheck = parseAndValidateCablingDocument(
        JSON.stringify((entry as Record<string, unknown>).document),
      );
      if (!docCheck.ok) continue;
      valid.push({
        id: String((entry as Record<string, unknown>).id ?? Date.now()),
        label: String((entry as Record<string, unknown>).label ?? 'نسخة محفوظة').slice(0, 64),
        savedAt: String((entry as Record<string, unknown>).savedAt ?? new Date().toISOString()),
        linkCount: docCheck.document.links.length,
        verifiedCount: docCheck.document.links.filter((l) => l.verified).length,
        document: docCheck.document,
      });
    }
    return valid.slice(0, 12);
  } catch {
    return [];
  }
}

export function saveCablingSnapshot(
  doc: CablingDocument,
  label: string,
  now = new Date(),
): CablingSnapshotRecord[] {
  const existing = loadCablingSnapshots();
  const nextRecord: CablingSnapshotRecord = {
    id: `snap_${now.getTime()}`,
    label: label.trim().slice(0, 64) || `نسخة ${now.toISOString().slice(0, 16).replace('T', ' ')}`,
    savedAt: now.toISOString(),
    linkCount: doc.links.length,
    verifiedCount: doc.links.filter((l) => l.verified).length,
    document: doc,
  };
  const updated = [nextRecord, ...existing].slice(0, 12);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        CABLING_SNAPSHOTS_STORAGE_KEY,
        JSON.stringify(updated),
      );
    } catch {
      // Ignore quota errors gracefully
    }
  }
  return updated;
}

export function deleteCablingSnapshot(snapshotId: string): CablingSnapshotRecord[] {
  const updated = loadCablingSnapshots().filter((s) => s.id !== snapshotId);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        CABLING_SNAPSHOTS_STORAGE_KEY,
        JSON.stringify(updated),
      );
    } catch {
      // Ignore quota errors gracefully
    }
  }
  return updated;
}

function voltageToSignalCategory(
  v: CablingVoltageClass,
  role: CablingSignalRole,
): SignalCategory {
  if (v === 'ANALOG' || v === 'TC') return 'ANALOG_TEMP';
  if (v === '380V_AC' || v === '220V_AC' || v === 'CAN' || role === 'MOTOR_CMD') {
    return 'PROP_POWER';
  }
  if (role === 'POWER') return 'POWER';
  if (role === 'SENSOR_X' || role === 'SAFETY_LS') return 'INPUT_X';
  return 'OUTPUT_Y';
}

/**
 * Converts an active editable CablingLink whose endpoints exist as 3D CabinetSchema
 * components into a strict 90° orthogonal CabinetWire for live 3D rendering.
 */
export function cablingLinkToCabinetWire(
  link: CablingLink,
  index: number,
): CabinetWire | null {
  if (!link.active) return null;
  const fromComp = CABINET_SCHEMA.components.find(
    (c) => c.id === link.from.component,
  );
  const toComp = CABINET_SCHEMA.components.find(
    (c) => c.id === link.to.component,
  );
  if (!fromComp || !toComp) return null;

  const fromPin = fromComp.pins.find((p) => p.id === link.from.pin);
  const toPin = toComp.pins.find((p) => p.id === link.to.pin);
  if (!fromPin || !toPin) return null;

  const category = voltageToSignalCategory(link.voltageClass, link.signalRole);
  const laneSlot = ((index % 9) - 4) * 0.08;
  const zLayer = 3.2 + (index % 5) * 0.45;
  const tagPrefix = link.cableTag ? `[${link.cableTag}] ` : '';
  const nodePrefix = link.nodeId ? `(${link.nodeId}) ` : '';

  return {
    id: `custom_${link.linkId.toLowerCase()}`,
    code: link.cableTag || link.linkId,
    label: `${nodePrefix}${tagPrefix}${link.linkId}: ${fromPin.code} → ${toPin.code}`,
    from: [link.from.component, link.from.pin],
    to: [link.to.component, link.to.pin],
    color: link.wireColor,
    category,
    voltage: `${link.voltageClass} · ${link.conductorSection} mm²`,
    step: 1,
    activeSteps: [1, 2, 3, 4, 5, 6],
    laneOffset: Number(laneSlot.toFixed(3)),
    zLayer,
    corridor: 'CUSTOM_DYNAMIC_AUTO',
    info:
      link.note ||
      `رابط ميداني مخصص (${CABLING_DOMAIN_LABELS_AR[link.domain]}) · ${SIGNAL_ROLE_LABELS_AR[link.signalRole]} · مقطع ${link.conductorSection} mm²${link.nodeId ? ` · العقدة ${link.nodeId}` : ''}`,
    diagnosticCheck: `حالة التحقق الميداني: ${link.verified ? 'موثّق من الخزانة الحقيقية ✓' : 'قيد المراجعة الميدانية'} · فئة الجهد: ${link.voltageClass} · المقطع: ${link.conductorSection} mm²${link.junctionBox ? ` · العلبة: ${link.junctionBox}` : ''}${link.nodeId ? ` · عقدة التجميع: ${link.nodeId}` : ''}.`,
    wireScope:
      link.domain === 'MACHINE_FIELD' ? 'MACHINE_FIELD' : 'INTERNAL_CABINET',
    conductorType:
      link.voltageClass === 'ANALOG' || link.voltageClass === 'TC'
        ? 'SHIELDED'
        : link.voltageClass === 'CAN'
          ? 'TWISTED_PAIR'
          : 'STANDARD',
    ...(link.nodeId ? { nodeId: link.nodeId } : {}),
  };
}
