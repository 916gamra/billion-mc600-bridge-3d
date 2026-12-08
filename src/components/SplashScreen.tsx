import React, { useEffect, useRef, useState } from 'react';
import { BillionBrandIcon } from './BillionBrandIcon';
import {
  computeStartupProgress,
  probeOfflineReadiness,
} from '../utils/offlinePreload';

export interface SplashScreenProps {
  webglReady: boolean;
  onEnter: () => void;
}

const MIN_VISIBLE_MS = 950;
const AUTO_EXIT_HOLD_MS = 280;
const FADE_DURATION_MS = 280;
const MAX_WAIT_MS = 2200;

/**
 * Minimalist native-style splash screen inspired by Samsung One UI 8:
 * displays only the 3D BILLION brand emblem, model wordmark, and a sleek
 * loading bar, then enters the 3D workspace automatically once ready.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
  webglReady,
  onEnter,
}) => {
  const [fontsReady, setFontsReady] = useState(false);
  const [swChecked, setSwChecked] = useState(false);
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);
  const [forceReady, setForceReady] = useState(false);
  const [exiting, setExiting] = useState(false);

  const onEnterRef = useRef(onEnter);
  onEnterRef.current = onEnter;
  const exitStartedRef = useRef(false);

  useEffect(() => {
    let active = true;

    const fontSet = typeof document !== 'undefined' ? document.fonts : undefined;
    const fontsPromise = fontSet
      ? fontSet.ready.catch(() => undefined)
      : Promise.resolve();

    void fontsPromise.then(() => {
      if (active) setFontsReady(true);
    });

    void probeOfflineReadiness().then(() => {
      if (active) setSwChecked(true);
    });

    const minTimer = window.setTimeout(() => {
      if (active) setMinTimeElapsed(true);
    }, MIN_VISIBLE_MS);

    const maxTimer = window.setTimeout(() => {
      if (active) setForceReady(true);
    }, MAX_WAIT_MS);

    return () => {
      active = false;
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, []);

  const rawProgress = computeStartupProgress({
    domReady: true,
    fontsReady: fontsReady || forceReady,
    swChecked: swChecked || forceReady,
    webglReady: webglReady || forceReady,
  });

  const displayProgress = minTimeElapsed ? rawProgress : Math.min(rawProgress, 74);
  const isReadyToEnter = (rawProgress >= 100 && minTimeElapsed) || forceReady;

  useEffect(() => {
    if (!isReadyToEnter || exitStartedRef.current) return undefined;
    exitStartedRef.current = true;

    let fadeTimer = 0;
    const holdTimer = window.setTimeout(() => {
      setExiting(true);
      fadeTimer = window.setTimeout(() => {
        onEnterRef.current();
      }, FADE_DURATION_MS);
    }, AUTO_EXIT_HOLD_MS);

    return () => {
      window.clearTimeout(holdTimer);
      window.clearTimeout(fadeTimer);
    };
  }, [isReadyToEnter]);

  return (
    <div
      data-testid="app-splash-screen"
      role="status"
      aria-live="polite"
      aria-label="جارٍ تحميل التوأم الرقمي BILLION H 485/140"
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#090d14] transition-all duration-300 ease-out ${
        exiting ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        backgroundColor: '#090d14',
        backgroundImage:
          'radial-gradient(circle at 50% 46%, rgba(30, 50, 82, 0.36) 0%, rgba(9, 13, 20, 0) 56%)',
      }}
    >
      <div className="flex flex-col items-center">
        <div className="rounded-[30px] shadow-[0_24px_60px_-18px_rgba(0,0,0,0.9)]">
          <BillionBrandIcon
            data-testid="splash-brand-icon"
            size={96}
            variant="squircle"
            decorative={false}
            className="w-[88px] h-[88px] sm:w-[96px] sm:h-[96px] block"
          />
        </div>

        <div
          className="mt-5 font-mono text-[11px] font-semibold tracking-[0.26em] text-slate-400/90 uppercase"
          dir="ltr"
        >
          BILLION H 485/140
        </div>

        <div
          data-testid="splash-progress-track"
          className="mt-7 w-44 sm:w-48 h-[3px] rounded-full bg-white/[0.1] overflow-hidden"
        >
          <div
            data-testid="splash-progress-fill"
            className="h-full rounded-full transition-[width] duration-200 ease-out"
            style={{
              width: `${displayProgress}%`,
              background:
                displayProgress >= 100
                  ? 'linear-gradient(90deg, #e11d48 0%, #f8fafc 100%)'
                  : 'linear-gradient(90deg, #e11d48 0%, #f59e0b 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
};
