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
