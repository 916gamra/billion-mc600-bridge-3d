import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CABINET_SCHEMA,
  findComponentById,
  findPin,
  findWireById,
  getWiresForPin,
} from '../data/cabinetSchema';
import {
  INITIAL_CYCLE_STATE,
  cycleReducer,
  filterWiresByCategory,
  getActiveWireIdsForStep,
  getPrimaryWireIdsForStep,
  traceSignalPath,
} from './cycleMachine';

test('cycle FSM transitions cleanly across play, pause, step, loop, and reset', () => {
  let state = INITIAL_CYCLE_STATE;
  assert.equal(state.status, 'IDLE');
  assert.equal(state.step, 0);

  state = cycleReducer(state, { type: 'PLAY' });
  assert.equal(state.status, 'RUNNING');
  assert.equal(state.step, 1);

  state = cycleReducer(state, { type: 'TICK_COMPLETE' });
  assert.equal(state.step, 2);

  state = cycleReducer(state, { type: 'PAUSE' });
  assert.equal(state.status, 'PAUSED');

  // Tick while paused must not advance
  state = cycleReducer(state, { type: 'TICK_COMPLETE' });
  assert.equal(state.step, 2);

  state = cycleReducer(state, { type: 'JUMP_STEP', step: 6 });
  assert.equal(state.step, 6);

  state = cycleReducer(state, { type: 'PLAY' });
  state = cycleReducer(state, { type: 'TICK_COMPLETE' });
  assert.equal(state.step, 1, 'Auto-loop wraps from step 6 back to step 1');

  state = cycleReducer(state, { type: 'RESET' });
  assert.deepEqual(state, INITIAL_CYCLE_STATE);
});

test('step 5 activates Screw RPM X05, Feed Y03, and Back-Pressure P2 while keeping DC power active', () => {
  const active = getActiveWireIdsForStep(5);
  const primary = getPrimaryWireIdsForStep(5);

  assert.equal(active.has('w_p1'), true, '+24V power must stay active');
  assert.equal(active.has('w_x00'), true, 'Safety door X00 must remain closed');
  assert.equal(primary.has('w_y03'), true, 'Y03 Feed/Charge is primary on step 5');
  assert.equal(primary.has('w_p2_dac'), true, 'P2 Back-Pressure DAC is primary on step 5');
  assert.equal(primary.has('w_x05'), true, 'X05 Screw RPM feedback is primary on step 5');
  assert.equal(active.has('w_y06'), false, 'Mold open Y06 must not fire during charge');
});

test('signal path tracing and category filtering isolate target circuits accurately', () => {
  const powerWires = filterWiresByCategory('POWER');
  assert.equal(powerWires.size, 5);

  const propPowerWires = filterWiresByCategory('PROP_POWER');
  assert.equal(propPowerWires.size, 5);

  const x05Trace = traceSignalPath({
    kind: 'pin',
    componentId: 'mc600am',
    pinId: 'mc_x05',
  });
  assert.equal(x05Trace.has('w_x05'), true);
  assert.equal(x05Trace.size, 1);

  const pw24vTrace = traceSignalPath({
    kind: 'pin',
    componentId: 'pw350',
    pinId: 'pw_24v',
  });
  assert.equal(pw24vTrace.has('w_p1'), true);
  assert.equal(pw24vTrace.has('w_s1'), true);
  assert.equal(pw24vTrace.has('w_ek_pwr'), true);
  assert.equal(pw24vTrace.size, 3);
});

test('all manual fault scenarios and real reference assets satisfy schema referential integrity', () => {
  assert.equal(CABINET_SCHEMA.faultScenarios.length, 5);

  for (const fault of CABINET_SCHEMA.faultScenarios) {
    assert.ok(
      findComponentById(fault.affectedComponentId),
      `Fault ${fault.id} references valid component`,
    );
    assert.ok(fault.affectedWires.length > 0);
    for (const wid of fault.affectedWires) {
      assert.ok(
        findWireById(wid),
        `Fault ${fault.id} references existing wire ${wid}`,
      );
    }
  }

  assert.equal(CABINET_SCHEMA.referenceAssets.length, 8);
  for (const asset of CABINET_SCHEMA.referenceAssets) {
    assert.ok(
      asset.path.startsWith('/assets/aistudio/'),
      `Asset ${asset.id} points to local uploaded file`,
    );
  }
});

test('PORCHESON MC600AM exposes complete manual I/O matrix (32 X, 27 Y, 3 Prop, 14 Top-Left, 4 Comm/Pwr, 6 TC, 3 Bot-Right)', () => {
  const mc = findComponentById('mc600am');
  assert.ok(mc, 'MC600AM component exists');
  assert.equal(mc.pins.length, 89, 'MC600AM models all 89 physical terminals');

  const xPins = mc.pins.filter((p) => p.type === 'IN_NPN');
  const yPins = mc.pins.filter((p) => p.type === 'OUT_24V');
  const tcPins = mc.pins.filter((p) => p.type === 'THERMOCOUPLE');
  const propPins = mc.pins.filter((p) => p.type === 'PROP_DAC');
  const commPins = mc.pins.filter((p) => p.type === 'COMM_BUS');

  assert.equal(xPins.length, 32, 'All 32 digital inputs X00-X37 present');
  assert.equal(yPins.length, 27, 'All 27 digital outputs Y00-Y32 present');
  assert.equal(tcPins.length, 6, 'All 6 thermocouples K0-K5 present');
  assert.equal(propPins.length, 5, 'P1, F1, P2 + 10V P, 10V F DAC channels present');
  assert.equal(commPins.length, 2, 'CAN and RS485 comm headers present');

  const x14 = findPin('mc600am', 'mc_x14');
  assert.ok(x14, 'Machine-field pin X14 (Ejector Return Stop) exists');
  assert.equal(x14.pin.wiringScope, 'MACHINE_FIELD');
  assert.ok(x14.pin.hazardNote, 'Critical safety pin X14 documents hazard');

  const x05Wires = getWiresForPin('mc600am', 'mc_x05');
  assert.equal(x05Wires.length, 1);
  assert.equal(x05Wires[0].id, 'w_x05');
});

test('EK112T (28-pin), DELTA VFD-VJ (16-pin), and PW350 (6-pin) match uploaded real cabinet photos & safety hazards', () => {
  const ek = findComponentById('ek112t');
  assert.ok(ek, 'EK112T component exists');
  assert.equal(ek.pins.length, 28, 'EK112T models all 28 physical pins (6 HV + 10 Ctrl/Pwr + 12 Bottom)');

  const ekTopHv = ek.pins.filter((p) => p.side === 'top' && p.voltage === '220V AC HV');
  assert.equal(ekTopHv.length, 6, 'EK112T top-left 6-pin HV block L, R3..R0, N');
  assert.ok(findPin('ek112t', 'ek_x10'), 'EK112T X10 red-LED channel exists');
  assert.ok(findPin('ek112t', 'ek_ycom'), 'EK112T +YCOM terminal exists');
  assert.ok(findPin('ek112t', 'ek_tcom'), 'EK112T +TCOM terminal exists');

  const vfd = findComponentById('power_valves');
  assert.ok(vfd, 'DELTA VFD-VJ component exists');
  assert.equal(vfd.pins.length, 16, 'DELTA VFD-VJ models all 16 control + 380V power terminals');

  const uvw = findPin('power_valves', 'pv_uvw');
  const brake = findPin('power_valves', 'pv_b1_b2');
  assert.ok(uvw?.pin.hazardNote?.includes('U/T1'), 'U/V/W documents DELTA AC backfeed hazard');
  assert.ok(brake?.pin.hazardNote?.includes('10 دقائق'), 'B1/B2 documents 10-minute DC bus discharge hazard');

  const pw = findComponentById('pw350');
  assert.ok(pw, 'PW350 exists');
  assert.equal(pw.pins.length, 6, 'PW350 exposes 3 AC input + 3 DC output terminals');
});
