import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_RADIAL_MOTOR_STATE,
  RADIAL_MOTOR_PARTS,
  RADIAL_MOTOR_REFERENCE_ASSETS,
  RADIAL_MOTOR_SPECS,
  RadialMotorState,
  computeHydraulicTorqueNm,
  findRadialMotorPartById,
  stepRadialMotor,
} from './radialMotorState';

test('computeHydraulicTorqueNm satisfies exact first-principles formula T = (ΔP·Vg)/(20π)·η_m', () => {
  const nominalTorque = computeHydraulicTorqueNm(
    RADIAL_MOTOR_SPECS.nominalSupplyBar,
    RADIAL_MOTOR_SPECS.displacementCcPerRev,
    RADIAL_MOTOR_SPECS.mechanicalEfficiency,
  );
  // (135 * 485) / (20 * PI) * 0.92 ≈ 958.7 N·m
  assert.ok(nominalTorque > 950 && nominalTorque < 968, `Unexpected torque: ${nominalTorque}`);
  assert.equal(computeHydraulicTorqueNm(0), 0);
  assert.equal(computeHydraulicTorqueNm(-25), 0);
});

test('stepRadialMotor ramps supply pressure, RPM, reverse charging shaft angle, and B5 pulses when YV11 runs', () => {
  let state: RadialMotorState = {
    ...INITIAL_RADIAL_MOTOR_STATE,
    motorRunning: true,
    direction: 'REVERSE_CHARGE',
    flowValvePct: 80,
  };
  let sawB5High = false;
  let sawB5Low = false;

  for (let i = 0; i < 40; i++) {
    state = stepRadialMotor(state, 0.08);
    if (state.b5PulseActive) sawB5High = true;
    else sawB5Low = true;
  }

  assert.equal(state.supplyPressureBar, RADIAL_MOTOR_SPECS.nominalSupplyBar);
  assert.ok(state.rpm >= 85 && state.rpm <= 90, `Expected ~88 RPM at 80% flow, got ${state.rpm}`);
  assert.ok(state.torqueNm > 940, `Expected high Bakelite screw torque, got ${state.torqueNm}`);
  assert.ok(state.carterDrainBar < RADIAL_MOTOR_SPECS.maxSafeDrainBar);
  assert.ok(sawB5High && sawB5Low, 'B5 inductive RPM sensor must toggle pulses as shaft spins');
});

test('blocked crankcase Drain fault raises Carter pressure above 3 Bar safety limit and penalizes RPM', () => {
  let state = {
    ...INITIAL_RADIAL_MOTOR_STATE,
    motorRunning: true,
    flowValvePct: 100,
    drainBlockedFault: true,
  };
  for (let i = 0; i < 30; i++) {
    state = stepRadialMotor(state, 0.1);
  }
  assert.ok(
    state.carterDrainBar > RADIAL_MOTOR_SPECS.maxSafeDrainBar,
    `Expected Drain > 3 Bar under fault, got ${state.carterDrainBar}`,
  );
  assert.ok(state.rpm < RADIAL_MOTOR_SPECS.maxRpm * 0.7);
});

test('standalone radial motor catalog exposes all 8 modular sub-parts and 3 local offline reference assets', () => {
  assert.equal(RADIAL_MOTOR_PARTS.length, 8);
  assert.equal(RADIAL_MOTOR_REFERENCE_ASSETS.length, 3);
  for (const part of RADIAL_MOTOR_PARTS) {
    assert.equal(findRadialMotorPartById(part.id)?.id, part.id);
  }
  for (const asset of RADIAL_MOTOR_REFERENCE_ASSETS) {
    assert.ok(asset.path.startsWith('/assets/aistudio/'));
  }
});
