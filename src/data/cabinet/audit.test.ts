import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CABINET_SCHEMA,
  auditCabinetSchema,
  filterWireList,
  generateWireListCsv,
} from '../cabinetSchema';

test('automated cabinet wiring audit passes all electrical, safety, and naming integrity rules', () => {
  const summary = auditCabinetSchema(CABINET_SCHEMA);

  assert.equal(summary.totalComponents, 10, 'All 10 Armoire (incl. Relais K1-K6) + field harness units present');
  assert.equal(summary.totalPins, 301, 'All 301 physical pins accounted for (253 + 48 K1-K6 relay pins)');
  assert.equal(summary.totalWires, 89, 'All 89 audited reference wires present (W-01..W-89)');

  const relayBank = CABINET_SCHEMA.components.find((c) => c.id === 'relays_k_bank');
  assert.ok(relayBank, 'relays_k_bank must exist in CABINET_SCHEMA');
  assert.equal(relayBank.pins.length, 48, '6 relays x 8 terminals (A1/A2/COM/NO/NC) = 48 pins');
  const relayRefWires = CABINET_SCHEMA.wires.filter(
    (w) => w.from[0] === 'relays_k_bank' || w.to[0] === 'relays_k_bank',
  );
  assert.equal(relayRefWires.length, 0, 'Relais K1-K6 must start with zero pre-wired reference conductors');

  assert.deepEqual(summary.invalidWireRefs, [], 'Every wire references valid component + pin IDs');
  assert.deepEqual(summary.duplicateWireIds, [], 'No duplicate wire IDs');
  assert.deepEqual(summary.duplicateWireCodes, [], 'No duplicate wire codes');
  assert.deepEqual(
    summary.unwiredMachineHarnessPins,
    [],
    'Every pin on billion_machine and mold_star_heaters must be wired',
  );
  assert.deepEqual(
    summary.lrsSourced220vWires,
    [],
    'LRS-350-24 must never source 220V AC to EK112T or KM1/KM2',
  );
  assert.deepEqual(
    summary.directMcToVfdRunWires,
    [],
    'MC600AM M must isolate through EK112T (never wire directly to VFD MI1/RUN)',
  );

  assert.equal(summary.peEarthWires, 2, 'Both LRS-350-24 and DELTA VFD-VJ have dedicated Yellow/Green PE wires');
  assert.ok(
    summary.shieldedOrTwistedWires >= 10,
    'Rulers (4), TC K0± (2), PRS (1), CAN T+/T- (2), and CAN CGND shield (1) are marked shielded/twisted',
  );
  assert.equal(
    summary.internalCabinetWires + summary.machineFieldWires,
    summary.totalWires,
    'Scope split covers 100% of wires',
  );

  // Verify zero gaps in wire numbering W-01..W-89
  const codeSet = new Set(CABINET_SCHEMA.wires.map((w) => w.code));
  for (let n = 1; n <= 89; n++) {
    const expected = `W-${String(n).padStart(2, '0')}`;
    assert.equal(codeSet.has(expected), true, `Missing wire code ${expected}`);
  }
});

test('wire list filtering and UTF-8 BOM CSV export operate deterministically', () => {
  const all = filterWireList(CABINET_SCHEMA.wires, '', 'ALL');
  assert.equal(all.length, 89);

  const peAndShielded = filterWireList(CABINET_SCHEMA.wires, '', 'SHIELDED_PE');
  assert.ok(peAndShielded.some((w) => w.id === 'w_pe_lrs'));
  assert.ok(peAndShielded.some((w) => w.id === 'w_pe_vfd'));
  assert.ok(peAndShielded.some((w) => w.id === 'w_can_h'));
  assert.ok(peAndShielded.some((w) => w.id === 'w_prs_in'));

  const yv27 = filterWireList(CABINET_SCHEMA.wires, 'YV27', 'ALL');
  assert.equal(yv27.length, 1);
  assert.equal(yv27[0].code, 'W-43');

  const x14 = filterWireList(CABINET_SCHEMA.wires, 'X14', 'MACHINE_FIELD');
  assert.ok(x14.some((w) => w.id === 'w_x14'));

  const w85 = filterWireList(CABINET_SCHEMA.wires, 'W-85', 'MACHINE_FIELD');
  assert.equal(w85.length, 1);
  assert.equal(w85[0].id, 'w_x14');

  const csv = generateWireListCsv(CABINET_SCHEMA);
  assert.equal(csv.startsWith('\uFEFFCode,Label,Scope,ConductorType,'), true);
  const lines = csv.split('\n');
  assert.equal(lines.length, 90, 'CSV contains 1 header + 89 wire rows');
  assert.ok(csv.includes('W-87'), 'CSV includes LRS PE wire W-87');
  assert.ok(csv.includes('W-89'), 'CSV includes single-ended CAN shield W-89');
});
