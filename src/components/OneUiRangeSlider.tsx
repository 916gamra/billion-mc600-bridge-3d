import React from 'react';
import { computeRangeRatio, computeThumbCenterLeftCss } from '../utils/rangeMath';

export type OneUiSliderReadoutTone = 'neutral' | 'ok' | 'warn' | 'danger';

export interface OneUiSliderTick {
  value: number;
  label: string;
}

export interface OneUiRangeSliderProps {
  id?: string;
  testId?: string;
  label: string;
  ariaLabel?: string;
  icon?: React.ReactNode;
  readout: string;
  readoutTone?: OneUiSliderReadoutTone;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  ticks?: readonly OneUiSliderTick[];
  /** Compact variant sits cleanly inside bottom control dock trays */
  compact?: boolean;
  className?: string;
}

const READOUT_TONE_CLASSES: Record<OneUiSliderReadoutTone, string> = {
  neutral:
    'bg-slate-900/[0.07] text-slate-900 border-slate-900/[0.09] dark:bg-white/[0.09] dark:text-slate-100 dark:border-white/[0.11]',
  ok: 'bg-emerald-500/12 text-emerald-800 border-emerald-600/25 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-400/35',
  warn: 'bg-amber-500/14 text-amber-900 border-amber-600/30 dark:bg-amber-500/22 dark:text-amber-200 dark:border-amber-400/40',
  danger:
    'bg-rose-500/15 text-rose-800 border-rose-600/35 dark:bg-rose-500/24 dark:text-rose-200 dark:border-rose-400/45',
};

/**
 * Shared Samsung One UI 8 Mature Neutral-Gray Range Slider.
 * Uses thumb-center-compensated CSS fill stops (--range-ratio) and LTR track direction
 * so percentages, values, and tick markers remain geometrically exact across all widths.
 */
export const OneUiRangeSlider: React.FC<OneUiRangeSliderProps> = ({
  id,
  testId,
  label,
  ariaLabel,
  icon,
  readout,
  readoutTone = 'neutral',
  min,
  max,
  step = 1,
  value,
  onChange,
  ticks,
  compact = false,
  className = '',
}) => {
  const ratio = computeRangeRatio(value, min, max);
  const sliderStyle = {
    '--range-ratio': String(ratio),
  } as React.CSSProperties;

  return (
    <div
      className={`min-w-0 w-full rounded-[16px] bg-slate-900/[0.03] border border-slate-900/[0.07] dark:bg-white/[0.035] dark:border-white/[0.075] ${
        compact ? 'px-2.5 py-1.5 space-y-1' : 'px-3 py-2 space-y-1.5'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <label
          htmlFor={id}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 min-w-0"
        >
          {icon && (
            <span className="shrink-0 text-slate-500 dark:text-slate-400">
              {icon}
            </span>
          )}
          <span className="truncate">{label}</span>
        </label>

        <span
          dir="ltr"
          className={`shrink-0 px-2 py-0.5 rounded-full border font-mono text-[10.5px] font-bold tabular-nums leading-tight ${READOUT_TONE_CLASSES[readoutTone]}`}
        >
          {readout}
        </span>
      </div>

      <div dir="ltr" className="w-full min-w-0">
        <input
          id={id}
          data-testid={testId}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={ariaLabel ?? label}
          onChange={(e) => onChange(Number(e.target.value))}
          style={sliderStyle}
          className="oneui-range-slider"
        />

        {ticks && ticks.length > 0 && (
          <div className="relative h-3.5 mt-0.5 select-none pointer-events-none">
            {ticks.map((tick, idx) => {
              const tickRatio = computeRangeRatio(tick.value, min, max);
              const isFirst = idx === 0 && tickRatio <= 0.02;
              const isLast = idx === ticks.length - 1 && tickRatio >= 0.98;
              const alignClass = isFirst
                ? 'left-0'
                : isLast
                  ? 'right-0'
                  : '-translate-x-1/2';
              const posStyle =
                isFirst || isLast
                  ? undefined
                  : { left: computeThumbCenterLeftCss(tickRatio) };
              return (
                <span
                  key={`${tick.value}-${tick.label}`}
                  style={posStyle}
                  className={`absolute top-0 text-[9.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap ${alignClass}`}
                >
                  {tick.label}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
