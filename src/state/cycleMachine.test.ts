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
  assert.equal(powerWires.size, 8);

  const propPowerWires = filterWiresByCategory('PROP_POWER');
  assert.equal(propPowerWires.size, 50);

  const analogTempWires = filterWiresByCategory('ANALOG_TEMP');
  assert.equal(analogTempWires.size, 7);

  const x05Trace = traceSignalPath({
    kind: 'pin',
    componentId: 'mc600am',
    pinId: 'mc_x05',
  });
  assert.equal(x05Trace.has('w_x05'), true);
  assert.equal(x05Trace.size, 1);

  const lrsTrace = traceSignalPath({
    kind: 'component',
    componentId: 'lrs350_24',
  });
  assert.equal(lrsTrace.has('w_p1'), true);
  assert.equal(lrsTrace.has('w_s1'), true);
  assert.equal(lrsTrace.has('w_ek_pwr'), true);
  assert.equal(lrsTrace.has('w_pe_lrs'), true);
  assert.equal(lrsTrace.has('w_rep_lrs_ac_l'), true);
  assert.equal(lrsTrace.has('w_rep_lrs_ac_n'), true);
  // LRS-350-24 must NOT distribute 220V AC to EK112T or KM1/KM2
  assert.equal(lrsTrace.has('w_ek_ac_l'), false);
  assert.equal(lrsTrace.has('w_km1_a2'), false);
  assert.equal(lrsTrace.size, 9);
});

test('all manual fault scenarios and real reference assets satisfy schema referential integrity', () => {
  assert.equal(CABINET_SCHEMA.faultScenarios.length, 7);
  assert.ok(
    CABINET_SCHEMA.faultScenarios.some((f) => f.id === 'fault_psu_overload'),
    'Includes LRS-350-24 overload/short protection fault scenario',
  );
  assert.ok(
    CABINET_SCHEMA.faultScenarios.some((f) => f.id === 'fault_broken_miswired_wire'),
    'Includes broken/miswired wire diagnostic scenario (ALM-WIRE)',
  );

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

  assert.equal(CABINET_SCHEMA.referenceAssets.length, 22);
  assert.ok(
    CABINET_SCHEMA.referenceAssets.some((a) => a.id === 'ref_relay_14pin_socket'),
    'Includes real 14-pin 24VDC plug-in relay reference photo asset',
  );
  assert.ok(
    CABINET_SCHEMA.referenceAssets.some((a) => a.id === 'ref_lube_pump_junction_box'),
    'Includes real workshop lubrication pump internal junction box photo asset',
  );
  assert.ok(
    CABINET_SCHEMA.referenceAssets.some((a) => a.id === 'ref_billion_outputs_table'),
    'Includes real BILLION workshop outputs sheet photo asset',
  );
  assert.ok(
    CABINET_SCHEMA.referenceAssets.some((a) => a.id === 'ref_delta_vfd_open_pcb'),
    'Includes real open-cover DELTA VFD-VJ green PCB photo asset',
  );
  assert.ok(
    CABINET_SCHEMA.referenceAssets.some((a) => a.id === 'ref_cjx2_contactor'),
    'Includes real CJX2-3210 contactor photo asset',
  );
  assert.ok(
    CABINET_SCHEMA.referenceAssets.some((a) => a.id === 'ref_dpx3_160'),
    'Includes real Legrand DPX3 160 photo asset',
  );
  assert.ok(
    CABINET_SCHEMA.referenceAssets.some((a) => a.id === 'ref_repartiteur_4p'),
    'Includes real 4P stepped copper Répartiteur photo asset',
  );
  for (const asset of CABINET_SCHEMA.referenceAssets) {
    assert.ok(
      asset.path.startsWith('/assets/aistudio/'),
      `Asset ${asset.id} points to local uploaded file`,
    );
  }
});

test('PORCHESON MC600AM exposes complete 120-screw manual I/O matrix and all 45 closed-loop cabinet + machine wires', () => {
  const mc = findComponentById('mc600am');
  assert.ok(mc, 'MC600AM component exists');
  assert.equal(mc.pins.length, 120, 'MC600AM models all 120 physical screws');

  // Verify legacy fake blocks are completely removed
  assert.equal(findComponentById('pw350'), undefined, 'Legacy PW350 removed');
  assert.equal(findComponentById('field_io'), undefined, 'Fake Field I/O block removed');

  const xPins = mc.pins.filter((p) => p.type === 'IN_NPN');
  const yPins = mc.pins.filter((p) => p.type === 'OUT_24V');
  const tcPins = mc.pins.filter((p) => p.type === 'THERMOCOUPLE');
  const propPins = mc.pins.filter((p) => p.type === 'PROP_DAC');
  const commPins = mc.pins.filter((p) => p.type === 'COMM_BUS');

  assert.equal(xPins.length, 32, 'All 32 digital inputs X00-X37 present');
  assert.equal(yPins.length, 27, 'All 27 digital outputs Y00-Y32 present');
  assert.equal(tcPins.length, 12, 'All 12 thermocouple poles K0+/K0- through K5+/K5- present');
  assert.equal(propPins.length, 8, '+P1/-P1, +F1/-F1, +P2/-P2 + 10V P, 10V F DAC channels present');
  assert.equal(commPins.length, 6, '3 CAN (CGND/CAL/CAH) + 3 RS485 (B-/A+/DGND) screws present');

  for (const pwrId of [
    'mc_24v',
    'mc_24v_2',
    'mc_24vg',
    'mc_24vg_2',
    'mc_left_24v',
    'mc_xcom_1',
    'mc_xcom_2',
    'mc_xcom_3',
    'mc_ycom_1',
    'mc_ycom_2',
    'mc_ycom_3',
  ]) {
    assert.ok(findPin('mc600am', pwrId), `MC600AM screw ${pwrId} exists`);
  }

  const x14 = findPin('mc600am', 'mc_x14');
  assert.ok(x14, 'Machine-field pin X14 (Ejector Return Stop) exists');
  assert.equal(x14.pin.wiringScope, 'MACHINE_FIELD');
  assert.ok(x14.pin.hazardNote, 'Critical safety pin X14 documents hazard');

  // Verify Appendix 6 p.86 X34-X37 & Y23-Y32 exact alignment
  assert.match(findPin('mc600am', 'mc_x34')!.pin.label, /Core C Advance/);
  assert.match(findPin('mc600am', 'mc_x37')!.pin.label, /Core D Return/);
  assert.match(findPin('mc600am', 'mc_y23')!.pin.label, /Nitrogen Recharge/);
  assert.match(findPin('mc600am', 'mc_y25')!.pin.label, /Blow Male/);
  assert.match(findPin('mc600am', 'mc_y27')!.pin.label, /Core A In/);
  assert.match(findPin('mc600am', 'mc_y32')!.pin.label, /Core B Out/);

  const x05Wires = getWiresForPin('mc600am', 'mc_x05');
  assert.equal(x05Wires.length, 1);
  assert.equal(x05Wires[0].id, 'w_x05');

  const keyClosedLoopWires: Array<[string, string, string, string, string]> = [
    ['w_p1', 'lrs350_24', 'lrs_vpos_1', 'mc600am', 'mc_24v'],
    ['w_ek_24vg', 'lrs350_24', 'lrs_vneg_3', 'ek112t', 'ek_24vg'],
    ['w_ek_ac_l', 'repartiteur_4p', 'rep_l1_ctrl', 'ek112t', 'ek_ac_l'],
    ['w_ek_ac_n', 'repartiteur_4p', 'rep_n_out1', 'ek112t', 'ek_ac_n'],
    ['w_km1_a1', 'ek112t', 'ek_r1', 'heater_contactors', 'km1_a1'],
    ['w_km2_a1', 'ek112t', 'ek_r2', 'heater_contactors', 'km2_a1'],
    ['w_km1_a2', 'repartiteur_4p', 'rep_n_out2', 'heater_contactors', 'km1_a2'],
    ['w_km2_a2', 'heater_contactors', 'km1_a2', 'heater_contactors', 'km2_a2'],
    ['w_can_h', 'mc600am', 'mc_cah', 'power_valves', 'pv_can_h'],
    ['w_can_l', 'mc600am', 'mc_cal', 'power_valves', 'pv_can_l'],
    ['w_can_shield', 'mc600am', 'mc_cgnd', 'billion_machine', 'bm_pe_earth'],
    ['w_ref_pos', 'billion_machine', 'bm_ref', 'mc600am', 'mc_ref'],
    ['w_ad2', 'billion_machine', 'bm_ad2', 'mc600am', 'mc_ad2'],
    ['w_k0_neg', 'billion_machine', 'bm_k0_neg', 'mc600am', 'mc_k0_neg'],
    ['w_t0_cmd', 'mc600am', 'mc_t0', 'ek112t', 'ek_x00'],
    ['w_t5_cmd', 'mc600am', 'mc_t5', 'ek112t', 'ek_x05'],
    ['w_m_to_ek', 'mc600am', 'mc_motor_m', 'ek112t', 'ek_x06'],
    ['w_oil_to_ek', 'mc600am', 'mc_oil', 'ek112t', 'ek_x07'],
    ['w_lube_pump_220v', 'ek112t', 'ek_r3', 'billion_machine', 'bm_lube_pump'],
    ['w_y00', 'mc600am', 'mc_y00', 'billion_machine', 'bm_yv00'],
    ['w_y16', 'mc600am', 'mc_y16', 'billion_machine', 'bm_yv16'],
    ['w_y17', 'mc600am', 'mc_y17', 'billion_machine', 'bm_yv17'],
    ['w_y01', 'mc600am', 'mc_y01', 'billion_machine', 'bm_yv01'],
    ['w_y05', 'mc600am', 'mc_y05', 'billion_machine', 'bm_yv05'],
    ['w_y02', 'mc600am', 'mc_y02', 'billion_machine', 'bm_yv02'],
    ['w_y03', 'mc600am', 'mc_y03', 'billion_machine', 'bm_yv03'],
    ['w_y04', 'mc600am', 'mc_y04', 'billion_machine', 'bm_yv04'],
    ['w_y06', 'mc600am', 'mc_y06', 'billion_machine', 'bm_yv06'],
    ['w_y07', 'mc600am', 'mc_y07', 'billion_machine', 'bm_yv07'],
    ['w_y10', 'mc600am', 'mc_y10', 'billion_machine', 'bm_yv10'],
    ['w_y14', 'mc600am', 'mc_y14', 'billion_machine', 'bm_yv18'],
    ['w_prs_in', 'billion_machine', 'bm_prs', 'power_valves', 'pv_prs'],
    ['w_mi1_run', 'ek112t', 'ek_t06', 'power_valves', 'pv_mi1'],
    ['w_dpx_rep_l1', 'dpx3_160', 'dpx_out_l1', 'repartiteur_4p', 'rep_l1_in'],
    ['w_dpx_rep_n', 'dpx3_160', 'dpx_out_n', 'repartiteur_4p', 'rep_n_in'],
    ['w_rep_vfd_l1', 'repartiteur_4p', 'rep_l1_out1', 'power_valves', 'pv_r_l1'],
    ['w_rep_vfd_l3', 'repartiteur_4p', 'rep_l3_out1', 'power_valves', 'pv_t_l3'],
    ['w_rep_km1_l1', 'repartiteur_4p', 'rep_l1_out2', 'heater_contactors', 'km1_l1'],
    ['w_km1_km2_l3', 'heater_contactors', 'km1_l3', 'heater_contactors', 'km2_l3'],
    ['w_rep_lrs_ac_l', 'repartiteur_4p', 'rep_l1_ctrl', 'lrs350_24', 'lrs_ac_l'],
    ['w_rep_lrs_ac_n', 'repartiteur_4p', 'rep_n_out1', 'lrs350_24', 'lrs_ac_n'],
    ['w_km1_m1_t1', 'heater_contactors', 'km1_t1', 'mold_star_heaters', 'm1_u'],
    ['w_km1_m1_t2', 'heater_contactors', 'km1_t2', 'mold_star_heaters', 'm1_v'],
    ['w_km1_m1_t3', 'heater_contactors', 'km1_t3', 'mold_star_heaters', 'm1_w'],
    ['w_km2_m2_t1', 'heater_contactors', 'km2_t1', 'mold_star_heaters', 'm2_u'],
    ['w_km2_m2_t2', 'heater_contactors', 'km2_t2', 'mold_star_heaters', 'm2_v'],
    ['w_km2_m2_t3', 'heater_contactors', 'km2_t3', 'mold_star_heaters', 'm2_w'],
    ['w_pe_lrs', 'lrs350_24', 'lrs_pe', 'billion_machine', 'bm_pe_earth'],
    ['w_pe_vfd', 'power_valves', 'pv_pe', 'billion_machine', 'bm_pe_earth'],
  ];
  assert.equal(CABINET_SCHEMA.wires.length, 89, 'All 89 audited cabinet, EK112T, Lube 220V, Star mold 380V, PE earth, and BILLION workshop wires present');
  for (const [wid, fc, fp, tc, tp] of keyClosedLoopWires) {
    const w = findWireById(wid);
    assert.ok(w, `Wire ${wid} exists`);
    assert.deepEqual(w.from, [fc, fp]);
    assert.deepEqual(w.to, [tc, tp]);
  }
  const directMcToVfdRun = CABINET_SCHEMA.wires.some(
    (w) => w.from[0] === 'mc600am' && w.to[0] === 'power_valves' && w.to[1] === 'pv_mi1',
  );
  assert.equal(
    directMcToVfdRun,
    false,
    'MC600AM M must NOT connect directly to VFD-VJ MI1/RUN (must isolate through EK112T)',
  );
  assert.equal(findPin('ek112t', 'ek_x00')?.pin.code, 'X00');
  assert.equal(findPin('ek112t', 'ek_x05')?.pin.code, 'X05');
  assert.equal(findPin('ek112t', 'ek_x06')?.pin.code, 'X06');
  assert.equal(findPin('ek112t', 'ek_x07')?.pin.code, 'X07');
});

test('LRS-350-24 (9), KM1/KM2 (20), EK112T (28), DELTA VFD-VJ (17), DPX3 160 (8), Répartiteur 4P (13), Mold Star (6), and BILLION Machine Bar (32) match real hardware', () => {
  const lrs = findComponentById('lrs350_24');
  assert.ok(lrs, 'MEAN WELL LRS-350-24 exists');
  assert.equal(lrs.pins.length, 9, 'LRS-350-24 exposes exact 9 bottom screws (+V×3, -V×3, PE, N, L)');

  const km = findComponentById('heater_contactors');
  assert.ok(km, 'Dual CJX2-3210 KM1/KM2 heater contactors exist');
  assert.equal(km.pins.length, 20, 'KM1/KM2 expose all 20 physical screws (A1/A2, 1/L1-5/L3, 13NO, 2/T1-6/T3, 14NO × 2)');
  for (const pid of [
    'km1_a1',
    'km1_a2',
    'km1_l1',
    'km1_l2',
    'km1_l3',
    'km1_13no',
    'km1_t1',
    'km1_t2',
    'km1_t3',
    'km1_14no',
    'km2_a1',
    'km2_a2',
    'km2_13no',
    'km2_14no',
  ]) {
    assert.ok(findPin('heater_contactors', pid), `CJX2-3210 screw ${pid} exists`);
  }

  const dpx = findComponentById('dpx3_160');
  assert.ok(dpx, 'Legrand DPX3 160 4P breaker exists');
  assert.ok(dpx.spec.includes('In = 63A'), 'DPX3 160 main breaker is rated In = 63A for full machine load');
  assert.equal(dpx.pins.length, 8, 'DPX3 160 exposes 8 power lugs (N, L1, L2, L3 top & bottom)');
  assert.ok(findPin('dpx3_160', 'dpx_in_n'), 'DPX3 160 N input pole exists');
  assert.ok(findPin('dpx3_160', 'dpx_out_l3'), 'DPX3 160 L3 output pole exists');

  const rep = findComponentById('repartiteur_4p');
  assert.ok(rep, '4-Pole Stepped Copper Répartiteur 400A exists');
  assert.equal(rep.pins.length, 13, 'Répartiteur 4P exposes 13 clickable busbar terminals across L1, L2, L3, N incl. dedicated 6A control tap');
  for (const pid of ['rep_l1_in', 'rep_l1_ctrl', 'rep_l2_in', 'rep_l3_in', 'rep_n_in']) {
    assert.ok(findPin('repartiteur_4p', pid), `Répartiteur terminal ${pid} exists`);
  }

  const moldStar = findComponentById('mold_star_heaters');
  assert.ok(moldStar, 'Dual 3-Resistor Star (Étoile ★) Bakelite Mold Heater Box exists');
  assert.equal(moldStar.pins.length, 6, 'Mold Star box exposes 6 380V 3-phase terminals (KM1 U/V/W + KM2 U/V/W)');

  const mach = findComponentById('billion_machine');
  assert.ok(mach, 'External BILLION H 485/140 direct machine harness exists');
  assert.equal(mach.pins.length, 32, 'Machine bar exposes all 11 X inputs, 4 rulers, TC K0±, 12 BILLION solenoids, Lube 220V, PRS, and PE Earth Rail');
  assert.ok(findPin('billion_machine', 'bm_prs'), 'Manifold PRS 0-10V pressure transducer exists on machine harness');
  assert.ok(findPin('billion_machine', 'bm_yv18'), 'Déverrouillage YV18 solenoid exists on machine harness');
  assert.ok(findPin('billion_machine', 'bm_yv04')?.pin.code.includes('YV27'), 'Retour VIS YV27 solenoid exists on machine harness');
  assert.ok(findPin('billion_machine', 'bm_pe_earth'), 'Main PE Earth busbar exists on machine harness');
  assert.ok(findPin('billion_machine', 'bm_lube_pump'), '220V AC Lubrication Pump terminal exists on machine harness');

  const ek = findComponentById('ek112t');
  assert.ok(ek, 'EK112T component exists');
  assert.equal(ek.pins.length, 28, 'EK112T models all 28 physical pins (6 HV + 10 Ctrl/Pwr + 12 Bottom)');

  const ekTopHv = ek.pins.filter((p) => p.side === 'top' && p.voltage === '220V AC HV');
  assert.equal(ekTopHv.length, 6, 'EK112T top-left 6-pin HV block L, R3..R0, N');
  assert.ok(findPin('ek112t', 'ek_x10'), 'EK112T X10 red-LED channel exists');

  const vfd = findComponentById('power_valves');
  assert.ok(vfd, 'DELTA VFD-VJ component exists');
  assert.equal(vfd.pins.length, 17, 'DELTA VFD-VJ models all 17 control + 380V power terminals incl. split T+/T- CAN');
  assert.ok(findPin('power_valves', 'pv_can_h'), 'VFD-VJ T+ CAN-H screw exists');
  assert.ok(findPin('power_valves', 'pv_can_l'), 'VFD-VJ T- CAN-L screw exists');

  const uvw = findPin('power_valves', 'pv_uvw');
  const brake = findPin('power_valves', 'pv_b1_b2');
  assert.ok(uvw?.pin.hazardNote?.includes('U/T1'), 'U/V/W documents DELTA AC backfeed hazard');
  assert.ok(brake?.pin.hazardNote?.includes('10 دقائق'), 'B1/B2 documents 10-minute DC bus discharge hazard');
});
