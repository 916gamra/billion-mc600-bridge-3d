import React from 'react';
import { X } from 'lucide-react';
import type { AppLocale } from '../utils/workspaceLocales';

export interface InspectorTabDef {
  id: string;
  label: string;
  count?: number;
  testId?: string;
}

export interface InspectorDrawerShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  iconToneClass?: string;
  tabs?: readonly InspectorTabDef[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  widthClass?: string;
  testId?: string;
  ariaLabel: string;
  locale?: AppLocale;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Unified Samsung One UI 8 frosted glass side inspector drawer shared across all workspaces.
 * Supports both crisp One UI 8 Light glass and Dark glass modes with preserved geometry.
 */
export const InspectorDrawerShell: React.FC<InspectorDrawerShellProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  iconToneClass = 'bg-sky-500/12 text-sky-700 border-sky-500/25 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25',
  tabs,
  activeTab,
  onTabChange,
  widthClass = 'w-[412px]',
  testId,
  ariaLabel,
  locale = 'ar',
  footer,
  children,
}) => {
  if (!open) return null;
  const isAr = locale === 'ar';

  return (
    <aside
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={ariaLabel}
      data-testid={testId}
      className={`fixed top-[78px] left-4 bottom-4 z-20 ${widthClass} max-w-[calc(100vw-2rem)] flex flex-col oneui-floating-drawer rounded-[28px] overflow-hidden text-slate-900 dark:text-slate-100`}
    >
      {/* Soft Frosted Header */}
      <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-3 border-b border-slate-900/[0.08] bg-slate-900/[0.02] dark:border-white/[0.07] dark:bg-white/[0.025] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-2xl border flex items-center justify-center shrink-0 ${iconToneClass}`}
            aria-hidden="true"
          >
            {icon}
          </div>
          <div className="min-w-0">
            <h2 className="text-[13.5px] font-bold text-slate-900 dark:text-slate-50 truncate leading-snug">
              {title}
            </h2>
            {subtitle && (
              <p
                className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5"
                dir="ltr"
              >
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? `إغلاق ${title}` : `Fermer ${title}`}
          className="w-8 h-8 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] border border-slate-900/[0.1] text-slate-600 hover:text-slate-950 dark:bg-white/[0.07] dark:hover:bg-white/[0.15] dark:border-white/[0.1] dark:text-slate-300 dark:hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Unified One UI 8 Capsule Segmented Tab Track */}
      {tabs && tabs.length > 0 && onTabChange && (
        <div className="px-3.5 pt-2.5 pb-2 border-b border-slate-900/[0.07] bg-slate-900/[0.025] dark:border-white/[0.06] dark:bg-black/[0.14] shrink-0">
          <div
            role="tablist"
            aria-label={isAr ? `أقسام ${title}` : `Sections ${title}`}
            className="oneui-capsule-track rounded-full p-1 flex items-center gap-1"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              const compactTabs = tabs.length >= 5;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={tab.testId}
                  onClick={() => onTabChange(tab.id)}
                  className={`${compactTabs ? 'flex-auto px-2' : 'flex-1 min-w-0 px-2'} h-8 rounded-full inline-flex items-center justify-center gap-1 text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap tabular-nums ${
                    isActive
                      ? 'oneui-active-capsule'
                      : 'text-slate-600 hover:text-slate-950 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.07]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && (
                    <span
                      className={`text-[10px] font-mono ${
                        isActive ? 'text-slate-600' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      ({tab.count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto tech-scroll p-4 space-y-3.5 text-xs">
        {children}
      </div>

      {/* Optional Soft Footer */}
      {footer && (
        <div className="px-4 py-2.5 border-t border-slate-900/[0.08] bg-slate-900/[0.02] dark:border-white/[0.07] dark:bg-white/[0.025] shrink-0">
          {footer}
        </div>
      )}
    </aside>
  );
};

export interface InspectorSectionProps {
  title?: string;
  meta?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  tone?: 'neutral' | 'amber' | 'rose' | 'emerald' | 'sky' | 'cyan';
  testId?: string;
  children: React.ReactNode;
}

const SECTION_TONE_CLASSES: Record<NonNullable<InspectorSectionProps['tone']>, string> = {
  neutral: 'oneui-soft-card',
  amber: 'bg-amber-50/90 border border-amber-500/30 dark:bg-amber-500/[0.075] dark:border-amber-400/25',
  rose: 'bg-rose-50/90 border border-rose-500/30 dark:bg-rose-500/[0.08] dark:border-rose-400/28',
  emerald: 'bg-emerald-50/90 border border-emerald-500/30 dark:bg-emerald-500/[0.075] dark:border-emerald-400/25',
  sky: 'bg-sky-50/90 border border-sky-500/30 dark:bg-sky-500/[0.075] dark:border-sky-400/25',
  cyan: 'bg-cyan-50/90 border border-cyan-500/30 dark:bg-cyan-500/[0.075] dark:border-cyan-400/25',
};

export const InspectorSection: React.FC<InspectorSectionProps> = ({
  title,
  meta,
  icon,
  action,
  tone = 'neutral',
  testId,
  children,
}) => (
  <section
    data-testid={testId}
    className={`rounded-[22px] p-3.5 space-y-2.5 ${SECTION_TONE_CLASSES[tone]}`}
  >
    {(title || action) && (
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {icon}
          {title && (
            <h3 className="text-[11.5px] font-bold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h3>
          )}
          {meta && (
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0" dir="ltr">
              {meta}
            </span>
          )}
        </div>
        {action}
      </div>
    )}
    {children}
  </section>
);

export interface InspectorMetricCellProps {
  label: string;
  value: React.ReactNode;
  valueClass?: string;
  ltr?: boolean;
}

export const InspectorMetricCell: React.FC<InspectorMetricCellProps> = ({
  label,
  value,
  valueClass = 'text-slate-900 dark:text-slate-50',
  ltr = true,
}) => (
  <div className="rounded-2xl bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-black/[0.26] dark:border-white/[0.07] px-3 py-2.5">
    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{label}</div>
    <div
      className={`text-[13px] font-bold font-mono tabular-nums mt-0.5 truncate ${valueClass}`}
      dir={ltr ? 'ltr' : undefined}
    >
      {value}
    </div>
  </div>
);
