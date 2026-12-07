import React from 'react';
import { Camera, ChevronDown, ChevronUp } from 'lucide-react';

export interface UnifiedControlDockProps {
  /** Primary Arabic workspace title shown in the unified header strip */
  title: string;
  /** Leading icon matching the workspace domain */
  icon: React.ReactNode;
  /** Tailwind text color class for the title & icon accent (e.g. 'text-amber-300') */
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
  /** Dock controls body rendered when expanded */
  children: React.ReactNode;
}

/**
 * Samsung One UI 8 inspired floating glass bottom engineering console shared by all 7 workspaces.
 * Distinctly elevated above the WebGL canvas with frosted depth, specular rim, and clean tray hierarchy.
 */
export const UnifiedControlDock: React.FC<UnifiedControlDockProps> = ({
  title,
  icon,
  accentClass = 'text-amber-300',
  telemetry,
  alertBanner,
  collapsed,
  onToggleCollapsed,
  shortcutHint,
  positionClass = 'inset-x-3 lg:inset-x-5',
  dockTestId,
  toggleTestId,
  children,
}) => {
  return (
    <>
      {/* Subtle bottom vignette separating floating dock from WebGL scene floor */}
      <div
        aria-hidden="true"
        className="fixed bottom-0 inset-x-0 h-24 z-10 pointer-events-none bg-gradient-to-t from-[#05080f]/80 via-[#05080f]/25 to-transparent"
      />

      <div
        data-testid={dockTestId}
        className={`fixed bottom-3.5 ${positionClass} z-20 pointer-events-none flex justify-center transition-all duration-200`}
      >
        <div
          className={`pointer-events-auto oneui-dock-shell w-full max-w-[1320px] overflow-hidden transition-all duration-200 ${
            collapsed ? 'rounded-full' : 'rounded-[28px]'
          }`}
        >
          {/* Unified Dock Header + Quiet Tabular Telemetry + Capsule Collapse Button */}
          <div
            className={`px-4 py-2 flex items-center justify-between gap-3 ${
              !collapsed ? 'border-b border-white/[0.08] bg-white/[0.025]' : ''
            }`}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
              <div className="inline-flex items-center gap-2 shrink-0">
                <span
                  className={`w-7 h-7 rounded-full bg-white/[0.08] border border-white/[0.1] inline-flex items-center justify-center shrink-0 ${accentClass}`}
                >
                  {icon}
                </span>
                <span className="text-xs font-bold text-slate-100 whitespace-nowrap">
                  {title}
                </span>
              </div>

              {telemetry && (
                <>
                  <span
                    aria-hidden="true"
                    className="hidden sm:inline-block w-px h-4 bg-white/[0.14] shrink-0"
                  />
                  <div className="flex items-center gap-2.5 text-[11px] text-slate-300 min-w-0 overflow-x-auto no-scrollbar">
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
              aria-label={collapsed ? 'توسيع شريط التحكم' : 'طي شريط التحكم'}
              title={
                shortcutHint
                  ? `طي / توسيع الشريط (${shortcutHint})`
                  : 'طي / توسيع الشريط'
              }
              className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-white/[0.08] hover:bg-white/[0.16] active:scale-[0.97] border border-white/[0.1] text-[11px] font-semibold text-slate-200 hover:text-white shrink-0 cursor-pointer transition-all duration-150 whitespace-nowrap"
            >
              {collapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-amber-300" />
                  <span>توسيع{shortcutHint ? ` (${shortcutHint})` : ''}</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
                  <span>طي{shortcutHint ? ` (${shortcutHint})` : ''}</span>
                </>
              )}
            </button>
          </div>

          {/* Expanded Modular Section Trays */}
          {!collapsed && (
            <div className="p-2.5 sm:p-3 space-y-2.5">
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
 * Ensures uniform button height, clear section boundaries, and consistent
 * Camera / Cutaway / Simulation semantics across all 7 3D workspaces.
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
  accentClass = 'text-slate-300',
  className = '',
  children,
}) => (
  <section
    aria-label={label}
    className={`oneui-section-tray rounded-[20px] px-2.5 py-2 flex flex-col gap-1.5 min-w-0 ${className}`}
  >
    <div className="flex items-center gap-1.5 px-1 text-[10.5px] font-bold text-slate-400 tracking-wide whitespace-nowrap">
      {icon && <span className={`shrink-0 ${accentClass}`}>{icon}</span>}
      <span>{label}</span>
    </div>
    <div className="flex flex-wrap items-center gap-1.5">{children}</div>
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
    'bg-white/[0.075] hover:bg-white/[0.14] border-white/[0.1] text-slate-200 hover:text-white',
  primary:
    'oneui-active-capsule border-transparent hover:brightness-95 font-bold',
  active:
    'bg-sky-500/24 hover:bg-sky-500/32 border-sky-400/65 text-sky-100 shadow-[0_2px_10px_-2px_rgba(56,189,248,0.35)]',
  success:
    'bg-emerald-500/24 hover:bg-emerald-500/32 border-emerald-400/65 text-emerald-100 shadow-[0_2px_10px_-2px_rgba(16,185,129,0.35)]',
  cutaway:
    'bg-amber-500/24 hover:bg-amber-500/32 border-amber-400/70 text-amber-100 shadow-[0_2px_10px_-2px_rgba(245,158,11,0.32)]',
  danger:
    'bg-rose-500/26 hover:bg-rose-500/36 border-rose-400/70 text-rose-100 shadow-[0_2px_10px_-2px_rgba(244,63,94,0.35)]',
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
      className={`inline-flex items-center justify-center gap-1.5 h-8 rounded-full border text-[11.5px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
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
  accentClass?: string;
  className?: string;
}

/**
 * Standardized Camera Angle Rail shared across all 7 3D workspaces.
 */
export function DockCameraRail<T extends string>({
  options,
  activeId,
  onSelect,
  label = 'زوايا الكاميرا',
  accentClass = 'text-sky-300',
  className = '',
}: DockCameraRailProps<T>) {
  return (
    <DockSection
      label={label}
      icon={<Camera className="w-3.5 h-3.5" />}
      accentClass={accentClass}
      className={className}
    >
      <div
        role="group"
        aria-label={label}
        className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5 flex-wrap max-w-full"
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
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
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
