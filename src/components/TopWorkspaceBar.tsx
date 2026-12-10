import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Cable,
  Cog,
  Cpu,
  Disc3,
  Droplets,
  Flame,
  Gauge,
  GitBranch,
  Globe,
  Languages,
  Moon,
  Move,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Settings,
  Sun,
  Thermometer,
  X,
  ZoomIn,
} from 'lucide-react';
import { PWAInstallButton } from './PWAControls';
import { BillionBrandIcon } from './BillionBrandIcon';
import {
  CameraSensitivitySettings,
  DEFAULT_CAMERA_SENSITIVITY,
  MAX_SENSITIVITY_PCT,
  MIN_SENSITIVITY_PCT,
  computeSensitivitySliderRatio,
} from '../utils/cameraSensitivity';
import {
  AppLocale,
} from '../utils/workspaceLocales';
import { UiTheme } from '../utils/uiTheme';
import { TOP_BAR_I18N, WORKSPACE_TAB_I18N } from '../data/topBarI18n';

export type WorkspaceMode =
  | 'ARMOIRE'
  | 'CABLING_WORKSPACE'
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
  icon: React.ComponentType<{ className?: string }>;
  activeIconColor: string;
  inactiveIconColor: string;
  inspectorTestId: string;
  inspectorAccent: string;
}

const WORKSPACE_TABS: readonly WorkspaceTabDef[] = [
  {
    id: 'ARMOIRE',
    testId: 'workspace-tab-armoire',
    icon: Cpu,
    activeIconColor: 'text-amber-600',
    inactiveIconColor: 'text-amber-600/85 dark:text-amber-300/80',
    inspectorTestId: 'toggle-inspector-btn',
    inspectorAccent: 'text-amber-600 dark:text-amber-300',
  },
  {
    id: 'CABLING_WORKSPACE',
    testId: 'workspace-tab-cabling',
    icon: Cable,
    activeIconColor: 'text-emerald-600',
    inactiveIconColor: 'text-emerald-600/85 dark:text-emerald-300/80',
    inspectorTestId: 'toggle-cabling-3d-btn',
    inspectorAccent: 'text-emerald-600 dark:text-emerald-300',
  },
  {
    id: 'MACHINE',
    testId: 'workspace-tab-machine',
    icon: Cog,
    activeIconColor: 'text-rose-600',
    inactiveIconColor: 'text-rose-600/85 dark:text-rose-300/80',
    inspectorTestId: 'toggle-machine-inspector-btn',
    inspectorAccent: 'text-rose-600 dark:text-rose-300',
  },
  {
    id: 'LUBE_PUMP',
    testId: 'workspace-tab-lube-pump',
    icon: Droplets,
    activeIconColor: 'text-emerald-600',
    inactiveIconColor: 'text-emerald-600/85 dark:text-emerald-300/80',
    inspectorTestId: 'toggle-lube-inspector-btn',
    inspectorAccent: 'text-emerald-600 dark:text-emerald-300',
  },
  {
    id: 'RADIAL_MOTOR',
    testId: 'workspace-tab-radial-motor',
    icon: Disc3,
    activeIconColor: 'text-sky-600',
    inactiveIconColor: 'text-sky-600/85 dark:text-sky-300/80',
    inspectorTestId: 'toggle-radial-motor-inspector-btn',
    inspectorAccent: 'text-sky-600 dark:text-sky-300',
  },
  {
    id: 'BAKELITE_SCREW',
    testId: 'workspace-tab-bakelite-screw',
    icon: Flame,
    activeIconColor: 'text-orange-600',
    inactiveIconColor: 'text-orange-600/85 dark:text-orange-300/80',
    inspectorTestId: 'toggle-screw-inspector-btn',
    inspectorAccent: 'text-orange-600 dark:text-orange-300',
  },
  {
    id: 'HYDRAULIC_CENTRAL',
    testId: 'workspace-tab-hydraulic-central',
    icon: Gauge,
    activeIconColor: 'text-blue-600',
    inactiveIconColor: 'text-blue-600/85 dark:text-blue-300/80',
    inspectorTestId: 'toggle-hydraulic-central-inspector-btn',
    inspectorAccent: 'text-blue-600 dark:text-blue-300',
  },
  {
    id: 'DISTRIBUTOR',
    testId: 'workspace-tab-distributor',
    icon: GitBranch,
    activeIconColor: 'text-cyan-700',
    inactiveIconColor: 'text-cyan-700/85 dark:text-cyan-300/80',
    inspectorTestId: 'toggle-distributor-inspector-btn',
    inspectorAccent: 'text-cyan-700 dark:text-cyan-300',
  },
  {
    id: 'OIL_THERMOREGULATOR',
    testId: 'workspace-tab-oil-thermoregulator',
    icon: Thermometer,
    activeIconColor: 'text-orange-600',
    inactiveIconColor: 'text-orange-600/85 dark:text-orange-300/80',
    inspectorTestId: 'toggle-oil-thermo-inspector-btn',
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
  cameraSensitivity: CameraSensitivitySettings;
  onChangeCameraSensitivity: (patch: Partial<CameraSensitivitySettings>) => void;
  onResetCameraSensitivity: () => void;
  activeLocale: AppLocale;
  onSetAllLocales: (locale: AppLocale) => void;
  onOpenLiveIo?: () => void;
}

/**
 * Samsung One UI 8 inspired floating capsule top navigation bar.
 * IMPORTANT: Header keeps dir="rtl" so camera-settings-toggle-btn remains anchored at the
 * exact top-right edge regardless of activeLocale. Only inner popovers/dropdowns reflect activeLocale.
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
  cameraSensitivity,
  onChangeCameraSensitivity,
  onResetCameraSensitivity,
  activeLocale,
  onSetAllLocales,
  onOpenLiveIo,
}) => {
  const isAr = activeLocale === 'ar';
  const copy = TOP_BAR_I18N[activeLocale];
  const [searchOpen, setSearchOpen] = useState(false);
  const [cameraSettingsOpen, setCameraSettingsOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const cameraSettingsRef = useRef<HTMLDivElement | null>(null);

  const isSensitivityModified =
    cameraSensitivity.movePct !== DEFAULT_CAMERA_SENSITIVITY.movePct ||
    cameraSensitivity.zoomPct !== DEFAULT_CAMERA_SENSITIVITY.zoomPct;

  const moveRatio = computeSensitivitySliderRatio(cameraSensitivity.movePct);
  const zoomRatio = computeSensitivitySliderRatio(cameraSensitivity.zoomPct);
  const defaultTickRatio = computeSensitivitySliderRatio(
    DEFAULT_CAMERA_SENSITIVITY.movePct,
  );
  const defaultTickLeft = `calc(10px + (100% - 20px) * ${defaultTickRatio.toFixed(6)})`;

  const activeMeta =
    WORKSPACE_TABS.find((t) => t.id === activeWorkspace) ?? WORKSPACE_TABS[0];
  const activeTabI18n = WORKSPACE_TAB_I18N[activeMeta.id];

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

  useEffect(() => {
    if (!cameraSettingsOpen) return undefined;
    const onOutsideClick = (e: MouseEvent) => {
      if (
        cameraSettingsRef.current &&
        !cameraSettingsRef.current.contains(e.target as Node)
      ) {
        setCameraSettingsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCameraSettingsOpen(false);
    };
    window.addEventListener('mousedown', onOutsideClick);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutsideClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [cameraSettingsOpen]);

  const showLiveIoBtn =
    Boolean(onOpenLiveIo) &&
    (activeWorkspace === 'ARMOIRE' || activeWorkspace === 'MACHINE');

  return (
    <>
      {/* Subtle top ambient vignette separating UI layer from bright 3D geometry */}
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 h-20 z-20 pointer-events-none bg-gradient-to-b from-[#06090f]/28 via-[#06090f]/8 to-transparent dark:from-[#06090f]/75 dark:via-[#06090f]/25"
      />

      <header
        dir="rtl"
        data-testid="floating-top-bar"
        className="fixed top-3 inset-x-3 lg:inset-x-5 z-30 pointer-events-none flex items-center justify-center gap-2"
      >
        {/* Top-Right Circular One UI 8 Gear Control + Global Camera & Per-Page Language Card (always anchored at top-right) */}
        <div ref={cameraSettingsRef} className="relative pointer-events-auto shrink-0">
          <button
            type="button"
            data-testid="camera-settings-toggle-btn"
            onClick={() => {
              setSearchOpen(false);
              setCameraSettingsOpen((v) => !v);
            }}
            aria-expanded={cameraSettingsOpen}
            aria-haspopup="dialog"
            aria-label={copy.settingsButtonAria}
            title={copy.settingsButtonTitle}
            className="oneui-floating-bar w-[52px] h-[52px] sm:w-[56px] sm:h-[56px] p-1.5 rounded-full inline-flex items-center justify-center transition-transform duration-150 cursor-pointer active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500/60 dark:focus-visible:ring-slate-300/60"
          >
            <span
              className={`relative w-full h-full rounded-full inline-flex items-center justify-center transition-colors duration-150 ${
                cameraSettingsOpen
                  ? 'oneui-primary-cta'
                  : 'bg-slate-900/[0.045] hover:bg-slate-900/[0.09] text-slate-700 hover:text-slate-950 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:text-slate-200 dark:hover:text-white'
              }`}
            >
              <Settings
                className={`w-[19px] h-[19px] transition-transform duration-200 ${
                  cameraSettingsOpen ? 'rotate-45' : ''
                }`}
              />
              {isSensitivityModified && !cameraSettingsOpen && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-slate-700 dark:bg-slate-200 ring-2 ring-white dark:ring-[#131b29]"
                />
              )}
            </span>
          </button>

          {cameraSettingsOpen && (
            <div
              role="dialog"
              dir={isAr ? 'rtl' : 'ltr'}
              aria-label={copy.drawerAriaLabel}
              data-testid="camera-settings-popover"
              className="absolute top-[calc(100%+10px)] right-0 w-[332px] sm:w-[368px] max-w-[calc(100vw-24px)] max-h-[82vh] overflow-y-auto tech-scroll oneui-dock-shell rounded-[28px] p-3.5 z-40"
            >
              {/* One UI 8 Header Row */}
              <div className="flex items-center justify-between gap-3 px-1 pb-2.5">
                <div className="min-w-0">
                  <h2 className="text-[13.5px] font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-snug">
                    {copy.drawerTitle}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {copy.drawerSubtitle}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid="camera-settings-reset-btn"
                  onClick={onResetCameraSensitivity}
                  disabled={!isSensitivityModified}
                  aria-label={copy.resetSensitivityAria}
                  className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[11px] font-semibold transition-colors shrink-0 ${
                    isSensitivityModified
                      ? 'oneui-primary-cta cursor-pointer'
                      : 'oneui-capsule-track text-slate-400 dark:text-slate-500 opacity-70 cursor-default'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{copy.resetSensitivity}</span>
                </button>
              </div>

              {/* Samsung One UI 8 Grouped Camera Settings Card */}
              <div className="oneui-section-tray rounded-[20px] divide-y divide-slate-900/[0.075] dark:divide-white/[0.08]">
                {/* Slider 1: Orbit & Pan Movement Sensitivity */}
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <label
                      htmlFor="camera-move-sensitivity-slider"
                      className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      <span className="w-7 h-7 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] inline-flex items-center justify-center shrink-0">
                        <Move className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                      </span>
                      <span>{copy.moveSensitivityLabel}</span>
                    </label>
                    <span
                      data-testid="camera-move-sensitivity-value"
                      dir="ltr"
                      className="px-2.5 py-0.5 rounded-full bg-slate-900/[0.07] dark:bg-white/[0.09] text-[11.5px] font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100"
                    >
                      {cameraSensitivity.movePct}%
                    </span>
                  </div>

                  <div className="relative" dir="ltr">
                    <input
                      id="camera-move-sensitivity-slider"
                      data-testid="camera-move-sensitivity-slider"
                      type="range"
                      dir="ltr"
                      min={MIN_SENSITIVITY_PCT}
                      max={MAX_SENSITIVITY_PCT}
                      step={5}
                      value={cameraSensitivity.movePct}
                      onChange={(e) =>
                        onChangeCameraSensitivity({
                          movePct: Number(e.target.value),
                        })
                      }
                      style={{ '--range-ratio': moveRatio } as React.CSSProperties}
                      className="oneui-range-slider"
                    />

                    <div aria-hidden="true" className="relative h-2 mt-0.5">
                      <span className="absolute left-[10px] top-0.5 -translate-x-1/2 w-[2px] h-1.5 rounded-full bg-slate-400/65 dark:bg-slate-500/65" />
                      <span
                        style={{ left: defaultTickLeft }}
                        className="absolute top-0 -translate-x-1/2 w-[2px] h-2 rounded-full bg-slate-500/90 dark:bg-slate-400/90"
                      />
                      <span className="absolute right-[10px] top-0.5 translate-x-1/2 w-[2px] h-1.5 rounded-full bg-slate-400/65 dark:bg-slate-500/65" />
                    </div>

                    <div className="relative h-4 mt-0.5 text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span className="absolute left-[10px] -translate-x-1/2">
                        10%
                      </span>
                      <span
                        style={{ left: defaultTickLeft }}
                        className="absolute -translate-x-1/2 font-semibold text-slate-700 dark:text-slate-300"
                      >
                        50%
                      </span>
                      <span className="absolute right-[10px] translate-x-1/2">
                        100%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Slider 2: Wheel / Pinch Zoom Sensitivity */}
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <label
                      htmlFor="camera-zoom-sensitivity-slider"
                      className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      <span className="w-7 h-7 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] inline-flex items-center justify-center shrink-0">
                        <ZoomIn className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                      </span>
                      <span>{copy.zoomSensitivityLabel}</span>
                    </label>
                    <span
                      data-testid="camera-zoom-sensitivity-value"
                      dir="ltr"
                      className="px-2.5 py-0.5 rounded-full bg-slate-900/[0.07] dark:bg-white/[0.09] text-[11.5px] font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100"
                    >
                      {cameraSensitivity.zoomPct}%
                    </span>
                  </div>

                  <div className="relative" dir="ltr">
                    <input
                      id="camera-zoom-sensitivity-slider"
                      data-testid="camera-zoom-sensitivity-slider"
                      type="range"
                      dir="ltr"
                      min={MIN_SENSITIVITY_PCT}
                      max={MAX_SENSITIVITY_PCT}
                      step={5}
                      value={cameraSensitivity.zoomPct}
                      onChange={(e) =>
                        onChangeCameraSensitivity({
                          zoomPct: Number(e.target.value),
                        })
                      }
                      style={{ '--range-ratio': zoomRatio } as React.CSSProperties}
                      className="oneui-range-slider"
                    />

                    <div aria-hidden="true" className="relative h-2 mt-0.5">
                      <span className="absolute left-[10px] top-0.5 -translate-x-1/2 w-[2px] h-1.5 rounded-full bg-slate-400/65 dark:bg-slate-500/65" />
                      <span
                        style={{ left: defaultTickLeft }}
                        className="absolute top-0 -translate-x-1/2 w-[2px] h-2 rounded-full bg-slate-500/90 dark:bg-slate-400/90"
                      />
                      <span className="absolute right-[10px] top-0.5 translate-x-1/2 w-[2px] h-1.5 rounded-full bg-slate-400/65 dark:bg-slate-500/65" />
                    </div>

                    <div className="relative h-4 mt-0.5 text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span className="absolute left-[10px] -translate-x-1/2">
                        10%
                      </span>
                      <span
                        style={{ left: defaultTickLeft }}
                        className="absolute -translate-x-1/2 font-semibold text-slate-700 dark:text-slate-300"
                      >
                        50%
                      </span>
                      <span className="absolute right-[10px] translate-x-1/2">
                        100%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Samsung One UI 8 Unified Global Translation Card (single switch inside Parameters translating all pages together) */}
              <div className="mt-2.5 oneui-section-tray rounded-[20px] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-amber-500/15 dark:bg-amber-400/15 inline-flex items-center justify-center shrink-0">
                      <Globe className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {copy.globalLanguageTitle}
                      </div>
                      <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                        {copy.globalLanguageSubtitle}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={copy.globalLanguageTitle}>
                  <button
                    type="button"
                    data-testid="global-locale-fr-btn"
                    aria-pressed={activeLocale === 'fr'}
                    onClick={() => onSetAllLocales('fr')}
                    className={`h-9 px-3 rounded-full text-[11.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer border ${
                      activeLocale === 'fr'
                        ? 'oneui-primary-cta border-transparent'
                        : 'bg-slate-900/[0.05] hover:bg-slate-900/[0.1] border-slate-900/[0.1] text-slate-800 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] dark:border-white/[0.12] dark:text-slate-100'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5 shrink-0" />
                    <span>{copy.globalLanguageFr}</span>
                    <span className="text-[10px] font-mono opacity-80" dir="ltr">
                      FR
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="global-locale-ar-btn"
                    aria-pressed={activeLocale === 'ar'}
                    onClick={() => onSetAllLocales('ar')}
                    className={`h-9 px-3 rounded-full text-[11.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer border ${
                      activeLocale === 'ar'
                        ? 'oneui-primary-cta border-transparent'
                        : 'bg-slate-900/[0.05] hover:bg-slate-900/[0.1] border-slate-900/[0.1] text-slate-800 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] dark:border-white/[0.12] dark:text-slate-100'
                    }`}
                  >
                    <Languages className="w-3.5 h-3.5 shrink-0" />
                    <span>{copy.globalLanguageAr}</span>
                    <span className="text-[10px] font-mono opacity-80" dir="ltr">
                      AR
                    </span>
                  </button>
                </div>
              </div>

              <p className="mt-2.5 px-1.5 text-[10.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {copy.globalLanguageNote}
              </p>
            </div>
          )}
        </div>

        <div className="pointer-events-auto oneui-floating-bar flex-1 min-w-0 max-w-[1432px] h-[56px] rounded-full px-2 xl:px-2.5 flex items-center justify-between gap-2">
          {/* Zone 1: Sculpted 3D BILLION Brand Emblem & Wordmark */}
          <div className="flex items-center gap-2 pl-0.5 pr-0.5 sm:pl-1 sm:pr-1 xl:pr-2 shrink-0">
            <BillionBrandIcon
              data-testid="topbar-brand-icon"
              variant="squircle"
              className="w-8 h-8 xl:w-9 xl:h-9 shrink-0 drop-shadow-[0_3px_10px_rgba(15,23,42,0.28)] dark:drop-shadow-[0_3px_10px_rgba(0,0,0,0.5)]"
            />
            <div className="hidden sm:flex flex-col leading-none">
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
            aria-label={copy.navAriaLabel}
            className="oneui-capsule-track flex-1 min-w-[92px] sm:min-w-0 max-w-[1040px] rounded-full p-1 flex items-center gap-0.5 xl:gap-1 overflow-x-auto no-scrollbar"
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
                  <span>{WORKSPACE_TAB_I18N[tab.id].label[activeLocale]}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Unified Action Capsules (Search + Trace/Fault + Live I/O + Theme + PWA + Inspector) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {activeWorkspace === 'ARMOIRE' && (
              <div ref={searchContainerRef} className="relative">
                <button
                  type="button"
                  data-testid="armoire-search-toggle"
                  onClick={() => setSearchOpen((v) => !v)}
                  aria-expanded={searchOpen}
                  aria-label={copy.searchAriaLabel}
                  title={copy.searchTitle}
                  className={`h-8 w-8 sm:h-9 sm:w-9 xl:w-auto xl:px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold border transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    searchOpen || searchQuery
                      ? 'bg-amber-500/18 border-amber-500/45 text-amber-900 dark:bg-amber-400/20 dark:border-amber-400/60 dark:text-amber-200'
                      : 'bg-slate-900/[0.055] hover:bg-slate-900/[0.11] border-slate-900/[0.1] text-slate-700 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] dark:border-white/[0.12] dark:text-slate-200'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden 2xl:inline">
                    {copy.searchShortLabel}
                  </span>
                </button>

                {searchOpen && (
                  <div
                    dir={isAr ? 'rtl' : 'ltr'}
                    className="fixed inset-x-3 top-[74px] sm:absolute sm:inset-x-auto sm:top-[calc(100%+10px)] sm:left-0 w-auto sm:w-[360px] oneui-floating-drawer rounded-3xl p-3 z-40"
                  >
                    <div className="relative">
                      <label htmlFor="io-search-input" className="sr-only">
                        {copy.searchAriaLabel}
                      </label>
                      <Search
                        className={`w-4 h-4 text-slate-400 ${
                          isAr ? 'right-3.5' : 'left-3.5'
                        } absolute top-1/2 -translate-y-1/2 pointer-events-none`}
                        aria-hidden="true"
                      />
                      <input
                        ref={searchInputRef}
                        id="io-search-input"
                        type="text"
                        value={searchQuery}
                        onChange={(e) => onSearchQueryChange(e.target.value)}
                        placeholder={copy.searchPlaceholder}
                        className={`w-full h-10 ${
                          isAr ? 'pr-10 pl-9' : 'pl-10 pr-9'
                        } rounded-full bg-slate-900/[0.055] border border-slate-900/[0.12] text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/75 dark:bg-black/45 dark:border-white/[0.12] dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-amber-400/75`}
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => onSearchQueryChange('')}
                          aria-label={copy.clearSearchAria}
                          className={`absolute ${
                            isAr ? 'left-3' : 'right-3'
                          } top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {searchResults.length > 0 && (
                      <div
                        role="listbox"
                        aria-label={copy.searchResultsAria}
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
                            className={`w-full ${
                              isAr ? 'text-right' : 'text-left'
                            } px-3.5 py-2.5 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-between gap-2 transition-colors cursor-pointer`}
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
                  <span>
                    {`${copy.clearFaultPrefix} ${activeFaultCode}`}
                  </span>
                </button>
              ) : (
                tracedCount > 0 &&
                onClearTrace && (
                  <button
                    type="button"
                    onClick={onClearTrace}
                    className="inline-flex items-center gap-1 sm:gap-1.5 h-8 sm:h-9 px-2 sm:px-3 rounded-full bg-amber-500/16 hover:bg-amber-500/24 border border-amber-500/45 text-xs font-semibold text-amber-950 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 dark:border-amber-400/60 dark:text-amber-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <GitBranch className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">
                      {`${copy.tracePrefix} (${tracedCount})`}
                    </span>
                    <span className="sm:hidden font-mono text-[11px]" dir="ltr">
                      {tracedCount}
                    </span>
                  </button>
                )
              ))}

            {showLiveIoBtn && (
              <button
                type="button"
                data-testid="topbar-live-io-btn"
                onClick={onOpenLiveIo}
                title={copy.liveIoTitle}
                className="inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:h-9 sm:w-9 xl:w-auto xl:px-3 rounded-full bg-emerald-500/14 hover:bg-emerald-500/22 active:scale-[0.98] border border-emerald-500/40 text-xs font-bold text-emerald-900 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:border-emerald-400/50 dark:text-emerald-200 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300 shrink-0" />
                <span className="hidden xl:inline">
                  {copy.liveIoShortLabel}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={onToggleTheme}
              aria-pressed={uiTheme === 'light'}
              aria-label={
                uiTheme === 'light' ? copy.themeToDarkAria : copy.themeToLightAria
              }
              title={
                uiTheme === 'light' ? copy.themeToDarkTitle : copy.themeToLightTitle
              }
              className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-900/[0.055] hover:bg-slate-900/[0.11] active:scale-[0.97] border border-slate-900/[0.1] text-slate-700 hover:text-slate-950 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] dark:border-white/[0.12] dark:text-amber-200 dark:hover:text-white transition-all duration-150 cursor-pointer shrink-0"
            >
              {uiTheme === 'light' ? (
                <Moon className="w-4 h-4 text-slate-700" />
              ) : (
                <Sun className="w-4 h-4 text-amber-300" />
              )}
            </button>

            <div className="hidden sm:contents">
              <PWAInstallButton locale={activeLocale} />
            </div>

            <button
              type="button"
              data-testid={activeMeta.inspectorTestId}
              onClick={onToggleInspector}
              aria-expanded={inspectorOpen}
              className={`inline-flex items-center justify-center gap-1.5 h-8 w-8 sm:h-9 sm:w-auto sm:px-3.5 rounded-full text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.98] ${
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
              <span className="hidden sm:inline">
                {activeWorkspace === 'CABLING_WORKSPACE'
                  ? inspectorOpen
                    ? copy.hide3d
                    : copy.show3d
                  : inspectorOpen
                    ? copy.hideInspector
                    : activeTabI18n.inspectorLabel[activeLocale]}
              </span>
            </button>
          </div>
        </div>
      </header>
    </>
  );
};
