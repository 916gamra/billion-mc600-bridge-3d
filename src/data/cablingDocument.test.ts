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

test('Gathering Node binds sibling branches, enforces strict voltage safety invariant, and round-trips JSON/CSV', async () => {
  const {
    buildAdaptiveComponentGraph,
    createNodeAndBindBranch,
    dissolveNodeInDocument,
    findEditablePin,
    getCompatibleTargetPins,
    getEditableCablingCatalog: getCat,
    getUndocumentedPinsForComponent,
  } = await import('./cablingDocument');

  const refDate = new Date('2026-12-09T10:00:00Z');
  let doc = createEmptyCablingDocument(refDate);

  // 1. Add first link: MC600AM Y00 -> EK112T ek_tbus (24V DC)
  const link1 = createCablingLink(
    {
      domain: 'CABINET_INTERNAL',
      voltageClass: '24V_DC',
      from: { component: 'mc600am', pin: 'mc_y00', direction: 'OUTPUT' },
      to: { component: 'ek112t', pin: 'ek_tbus', direction: 'OUTPUT' },
      signalRole: 'RELAY_COIL',
      wireColor: '#22c55e',
      note: 'Branch 1',
      verified: true,
      active: true,
    },
    doc.links,
    refDate,
  );
  doc = { ...doc, links: [link1] };

  // 2. Adaptive bidirectional graph: switching to EK112T immediately shows MC600AM Y00!
  const ekGraph = buildAdaptiveComponentGraph(doc, 'ek112t');
  assert.equal(ekGraph.totalLinks, 1);
  assert.deepEqual(ekGraph.connectedPeerIdsRanked, ['mc600am']);
  const ekConns = ekGraph.linksByPin.get('ek_tbus') ?? [];
  assert.equal(ekConns.length, 1);
  assert.equal(ekConns[0].role, 'IN');
  assert.equal(ekConns[0].peerComponentId, 'mc600am');
  assert.equal(ekConns[0].peerPinId, 'mc_y00');

  // 3. Compatible pin filtering: MC600AM Y00 (24V_DC) -> repartiteur_4p (380V/220V) yields 0 compatible pins by default
  const mcY00 = findEditablePin('mc600am', 'mc_y00');
  const repComp = getCat().find((c) => c.id === 'repartiteur_4p');
  assert.ok(mcY00 && repComp);
  const compatOnly = getCompatibleTargetPins(mcY00, repComp, false);
  assert.equal(compatOnly.length, 0);
  const allShown = getCompatibleTargetPins(mcY00, repComp, true);
  assert.ok(allShown.length > 0 && allShown.every((c) => !c.isCompatible));

  // 4. Adding a 2nd branch triggers requiresNodePrompt and creates Gathering Node N-001 atomically
  const branch2Draft = {
    domain: 'CABINET_INTERNAL' as const,
    voltageClass: '24V_DC' as const,
    from: { component: 'mc600am', pin: 'mc_y00', direction: 'OUTPUT' as const },
    to: { component: 'relays_k_bank', pin: 'k1_a2', direction: 'COIL_IN' as const },
    signalRole: 'RELAY_COIL' as const,
    wireColor: '#22c55e',
    note: 'Branch 2',
    verified: false,
    active: true,
  };
  const preCheck = validateCablingLink(branch2Draft, doc.links, undefined, doc.nodes);
  assert.equal(preCheck.valid, true);
  assert.equal(preCheck.isMultiDrop, true);
  assert.equal(preCheck.requiresNodePrompt, true);

  const nodeRes = createNodeAndBindBranch(
    doc,
    { component: 'mc600am', pin: 'mc_y00' },
    branch2Draft,
    { kind: 'DISTRIBUTION', label: 'عقدة توزيع Y00' },
    refDate,
  );
  assert.equal(nodeRes.ok, true);
  if (nodeRes.ok) {
    doc = nodeRes.document;
    assert.equal(doc.nodes.length, 1);
    assert.equal(doc.nodes[0].nodeId, 'N-001');
    // Both sibling link L-001 and new link L-002 are now bound to N-001!
    assert.equal(doc.links.length, 2);
    assert.equal(doc.links[0].nodeId, 'N-001');
    assert.equal(doc.links[1].nodeId, 'N-001');

    // 5. SAFETY INVARIANT: Node NEVER bypasses VOLTAGE_MISMATCH or STRONG_WEAK_NO_ISOLATION
    const illegalBranch = validateCablingLink(
      {
        domain: 'CABINET_INTERNAL',
        voltageClass: '380V_AC',
        from: { component: 'mc600am', pin: 'mc_y00', direction: 'OUTPUT' },
        to: { component: 'repartiteur_4p', pin: 'rep_l1_out2', direction: 'AC_DRIVE' },
        signalRole: 'POWER',
        wireColor: '#92400e',
        nodeId: 'N-001',
        note: '',
        verified: false,
        active: true,
      },
      doc.links,
      undefined,
      doc.nodes,
    );
    assert.equal(illegalBranch.valid, false);
    assert.ok(illegalBranch.issues.some((i) => i.code === 'VOLTAGE_MISMATCH'));
    assert.ok(illegalBranch.issues.some((i) => i.code === 'NODE_VOLTAGE_MISMATCH'));

    // 6. JSON round-trip & CSV NodeID column & 3D wire nodeId propagation
    const reparsed = parseAndValidateCablingDocument(serializeCablingDocument(doc));
    assert.equal(reparsed.ok, true);
    if (reparsed.ok) {
      assert.equal(reparsed.document.nodes.length, 1);
      assert.equal(reparsed.document.nodes[0].nodeId, 'N-001');
      assert.equal(reparsed.document.links[0].nodeId, 'N-001');
    }

    const csv = serializeCablingDocumentToCsv(doc);
    assert.ok(csv.includes(',NodeID,'));
    assert.ok(csv.includes('N-001'));

    const wire3d = cablingLinkToCabinetWire(doc.links[0], 0);
    assert.equal(wire3d?.nodeId, 'N-001');

    // 7. Audit includes nodesSummary and accurate MC600AM undocumented pins
    const audit = auditCablingDocument(doc);
    assert.equal(audit.nodesSummary.length, 1);
    assert.equal(audit.nodesSummary[0].memberLinks.length, 2);
    const mcUndoc = getUndocumentedPinsForComponent(doc, 'mc600am');
    assert.equal(audit.mc600amUndocumentedPins.length, mcUndoc.length);
    assert.ok(!mcUndoc.some((p) => p.pinId === 'mc_y00'));

    // 8. Dissolving node removes node cleanly without leaving dangling nodeId on links
    const dissolved = dissolveNodeInDocument(doc, 'N-001', refDate);
    assert.equal(dissolved.nodes.length, 0);
    assert.equal(dissolved.links.length, 2);
    assert.equal(dissolved.links[0].nodeId, undefined);
    assert.equal(dissolved.links[1].nodeId, undefined);
  }
});

test('pin supports up to 5 branches including same target component, and blocks 6th branch cleanly', async () => {
  const { MAX_BRANCHES_PER_PIN, countBranchesForPin } = await import('./cablingDocument');
  assert.equal(MAX_BRANCHES_PER_PIN, 5);

  const doc = createEmptyCablingDocument(new Date('2026-12-09T12:00:00Z'));
  const relayTargetPins = ['k1_a2', 'k2_a2', 'k3_a2', 'k4_a2', 'k5_a2'];

  // Wire 5 distinct pins of the SAME component (relays_k_bank) onto a single source pin (mc600am mc_y00)
  for (const targetPin of relayTargetPins) {
    const link = createCablingLink(
      {
        domain: 'CABINET_INTERNAL',
        voltageClass: '24V_DC',
        from: { component: 'mc600am', pin: 'mc_y00', direction: 'OUTPUT' },
        to: { component: 'relays_k_bank', pin: targetPin, direction: 'COIL_IN' },
        signalRole: 'RELAY_COIL',
        wireColor: '#22c55e',
        note: `Branch to ${targetPin}`,
        verified: false,
        active: true,
      },
      doc.links,
    );
    const check = validateCablingLink(link, doc.links, undefined, doc.nodes);
    assert.equal(check.valid, true, `Branch ${doc.links.length + 1} (${targetPin}) should be valid`);
    doc.links.push(link);
  }

  assert.equal(countBranchesForPin(doc.links, 'mc600am', 'mc_y00'), 5);

  // 6th branch on mc600am mc_y00 MUST be blocked
  const sixthCheck = validateCablingLink(
    {
      domain: 'CABINET_INTERNAL',
      voltageClass: '24V_DC',
      from: { component: 'mc600am', pin: 'mc_y00', direction: 'OUTPUT' },
      to: { component: 'relays_k_bank', pin: 'k6_a2', direction: 'COIL_IN' },
      signalRole: 'RELAY_COIL',
      wireColor: '#22c55e',
      note: 'Excess 6th branch',
      verified: false,
      active: true,
    },
    doc.links,
    undefined,
    doc.nodes,
  );
  assert.equal(sixthCheck.valid, false);
  assert.ok(sixthCheck.issues.some((i) => i.code === 'MAX_BRANCHES_EXCEEDED'));
});



