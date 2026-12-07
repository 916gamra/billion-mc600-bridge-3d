import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  GitBranch,
  Hand,
  Image as ImageIcon,
  Layers,
  Play,
  RotateCcw,
  Scissors,
  Square,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { UnifiedControlDock } from './UnifiedControlDock';
import {
  ActuatorTechnology,
  BANK_STATION_SPECS,
  CenterSpoolType,
  DISTRIBUTOR_PARTS,
  DISTRIBUTOR_REFERENCE_ASSETS,
  DistributorCameraPresetId,
  DistributorFaultType,
  DistributorPartId,
  DistributorReferenceCategory,
  DistributorState,
  DistributorViewMode,
  DoubleCoilCommand,
  HoseFittingHead,
  HosePressureClass,
  INITIAL_DISTRIBUTOR_STATE,
  computeActuatorPhysics,
  computeHoseSpec,
  findDistributorPartById,
} from '../three/assemblies/distributorState';
import {
  DistributorHoverInfo,
  DistributorSceneController,
} from '../three/distributorScene';

interface DistributorViewProps {
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

const MODE_TABS: { id: DistributorViewMode; label: string; sub: string }[] = [
  { id: 'SINGLE_4_2', label: 'موزع 4/2 (بوبينة + روسول)', sub: 'Monostable' },
  { id: 'DOUBLE_4_3', label: 'موزع 4/3 (بوبينتان + نابضان)', sub: 'Bistable' },
  { id: 'BANK_MULTI', label: 'الموزع الكبير (6 محطات × 2)', sub: 'Bloc BILLION' },
];

const CAMERA_PRESETS: { id: DistributorCameraPresetId; label: string }[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'SPOOL_CUTAWAY', label: 'تشريح T·A·P·B والـ Tiroir' },
  { id: 'DIN_COILS', label: 'البوبينات وفيشة DIN واللمبة' },
  { id: 'CYLINDER_LOAD', label: 'الفيران والفليكسيبلات' },
];

const ACTUATOR_OPTIONS: { id: ActuatorTechnology; label: string }[] = [
  { id: 'HYDRAULIC_WELDED', label: 'هيدروليكي ملحوم 50/30' },
  { id: 'HYDRAULIC_MILL', label: 'هيدروليكي ثقيل Mill 80/50' },
  { id: 'PNEUMATIC_ISO15552', label: 'هوائي ISO 15552' },
];

const FITTING_OPTIONS: { id: HoseFittingHead; label: string }[] = [
  { id: 'STRAIGHT_SWIVEL', label: 'رأس مستقيم (Droit)' },
  { id: 'ELBOW_90', label: 'كود 90° (Coude)' },
  { id: 'BANJO_BOLT', label: 'بانجو + نحاس (Banjo)' },
];

const HOSE_CLASS_OPTIONS: { id: HosePressureClass; label: string }[] = [
  { id: 'EN853_2SN', label: '2SN · 215 Bar' },
  { id: 'EN856_4SP', label: '4SP · 380 Bar' },
];

const GALLERY_FILTERS: { id: 'ALL' | DistributorReferenceCategory; label: string }[] = [
  { id: 'ALL', label: 'الكل (18)' },
  { id: 'CYLINDERS', label: 'الفيرانات (5)' },
  { id: 'HOSES', label: 'الفليكسيبلات (3)' },
  { id: 'VALVES', label: 'الموزعات (10)' },
];

export const DistributorView: React.FC<DistributorViewProps> = ({
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<DistributorSceneController | null>(null);

  const [mode, setMode] = useState<DistributorViewMode>(
    INITIAL_DISTRIBUTOR_STATE.mode,
  );
  const [cutawayOpen, setCutawayOpen] = useState(
    INITIAL_DISTRIBUTOR_STATE.cutawayOpen,
  );
  const [centerType, setCenterType] = useState<CenterSpoolType>(
    INITIAL_DISTRIBUTOR_STATE.centerType,
  );
  const [actuatorType, setActuatorType] = useState<ActuatorTechnology>(
    INITIAL_DISTRIBUTOR_STATE.actuatorType,
  );
  const [hoseFitting, setHoseFitting] = useState<HoseFittingHead>(
    INITIAL_DISTRIBUTOR_STATE.hoseFitting,
  );
  const [hosePressureClass, setHosePressureClass] = useState<HosePressureClass>(
    INITIAL_DISTRIBUTOR_STATE.hosePressureClass,
  );
  const [galleryFilter, setGalleryFilter] = useState<'ALL' | DistributorReferenceCategory>('ALL');
  const [singleCoilOn, setSingleCoilOn] = useState(false);
  const [doubleCommand, setDoubleCommand] = useState<DoubleCoilCommand>('REPOS');
  const [manualOverrideA, setManualOverrideA] = useState(false);
  const [manualOverrideB, setManualOverrideB] = useState(false);
  const [faultType, setFaultType] = useState<DistributorFaultType>('NONE');
  const [selectedStationIndex, setSelectedStationIndex] = useState(0);
  const [bankStationCommands, setBankStationCommands] = useState<
    Array<'NONE' | 'A' | 'B'>
  >(INITIAL_DISTRIBUTOR_STATE.bankStationCommands);
  const [autoCycleBank, setAutoCycleBank] = useState(false);

  const [telemetry, setTelemetry] = useState<DistributorState>(
    INITIAL_DISTRIBUTOR_STATE,
  );
  const [selectedPartId, setSelectedPartId] = useState<DistributorPartId | null>(
    'connected_cylinder',
  );
  const [hoverInfo, setHoverInfo] = useState<DistributorHoverInfo | null>(null);
  const [activePreset, setActivePreset] =
    useState<DistributorCameraPresetId>('ISOMETRIC');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: DistributorPartId | null) => {
      setSelectedPartId(partId);
      if (partId) {
        onInspectorOpenChange(true);
      }
    },
    [onInspectorOpenChange],
  );

  const callbacksRef = useRef({
    onSelectPart: handleSelectPart,
    onHoverPart: (info: DistributorHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: DistributorState) => setTelemetry(st),
    onWebglError: (msg: string) => setWebglError(msg),
  });
  callbacksRef.current = {
    onSelectPart: handleSelectPart,
    onHoverPart: (info: DistributorHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: DistributorState) => setTelemetry(st),
    onWebglError: (msg: string) => setWebglError(msg),
  };

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return undefined;
    try {
      const controller = new DistributorSceneController(
        mountEl,
        INITIAL_DISTRIBUTOR_STATE,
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
      setWebglError('تعذّر تشغيل العرض ثلاثي الأبعاد للموزعات الهيدروليكية.');
      return undefined;
    }
  }, []);

  useEffect(() => {
    controllerRef.current?.applyControls({
      mode,
      cutawayOpen,
      centerType,
      actuatorType,
      hoseFitting,
      hosePressureClass,
      singleCoilOn,
      doubleCommand,
      manualOverrideA,
      manualOverrideB,
      faultType,
      selectedStationIndex,
      bankStationCommands,
      autoCycleBank,
      selectedPartId,
    });
  }, [
    mode,
    cutawayOpen,
    centerType,
    actuatorType,
    hoseFitting,
    hosePressureClass,
    singleCoilOn,
    doubleCommand,
    manualOverrideA,
    manualOverrideB,
    faultType,
    selectedStationIndex,
    bankStationCommands,
    autoCycleBank,
    selectedPartId,
  ]);

  const handleFocusPreset = useCallback((preset: DistributorCameraPresetId) => {
    setActivePreset(preset);
    controllerRef.current?.focusPreset(preset);
  }, []);

  const handleStationCommand = useCallback(
    (idx: number, cmd: 'NONE' | 'A' | 'B') => {
      setAutoCycleBank(false);
      setSelectedStationIndex(idx);
      setBankStationCommands((prev) => {
        const next = [...prev];
        next[idx] = cmd;
        return next;
      });
    },
    [],
  );

  const selectedPart = useMemo(
    () => findDistributorPartById(selectedPartId),
    [selectedPartId],
  );
  const hoveredPart = useMemo(
    () => (hoverInfo ? findDistributorPartById(hoverInfo.partId) : null),
    [hoverInfo],
  );
  const actuatorPhys = useMemo(
    () => computeActuatorPhysics(actuatorType),
    [actuatorType],
  );
  const hoseSpec = useMemo(
    () =>
      computeHoseSpec(
        actuatorType,
        hosePressureClass,
        hoseFitting,
        actuatorPhys.nominalPressureBar,
      ),
    [actuatorType, hosePressureClass, hoseFitting, actuatorPhys.nominalPressureBar],
  );
  const filteredGalleryAssets = useMemo(
    () =>
      galleryFilter === 'ALL'
        ? DISTRIBUTOR_REFERENCE_ASSETS
        : DISTRIBUTOR_REFERENCE_ASSETS.filter((a) => a.category === galleryFilter),
    [galleryFilter],
  );
  const activeModalAsset = useMemo(
    () =>
      DISTRIBUTOR_REFERENCE_ASSETS.find((a) => a.path === modalAssetPath) ??
      null,
    [modalAssetPath],
  );

  return (
    <div
      data-testid="distributor-workspace"
      data-mode={mode}
      data-actuator={actuatorType}
      data-hose-fitting={hoseFitting}
      data-hose-class={hosePressureClass}
      data-cutaway={cutawayOpen ? 'true' : 'false'}
      data-spool-pos={telemetry.spoolPos}
      data-coil-a-led={telemetry.coilALedOn ? 'ON' : 'OFF'}
      data-coil-b-led={telemetry.coilBLedOn ? 'ON' : 'OFF'}
      data-port-a={telemetry.portAState}
      data-port-b={telemetry.portBState}
      data-cyl-pos={telemetry.testCylinderPos}
      className="relative w-full h-full bg-[#0d1219]"
    >
      <div
        ref={canvasMountRef}
        data-testid="distributor-canvas"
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
          data-testid="distributor-inspector"
          aria-label="مفتش الموزعات الهيدروليكية والصور المرجعية"
          className="fixed top-14 left-0 bottom-0 z-20 w-[420px] max-w-[92vw] bg-[#101722] border-r border-slate-800 flex flex-col shadow-2xl"
        >
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#131c2a]">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-100 truncate">
                تشريح الموزعات 4/2 و 4/3 والموزع الكبير
              </h2>
              <p
                className="text-[11px] text-cyan-300 font-mono truncate"
                dir="ltr"
              >
                Tiroir · Bobines L1/L2 · Ressort de rappel · Prise DIN LED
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

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
            {/* Comparison Card: 4/2 vs 4/3 */}
            <div className="rounded-xl bg-[#141e2e] border border-cyan-500/35 p-3 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-cyan-300">
                <GitBranch className="w-3.5 h-3.5" />
                <span>الفرق الهندسي الجوهري: 4/2 مقابل 4/3 (الروسول والوضع الأوسط)</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-2 space-y-1">
                  <div className="font-bold text-emerald-300 font-mono" dir="ltr">
                    4/2 Monostable
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    <strong>بوبينة واحدة (L1)</strong> + <strong>روسول واحد</strong>.
                    عند فصل 24V يُرجع الروسول الفيران فوراً للخلف. لا يوجد وضع أوسط.
                  </p>
                </div>
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-2 space-y-1">
                  <div className="font-bold text-amber-300 font-mono" dir="ltr">
                    4/3 Bistable
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    <strong>بوبينتان (L1/L2)</strong> + <strong>نابضا توسيط</strong>.
                    عند فصل 24V يتمركز في الوسط (0) ليثبت الفيران بمكانه.
                  </p>
                </div>
              </div>
            </div>

            {/* Selected Part Detail */}
            {selectedPart && (
              <div className="rounded-xl bg-[#151f2e] border border-slate-700/80 p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: selectedPart.accent }}
                      />
                      <h3 className="text-sm font-bold text-slate-100 leading-snug">
                        {selectedPart.arabicTitle}
                      </h3>
                    </div>
                    <p
                      className="text-[11px] text-cyan-300 font-mono mt-0.5"
                      dir="ltr"
                    >
                      {selectedPart.frenchName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleFocusPreset(selectedPart.cameraPreset)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#1d2a3d] hover:bg-[#263750] border border-slate-700 text-[11px] text-sky-300 shrink-0 cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>تركيز</span>
                  </button>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {selectedPart.roleArabic}
                </p>
                <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-700/50 text-[11px] text-amber-200 leading-relaxed flex items-start gap-2">
                  <Wrench className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{selectedPart.diagnosticNoteArabic}</span>
                </div>
              </div>
            )}

            {/* Quick Parts Directory */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-400">
                مكوّنات الموزع ({DISTRIBUTOR_PARTS.length})
              </div>
              <div className="grid grid-cols-1 gap-1">
                {DISTRIBUTOR_PARTS.map((p) => {
                  const active = selectedPartId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPartId(p.id)}
                      className={`text-right px-2.5 py-2 rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-100'
                          : 'bg-[#131b28] border-slate-800/80 text-slate-300 hover:bg-[#1a2536]'
                      }`}
                    >
                      <span className="text-xs font-medium truncate">
                        {p.arabicTitle}
                      </span>
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: p.accent }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Engineering Spec Card: Hydraulic vs Pneumatic Actuator + Flexible Hose Physics */}
            <div
              data-testid="actuator-hose-spec-card"
              className="rounded-xl bg-[#131d2d] border border-orange-500/35 p-3 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-orange-300">
                  مواصفة الفيران والفليكسيبل النشط
                </span>
                <span
                  className="px-1.5 py-0.5 rounded bg-[#0c1320] border border-slate-700 text-[10px] font-mono text-cyan-300"
                  dir="ltr"
                >
                  Ø{actuatorPhys.boreMm}/{actuatorPhys.rodMm} · {actuatorPhys.nominalPressureBar} Bar
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-1.5">
                  <div className="text-[10px] text-slate-400">قوة الدفع (Fond)</div>
                  <div className="font-mono font-bold text-emerald-300" dir="ltr">
                    {actuatorPhys.extendForceKn} kN
                  </div>
                </div>
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-1.5">
                  <div className="text-[10px] text-slate-400">قوة السحب (Tige)</div>
                  <div className="font-mono font-bold text-sky-300" dir="ltr">
                    {actuatorPhys.retractForceKn} kN
                  </div>
                </div>
                <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-1.5">
                  <div className="text-[10px] text-slate-400">تسارع الرجوع</div>
                  <div className="font-mono font-bold text-amber-300" dir="ltr">
                    ×{actuatorPhys.retractSpeedRatio}
                  </div>
                </div>
              </div>
              <div className="rounded-lg bg-[#0d1420] border border-slate-800 p-2 space-y-1 text-[11px]">
                <div className="font-mono text-cyan-200 font-semibold" dir="ltr">
                  {hoseSpec.codeFr}
                </div>
                <div className="text-slate-200 font-medium">{hoseSpec.fittingTitleAr}</div>
                <div className="text-slate-400 leading-relaxed">{hoseSpec.mountingAdviceAr}</div>
              </div>
              {hoseSpec.pressureWarningAr && (
                <div
                  data-testid="hose-pressure-warning"
                  className="rounded-lg bg-rose-950/50 border border-rose-500/70 p-2 text-[11px] text-rose-200 font-semibold leading-relaxed"
                >
                  {hoseSpec.pressureWarningAr}
                </div>
              )}
            </div>

            {/* Real Workshop Photo Gallery (All 18 Real Cropped Assets: Valves + Cylinders + Hoses) */}
            <div
              data-testid="distributor-photo-gallery"
              className="space-y-2 pt-2 border-t border-slate-800"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
                  <span>المراجع الواقعية ({DISTRIBUTOR_REFERENCE_ASSETS.length} صور)</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {GALLERY_FILTERS.map((gf) => (
                  <button
                    key={gf.id}
                    type="button"
                    data-testid={`distrib-gallery-filter-${gf.id}`}
                    onClick={() => setGalleryFilter(gf.id)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border cursor-pointer ${
                      galleryFilter === gf.id
                        ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                        : 'bg-[#131b28] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {gf.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {filteredGalleryAssets.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    data-testid={`distrib-photo-card-${asset.id}`}
                    onClick={() => setModalAssetPath(asset.path)}
                    className="group text-right rounded-lg bg-[#0d1420] border border-slate-800 hover:border-cyan-400/60 overflow-hidden cursor-pointer flex flex-col"
                  >
                    <img
                      src={asset.path}
                      alt={asset.title}
                      className="w-full h-24 object-contain p-1 bg-white group-hover:scale-105 transition-transform"
                    />
                    <div className="p-1.5 space-y-0.5">
                      <div className="text-[11px] font-bold text-slate-100 leading-snug line-clamp-2">
                        {asset.title}
                      </div>
                      <div className="text-[10px] text-slate-400 leading-tight line-clamp-2">
                        {asset.subtitle}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Zoom Modal for Reference Photos */}
      {activeModalAsset && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="distributor-photo-modal"
          className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setModalAssetPath(null)}
        >
          <div
            className="max-w-3xl w-full rounded-xl bg-[#101722] border border-slate-700 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-100">
                {activeModalAsset.title}
              </div>
              <button
                type="button"
                onClick={() => setModalAssetPath(null)}
                aria-label="إغلاق الصورة"
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-white flex items-center justify-center max-h-[72vh] overflow-hidden">
              <img
                src={activeModalAsset.path}
                alt={activeModalAsset.title}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
            <div className="px-4 py-2.5 text-xs text-slate-300 bg-[#0d1420]">
              {activeModalAsset.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* Unified Bottom Interactive Collapsible Control Dock */}
      <UnifiedControlDock
        title="مختبر الموزعات الهيدروليكية 4/2 · 4/3 · Bloc 6"
        icon={<GitBranch className="w-3.5 h-3.5" />}
        accentClass="text-cyan-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        dockTestId="distributor-bottom-dock"
        toggleTestId="distributor-toggle-dock-btn"
        telemetry={
          <>
            <span
              className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-[11px] font-mono font-bold text-cyan-200 shrink-0"
              dir="ltr"
            >
              {telemetry.linePressureBar} Bar
            </span>
            <span className="text-xs text-slate-200 truncate max-w-[340px]">
              {telemetry.statusArabic}
            </span>
          </>
        }
      >
            {/* Row 1: Mode Switcher + Camera Presets + Cutaway */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-lg bg-[#0b111a] border border-slate-800 p-0.5 gap-0.5">
                {MODE_TABS.map((tab) => {
                  const active = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      data-testid={`distrib-mode-${tab.id}`}
                      onClick={() => setMode(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/60'
                          : 'text-slate-400 hover:text-slate-100 border border-transparent'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {CAMERA_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleFocusPreset(p.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                      activePreset === p.id
                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                        : 'bg-[#161f2e] border-slate-700 text-slate-300 hover:bg-[#1e2a3e]'
                    }`}
                  >
                    <Camera className="w-3 h-3" />
                    <span>{p.label}</span>
                  </button>
                ))}

                <button
                  type="button"
                  data-testid="distrib-toggle-cutaway"
                  onClick={() => setCutawayOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                    cutawayOpen
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-[#161f2e] border-slate-700 text-slate-300'
                  }`}
                >
                  <Scissors className="w-3 h-3" />
                  <span>{cutawayOpen ? 'تشريح مفتوح' : 'غلاف مغلق'}</span>
                </button>
              </div>
            </div>

            {/* Row 1.5: Actuator Type + Flexible Hose Fitting Head + Hose Pressure Rating */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/70">
              {mode !== 'BANK_MULTI' && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] font-bold text-slate-400 ml-1">الفيران:</span>
                  {ACTUATOR_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`distrib-actuator-${opt.id}`}
                      onClick={() => {
                        setActuatorType(opt.id);
                        if (opt.id === 'HYDRAULIC_MILL') {
                          setHosePressureClass('EN856_4SP');
                        }
                      }}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                        actuatorType === opt.id
                          ? opt.id === 'PNEUMATIC_ISO15552'
                            ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                            : 'bg-orange-500/20 border-orange-400/70 text-orange-200'
                          : 'bg-[#121a27] border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-400">رأس الفليكسيبل:</span>
                {FITTING_OPTIONS.map((fit) => (
                  <button
                    key={fit.id}
                    type="button"
                    data-testid={`distrib-fitting-${fit.id}`}
                    onClick={() => setHoseFitting(fit.id)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                      hoseFitting === fit.id
                        ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100'
                        : 'bg-[#121a27] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {fit.label}
                  </button>
                ))}

                {(mode === 'BANK_MULTI' || actuatorType !== 'PNEUMATIC_ISO15552') && (
                  <div className="inline-flex items-center gap-1 mr-1">
                    {HOSE_CLASS_OPTIONS.map((hc) => (
                      <button
                        key={hc.id}
                        type="button"
                        data-testid={`distrib-hose-class-${hc.id}`}
                        onClick={() => setHosePressureClass(hc.id)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border cursor-pointer ${
                          hosePressureClass === hc.id
                            ? hc.id === 'EN856_4SP'
                              ? 'bg-indigo-500/25 border-indigo-400 text-indigo-100'
                              : 'bg-slate-600/35 border-slate-400 text-slate-100'
                            : 'bg-[#121a27] border-slate-800 text-slate-400'
                        }`}
                        dir="ltr"
                      >
                        {hc.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Row 2: Mode-Specific Live Controls */}
            {mode === 'SINGLE_4_2' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="distrib-42-toggle-l1"
                    onClick={() => setSingleCoilOn((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      singleCoilOn
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                        : 'bg-[#162030] border-slate-600 text-slate-200 hover:bg-[#1e2c42]'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>
                      {singleCoilOn
                        ? 'البوبينة L1 (24V ON) — P→A'
                        : 'فصل L1 (رجوع بالروسول P→B)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="distrib-manual-override-a"
                    onClick={() => setManualOverrideA((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer ${
                      manualOverrideA
                        ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                        : 'bg-[#151e2c] border-slate-700 text-slate-300'
                    }`}
                  >
                    <Hand className="w-3.5 h-3.5" />
                    <span>دفع يدوي L1</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {(['NONE', 'COIL_BURNT', 'SPOOL_JAMMED'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      data-testid={`distrib-fault-${f}`}
                      onClick={() => setFaultType(f)}
                      className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                        faultType === f
                          ? f === 'NONE'
                            ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                            : 'bg-rose-500/25 border-rose-400 text-rose-200'
                          : 'bg-[#141c28] border-slate-800 text-slate-400'
                      }`}
                    >
                      {f === 'NONE'
                        ? 'وضع سليم'
                        : f === 'COIL_BURNT'
                          ? 'ملف محترق'
                          : 'Tiroir عالق'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode === 'DOUBLE_4_3' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="distrib-43-l1"
                    onClick={() => setDoubleCommand('L1_A')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      doubleCommand === 'L1_A'
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                        : 'bg-[#151e2c] border-slate-700 text-slate-300'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>بوبينة L1 (تقدم P→A)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="distrib-43-repos"
                    onClick={() => setDoubleCommand('REPOS')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      doubleCommand === 'REPOS'
                        ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                        : 'bg-[#151e2c] border-slate-700 text-slate-300'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>الوضع الأوسط 0 (Repos)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="distrib-43-l2"
                    onClick={() => setDoubleCommand('L2_B')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      doubleCommand === 'L2_B'
                        ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                        : 'bg-[#151e2c] border-slate-700 text-slate-300'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>بوبينة L2 (رجوع P→B)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="distrib-center-toggle"
                    onClick={() =>
                      setCenterType((t) =>
                        t === 'TANDEM_PT' ? 'CLOSED' : 'TANDEM_PT',
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] bg-[#161f2e] border border-slate-600 text-cyan-200 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>
                      {centerType === 'TANDEM_PT'
                        ? 'الوسط: Centre tandem P→T'
                        : 'الوسط: Centre fermé مغلق'}
                    </span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setManualOverrideA((v) => !v);
                      setManualOverrideB(false);
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                      manualOverrideA
                        ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                        : 'bg-[#141c28] border-slate-700 text-slate-300'
                    }`}
                  >
                    يدوي L1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setManualOverrideB((v) => !v);
                      setManualOverrideA(false);
                    }}
                    className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                      manualOverrideB
                        ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                        : 'bg-[#141c28] border-slate-700 text-slate-300'
                    }`}
                  >
                    يدوي L2
                  </button>
                  {(['NONE', 'COIL_BURNT', 'SPOOL_JAMMED'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFaultType(f)}
                      className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                        faultType === f
                          ? f === 'NONE'
                            ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                            : 'bg-rose-500/25 border-rose-400 text-rose-200'
                          : 'bg-[#141c28] border-slate-800 text-slate-400'
                      }`}
                    >
                      {f === 'NONE'
                        ? 'سليم'
                        : f === 'COIL_BURNT'
                          ? 'ملف محترق'
                          : 'عالق'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode === 'BANK_MULTI' && (
              <div className="space-y-2 pt-1 border-t border-slate-800/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {BANK_STATION_SPECS.map((st, idx) => {
                      const cmd = telemetry.bankStationCommands[idx];
                      const active = telemetry.selectedStationIndex === idx;
                      return (
                        <div
                          key={st.id}
                          className={`rounded-lg px-2 py-1 border flex items-center gap-1.5 ${
                            active
                              ? 'bg-[#1a2638] border-cyan-400/70'
                              : 'bg-[#111926] border-slate-800'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleStationCommand(idx, 'A')}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer ${
                              cmd === 'A'
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {st.codeA}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStationCommand(idx, 'NONE')}
                            className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
                            title={st.titleAr}
                          >
                            0
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStationCommand(idx, 'B')}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer ${
                              cmd === 'B'
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {st.codeB}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    data-testid="distrib-bank-autocycle"
                    onClick={() => setAutoCycleBank((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      autoCycleBank
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                        : 'bg-[#162030] border-slate-600 text-slate-200 hover:bg-[#1e2c42]'
                    }`}
                  >
                    {autoCycleBank ? (
                      <>
                        <Square className="w-3.5 h-3.5" />
                        <span>إيقاف الدورة التلقائية</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>تشغيل دورة الموزع الكبير</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
      </UnifiedControlDock>
    </div>
  );
};
