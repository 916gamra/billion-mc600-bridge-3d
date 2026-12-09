import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CablingDocument,
  auditCablingDocument,
  cablingLinkToCabinetWire,
  computeCablingCounters,
  createCablingLink,
  createEmptyCablingDocument,
  formatCablingCsvFilename,
  formatCablingExportFilename,
  getEditableCablingCatalog,
  nextLinkId,
  parseAndValidateCablingDocument,
  serializeCablingDocument,
  serializeCablingDocumentToCsv,
  validateCablingLink,
} from './cablingDocument';
import { CABINET_SCHEMA } from './cabinetSchema';
import { computeOrthogonalRoute, isStrictlyOrthogonal } from '../three/routingMath';

test('editable cabling catalog exposes K1-K6 relays (48 pins) and all 25 XV machine field sensors', () => {
  const catalog = getEditableCablingCatalog();
  const relayComp = catalog.find((c) => c.id === 'relays_k_bank');
  assert.ok(relayComp, 'relays_k_bank must exist in editable catalog');
  assert.equal(relayComp.pins.length, 48, '6 relays x 8 physical A1/A2/COM/NO/NC pins = 48');

  const xvComp = catalog.find((c) => c.id === 'machine_xv_sensors');
  assert.ok(xvComp, 'machine_xv_sensors must exist for MACHINE_FIELD domain');
  assert.equal(xvComp.pins.length, 50, '25 XV sensors x 2 (IN/OUT) = 50 field sensor endpoints');
});

test('validateCablingLink blocks 380V/24V mismatch and Strong-to-Weak direct wiring without isolation', () => {
  // 380V AC into MC600AM 24V pin must be rejected
  const mismatch = validateCablingLink({
    domain: 'CABINET_INTERNAL',
    voltageClass: '380V_AC',
    from: { component: 'repartiteur_4p', pin: 'rep_l1_out2', direction: 'AC_DRIVE' },
    to: { component: 'mc600am', pin: 'mc_x00', direction: 'INPUT' },
    signalRole: 'POWER',
    wireColor: '#92400e',
    note: '',
    verified: false,
    active: true,
  });
  assert.equal(mismatch.valid, false);
  assert.ok(mismatch.issues.some((i) => i.code === 'VOLTAGE_MISMATCH'));
  assert.ok(mismatch.issues.some((i) => i.code === 'STRONG_WEAK_NO_ISOLATION'));

  // Self-loop must be rejected
  const selfLoop = validateCablingLink({
    domain: 'CABINET_INTERNAL',
    voltageClass: '24V_DC',
    from: { component: 'relays_k_bank', pin: 'k1_a1', direction: 'COIL_IN' },
    to: { component: 'relays_k_bank', pin: 'k1_a1', direction: 'COIL_IN' },
    signalRole: 'RELAY_COIL',
    wireColor: '#facc15',
    note: '',
    verified: false,
    active: true,
  });
  assert.equal(selfLoop.valid, false);
  assert.ok(selfLoop.issues.some((i) => i.code === 'SELF_LOOP'));
});

test('validateCablingLink accepts EK112T sink -> Relay K1 A2 and 220V dry contact -> KM1 A1 isolation', () => {
  const ekToRelayA2 = validateCablingLink({
    domain: 'CABINET_INTERNAL',
    voltageClass: '24V_DC',
    from: { component: 'ek112t', pin: 'ek_tbus', direction: 'OUTPUT' },
    to: { component: 'relays_k_bank', pin: 'k1_a2', direction: 'COIL_IN' },
    signalRole: 'RELAY_COIL',
    wireColor: '#94a3b8',
    note: 'EK112T negative sink drives K1 coil A2',
    verified: true,
    active: true,
  });
  assert.equal(ekToRelayA2.valid, true);
  assert.ok(ekToRelayA2.issues.some((i) => i.code === 'EK112T_SINK_INFO'));

  const relayNoToKm1 = validateCablingLink({
    domain: 'CABINET_INTERNAL',
    voltageClass: '220V_AC',
    from: { component: 'relays_k_bank', pin: 'k1_14no', direction: 'OUTPUT' },
    to: { component: 'heater_contactors', pin: 'km1_a1', direction: 'COIL_IN' },
    signalRole: 'HEATER_CMD',
    wireColor: '#ef4444',
    conductorSection: '1.5',
    note: 'K1 dry contact switches 220V AC to KM1 coil A1',
    verified: true,
    active: true,
  });
  assert.equal(relayNoToKm1.valid, true);
});

test('validateCablingLink flags multi-drop outputs and undersized AC conductor sections', () => {
  const first = createCablingLink({
    domain: 'CABINET_INTERNAL',
    voltageClass: '24V_DC',
    from: { component: 'ek112t', pin: 'ek_tbus', direction: 'OUTPUT' },
    to: { component: 'relays_k_bank', pin: 'k1_a2', direction: 'COIL_IN' },
    signalRole: 'RELAY_COIL',
    wireColor: '#94a3b8',
    note: '',
    verified: true,
    active: true,
  });

  const multiDropCheck = validateCablingLink(
    {
      domain: 'CABINET_INTERNAL',
      voltageClass: '24V_DC',
      from: { component: 'ek112t', pin: 'ek_tbus', direction: 'OUTPUT' },
      to: { component: 'relays_k_bank', pin: 'k2_a2', direction: 'COIL_IN' },
      signalRole: 'RELAY_COIL',
      wireColor: '#94a3b8',
      note: '',
      verified: false,
      active: true,
    },
    [first],
  );
  assert.equal(multiDropCheck.valid, true);
  assert.equal(multiDropCheck.isMultiDrop, true);
  assert.ok(multiDropCheck.issues.some((i) => i.code === 'MULTI_DROP_INFO'));

  const undersized380 = validateCablingLink({
    domain: 'CABINET_INTERNAL',
    voltageClass: '380V_AC',
    from: { component: 'repartiteur_4p', pin: 'rep_l1_out2', direction: 'AC_DRIVE' },
    to: { component: 'heater_contactors', pin: 'km1_l1', direction: 'AC_DRIVE' },
    signalRole: 'POWER',
    wireColor: '#92400e',
    conductorSection: '0.75',
    note: '',
    verified: false,
    active: true,
  });
  assert.equal(undersized380.valid, true);
  assert.ok(undersized380.issues.some((i) => i.code === 'SECTION_UNDERSIZED_WARN'));
});

test('v1 JSON migrates cleanly to v2, v2 round-trips, CSV escapes properly, and active links route 90° orthogonal', () => {
  const refDate = new Date('2026-12-08T12:00:00Z');
  const doc: CablingDocument = createEmptyCablingDocument(refDate);
  assert.equal(doc.version, 2);
  assert.equal(formatCablingExportFilename(refDate), 'armoire-cabling-20261208.json');
  assert.equal(formatCablingCsvFilename(refDate), 'armoire-cabling-20261208.csv');

  const linkId = nextLinkId(doc.links);
  assert.equal(linkId, 'L-001');

  doc.links.push(
    createCablingLink(
      {
        domain: 'CABINET_INTERNAL',
        voltageClass: '24V_DC',
        from: { component: 'lrs350_24', pin: 'lrs_vpos_1', direction: 'SUPPLY' },
        to: { component: 'relays_k_bank', pin: 'k1_a1', direction: 'COIL_IN' },
        signalRole: 'RELAY_COIL',
        wireColor: '#facc15',
        conductorSection: '0.75',
        cableTag: 'W-K1-A1',
        junctionBox: '',
        sourceOfTruth: 'FIELD_PHOTO',
        note: '+24V common, feed "K1"',
        verified: true,
        active: true,
      },
      doc.links,
      refDate,
    ),
  );

  const json = serializeCablingDocument(doc);
  const parsed = parseAndValidateCablingDocument(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.document.version, 2);
    assert.equal(parsed.document.links.length, 1);
    assert.equal(parsed.document.links[0].cableTag, 'W-K1-A1');
    assert.equal(parsed.document.links[0].conductorSection, '0.75');

    const counters = computeCablingCounters(parsed.document);
    assert.equal(counters.total, 1);
    assert.equal(counters.verified, 1);
    assert.equal(counters.byVoltage['24V_DC'], 1);

    const csv = serializeCablingDocumentToCsv(parsed.document);
    assert.ok(csv.startsWith('\uFEFFLinkID,Domain,VoltageClass'));
    assert.ok(csv.includes('W-K1-A1'));
    assert.ok(csv.includes('"+24V common, feed ""K1"""'));

    const wire3d = cablingLinkToCabinetWire(parsed.document.links[0], 0);
    assert.ok(wire3d, 'Active CABINET_INTERNAL link converts to 3D CabinetWire');
    const route = computeOrthogonalRoute(CABINET_SCHEMA, wire3d);
    assert.equal(isStrictlyOrthogonal(route), true, 'Custom 3D link must route strictly 90° orthogonal');
  }

  // Backward-compatibility: parse a v1 JSON document cleanly
  const v1Payload = JSON.stringify({
    version: 1,
    machine: 'BILLION H 485/140',
    controller: 'MC600AM',
    createdAt: '2026-12-01',
    updatedAt: '2026-12-01',
    links: [
      {
        linkId: 'L-001',
        domain: 'CABINET_INTERNAL',
        voltageClass: '24V_DC',
        from: { component: 'lrs350_24', pin: 'lrs_vpos_1', direction: 'SUPPLY' },
        to: { component: 'relays_k_bank', pin: 'k1_a1', direction: 'COIL_IN' },
        signalRole: 'RELAY_COIL',
        wireColor: '#facc15',
        note: 'Legacy v1 link',
        verified: true,
        active: true,
      },
    ],
  });
  const migrated = parseAndValidateCablingDocument(v1Payload);
  assert.equal(migrated.ok, true);
  if (migrated.ok) {
    assert.equal(migrated.document.version, 2);
    assert.equal(migrated.document.links[0].conductorSection, '0.75');
    assert.equal(migrated.document.policy.hideReferenceWhenCustomActive, false);
  }

  // Reject invalid JSON gracefully
  const bad = parseAndValidateCablingDocument('{invalid');
  assert.equal(bad.ok, false);
});

test('auditCablingDocument detects incomplete CAN pair and incomplete 380V 3-phase group', () => {
  const doc = createEmptyCablingDocument(new Date('2026-12-08T12:00:00Z'));
  doc.links.push(
    createCablingLink(
      {
        domain: 'CABINET_INTERNAL',
        voltageClass: 'CAN',
        from: { component: 'mc600am', pin: 'mc_canh', direction: 'COMM' },
        to: { component: 'power_valves', pin: 'pv_can_h', direction: 'COMM' },
        signalRole: 'COMM_BUS',
        wireColor: '#a855f7',
        groupId: 'CAN-1',
        note: 'CAN-H only',
        verified: false,
        active: true,
      },
      doc.links,
    ),
  );
  doc.links.push(
    createCablingLink(
      {
        domain: 'CABINET_INTERNAL',
        voltageClass: '380V_AC',
        from: { component: 'repartiteur_4p', pin: 'rep_l1_out2', direction: 'AC_DRIVE' },
        to: { component: 'heater_contactors', pin: 'km1_l1', direction: 'AC_DRIVE' },
        signalRole: 'POWER',
        wireColor: '#92400e',
        conductorSection: '2.5',
        groupId: '3PH-KM1',
        note: 'L1 only',
        verified: false,
        active: true,
      },
      doc.links,
    ),
  );

  const audit = auditCablingDocument(doc);
  assert.equal(audit.missingPairs.length, 2);
  assert.ok(audit.missingPairs.some((f) => f.id === 'pair:CAN_HL'));
  assert.ok(audit.missingPairs.some((f) => f.id === 'pair:3PH:3PH-KM1'));
  assert.equal(audit.unverifiedCount, 2);
});

