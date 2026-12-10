import React from 'react';
import { Camera, ChevronDown, ChevronUp } from 'lucide-react';
import type { AppLocale } from '../utils/workspaceLocales';

export interface UnifiedControlDockProps {
  /** Primary workspace title shown in the unified header strip */
  title: string;
  /** Leading icon matching the workspace domain */
  icon: React.ReactNode;
  /** Tailwind text color class for the title & icon accent (e.g. 'text-amber-600 dark:text-amber-300') */
  accentClass?: string;
  /** Compact live telemetry strip rendered inline in the unified header bar */
  telemetry?: React.ReactNode;
  /** Optional safety/interlock alert banner displayed at the top of the expanded body */
  alertBanner?: React.ReactNode;
  /** Whether the dock body is currently collapsed to its single-line header bar */
  collapsed: boolean;
  /** Handler toggling collapsed state */
  onToggleCollapsed: () => void;
  /** Optional keyboard shortcut hint displayed inside the toggle button (e.g. 'H') */
  shortcutHint?: string;
  /** Optional horizontal positioning class override */
  positionClass?: string;
  /** Optional data-testid on the dock wrapper */
  dockTestId?: string;
  /** Optional data-testid on the collapse/expand toggle button */
  toggleTestId?: string;
  /** Active display locale ('ar' | 'fr') */
  locale?: AppLocale;
  /** Dock controls body rendered when expanded */
  children: React.ReactNode;
}

/**
 * Samsung One UI 8 inspired floating glass bottom engineering console shared by all workspaces.
 * Supports both crisp frosted One UI 8 Light mode and Dark glass mode with identical layout geometry.
 */
export const UnifiedControlDock: React.FC<UnifiedControlDockProps> = ({
  title,
  icon,
  accentClass = 'text-amber-600 dark:text-amber-300',
  telemetry,
  alertBanner,
  collapsed,
  onToggleCollapsed,
  shortcutHint,
  positionClass = 'inset-x-3 lg:inset-x-5',
  dockTestId,
  toggleTestId,
  locale = 'ar',
  children,
}) => {
  const isAr = locale === 'ar';
  return (
    <>
      {/* Subtle bottom vignette separating floating dock from WebGL scene floor */}
      <div
        aria-hidden="true"
        className="fixed bottom-0 inset-x-0 h-24 z-10 pointer-events-none bg-gradient-to-t from-[#05080f]/35 via-[#05080f]/10 to-transparent dark:from-[#05080f]/80 dark:via-[#05080f]/25"
      />

      <div
        data-testid={dockTestId}
        dir={isAr ? 'rtl' : 'ltr'}
        className={`fixed bottom-3.5 ${positionClass} z-20 pointer-events-none flex justify-center transition-all duration-200`}
      >
        <div
          className={`pointer-events-auto oneui-dock-shell w-full max-w-[1320px] overflow-hidden transition-all duration-200 ${
            collapsed ? 'rounded-full' : 'rounded-[28px]'
          }`}
        >
          {/* Unified Dock Header + Quiet Tabular Telemetry + Capsule Collapse Button */}
          <div
            className={`px-3.5 sm:px-4 py-2 flex items-center justify-between gap-2.5 sm:gap-3 ${
              !collapsed
                ? 'border-b border-slate-900/[0.08] bg-slate-900/[0.02] dark:border-white/[0.08] dark:bg-white/[0.025]'
                : ''
            }`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 overflow-hidden">
              <div className="inline-flex items-center gap-2 min-w-0 sm:shrink-0">
                <span
                  className={`w-7 h-7 rounded-full bg-slate-900/[0.06] border border-slate-900/[0.09] dark:bg-white/[0.08] dark:border-white/[0.1] inline-flex items-center justify-center shrink-0 ${accentClass}`}
                >
                  {icon}
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  {title}
                </span>
              </div>

              {telemetry && (
                <>
                  <span
                    aria-hidden="true"
                    className="hidden md:inline-block w-px h-4 bg-slate-900/[0.14] dark:bg-white/[0.14] shrink-0"
                  />
                  <div className="hidden md:flex items-center gap-2.5 text-[11px] text-slate-700 dark:text-slate-300 min-w-0 overflow-x-auto no-scrollbar">
                    {telemetry}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              data-testid={toggleTestId}
              onClick={onToggleCollapsed}
              aria-expanded={!collapsed}
              aria-label={
                isAr
                  ? collapsed
                    ? 'توسيع شريط التحكم'
                    : 'طي شريط التحكم'
                  : collapsed
                    ? 'Déplier le panneau'
                    : 'Réduire le panneau'
              }
              title={
                isAr
                  ? shortcutHint
                    ? `طي / توسيع الشريط (${shortcutHint})`
                    : 'طي / توسيع الشريط'
                  : shortcutHint
                    ? `Réduire / Déplier (${shortcutHint})`
                    : 'Réduire / Déplier'
              }
              className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] active:scale-[0.97] border border-slate-900/[0.1] text-[11px] font-semibold text-slate-700 hover:text-slate-950 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] dark:border-white/[0.1] dark:text-slate-200 dark:hover:text-white shrink-0 cursor-pointer transition-all duration-150 whitespace-nowrap"
            >
              {collapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                  <span>
                    {isAr ? 'توسيع' : 'Déplier'}
                    {shortcutHint ? ` (${shortcutHint})` : ''}
                  </span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                  <span>
                    {isAr ? 'طي' : 'Réduire'}
                    {shortcutHint ? ` (${shortcutHint})` : ''}
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Expanded Modular Section Trays */}
          {!collapsed && (
            <div className="p-2.5 sm:p-3 space-y-2 max-h-[46vh] sm:max-h-[54vh] xl:max-h-none overflow-y-auto tech-scroll">
              {telemetry && (
                <div className="md:hidden flex items-center gap-2 px-2.5 py-1.5 rounded-[14px] bg-slate-900/[0.035] border border-slate-900/[0.07] dark:bg-white/[0.04] dark:border-white/[0.07] text-[11px] text-slate-700 dark:text-slate-300 overflow-x-auto no-scrollbar">
                  {telemetry}
                </div>
              )}
              {alertBanner}
              {children}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

/* ============================================================================
 * REUSABLE ONE UI 8 MODULAR DOCK PRIMITIVES
 * ============================================================================ */

export interface DockSectionProps {
  /** Clear Arabic section header (e.g. 'التشغيل والمحاكاة', 'المقاطع والعرض', 'زوايا الكاميرا') */
  label: string;
  icon?: React.ReactNode;
  accentClass?: string;
  className?: string;
  children: React.ReactNode;
}

export const DockSection: React.FC<DockSectionProps> = ({
  label,
  icon,
  accentClass = 'text-slate-600 dark:text-slate-300',
  className = '',
  children,
}) => (
  <section
    aria-label={label}
    className={`oneui-section-tray rounded-[20px] px-2.5 py-2 flex flex-col gap-1.5 min-w-0 ${className}`}
  >
    <div className="flex items-center gap-1.5 px-1 text-[10.5px] font-bold text-slate-600 dark:text-slate-400 tracking-wide min-w-0">
      {icon && <span className={`shrink-0 ${accentClass}`}>{icon}</span>}
      <span className="truncate">{label}</span>
    </div>
    <div className="flex flex-wrap items-center gap-1.5 min-w-0 w-full">
      {children}
    </div>
  </section>
);

export type DockButtonVariant =
  | 'default'
  | 'primary'
  | 'active'
  | 'cutaway'
  | 'danger'
  | 'success';

export interface DockButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: DockButtonVariant;
  active?: boolean;
  iconOnly?: boolean;
}

const BUTTON_VARIANT_STYLES: Record<DockButtonVariant, string> = {
  default:
    'bg-white/85 hover:bg-white border-slate-900/[0.12] text-slate-800 hover:text-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:bg-white/[0.075] dark:hover:bg-white/[0.14] dark:border-white/[0.1] dark:text-slate-200 dark:hover:text-white dark:shadow-none',
  primary:
    'oneui-primary-cta border-transparent hover:brightness-95 font-bold',
  active:
    'bg-sky-500/15 hover:bg-sky-500/22 border-sky-600/35 text-sky-900 shadow-[0_2px_10px_-2px_rgba(14,165,233,0.2)] dark:bg-sky-500/24 dark:hover:bg-sky-500/32 dark:border-sky-400/65 dark:text-sky-100 dark:shadow-[0_2px_10px_-2px_rgba(56,189,248,0.35)]',
  success:
    'bg-emerald-500/15 hover:bg-emerald-500/22 border-emerald-600/35 text-emerald-900 shadow-[0_2px_10px_-2px_rgba(16,185,129,0.2)] dark:bg-emerald-500/24 dark:hover:bg-emerald-500/32 dark:border-emerald-400/65 dark:text-emerald-100 dark:shadow-[0_2px_10px_-2px_rgba(16,185,129,0.35)]',
  cutaway:
    'bg-amber-500/18 hover:bg-amber-500/25 border-amber-600/40 text-amber-950 shadow-[0_2px_10px_-2px_rgba(245,158,11,0.2)] dark:bg-amber-500/24 dark:hover:bg-amber-500/32 dark:border-amber-400/70 dark:text-amber-100 dark:shadow-[0_2px_10px_-2px_rgba(245,158,11,0.32)]',
  danger:
    'bg-rose-500/16 hover:bg-rose-500/24 border-rose-600/40 text-rose-900 shadow-[0_2px_10px_-2px_rgba(244,63,94,0.2)] dark:bg-rose-500/26 dark:hover:bg-rose-500/36 dark:border-rose-400/70 dark:text-rose-100 dark:shadow-[0_2px_10px_-2px_rgba(244,63,94,0.35)]',
};

export const DockButton: React.FC<DockButtonProps> = ({
  variant = 'default',
  active = false,
  iconOnly = false,
  className = '',
  children,
  ...rest
}) => {
  const resolvedVariant: DockButtonVariant =
    active && variant === 'default' ? 'active' : variant;
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 h-8 rounded-full border text-[11.5px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/70 ${
        iconOnly ? 'w-8 px-0' : 'px-3'
      } ${BUTTON_VARIANT_STYLES[resolvedVariant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export interface DockCameraOption<T extends string> {
  id: T;
  label: string;
  testId?: string;
}

export interface DockCameraRailProps<T extends string> {
  options: readonly DockCameraOption<T>[];
  activeId?: T | null;
  onSelect: (id: T) => void;
  label?: string;
  locale?: AppLocale;
  accentClass?: string;
  className?: string;
}

/**
 * Standardized Camera Angle Rail shared across all 3D workspaces.
 */
export function DockCameraRail<T extends string>({
  options,
  activeId,
  onSelect,
  label,
  locale = 'ar',
  accentClass = 'text-sky-600 dark:text-sky-300',
  className = '',
}: DockCameraRailProps<T>) {
  const resolvedLabel =
    label ?? (locale === 'fr' ? 'Vues Caméra' : 'زوايا الكاميرا');
  return (
    <DockSection
      label={resolvedLabel}
      icon={<Camera className="w-3.5 h-3.5" />}
      accentClass={accentClass}
      className={className}
    >
      <div
        role="group"
        aria-label={resolvedLabel}
        className="oneui-capsule-track rounded-[18px] p-1 inline-flex items-center gap-0.5 flex-wrap max-w-full"
      >
        {options.map((opt) => {
          const isActive = activeId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={opt.testId}
              aria-pressed={isActive}
              onClick={() => onSelect(opt.id)}
              className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'oneui-active-capsule'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.08]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </DockSection>
  );
}
