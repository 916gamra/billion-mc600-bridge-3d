import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ChevronDown,
  ChevronUp,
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
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: HydraulicCentralPartId | null) => {
      setSelectedPartId(partId);
      if (partId) {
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
      suctionValveOpenPct,
      pumpCutaway,
      accumCutaway,
      tankCutaway,
      n2PrechargeBar,
      rupturedBladderFault,
      accumIsolated,
      accumSafetyPurged,
      circuitBlockedFault,
      hpFilterCloggedFault,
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
    suctionValveOpenPct,
    pumpCutaway,
    accumCutaway,
    tankCutaway,
    n2PrechargeBar,
    rupturedBladderFault,
    accumIsolated,
    accumSafetyPurged,
    circuitBlockedFault,
    hpFilterCloggedFault,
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
            top: Math.max(64, hoverInfo.screenY - 46),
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

      {/* Slide-out Engineering Inspector Drawer */}
      {inspectorOpen && (
        <aside
          data-testid="hydraulic-central-inspector"
          aria-label="مفتش المضخة وقارورة الآزوت والخزان"
          className="fixed top-14 left-0 bottom-0 z-20 w-[420px] max-w-[92vw] bg-[#101722] border-r border-slate-800 flex flex-col shadow-2xl"
        >
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#131c2a]">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-100 truncate">
                القلب والرئة: المضخة الرئيسية + قارورة الآزوت N2
              </h2>
              <p
                className="text-[11px] text-blue-300 font-mono truncate"
                dir="ltr"
              >
                Pompe à palettes · Vessie N2 · SFERALOCK SOLDO · SG-127 NO→NC
              </p>
            </div>
            <button
              type="button"
              onClick={() => onInspectorOpenChange(false)}
              aria-label="إغلاق المفتش"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 text-xs">
            {/* Live Telemetry & Physical Safety Status */}
            <div className="rounded-xl bg-[#141d2b] border border-slate-700/80 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-blue-300 flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5" />
                  <span>القياسات الهيدروليكية والفيزيائية الحية</span>
                </span>
                <span className="font-mono text-[11px] text-amber-300" dir="ltr">
                  {telemetry.systemPressureBar} Bar · {totalFlowLpm} L/min
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-2">
                  <div className="text-slate-400">كتلة المضخة (P0 · Clapet · التفريغ)</div>
                  <div
                    className={`font-mono font-bold ${
                      telemetry.reliefValveDumping
                        ? 'text-rose-400'
                        : telemetry.unloadingValveOpen
                          ? 'text-cyan-300'
                          : 'text-amber-300'
                    }`}
                    dir="ltr"
                  >
                    P0:{telemetry.pumpHeaderPressureBar}B · Clapet:{telemetry.checkValveOpen ? 'OPEN' : 'LOCK'} · Vide:{telemetry.unloadingValveOpen ? 'ON' : 'OFF'}
                  </div>
                </div>
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-2">
                  <div className="text-slate-400">قارورة N2 وانكماش الكيس</div>
                  <div className="font-mono font-bold text-blue-300" dir="ltr">
                    {telemetry.accumPressureBar} Bar · Indent {telemetry.accumBladderIndentationPct}% (V={telemetry.accumGasVolumePct}%)
                  </div>
                </div>
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-2">
                  <div className="text-slate-400">الموزع P/T/A/B + فلتر HP</div>
                  <div
                    className={`font-mono font-bold ${
                      hpFilterCloggedFault
                        ? 'text-rose-400'
                        : Math.abs(telemetry.distributorSpoolPos) > 0.15
                          ? 'text-purple-300'
                          : 'text-slate-300'
                    }`}
                    dir="ltr"
                  >
                    Tiroir:{Math.abs(telemetry.distributorSpoolPos) > 0.15 ? 'P→A' : '0'} · HP ΔP:{telemetry.hpFilterDeltaPBar}B
                  </div>
                </div>
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-2">
                  <div className="text-slate-400">كونتكت نيفو الخزان + السوندة</div>
                  <div
                    className={`font-mono font-bold ${
                      telemetry.floatContactState === 'NC'
                        ? 'text-rose-400'
                        : 'text-emerald-300'
                    }`}
                    dir="ltr"
                  >
                    Contact: {telemetry.floatContactState} · {telemetry.tempProbeResistanceOhm}Ω
                  </div>
                </div>
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-2">
                  <div className="text-slate-400">رادياتير الزيت والماء (IN→OUT)</div>
                  <div className="font-mono font-bold text-cyan-300" dir="ltr">
                    Huile {telemetry.coolerOilInTempC}→{telemetry.coolerOilOutTempC}°C | Eau {telemetry.coolerWaterInTempC}→{telemetry.coolerWaterOutTempC}°C
                  </div>
                </div>
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-2">
                  <div className="text-slate-400">فلتر الرجوع + Fin de course</div>
                  <div
                    className={`font-mono font-bold ${
                      telemetry.filterCloggedTripped
                        ? 'text-rose-400'
                        : telemetry.cavitationActive
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }`}
                    dir="ltr"
                  >
                    Vessie {telemetry.filterBladderInflationPct}% · FC:{telemetry.filterInternalLimitSwitch}{telemetry.filterBypassOpen ? ' · BYPASS' : ''}
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[#0d1420] border border-slate-800 px-2.5 py-2 text-[11px] text-slate-200 leading-relaxed">
                {telemetry.statusArabic}
              </div>
            </div>

            {/* Interactive Fault & Tuning Lab */}
            <div className="rounded-xl bg-[#141d2b] border border-slate-700/80 p-3 space-y-2.5">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5" />
                <span>مختبر الأعطال والإنترلوك والفيزياء</span>
              </div>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">
                    فتحة فانة السحب (SFERALOCK + SOLDO Fin de course)
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      suctionValveOpenPct < 95
                        ? 'text-rose-400'
                        : 'text-emerald-300'
                    }`}
                    dir="ltr"
                  >
                    {suctionValveOpenPct}%{' '}
                    {suctionValveOpenPct < 95 ? '(CLOSED / LOCKOUT!)' : '(OPEN)'}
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
                  onChange={(e) =>
                    setSuctionValveOpenPct(Number(e.target.value))
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">
                    ضغط غاز الآزوت P0 (Azote N2 فقط!)
                  </span>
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
                  <span className="text-slate-300">
                    درجة حرارة زيت SG-127 + سوندة PT100 (المثالي 40–55°C)
                  </span>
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
                  <span className="text-slate-300">
                    مستوى الزيت بالخزان (كونتكت NO يصبح NC تحت 35%)
                  </span>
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

              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                <button
                  type="button"
                  data-testid="fault-ruptured-vessie"
                  onClick={() => setRupturedBladderFault((v) => !v)}
                  className={`px-2 py-1.5 rounded-lg border text-right cursor-pointer transition-colors ${
                    rupturedBladderFault
                      ? 'bg-rose-600/30 border-rose-400 text-rose-200'
                      : 'bg-[#0d1420] border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  تمزق الكيس (Vessie)
                </button>
                <button
                  type="button"
                  data-testid="fault-cavitation-dp"
                  onClick={() => setCavitationDemoFault((v) => !v)}
                  className={`px-2 py-1.5 rounded-lg border text-right cursor-pointer transition-colors ${
                    cavitationDemoFault
                      ? 'bg-amber-600/30 border-amber-400 text-amber-200'
                      : 'bg-[#0d1420] border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  تكهّف (لا ينفخ كيس الفلتر)
                </button>
                <button
                  type="button"
                  data-testid="fault-filter-clogged"
                  onClick={() => setFilterCloggedFault((v) => !v)}
                  className={`px-2 py-1.5 rounded-lg border text-right cursor-pointer transition-colors ${
                    filterCloggedFault
                      ? 'bg-rose-600/30 border-rose-400 text-rose-200'
                      : 'bg-[#0d1420] border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  اختناق الفلتر (كيس + FC)
                </button>
                <button
                  type="button"
                  data-testid="fault-circuit-blocked"
                  onClick={() => setCircuitBlockedFault((v) => !v)}
                  className={`px-2 py-1.5 rounded-lg border text-right cursor-pointer transition-colors ${
                    circuitBlockedFault
                      ? 'bg-rose-600/35 border-rose-400 text-rose-100'
                      : 'bg-[#0d1420] border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  انسداد الدائرة (Limiteur 185B)
                </button>
                <button
                  type="button"
                  data-testid="fault-hp-filter"
                  onClick={() => setHpFilterCloggedFault((v) => !v)}
                  className={`px-2 py-1.5 rounded-lg border text-right cursor-pointer transition-colors ${
                    hpFilterCloggedFault
                      ? 'bg-amber-600/35 border-amber-400 text-amber-100'
                      : 'bg-[#0d1420] border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  اختناق فلتر الضغط (Filtre HP)
                </button>
                <button
                  type="button"
                  data-testid="fault-air-bleeder"
                  onClick={() => setAirInCylindersFault((v) => !v)}
                  className={`px-2 py-1.5 rounded-lg border text-right cursor-pointer transition-colors col-span-2 ${
                    airInCylindersFault
                      ? 'bg-orange-600/30 border-orange-400 text-orange-200'
                      : 'bg-[#0d1420] border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {airInCylindersFault
                    ? 'تنفيس Purgeur d’air'
                    : 'حقن هواء (Broutage)'}
                </button>
              </div>
            </div>

            {/* Selected Part Detail */}
            {selectedPart && (
              <div className="rounded-xl bg-[#151f2e] border border-slate-700/80 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100">
                      {selectedPart.arabicTitle}
                    </h3>
                    <p className="text-[11px] text-blue-300 font-mono" dir="ltr">
                      {selectedPart.frenchName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleFocusPreset(selectedPart.cameraPreset)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#1d2a3d] border border-slate-700 text-[11px] text-sky-300 cursor-pointer shrink-0"
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>تركيز</span>
                  </button>
                </div>
                <p className="text-slate-200 leading-relaxed">
                  {selectedPart.roleArabic}
                </p>
                <div className="rounded-lg bg-amber-950/35 border border-amber-700/50 p-2 text-amber-200 leading-relaxed">
                  {selectedPart.safetyNoteArabic}
                </div>
              </div>
            )}

            {/* All 10 Clickable Sub-Parts */}
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-slate-400">
                مكونات الدائرة الهيدروليكية (اضغط للتفاصيل):
              </div>
              <div className="grid grid-cols-1 gap-1">
                {HYDRAULIC_CENTRAL_PARTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPartId(p.id);
                      handleFocusPreset(p.cameraPreset);
                    }}
                    className={`w-full text-right px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selectedPartId === p.id
                        ? 'bg-blue-950/50 border-blue-400/70 text-blue-100'
                        : 'bg-[#121a26] border-slate-800 text-slate-300 hover:bg-[#192334]'
                    }`}
                  >
                    <span className="truncate">{p.arabicTitle}</span>
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: p.accent }}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Reference Photos (20 verified workshop & OEM engineering references) */}
            <div className="space-y-2 pt-1" data-testid="hyd-reference-gallery">
              <div className="text-[11px] font-bold text-cyan-300 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>
                  المراجع الواقعية المعتمدة بالورشة (
                  {HYDRAULIC_CENTRAL_REFERENCE_ASSETS.length} صورة ومخطط هندسي)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {HYDRAULIC_CENTRAL_REFERENCE_ASSETS.map((ref) => (
                  <button
                    key={ref.id}
                    type="button"
                    data-testid={`ref-card-${ref.id}`}
                    disabled={!ref.path}
                    onClick={() => ref.path && setModalAssetPath(ref.path)}
                    className={`rounded-lg bg-[#121a26] border overflow-hidden text-right transition-colors ${
                      ref.path
                        ? 'border-slate-800 hover:border-blue-400/70 cursor-pointer'
                        : 'border-dashed border-slate-700/90 cursor-default'
                    }`}
                  >
                    {ref.path ? (
                      <img
                        src={ref.path}
                        alt={ref.title}
                        className="w-full h-24 object-contain bg-white p-0.5"
                      />
                    ) : (
                      <div
                        data-testid={`empty-ref-slot-${ref.id}`}
                        className="w-full h-24 bg-[#0b1119] border-b border-dashed border-slate-800 flex flex-col items-center justify-center gap-1 text-slate-500"
                      >
                        <ImageIcon className="w-5 h-5 opacity-60" />
                        <span className="text-[10px] font-medium">
                          مكان فارغ للصورة
                        </span>
                      </div>
                    )}
                    <div className="p-1.5 text-[10px] leading-snug">
                      <div className="font-bold text-slate-100 truncate">
                        {ref.title}
                      </div>
                      <div className="text-slate-400 truncate">
                        {ref.subtitle}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Compact Bottom Control Bar */}
      <div className="fixed bottom-3 inset-x-0 z-10 flex justify-center px-3 pointer-events-none">
        {dockCollapsed ? (
          <button
            type="button"
            onClick={() => setDockCollapsed(false)}
            className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#101722]/95 border border-slate-700 text-xs font-semibold text-slate-200 shadow-2xl cursor-pointer"
          >
            <ChevronUp className="w-4 h-4 text-blue-400" />
            <span>
              إظهار لوحة المضخة والآزوت ({telemetry.systemPressureBar} Bar)
            </span>
          </button>
        ) : (
          <div className="pointer-events-auto max-w-[1180px] w-full rounded-xl bg-[#101722]/95 border border-slate-700/90 p-2.5 shadow-2xl space-y-2">
            {/* Row 1: Live Power, Suction FC Lockout, Purge Safety, Cycle Demand & Cutaways */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="hyd-motor-toggle"
                  onClick={() => setMotorRunning((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                    telemetry.motorRunning
                      ? 'bg-emerald-600/25 border-emerald-400/75 text-emerald-200'
                      : 'bg-rose-950/60 border-rose-500/75 text-rose-200'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>
                    {telemetry.motorRunning
                      ? 'المحرك 18.5 kW يعمل'
                      : telemetry.motorLockedOutReasonAr
                        ? 'مقفل إنترلوك!'
                        : 'المحرك متوقف'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="hyd-suction-fc-btn"
                  onClick={() =>
                    setSuctionValveOpenPct((v) => (v >= 95 ? 0 : 100))
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                    suctionValveOpenPct >= 95
                      ? 'bg-emerald-950/50 border-emerald-500/70 text-emerald-200'
                      : 'bg-rose-600/80 border-rose-400 text-white'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>
                    {suctionValveOpenPct >= 95
                      ? 'فانة السحب OPEN (FC OK)'
                      : 'فانة السحب CLOSED (فصل المحرك)'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="hyd-motor-exploded-btn"
                  onClick={() => {
                    setMotorExplodedView((v) => !v);
                    handleFocusPreset('VANE_PUMP_CUTAWAY');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    motorExplodedView
                      ? 'bg-indigo-600/40 border-indigo-400 text-indigo-100'
                      : 'bg-[#162030] border-slate-700 text-slate-200 hover:bg-[#1d2a3d]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>
                    {motorExplodedView
                      ? 'تجميع المحرك والقارنة'
                      : 'تفكيك القارنة وLanterne'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="hyd-accum-isolate-btn"
                  onClick={() => setAccumIsolated((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    accumIsolated
                      ? 'bg-blue-600/75 border-blue-300 text-white'
                      : 'bg-[#162030] border-slate-700 text-slate-200 hover:bg-[#1d2a3d]'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>
                    {accumIsolated ? 'عزل N2 مغلق (محبوس)' : 'فانة عزل N2'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="hyd-accum-purge-btn"
                  onClick={() => setAccumSafetyPurged((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    accumSafetyPurged
                      ? 'bg-rose-600/80 border-rose-400 text-white'
                      : 'bg-[#162030] border-slate-700 text-slate-200 hover:bg-[#1d2a3d]'
                  }`}
                >
                  <Wind className="w-3.5 h-3.5" />
                  <span>
                    {accumSafetyPurged
                      ? 'Purge مفتوح (0 Bar)'
                      : 'تفريغ صيانة Purge'}
                  </span>
                </button>

                <div className="inline-flex rounded-lg bg-[#162030] border border-slate-700 p-0.5">
                  {DEMAND_BUTTONS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      data-testid={`hyd-demand-${d.id}`}
                      onClick={() => setDemandMode(d.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                        demandMode === d.id
                          ? 'bg-blue-600/35 text-blue-100'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="hyd-cutaway-accum"
                  onClick={() => setAccumCutaway((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                    accumCutaway
                      ? 'bg-blue-600/25 border-blue-400/70 text-blue-200'
                      : 'bg-[#162030] border-slate-700 text-slate-300'
                  }`}
                >
                  <Scissors className="w-3 h-3" />
                  <span>مقطع الآزوت</span>
                </button>
                <button
                  type="button"
                  data-testid="hyd-cutaway-pump"
                  onClick={() => setPumpCutaway((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                    pumpCutaway
                      ? 'bg-sky-600/25 border-sky-400/70 text-sky-200'
                      : 'bg-[#162030] border-slate-700 text-slate-300'
                  }`}
                >
                  <Scissors className="w-3 h-3" />
                  <span>مقطع الريش</span>
                </button>
                <button
                  type="button"
                  data-testid="hyd-cooler-toggle"
                  onClick={() => setCoolerWaterOn((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                    coolerWaterOn
                      ? 'bg-cyan-600/25 border-cyan-400/70 text-cyan-200'
                      : 'bg-[#162030] border-slate-700 text-slate-300'
                  }`}
                >
                  <Droplets className="w-3 h-3" />
                  <span>رادياتير الماء {coolerWaterOn ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  data-testid="hyd-bleed-btn"
                  onClick={() => setAirInCylindersFault((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                    airInCylindersFault
                      ? 'bg-orange-600/35 border-orange-400 text-orange-100'
                      : 'bg-[#162030] border-slate-700 text-slate-300'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  <span>
                    {airInCylindersFault ? 'نزع الهواء Purgeur' : 'تجربة Broutage'}
                  </span>
                </button>
              </div>
            </div>

            {/* Row 2: Camera Presets + Live Status */}
            <div className="pt-1.5 border-t border-slate-800/85 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 ml-1">
                  <Camera className="w-3.5 h-3.5 text-blue-400" />
                  <span>الزاوية:</span>
                </span>
                {PRESET_BUTTONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`hyd-preset-${p.id}`}
                    onClick={() => handleFocusPreset(p.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors ${
                      activePreset === p.id
                        ? 'bg-blue-500/25 border-blue-400/70 text-blue-200'
                        : 'bg-[#162030] border-slate-700/80 text-slate-300 hover:bg-[#1d2a3d]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#151e2c] border border-slate-800 text-[11px] font-mono"
                  dir="ltr"
                >
                  <span className="text-amber-300 font-bold">
                    P0:{telemetry.pumpHeaderPressureBar}B
                  </span>
                  <span className="text-slate-600">|</span>
                  <span className="text-blue-300 font-bold">
                    Acc:{telemetry.accumPressureBar}B
                  </span>
                  <span className="text-slate-600">|</span>
                  <span
                    className={
                      telemetry.checkValveOpen
                        ? 'text-emerald-300 font-bold'
                        : 'text-amber-300 font-bold'
                    }
                  >
                    Clapet:{telemetry.checkValveOpen ? 'OPEN' : 'LOCK'}
                  </span>
                  <span className="text-slate-600">|</span>
                  <span
                    className={
                      telemetry.unloadingValveOpen
                        ? 'text-cyan-300 font-bold'
                        : 'text-slate-400'
                    }
                  >
                    Vide:{telemetry.unloadingValveOpen ? 'ON' : 'OFF'}
                  </span>
                  <span className="text-slate-600">|</span>
                  <span
                    className={
                      telemetry.floatContactState === 'NC'
                        ? 'text-rose-400 font-bold'
                        : 'text-emerald-300'
                    }
                  >
                    Lvl:{telemetry.floatContactState}
                  </span>
                  <span className="text-slate-600">|</span>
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
                </div>

                {telemetry.cavitationActive && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-950/70 border border-amber-500/70 text-[11px] text-amber-200">
                    <AlertTriangle className="w-3 h-3" />
                    <span>تكهّف!</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setDockCollapsed(true)}
                  aria-label="إخفاء الشريط"
                  className="p-1 rounded-md bg-[#162030] border border-slate-700 text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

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
