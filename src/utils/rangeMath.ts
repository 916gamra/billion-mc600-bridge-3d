/**
 * Pure normalized range math for Samsung One UI 8 thumb-center-compensated sliders.
 * Ensures the active fill stop and tick markers align with the exact center of the
 * 20px thumb regardless of min/max domain or out-of-range inputs.
 */

export const ONEUI_SLIDER_THUMB_PX = 20;

export function computeRangeRatio(
  value: number,
  min: number,
  max: number,
): number {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return 0;
  }
  if (!Number.isFinite(value)) {
    return 0;
  }
  const raw = (value - min) / (max - min);
  if (raw <= 0) return 0;
  if (raw >= 1) return 1;
  return raw;
}

export function computeThumbCenterLeftCss(ratio: number): string {
  const clamped = Number.isFinite(ratio)
    ? Math.max(0, Math.min(1, ratio))
    : 0;
  const halfThumb = ONEUI_SLIDER_THUMB_PX / 2;
  return `calc(${halfThumb}px + (100% - ${ONEUI_SLIDER_THUMB_PX}px) * ${clamped})`;
}
