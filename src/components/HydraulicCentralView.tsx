import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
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
  X,
  Zap,
} from 'lucide-react';
import {
  DockButton,
  DockCameraRail,
  DockSection,
  UnifiedControlDock,
} from './UnifiedControlDock';
import {
  InspectorDrawerShell,
  InspectorSection,
} from './InspectorShell';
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

interface HydraulicCentralViewProps {
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

const PRESET_BUTTONS: { id: HydraulicCentralCameraPresetId; label: string }[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'BLOC_POMPE_DISTRIB', label: 'كتلة المضخة والموزع P/T/A/B' },
  { id: 'ACCUMULATOR_CUTAWAY', label: 'قارورة الآزوت N2' },
  { id: 'VANE_PUMP_CUTAWAY', label: 'مضخة الريش والقارنة' },
  { id: 'SUCTION_INTERLOCK', label: 'فانة السحب + FC' },
  { id: 'TANK_COOLER_BLEED', label: 'الخزان SG-127 + الرادياتير والفلتر' },
];

const DEMAND_BUTTONS: { id: HydraulicDemandMode; label: string }[] = [
  { id: 'IDLE', label: 'استعداد/شحن' },
  { id: 'CLAMP_FAST', label: 'إغلاق سريع' },
  { id: 'INJECT_BURST', label: 'حقن فائق' },
];

export const HydraulicCentralView: React.FC<HydraulicCentralViewProps> = ({
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<HydraulicCentralSceneController | null>(null);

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
  const [tankCutaway, setTankCutaway] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.tankCutaway,
  );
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
  const [oilTempC, setOilTempC] = useState(
    INITIAL_HYDRAULIC_CENTRAL_STATE.oilTempC,
  );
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

  const [telemetry, setTelemetry] = useState<HydraulicCentralState>(
    INITIAL_HYDRAULIC_CENTRAL_STATE,
  );
  const [selectedPartId, setSelectedPartId] =
    useState<HydraulicCentralPartId | null>('n2_accumulator');
  const [hoverInfo, setHoverInfo] = useState<HydraulicCentralHoverInfo | null>(
    null,
  );
  const [activePreset, setActivePreset] =
    useState<HydraulicCentralCameraPresetId>('ISOMETRIC');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerTab, setDrawerTab] = useState<
    'INSPECT' | 'ISO' | 'FAULTS' | 'PARTS' | 'PHOTOS'
  >('INSPECT');
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: HydraulicCentralPartId | null) => {
      setSelectedPartId(partId);
      if (partId) {
        setDrawerTab('INSPECT');
        onInspectorOpenChange(true);
      }
    },
    [onInspectorOpenChange],
  );

  const callbacksRef = useRef({
    onSelectPart: handleSelectPart,
    onHoverPart: (info: HydraulicCentralHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: HydraulicCentralState) => setTelemetry(st),
    onWebglError: (msg: string) => setWebglError(msg),
  });
  callbacksRef.current = {
    onSelectPart: handleSelectPart,
    onHoverPart: (info: HydraulicCentralHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: HydraulicCentralState) => setTelemetry(st),
    onWebglError: (msg: string) => setWebglError(msg),
  };

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return undefined;
    try {
      const controller = new HydraulicCentralSceneController(
        mountEl,
        INITIAL_HYDRAULIC_CENTRAL_STATE,
        {
          onSelectPart: (pid) => callbacksRef.current.onSelectPart(pid),
          onHoverPart: (info) => callbacksRef.current.onHoverPart(info),
          onStateUpdate: (st) => callbacksRef.current.onStateUpdate(st),
          onWebglError: (msg) => callbacksRef.current.onWebglError(msg),
        },
      );
      controllerRef.current = controller;
      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch {
      setWebglError(
        'تعذّر تشغيل العرض ثلاثي الأبعاد للمحطة الهيدروليكية على هذا الجهاز.',
      );
      return undefined;
    }
  }, []);

  useEffect(() => {
    controllerRef.current?.applyControls({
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
      selectedPartId,
    });
  }, [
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
    selectedPartId,
  ]);

  const handleFocusPreset = useCallback(
    (preset: HydraulicCentralCameraPresetId) => {
      setActivePreset(preset);
      controllerRef.current?.focusPreset(preset);
    },
    [],
  );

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
      HYDRAULIC_CENTRAL_REFERENCE_ASSETS.find(
        (a) => a.path === modalAssetPath,
      ) ?? null,
    [modalAssetPath],
  );

  const totalFlowLpm = telemetry.pumpFlowLpm + telemetry.accumDischargeLpm;

  return (
    <div
      data-testid="hydraulic-central-workspace"
      data-circuit-phase={telemetry.circuitPhase}
      data-motor-running={telemetry.motorRunning ? 'true' : 'false'}
      data-motor-exploded={motorExplodedView ? 'true' : 'false'}
      data-suction-tripped={
        telemetry.suctionValveSwitchTripped ? 'true' : 'false'
      }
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
      <div
        ref={canvasMountRef}
        data-testid="hydraulic-central-canvas"
        className="absolute inset-0 w-full h-full"
      />

      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d1219] p-6">
          <div className="max-w-md p-6 rounded-xl bg-[#131b26] border border-slate-700 text-center space-y-2">
            <h2 className="text-base font-bold text-amber-300">
              تعذّر تشغيل المشهد ثلاثي الأبعاد
            </h2>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {hoverInfo && hoveredPart && (
        <div
          className="fixed z-30 pointer-events-none px-3 py-1.5 rounded-lg bg-[#0d131c]/95 border border-slate-700 shadow-xl max-w-[290px]"
          style={{
            left: Math.min(hoverInfo.screenX + 14, window.innerWidth - 300),
            top: Math.max(82, hoverInfo.screenY - 46),
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-xs shrink-0"
              style={{ backgroundColor: hoveredPart.accent }}
            />
            <span className="text-xs font-semibold text-slate-100 truncate">
              {hoveredPart.arabicTitle}
            </span>
          </div>
          <div
            className="text-[11px] text-slate-400 font-mono truncate mt-0.5"
            dir="ltr"
          >
            {hoveredPart.frenchName}
          </div>
        </div>
      )}

      {/* Organized One UI 8 Slide-Out Engineering Inspector Drawer */}
      <InspectorDrawerShell
        open={inspectorOpen}
        onClose={() => onInspectorOpenChange(false)}
        testId="hydraulic-central-inspector"
        ariaLabel="مفتش المضخة وقارورة الآزوت والخزان"
        widthClass="w-[416px]"
        title="المضخة الرئيسية وقارورة N2"
        subtitle="Pompe à palettes · Vessie N2 · SFERALOCK · SG-127"
        icon={<Gauge className="w-4 h-4" />}
        iconToneClass="bg-blue-500/15 text-blue-300 border-blue-400/25"
        activeTab={drawerTab}
        onTabChange={(id) =>
          setDrawerTab(id as 'INSPECT' | 'ISO' | 'FAULTS' | 'PARTS' | 'PHOTOS')
        }
        tabs={[
          { id: 'INSPECT', label: 'القياسات', testId: 'hyd-tab-inspect' },
          { id: 'ISO', label: 'الشيمه ISO', testId: 'hyd-tab-iso' },
          { id: 'FAULTS', label: 'الأعطال', testId: 'hyd-tab-faults' },
          { id: 'PARTS', label: 'المكونات', count: HYDRAULIC_CENTRAL_PARTS.length, testId: 'hyd-tab-parts' },
          { id: 'PHOTOS', label: 'الصور', count: HYDRAULIC_CENTRAL_REFERENCE_ASSETS.length, testId: 'hyd-tab-photos' },
        ]}
      >
        {drawerTab === 'INSPECT' && (
          <>
            <InspectorSection
              title="القياسات الهيدروليكية والفيزيائية الحية"
              meta={`${telemetry.systemPressureBar} Bar · ${totalFlowLpm} L/min`}
              icon={<Gauge className="w-3.5 h-3.5 text-blue-300 shrink-0" />}
            >
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-2xl bg-black/25 border border-white/[0.07] p-2.5">
                  <div className="text-[10px] text-slate-400">كتلة المضخة (P0 · Clapet)</div>
                  <div
                    className={`font-mono font-bold mt-0.5 ${
                      telemetry.reliefValveDumping
                        ? 'text-rose-400'
                        : telemetry.unloadingValveOpen
                          ? 'text-cyan-300'
                          : 'text-amber-300'
                    }`}
                    dir="ltr"
                  >
                    P0:{telemetry.pumpHeaderPressureBar}B · {telemetry.checkValveOpen ? 'OPEN' : 'LOCK'} · Vide:{telemetry.unloadingValveOpen ? 'ON' : 'OFF'}
                  </div>
                </div>
                <div className="rounded-2xl bg-black/25 border border-white/[0.07] p-2.5">
                  <div className="text-[10px] text-slate-400">قارورة N2 وانكماش الكيس</div>
                  <div className="font-mono font-bold text-blue-300 mt-0.5" dir="ltr">
                    {telemetry.accumPressureBar}B · Indent {telemetry.accumBladderIndentationPct}%
                  </div>
                </div>
                <div className="rounded-2xl bg-black/25 border border-white/[0.07] p-2.5">
                  <div className="text-[10px] text-slate-400">الموزع P/T/A/B + فلتر HP</div>
                  <div
                    className={`font-mono font-bold mt-0.5 ${
                      hpFilterCloggedFault
                        ? 'text-rose-400'
                        : Math.abs(telemetry.distributorSpoolPos) > 0.15
                          ? 'text-purple-300'
                          : 'text-slate-300'
                    }`}
                    dir="ltr"
                  >
                    Tiroir:{Math.abs(telemetry.distributorSpoolPos) > 0.15 ? 'P→A' : '0'} · ΔP:{telemetry.hpFilterDeltaPBar}B
                  </div>
                </div>
                <div className="rounded-2xl bg-black/25 border border-white/[0.07] p-2.5">
                  <div className="text-[10px] text-slate-400">نيفو الخزان + السوندة</div>
                  <div
                    className={`font-mono font-bold mt-0.5 ${
                      telemetry.floatContactState === 'NC'
                        ? 'text-rose-400'
                        : 'text-emerald-300'
                    }`}
                    dir="ltr"
                  >
                    {telemetry.floatContactState} · {telemetry.tempProbeResistanceOhm}Ω
                  </div>
                </div>
                <div className="rounded-2xl bg-black/25 border border-white/[0.07] p-2.5">
                  <div className="text-[10px] text-slate-400">رادياتير الزيت والماء</div>
                  <div className="font-mono font-bold text-cyan-300 mt-0.5" dir="ltr">
                    {telemetry.coolerOilInTempC}→{telemetry.coolerOilOutTempC}°C | {telemetry.coolerWaterInTempC}→{telemetry.coolerWaterOutTempC}°C
                  </div>
                </div>
                <div className="rounded-2xl bg-black/25 border border-white/[0.07] p-2.5">
                  <div className="text-[10px] text-slate-400">فلتر الرجوع + قاطع FC</div>
                  <div
                    className={`font-mono font-bold mt-0.5 ${
                      telemetry.filterCloggedTripped
                        ? 'text-rose-400'
                        : telemetry.cavitationActive
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }`}
                    dir="ltr"
                  >
                    {telemetry.filterBladderInflationPct}% · FC:{telemetry.filterInternalLimitSwitch}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-black/25 border border-white/[0.07] px-3 py-2 text-[11px] text-slate-200 leading-relaxed">
                {telemetry.statusArabic}
              </div>
            </InspectorSection>

            {selectedPart && (
              <InspectorSection
                title={selectedPart.arabicTitle}
                action={
                  <button
                    type="button"
                    onClick={() => handleFocusPreset(selectedPart.cameraPreset)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.1] text-[11px] text-sky-300 cursor-pointer shrink-0"
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>تركيز</span>
                  </button>
                }
              >
                <p className="text-[11px] text-blue-300 font-mono" dir="ltr">
                  {selectedPart.frenchName}
                </p>
                <p className="text-slate-200 leading-relaxed">{selectedPart.roleArabic}</p>
                <div className="rounded-2xl bg-amber-500/[0.08] border border-amber-400/25 p-3 text-amber-100/90 leading-relaxed">
                  {selectedPart.safetyNoteArabic}
                </div>
              </InspectorSection>
            )}
          </>
        )}

        {drawerTab === 'ISO' && (
          <InspectorSection
            title="الشيمه الهيدروليكية الحية (ISO 1219)"
            meta={`${telemetry.pumpHeaderPressureBar} / ${telemetry.systemPressureBar} Bar`}
            icon={<Layers className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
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
            icon={<Wrench className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
          >
            <div className="space-y-3">
              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">
                    فتحة فانة السحب (SFERALOCK + SOLDO FC)
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      suctionValveOpenPct < 95 ? 'text-rose-400' : 'text-emerald-300'
                    }`}
                    dir="ltr"
                  >
                    {suctionValveOpenPct}% {suctionValveOpenPct < 95 ? '(LOCKOUT!)' : '(OPEN)'}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  data-testid="slider-suction-valve"
                  aria-label="فتحة فانة السحب مع قاطع Fin de course"
                  value={suctionValveOpenPct}
                  onChange={(e) => setSuctionValveOpenPct(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">ضغط غاز الآزوت P0 (Azote N2 فقط)</span>
                  <span
                    className={`font-mono font-bold ${
                      n2PrechargeBar < 55 ? 'text-rose-400' : 'text-blue-300'
                    }`}
                    dir="ltr"
                  >
                    {n2PrechargeBar} Bar
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={120}
                  step={5}
                  data-testid="slider-n2-precharge"
                  aria-label="ضغط شحن الآزوت P0"
                  value={n2PrechargeBar}
                  onChange={(e) => setN2PrechargeBar(Number(e.target.value))}
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">حرارة زيت SG-127 + سوندة PT100</span>
                  <span
                    className={`font-mono font-bold ${
                      oilTempC >= 60 ? 'text-rose-400' : 'text-amber-300'
                    }`}
                    dir="ltr"
                  >
                    {Math.round(oilTempC)}°C ({telemetry.tempProbeResistanceOhm}Ω)
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={78}
                  step={1}
                  data-testid="slider-oil-temp"
                  aria-label="حرارة زيت الهيدروليك"
                  value={Math.round(oilTempC)}
                  onChange={(e) => setOilTempC(Number(e.target.value))}
                  className="w-full accent-orange-500 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">مستوى الزيت بالخزان (NO→NC تحت 35%)</span>
                  <span
                    className={`font-mono font-bold ${
                      oilLevelPct < 35 ? 'text-rose-400' : 'text-emerald-300'
                    }`}
                    dir="ltr"
                  >
                    {oilLevelPct}% ({telemetry.floatContactState})
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={5}
                  data-testid="slider-oil-level"
                  aria-label="مستوى الزيت في الخزان"
                  value={oilLevelPct}
                  onChange={(e) => setOilLevelPct(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">
                    ضبط صمام الأمان (Limiteur de pression)
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      telemetry.reliefValveDumping
                        ? 'text-rose-400'
                        : 'text-amber-300'
                    }`}
                    dir="ltr"
                  >
                    {reliefSetpointBar} Bar · Lift {Math.round((telemetry.reliefValveLift01 ?? 0) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={120}
                  max={190}
                  step={5}
                  data-testid="slider-relief-setpoint"
                  aria-label="ضبط حد صمام الأمان Limiteur de pression"
                  value={reliefSetpointBar}
                  onChange={(e) => setReliefSetpointBar(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </label>

              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                <button
                  type="button"
                  data-testid="fault-ruptured-vessie"
                  onClick={() => setRupturedBladderFault((v) => !v)}
                  className={`px-2.5 py-2 rounded-2xl border text-right cursor-pointer transition-colors ${
                    rupturedBladderFault
                      ? 'bg-rose-500/25 border-rose-400/70 text-rose-100'
                      : 'oneui-soft-row text-slate-200'
                  }`}
                >
                  تمزق الكيس (Vessie)
                </button>
                <button
                  type="button"
                  data-testid="fault-cavitation-dp"
                  onClick={() => setCavitationDemoFault((v) => !v)}
                  className={`px-2.5 py-2 rounded-2xl border text-right cursor-pointer transition-colors ${
                    cavitationDemoFault
                      ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                      : 'oneui-soft-row text-slate-200'
                  }`}
                >
                  تكهّف السحب
                </button>
                <button
                  type="button"
                  data-testid="fault-filter-clogged"
                  onClick={() => setFilterCloggedFault((v) => !v)}
                  className={`px-2.5 py-2 rounded-2xl border text-right cursor-pointer transition-colors ${
                    filterCloggedFault
                      ? 'bg-rose-500/25 border-rose-400/70 text-rose-100'
                      : 'oneui-soft-row text-slate-200'
                  }`}
                >
                  اختناق فلتر الرجوع
                </button>
                <button
                  type="button"
                  data-testid="fault-circuit-blocked"
                  onClick={() => setCircuitBlockedFault((v) => !v)}
                  className={`px-2.5 py-2 rounded-2xl border text-right cursor-pointer transition-colors ${
                    circuitBlockedFault
                      ? 'bg-rose-500/25 border-rose-400/70 text-rose-100'
                      : 'oneui-soft-row text-slate-200'
                  }`}
                >
                  انسداد الدائرة ({reliefSetpointBar}B)
                </button>
                <button
                  type="button"
                  data-testid="fault-hp-filter"
                  onClick={() => setHpFilterCloggedFault((v) => !v)}
                  className={`px-2.5 py-2 rounded-2xl border text-right cursor-pointer transition-colors ${
                    hpFilterCloggedFault
                      ? 'bg-amber-500/25 border-amber-400/70 text-amber-100'
                      : 'oneui-soft-row text-slate-200'
                  }`}
                >
                  اختناق فلتر HP
                </button>
                <button
                  type="button"
                  data-testid="fault-air-bleeder"
                  onClick={() => setAirInCylindersFault((v) => !v)}
                  className={`px-2.5 py-2 rounded-2xl border text-right cursor-pointer transition-colors ${
                    airInCylindersFault
                      ? 'bg-orange-500/25 border-orange-400/70 text-orange-100'
                      : 'oneui-soft-row text-slate-200'
                  }`}
                >
                  {airInCylindersFault ? 'تنفيس Purgeur' : 'حقن هواء (Broutage)'}
                </button>
                <button
                  type="button"
                  data-testid="fault-coil-burnt"
                  onClick={() => setDistributorCoilFault((v) => !v)}
                  className={`px-2.5 py-2 rounded-2xl border text-right cursor-pointer transition-colors ${
                    distributorCoilFault
                      ? 'bg-rose-500/25 border-rose-400/70 text-rose-100'
                      : 'oneui-soft-row text-slate-200'
                  }`}
                >
                  عطل بوبينة الموزع 24V
                </button>
                <button
                  type="button"
                  data-testid="hyd-manual-override-btn"
                  aria-pressed={manualOverrideActive}
                  onClick={() => {
                    setManualOverrideActive((v) => !v);
                    handleFocusPreset('BLOC_POMPE_DISTRIB');
                  }}
                  className={`px-2.5 py-2 rounded-2xl border text-right cursor-pointer transition-colors ${
                    manualOverrideActive
                      ? 'bg-amber-500/25 border-amber-400/70 text-amber-100 font-bold'
                      : 'oneui-soft-row text-slate-200'
                  }`}
                >
                  {manualOverrideActive
                    ? 'إفلات الدفع اليدوي'
                    : 'دفع يدوي طارئ (Clé Allen)'}
                </button>
              </div>
            </div>
          </InspectorSection>
        )}

        {drawerTab === 'PARTS' && (
          <InspectorSection title="مكونات الدائرة الهيدروليكية">
            <div className="space-y-1.5">
              {HYDRAULIC_CENTRAL_PARTS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPartId(p.id);
                    handleFocusPreset(p.cameraPreset);
                    setDrawerTab('INSPECT');
                  }}
                  className={`w-full text-right px-3 py-2.5 rounded-2xl text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    selectedPartId === p.id
                      ? 'bg-blue-500/20 border border-blue-400/55 text-blue-100 font-semibold'
                      : 'oneui-soft-row text-slate-200'
                  }`}
                >
                  <span className="truncate">{p.arabicTitle}</span>
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: p.accent }}
                  />
                </button>
              ))}
            </div>
          </InspectorSection>
        )}

        {drawerTab === 'PHOTOS' && (
          <InspectorSection
            testId="hyd-reference-gallery"
            title={`المراجع الواقعية (${HYDRAULIC_CENTRAL_REFERENCE_ASSETS.length} صورة)`}
            icon={<ImageIcon className="w-3.5 h-3.5 text-cyan-300 shrink-0" />}
          >
            <div className="grid grid-cols-2 gap-2.5">
              {HYDRAULIC_CENTRAL_REFERENCE_ASSETS.map((ref) => (
                <button
                  key={ref.id}
                  type="button"
                  data-testid={`ref-card-${ref.id}`}
                  disabled={!ref.path}
                  onClick={() => ref.path && setModalAssetPath(ref.path)}
                  className={`rounded-2xl bg-black/30 border overflow-hidden text-right transition-colors ${
                    ref.path
                      ? 'border-white/[0.08] hover:border-blue-400/60 cursor-pointer'
                      : 'border-dashed border-slate-700/90 cursor-default'
                  }`}
                >
                  {ref.path ? (
                    <img
                      src={ref.path}
                      alt={ref.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-24 object-contain bg-white p-0.5"
                    />
                  ) : (
                    <div
                      data-testid={`empty-ref-slot-${ref.id}`}
                      className="w-full h-24 bg-[#0b1119] border-b border-dashed border-slate-800 flex flex-col items-center justify-center gap-1 text-slate-500"
                    >
                      <ImageIcon className="w-5 h-5 opacity-60" />
                      <span className="text-[10px] font-medium">مكان فارغ للصورة</span>
                    </div>
                  )}
                  <div className="p-2 text-[10.5px] leading-snug">
                    <div className="font-bold text-slate-100 truncate">{ref.title}</div>
                    <div className="text-slate-400 truncate mt-0.5">{ref.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          </InspectorSection>
        )}
      </InspectorDrawerShell>

      {/* Unified Bottom Hydraulic Central Control Dock */}
      <UnifiedControlDock
        title="المركزية الهيدروليكية (مضخة الريش + قارورة الآزوت N2)"
        icon={<Gauge className="w-3.5 h-3.5" />}
        accentClass="text-blue-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        positionClass={
          inspectorOpen ? 'right-4 left-4 lg:left-[444px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="hydraulic-control-dock"
        toggleTestId="hydraulic-dock-toggle"
        telemetry={
          <>
            <span
              className="inline-flex items-center gap-2 text-[11px] font-mono whitespace-nowrap"
              dir="ltr"
            >
              <span className="text-amber-300 font-bold">
                P0:{telemetry.pumpHeaderPressureBar}B
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-blue-300 font-bold">
                Acc:{telemetry.accumPressureBar}B
              </span>
              <span className="text-slate-600">·</span>
              <span
                className={
                  telemetry.checkValveOpen
                    ? 'text-emerald-300 font-bold'
                    : 'text-amber-300 font-bold'
                }
              >
                Clapet:{telemetry.checkValveOpen ? 'OPEN' : 'LOCK'}
              </span>
              <span className="text-slate-600">·</span>
              <span
                className={
                  telemetry.unloadingValveOpen
                    ? 'text-cyan-300 font-bold'
                    : 'text-slate-400'
                }
              >
                Vide:{telemetry.unloadingValveOpen ? 'ON' : 'OFF'}
              </span>
              <span className="text-slate-600">·</span>
              <span
                className={
                  telemetry.floatContactState === 'NC'
                    ? 'text-rose-400 font-bold'
                    : 'text-emerald-300'
                }
              >
                Lvl:{telemetry.floatContactState}
              </span>
              <span className="text-slate-600">·</span>
              <span
                className={
                  telemetry.highTempWarning
                    ? 'text-rose-400 font-bold'
                    : 'text-emerald-300'
                }
              >
                <Thermometer className="w-3 h-3 inline mr-0.5" />
                {Math.round(telemetry.oilTempC)}°C
              </span>
            </span>

            {telemetry.cavitationActive && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-[11px] font-bold text-amber-200 shrink-0">
                <AlertTriangle className="w-3 h-3" />
                <span>تكهّف!</span>
              </span>
            )}
          </>
        }
      >
        {/* Row 1: Power, Interlocks & Demand | Cutaways & Diagnostics */}
        <div className="flex flex-wrap items-stretch gap-2">
          <DockSection
            label="التشغيل والأمان والطلب"
            icon={<Power className="w-3.5 h-3.5" />}
            accentClass="text-emerald-300"
            className="flex-1 min-w-[440px]"
          >
            <DockButton
              data-testid="hyd-motor-toggle"
              aria-pressed={telemetry.motorRunning}
              variant={telemetry.motorRunning ? 'success' : 'danger'}
              onClick={() => setMotorRunning((v) => !v)}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {telemetry.motorRunning
                  ? 'المحرك 18.5 kW يعمل'
                  : telemetry.motorLockedOutReasonAr
                    ? 'مقفل إنترلوك!'
                    : 'المحرك متوقف'}
              </span>
            </DockButton>

            <DockButton
              data-testid="hyd-suction-fc-btn"
              aria-pressed={suctionValveOpenPct < 95}
              variant={suctionValveOpenPct >= 95 ? 'success' : 'danger'}
              onClick={() =>
                setSuctionValveOpenPct((v) => (v >= 95 ? 0 : 100))
              }
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>
                {suctionValveOpenPct >= 95
                  ? 'السحب OPEN (FC OK)'
                  : 'السحب CLOSED (فصل)'}
              </span>
            </DockButton>

            <DockButton
              data-testid="hyd-accum-isolate-btn"
              aria-pressed={accumIsolated}
              variant={accumIsolated ? 'active' : 'default'}
              onClick={() => setAccumIsolated((v) => !v)}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{accumIsolated ? 'عزل N2 مغلق' : 'فانة عزل N2'}</span>
            </DockButton>

            <DockButton
              data-testid="hyd-accum-purge-btn"
              aria-pressed={accumSafetyPurged}
              variant={accumSafetyPurged ? 'danger' : 'default'}
              onClick={() => setAccumSafetyPurged((v) => !v)}
            >
              <Wind className="w-3.5 h-3.5" />
              <span>{accumSafetyPurged ? 'Purge مفتوح (0B)' : 'تفريغ Purge'}</span>
            </DockButton>

            <div
              role="group"
              aria-label="طلب الدورة الهيدروليكية"
              className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5"
            >
              {DEMAND_BUTTONS.map((d) => {
                const active = demandMode === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    data-testid={`hyd-demand-${d.id}`}
                    aria-pressed={active}
                    onClick={() => setDemandMode(d.id)}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'oneui-active-capsule'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </DockSection>

          <DockSection
            label="المقاطع والتشخيص"
            icon={<Scissors className="w-3.5 h-3.5" />}
            accentClass="text-amber-300"
          >
            <DockButton
              data-testid="hyd-cutaway-accum"
              aria-pressed={accumCutaway}
              variant={accumCutaway ? 'cutaway' : 'default'}
              onClick={() => setAccumCutaway((v) => !v)}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>مقطع الآزوت</span>
            </DockButton>

            <DockButton
              data-testid="hyd-cutaway-pump"
              aria-pressed={pumpCutaway}
              variant={pumpCutaway ? 'cutaway' : 'default'}
              onClick={() => setPumpCutaway((v) => !v)}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>مقطع الريش</span>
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
              <span>{motorExplodedView ? 'تجميع القارنة' : 'تفكيك القارنة'}</span>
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
                {pumpCartridgeExploded ? 'تركيب الكارطوش' : 'فك الكارطوش (4 براغي)'}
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
              <span>الشيمه ISO</span>
            </DockButton>

            <DockButton
              data-testid="hyd-cooler-toggle"
              aria-pressed={coolerWaterOn}
              variant={coolerWaterOn ? 'active' : 'default'}
              onClick={() => setCoolerWaterOn((v) => !v)}
            >
              <Droplets className="w-3.5 h-3.5" />
              <span>المبرد {coolerWaterOn ? 'ON' : 'OFF'}</span>
            </DockButton>

            <DockButton
              data-testid="hyd-bleed-btn"
              aria-pressed={airInCylindersFault}
              variant={airInCylindersFault ? 'danger' : 'default'}
              onClick={() => setAirInCylindersFault((v) => !v)}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{airInCylindersFault ? 'نزع الهواء' : 'Broutage'}</span>
            </DockButton>
          </DockSection>
        </div>

        {/* Row 2: Standardized Camera Rail */}
        <DockCameraRail
          options={PRESET_BUTTONS.map((p) => ({
            id: p.id,
            label: p.label,
            testId: `hyd-preset-${p.id}`,
          }))}
          activeId={activePreset}
          onSelect={handleFocusPreset}
          accentClass="text-blue-300"
        />
      </UnifiedControlDock>

      {/* Reference Asset Modal */}
      {activeModalAsset && activeModalAsset.path && (
        <div
          className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setModalAssetPath(null)}
        >
          <div
            className="max-w-3xl w-full max-h-[90vh] bg-[#101722] border border-slate-700 rounded-xl overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  {activeModalAsset.title}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {activeModalAsset.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalAssetPath(null)}
                aria-label="إغلاق المعاينة"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-3 flex justify-center bg-[#0a0f16]">
              <img
                src={activeModalAsset.path}
                alt={activeModalAsset.title}
                className="max-h-[75vh] w-auto object-contain rounded-lg border border-slate-800 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
