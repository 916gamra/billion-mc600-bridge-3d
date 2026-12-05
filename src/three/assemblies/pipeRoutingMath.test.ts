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

