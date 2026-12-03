import React from 'react';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Cpu,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SkipBack,
  SkipForward,
  SquareDashed,
  Tag,
  Wrench,
} from 'lucide-react';
import { SignalCategory } from '../data/cabinetSchema';
import {
  CYCLE_PHASES,
  CycleStepId,
  SimulationStatus,
} from '../state/cycleMachine';
import { CameraMode, CameraPresetId } from '../three/cabinetScene';

interface ControlBarProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  simulationStatus: SimulationStatus;
  currentStep: CycleStepId;
  cameraMode: CameraMode;
  showDucts: boolean;
  showEmcOverlay: boolean;
  showPinLabels: boolean;
  vfdCoverOpen: boolean;
  categoryFilter: SignalCategory | 'ALL';
  onPlayPause: () => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onJumpStep: (step: CycleStepId) => void;
  onResetCycle: () => void;
  onCameraModeChange: (mode: CameraMode) => void;
  onToggleDucts: () => void;
  onToggleEmcOverlay: () => void;
  onTogglePinLabels: () => void;
  onToggleVfdCover: () => void;
  onCategoryFilterChange: (cat: SignalCategory | 'ALL') => void;
  onFocusPreset: (preset: CameraPresetId) => void;
}

const FILTER_OPTIONS: { id: SignalCategory | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'الكل' },
  { id: 'POWER', label: 'تغذية DC' },
  { id: 'INPUT_X', label: 'مداخل X' },
  { id: 'OUTPUT_Y', label: 'مخارج Y' },
  { id: 'ANALOG_TEMP', label: 'مساطر وحرارة' },
  { id: 'PROP_POWER', label: 'تناسبي وقدرة' },
];

export const ControlBar: React.FC<ControlBarProps> = ({
  collapsed,
  onToggleCollapsed,
  simulationStatus,
  currentStep,
  cameraMode,
  showDucts,
  showEmcOverlay,
  showPinLabels,
  vfdCoverOpen,
  categoryFilter,
  onPlayPause,
  onStepPrev,
  onStepNext,
  onJumpStep,
  onResetCycle,
  onCameraModeChange,
  onToggleDucts,
  onToggleEmcOverlay,
  onTogglePinLabels,
  onToggleVfdCover,
  onCategoryFilterChange,
  onFocusPreset,
}) => {
  const phase = CYCLE_PHASES[currentStep];
  const isRunning = simulationStatus === 'RUNNING';

  return (
    <div
      data-testid="control-dock"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(1260px,97vw)] flex flex-col items-center pointer-events-none"
    >
      {/* Collapse / Expand Tab (Cinema / Zen Mode) */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'إظهار شريط التحكم' : 'إخفاء شريط التحكم'}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg rounded-b-sm bg-[#121924] border border-slate-700/80 text-xs text-slate-300 hover:text-slate-100 hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
            <span>إظهار أدوات التحكم (H)</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            <span>إخفاء الشريط (H)</span>
          </>
        )}
      </button>

      {/* Main Dock Container (Solid surface, no backdrop-filter over WebGL) */}
      {!collapsed && (
        <div className="pointer-events-auto w-full bg-[#111822]/96 border border-slate-700/85 rounded-xl shadow-2xl px-4 py-3 space-y-2.5">
          {/* Row 1: Bakelite Cycle Simulation Deck */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-slate-800/90">
            {/* Transport Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onPlayPause}
                aria-label={isRunning ? 'إيقاف مؤقت للمحاكاة' : 'تشغيل محاكاة الدورة'}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isRunning
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                }`}
              >
                {isRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>إيقاف مؤقت</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>تشغيل الدورة</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onStepPrev}
                aria-label="الخطوة السابقة"
                title="الخطوة السابقة"
                className="p-2 rounded-lg bg-[#192332] hover:bg-[#223045] border border-slate-700/70 text-slate-200 transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onStepNext}
                aria-label="الخطوة التالية"
                title="الخطوة التالية"
                className="p-2 rounded-lg bg-[#192332] hover:bg-[#223045] border border-slate-700/70 text-slate-200 transition-colors cursor-pointer"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onResetCycle}
                aria-label="إعادة تعيين المحاكاة"
                title="إعادة تعيين"
                className="p-2 rounded-lg bg-[#192332] hover:bg-[#223045] border border-slate-700/70 text-slate-300 hover:text-slate-100 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Active Phase Readout */}
            <div className="flex-1 min-w-[220px] flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg bg-[#0c1118] border border-slate-800">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 truncate">
                  {phase.titleAr}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {phase.subtitleAr}
                </div>
              </div>
              <div
                className="font-mono text-[11px] text-amber-300 shrink-0 tabular-nums"
                dir="ltr"
              >
                {phase.keySignals.join(' · ')}
              </div>
            </div>

            {/* Step Selector 1-6 */}
            <div
              className="flex items-center gap-1 p-1 rounded-lg bg-[#0c1118] border border-slate-800 shrink-0"
              role="group"
              aria-label="مراحل دورة الحقن"
            >
              {([1, 2, 3, 4, 5, 6] as CycleStepId[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onJumpStep(s)}
                  aria-label={`المرحلة ${s}`}
                  aria-pressed={currentStep === s}
                  className={`w-7 h-7 rounded-md font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                    currentStep === s
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Row 2: View Mode, Layer Toggles, Camera Presets & Signal Category Filter */}
          <div className="flex items-center justify-between gap-2 overflow-x-auto">
            {/* Signal Category Filter */}
            <div
              className="flex items-center gap-0.5 p-1 rounded-lg bg-[#0c1118] border border-slate-800 shrink-0"
              role="group"
              aria-label="تصفية الإشارات"
            >
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onCategoryFilterChange(opt.id)}
                  aria-pressed={categoryFilter === opt.id}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    categoryFilter === opt.id
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* 3D / Drafting Mode + Layer Toggles + CPU Focus */}
            <div className="flex items-center gap-1 shrink-0">
              {/* 3D vs Orthographic Drafting */}
              <div
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0c1118] border border-slate-800"
                role="group"
                aria-label="نمط العرض الهندسي"
              >
                <button
                  type="button"
                  onClick={() => onCameraModeChange('3D')}
                  aria-pressed={cameraMode === '3D'}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    cameraMode === '3D'
                      ? 'bg-slate-700 text-slate-50'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => onCameraModeChange('DRAFTING')}
                  aria-pressed={cameraMode === 'DRAFTING'}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    cameraMode === 'DRAFTING'
                      ? 'bg-slate-700 text-slate-50'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <SquareDashed className="w-3.5 h-3.5" />
                  <span>Drafting</span>
                </button>
              </div>

              {/* Cable Ducts Toggle */}
              <button
                type="button"
                onClick={onToggleDucts}
                aria-pressed={showDucts}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  showDucts
                    ? 'bg-[#192434] border-slate-600 text-slate-100'
                    : 'bg-[#0c1118] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {showDucts ? (
                  <Eye className="w-3.5 h-3.5 text-sky-400" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                <span>المجاري</span>
              </button>

              {/* EMC Separation Zone Toggle */}
              <button
                type="button"
                onClick={onToggleEmcOverlay}
                aria-pressed={showEmcOverlay}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  showEmcOverlay
                    ? 'bg-[#192434] border-emerald-500/50 text-emerald-200'
                    : 'bg-[#0c1118] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>EMC</span>
              </button>

              {/* Pin Labels Toggle */}
              <button
                type="button"
                onClick={onTogglePinLabels}
                aria-pressed={showPinLabels}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  showPinLabels
                    ? 'bg-[#192434] border-slate-600 text-slate-100'
                    : 'bg-[#0c1118] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>الأطراف</span>
              </button>

              {/* DELTA VFD-VJ Open PCB / Closed Cover Toggle */}
              <button
                type="button"
                data-testid="toggle-vfd-cover-btn"
                onClick={onToggleVfdCover}
                aria-pressed={vfdCoverOpen}
                title="فتح أو إغلاق الغطاء الأمامي لـ DELTA VFD-VJ لمعاينة اللوحة الخضراء 2945487804"
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  vfdCoverOpen
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                    : 'bg-[#0c1118] border-slate-800 text-slate-300 hover:text-slate-100'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>{vfdCoverOpen ? 'لوحة VFD' : 'غطاء VFD'}</span>
              </button>

              {/* Compact Segmented Unit Focus Controls (MC600AM · EK112T · VFD-VJ · All) */}
              <div
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0c1118] border border-slate-800"
                role="group"
                aria-label="التركيز على وحدات الخزانة"
              >
                <button
                  type="button"
                  data-testid="focus-lrs-btn"
                  onClick={() => onFocusPreset('FIELD')}
                  className="px-2 py-1 rounded-md hover:bg-sky-500/20 text-[11px] font-mono font-semibold text-sky-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  LRS/KM
                </button>
                <button
                  type="button"
                  data-testid="focus-cpu-btn"
                  onClick={() => onFocusPreset('CONTROL')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/18 hover:bg-amber-500/30 text-[11px] font-mono font-semibold text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Cpu className="w-3 h-3 text-amber-300" />
                  <span>MC600AM</span>
                </button>
                <button
                  type="button"
                  data-testid="focus-ek-btn"
                  onClick={() => onFocusPreset('RELAY')}
                  className="px-2 py-1 rounded-md hover:bg-emerald-500/20 text-[11px] font-mono font-semibold text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  EK112T
                </button>
                <button
                  type="button"
                  data-testid="focus-vfd-btn"
                  onClick={() => onFocusPreset('STRONG')}
                  className="px-2 py-1 rounded-md hover:bg-rose-500/20 text-[11px] font-mono font-semibold text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  VFD-VJ
                </button>
                <button
                  type="button"
                  data-testid="focus-overview-btn"
                  onClick={() => onFocusPreset('OVERVIEW')}
                  className="px-2 py-1 rounded-md hover:bg-slate-800 text-[11px] text-slate-300 hover:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  الكل
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
