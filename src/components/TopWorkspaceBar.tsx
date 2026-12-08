import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cog,
  Cpu,
  Disc3,
  Droplets,
  Flame,
  Gauge,
  GitBranch,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  Thermometer,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAControls';
import { BillionBrandIcon } from './BillionBrandIcon';
import { UiTheme } from '../utils/uiTheme';

export type WorkspaceMode =
  | 'ARMOIRE'
  | 'MACHINE'
  | 'LUBE_PUMP'
  | 'RADIAL_MOTOR'
  | 'BAKELITE_SCREW'
  | 'HYDRAULIC_CENTRAL'
  | 'DISTRIBUTOR'
  | 'OIL_THERMOREGULATOR';

export interface TopBarSearchItem {
  key: string;
  label: string;
  sublabel: string;
}

interface WorkspaceTabDef {
  id: WorkspaceMode;
  testId: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  activeIconColor: string;
  inactiveIconColor: string;
  inspectorTestId: string;
  inspectorLabel: string;
  inspectorAccent: string;
}

const WORKSPACE_TABS: readonly WorkspaceTabDef[] = [
  {
    id: 'ARMOIRE',
    testId: 'workspace-tab-armoire',
    label: 'الخزانة 3D',
    icon: Cpu,
    activeIconColor: 'text-amber-600',
    inactiveIconColor: 'text-amber-600/85 dark:text-amber-300/80',
    inspectorTestId: 'toggle-inspector-btn',
    inspectorLabel: 'المفتش و I/O',
    inspectorAccent: 'text-amber-600 dark:text-amber-300',
  },
  {
    id: 'MACHINE',
    testId: 'workspace-tab-machine',
    label: 'الآلة 3D',
    icon: Cog,
    activeIconColor: 'text-rose-600',
    inactiveIconColor: 'text-rose-600/85 dark:text-rose-300/80',
    inspectorTestId: 'toggle-machine-inspector-btn',
    inspectorLabel: 'أجزاء الآلة',
    inspectorAccent: 'text-rose-600 dark:text-rose-300',
  },
  {
    id: 'LUBE_PUMP',
    testId: 'workspace-tab-lube-pump',
    label: 'مضخة التشحيم',
    icon: Droplets,
    activeIconColor: 'text-emerald-600',
    inactiveIconColor: 'text-emerald-600/85 dark:text-emerald-300/80',
    inspectorTestId: 'toggle-lube-inspector-btn',
    inspectorLabel: 'المضخة والصور',
    inspectorAccent: 'text-emerald-600 dark:text-emerald-300',
  },
  {
    id: 'RADIAL_MOTOR',
    testId: 'workspace-tab-radial-motor',
    label: 'محرك الفيس',
    icon: Disc3,
    activeIconColor: 'text-sky-600',
    inactiveIconColor: 'text-sky-600/85 dark:text-sky-300/80',
    inspectorTestId: 'toggle-radial-motor-inspector-btn',
    inspectorLabel: 'المحرك والقياسات',
    inspectorAccent: 'text-sky-600 dark:text-sky-300',
  },
  {
    id: 'BAKELITE_SCREW',
    testId: 'workspace-tab-bakelite-screw',
    label: 'لولب الحقن',
    icon: Flame,
    activeIconColor: 'text-orange-600',
    inactiveIconColor: 'text-orange-600/85 dark:text-orange-300/80',
    inspectorTestId: 'toggle-screw-inspector-btn',
    inspectorLabel: 'اللولب والكلابيط',
    inspectorAccent: 'text-orange-600 dark:text-orange-300',
  },
  {
    id: 'HYDRAULIC_CENTRAL',
    testId: 'workspace-tab-hydraulic-central',
    label: 'المضخة والآزوت',
    icon: Gauge,
    activeIconColor: 'text-blue-600',
    inactiveIconColor: 'text-blue-600/85 dark:text-blue-300/80',
    inspectorTestId: 'toggle-hydraulic-central-inspector-btn',
    inspectorLabel: 'المركزية والآزوت',
    inspectorAccent: 'text-blue-600 dark:text-blue-300',
  },
  {
    id: 'DISTRIBUTOR',
    testId: 'workspace-tab-distributor',
    label: 'الموزعات 4/3',
    icon: GitBranch,
    activeIconColor: 'text-cyan-700',
    inactiveIconColor: 'text-cyan-700/85 dark:text-cyan-300/80',
    inspectorTestId: 'toggle-distributor-inspector-btn',
    inspectorLabel: 'المفتش والصور',
    inspectorAccent: 'text-cyan-700 dark:text-cyan-300',
  },
  {
    id: 'OIL_THERMOREGULATOR',
    testId: 'workspace-tab-oil-thermoregulator',
    label: 'مسخن الزيت',
    icon: Thermometer,
    activeIconColor: 'text-orange-600',
    inactiveIconColor: 'text-orange-600/85 dark:text-orange-300/80',
    inspectorTestId: 'toggle-oil-thermo-inspector-btn',
    inspectorLabel: 'المكونات والقياسات',
    inspectorAccent: 'text-orange-600 dark:text-orange-300',
  },
];

export interface TopWorkspaceBarProps {
  activeWorkspace: WorkspaceMode;
  onSelectWorkspace: (ws: WorkspaceMode) => void;
  uiTheme: UiTheme;
  onToggleTheme: () => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  // Armoire-only search & active trace/fault actions
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  searchResults: TopBarSearchItem[];
  onSelectSearchItem: (key: string) => void;
  activeFaultCode?: string | null;
  onClearFault?: () => void;
  tracedCount?: number;
  onClearTrace?: () => void;
}

/**
 * Samsung One UI 8 inspired floating capsule top navigation bar.
 * Supports both crisp frosted Light mode and deep Dark glass mode while preserving exact geometry.
 */
export const TopWorkspaceBar: React.FC<TopWorkspaceBarProps> = ({
  activeWorkspace,
  onSelectWorkspace,
  uiTheme,
  onToggleTheme,
  inspectorOpen,
  onToggleInspector,
  searchQuery,
  onSearchQueryChange,
  searchResults,
  onSelectSearchItem,
  activeFaultCode,
  onClearFault,
  tracedCount = 0,
  onClearTrace,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const activeMeta =
    WORKSPACE_TABS.find((t) => t.id === activeWorkspace) ?? WORKSPACE_TABS[0];

  useEffect(() => {
    if (activeWorkspace !== 'ARMOIRE') {
      setSearchOpen(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    searchInputRef.current?.focus();
    const onOutsideClick = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('mousedown', onOutsideClick);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutsideClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [searchOpen]);

  return (
    <>
      {/* Subtle top ambient vignette separating UI layer from bright 3D geometry */}
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 h-20 z-20 pointer-events-none bg-gradient-to-b from-[#06090f]/28 via-[#06090f]/8 to-transparent dark:from-[#06090f]/75 dark:via-[#06090f]/25"
      />

      <header
        data-testid="floating-top-bar"
        className="fixed top-3 inset-x-3 lg:inset-x-5 z-30 pointer-events-none flex justify-center"
      >
        <div className="pointer-events-auto oneui-floating-bar w-full max-w-[1440px] h-[56px] rounded-full px-2 xl:px-2.5 flex items-center justify-between gap-2">
          {/* Zone 1: Sculpted 3D BILLION Brand Emblem & Wordmark */}
          <div className="flex items-center gap-2 pl-1 pr-1 xl:pr-2 shrink-0">
            <BillionBrandIcon
              data-testid="topbar-brand-icon"
              variant="squircle"
              className="w-8 h-8 xl:w-9 xl:h-9 shrink-0 drop-shadow-[0_3px_10px_rgba(15,23,42,0.28)] dark:drop-shadow-[0_3px_10px_rgba(0,0,0,0.5)]"
            />
            <div className="flex flex-col leading-none">
              <h1
                className="text-[11.5px] xl:text-[13px] font-bold text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 font-mono tracking-tight"
                dir="ltr"
              >
                BILLION{' '}
                <span className="text-rose-600 dark:text-rose-400 font-semibold hidden xl:inline">
                  3D
                </span>
              </h1>
              <span
                className="hidden 2xl:block text-[9.5px] font-mono text-slate-500 dark:text-slate-400 tracking-wide mt-0.5"
                dir="ltr"
              >
                H 485/140 · MC600AM
              </span>
            </div>
          </div>

          {/* Zone 2: Uniform One UI 8 Capsule Workspace Tabs */}
          <nav
            aria-label="التبديل بين مساحات العمل ثلاثية الأبعاد"
            className="oneui-capsule-track flex-1 min-w-0 max-w-[1040px] rounded-full p-1 flex items-center gap-0.5 xl:gap-1 overflow-x-auto no-scrollbar"
          >
            {WORKSPACE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeWorkspace === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={tab.testId}
                  aria-pressed={isActive}
                  onClick={() => onSelectWorkspace(tab.id)}
                  className={`flex-1 min-w-fit h-9 px-2 xl:px-3 2xl:px-3.5 rounded-full inline-flex items-center justify-center gap-1.5 text-[11px] xl:text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/70 ${
                    isActive
                      ? 'oneui-active-capsule'
                      : 'text-slate-600 hover:text-slate-950 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.08] active:scale-[0.98]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? tab.activeIconColor : tab.inactiveIconColor
                    }`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Unified Action Capsules (Search + Trace/Fault + Theme + PWA + Inspector) */}
          <div className="flex items-center gap-1.5 shrink-0">
            {activeWorkspace === 'ARMOIRE' && (
              <div ref={searchContainerRef} className="relative">
                <button
                  type="button"
                  data-testid="armoire-search-toggle"
                  onClick={() => setSearchOpen((v) => !v)}
                  aria-expanded={searchOpen}
                  aria-label="بحث عن سلك أو نقطة إدخال/إخراج"
                  title="بحث عن سلك أو نقطة I/O"
                  className={`h-9 w-9 xl:w-auto xl:px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold border transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    searchOpen || searchQuery
                      ? 'bg-amber-500/18 border-amber-500/45 text-amber-900 dark:bg-amber-400/20 dark:border-amber-400/60 dark:text-amber-200'
                      : 'bg-slate-900/[0.055] hover:bg-slate-900/[0.11] border-slate-900/[0.1] text-slate-700 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] dark:border-white/[0.12] dark:text-slate-200'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden 2xl:inline">بحث I/O</span>
                </button>

                {searchOpen && (
                  <div className="absolute top-[calc(100%+10px)] left-0 w-[320px] sm:w-[360px] oneui-floating-drawer rounded-3xl p-3 z-40">
                    <div className="relative">
                      <label htmlFor="io-search-input" className="sr-only">
                        بحث عن سلك أو نقطة إدخال/إخراج
                      </label>
                      <Search
                        className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        ref={searchInputRef}
                        id="io-search-input"
                        type="text"
                        value={searchQuery}
                        onChange={(e) => onSearchQueryChange(e.target.value)}
                        placeholder="ابحث عن LRS-350، KM1، X05، YV02، CAN..."
                        className="w-full h-10 pr-10 pl-9 rounded-full bg-slate-900/[0.055] border border-slate-900/[0.12] text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/75 dark:bg-black/45 dark:border-white/[0.12] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-amber-400/75"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => onSearchQueryChange('')}
                          aria-label="مسح البحث"
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {searchResults.length > 0 && (
                      <div
                        role="listbox"
                        aria-label="نتائج البحث"
                        className="mt-2.5 max-h-[260px] overflow-y-auto tech-scroll rounded-2xl bg-white/80 border border-slate-900/[0.08] divide-y divide-slate-900/[0.06] dark:bg-black/35 dark:border-white/[0.08] dark:divide-white/[0.06]"
                      >
                        {searchResults.map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            role="option"
                            onClick={() => {
                              onSelectSearchItem(item.key);
                              setSearchOpen(false);
                            }}
                            className="w-full text-right px-3.5 py-2.5 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          >
                            <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                              {item.label}
                            </span>
                            <span
                              className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 font-mono"
                              dir="ltr"
                            >
                              {item.sublabel}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeWorkspace === 'ARMOIRE' &&
              (activeFaultCode && onClearFault ? (
                <button
                  type="button"
                  onClick={onClearFault}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-rose-500/15 hover:bg-rose-500/22 border border-rose-500/45 text-xs font-semibold text-rose-900 dark:bg-rose-500/25 dark:hover:bg-rose-500/35 dark:border-rose-400/60 dark:text-rose-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>إنهاء {activeFaultCode}</span>
                </button>
              ) : (
                tracedCount > 0 &&
                onClearTrace && (
                  <button
                    type="button"
                    onClick={onClearTrace}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-amber-500/16 hover:bg-amber-500/24 border border-amber-500/45 text-xs font-semibold text-amber-950 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 dark:border-amber-400/60 dark:text-amber-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    <span>تتبع ({tracedCount})</span>
                  </button>
                )
              ))}

            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={onToggleTheme}
              aria-pressed={uiTheme === 'light'}
              aria-label={
                uiTheme === 'light'
                  ? 'التبديل إلى الوضع الداكن (One UI 8 Dark)'
                  : 'التبديل إلى الوضع الفاتح (One UI 8 Light)'
              }
              title={uiTheme === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح (Light)'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-slate-900/[0.055] hover:bg-slate-900/[0.11] active:scale-[0.97] border border-slate-900/[0.1] text-slate-700 hover:text-slate-950 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] dark:border-white/[0.12] dark:text-amber-200 dark:hover:text-white transition-all duration-150 cursor-pointer shrink-0"
            >
              {uiTheme === 'light' ? (
                <Moon className="w-4 h-4 text-slate-700" />
              ) : (
                <Sun className="w-4 h-4 text-amber-300" />
              )}
            </button>

            <PWAInstallButton />

            <button
              type="button"
              data-testid={activeMeta.inspectorTestId}
              onClick={onToggleInspector}
              aria-expanded={inspectorOpen}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.98] ${
                inspectorOpen
                  ? 'oneui-primary-cta'
                  : 'bg-slate-900/[0.06] hover:bg-slate-900/[0.12] border border-slate-900/[0.11] text-slate-900 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] dark:border-white/[0.14] dark:text-slate-50'
              }`}
            >
              {inspectorOpen ? (
                <PanelLeftClose className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <PanelLeftOpen className={`w-3.5 h-3.5 shrink-0 ${activeMeta.inspectorAccent}`} />
              )}
              <span>{inspectorOpen ? 'إخفاء المفتش' : activeMeta.inspectorLabel}</span>
            </button>
          </div>
        </div>
      </header>
    </>
  );
};
