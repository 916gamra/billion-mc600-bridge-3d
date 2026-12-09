import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WireRuntimeFlags,
  WireVisibilityContext,
  evaluateWireVisibilityAndPulse,
} from './cablingFilterRules';

const BASE_WIRE: WireRuntimeFlags = {
  wireCategory: 'OUTPUT_Y',
  fromComponentId: 'mc600am',
  toComponentId: 'billion_machine',
  isSelected: false,
  isHovered: false,
  isTraced: false,
  isActiveInStep: true,
  isPrimaryInStep: true,
  isReferenceWire: true,
  isLinkActive: true,
};

const BASE_CTX: WireVisibilityContext = {
  categoryFilter: 'ALL',
  componentFilter: null,
  hasTrace: false,
  hasSimulation: true,
  showReferenceCabling: true,
};

test('active primary wire emits pulses when unfiltered during simulation', () => {
  const res = evaluateWireVisibilityAndPulse(BASE_WIRE, BASE_CTX);
  assert.equal(res.isVisibleByFilter, true);
  assert.equal(res.isHiddenCompletely, false);
  assert.equal(res.allowPulses, true);
});

test('category filter suppresses pulses on non-matching wires even during active simulation', () => {
  const res = evaluateWireVisibilityAndPulse(BASE_WIRE, {
    ...BASE_CTX,
    categoryFilter: 'INPUT_X',
  });
  assert.equal(res.matchesCategory, false);
  assert.equal(res.isVisibleByFilter, false);
  assert.equal(res.isDimmed, true);
  assert.equal(res.allowPulses, false);
});

test('component filter isolates unrelated wires and strictly disables their signal pulses', () => {
  const res = evaluateWireVisibilityAndPulse(BASE_WIRE, {
    ...BASE_CTX,
    componentFilter: 'ek112t',
  });
  assert.equal(res.matchesComponent, false);
  assert.equal(res.isVisibleByFilter, false);
  assert.equal(res.allowPulses, false);

  // Matching component still animates pulses cleanly
  const matching = evaluateWireVisibilityAndPulse(BASE_WIRE, {
    ...BASE_CTX,
    componentFilter: 'mc600am',
  });
  assert.equal(matching.matchesComponent, true);
  assert.equal(matching.allowPulses, true);
});

test('diagnostic trace blocks pulses on non-traced simulation wires', () => {
  const res = evaluateWireVisibilityAndPulse(BASE_WIRE, {
    ...BASE_CTX,
    hasTrace: true,
  });
  assert.equal(res.isDimmed, true);
  assert.equal(res.allowPulses, false);

  const traced = evaluateWireVisibilityAndPulse(
    { ...BASE_WIRE, isTraced: true },
    { ...BASE_CTX, hasTrace: true },
  );
  assert.equal(traced.allowPulses, true);
});

test('inactive editable link or hidden reference cabling renders neither mesh nor pulses', () => {
  const inactiveCustom = evaluateWireVisibilityAndPulse(
    { ...BASE_WIRE, isReferenceWire: false, isLinkActive: false, isSelected: true },
    BASE_CTX,
  );
  assert.equal(inactiveCustom.isHiddenCompletely, true);
  assert.equal(inactiveCustom.allowPulses, false);

  const hiddenRef = evaluateWireVisibilityAndPulse(BASE_WIRE, {
    ...BASE_CTX,
    showReferenceCabling: false,
  });
  assert.equal(hiddenRef.isHiddenCompletely, true);
  assert.equal(hiddenRef.allowPulses, false);
});

test('custom wire does not emit pulses when simulation is idle unless selected or hovered', () => {
  const customWire: WireRuntimeFlags = {
    ...BASE_WIRE,
    isReferenceWire: false,
    isPrimaryInStep: false,
    isActiveInStep: true,
    isVerified: true,
  };
  const idle = evaluateWireVisibilityAndPulse(customWire, {
    ...BASE_CTX,
    hasSimulation: false,
  });
  assert.equal(idle.isHiddenCompletely, false);
  assert.equal(idle.allowPulses, false);

  const selectedIdle = evaluateWireVisibilityAndPulse(
    { ...customWire, isSelected: true },
    { ...BASE_CTX, hasSimulation: false },
  );
  assert.equal(selectedIdle.allowPulses, true);
});

test('requireVerificationForSimulation blocks simulation pulses on unverified custom links', () => {
  const unverifiedCustom: WireRuntimeFlags = {
    ...BASE_WIRE,
    isReferenceWire: false,
    isPrimaryInStep: false,
    isActiveInStep: true,
    isVerified: false,
  };
  const blocked = evaluateWireVisibilityAndPulse(unverifiedCustom, {
    ...BASE_CTX,
    hasSimulation: true,
    requireVerificationForSimulation: true,
  });
  assert.equal(blocked.allowPulses, false);
  assert.equal(blocked.isDimmed, true);

  const verifiedAllowed = evaluateWireVisibilityAndPulse(
    { ...unverifiedCustom, isVerified: true },
    { ...BASE_CTX, hasSimulation: true, requireVerificationForSimulation: true },
  );
  assert.equal(verifiedAllowed.allowPulses, true);
});

test('evaluateNodeVisibilityAndPulse hides inactive nodes and blocks orphan node pulses when member wires are filtered out', async () => {
  const { evaluateNodeVisibilityAndPulse } = await import('./cablingFilterRules');

  const activeMember = evaluateWireVisibilityAndPulse(
    { ...BASE_WIRE, isReferenceWire: false, isVerified: true },
    BASE_CTX,
  );
  const filteredOutMember = evaluateWireVisibilityAndPulse(
    { ...BASE_WIRE, isReferenceWire: false, isVerified: true },
    { ...BASE_CTX, categoryFilter: 'INPUT_X' },
  );

  // Node with active pulsing member is visible & pulses in sync
  const activeNode = evaluateNodeVisibilityAndPulse([activeMember], true, false);
  assert.equal(activeNode.isVisible, true);
  assert.equal(activeNode.isDimmed, false);
  assert.equal(activeNode.allowPulses, true);

  // Node whose members are filtered out is dimmed and NEVER pulses
  const filteredNode = evaluateNodeVisibilityAndPulse([filteredOutMember], true, false);
  assert.equal(filteredNode.isVisible, true);
  assert.equal(filteredNode.isDimmed, true);
  assert.equal(filteredNode.allowPulses, false);

  // Inactive node never renders or pulses
  const inactiveNode = evaluateNodeVisibilityAndPulse([activeMember], false, true);
  assert.equal(inactiveNode.isVisible, false);
  assert.equal(inactiveNode.allowPulses, false);
});


