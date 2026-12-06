import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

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
  /** Optional horizontal positioning class override (e.g. when a side drawer shifts the dock) */
  positionClass?: string;
  /** Optional data-testid on the dock wrapper */
  dockTestId?: string;
  /** Optional data-testid on the collapse/expand toggle button */
  toggleTestId?: string;
  /** Dock controls body rendered when expanded */
  children: React.ReactNode;
}

/**
 * Unified bottom engineering control dock shared by all 7 workspaces of BILLION H 485/140.
 * Uses a solid dark industrial slate surface (no backdrop-filter over WebGL) and keeps a
 * single-line header + telemetry bar visible even when collapsed for zero-clutter viewport focus.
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
  positionClass = 'inset-x-3',
  dockTestId,
  toggleTestId,
  children,
}) => {
  return (
    <div
      data-testid={dockTestId}
      className={`fixed bottom-3 ${positionClass} z-20 pointer-events-none flex justify-center transition-all`}
    >
      <div className="pointer-events-auto w-full max-w-[1220px] rounded-xl bg-[#0f1622]/96 border border-slate-700/85 shadow-2xl overflow-hidden">
        {/* Unified Top Header + Live Telemetry + Collapse/Expand Strip */}
        <div
          className={`px-3.5 py-1.5 bg-[#131d2c] flex flex-wrap items-center justify-between gap-2.5 ${
            !collapsed ? 'border-b border-slate-800/90' : ''
          }`}
        >
          <div className="flex items-center gap-3 min-w-0 flex-1 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold shrink-0 ${accentClass}`}
            >
              {icon}
              <span>{title}</span>
            </span>

            {telemetry && (
              <div className="flex items-center gap-2 text-[11px] min-w-0 flex-wrap">
                {telemetry}
              </div>
            )}
          </div>

          <button
            type="button"
            data-testid={toggleTestId}
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'توسيع شريط التحكم' : 'طي شريط التحكم'}
            title={shortcutHint ? `طي / توسيع الشريط (${shortcutHint})` : 'طي / توسيع الشريط'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#192434] hover:bg-[#233247] border border-slate-700/85 text-[11px] font-medium text-slate-200 hover:text-white shrink-0 cursor-pointer transition-colors whitespace-nowrap"
          >
            {collapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                <span>توسيع{shortcutHint ? ` (${shortcutHint})` : ''}</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                <span>طي{shortcutHint ? ` (${shortcutHint})` : ''}</span>
              </>
            )}
          </button>
        </div>

        {/* Collapsible Body */}
        {!collapsed && (
          <div className="p-2.5 space-y-2">
            {alertBanner}
            {children}
          </div>
        )}
      </div>
    </div>
  );
};
