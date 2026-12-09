import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CAMERA_SENSITIVITY,
  StorageLike,
  clampSensitivityPct,
  computeCameraSensitivityMultipliers,
  computeSensitivitySliderRatio,
  loadCameraSensitivityFromStorage,
  persistCameraSensitivityToStorage,
  sensitivityPctToMultiplier,
} from './cameraSensitivity';

test('default camera sensitivity is 50% and maps strictly to 1.0x factory baseline', () => {
  assert.deepEqual(DEFAULT_CAMERA_SENSITIVITY, { movePct: 50, zoomPct: 50 });
  const mult = computeCameraSensitivityMultipliers(DEFAULT_CAMERA_SENSITIVITY);
  assert.equal(mult.moveScale, 1);
  assert.equal(mult.zoomScale, 1);
});

test('sensitivityPctToMultiplier clamps out-of-range values and scales monotonically', () => {
  assert.equal(clampSensitivityPct(-20), 10);
  assert.equal(clampSensitivityPct(250), 100);
  assert.equal(clampSensitivityPct(Number.NaN), 50);

  const low = sensitivityPctToMultiplier(10);
  const mid = sensitivityPctToMultiplier(50);
  const high = sensitivityPctToMultiplier(100);

  assert.equal(low, 0.2);
  assert.equal(mid, 1.0);
  assert.equal(high, 2.5);
  assert.ok(low < mid && mid < high);
});

test('camera sensitivity persists and restores safely from storage', () => {
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
  };

  assert.deepEqual(loadCameraSensitivityFromStorage(mockStorage), {
    movePct: 50,
    zoomPct: 50,
  });

  persistCameraSensitivityToStorage({ movePct: 80, zoomPct: 30 }, mockStorage);
  assert.deepEqual(loadCameraSensitivityFromStorage(mockStorage), {
    movePct: 80,
    zoomPct: 30,
  });

  // Malformed JSON falls back cleanly to 50/50
  mem.set('billion_camera_sensitivity_v1', '{broken-json');
  assert.deepEqual(loadCameraSensitivityFromStorage(mockStorage), {
    movePct: 50,
    zoomPct: 50,
  });
});

test('computeSensitivitySliderRatio maps [10..100] accurately onto [0..1] for thumb-aligned track fill', () => {
  assert.equal(computeSensitivitySliderRatio(10), 0);
  assert.equal(computeSensitivitySliderRatio(100), 1);
  assert.ok(Math.abs(computeSensitivitySliderRatio(50) - 4 / 9) < 1e-9);
  assert.equal(computeSensitivitySliderRatio(-10), 0);
  assert.equal(computeSensitivitySliderRatio(180), 1);
});
