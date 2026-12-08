import { buildCabinetComponents } from './cabinet/components';
import {
  CABINET_FAULT_SCENARIOS,
  CABINET_REFERENCE_ASSETS,
  MACHINE_DOMAIN_SPEC,
} from './cabinet/diagnostics';
import {
  CabinetComponent,
  CabinetPin,
  CabinetSchema,
  CabinetWire,
  SignalCategory,
  Vec3Tuple,
} from './cabinet/types';
import { buildCabinetWires } from './cabinet/wires';

export * from './cabinet/types';
export * from './cabinet/audit';

export const CABINET_SCHEMA: CabinetSchema = {
  project: {
    title:
      'BILLION H 485/140 — MC600AM (120-PIN) + LRS-350-24 + EK112T + KM1/KM2 + DELTA VFD-VJ',
    machine: 'BILLION H 485/140 (Bakelite / Thermoset)',
    controller:
      'PORCHESON MC600AM + MEAN WELL LRS-350-24 + EK112T + KM1/KM2 + DELTA VFD-VJ',
  },
  machineSpec: MACHINE_DOMAIN_SPEC,
  channels: {
    trunkY: {
      upperPower: 3.56,
      upperRuler: 3.3,
      midControl: 0.35,
      lowerActuator: -1.04,
      bottomBus: -3.52,
    },
    trunkX: {
      leftFieldBus: -3.22,
      midSplitChannel: -2.68,
      rightOutputChannel: 2.08,
      emcBridgeChannel: 2.9,
    },
  },
  components: buildCabinetComponents(),
  wires: buildCabinetWires(),
  faultScenarios: CABINET_FAULT_SCENARIOS,
  referenceAssets: CABINET_REFERENCE_ASSETS,
};

// Pre-built O(1) lookup maps for clean, zero-scan runtime queries
const COMPONENT_BY_ID = new Map<string, CabinetComponent>();
const PIN_BY_KEY = new Map<
  string,
  { component: CabinetComponent; pin: CabinetPin }
>();
const WIRE_BY_ID = new Map<string, CabinetWire>();
const WIRES_BY_PIN_KEY = new Map<string, CabinetWire[]>();

for (const comp of CABINET_SCHEMA.components) {
  COMPONENT_BY_ID.set(comp.id, comp);
  for (const pin of comp.pins) {
    const key = `${comp.id}::${pin.id}`;
    PIN_BY_KEY.set(key, { component: comp, pin });
    WIRES_BY_PIN_KEY.set(key, []);
  }
}

for (const wire of CABINET_SCHEMA.wires) {
  WIRE_BY_ID.set(wire.id, wire);
  const fromKey = `${wire.from[0]}::${wire.from[1]}`;
  const toKey = `${wire.to[0]}::${wire.to[1]}`;
  WIRES_BY_PIN_KEY.get(fromKey)?.push(wire);
  WIRES_BY_PIN_KEY.get(toKey)?.push(wire);
}

export function getPinWorldPosition(
  component: CabinetComponent,
  pin: CabinetPin,
): Vec3Tuple {
  return [
    component.position[0] + pin.offset[0],
    component.position[1] + pin.offset[1],
    component.position[2] + pin.offset[2],
  ];
}

export function findComponentById(id: string): CabinetComponent | undefined {
  return COMPONENT_BY_ID.get(id);
}

export function findPin(
  componentId: string,
  pinId: string,
): { component: CabinetComponent; pin: CabinetPin } | undefined {
  return PIN_BY_KEY.get(`${componentId}::${pinId}`);
}

export function findWireById(wireId: string): CabinetWire | undefined {
  return WIRE_BY_ID.get(wireId);
}

export function getWiresForPin(
  componentId: string,
  pinId: string,
): CabinetWire[] {
  return WIRES_BY_PIN_KEY.get(`${componentId}::${pinId}`) ?? [];
}

export const CATEGORY_LABELS_AR: Record<SignalCategory, string> = {
  POWER: 'تغذية DC (YE/GY)',
  INPUT_X: 'مداخل رقمية (X)',
  OUTPUT_Y: 'مخارج صمامات (Y)',
  ANALOG_TEMP: 'مساطر وحرارة (AD/K)',
  PROP_POWER: 'تناسبي وقدرة (P/F/AC)',
};

export const PIN_DIRECTION_LABELS_AR: Record<CabinetPin['direction'], string> =
  {
    SUPPLY: 'تغذية طاقة (Power Supply)',
    INPUT: 'مدخل رقمي (Digital Input X)',
    OUTPUT: 'مخرج تحكم (Digital Output Y)',
    ANALOG: 'مدخل تماثلي / حراري (AD / K)',
    COIL_IN: 'مدخل ملف / عزل (Relay / Valve)',
    DAC_OUT: 'خرج تناسبي تياري/جهدي (DAC)',
    COMM: 'ناقل اتصال صناعي (CAN / RS485)',
    AC_DRIVE: 'دائرة جهد عالٍ (220/380V AC)',
  };
