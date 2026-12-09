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

export interface CablingEndpoint {
  component: string;
  pin: string;
  direction: CabinetPin['direction'];
}

export interface CablingLink {
  linkId: string;
  domain: CablingDomain;
  voltageClass: CablingVoltageClass;
  from: CablingEndpoint;
  to: CablingEndpoint;
  signalRole: CablingSignalRole;
  wireColor: string;
  note: string;
  verified: boolean;
  active: boolean;
}

export interface CablingDocument {
  version: 1;
  machine: string;
  controller: string;
  createdAt: string;
  updatedAt: string;
  links: CablingLink[];
}

export interface ValidationIssue {
  code:
    | 'SELF_LOOP'
    | 'INVALID_ENDPOINT'
    | 'VOLTAGE_MISMATCH'
    | 'STRONG_WEAK_NO_ISOLATION'
    | 'DIRECTION_CONFLICT'
    | 'DUPLICATE_LINK'
    | 'EK112T_SINK_INFO'
    | 'RELAY_COIL_POLARITY_WARN';
  severity: 'error' | 'warning' | 'info';
  messageAr: string;
}

export interface LinkValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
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

export const CABLING_DOMAIN_LABELS_AR: Record<CablingDomain, string> = {
  CABINET_INTERNAL: 'كابلاج داخلي (Armoire)',
  MACHINE_FIELD: 'كابلاج ميداني (الآلة XV)',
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

/**
 * Pure electrical & EMC safety validation engine for Cabling Editor Mode.
 * Enforces voltage compatibility, direction sanity, Strong↔Weak galvanic isolation,
 * and EK112T sink / relay coil polarity guidance.
 */
export function validateCablingLink(
  draft: Omit<CablingLink, 'linkId'>,
  existingLinks: readonly CablingLink[] = [],
  ignoreLinkId?: string,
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
    });
    return { valid: false, issues };
  }

  const fromMeta = findEditablePin(draft.from.component, draft.from.pin);
  const toMeta = findEditablePin(draft.to.component, draft.to.pin);

  if (!fromMeta || !toMeta) {
    issues.push({
      code: 'INVALID_ENDPOINT',
      severity: 'error',
      messageAr: 'أحد المكوّنات أو الأطراف المختارة غير معرّف في الخزانة أو الآلة.',
    });
    return { valid: false, issues };
  }

  // 1. Voltage compatibility check
  const fromAllows = fromMeta.allowedVoltages.includes(draft.voltageClass);
  const toAllows = toMeta.allowedVoltages.includes(draft.voltageClass);
  if (!fromAllows || !toAllows) {
    issues.push({
      code: 'VOLTAGE_MISMATCH',
      severity: 'error',
      messageAr: `تعارض في فئة الجهد (${draft.voltageClass}): الطرف ${fromMeta.code} يقبل [${fromMeta.allowedVoltages.join(' / ')}] والطرف ${toMeta.code} يقبل [${toMeta.allowedVoltages.join(' / ')}].`,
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
      });
    } else if (toMeta.pinId.endsWith('_a1')) {
      issues.push({
        code: 'RELAY_COIL_POLARITY_WARN',
        severity: 'warning',
        messageAr:
          'تنبيه قطبية: إذا كان مخرج EK112T يقطع المسار السالب (Sink / 0V)، يُفضّل ربطه بـ A2 وتغذية A1 بـ +24V DC من LRS-350-24.',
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
    });
  }

  const valid = !issues.some((i) => i.severity === 'error');
  return { valid, issues };
}

export function createEmptyCablingDocument(now = new Date()): CablingDocument {
  const iso = now.toISOString().slice(0, 10);
  return {
    version: 1,
    machine: 'BILLION H 485/140',
    controller: 'MC600AM',
    createdAt: iso,
    updatedAt: iso,
    links: [],
  };
}

export function formatCablingExportFilename(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `armoire-cabling-${y}${m}${d}.json`;
}

export function serializeCablingDocument(doc: CablingDocument): string {
  return JSON.stringify(doc, null, 2);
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
  if (obj.version !== 1) {
    return {
      ok: false,
      errorAr: 'إصدار ملف الكابلاج غير مدعوم (المتوقع version: 1).',
    };
  }
  if (!Array.isArray(obj.links)) {
    return { ok: false, errorAr: 'حقل links مفقود أو ليس مصفوفة.' };
  }
  if (obj.links.length > 400) {
    return { ok: false, errorAr: 'عدد الروابط يتجاوز الحد الأقصى المسموح (400).' };
  }

  const cleanLinks: CablingLink[] = [];
  const seenIds = new Set<string>();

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
        : '#38bdf8';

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
      note,
      verified: Boolean(item.verified),
      active: item.active === undefined ? true : Boolean(item.active),
    };

    const check = validateCablingLink(link, cleanLinks);
    if (!check.valid) {
      const firstErr = check.issues.find((iss) => iss.severity === 'error');
      return {
        ok: false,
        errorAr: `فشل التحقق الكهربائي للرابط ${linkId}: ${firstErr?.messageAr ?? 'خطأ غير محدد'}`,
      };
    }

    cleanLinks.push(link);
  }

  const today = new Date().toISOString().slice(0, 10);
  return {
    ok: true,
    document: {
      version: 1,
      machine:
        typeof obj.machine === 'string' && obj.machine.trim()
          ? obj.machine.trim().slice(0, 80)
          : 'BILLION H 485/140',
      controller:
        typeof obj.controller === 'string' && obj.controller.trim()
          ? obj.controller.trim().slice(0, 80)
          : 'MC600AM',
      createdAt:
        typeof obj.createdAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.createdAt)
          ? obj.createdAt
          : today,
      updatedAt: today,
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

  return {
    id: `custom_${link.linkId.toLowerCase()}`,
    code: link.linkId,
    label: `${link.linkId}: ${fromPin.code} → ${toPin.code}`,
    from: [link.from.component, link.from.pin],
    to: [link.to.component, link.to.pin],
    color: link.wireColor,
    category,
    voltage: link.voltageClass,
    step: 1,
    activeSteps: [1, 2, 3, 4, 5, 6],
    laneOffset: Number(laneSlot.toFixed(3)),
    zLayer,
    corridor: 'CUSTOM_DYNAMIC_AUTO',
    info:
      link.note ||
      `رابط ميداني مخصص (${CABLING_DOMAIN_LABELS_AR[link.domain]}) · ${SIGNAL_ROLE_LABELS_AR[link.signalRole]}`,
    diagnosticCheck: `حالة التحقق الميداني: ${link.verified ? 'موثّق من الخزانة الحقيقية ✓' : 'قيد المراجعة الميدانية'} · فئة الجهد: ${link.voltageClass}.`,
    wireScope:
      link.domain === 'MACHINE_FIELD' ? 'MACHINE_FIELD' : 'INTERNAL_CABINET',
    conductorType:
      link.voltageClass === 'ANALOG' || link.voltageClass === 'TC'
        ? 'SHIELDED'
        : link.voltageClass === 'CAN'
          ? 'TWISTED_PAIR'
          : 'STANDARD',
  };
}
