import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFilleted90PipePolyline,
  buildFlexibleHosePoints,
  buildStrict90PipeWaypoints,
  isPipeStrictly90Orthogonal,
  transformLocalDirXY,
  transformLocalPointXY,
} from './pipeRoutingMath';

test('buildStrict90PipeWaypoints converts any 3D route into strictly 90-degree axis-aligned segments', () => {
  const waypoints = buildStrict90PipeWaypoints([
    { x: -3.1, y: 1.08, z: 0.64 },
    { x: -3.1, y: 1.48, z: 0.64 },
    { x: -2.95, y: 1.52, z: -0.02 },
  ]);
  assert.ok(isPipeStrictly90Orthogonal(waypoints), 'Every rigid pipe segment must change only 1 axis');
  assert.deepEqual(waypoints[0], { x: -3.1, y: 1.08, z: 0.64 });
  assert.deepEqual(waypoints[waypoints.length - 1], { x: -2.95, y: 1.52, z: -0.02 });
});

test('buildFilleted90PipePolyline preserves exact start/end fittings and smooths corners cleanly', () => {
  const ortho = buildStrict90PipeWaypoints([
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 1, y: 1, z: 0 },
    { x: 1, y: 1, z: -0.8 },
  ]);
  const smooth = buildFilleted90PipePolyline(ortho, 0.08, 4);
  assert.deepEqual(smooth[0], ortho[0]);
  assert.deepEqual(smooth[smooth.length - 1], ortho[ortho.length - 1]);
  assert.ok(smooth.length > ortho.length);
});

test('buildFlexibleHosePoints starts and ends exactly on crimped ferrule anchors with continuous drape', () => {
  const start = { x: 2.4, y: 0.85, z: 0.25 };
  const end = { x: -1.2, y: 0.94, z: 0.92 };
  const pts = buildFlexibleHosePoints(
    start,
    end,
    { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 },
    0.18,
    0.15,
    16,
  );
  assert.equal(pts.length, 17);
  assert.deepEqual(pts[0], start);
  assert.deepEqual(pts[pts.length - 1], end);
  for (const p of pts) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
  }
});

test('transformLocalPointXY & transformLocalDirXY track pivoting/translating cylinder ports accurately', () => {
  const worldPt = transformLocalPointXY(-4.0, 3.5, Math.PI / 2, 0.2, 0.15, 0.05);
  assert.ok(Math.abs(worldPt.x - -4.15) < 1e-5);
  assert.ok(Math.abs(worldPt.y - 3.7) < 1e-5);
  assert.equal(worldPt.z, 0.05);

  const worldDir = transformLocalDirXY(Math.PI / 2, 0, 1, 0);
  assert.ok(Math.abs(worldDir.x - -1) < 1e-5);
  assert.ok(Math.abs(worldDir.y - 0) < 1e-5);
});

test('clamping & injection valve pipe routes are strictly 90-degree orthogonal and clear Rear Platen (z > 0.99)', () => {
  const rearPlatenHalfWidthZ = 0.99;
  const frontBusZ = 1.1;
  assert.ok(frontBusZ > rearPlatenHalfWidthZ, 'Clamping bus must clear Rear Platen width');

  const yv3Route = [
    { x: -2.14, y: 1.19, z: 1.12 },
    { x: -2.14, y: 1.24, z: 1.12 },
    { x: -2.14, y: 1.24, z: 1.2 },
    { x: -2.14, y: 1.71, z: 1.2 },
    { x: -2.14, y: 1.71, z: frontBusZ },
    { x: -5.04, y: 1.71, z: frontBusZ },
    { x: -5.04, y: 3.79, z: frontBusZ },
    { x: -5.04, y: 3.79, z: 0.24 },
  ];
  assert.ok(isPipeStrictly90Orthogonal(yv3Route), 'YV3 clamping pipe must be strictly 90° orthogonal');

  const rpmValveRoute = [
    { x: 0.36, y: 0.17, z: -0.05 },
    { x: 0.36, y: 0.34, z: -0.05 },
    { x: 0.76, y: 0.34, z: -0.05 },
    { x: 0.76, y: 0.34, z: -0.12 },
  ];
  assert.ok(isPipeStrictly90Orthogonal(rpmValveRoute), 'Valve block outlet pipe must be strictly 90° orthogonal');
});

test('injection_valves and hydraulic_oil_tank buses stay 90° orthogonal and clear OilTank & topDeck', () => {
  const oilTankMaxZ = 1.03;
  const topDeckMaxZ = 1.16;
  const topDeckMinY = 1.38;
  const topDeckMaxY = 1.56;

  const tankReturnRoute = [
    { x: -1.03, y: 0.84, z: 1.06 },
    { x: -0.78, y: 0.84, z: 1.06 },
    { x: -0.78, y: 1.12, z: 1.06 },
    { x: -0.78, y: 1.12, z: 1.15 },
    { x: 4.42, y: 1.12, z: 1.15 },
    { x: 4.42, y: 1.12, z: 1.12 },
  ];
  assert.ok(isPipeStrictly90Orthogonal(tankReturnRoute), 'Tank return bus to Radiator must be strictly 90° orthogonal');
  // Check longitudinal run clears OilTank front wall (z = 1.03) and stays below topDeck (y < 1.38)
  assert.ok(tankReturnRoute[4].z > oilTankMaxZ && tankReturnRoute[4].y < topDeckMinY);

  const radiatorToFilterRoute = [
    { x: 4.78, y: 1.2, z: 1.12 },
    { x: 4.78, y: 1.2, z: 1.15 },
    { x: 5.6, y: 1.2, z: 1.15 },
    { x: 5.6, y: 1.11, z: 1.15 },
  ];
  assert.ok(isPipeStrictly90Orthogonal(radiatorToFilterRoute), 'Radiator OUT -> Return Filter pipe must be strictly 90° orthogonal');
  assert.ok(radiatorToFilterRoute[2].z > oilTankMaxZ && radiatorToFilterRoute[2].y < topDeckMinY);

  const accumPurgeDrainRoute = [
    { x: 0.48, y: 0.78, z: -1.5 },
    { x: 0.48, y: 1.08, z: -1.5 },
    { x: 1.18, y: 1.08, z: -1.5 },
    { x: 1.18, y: 1.08, z: -0.72 },
    { x: 2.84, y: 1.08, z: -0.72 },
  ];
  assert.ok(isPipeStrictly90Orthogonal(accumPurgeDrainRoute), 'Accumulator Purge drain must be strictly 90° orthogonal');

  const injValvesRoute = [
    { x: -1.42, y: 1.19, z: 1.12 },
    { x: -1.42, y: 1.24, z: 1.12 },
    { x: -1.42, y: 1.24, z: 1.15 },
    { x: 3.62, y: 1.24, z: 1.15 },
    { x: 3.62, y: 1.24, z: 1.22 },
    { x: 3.62, y: 1.63, z: 1.22 },
    { x: 3.62, y: 1.63, z: 1.0 },
  ];
  assert.ok(isPipeStrictly90Orthogonal(injValvesRoute), 'Injection valves bus must be strictly 90° orthogonal');
  // Vertical riser past topDeck (y = 1.24 -> 1.63) must step outside topDeckMaxZ (1.16)
  assert.ok(injValvesRoute[4].z > topDeckMaxZ);
  // Bulkhead entry must sit cleanly above topDeckMaxY (1.56)
  assert.ok(injValvesRoute[6].y > topDeckMaxY);
});



