import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  Flame,
  Power,
  Scissors,
  Thermometer,
  Wrench,
} from 'lucide-react';
import {
  DockButton,
  DockCameraRail,
  DockSection,
  UnifiedControlDock,
} from './UnifiedControlDock';
import { OneUiRangeSlider } from './OneUiRangeSlider';
import {
  InspectorDrawerShell,
  InspectorMetricCell,
  InspectorSection,
} from './InspectorShell';
import {
  StudioCanvasStage,
  StudioPartInspectCard,
  StudioPartsList,
  useStudioSceneView,
} from './StudioViewCommon';
import {
  INITIAL_OIL_THERMOREGULATOR_STATE,
  OIL_THERMOREGULATOR_PARTS,
  OIL_THERMO_CONSTANTS,
  OilThermoregulatorCameraPresetId,
  OilThermoregulatorPartId,
  OilThermoregulatorState,
  findOilThermoregulatorPartById,
} from '../three/assemblies/oilThermoregulatorState';
import {
  OilThermoregulatorHoverInfo,
  OilThermoregulatorSceneController,
} from '../three/oilThermoregulatorScene';

import {
  OIL_THERMO_PRESETS_I18N,
  SUB_ASSEMBLY_COMMON_I18N,
  SUB_ASSEMBLY_HEADERS_I18N,
  localizeSubAssemblyPart,
} from '../data/subAssembliesI18n';
import type { AppLocale } from '../utils/workspaceLocales';

interface OilThermoregulatorViewProps {
  locale?: AppLocale;
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

export const OilThermoregulatorView: React.FC<OilThermoregulatorViewProps> = ({
  locale = 'ar',
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const isFr = locale === 'fr';
  const commonCopy = SUB_ASSEMBLY_COMMON_I18N[locale];
  const headerCopy = SUB_ASSEMBLY_HEADERS_I18N[locale];
  const presetButtons = OIL_THERMO_PRESETS_I18N[locale];
  const [powerOn, setPowerOn] = useState(true);
  const [cutawayOpen, setCutawayOpen] = useState(true);
  const [setpointC, setSetpointC] = useState<number>(
    OIL_THERMO_CONSTANTS.nominalSetpointC,
  );
  const [lowOilFault, setLowOilFault] = useState(false);
  const [bakeliteShearOverheat, setBakeliteShearOverheat] = useState(false);

  const controls = useMemo(
    () => ({
      powerOn,
      cutawayOpen,
      setpointC,
      lowOilFault,
      bakeliteShearOverheat,
    }),
    [powerOn, cutawayOpen, setpointC, lowOilFault, bakeliteShearOverheat],
  );

  const {
    canvasMountRef,
    controllerRef,
    telemetry,
    selectedPartId,
    setSelectedPartId,
    hoverInfo,
    activePreset,
    dockCollapsed,
    setDockCollapsed,
    drawerTab,
    setDrawerTab,
    webglError,
    handleFocusPreset,
  } = useStudioSceneView<
    OilThermoregulatorState,
    OilThermoregulatorPartId,
    OilThermoregulatorHoverInfo,
    typeof controls,
    OilThermoregulatorCameraPresetId,
    OilThermoregulatorSceneController,
    'INSPECT' | 'PARTS'
  >({
    initialState: INITIAL_OIL_THERMOREGULATOR_STATE,
    initialPreset: 'ISOMETRIC',
    initialDrawerTab: 'INSPECT',
    inspectTab: 'INSPECT',
    webglErrorMessage: commonCopy.webglErrorGeneric,
    onInspectorOpenChange,
    createController: (mountEl, initState, cbs) =>
      new OilThermoregulatorSceneController(mountEl, initState, cbs),
    controls,
  });

  const selectedSpec = useMemo(
    () => findOilThermoregulatorPartById(selectedPartId),
    [selectedPartId],
  );
  const hoveredSpec = useMemo(
    () => findOilThermoregulatorPartById(hoverInfo?.partId),
    [hoverInfo],
  );

  const modeBadge = useMemo(() => {
    switch (telemetry.mode) {
      case 'LOW_OIL_LOCKOUT':
        return {
          text: isFr ? 'Alarme Niveau Bas — Coupure 380V' : 'إنذار مستوى منخفض — قطع 380V',
          color: 'text-rose-600 dark:text-rose-300',
        };
      case 'COOLING_WATER_ACTIVE':
        return {
          text: isFr ? 'Refroidissement Eau Actif (Serpentin)' : 'تبريد بالماء البارد نشط (Serpentin)',
          color: 'text-sky-700 dark:text-sky-300',
        };
      case 'HEATING':
        return {
          text: isFr ? 'Chauffe Active — Thermoplongeurs 380V' : 'تسخين مستمر — Thermoplongeurs 380V',
          color: 'text-orange-700 dark:text-orange-300',
        };
      case 'THERMAL_HOLD':
        return {
          text: isFr ? 'Régime Stable — Pompe en Rotation' : 'استقرار حراري — المضخة تدور',
          color: 'text-emerald-700 dark:text-emerald-300',
        };
      default:
        return {
          text: isFr ? 'Sectionneur 380V OFF' : 'القاطع 380V متوقف (OFF)',
          color: 'text-slate-500 dark:text-slate-400',
        };
    }
  }, [telemetry.mode, isFr]);

  return (
    <div
      data-testid="oil-thermoregulator-view"
      data-thermo-mode={telemetry.mode}
      data-float-ok={telemetry.floatSwitchOk ? 'true' : 'false'}
      data-cooling-open={telemetry.coolingSolenoidOpen ? 'true' : 'false'}
      className="relative w-full h-full overflow-hidden bg-[#0b1017] select-none"
    >
      <StudioCanvasStage
        locale={locale}
        canvasMountRef={canvasMountRef}
        canvasTestId="oil-thermoregulator-canvas-container"
        canvasClassName="w-full h-full"
        webglError={webglError}
        webglFallbackBgClass="bg-[#0b1017]"
        hoverInfo={hoverInfo}
        hoveredPart={hoveredSpec}
        tooltipMaxWidthClass="max-w-[260px]"
        tooltipRightClamp={270}
      />

      <InspectorDrawerShell
        locale={locale}
        open={inspectorOpen}
        onClose={() => onInspectorOpenChange(false)}
        title={headerCopy.thermoTitle}
        subtitle={headerCopy.thermoSubtitle}
        icon={<Thermometer className="w-4 h-4" />}
        iconToneClass="bg-orange-500/12 text-orange-700 border-orange-500/25 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-400/25"
        ariaLabel={headerCopy.thermoAria}
        testId="oil-thermoregulator-inspector"
        tabs={[
          { id: 'INSPECT', label: commonCopy.tabInspect },
          { id: 'PARTS', label: `${commonCopy.tabParts} (${OIL_THERMOREGULATOR_PARTS.length})` },
        ]}
        activeTab={drawerTab}
        onTabChange={(t) => setDrawerTab(t as 'INSPECT' | 'PARTS')}
      >
        {drawerTab === 'INSPECT' ? (
          <div className="space-y-3">
            <InspectorSection title={isFr ? 'Principe Thermique & Mesures' : 'المبدأ التشغيلي والحرارة'}>
              <div className="grid grid-cols-2 gap-2">
                <InspectorMetricCell
                  label={isFr ? 'Temp. Huile PV' : 'حرارة الزيت PV'}
                  value={`${telemetry.oilTempC.toFixed(1)} °C`}
                  valueClass={telemetry.coolingSolenoidOpen ? 'text-sky-700 dark:text-sky-300' : 'text-amber-700 dark:text-amber-300'}
                />
                <InspectorMetricCell
                  label={isFr ? 'Consigne SV' : 'الهدف SV'}
                  value={`${telemetry.setpointC.toFixed(0)} °C`}
                  valueClass="text-emerald-700 dark:text-emerald-300"
                />
                <InspectorMetricCell
                  label={isFr ? 'Pompe Engrenages' : 'مضخة التروس'}
                  value={`${telemetry.oilFlowLpm.toFixed(0)} L/min`}
                  valueClass={telemetry.pumpRunning ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}
                />
                <InspectorMetricCell
                  label={isFr ? 'Flotteur (FC)' : 'العوامة (FC)'}
                  value={telemetry.floatSwitchOk ? (isFr ? 'OK (Immergé)' : 'OK (مغمور)') : 'TRIPPED!'}
                  valueClass={telemetry.floatSwitchOk ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}
                />
              </div>
              <div className="mt-2.5 text-[11px] leading-relaxed text-slate-700 bg-slate-900/[0.04] border-slate-900/[0.08] dark:text-slate-300 dark:bg-black/30 rounded-xl p-2.5 border dark:border-white/[0.06]">
                {isFr
                  ? 'Circuit fermé continu : la pompe pousse l’huile caloporteuse à travers la chaudière vers le fourreau puis revient par Retour. En cas de surchauffe due au cisaillement vis, l’électrovanne ouvre l’eau froide dans le serpentin.'
                  : 'يعمل الجهاز في دائرة مغلقة مستمرة: تدفع المضخة زيت Huile caloporteuse عبر الشوديير ثم مباشرة نحو لويات أنبوب الحقن، ليعود للخزان عبر خط Retour، وعند ارتفاع الحرارة يفتح صمام الماء البارد تلقائياً داخل السيرپونتان النحاسي.'}
              </div>
            </InspectorSection>

            {selectedSpec ? (() => {
              const loc = localizeSubAssemblyPart(selectedSpec, locale);
              return (
                <StudioPartInspectCard
                  title={loc.title}
                  frenchName={loc.secondaryTitle}
                  focusLabel={commonCopy.focusBtn}
                  frenchNameClass="text-orange-700 dark:text-orange-300"
                  contextLabel={isFr ? 'Spécification' : 'المواصفات'}
                  contextValue={selectedSpec.spec}
                  contextValueClass="text-slate-800 dark:text-slate-200"
                  bodyText={isFr ? selectedSpec.frenchName : selectedSpec.engineeringPrinciple}
                  noteTitle={isFr ? 'Sécurité & Protection' : 'الأمان والحماية'}
                  noteText={isFr ? selectedSpec.frenchName : selectedSpec.safetyNote}
                  onFocus={() => handleFocusPreset(selectedSpec.cameraPreset)}
                />
              );
            })() : (
              <div className="text-xs text-slate-500 dark:text-slate-400 text-center py-4">
                {commonCopy.clickToInspectHint}
              </div>
            )}
          </div>
        ) : (
          <StudioPartsList
            locale={locale}
            parts={OIL_THERMOREGULATOR_PARTS}
            selectedPartId={selectedPartId}
            subtitleKey="frenchName"
            activeClassName="bg-orange-500/14 border border-orange-500/45 text-orange-950 dark:bg-orange-500/15 dark:border-orange-400/50 dark:text-white"
            onSelect={(part) => {
              setSelectedPartId(part.id);
              controllerRef.current?.setSelectedPart(part.id);
              handleFocusPreset(part.cameraPreset);
              setDrawerTab('INSPECT');
            }}
          />
        )}
      </InspectorDrawerShell>

      <UnifiedControlDock
        locale={locale}
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        dockTestId="oil-thermoregulator-dock"
        toggleTestId="oil-thermo-dock-toggle"
        positionClass={
          inspectorOpen ? 'right-3 left-3 lg:right-5 lg:left-[444px]' : 'inset-x-3 lg:inset-x-5'
        }
        title={headerCopy.thermoDockTitle}
        icon={<Thermometer className="w-3.5 h-3.5" />}
        accentClass="text-orange-700 dark:text-orange-400"
        telemetry={
          <span className="flex items-center gap-2 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap" dir="ltr">
            <span className={modeBadge.color}>{modeBadge.text}</span>
            <span>·</span>
            <span>PV:{telemetry.oilTempC.toFixed(1)}°C</span>
            <span>SV:{telemetry.setpointC.toFixed(0)}°C</span>
            <span>Flow:{telemetry.oilFlowLpm.toFixed(0)}L/m</span>
            <span>Eau:{telemetry.coolingSolenoidOpen ? 'ON' : 'OFF'}</span>
          </span>
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-2">
          <DockSection
            label={isFr ? 'Marche & Défauts (380V & Sécurité)' : 'التشغيل والأعطال (380V & Sécurité)'}
            icon={<Wrench className="w-3.5 h-3.5" />}
            accentClass="text-orange-700 dark:text-orange-300"
          >
            <DockButton
              onClick={() => setPowerOn((v) => !v)}
              active={powerOn}
              variant={powerOn ? 'success' : 'default'}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? powerOn
                    ? 'Sectionneur 380V ON'
                    : 'Sectionneur 380V OFF'
                  : powerOn
                    ? 'قاطع 380V ON'
                    : 'قاطع 380V OFF'}
              </span>
            </DockButton>

            <DockButton
              onClick={() => setCutawayOpen((v) => !v)}
              active={cutawayOpen}
              variant={cutawayOpen ? 'cutaway' : 'default'}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? cutawayOpen
                    ? 'Coupe Ouverte'
                    : 'Capot Fermé'
                  : cutawayOpen
                    ? 'مقطع مفتوح'
                    : 'غطاء مغلق'}
              </span>
            </DockButton>

            <DockButton
              onClick={() => setBakeliteShearOverheat((v) => !v)}
              active={bakeliteShearOverheat}
              variant={bakeliteShearOverheat ? 'active' : 'default'}
            >
              <Droplets className="w-3.5 h-3.5" />
              <span>{isFr ? 'Cisaillement Vis (+Eau)' : 'احتكاك الفيس (+تبريد)'}</span>
            </DockButton>

            <DockButton
              onClick={() => setLowOilFault((v) => !v)}
              active={lowOilFault}
              variant={lowOilFault ? 'danger' : 'default'}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? lowOilFault
                    ? 'Rétablir Niveau'
                    : 'Niveau Bas (FC)'
                  : lowOilFault
                    ? 'إنهاء هبوط الزيت'
                    : 'هبوط الزيت (FC)'}
              </span>
            </DockButton>
          </DockSection>

          <DockSection
            label={isFr ? 'Consigne Température (SV)' : 'ضبط الحرارة المستهدفة (SV)'}
            icon={<Flame className="w-3.5 h-3.5" />}
            accentClass="text-orange-700 dark:text-orange-300"
          >
            <OneUiRangeSlider
              compact
              id="oil-thermo-setpoint-slider"
              testId="oil-thermo-setpoint-slider"
              label={isFr ? 'Température Huile SV' : 'درجة حرارة الزيت SV'}
              ariaLabel={isFr ? 'Température consigne SV' : 'درجة حرارة الزيت المستهدفة SV'}
              icon={<Flame className="w-3.5 h-3.5" />}
              readout={`${setpointC}°C`}
              readoutTone={
                setpointC >= 115
                  ? 'danger'
                  : setpointC >= 80 && setpointC <= 100
                    ? 'ok'
                    : 'warn'
              }
              min={OIL_THERMO_CONSTANTS.minSetpointC}
              max={OIL_THERMO_CONSTANTS.maxSetpointC}
              step={5}
              value={setpointC}
              onChange={setSetpointC}
              ticks={[
                {
                  value: OIL_THERMO_CONSTANTS.minSetpointC,
                  label: `${OIL_THERMO_CONSTANTS.minSetpointC}°`,
                },
                {
                  value: OIL_THERMO_CONSTANTS.nominalSetpointC,
                  label: `${OIL_THERMO_CONSTANTS.nominalSetpointC}°`,
                },
                {
                  value: OIL_THERMO_CONSTANTS.maxSetpointC,
                  label: `${OIL_THERMO_CONSTANTS.maxSetpointC}°`,
                },
              ]}
            />
          </DockSection>
        </div>

        <DockCameraRail
          locale={locale}
          label={commonCopy.cameraAnglesLabel}
          options={presetButtons}
          activeId={activePreset}
          onSelect={handleFocusPreset}
          accentClass="text-orange-700 dark:text-orange-300"
        />
      </UnifiedControlDock>
    </div>
  );
};
