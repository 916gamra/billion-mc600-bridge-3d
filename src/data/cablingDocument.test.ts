import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CablingDocument,
  cablingLinkToCabinetWire,
  createEmptyCablingDocument,
  formatCablingExportFilename,
  getEditableCablingCatalog,
  nextLinkId,
  parseAndValidateCablingDocument,
  serializeCablingDocument,
  validateCablingLink,
} from './cablingDocument';
import { CABINET_SCHEMA } from './cabinetSchema';
import { computeOrthogonalRoute, isStrictlyOrthogonal } from '../three/routingMath';

test('editable cabling catalog exposes K1-K6 relays (48 pins) and all 22 XV machine field sensors', () => {
  const catalog = getEditableCablingCatalog();
  const relayComp = catalog.find((c) => c.id === 'relays_k_bank');
  assert.ok(relayComp, 'relays_k_bank must exist in editable catalog');
  assert.equal(relayComp.pins.length, 48, '6 relays x 8 physical A1/A2/COM/NO/NC pins = 48');

  const xvComp = catalog.find((c) => c.id === 'machine_xv_sensors');
  assert.ok(xvComp, 'machine_xv_sensors must exist for MACHINE_FIELD domain');
  assert.equal(xvComp.pins.length, 44, '22 XV sensors x 2 (IN/OUT) = 44 field sensor endpoints');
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
    note: 'K1 dry contact switches 220V AC to KM1 coil A1',
    verified: true,
    active: true,
  });
  assert.equal(relayNoToKm1.valid, true);
});

test('JSON export/import round-trips cleanly and converts active internal links to strictly 90° 3D routes', () => {
  const doc: CablingDocument = createEmptyCablingDocument(new Date('2026-12-08T12:00:00Z'));
  assert.equal(formatCablingExportFilename(new Date('2026-12-08T12:00:00Z')), 'armoire-cabling-20261208.json');

  const linkId = nextLinkId(doc.links);
  assert.equal(linkId, 'L-001');

  doc.links.push({
    linkId,
    domain: 'CABINET_INTERNAL',
    voltageClass: '24V_DC',
    from: { component: 'lrs350_24', pin: 'lrs_vpos_1', direction: 'SUPPLY' },
    to: { component: 'relays_k_bank', pin: 'k1_a1', direction: 'COIL_IN' },
    signalRole: 'RELAY_COIL',
    wireColor: '#facc15',
    note: '+24V common feed to K1 A1',
    verified: true,
    active: true,
  });

  const json = serializeCablingDocument(doc);
  const parsed = parseAndValidateCablingDocument(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.document.links.length, 1);
    assert.equal(parsed.document.links[0].linkId, 'L-001');

    const wire3d = cablingLinkToCabinetWire(parsed.document.links[0], 0);
    assert.ok(wire3d, 'Active CABINET_INTERNAL link converts to 3D CabinetWire');
    const route = computeOrthogonalRoute(CABINET_SCHEMA, wire3d);
    assert.equal(isStrictlyOrthogonal(route), true, 'Custom 3D link must route strictly 90° orthogonal');
  }

  // Reject invalid JSON gracefully
  const bad = parseAndValidateCablingDocument('{invalid');
  assert.equal(bad.ok, false);
});
