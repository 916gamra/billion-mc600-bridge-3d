import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_LUBE_PUMP_STATE,
  LUBE_NOMINAL_PRESSURE_KG_CM2,
  LUBE_PRESSURE_OK_KG_CM2,
  LUBE_PUMP_PARTS,
  LUBE_PUMP_REFERENCE_ASSETS,
  findLubePumpPartById,
  pressureToNeedleAngleRad,
  stepLubricationPump,
} from './lubricationPumpState';

test('220V AC lubrication pulse ramps pressure to nominal ~24.5 kg/cm² and activates X11 pressure OK', () => {
  let state = { ...INITIAL_LUBE_PUMP_STATE, pumpRunning: true };
  for (let i = 0; i < 30; i++) {
    state = stepLubricationPump(state, 0.1);
  }
  assert.equal(state.x10LowOilActive, false, 'Normal oil level keeps X10 inactive');
  assert.ok(
    state.pressureKgCm2 >= LUBE_PRESSURE_OK_KG_CM2,
    'Pressure exceeds X11 OK threshold',
  );
  assert.equal(state.pressureKgCm2, LUBE_NOMINAL_PRESSURE_KG_CM2);
  assert.equal(state.x11PressureOk, true, 'X11 pressure OK switch engages');
  assert.ok(state.runTimerSec > 2.5, 'Run timer increments during pulse');

  // Stop pulse -> pressure bleeds smoothly back to 0 and X11 turns off
  state = { ...state, pumpRunning: false };
  for (let i = 0; i < 30; i++) {
    state = stepLubricationPump(state, 0.1);
  }
  assert.equal(state.pressureKgCm2, 0);
  assert.equal(state.x11PressureOk, false);
  assert.equal(state.runTimerSec, 0);
});

test('low-oil fault triggers X10 alarm, drops float below LOW, and prevents pressure buildup', () => {
  let state = { ...INITIAL_LUBE_PUMP_STATE, pumpRunning: true, lowOilFault: true };
  for (let i = 0; i < 25; i++) {
    state = stepLubricationPump(state, 0.1);
  }
  assert.equal(state.x10LowOilActive, true, 'X10 low oil alarm latches active');
  assert.ok(state.oilLevelNorm <= 0.24, 'Oil level drops to LOW zone');
  assert.ok(state.pressureKgCm2 < 5, 'Dry cavitation suppresses discharge pressure');
  assert.equal(state.x11PressureOk, false, 'X11 pressure switch stays OFF during dry fault');
});

test('manometer needle angle sweeps linearly and clamps safely across 0..50 kg/cm²', () => {
  const zeroRad = pressureToNeedleAngleRad(0);
  const midRad = pressureToNeedleAngleRad(25);
  const maxRad = pressureToNeedleAngleRad(50);
  const overRad = pressureToNeedleAngleRad(99);

  assert.ok(Math.abs(zeroRad - (135 * Math.PI) / 180) < 1e-6);
  assert.ok(Math.abs(midRad) < 1e-6, '25 kg/cm² points straight up (0 rad)');
  assert.ok(Math.abs(maxRad - (-135 * Math.PI) / 180) < 1e-6);
  assert.equal(overRad, maxRad, 'Needle clamps safely at 50 kg/cm²');
});

test('lubrication pump catalog exposes all 9 sub-parts and 4 local offline workshop assets', () => {
  assert.equal(LUBE_PUMP_PARTS.length, 9);
  const jbox = findLubePumpPartById('junction_box_internal');
  assert.ok(jbox, 'Internal junction box sub-part exists');
  assert.match(jbox.spec, /83106/);
  assert.match(jbox.spec, /Domino/);

  assert.equal(LUBE_PUMP_REFERENCE_ASSETS.length, 4);
  for (const asset of LUBE_PUMP_REFERENCE_ASSETS) {
    assert.ok(
      asset.path.startsWith('/assets/aistudio/'),
      `Asset ${asset.id} is offline-local`,
    );
  }
});
