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

test('clampOrbitState enforces safe sub-floor lower envelope without drifting infinitely', () => {
  const cfg = WORLD_BOUNDS_CONFIGS.DISTRIBUTOR;
  const cameraPos = { x: 0.5, y: -18.0, z: 2.2 };
  const target = { x: 0.0, y: 0.4, z: 0.0 };

  const clamped = clampOrbitState(cameraPos, target, cfg);
  assert.equal(clamped, true);
  assert.equal(cameraPos.y, cfg.cameraBounds.min[1]);
  assert.ok(cameraPos.y < cfg.floorY);
});

test('clampOrbitState allows oblique low-to-upward inspection angles beneath floorY in MACHINE', () => {
  const cfg = WORLD_BOUNDS_CONFIGS.MACHINE;
  const underCamera = { x: 0.6, y: -4.2, z: 8.5 };
  const target = { x: 0.6, y: 1.4, z: 0.0 };

  const clamped = clampOrbitState(underCamera, target, cfg);
  assert.equal(clamped, false);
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

test('all 8 workspaces enforce calibrated sensitivity, free underside tilt with gimbal guard, and sound bounds', () => {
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

    // Oblique & underside polar freedom without gimbal flip at 0 / PI
    assert.ok(cfg.orbit.minPolarAngle > 0 && cfg.orbit.minPolarAngle <= 0.1, `${id} minPolarAngle guard invalid`);
    assert.ok(cfg.orbit.maxPolarAngle >= Math.PI * 0.9 && cfg.orbit.maxPolarAngle < Math.PI, `${id} maxPolarAngle underside freedom invalid`);

    // Camera bounds strictly fit inside horizontal/ceiling room walls while allowing bounded sub-floor inspection
    const roomMinX = cfg.center[0] - cfg.roomWidth / 2;
    const roomMaxX = cfg.center[0] + cfg.roomWidth / 2;
    const roomMinZ = cfg.center[2] - cfg.roomDepth / 2;
    const roomMaxZ = cfg.center[2] + cfg.roomDepth / 2;
    const roomMaxY = cfg.floorY + cfg.roomHeight;

    assert.ok(cfg.cameraBounds.min[0] > roomMinX, `${id} camera minX outside room`);
    assert.ok(cfg.cameraBounds.max[0] < roomMaxX, `${id} camera maxX outside room`);
    assert.ok(cfg.cameraBounds.min[2] > roomMinZ, `${id} camera minZ outside room`);
    assert.ok(cfg.cameraBounds.max[2] < roomMaxZ, `${id} camera maxZ outside room`);
    assert.ok(cfg.cameraBounds.min[1] < cfg.floorY, `${id} camera minY should allow underside tilt`);
    assert.ok(
      cfg.cameraBounds.min[1] >= cfg.floorY - cfg.orbit.maxDistance * 1.15 - 4,
      `${id} camera minY sub-floor envelope too loose`,
    );
    assert.ok(cfg.cameraBounds.max[1] < roomMaxY, `${id} camera maxY above ceiling`);
  }
});

test('ARMOIRE supports elevated floor clearance and unrestricted 360-degree drone orbit inside expanded hall', () => {
  const cfg = WORLD_BOUNDS_CONFIGS.ARMOIRE;
  assert.ok(cfg.floorY <= -10.5, 'ARMOIRE floor should sit well below field harnesses');
  assert.ok(cfg.roomWidth >= 64 && cfg.roomDepth >= 64 && cfg.roomHeight >= 36);
  assert.equal(cfg.orbit.minAzimuthAngle, undefined);
  assert.equal(cfg.orbit.maxAzimuthAngle, undefined);
  assert.ok(cfg.cameraBounds.min[2] <= -28);

  const rearPos = { x: 0.35, y: 1.5, z: -18.0 };
  const target = { x: 0.35, y: -1.0, z: 0.2 };
  const clamped = clampOrbitState(rearPos, target, cfg);
  assert.equal(clamped, false);
});
