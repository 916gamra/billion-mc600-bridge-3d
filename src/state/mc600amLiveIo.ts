import { CABINET_SCHEMA, CabinetPin } from '../data/cabinetSchema';
import {
  MachineTargetRef,
  findMachineTargetForCabinetPin,
} from '../data/crossWorkspaceLink';
import { CycleStepId, getActiveWireIdsForStep } from './cycleMachine';
import type {
  MachineControlState,
  MachineKinematicSnapshot,
} from '../three/machineKinematics';

export type IoLedState = 'ON' | 'PULSE' | 'FAULT' | 'OFF';

export interface Mc600amIoCell {
  code: string; // e.g. X00, Y00
  pinId: string;
  direction: 'IN' | 'OUT' | 'AUX';
  bank: string; // e.g. X00–X07, Y00–Y07
  labelFr: string;
  labelAr: string;
  linkedTag: string; // e.g. LS1, YV3, FC1
  state: IoLedState;
  machineTarget: MachineTargetRef | null;
}

export interface Mc600amLiveIoSnapshot {
  source: 'MACHINE' | 'ARMOIRE';
  inputs: Mc600amIoCell[]; // X00..X37 (32 channels)
  outputs: Mc600amIoCell[]; // Y00..Y32 (27 channels)
  auxChannels: Mc600amIoCell[]; // T0, T3, M, OIL, P1, F1, P2
  activeInputCount: number;
  activeOutputCount: number;
  faultCount: number;
}

const INPUT_TAG_MAP: Record<string, string> = {
  X00: 'LS1',
  X01: 'LS3',
  X02: 'FC_VER/COV',
  X03: 'FC1',
  X04: 'FC_DEVER',
  X05: 'B5 RPM',
  X06: 'FC_BUSE_AV',
  X07: 'FC_BUSE_AR',
  X10: 'LUBE LVL',
  X11: 'LUBE PRS',
  X12: 'FC_ASP',
  X13: 'EJECT AV',
  X14: 'EJECT RET',
  X15: 'LS2',
  X16: 'LS4',
  X17: 'SAFE RELAY',
  X27: 'VFD ERR',
};

const OUTPUT_TAG_MAP: Record<string, string> = {
  Y00: 'YV3',
  Y01: 'YV8',
  Y02: 'YV5',
  Y03: 'YV11',
  Y04: 'YV27',
  Y05: 'YV9',
  Y06: 'YV10',
  Y07: 'YV14',
  Y10: 'YV15',
  Y12: 'YV16',
  Y14: 'YV18',
  Y15: 'YV17',
  Y16: 'YP1',
  Y17: 'YV4',
};

function getMc600amPinsByDirection() {
  const mc = CABINET_SCHEMA.components.find((c) => c.id === 'mc600am');
  const pins = mc?.pins ?? [];
  const xPins = pins.filter((p) => /^mc_x\d{2}$/.test(p.id));
  const yPins = pins.filter((p) => /^mc_y\d{2}$/.test(p.id));
  const auxIds = ['mc_t0', 'mc_t3', 'mc_motor_m', 'mc_oil', 'mc_p1_pos', 'mc_f1_pos', 'mc_p2_pos'];
  const auxPins = auxIds
    .map((id) => pins.find((p) => p.id === id))
    .filter((p): p is CabinetPin => Boolean(p));
  return { xPins, yPins, auxPins };
}

function getBankLabel(prefix: 'X' | 'Y', code: string): string {
  const num = Number.parseInt(code.slice(1), 10);
  if (num < 10) return `${prefix}00–${prefix}07`;
  if (num < 20) return `${prefix}10–${prefix}17`;
  if (num < 30) return `${prefix}20–${prefix}27`;
  return prefix === 'Y' ? 'Y30–Y32' : 'X30–X37';
}

export function buildMc600amLiveIoSnapshot(
  params:
    | {
        mode: 'MACHINE';
        control: MachineControlState;
        snapshot: MachineKinematicSnapshot;
      }
    | {
        mode: 'ARMOIRE';
        step: CycleStepId;
        faultId: string | null;
      },
): Mc600amLiveIoSnapshot {
  const { xPins, yPins, auxPins } = getMc600amPinsByDirection();

  const xStateMap = new Map<string, IoLedState>();
  const yStateMap = new Map<string, IoLedState>();
  const auxStateMap = new Map<string, IoLedState>();

  if (params.mode === 'MACHINE') {
    const { control, snapshot } = params;
    const doorsClosed =
      control.doorsMode === 'CLOSED' || control.doorsMode === 'HIDDEN';

    if (doorsClosed) {
      xStateMap.set('X00', 'ON');
      xStateMap.set('X01', 'ON');
      xStateMap.set('X15', 'ON');
      xStateMap.set('X16', 'ON');
    } else {
      xStateMap.set('X00', 'FAULT');
      xStateMap.set('X01', 'FAULT');
      xStateMap.set('X15', 'OFF');
      xStateMap.set('X16', 'OFF');
    }

    if (snapshot.fc2PlungerMaxLimit || snapshot.alarmCode === 'ALM-PLONG') {
      xStateMap.set('X02', 'FAULT');
    } else if (doorsClosed) {
      xStateMap.set('X02', 'ON');
    }

    if (snapshot.fc1ToggleStraight) {
      xStateMap.set('X03', 'ON');
    }
    if (snapshot.fcDeverUnlocked) {
      xStateMap.set('X04', 'ON');
    }

    const isCharging =
      control.screwTarget === 'CHARGING' ||
      snapshot.activeSolenoids.includes('YV11');
    if (isCharging) {
      xStateMap.set('X05', 'PULSE');
    }

    if (snapshot.fcBuseAvContact) {
      xStateMap.set('X06', 'ON');
    }
    if (snapshot.fcBuseArContact) {
      xStateMap.set('X07', 'ON');
    }

    xStateMap.set('X10', 'ON');
    if (control.motorOn) {
      xStateMap.set('X11', 'ON');
      xStateMap.set('X12', 'ON');
    }
    if (snapshot.ejectorProgress >= 0.96) {
      xStateMap.set('X13', 'ON');
    }
    if (snapshot.ejectorProgress <= 0.04) {
      xStateMap.set('X14', 'ON');
    } else if (snapshot.alarmCode === 'ALM-EJECT') {
      xStateMap.set('X14', 'FAULT');
    }

    if (doorsClosed && control.motorOn) {
      xStateMap.set('X17', 'ON');
    }
    if (snapshot.alarmCode && snapshot.alarmCode !== 'NONE') {
      xStateMap.set('X27', 'FAULT');
    }

    const activeSols = new Set(snapshot.activeSolenoids);
    if (activeSols.has('YV3')) yStateMap.set('Y00', 'ON');
    if (activeSols.has('YV8')) yStateMap.set('Y01', 'ON');
    if (activeSols.has('YV5') || activeSols.has('YV5-1')) yStateMap.set('Y02', 'ON');
    if (activeSols.has('YV11')) yStateMap.set('Y03', 'ON');
    if (activeSols.has('YV27')) yStateMap.set('Y04', 'ON');
    if (activeSols.has('YV9')) yStateMap.set('Y05', 'ON');
    if (activeSols.has('YV10')) yStateMap.set('Y06', 'ON');
    if (activeSols.has('YV14')) yStateMap.set('Y07', 'ON');
    if (activeSols.has('YV15')) yStateMap.set('Y10', 'ON');
    if (activeSols.has('YV16')) yStateMap.set('Y12', 'ON');
    if (activeSols.has('YV18')) yStateMap.set('Y14', 'ON');
    if (activeSols.has('YV17')) yStateMap.set('Y15', 'ON');
    if (activeSols.has('YP1')) yStateMap.set('Y16', 'ON');
    if (activeSols.has('YV4')) yStateMap.set('Y17', 'ON');

    if (control.heaterOn) {
      auxStateMap.set('T0', 'ON');
      auxStateMap.set('T3', 'ON');
    }
    if (control.motorOn) {
      auxStateMap.set('M', 'ON');
      auxStateMap.set('OIL', 'PULSE');
    }
    if (snapshot.systemPressureBar > 10) {
      auxStateMap.set('+P1', 'ON');
      auxStateMap.set('+F1', 'ON');
    }
    if (snapshot.liveBackPressureBar > 5 && isCharging) {
      auxStateMap.set('+P2', 'ON');
    }
  } else {
    const activeWires = new Set(getActiveWireIdsForStep(params.step));
    const fault = params.faultId;

    const checkWireToCode = (wireId: string, code: string, map: Map<string, IoLedState>, pulse = false) => {
      if (activeWires.has(wireId)) {
        map.set(code, pulse ? 'PULSE' : 'ON');
      }
    };

    checkWireToCode('w_x00', 'X00', xStateMap);
    checkWireToCode('w_x01', 'X01', xStateMap);
    checkWireToCode('w_x02', 'X02', xStateMap);
    checkWireToCode('w_x03', 'X03', xStateMap);
    checkWireToCode('w_x05', 'X05', xStateMap, true);
    checkWireToCode('w_x06', 'X06', xStateMap);
    checkWireToCode('w_x10', 'X10', xStateMap);
    checkWireToCode('w_x11', 'X11', xStateMap);
    checkWireToCode('w_x14', 'X14', xStateMap);
    checkWireToCode('w_x15', 'X15', xStateMap);
    checkWireToCode('w_x16', 'X16', xStateMap);
    checkWireToCode('w_x27', 'X27', xStateMap);

    checkWireToCode('w_y00', 'Y00', yStateMap);
    checkWireToCode('w_y01', 'Y01', yStateMap);
    checkWireToCode('w_y02', 'Y02', yStateMap);
    checkWireToCode('w_y03', 'Y03', yStateMap);
    checkWireToCode('w_y04', 'Y04', yStateMap);
    checkWireToCode('w_y05', 'Y05', yStateMap);
    checkWireToCode('w_y06', 'Y06', yStateMap);
    checkWireToCode('w_y07', 'Y07', yStateMap);
    checkWireToCode('w_y10', 'Y10', yStateMap);
    checkWireToCode('w_y14', 'Y14', yStateMap);
    checkWireToCode('w_y16', 'Y16', yStateMap);
    checkWireToCode('w_y17', 'Y17', yStateMap);

    checkWireToCode('w_t0_cmd', 'T0', auxStateMap);
    checkWireToCode('w_t3_cmd', 'T3', auxStateMap);
    checkWireToCode('w_m_to_ek', 'M', auxStateMap);
    checkWireToCode('w_oil_to_ek', 'OIL', auxStateMap, true);
    checkWireToCode('w_p1_dac', '+P1', auxStateMap);
    checkWireToCode('w_f1_dac', '+F1', auxStateMap);
    checkWireToCode('w_p2_dac', '+P2', auxStateMap);

    if (fault === 'fault_safe_door') {
      xStateMap.set('X00', 'FAULT');
      xStateMap.set('X01', 'FAULT');
      xStateMap.set('X15', 'FAULT');
      xStateMap.set('X16', 'FAULT');
    } else if (fault === 'fault_motor_ol') {
      xStateMap.set('X27', 'FAULT');
      auxStateMap.set('M', 'FAULT');
    } else if (fault === 'fault_rpm_x05') {
      xStateMap.set('X05', 'FAULT');
    } else if (fault === 'fault_lp_protect') {
      yStateMap.set('Y16', 'FAULT');
    } else if (fault === 'fault_tc_open') {
      auxStateMap.set('T0', 'FAULT');
      auxStateMap.set('T3', 'FAULT');
    } else if (fault === 'fault_broken_miswired_wire') {
      xStateMap.set('X14', 'FAULT');
    }
  }

  const inputs: Mc600amIoCell[] = xPins.map((p) => ({
    code: p.code,
    pinId: p.id,
    direction: 'IN',
    bank: getBankLabel('X', p.code),
    labelFr: p.label,
    labelAr: p.arabicFunction,
    linkedTag: INPUT_TAG_MAP[p.code] ?? '',
    state: xStateMap.get(p.code) ?? 'OFF',
    machineTarget: findMachineTargetForCabinetPin('mc600am', p.id),
  }));

  const outputs: Mc600amIoCell[] = yPins.map((p) => ({
    code: p.code,
    pinId: p.id,
    direction: 'OUT',
    bank: getBankLabel('Y', p.code),
    labelFr: p.label,
    labelAr: p.arabicFunction,
    linkedTag: OUTPUT_TAG_MAP[p.code] ?? '',
    state: yStateMap.get(p.code) ?? 'OFF',
    machineTarget: findMachineTargetForCabinetPin('mc600am', p.id),
  }));

  const auxChannels: Mc600amIoCell[] = auxPins.map((p) => ({
    code: p.code,
    pinId: p.id,
    direction: 'AUX',
    bank: 'AUX',
    labelFr: p.label,
    labelAr: p.arabicFunction,
    linkedTag:
      p.code === 'T0'
        ? 'KM1'
        : p.code === 'T3'
          ? 'KM2'
          : p.code === 'M'
            ? 'VFD-VJ'
            : p.code === 'OIL'
              ? 'R3 LUBE'
              : 'VFD DAC',
    state: auxStateMap.get(p.code) ?? 'OFF',
    machineTarget: findMachineTargetForCabinetPin('mc600am', p.id),
  }));

  const isActive = (s: IoLedState) => s === 'ON' || s === 'PULSE';
  const allCells = [...inputs, ...outputs, ...auxChannels];

  return {
    source: params.mode,
    inputs,
    outputs,
    auxChannels,
    activeInputCount: inputs.filter((c) => isActive(c.state)).length,
    activeOutputCount: outputs.filter((c) => isActive(c.state)).length,
    faultCount: allCells.filter((c) => c.state === 'FAULT').length,
  };
}
