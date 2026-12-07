import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStartupProgress,
  formatOfflineStatusAr,
  shouldSkipSplash,
} from './offlinePreload';

describe('offlinePreload pure helpers', () => {
  it('skips splash only when autostart=1 or skipSplash=1 is explicitly set', () => {
    assert.equal(shouldSkipSplash(''), false);
    assert.equal(shouldSkipSplash('?foo=bar'), false);
    assert.equal(shouldSkipSplash('?autostart=0'), false);
    assert.equal(shouldSkipSplash('?autostart=1'), true);
    assert.equal(shouldSkipSplash('?tab=machine&skipSplash=1'), true);
  });

  it('computes monotonic startup readiness progress from 15% to 100%', () => {
    assert.equal(
      computeStartupProgress({
        domReady: false,
        fontsReady: false,
        swChecked: false,
        webglReady: false,
      }),
      15,
    );
    assert.equal(
      computeStartupProgress({
        domReady: true,
        fontsReady: true,
        swChecked: false,
        webglReady: false,
      }),
      55,
    );
    assert.equal(
      computeStartupProgress({
        domReady: true,
        fontsReady: true,
        swChecked: true,
        webglReady: true,
      }),
      100,
    );
  });

  it('formats truthful Arabic offline status messages', () => {
    const checking = formatOfflineStatusAr(
      { swSupported: true, swActive: false, cachedAssetsCount: 0 },
      false,
    );
    assert.ok(checking.includes('جارٍ'));

    const cached = formatOfflineStatusAr(
      { swSupported: true, swActive: true, cachedAssetsCount: 64 },
      true,
    );
    assert.ok(cached.includes('64'));
    assert.ok(cached.includes('بدون إنترنت'));

    const readyFallback = formatOfflineStatusAr(
      { swSupported: false, swActive: false, cachedAssetsCount: 0 },
      true,
    );
    assert.ok(readyFallback.includes('ثلاثي الأبعاد'));
  });
});
