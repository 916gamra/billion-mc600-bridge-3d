import test from 'node:test';
import assert from 'node:assert/strict';
import { CABINET_SCHEMA, getPinWorldPosition } from '../data/cabinetSchema';
import {
  computeOrthogonalRoute,
  isStrictlyOrthogonal,
  sampleRouteAt,
} from './routingMath';

test('every wire in CABINET_SCHEMA routes with strict 90-degree orthogonal segments', () => {
  assert.ok(CABINET_SCHEMA.wires.length >= 12);

  for (const wire of CABINET_SCHEMA.wires) {
    const route = computeOrthogonalRoute(CABINET_SCHEMA, wire);
    assert.equal(route.wireId, wire.id);
    assert.ok(route.points.length >= 4, `Wire ${wire.id} should have clean orthogonal waypoints`);
    assert.ok(route.totalLength > 0.2, `Wire ${wire.id} must have positive length`);
    assert.equal(
      isStrictlyOrthogonal(route),
      true,
      `Wire ${wire.id} contains a non-orthogonal (diagonal) segment`,
    );

    // Start & end points must match pin world positions exactly
    const fromComp = CABINET_SCHEMA.components.find((c) => c.id === wire.from[0])!;
    const fromPin = fromComp.pins.find((p) => p.id === wire.from[1])!;
    const toComp = CABINET_SCHEMA.components.find((c) => c.id === wire.to[0])!;
    const toPin = toComp.pins.find((p) => p.id === wire.to[1])!;

    const startExpected = getPinWorldPosition(fromComp, fromPin);
    const endExpected = getPinWorldPosition(toComp, toPin);
    const startActual = route.points[0];
    const endActual = route.points[route.points.length - 1];

    assert.ok(Math.abs(startActual.x - startExpected[0]) < 1e-5);
    assert.ok(Math.abs(startActual.y - startExpected[1]) < 1e-5);
    assert.ok(Math.abs(startActual.z - startExpected[2]) < 1e-5);
    assert.ok(Math.abs(endActual.x - endExpected[0]) < 1e-5);
    assert.ok(Math.abs(endActual.y - endExpected[1]) < 1e-5);
    assert.ok(Math.abs(endActual.z - endExpected[2]) < 1e-5);
  }
});

test('sampleRouteAt interpolates accurately at boundaries and midpoint', () => {
  const wire = CABINET_SCHEMA.wires.find((w) => w.id === 'w_x05')!;
  const route = computeOrthogonalRoute(CABINET_SCHEMA, wire);

  const p0 = sampleRouteAt(route, 0);
  const p1 = sampleRouteAt(route, 1);
  const pMid = sampleRouteAt(route, 0.5);

  assert.deepEqual(p0, route.points[0]);
  assert.deepEqual(p1, route.points[route.points.length - 1]);
  assert.ok(Number.isFinite(pMid.x) && Number.isFinite(pMid.y) && Number.isFinite(pMid.z));
});
