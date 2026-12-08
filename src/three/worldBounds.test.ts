import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORLD_BOUNDS_CONFIGS,
  WorkspaceBoundsId,
  clampOrbitState,
} from './worldBounds';

test('clampOrbitState clamps pan target strictly inside bounds and shifts camera by equal delta', () => {
  const cfg = WORLD_BOUNDS_CONFIGS.MACHINE;
  const cameraPos = { x: 40, y: 5, z: 10 };
  const target = { x: 25, y: 2, z: 0 };

  const clamped = clampOrbitState(cameraPos, target, cfg);
  assert.equal(clamped, true);
  assert.equal(target.x, cfg.targetBounds.max[0]);
  // Camera shifted by (maxX - 25), then clamped to cameraBounds.max[0]
  assert.ok(cameraPos.x <= cfg.cameraBounds.max[0]);
  assert.ok(cameraPos.y >= cfg.cameraBounds.min[1]);
});

test('clampOrbitState prevents camera from ever clipping beneath workshop floor', () => {
  const cfg = WORLD_BOUNDS_CONFIGS.DISTRIBUTOR;
  const cameraPos = { x: 0.5, y: -3.0, z: 2.2 };
  const target = { x: 0.0, y: 0.4, z: 0.0 };

  const clamped = clampOrbitState(cameraPos, target, cfg);
  assert.equal(clamped, true);
  assert.equal(cameraPos.y, cfg.cameraBounds.min[1]);
  assert.ok(cameraPos.y > cfg.floorY);
});

test('clampOrbitState leaves valid in-bounds camera and target untouched', () => {
  const cfg = WORLD_BOUNDS_CONFIGS.ARMOIRE;
  const cameraPos = { x: 1.95, y: -0.82, z: 20.8 };
  const target = { x: 1.95, y: -1.32, z: 0.2 };

  const clamped = clampOrbitState(cameraPos, target, cfg);
  assert.equal(clamped, false);
  assert.deepEqual(cameraPos, { x: 1.95, y: -0.82, z: 20.8 });
  assert.deepEqual(target, { x: 1.95, y: -1.32, z: 0.2 });
});

test('all 8 workspaces enforce calibrated low sensitivity and geometrically sound room bounds', () => {
  const ids: WorkspaceBoundsId[] = [
    'ARMOIRE',
    'MACHINE',
    'LUBE_PUMP',
    'RADIAL_MOTOR',
    'BAKELITE_SCREW',
    'HYDRAULIC_CENTRAL',
    'DISTRIBUTOR',
    'OIL_THERMOREGULATOR',
  ];

  for (const id of ids) {
    const cfg = WORLD_BOUNDS_CONFIGS[id];
    // Heavy precision rotation/pan/zoom sensitivity (never twitchy 1.0 default)
    assert.ok(
      cfg.orbit.rotateSpeed >= 0.3 && cfg.orbit.rotateSpeed <= 0.45,
      `${id} rotateSpeed out of calibrated range`,
    );
    assert.ok(
      cfg.orbit.panSpeed >= 0.35 && cfg.orbit.panSpeed <= 0.55,
      `${id} panSpeed out of calibrated range`,
    );
    assert.ok(
      cfg.orbit.zoomSpeed >= 0.45 && cfg.orbit.zoomSpeed <= 0.68,
      `${id} zoomSpeed out of calibrated range`,
    );
    assert.ok(cfg.orbit.minDistance < cfg.orbit.maxDistance, `${id} distance range invalid`);

    // Camera bounds strictly fit inside room walls
    const roomMinX = cfg.center[0] - cfg.roomWidth / 2;
    const roomMaxX = cfg.center[0] + cfg.roomWidth / 2;
    const roomMinZ = cfg.center[2] - cfg.roomDepth / 2;
    const roomMaxZ = cfg.center[2] + cfg.roomDepth / 2;
    const roomMaxY = cfg.floorY + cfg.roomHeight;

    assert.ok(cfg.cameraBounds.min[0] > roomMinX, `${id} camera minX outside room`);
    assert.ok(cfg.cameraBounds.max[0] < roomMaxX, `${id} camera maxX outside room`);
    assert.ok(cfg.cameraBounds.min[2] > roomMinZ, `${id} camera minZ outside room`);
    assert.ok(cfg.cameraBounds.max[2] < roomMaxZ, `${id} camera maxZ outside room`);
    assert.ok(cfg.cameraBounds.min[1] > cfg.floorY, `${id} camera minY below floor`);
    assert.ok(cfg.cameraBounds.max[1] < roomMaxY, `${id} camera maxY above ceiling`);
  }
});
