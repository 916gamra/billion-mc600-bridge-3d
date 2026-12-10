import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_MACHINE_CONTROL_STATE,
  INITIAL_MACHINE_SNAPSHOT,
} from '../three/machineKinematics.ts';
import { buildMc600amLiveIoSnapshot } from './mc600amLiveIo.ts';

describe('mc600amLiveIo matrix', () => {
  it('builds exact 32 X inputs and 27 Y outputs matching PORCHESON MC600AM hardware layout', () => {
    const matrix = buildMc600amLiveIoSnapshot({
      mode: 'MACHINE',
      control: INITIAL_MACHINE_CONTROL_STATE,
      snapshot: INITIAL_MACHINE_SNAPSHOT,
    });
    assert.equal(matrix.inputs.length, 32);
    assert.equal(matrix.outputs.length, 27);
    assert.equal(matrix.inputs[0]?.code, 'X00');
    assert.equal(matrix.inputs[31]?.code, 'X37');
    assert.equal(matrix.outputs[0]?.code, 'Y00');
    assert.equal(matrix.outputs[26]?.code, 'Y32');
  });

  it('switches door inputs X00/X01 to FAULT when safety doors open and energizes Y00 when YV3 is active', () => {
    const openDoors = buildMc600amLiveIoSnapshot({
      mode: 'MACHINE',
      control: { ...INITIAL_MACHINE_CONTROL_STATE, doorsMode: 'OPEN' },
      snapshot: { ...INITIAL_MACHINE_SNAPSHOT, activeSolenoids: ['YV3'] },
    });
    const x00 = openDoors.inputs.find((c) => c.code === 'X00');
    const y00 = openDoors.outputs.find((c) => c.code === 'Y00');
    assert.equal(x00?.state, 'FAULT');
    assert.equal(y00?.state, 'ON');
    assert.ok(openDoors.faultCount >= 2);
  });

  it('tracks Armoire cycle steps and fault scenarios dynamically', () => {
    const step4 = buildMc600amLiveIoSnapshot({
      mode: 'ARMOIRE',
      step: 4,
      faultId: null,
    });
    assert.equal(step4.outputs.find((c) => c.code === 'Y02')?.state, 'ON');

    const motorFault = buildMc600amLiveIoSnapshot({
      mode: 'ARMOIRE',
      step: 1,
      faultId: 'fault_motor_ol',
    });
    assert.equal(motorFault.inputs.find((c) => c.code === 'X27')?.state, 'FAULT');
  });
});
