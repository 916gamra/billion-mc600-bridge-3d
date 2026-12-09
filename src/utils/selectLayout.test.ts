import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDropdownGeometry,
  filterSelectOptions,
  getNextOptionIndex,
  groupSelectOptions,
  type SelectOptionItem,
} from './selectLayout';

test('computeDropdownGeometry opens downward with RTL right-edge alignment when room exists', () => {
  const geom = computeDropdownGeometry({
    trigger: { top: 200, bottom: 234, left: 600, right: 760, width: 160, height: 34 },
    viewport: { width: 1440, height: 900 },
    minWidth: 220,
    isRtl: true,
  });

  assert.equal(geom.placement, 'bottom');
  assert.equal(geom.top, 240);
  assert.equal(geom.width, 220);
  assert.equal(geom.left, 760 - 220);
  assert.equal(geom.transformOrigin, 'top right');
});

test('computeDropdownGeometry flips upward near bottom edge (ControlBar dock scenario)', () => {
  const geom = computeDropdownGeometry({
    trigger: { top: 820, bottom: 852, left: 400, right: 580, width: 180, height: 32 },
    viewport: { width: 1440, height: 900 },
    desiredMaxHeight: 280,
    isRtl: true,
  });

  assert.equal(geom.placement, 'top');
  assert.equal(geom.maxHeight, 280);
  assert.equal(geom.top, 820 - 6 - 280);
  assert.equal(geom.transformOrigin, 'bottom right');
});

test('computeDropdownGeometry clamps horizontally inside narrow mobile viewport (390px)', () => {
  const geom = computeDropdownGeometry({
    trigger: { top: 300, bottom: 332, left: 10, right: 90, width: 80, height: 32 },
    viewport: { width: 390, height: 844 },
    minWidth: 260,
    edgeMargin: 12,
    isRtl: true,
  });

  assert.equal(geom.width, 260);
  assert.equal(geom.left, 12);
  assert.ok(geom.left + geom.width <= 390 - 12);
});

test('filterSelectOptions matches multi-token Arabic and technical code queries and preserves groups', () => {
  const options: SelectOptionItem[] = [
    { value: 'MC600AM:X00', code: 'X00', label: 'X00 — باب الأمان الأمامي', group: 'مداخل رقمية DI' },
    { value: 'MC600AM:X01', code: 'X01', label: 'X01 — حساس القالب المفتوح', group: 'مداخل رقمية DI' },
    { value: 'MC600AM:Y00', code: 'Y00', label: 'Y00 — صمام الإغلاق', group: 'مخارج رقمية DO' },
  ];

  const byCode = filterSelectOptions(options, 'x01 القالب');
  assert.equal(byCode.length, 1);
  assert.equal(byCode[0].value, 'MC600AM:X01');

  const grouped = groupSelectOptions(byCode);
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0].group, 'مداخل رقمية DI');
});

test('getNextOptionIndex skips disabled options and wraps cleanly', () => {
  const options: SelectOptionItem[] = [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B', disabled: true },
    { value: 'c', label: 'C' },
  ];

  assert.equal(getNextOptionIndex(options, 0, 'next'), 2);
  assert.equal(getNextOptionIndex(options, 2, 'next'), 0);
  assert.equal(getNextOptionIndex(options, 0, 'prev'), 2);
  assert.equal(getNextOptionIndex(options, 0, 'last'), 2);
});
