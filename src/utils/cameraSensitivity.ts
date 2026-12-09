export interface CameraSensitivitySettings {
  movePct: number;
  zoomPct: number;
}

export interface CameraSensitivityMultipliers {
  moveScale: number;
  zoomScale: number;
}

export const CAMERA_SENSITIVITY_STORAGE_KEY = 'billion_camera_sensitivity_v1';
export const MIN_SENSITIVITY_PCT = 10;
export const MAX_SENSITIVITY_PCT = 100;

export const DEFAULT_CAMERA_SENSITIVITY: Readonly<CameraSensitivitySettings> = {
  movePct: 50,
  zoomPct: 50,
};

export function clampSensitivityPct(
  value: unknown,
  fallback = 50,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  const rounded = Math.round(value);
  if (rounded < MIN_SENSITIVITY_PCT) return MIN_SENSITIVITY_PCT;
  if (rounded > MAX_SENSITIVITY_PCT) return MAX_SENSITIVITY_PCT;
  return rounded;
}

export function normalizeCameraSensitivity(
  input: Partial<CameraSensitivitySettings> | null | undefined,
): CameraSensitivitySettings {
  return {
    movePct: clampSensitivityPct(input?.movePct, DEFAULT_CAMERA_SENSITIVITY.movePct),
    zoomPct: clampSensitivityPct(input?.zoomPct, DEFAULT_CAMERA_SENSITIVITY.zoomPct),
  };
}

/**
 * Maps a UI percentage [10..100] onto a smooth OrbitControls sensitivity multiplier
 * anchored strictly at 50% === 1.0x (matching the app's calibrated factory baseline):
 *   - 10% -> 0.20x (micro-precision close-up)
 *   - 50% -> 1.00x (calibrated default)
 *   - 100% -> 2.50x (fast full-hall drone sweep)
 */
export function sensitivityPctToMultiplier(pctRaw: number): number {
  const pct = clampSensitivityPct(pctRaw, 50);
  if (pct <= 50) {
    return Number((0.2 + ((pct - 10) / 40) * 0.8).toFixed(4));
  }
  return Number((1.0 + ((pct - 50) / 50) * 1.5).toFixed(4));
}

export function computeCameraSensitivityMultipliers(
  settings: CameraSensitivitySettings,
): CameraSensitivityMultipliers {
  return {
    moveScale: sensitivityPctToMultiplier(settings.movePct),
    zoomScale: sensitivityPctToMultiplier(settings.zoomPct),
  };
}

/**
 * Returns the exact normalized [0..1] thumb travel ratio for a sensitivity percentage
 * within [MIN_SENSITIVITY_PCT..MAX_SENSITIVITY_PCT] so visual track fill and tick marks
 * align pixel-accurately with the native range thumb center.
 */
export function computeSensitivitySliderRatio(pctRaw: number): number {
  const pct = clampSensitivityPct(pctRaw, DEFAULT_CAMERA_SENSITIVITY.movePct);
  return (pct - MIN_SENSITIVITY_PCT) / (MAX_SENSITIVITY_PCT - MIN_SENSITIVITY_PCT);
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function loadCameraSensitivityFromStorage(
  storage?: StorageLike | null,
): CameraSensitivitySettings {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return { ...DEFAULT_CAMERA_SENSITIVITY };
  try {
    const raw = target.getItem(CAMERA_SENSITIVITY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CAMERA_SENSITIVITY };
    const parsed = JSON.parse(raw) as Partial<CameraSensitivitySettings> | null;
    return normalizeCameraSensitivity(parsed);
  } catch {
    return { ...DEFAULT_CAMERA_SENSITIVITY };
  }
}

export function persistCameraSensitivityToStorage(
  settings: CameraSensitivitySettings,
  storage?: StorageLike | null,
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return;
  try {
    target.setItem(
      CAMERA_SENSITIVITY_STORAGE_KEY,
      JSON.stringify(normalizeCameraSensitivity(settings)),
    );
  } catch {
    // Ignore storage quota or private-mode access errors cleanly
  }
}

type CameraSensitivityListener = (settings: CameraSensitivitySettings) => void;

let currentSettings: CameraSensitivitySettings = loadCameraSensitivityFromStorage();
const listeners = new Set<CameraSensitivityListener>();

export function getCameraSensitivity(): CameraSensitivitySettings {
  return currentSettings;
}

export function setCameraSensitivity(
  updater:
    | Partial<CameraSensitivitySettings>
    | ((prev: CameraSensitivitySettings) => Partial<CameraSensitivitySettings>),
): CameraSensitivitySettings {
  const patch = typeof updater === 'function' ? updater(currentSettings) : updater;
  const next = normalizeCameraSensitivity({ ...currentSettings, ...patch });
  if (
    next.movePct === currentSettings.movePct &&
    next.zoomPct === currentSettings.zoomPct
  ) {
    return currentSettings;
  }
  currentSettings = next;
  persistCameraSensitivityToStorage(currentSettings);
  for (const listener of listeners) {
    listener(currentSettings);
  }
  return currentSettings;
}

export function resetCameraSensitivity(): CameraSensitivitySettings {
  return setCameraSensitivity({ ...DEFAULT_CAMERA_SENSITIVITY });
}

export function subscribeCameraSensitivity(
  listener: CameraSensitivityListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
