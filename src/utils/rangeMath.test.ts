import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeRangeRatio, computeThumbCenterLeftCss } from './rangeMath';

describe('rangeMath', () => {
  it('normalizes in-range values accurately', () => {
    assert.equal(computeRangeRatio(50, 50, 125), 0);
    assert.equal(computeRangeRatio(125, 50, 125), 1);
    assert.equal(computeRangeRatio(20, 5, 35), 0.5);
    assert.equal(computeRangeRatio(60, 20, 100), 0.5);
  });

  it('clamps out-of-range and non-finite inputs safely', () => {
    assert.equal(computeRangeRatio(-10, 0, 100), 0);
    assert.equal(computeRangeRatio(250, 0, 100), 1);
    assert.equal(computeRangeRatio(Number.NaN, 0, 100), 0);
    assert.equal(computeRangeRatio(50, 100, 100), 0);
    assert.equal(computeRangeRatio(50, 100, 20), 0);
  });

  it('computes exact 20px thumb-center CSS offset', () => {
    assert.equal(
      computeThumbCenterLeftCss(0),
      'calc(10px + (100% - 20px) * 0)',
    );
    assert.equal(
      computeThumbCenterLeftCss(0.5),
      'calc(10px + (100% - 20px) * 0.5)',
    );
    assert.equal(
      computeThumbCenterLeftCss(1.5),
      'calc(10px + (100% - 20px) * 1)',
    );
  });
});
