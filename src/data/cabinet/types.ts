export type Vec3Tuple = [number, number, number];

export type PinType =
  | 'DC_POS'
  | 'DC_GND'
  | 'IN_NPN'
  | 'OUT_24V'
  | 'ANALOG_IN'
  | 'THERMOCOUPLE'
  | 'PROP_DAC'
  | 'COMM_BUS'
  | 'HEATER_MOTOR'
  | 'COIL';

export type SignalCategory =
  | 'POWER'
  | 'INPUT_X'
  | 'OUTPUT_Y'
  | 'ANALOG_TEMP'
  | 'PROP_POWER';

export type CircuitDomain = 'CONTROL_WEAK' | 'POWER_RELAY' | 'STRONG_ELECTRIC';

export type PinWiringScope = 'CABINET_PACK' | 'MACHINE_FIELD';

export type WireScope = 'INTERNAL_CABINET' | 'MACHINE_FIELD';

export type WireConductorType =
  | 'STANDARD'
  | 'SHIELDED'
  | 'TWISTED_PAIR'
  | 'PE_EARTH';

export type RoutingCorridor =
  | 'DIRECT_LEFT_CHANNEL'
  | 'UPPER_POWER_TRUNK'
  | 'UPPER_RULER_TRUNK'
  | 'MID_CONTROL_TRUNK'
  | 'RIGHT_ACTUATOR_TRUNK'
  | 'LOWER_ACTUATOR_TRUNK'
  | 'CENTER_DROP_TRUNK'
  | 'BOTTOM_TEMP_TRUNK'
  | 'STRONG_PROP_BRIDGE'
  | 'STRONG_POWER_BRIDGE'
  | 'OVERLOAD_RETURN_TRUNK'
  | 'CAN_SERVO_BRIDGE'
  | 'AC_SUPPLY_TRUNK'
  | 'LRS_TO_UPPER_TRUNK'
  | 'LRS_TO_LEFT_BARRIER'
  | 'LRS_TO_EK_TRUNK'
  | 'LRS_TO_CONTACTOR_DIRECT'
  | 'EK_TO_CONTACTOR_TRUNK'
  | 'MACHINE_TO_LEFT_X'
  | 'MACHINE_TO_UPPER_RULER'
  | 'MACHINE_TO_BOTTOM_TC'
  | 'EK_TO_MACHINE_YV'
  | 'MACHINE_TO_VFD_PRS'
  | 'MC_MOTOR_TO_VFD_MI1'
  | 'DPX_TO_REPARTITEUR'
  | 'REP_TO_VFD_380V'
  | 'REP_TO_KM_380V'
  | 'KM1_TO_KM2_JUMPER'
  | 'REP_TO_LRS_220V'
  | 'REP_TO_EK_220V'
  | 'REP_TO_KM_NEUTRAL'
  | 'KM_NEUTRAL_JUMPER'
  | 'PE_EARTH_TRUNK'
  | 'KM_TO_MOLD_STAR'
  | 'MC_BOTTOM_TO_EK_X'
  | 'MC_Y_TO_MACHINE_YV'
  | 'EK_R3_TO_LUBE_220V'
  | 'CUSTOM_DYNAMIC_AUTO';

export interface CabinetPin {
  id: string;
  label: string;
  code: string;
  arabicFunction: string;
  type: PinType;
  direction:
    | 'SUPPLY'
    | 'INPUT'
    | 'OUTPUT'
    | 'ANALOG'
    | 'COIL_IN'
    | 'DAC_OUT'
    | 'COMM'
    | 'AC_DRIVE';
  wiringScope: PinWiringScope;
  voltage: string;
  offset: Vec3Tuple;
  side: 'left' | 'right' | 'bottom' | 'top';
  maintenanceNote: string;
  hazardNote?: string;
}

export interface CabinetComponent {
  id: string;
  name: string;
  arabicTitle: string;
  zone: string;
  circuitDomain: CircuitDomain;
  spec: string;
  notes: string;
  safetyWarning: string;
  roleInBakelite: string;
  dimensionsMm: string;
  position: Vec3Tuple;
  size: Vec3Tuple;
  color: string;
  accent: string;
  hardwareKind:
    | 'PSU'
    | 'PLC'
    | 'EK112T'
    | 'CONTACTORS'
    | 'INTERFACE_RELAYS'
    | 'MACHINE_FIELD'
    | 'STRONG_POWER'
    | 'BREAKER_DPX'
    | 'REPARTITEUR'
    | 'MOLD_STAR_HEATERS';
  pins: CabinetPin[];
}

export interface CabinetWire {
  id: string;
  code: string;
  label: string;
  from: [string, string];
  to: [string, string];
  color: string;
  category: SignalCategory;
  voltage: string;
  step: number;
  activeSteps: number[];
  laneOffset: number;
  zLayer: number;
  corridor: RoutingCorridor;
  info: string;
  diagnosticCheck: string;
  wireScope: WireScope;
  conductorType: WireConductorType;
  nodeId?: string;
}

export interface ReferenceAsset {
  id: string;
  titleAr: string;
  captionAr: string;
  path: string;
  kind: 'image' | 'pdf';
}

export interface FaultScenario {
  id: string;
  code: string;
  titleAr: string;
  manualAlarmEn: string;
  affectedWires: string[];
  affectedComponentId: string;
  symptomAr: string;
  meterReadingAr: string;
  remedyStepsAr: string[];
  standbyRemapHint?: string;
}

export interface TrunkChannels {
  trunkY: {
    upperPower: number;
    upperRuler: number;
    midControl: number;
    lowerActuator: number;
    bottomBus: number;
  };
  trunkX: {
    leftFieldBus: number;
    midSplitChannel: number;
    rightOutputChannel: number;
    emcBridgeChannel: number;
  };
}

export interface MachineDomainSpec {
  model: string;
  materialProcess: string;
  hydraulicMotorPower: string;
  supplyVoltage: string;
  maxSystemPressure: string;
  hydraulicOil: string;
  controllerUpgrade: string;
  relayInterface: string;
  hmiLink: string;
  earthingRequirement: string;
  proportionalSpecs: string;
  bakeliteNotes: string[];
}

export interface CabinetSchema {
  project: {
    title: string;
    machine: string;
    controller: string;
  };
  machineSpec: MachineDomainSpec;
  channels: TrunkChannels;
  components: CabinetComponent[];
  wires: CabinetWire[];
  faultScenarios: FaultScenario[];
  referenceAssets: ReferenceAsset[];
}

export type PinDir = CabinetPin['direction'];
export type PinSide = CabinetPin['side'];

export type IoStripRow = readonly [
  code: string,
  en: string,
  ar: string,
  scope: PinWiringScope,
  note: string,
  hazard?: string,
];

export function pin(
  id: string,
  code: string,
  label: string,
  arabicFunction: string,
  type: PinType,
  direction: PinDir,
  wiringScope: PinWiringScope,
  voltage: string,
  offset: Vec3Tuple,
  side: PinSide,
  maintenanceNote: string,
  hazardNote?: string,
): CabinetPin {
  return {
    id,
    label,
    code,
    arabicFunction,
    type,
    direction,
    wiringScope,
    voltage,
    offset,
    side,
    maintenanceNote,
    ...(hazardNote !== undefined ? { hazardNote } : {}),
  };
}

export function pushIoStrip(
  pins: CabinetPin[],
  specs: readonly IoStripRow[],
  xOffset: number,
  side: PinSide,
  type: PinType,
  direction: PinDir,
  voltage: string,
): void {
  specs.forEach(([code, en, ar, scope, note, hazard], i) => {
    const groupIdx = Math.floor(i / 8);
    const inGroupIdx = i % 8;
    const groupBaseY = -1.42 + groupIdx * 0.69;
    const y = Number((groupBaseY + inGroupIdx * 0.072).toFixed(3));
    pins.push(
      pin(
        `mc_${code.toLowerCase()}`,
        code,
        `${code} (${en})`,
        ar,
        type,
        direction,
        scope,
        voltage,
        [xOffset, y, 0.28],
        side,
        note,
        hazard,
      ),
    );
  });
}

const EXTERNAL_FIELD_COMPONENTS = new Set(['billion_machine', 'mold_star_heaters']);

export function wire(
  id: string,
  code: string,
  label: string,
  from: [string, string],
  to: [string, string],
  color: string,
  category: SignalCategory,
  voltage: string,
  step: number,
  activeSteps: number[],
  laneOffset: number,
  zLayer: number,
  corridor: RoutingCorridor,
  info: string,
  diagnosticCheck: string,
  conductorType: WireConductorType = 'STANDARD',
): CabinetWire {
  const wireScope: WireScope =
    EXTERNAL_FIELD_COMPONENTS.has(from[0]) || EXTERNAL_FIELD_COMPONENTS.has(to[0])
      ? 'MACHINE_FIELD'
      : 'INTERNAL_CABINET';
  return {
    id,
    code,
    label,
    from,
    to,
    color,
    category,
    voltage,
    step,
    activeSteps,
    laneOffset,
    zLayer,
    corridor,
    info,
    diagnosticCheck,
    wireScope,
    conductorType,
  };
}

export function fault(
  id: string,
  code: string,
  titleAr: string,
  manualAlarmEn: string,
  affectedWires: string[],
  affectedComponentId: string,
  symptomAr: string,
  meterReadingAr: string,
  remedyStepsAr: string[],
  standbyRemapHint?: string,
): FaultScenario {
  return {
    id,
    code,
    titleAr,
    manualAlarmEn,
    affectedWires,
    affectedComponentId,
    symptomAr,
    meterReadingAr,
    remedyStepsAr,
    ...(standbyRemapHint !== undefined ? { standbyRemapHint } : {}),
  };
}

export function refAsset(
  id: string,
  titleAr: string,
  captionAr: string,
  path: string,
  kind: 'image' | 'pdf' = 'image',
): ReferenceAsset {
  return { id, titleAr, captionAr, path, kind };
}
