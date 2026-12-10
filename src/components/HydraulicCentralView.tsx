import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  Gauge,
  Image as ImageIcon,
  Layers,
  Power,
  Scissors,
  ShieldAlert,
  Thermometer,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  DockButton,
  DockCameraRail,
  DockSection,
  UnifiedControlDock,
} from './UnifiedControlDock';
import {
  OneUiRangeSlider,
  OneUiSliderReadoutTone,
} from './OneUiRangeSlider';
import {
  InspectorDrawerShell,
  InspectorSection,
} from './InspectorShell';
import { ImageLightboxModal } from './ImageLightboxModal';
import {
  StudioCanvasStage,
  StudioEmptyPhotoPlaceholder,
  StudioPartInspectCard,
  StudioPartsList,
  StudioReferencePhotoCard,
  StudioSegmentedCapsules,
  useStudioSceneView,
} from './StudioViewCommon';
import {
  BillionCycleStageId,
  HYDRAULIC_CENTRAL_PARTS,
  HYDRAULIC_CENTRAL_REFERENCE_ASSETS,
  HydraulicCentralCameraPresetId,
  HydraulicCentralPartId,
  HydraulicCentralState,
  HydraulicDemandMode,
  INITIAL_HYDRAULIC_CENTRAL_STATE,
  findHydraulicCentralPartById,
} from '../three/assemblies/hydraulicCentralState';
import {
  HydraulicCentralHoverInfo,
  HydraulicCentralSceneController,
} from '../three/hydraulicCentralScene';
import { IsoHydraulicSchematic } from './IsoHydraulicSchematic';

import {
  HYDRAULIC_CENTRAL_PRESETS_I18N,
  HYDRAULIC_DEMAND_I18N,
  SUB_ASSEMBLY_COMMON_I18N,
  SUB_ASSEMBLY_HEADERS_I18N,
  localizeSubAssemblyPart,
} from '../data/subAssembliesI18n';
import type { AppLocale } from '../utils/workspaceLocales';

interface HydraulicCentralViewProps {
  locale?: AppLocale;
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

const HydMetricCard: React.FC<{
  label: string;
  value: string;
  valueClass: string;
}> = ({ label, value, valueClass }) => (
  <div className="rounded-2xl bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-black/25 dark:border-white/[0.07] p-2.5">
    <div className="text-[10px] text-slate-500 dark:text-slate-400">{label}</div>
    <div className={`font-mono font-bold mt-0.5 ${valueClass}`} dir="ltr">
      {value}
    </div>
  </div>
);

const HydFaultSlider: React.FC<{
  label: string;
  readout: string;
  readoutTone?: OneUiSliderReadoutTone;
  testId: string;
  ariaLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
}> = ({
  label,
  readout,
  readoutTone = 'neutral',
  testId,
  ariaLabel,
  min,
  max,
  step,
  value,
  onChange,
}) => (
  <OneUiRangeSlider
    label={label}
    readout={readout}
    readoutTone={readoutTone}
    testId={testId}
    ariaLabel={ariaLabel}
    min={min}
    max={max}
    step={step}
    value={value}
    onChange={onChange}
  />
);

export const HydraulicCentralView: React.FC<HydraulicCentralViewProps> = ({
  locale = 'ar',
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const isFr = locale === 'fr';
  const commonCopy = SUB_ASSEMBLY_COMMON_I18N[locale];
  const headerCopy = SUB_ASSEMBLY_HEADERS_I18N[locale];
  const presetButtons = HYDRAULIC_CENTRAL_PRESETS_I18N[locale];
  const demandButtons = HYDRAULIC_DEMAND_I18N[locale];
  const [motorRunning, setMotorRunning] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.motorRunning,
  );
  const [motorExplodedView, setMotorExplodedView] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.motorExplodedView,
  );
  const [pumpCartridgeExploded, setPumpCartridgeExploded] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.pumpCartridgeExploded,
  );
  const [suctionValveOpenPct, setSuctionValveOpenPct] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.suctionValveOpenPct,
  );
  const [pumpCutaway, setPumpCutaway] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.pumpCutaway,
  );
  const [accumCutaway, setAccumCutaway] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.accumCutaway,
  );
  const [tankCutaway] = useState(INITIAL_HYDRAULIC_CENTRAL_STATE.tankCutaway);
  const [n2PrechargeBar, setN2PrechargeBar] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.n2PrechargeBar,
  );
  const [reliefSetpointBar, setReliefSetpointBar] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.reliefSetpointBar,
  );
  const [rupturedBladderFault, setRupturedBladderFault] = useState(false);
  const [accumIsolated, setAccumIsolated] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.accumIsolated,
  );
  const [accumSafetyPurged, setAccumSafetyPurged] = useState(false);
  const [circuitBlockedFault, setCircuitBlockedFault] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.circuitBlockedFault,
  );
  const [hpFilterCloggedFault, setHpFilterCloggedFault] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.hpFilterCloggedFault,
  );
  const [distributorCoilFault, setDistributorCoilFault] = useState(false);
  const [manualOverrideActive, setManualOverrideActive] = useState(false);
  const [machineCycleStage, setMachineCycleStage] =
    useState<BillionCycleStageId>(INITIAL_HYDRAULIC_CENTRAL_STATE.machineCycleStage);
  const [oilTempC, setOilTempC] = useState(INITIAL_HYDRAULIC_CENTRAL_STATE.oilTempC);
  const [coolerWaterOn, setCoolerWaterOn] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.coolerWaterOn,
  );
  const [oilLevelPct, setOilLevelPct] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.oilLevelPct,
  );
  const [cavitationDemoFault, setCavitationDemoFault] = useState(false);
  const [filterCloggedFault, setFilterCloggedFault] = useState(false);
  const [airInCylindersFault, setAirInCylindersFault] = useState(false);
  const [demandMode, setDemandMode] = useState<HydraulicDemandMode>('IDLE');

  const controlsBase = useMemo(
    () => ({
      motorRunning,
      motorExplodedView,
      pumpCartridgeExploded,
      suctionValveOpenPct,
      pumpCutaway,
      accumCutaway,
      tankCutaway,
      n2PrechargeBar,
      reliefSetpointBar,
      rupturedBladderFault,
      accumIsolated,
      accumSafetyPurged,
      circuitBlockedFault,
      hpFilterCloggedFault,
      distributorCoilFault,
      manualOverrideActive,
      machineCycleStage,
      oilTempC,
      coolerWaterOn,
      oilLevelPct,
      cavitationDemoFault,
      filterCloggedFault,
      airInCylindersFault,
      demandMode,
    }),
    [
      motorRunning,
      motorExplodedView,
      pumpCartridgeExploded,
      suctionValveOpenPct,
      pumpCutaway,
      accumCutaway,
      tankCutaway,
      n2PrechargeBar,
      reliefSetpointBar,
      rupturedBladderFault,
      accumIsolated,
      accumSafetyPurged,
      circuitBlockedFault,
      hpFilterCloggedFault,
      distributorCoilFault,
      manualOverrideActive,
      machineCycleStage,
      oilTempC,
      coolerWaterOn,
      oilLevelPct,
      cavitationDemoFault,
      filterCloggedFault,
      airInCylindersFault,
      demandMode,
    ],
  );

  const {
    canvasMountRef,
    telemetry,
    selectedPartId,
    setSelectedPartId,
    hoverInfo,
    activePreset,
    dockCollapsed,
    setDockCollapsed,
    drawerTab,
    setDrawerTab,
    modalAssetPath,
    setModalAssetPath,
    webglError,
    handleFocusPreset,
  } = useStudioSceneView<
    HydraulicCentralState,
    HydraulicCentralPartId,
    HydraulicCentralHoverInfo,
    typeof controlsBase,
    HydraulicCentralCameraPresetId,
    HydraulicCentralSceneController,
    'INSPECT' | 'ISO' | 'FAULTS' | 'PARTS' | 'PHOTOS',
    typeof controlsBase & { selectedPartId: HydraulicCentralPartId | null }
  >({
    initialState: INITIAL_HYDRAULIC_CENTRAL_STATE,
    initialPreset: 'ISOMETRIC',
    initialDrawerTab: 'INSPECT',
    inspectTab: 'INSPECT',
    initialSelectedPartId: 'n2_accumulator',
    webglErrorMessage: commonCopy.webglErrorGeneric,
    onInspectorOpenChange,
    createController: (mountEl, initState, cbs) =>
      new HydraulicCentralSceneController(mountEl, initState, cbs),
    controls: controlsBase,
    mapControls: (c, pid) => ({ ...c, selectedPartId: pid }),
  });

  const selectedPart = useMemo(
    () => findHydraulicCentralPartById(selectedPartId),
    [selectedPartId],
  );
  const hoveredPart = useMemo(
    () => (hoverInfo ? findHydraulicCentralPartById(hoverInfo.partId) : null),
    [hoverInfo],
  );
  const activeModalAsset = useMemo(
    () =>
      HYDRAULIC_CENTRAL_REFERENCE_ASSETS.find((a) => a.path === modalAssetPath) ?? null,
    [modalAssetPath],
  );

  const totalFlowLpm = telemetry.pumpFlowLpm + telemetry.accumDischargeLpm;

  const faultToggleButtons = [
    {
      testId: 'fault-ruptured-vessie',
      active: rupturedBladderFault,
      activeClass: 'bg-rose-500/14 border-rose-500/50 text-rose-900 dark:bg-rose-500/25 dark:border-rose-400/70 dark:text-rose-100',
      label: isFr ? 'Vessie Percée (N2)' : 'تمزق الكيس (Vessie)',
      onClick: () => setRupturedBladderFault((v) => !v),
    },
    {
      testId: 'fault-cavitation-dp',
      active: cavitationDemoFault,
      activeClass: 'bg-amber-500/16 border-amber-500/50 text-amber-950 dark:bg-amber-500/25 dark:border-amber-400/70 dark:text-amber-100',
      label: isFr ? 'Cavitation Aspiration' : 'تكهّف السحب',
      onClick: () => setCavitationDemoFault((v) => !v),
    },
    {
      testId: 'fault-filter-clogged',
      active: filterCloggedFault,
      activeClass: 'bg-rose-500/14 border-rose-500/50 text-rose-900 dark:bg-rose-500/25 dark:border-rose-400/70 dark:text-rose-100',
      label: isFr ? 'Colmatage Filtre Retour' : 'اختناق فلتر الرجوع',
      onClick: () => setFilterCloggedFault((v) => !v),
    },
    {
      testId: 'fault-circuit-blocked',
      active: circuitBlockedFault,
      activeClass: 'bg-rose-500/14 border-rose-500/50 text-rose-900 dark:bg-rose-500/25 dark:border-rose-400/70 dark:text-rose-100',
      label: isFr ? `Circuit Bloqué (${reliefSetpointBar}B)` : `انسداد الدائرة (${reliefSetpointBar}B)`,
      onClick: () => setCircuitBlockedFault((v) => !v),
    },
    {
      testId: 'fault-hp-filter',
      active: hpFilterCloggedFault,
      activeClass: 'bg-amber-500/16 border-amber-500/50 text-amber-950 dark:bg-amber-500/25 dark:border-amber-400/70 dark:text-amber-100',
      label: isFr ? 'Colmatage Filtre HP' : 'اختناق فلتر HP',
      onClick: () => setHpFilterCloggedFault((v) => !v),
    },
    {
      testId: 'fault-air-bleeder',
      active: airInCylindersFault,
      activeClass: 'bg-orange-500/16 border-orange-500/50 text-orange-950 dark:bg-orange-500/25 dark:border-orange-400/70 dark:text-orange-100',
      label: isFr
        ? airInCylindersFault
          ? 'Purger Purgeur'
          : 'Air Circuit (Broutage)'
        : airInCylindersFault
          ? 'تنفيس Purgeur'
          : 'حقن هواء (Broutage)',
      onClick: () => setAirInCylindersFault((v) => !v),
    },
    {
      testId: 'fault-coil-burnt',
      active: distributorCoilFault,
      activeClass: 'bg-rose-500/14 border-rose-500/50 text-rose-900 dark:bg-rose-500/25 dark:border-rose-400/70 dark:text-rose-100',
      label: isFr ? 'Bobine 24V HS' : 'عطل بوبينة الموزع 24V',
      onClick: () => setDistributorCoilFault((v) => !v),
    },
    {
      testId: 'hyd-manual-override-btn',
      active: manualOverrideActive,
      ariaPressed: manualOverrideActive,
      activeClass: 'bg-amber-500/16 border-amber-500/50 text-amber-950 dark:bg-amber-500/25 dark:border-amber-400/70 dark:text-amber-100 font-bold',
      label: isFr
        ? manualOverrideActive
          ? 'Relâcher Manuel'
          : 'Poussée Manuelle (Clé Allen)'
        : manualOverrideActive
          ? 'إفلات الدفع اليدوي'
          : 'دفع يدوي طارئ (Clé Allen)',
      onClick: () => {
        setManualOverrideActive((v) => !v);
        handleFocusPreset('BLOC_POMPE_DISTRIB');
      },
    },
  ];

  return (
    <div
      data-testid="hydraulic-central-workspace"
      data-circuit-phase={telemetry.circuitPhase}
      data-motor-running={telemetry.motorRunning ? 'true' : 'false'}
      data-motor-exploded={motorExplodedView ? 'true' : 'false'}
      data-suction-tripped={telemetry.suctionValveSwitchTripped ? 'true' : 'false'}
      data-float-contact={telemetry.floatContactState}
      data-filter-fc={telemetry.filterInternalLimitSwitch}
      data-filter-bypass={telemetry.filterBypassOpen ? 'true' : 'false'}
      data-cavitation={telemetry.cavitationActive ? 'true' : 'false'}
      data-filter-clogged={telemetry.filterCloggedTripped ? 'true' : 'false'}
      data-air-bleed={airInCylindersFault ? 'true' : 'false'}
      data-pressure-bar={telemetry.systemPressureBar}
      data-pump-header-bar={telemetry.pumpHeaderPressureBar}
      data-accum-bar={telemetry.accumPressureBar}
      data-check-valve={telemetry.checkValveOpen ? 'OPEN' : 'CLOSED'}
      data-unloading={telemetry.unloadingValveOpen ? 'ON' : 'OFF'}
      data-accum-isolated={telemetry.accumIsolated ? 'true' : 'false'}
      data-relief-dump={telemetry.reliefValveDumping ? 'true' : 'false'}
      data-relief-setpoint={reliefSetpointBar}
      data-cartridge-exploded={pumpCartridgeExploded ? 'true' : 'false'}
      data-manual-override={manualOverrideActive ? 'true' : 'false'}
      data-cycle-stage={machineCycleStage}
      className="relative w-full h-full bg-[#0d1219]"
    >
      <StudioCanvasStage
        locale={locale}
        canvasMountRef={canvasMountRef}
        canvasTestId="hydraulic-central-canvas"
        webglError={webglError}
        hoverInfo={hoverInfo}
        hoveredPart={hoveredPart}
      />

      {/* Organized One UI 8 Slide-Out Engineering Inspector Drawer */}
      <InspectorDrawerShell
        locale={locale}
        open={inspectorOpen}
        onClose={() => onInspectorOpenChange(false)}
        testId="hydraulic-central-inspector"
        ariaLabel={headerCopy.hydAria}
        widthClass="w-[416px]"
        title={headerCopy.hydTitle}
        subtitle={headerCopy.hydSubtitle}
        icon={<Gauge className="w-4 h-4" />}
        iconToneClass="bg-blue-500/12 text-blue-700 border-blue-500/25 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/25"
        activeTab={drawerTab}
        onTabChange={(id) =>
          setDrawerTab(id as 'INSPECT' | 'ISO' | 'FAULTS' | 'PARTS' | 'PHOTOS')
        }
        tabs={[
          { id: 'INSPECT', label: isFr ? 'Mesures' : 'القياسات', testId: 'hyd-tab-inspect' },
          { id: 'ISO', label: isFr ? 'Schéma ISO' : 'الشيمه ISO', testId: 'hyd-tab-iso' },
          { id: 'FAULTS', label: isFr ? 'Défauts' : 'الأعطال', testId: 'hyd-tab-faults' },
          { id: 'PARTS', label: commonCopy.tabParts, count: HYDRAULIC_CENTRAL_PARTS.length, testId: 'hyd-tab-parts' },
          { id: 'PHOTOS', label: commonCopy.tabPhotos, count: HYDRAULIC_CENTRAL_REFERENCE_ASSETS.length, testId: 'hyd-tab-photos' },
        ]}
      >
        {drawerTab === 'INSPECT' && (
          <>
            <InspectorSection
              title="القياسات الهيدروليكية والفيزيائية الحية"
              meta={`${telemetry.systemPressureBar} Bar · ${totalFlowLpm} L/min`}
              icon={<Gauge className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300 shrink-0" />}
            >
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <HydMetricCard
                  label="كتلة المضخة (P0 · Clapet)"
                  value={`P0:${telemetry.pumpHeaderPressureBar}B · ${telemetry.checkValveOpen ? 'OPEN' : 'LOCK'} · Vide:${telemetry.unloadingValveOpen ? 'ON' : 'OFF'}`}
                  valueClass={
                    telemetry.reliefValveDumping
                      ? 'text-rose-600 dark:text-rose-400'
                      : telemetry.unloadingValveOpen
                        ? 'text-cyan-700 dark:text-cyan-300'
                        : 'text-amber-700 dark:text-amber-300'
                  }
                />
                <HydMetricCard
                  label="قارورة N2 وانكماش الكيس"
                  value={`${telemetry.accumPressureBar}B · Indent ${telemetry.accumBladderIndentationPct}%`}
                  valueClass="text-blue-700 dark:text-blue-300"
                />
                <HydMetricCard
                  label="الموزع P/T/A/B + فلتر HP"
                  value={`Tiroir:${Math.abs(telemetry.distributorSpoolPos) > 0.15 ? 'P→A' : '0'} · ΔP:${telemetry.hpFilterDeltaPBar}B`}
                  valueClass={
                    hpFilterCloggedFault
                      ? 'text-rose-600 dark:text-rose-400'
                      : Math.abs(telemetry.distributorSpoolPos) > 0.15
                        ? 'text-purple-700 dark:text-purple-300'
                        : 'text-slate-700 dark:text-slate-300'
                  }
                />
                <HydMetricCard
                  label="نيفو الخزان + السوندة"
                  value={`${telemetry.floatContactState} · ${telemetry.tempProbeResistanceOhm}Ω`}
                  valueClass={
                    telemetry.floatContactState === 'NC' ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-300'
                  }
                />
                <HydMetricCard
                  label="رادياتير الزيت والماء"
                  value={`${telemetry.coolerOilInTempC}→${telemetry.coolerOilOutTempC}°C | ${telemetry.coolerWaterInTempC}→${telemetry.coolerWaterOutTempC}°C`}
                  valueClass="text-cyan-700 dark:text-cyan-300"
                />
                <HydMetricCard
                  label="فلتر الرجوع + قاطع FC"
                  value={`${telemetry.filterBladderInflationPct}% · FC:${telemetry.filterInternalLimitSwitch}`}
                  valueClass={
                    telemetry.filterCloggedTripped
                      ? 'text-rose-600 dark:text-rose-400'
                      : telemetry.cavitationActive
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                  }
                />
              </div>

              <div className="rounded-2xl bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-black/25 dark:border-white/[0.07] px-3 py-2 text-[11px] text-slate-800 dark:text-slate-200 leading-relaxed">
                {telemetry.statusArabic}
              </div>
            </InspectorSection>

            {selectedPart && (() => {
              const loc = localizeSubAssemblyPart({
                ...selectedPart,
                spec: selectedPart.roleArabic,
                maintenanceNote: selectedPart.safetyNoteArabic,
              }, locale);
              return (
                <StudioPartInspectCard
                  title={loc.title}
                  frenchName={loc.secondaryTitle}
                  focusLabel={commonCopy.focusBtn}
                  frenchNameClass="text-blue-700 dark:text-blue-300"
                  bodyText={loc.spec}
                  noteTitle={commonCopy.maintenanceNoteTitle}
                  noteText={loc.note}
                  onFocus={() => handleFocusPreset(selectedPart.cameraPreset)}
                />
              );
            })()}
          </>
        )}

        {drawerTab === 'ISO' && (
          <InspectorSection
            title="الشيمه الهيدروليكية الحية (ISO 1219)"
            meta={`${telemetry.pumpHeaderPressureBar} / ${telemetry.systemPressureBar} Bar`}
            icon={<Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0" />}
          >
            <IsoHydraulicSchematic
              state={telemetry}
              onSelectStage={(stage, recDemand) => {
                setMachineCycleStage(stage);
                setDemandMode(recDemand);
              }}
            />
          </InspectorSection>
        )}

        {drawerTab === 'FAULTS' && (
          <InspectorSection
            title="مختبر الأعطال والإنترلوك والفيزياء"
            icon={<Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />}
          >
            <div className="space-y-3">
              <HydFaultSlider
                label="فتحة فانة السحب (SFERALOCK + SOLDO FC)"
                readout={`${suctionValveOpenPct}% ${suctionValveOpenPct < 95 ? '(LOCKOUT!)' : '(OPEN)'}`}
                readoutTone={suctionValveOpenPct < 95 ? 'danger' : 'ok'}
                testId="slider-suction-valve"
                ariaLabel="فتحة فانة السحب مع قاطع Fin de course"
                min={0}
                max={100}
                step={5}
                value={suctionValveOpenPct}
                onChange={setSuctionValveOpenPct}
              />
              <HydFaultSlider
                label="ضغط غاز الآزوت P0 (Azote N2 فقط)"
                readout={`${n2PrechargeBar} Bar`}
                readoutTone={n2PrechargeBar < 55 ? 'danger' : 'neutral'}
                testId="slider-n2-precharge"
                ariaLabel="ضغط شحن الآزوت P0"
                min={20}
                max={120}
                step={5}
                value={n2PrechargeBar}
                onChange={setN2PrechargeBar}
              />
              <HydFaultSlider
                label="حرارة زيت SG-127 + سوندة PT100"
                readout={`${Math.round(oilTempC)}°C (${telemetry.tempProbeResistanceOhm}Ω)`}
                readoutTone={oilTempC >= 60 ? 'danger' : 'warn'}
                testId="slider-oil-temp"
                ariaLabel="حرارة زيت الهيدروليك"
                min={30}
                max={78}
                step={1}
                value={Math.round(oilTempC)}
                onChange={setOilTempC}
              />
              <HydFaultSlider
                label="مستوى الزيت بالخزان (NO→NC تحت 35%)"
                readout={`${oilLevelPct}% (${telemetry.floatContactState})`}
                readoutTone={oilLevelPct < 35 ? 'danger' : 'ok'}
                testId="slider-oil-level"
                ariaLabel="مستوى الزيت في الخزان"
                min={15}
                max={100}
                step={5}
                value={oilLevelPct}
                onChange={setOilLevelPct}
              />
              <HydFaultSlider
                label="ضبط صمام الأمان (Limiteur de pression)"
                readout={`${reliefSetpointBar} Bar · Lift ${Math.round((telemetry.reliefValveLift01 ?? 0) * 100)}%`}
                readoutTone={telemetry.reliefValveDumping ? 'danger' : 'warn'}
                testId="slider-relief-setpoint"
                ariaLabel="ضبط حد صمام الأمان Limiteur de pression"
                min={120}
                max={190}
                step={5}
                value={reliefSetpointBar}
                onChange={setReliefSetpointBar}
              />

              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                {faultToggleButtons.map((btn) => (
                  <button
                    key={btn.testId}
                    type="button"
                    data-testid={btn.testId}
                    aria-pressed={btn.ariaPressed}
                    onClick={btn.onClick}
                    className={`px-2.5 py-2 rounded-2xl border text-right cursor-pointer transition-colors ${
                      btn.active ? btn.activeClass : 'oneui-soft-row text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          </InspectorSection>
        )}

        {drawerTab === 'PARTS' && (
          <InspectorSection title={isFr ? 'Organes Circuit Hydraulique' : 'مكونات الدائرة الهيدروليكية'}>
            <StudioPartsList
              locale={locale}
              parts={HYDRAULIC_CENTRAL_PARTS}
              selectedPartId={selectedPartId}
              subtitleKey="none"
              activeClassName="bg-blue-500/14 border border-blue-500/45 text-blue-950 dark:bg-blue-500/20 dark:border-blue-400/55 dark:text-blue-100 font-semibold"
              onSelect={(p) => {
                setSelectedPartId(p.id);
                handleFocusPreset(p.cameraPreset);
                setDrawerTab('INSPECT');
              }}
            />
          </InspectorSection>
        )}

        {drawerTab === 'PHOTOS' && (
          <InspectorSection
            testId="hyd-reference-gallery"
            title={
              isFr
                ? `Références Atelier (${HYDRAULIC_CENTRAL_REFERENCE_ASSETS.length} photos)`
                : `المراجع الواقعية (${HYDRAULIC_CENTRAL_REFERENCE_ASSETS.length} صورة)`
            }
            icon={<ImageIcon className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-300 shrink-0" />}
          >
            <div className="grid grid-cols-2 gap-2.5">
              {HYDRAULIC_CENTRAL_REFERENCE_ASSETS.map((ref) =>
                ref.path ? (
                  <StudioReferencePhotoCard
                    key={ref.id}
                    testId={`ref-card-${ref.id}`}
                    src={ref.path}
                    alt={ref.title}
                    title={ref.title}
                    subtitle={ref.subtitle}
                    onClick={() => setModalAssetPath(ref.path)}
                    className="border-slate-900/10 hover:border-blue-500/60 dark:border-white/[0.08] dark:hover:border-blue-400/60"
                    imgClassName="w-full h-24 object-contain bg-white p-0.5"
                  />
                ) : (
                  <StudioEmptyPhotoPlaceholder
                    key={ref.id}
                    cardTestId={`ref-card-${ref.id}`}
                    slotTestId={`empty-ref-slot-${ref.id}`}
                    title={ref.title}
                    subtitle={ref.subtitle}
                    emptySlotLabel={commonCopy.emptyPhotoSlot}
                  />
                ),
              )}
            </div>
          </InspectorSection>
        )}
      </InspectorDrawerShell>

      {/* Unified Bottom Hydraulic Central Control Dock */}
      <UnifiedControlDock
        locale={locale}
        title={headerCopy.hydDockTitle}
        icon={<Gauge className="w-3.5 h-3.5" />}
        accentClass="text-blue-700 dark:text-blue-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        positionClass={
          inspectorOpen ? 'right-3 left-3 lg:right-5 lg:left-[444px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="hydraulic-control-dock"
        toggleTestId="hydraulic-dock-toggle"
        telemetry={
          <>
            <span
              className="inline-flex items-center gap-2 text-[11px] font-mono whitespace-nowrap"
              dir="ltr"
            >
              <span className="text-amber-700 dark:text-amber-300 font-bold">
                P0:{telemetry.pumpHeaderPressureBar}B
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="text-blue-700 dark:text-blue-300 font-bold">
                Acc:{telemetry.accumPressureBar}B
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span
                className={
                  telemetry.checkValveOpen
                    ? 'text-emerald-700 dark:text-emerald-300 font-bold'
                    : 'text-amber-700 dark:text-amber-300 font-bold'
                }
              >
                Clapet:{telemetry.checkValveOpen ? 'OPEN' : 'LOCK'}
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span
                className={
                  telemetry.unloadingValveOpen ? 'text-cyan-700 dark:text-cyan-300 font-bold' : 'text-slate-500 dark:text-slate-400'
                }
              >
                Vide:{telemetry.unloadingValveOpen ? 'ON' : 'OFF'}
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span
                className={
                  telemetry.floatContactState === 'NC'
                    ? 'text-rose-600 dark:text-rose-400 font-bold'
                    : 'text-emerald-700 dark:text-emerald-300'
                }
              >
                Lvl:{telemetry.floatContactState}
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span
                className={
                  telemetry.highTempWarning ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-emerald-700 dark:text-emerald-300'
                }
              >
                <Thermometer className="w-3 h-3 inline mr-0.5" />
                {Math.round(telemetry.oilTempC)}°C
              </span>
            </span>

            {telemetry.cavitationActive && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-400 text-[11px] font-bold text-amber-900 dark:bg-amber-500/20 dark:border-amber-400/60 dark:text-amber-200 shrink-0">
                <AlertTriangle className="w-3 h-3" />
                <span>تكهّف!</span>
              </span>
            )}
          </>
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-2">
          <DockSection
            label={isFr ? 'Marche, Sécurité & Demande' : 'التشغيل والأمان والطلب'}
            icon={<Power className="w-3.5 h-3.5" />}
            accentClass="text-emerald-700 dark:text-emerald-300"
          >
            <DockButton
              data-testid="hyd-motor-toggle"
              aria-pressed={telemetry.motorRunning}
              variant={telemetry.motorRunning ? 'success' : 'danger'}
              onClick={() => setMotorRunning((v) => !v)}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? telemetry.motorRunning
                    ? 'Moteur 18.5 kW ON'
                    : telemetry.motorLockedOutReasonAr
                      ? 'Verrouillé Interlock !'
                      : 'Moteur Arrêté'
                  : telemetry.motorRunning
                    ? 'المحرك 18.5 kW ON'
                    : telemetry.motorLockedOutReasonAr
                      ? 'مقفل إنترلوك!'
                      : 'المحرك متوقف'}
              </span>
            </DockButton>

            <DockButton
              data-testid="hyd-suction-fc-btn"
              aria-pressed={suctionValveOpenPct < 95}
              variant={suctionValveOpenPct >= 95 ? 'success' : 'danger'}
              onClick={() => setSuctionValveOpenPct((v) => (v >= 95 ? 0 : 100))}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? suctionValveOpenPct >= 95
                    ? 'Aspiration OPEN'
                    : 'Aspiration CLOSED'
                  : suctionValveOpenPct >= 95
                    ? 'السحب OPEN'
                    : 'السحب CLOSED'}
              </span>
            </DockButton>

            <DockButton
              data-testid="hyd-accum-isolate-btn"
              aria-pressed={accumIsolated}
              variant={accumIsolated ? 'active' : 'default'}
              onClick={() => setAccumIsolated((v) => !v)}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? accumIsolated
                    ? 'N2 Isolé (Fermé)'
                    : 'Isoler N2'
                  : accumIsolated
                    ? 'عزل N2 مغلق'
                    : 'عزل N2'}
              </span>
            </DockButton>

            <DockButton
              data-testid="hyd-accum-purge-btn"
              aria-pressed={accumSafetyPurged}
              variant={accumSafetyPurged ? 'danger' : 'default'}
              onClick={() => setAccumSafetyPurged((v) => !v)}
            >
              <Wind className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? accumSafetyPurged
                    ? 'Purge (0B)'
                    : 'Purge Sécurité'
                  : accumSafetyPurged
                    ? 'Purge (0B)'
                    : 'تفريغ Purge'}
              </span>
            </DockButton>

            <StudioSegmentedCapsules
              ariaLabel={isFr ? 'Demande cycle hydraulique' : 'طلب الدورة الهيدروليكية'}
              options={demandButtons}
              activeId={demandMode}
              onSelect={setDemandMode}
            />
          </DockSection>

          <DockSection
            label={isFr ? 'Coupes & Diagnostic' : 'المقاطع والتشخيص'}
            icon={<Scissors className="w-3.5 h-3.5" />}
            accentClass="text-amber-700 dark:text-amber-300"
          >
            <DockButton
              data-testid="hyd-cutaway-accum"
              aria-pressed={accumCutaway}
              variant={accumCutaway ? 'cutaway' : 'default'}
              onClick={() => setAccumCutaway((v) => !v)}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{isFr ? 'Coupe N2' : 'مقطع الآزوت'}</span>
            </DockButton>

            <DockButton
              data-testid="hyd-cutaway-pump"
              aria-pressed={pumpCutaway}
              variant={pumpCutaway ? 'cutaway' : 'default'}
              onClick={() => setPumpCutaway((v) => !v)}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{isFr ? 'Coupe Palettes' : 'مقطع الريش'}</span>
            </DockButton>

            <DockButton
              data-testid="hyd-motor-exploded-btn"
              aria-pressed={motorExplodedView}
              variant={motorExplodedView ? 'active' : 'default'}
              onClick={() => {
                setMotorExplodedView((v) => !v);
                handleFocusPreset('VANE_PUMP_CUTAWAY');
              }}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? motorExplodedView
                    ? 'Assembler Accoupl.'
                    : 'Éclater Accoupl.'
                  : motorExplodedView
                    ? 'تجميع القارنة'
                    : 'تفكيك القارنة'}
              </span>
            </DockButton>

            <DockButton
              data-testid="hyd-cartridge-exploded-btn"
              aria-pressed={pumpCartridgeExploded}
              variant={pumpCartridgeExploded ? 'cutaway' : 'default'}
              onClick={() => {
                setPumpCartridgeExploded((v) => !v);
                setPumpCutaway(true);
                handleFocusPreset('VANE_PUMP_CUTAWAY');
              }}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? pumpCartridgeExploded
                    ? 'Monter Cartouche'
                    : 'Déposer Cartouche'
                  : pumpCartridgeExploded
                    ? 'تركيب الكارطوش'
                    : 'فك الكارطوش'}
              </span>
            </DockButton>

            <DockButton
              data-testid="hyd-iso-open-btn"
              aria-pressed={inspectorOpen && drawerTab === 'ISO'}
              variant={inspectorOpen && drawerTab === 'ISO' ? 'active' : 'default'}
              onClick={() => {
                setDrawerTab('ISO');
                onInspectorOpenChange(true);
              }}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isFr ? 'Schéma ISO' : 'الشيمه ISO'}</span>
            </DockButton>

            <DockButton
              data-testid="hyd-cooler-toggle"
              aria-pressed={coolerWaterOn}
              variant={coolerWaterOn ? 'active' : 'default'}
              onClick={() => setCoolerWaterOn((v) => !v)}
            >
              <Droplets className="w-3.5 h-3.5" />
              <span>{isFr ? `Échangeur ${coolerWaterOn ? 'ON' : 'OFF'}` : `المبرد ${coolerWaterOn ? 'ON' : 'OFF'}`}</span>
            </DockButton>

            <DockButton
              data-testid="hyd-bleed-btn"
              aria-pressed={airInCylindersFault}
              variant={airInCylindersFault ? 'danger' : 'default'}
              onClick={() => setAirInCylindersFault((v) => !v)}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? airInCylindersFault
                    ? 'Purger Air'
                    : 'Broutage'
                  : airInCylindersFault
                    ? 'نزع الهواء'
                    : 'Broutage'}
              </span>
            </DockButton>
          </DockSection>
        </div>

        <DockCameraRail
          locale={locale}
          label={commonCopy.cameraAnglesLabel}
          options={presetButtons.map((p) => ({
            id: p.id,
            label: p.label,
            testId: `hyd-preset-${p.id}`,
          }))}
          activeId={activePreset}
          onSelect={handleFocusPreset}
          accentClass="text-blue-700 dark:text-blue-300"
        />
      </UnifiedControlDock>

      {activeModalAsset && activeModalAsset.path && (
        <ImageLightboxModal
          src={activeModalAsset.path}
          alt={activeModalAsset.title}
          title={activeModalAsset.title}
          subtitle={activeModalAsset.subtitle}
          lightImageBg
          onClose={() => setModalAssetPath(null)}
        />
      )}
    </div>
  );
};
