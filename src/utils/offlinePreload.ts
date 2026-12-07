export interface StartupReadinessFlags {
  domReady: boolean;
  fontsReady: boolean;
  swChecked: boolean;
  webglReady: boolean;
}

export interface OfflineReadiness {
  swSupported: boolean;
  swActive: boolean;
  cachedAssetsCount: number;
}

/**
 * Allows automated harnesses and deep links (?autostart=1 or ?skipSplash=1)
 * to enter the active 3D workspace immediately without waiting for the splash screen.
 */
export function shouldSkipSplash(search: string): boolean {
  if (!search) return false;
  const params = new URLSearchParams(search);
  return params.get('autostart') === '1' || params.get('skipSplash') === '1';
}

/**
 * Deterministic startup readiness percentage derived strictly from real runtime milestones.
 */
export function computeStartupProgress(flags: StartupReadinessFlags): number {
  let pct = 15;
  if (flags.domReady) pct += 20;
  if (flags.fontsReady) pct += 20;
  if (flags.swChecked) pct += 20;
  if (flags.webglReady) pct += 25;
  return Math.min(100, pct);
}

/**
 * Produces a concise Arabic status label describing real local cache & offline availability.
 */
export function formatOfflineStatusAr(
  readiness: OfflineReadiness,
  checked: boolean,
): string {
  if (!checked) {
    return 'جارٍ التحقق من الذاكرة المحلية والعمل بدون إنترنت...';
  }
  if (readiness.swActive && readiness.cachedAssetsCount > 0) {
    return `جاهز للعمل بدون إنترنت (${readiness.cachedAssetsCount} ملف محلي محفوظ)`;
  }
  if (readiness.swActive) {
    return 'الخدمة المحلية مفعّلة — جاهز للتشغيل دون إنترنت';
  }
  return 'المحرك ثلاثي الأبعاد جاهز للعرض الفوري';
}

/**
 * Queries the real Service Worker registration and Cache Storage API.
 * Safe in restricted iframes or private contexts where Cache API may throw.
 */
export async function probeOfflineReadiness(): Promise<OfflineReadiness> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return { swSupported: false, swActive: false, cachedAssetsCount: 0 };
  }

  let swActive = false;
  let cachedAssetsCount = 0;

  try {
    const reg = await navigator.serviceWorker.getRegistration();
    swActive = Boolean(reg?.active || reg?.waiting || reg?.installing || navigator.serviceWorker.controller);
  } catch {
    swActive = false;
  }

  try {
    if ('caches' in window) {
      const names = await window.caches.keys();
      for (const name of names) {
        const cache = await window.caches.open(name);
        const keys = await cache.keys();
        cachedAssetsCount += keys.length;
      }
    }
  } catch {
    cachedAssetsCount = 0;
  }

  return { swSupported: true, swActive, cachedAssetsCount };
}

/**
 * Quietly warms up lazy-loaded secondary 3D workspace bundles during browser idle slices
 * after initial interactive render, avoiding main-thread contention during startup.
 */
export function scheduleIdleWorkspacePrefetch(
  loaders: ReadonlyArray<() => Promise<unknown>>,
): () => void {
  if (typeof window === 'undefined' || loaders.length === 0) {
    return () => {};
  }

  let cancelled = false;
  let idx = 0;
  let timerId: number | null = null;
  let idleId: number | null = null;

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  const runNext = () => {
    if (cancelled || idx >= loaders.length) return;
    const loader = loaders[idx++];
    void loader()
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled && idx < loaders.length) {
          scheduleNext();
        }
      });
  };

  const scheduleNext = () => {
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(runNext, { timeout: 2500 });
    } else {
      timerId = window.setTimeout(runNext, 900);
    }
  };

  timerId = window.setTimeout(scheduleNext, 1400);

  return () => {
    cancelled = true;
    if (timerId !== null) window.clearTimeout(timerId);
    if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleId);
    }
  };
}
