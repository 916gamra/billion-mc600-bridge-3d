import React, { useState } from 'react';
import {
  Box,
  Cpu,
  Eye,
  EyeOff,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  SquareDashed,
  Tag,
  Wrench,
} from 'lucide-react';
import {
  DockButton,
  DockCameraOption,
  DockCameraRail,
  DockSection,
  UnifiedControlDock,
} from './UnifiedControlDock';
import { SignalCategory } from '../data/cabinetSchema';
import { CYCLE_PHASE_FR } from '../data/cabinetI18n';
import {
  CYCLE_PHASES,
  CycleStepId,
  SimulationStatus,
} from '../state/cycleMachine';
import { CameraMode, CameraPresetId } from '../three/cabinetScene';
import { OneUiSelect } from './OneUiSelect';
import type { AppLocale } from '../utils/workspaceLocales';

interface ControlBarProps {
  collapsed: boolean;
  inspectorOpen?: boolean;
  locale?: AppLocale;
  onToggleCollapsed: () => void;
  simulationStatus: SimulationStatus;
  currentStep: CycleStepId;
  cameraMode: CameraMode;
  showDucts: boolean;
  showEmcOverlay: boolean;
  showPinLabels: boolean;
  vfdCoverOpen: boolean;
  showReferenceCabling: boolean;
  categoryFilter: SignalCategory | 'ALL';
  componentFilter: string | null;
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
  onToggleReferenceCabling: () => void;
  onCategoryFilterChange: (cat: SignalCategory | 'ALL') => void;
  onComponentFilterChange: (componentId: string | null) => void;
  onFocusPreset: (preset: CameraPresetId) => void;
}

const FILTER_OPTIONS_BI: Record<
  AppLocale,
  { id: SignalCategory | 'ALL'; label: string }[]
> = {
  ar: [
    { id: 'ALL', label: 'الكل' },
    { id: 'POWER', label: 'تغذية DC' },
    { id: 'INPUT_X', label: 'مداخل X' },
    { id: 'OUTPUT_Y', label: 'مخارج Y' },
    { id: 'ANALOG_TEMP', label: 'مساطر وحرارة' },
    { id: 'PROP_POWER', label: 'تناسبي وقدرة' },
  ],
  fr: [
    { id: 'ALL', label: 'Tout' },
    { id: 'POWER', label: 'Alim DC' },
    { id: 'INPUT_X', label: 'Entrées X' },
    { id: 'OUTPUT_Y', label: 'Sorties Y' },
    { id: 'ANALOG_TEMP', label: 'Règles & TC' },
    { id: 'PROP_POWER', label: 'Prop. & Puiss.' },
  ],
};

const COMPONENT_FILTER_OPTIONS_BI: Record<
  AppLocale,
  readonly { id: string; label: string }[]
> = {
  ar: [
    { id: 'ALL', label: 'كل الوحدات' },
    { id: 'relays_k_bank', label: 'Relais K1–K6' },
    { id: 'lrs350_24', label: 'LRS-350-24' },
    { id: 'mc600am', label: 'MC600AM (PLC)' },
    { id: 'ek112t', label: 'EK112T' },
    { id: 'heater_contactors', label: 'KM1 / KM2' },
    { id: 'power_valves', label: 'VFD-VJ' },
    { id: 'dpx3_160', label: 'DPX³ 160' },
    { id: 'repartiteur_4p', label: 'Répartiteur' },
    { id: 'mold_star_heaters', label: 'القالب ★ 380V' },
    { id: 'billion_machine', label: 'آلة BILLION' },
  ],
  fr: [
    { id: 'ALL', label: 'Tous les organes' },
    { id: 'relays_k_bank', label: 'Relais K1–K6' },
    { id: 'lrs350_24', label: 'LRS-350-24' },
    { id: 'mc600am', label: 'MC600AM (Automate)' },
    { id: 'ek112t', label: 'EK112T' },
    { id: 'heater_contactors', label: 'KM1 / KM2' },
    { id: 'power_valves', label: 'VFD-VJ' },
    { id: 'dpx3_160', label: 'DPX³ 160' },
    { id: 'repartiteur_4p', label: 'Répartiteur' },
    { id: 'mold_star_heaters', label: 'Moule ★ 380V' },
    { id: 'billion_machine', label: 'Presse BILLION' },
  ],
};

const CABINET_CAMERA_OPTIONS_BI: Record<
  AppLocale,
  readonly DockCameraOption<CameraPresetId>[]
> = {
  ar: [
    { id: 'OVERVIEW', label: 'الكل', testId: 'focus-overview-btn' },
    { id: 'K_RELAYS', label: 'K1–K6', testId: 'focus-k-relays-btn' },
    { id: 'FIELD', label: 'LRS / KM', testId: 'focus-lrs-btn' },
    { id: 'CONTROL', label: 'MC600AM', testId: 'focus-cpu-btn' },
    { id: 'RELAY', label: 'EK112T', testId: 'focus-ek-btn' },
    { id: 'STRONG', label: 'VFD-VJ', testId: 'focus-vfd-btn' },
  ],
  fr: [
    { id: 'OVERVIEW', label: 'Vue Globale', testId: 'focus-overview-btn' },
    { id: 'K_RELAYS', label: 'K1–K6', testId: 'focus-k-relays-btn' },
    { id: 'FIELD', label: 'LRS / KM', testId: 'focus-lrs-btn' },
    { id: 'CONTROL', label: 'MC600AM', testId: 'focus-cpu-btn' },
    { id: 'RELAY', label: 'EK112T', testId: 'focus-ek-btn' },
    { id: 'STRONG', label: 'VFD-VJ', testId: 'focus-vfd-btn' },
  ],
};

export const ControlBar: React.FC<ControlBarProps> = ({
  collapsed,
  inspectorOpen = false,
  locale = 'ar',
  onToggleCollapsed,
  simulationStatus,
  currentStep,
  cameraMode,
  showDucts,
  showEmcOverlay,
  showPinLabels,
  vfdCoverOpen,
  showReferenceCabling,
  categoryFilter,
  componentFilter,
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
  onToggleReferenceCabling,
  onCategoryFilterChange,
  onComponentFilterChange,
  onFocusPreset,
}) => {
  const isAr = locale === 'ar';
  const [activePreset, setActivePreset] = useState<CameraPresetId>('OVERVIEW');
  const phase = CYCLE_PHASES[currentStep];
  const phaseFr = CYCLE_PHASE_FR[currentStep];
  const isRunning = simulationStatus === 'RUNNING';
  const phaseTitle = isAr ? phase.titleAr : phaseFr.titleFr;
  const phaseSubtitle = isAr ? phase.subtitleAr : phaseFr.subtitleFr;

  return (
    <UnifiedControlDock
      locale={locale}
      title={
        isAr
          ? 'خزانة التحكم الكهربائية 3D (MC600AM · EK112T · VFD-VJ)'
          : 'Armoire Électrique 3D (MC600AM · EK112T · VFD-VJ)'
      }
      icon={<Cpu className="w-3.5 h-3.5" />}
      accentClass="text-amber-600 dark:text-amber-300"
      collapsed={collapsed}
      onToggleCollapsed={onToggleCollapsed}
      shortcutHint="H"
      positionClass={
        inspectorOpen ? 'right-4 left-4 lg:left-[476px]' : 'inset-x-3 lg:inset-x-5'
      }
      dockTestId="control-dock"
      toggleTestId="cabinet-dock-toggle"
      telemetry={
        <>
          <span className="text-slate-900 dark:text-slate-100 font-semibold whitespace-nowrap">
            {phaseTitle}
          </span>
          <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
            ·
          </span>
          <span
            className="font-mono text-amber-700 dark:text-amber-300 font-semibold tabular-nums whitespace-nowrap"
            dir="ltr"
          >
            {phase.keySignals.join(' · ')}
          </span>
        </>
      }
    >
      {/* Unified Modular Row 1: Simulation Deck + Signal Filters */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-2">
        <DockSection
          label={isAr ? 'المحاكاة ومراحل الدورة' : 'Simulation & Phases Cycle'}
          icon={<Play className="w-3.5 h-3.5" />}
          accentClass="text-amber-600 dark:text-amber-300"
        >
          <DockButton
            variant={isRunning ? 'cutaway' : 'primary'}
            onClick={onPlayPause}
            aria-label={
              isAr
                ? isRunning
                  ? 'إيقاف مؤقت للمحاكاة'
                  : 'تشغيل محاكاة الدورة'
                : isRunning
                  ? 'Mettre la simulation en pause'
                  : 'Lancer la simulation du cycle'
            }
          >
            {isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>{isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>{isAr ? 'تشغيل الدورة' : 'Démarrer'}</span>
              </>
            )}
          </DockButton>

          <DockButton
            iconOnly
            onClick={onStepPrev}
            aria-label={isAr ? 'الخطوة السابقة' : 'Étape précédente'}
            title={isAr ? 'الخطوة السابقة' : 'Étape précédente'}
          >
            <SkipForward className="w-3.5 h-3.5" />
          </DockButton>

          <DockButton
            iconOnly
            onClick={onStepNext}
            aria-label={isAr ? 'الخطوة التالية' : 'Étape suivante'}
            title={isAr ? 'الخطوة التالية' : 'Étape suivante'}
          >
            <SkipBack className="w-3.5 h-3.5" />
          </DockButton>

          <DockButton
            iconOnly
            onClick={onResetCycle}
            aria-label={isAr ? 'إعادة تعيين المحاكاة' : 'Réinitialiser la simulation'}
            title={isAr ? 'إعادة تعيين' : 'Réinitialiser'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </DockButton>

          <div
            className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5"
            role="group"
            aria-label={isAr ? 'مراحل دورة الحقن' : 'Phases du cycle injection'}
          >
            {([1, 2, 3, 4, 5, 6] as CycleStepId[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onJumpStep(s)}
                aria-label={isAr ? `المرحلة ${s}` : `Étape ${s}`}
                aria-pressed={currentStep === s}
                className={`w-7 h-7 rounded-full font-mono text-xs font-bold tabular-nums transition-all duration-150 cursor-pointer ${
                  currentStep === s
                    ? 'oneui-active-capsule'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-white/60 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.08]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[230px] hidden sm:inline">
            {phaseSubtitle}
          </span>
        </DockSection>

        <DockSection
          label={isAr ? 'تصفية الإشارات' : 'Filtrage des Signaux'}
          icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
          accentClass="text-sky-600 dark:text-sky-300"
        >
          <div
            className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5 flex-wrap"
            role="group"
            aria-label={isAr ? 'تصفية الإشارات' : 'Filtrage des signaux'}
          >
            {FILTER_OPTIONS_BI[locale].map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`cat-filter-${opt.id.toLowerCase()}`}
                onClick={() => onCategoryFilterChange(opt.id)}
                aria-pressed={categoryFilter === opt.id}
                className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  categoryFilter === opt.id
                    ? 'oneui-active-capsule'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-white/60 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.08]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <OneUiSelect
            data-testid="component-filter-select"
            ariaLabel={isAr ? 'تصفية حسب المكوّن' : 'Filtrer par composant'}
            variant="pill"
            accent="amber"
            menuDir={isAr ? 'rtl' : 'ltr'}
            activeHighlight={componentFilter !== null}
            value={componentFilter ?? 'ALL'}
            onChange={(val) => onComponentFilterChange(val === 'ALL' ? null : val)}
            options={COMPONENT_FILTER_OPTIONS_BI[locale].map((opt) => ({
              value: opt.id,
              label: opt.label,
            }))}
            menuMinWidth={230}
            className="max-w-[220px]"
          />
        </DockSection>
      </div>

      {/* Unified Modular Row 2: Cutaway & Layers | Standardized Camera Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-2">
        <DockSection
          label={isAr ? 'المقاطع والطبقات والعرض' : 'Coupes, Calques & Affichage'}
          icon={<Layers className="w-3.5 h-3.5" />}
          accentClass="text-emerald-600 dark:text-emerald-300"
        >
          <div
            className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5"
            role="group"
            aria-label={isAr ? 'نمط العرض الهندسي' : 'Mode de projection'}
          >
            <button
              type="button"
              onClick={() => onCameraModeChange('3D')}
              aria-pressed={cameraMode === '3D'}
              className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                cameraMode === '3D'
                  ? 'oneui-active-capsule'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => onCameraModeChange('DRAFTING')}
              aria-pressed={cameraMode === 'DRAFTING'}
              className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                cameraMode === 'DRAFTING'
                  ? 'oneui-active-capsule'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <SquareDashed className="w-3.5 h-3.5" />
              <span>{isAr ? 'Drafting' : 'Plan 2D'}</span>
            </button>
          </div>

          <DockButton
            variant={showDucts ? 'active' : 'default'}
            onClick={onToggleDucts}
            aria-pressed={showDucts}
          >
            {showDucts ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>{isAr ? 'المجاري' : 'Goulottes'}</span>
          </DockButton>

          <DockButton
            variant={showEmcOverlay ? 'success' : 'default'}
            onClick={onToggleEmcOverlay}
            aria-pressed={showEmcOverlay}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>EMC</span>
          </DockButton>

          <DockButton
            variant={showPinLabels ? 'active' : 'default'}
            onClick={onTogglePinLabels}
            aria-pressed={showPinLabels}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>{isAr ? 'الأطراف' : 'Bornes'}</span>
          </DockButton>

          <DockButton
            data-testid="toggle-vfd-cover-btn"
            variant={vfdCoverOpen ? 'cutaway' : 'default'}
            onClick={onToggleVfdCover}
            aria-pressed={vfdCoverOpen}
            title={
              isAr
                ? 'فتح أو إغلاق الغطاء الأمامي لـ DELTA VFD-VJ لمعاينة اللوحة الخضراء 2945487804'
                : 'Ouvrir ou fermer le capot avant du DELTA VFD-VJ pour inspecter la carte PCB 2945487804'
            }
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? vfdCoverOpen
                  ? 'لوحة VFD'
                  : 'غطاء VFD'
                : vfdCoverOpen
                  ? 'Carte VFD'
                  : 'Capot VFD'}
            </span>
          </DockButton>

          <DockButton
            data-testid="toggle-reference-cabling-btn"
            variant={showReferenceCabling ? 'active' : 'default'}
            onClick={onToggleReferenceCabling}
            aria-pressed={showReferenceCabling}
            title={
              isAr
                ? 'إظهار أو إخفاء طبقة الكابلاج المرجعي الأولي (89 سلك) لعزل الكابلاج المخصص'
                : 'Afficher ou masquer la couche de câblage de référence (89 fils)'
            }
          >
            {showReferenceCabling ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>{isAr ? 'المرجع' : 'Référence'}</span>
          </DockButton>
        </DockSection>

        <DockCameraRail
          locale={locale}
          label={isAr ? 'زوايا الكاميرا والوحدات' : 'Vues Caméra & Modules'}
          accentClass="text-amber-600 dark:text-amber-300"
          options={CABINET_CAMERA_OPTIONS_BI[locale]}
          activeId={activePreset}
          onSelect={(preset) => {
            setActivePreset(preset);
            onFocusPreset(preset);
          }}
        />
      </div>
    </UnifiedControlDock>
  );
};
