import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
import {
  DockButton,
  DockCameraRail,
  DockSection,
  UnifiedControlDock,
} from './UnifiedControlDock';
import {
  InspectorDrawerShell,
  InspectorMetricCell,
  InspectorSection,
} from './InspectorShell';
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
  { id: 'SINGLE_4_2', label: '4/2 بوبينة', sub: 'Monostable' },
  { id: 'DOUBLE_4_3', label: '4/3 بوبينتان', sub: 'Bistable' },
  { id: 'BANK_MULTI', label: 'موزع كبير 6×2', sub: 'Bloc BILLION' },
];

const CAMERA_PRESETS: { id: DistributorCameraPresetId; label: string }[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'SPOOL_CUTAWAY', label: 'تشريح T·A·P·B والـ Tiroir' },
  { id: 'DIN_COILS', label: 'البوبينات وفيشة DIN واللمبة' },
  { id: 'CYLINDER_LOAD', label: 'الفيران والفليكسيبلات' },
];

const ACTUATOR_OPTIONS: { id: ActuatorTechnology; label: string }[] = [
  { id: 'HYDRAULIC_WELDED', label: 'ملحوم 50/30' },
  { id: 'HYDRAULIC_MILL', label: 'ثقيل 80/50' },
  { id: 'PNEUMATIC_ISO15552', label: 'هوائي ISO' },
];

const FITTING_OPTIONS: { id: HoseFittingHead; label: string }[] = [
  { id: 'STRAIGHT_SWIVEL', label: 'مستقيم' },
  { id: 'ELBOW_90', label: 'كود 90°' },
  { id: 'BANJO_BOLT', label: 'بانجو' },
];

const HOSE_CLASS_OPTIONS: { id: HosePressureClass; label: string }[] = [
  { id: 'EN853_2SN', label: '2SN · 215B' },
  { id: 'EN856_4SP', label: '4SP · 380B' },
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
  const [drawerTab, setDrawerTab] = useState<'INSPECT' | 'PARTS' | 'PHOTOS'>('INSPECT');
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: DistributorPartId | null) => {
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
        testId="distributor-inspector"
        ariaLabel="مفتش الموزعات الهيدروليكية والصور المرجعية"
        widthClass="w-[416px]"
        title="تشريح الموزعات 4/2 و 4/3"
        subtitle="Tiroir · Bobines L1/L2 · Ressort · Prise DIN LED"
        icon={<GitBranch className="w-4 h-4" />}
        iconToneClass="bg-cyan-500/15 text-cyan-300 border-cyan-400/25"
        activeTab={drawerTab}
        onTabChange={(id) => setDrawerTab(id as 'INSPECT' | 'PARTS' | 'PHOTOS')}
        tabs={[
          { id: 'INSPECT', label: 'التشريح والمواصفة', testId: 'distrib-tab-inspect' },
          { id: 'PARTS', label: 'المكونات', count: DISTRIBUTOR_PARTS.length, testId: 'distrib-tab-parts' },
          { id: 'PHOTOS', label: 'المراجع', count: DISTRIBUTOR_REFERENCE_ASSETS.length, testId: 'distrib-tab-photos' },
        ]}
      >
        {drawerTab === 'INSPECT' && (
          <>
            <InspectorSection
              title="الفرق الجوهري: 4/2 مقابل 4/3"
              icon={<GitBranch className="w-3.5 h-3.5 text-cyan-300 shrink-0" />}
              tone="cyan"
            >
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-2xl bg-black/25 border border-white/[0.07] p-2.5 space-y-1">
                  <div className="font-bold text-emerald-300 font-mono" dir="ltr">
                    4/2 Monostable
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    <strong>بوبينة واحدة (L1)</strong> + <strong>روسول واحد</strong>.
                    عند فصل 24V يُرجع الروسول الفيران فوراً للخلف.
                  </p>
                </div>
                <div className="rounded-2xl bg-black/25 border border-white/[0.07] p-2.5 space-y-1">
                  <div className="font-bold text-amber-300 font-mono" dir="ltr">
                    4/3 Bistable
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    <strong>بوبينتان (L1/L2)</strong> + <strong>نابضا توسيط</strong>.
                    عند فصل 24V يتمركز في الوسط (0) لتثبيت الفيران.
                  </p>
                </div>
              </div>
            </InspectorSection>

            {selectedPart && (
              <InspectorSection
                title={selectedPart.arabicTitle}
                action={
                  <button
                    type="button"
                    onClick={() => handleFocusPreset(selectedPart.cameraPreset)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.1] text-[11px] text-sky-300 shrink-0 cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>تركيز</span>
                  </button>
                }
              >
                <p className="text-[11px] text-cyan-300 font-mono" dir="ltr">
                  {selectedPart.frenchName}
                </p>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {selectedPart.roleArabic}
                </p>
                <div className="p-3 rounded-2xl bg-amber-500/[0.08] border border-amber-400/25 text-[11px] text-amber-100/90 leading-relaxed flex items-start gap-2">
                  <Wrench className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{selectedPart.diagnosticNoteArabic}</span>
                </div>
              </InspectorSection>
            )}

            <InspectorSection
              testId="actuator-hose-spec-card"
              title="مواصفة الفيران والفليكسيبل النشط"
              meta={`Ø${actuatorPhys.boreMm}/${actuatorPhys.rodMm} · ${actuatorPhys.nominalPressureBar}B`}
            >
              <div className="grid grid-cols-3 gap-2">
                <InspectorMetricCell
                  label="قوة الدفع"
                  value={`${actuatorPhys.extendForceKn} kN`}
                  valueClass="text-emerald-300"
                />
                <InspectorMetricCell
                  label="قوة السحب"
                  value={`${actuatorPhys.retractForceKn} kN`}
                  valueClass="text-sky-300"
                />
                <InspectorMetricCell
                  label="تسارع الرجوع"
                  value={`×${actuatorPhys.retractSpeedRatio}`}
                  valueClass="text-amber-300"
                />
              </div>
              <div className="rounded-2xl bg-black/25 border border-white/[0.07] p-3 space-y-1 text-[11px]">
                <div className="font-mono text-cyan-200 font-semibold" dir="ltr">
                  {hoseSpec.codeFr}
                </div>
                <div className="text-slate-200 font-medium">{hoseSpec.fittingTitleAr}</div>
                <div className="text-slate-400 leading-relaxed">{hoseSpec.mountingAdviceAr}</div>
              </div>
              {hoseSpec.pressureWarningAr && (
                <div
                  data-testid="hose-pressure-warning"
                  className="rounded-2xl bg-rose-500/18 border border-rose-400/55 p-2.5 text-[11px] text-rose-100 font-semibold leading-relaxed"
                >
                  {hoseSpec.pressureWarningAr}
                </div>
              )}
            </InspectorSection>
          </>
        )}

        {drawerTab === 'PARTS' && (
          <InspectorSection title={`مكوّنات الموزع والفيران (${DISTRIBUTOR_PARTS.length})`}>
            <div className="space-y-1.5">
              {DISTRIBUTOR_PARTS.map((p) => {
                const active = selectedPartId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPartId(p.id);
                      handleFocusPreset(p.cameraPreset);
                      setDrawerTab('INSPECT');
                    }}
                    className={`w-full text-right px-3 py-2.5 rounded-2xl transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-cyan-500/18 border border-cyan-400/55 text-cyan-100 font-semibold'
                        : 'oneui-soft-row text-slate-200'
                    }`}
                  >
                    <span className="text-xs truncate">{p.arabicTitle}</span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.accent }}
                    />
                  </button>
                );
              })}
            </div>
          </InspectorSection>
        )}

        {drawerTab === 'PHOTOS' && (
          <InspectorSection
            testId="distributor-photo-gallery"
            title={`المراجع الواقعية (${DISTRIBUTOR_REFERENCE_ASSETS.length} صورة)`}
            icon={<ImageIcon className="w-3.5 h-3.5 text-cyan-300 shrink-0" />}
          >
            <div className="oneui-capsule-track rounded-full p-0.5 flex items-center gap-0.5 flex-wrap">
              {GALLERY_FILTERS.map((gf) => (
                <button
                  key={gf.id}
                  type="button"
                  data-testid={`distrib-gallery-filter-${gf.id}`}
                  onClick={() => setGalleryFilter(gf.id)}
                  className={`flex-1 min-w-fit h-7 px-2 rounded-full text-[10.5px] font-semibold cursor-pointer transition-colors ${
                    galleryFilter === gf.id
                      ? 'oneui-active-capsule'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  {gf.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {filteredGalleryAssets.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  data-testid={`distrib-photo-card-${asset.id}`}
                  onClick={() => setModalAssetPath(asset.path)}
                  className="group text-right rounded-2xl bg-black/30 border border-white/[0.08] hover:border-cyan-400/55 overflow-hidden cursor-pointer flex flex-col transition-colors"
                >
                  <img
                    src={asset.path}
                    alt={asset.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-24 object-contain p-1 bg-white group-hover:scale-105 transition-transform duration-200"
                  />
                  <div className="p-2 space-y-0.5">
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
          </InspectorSection>
        )}
      </InspectorDrawerShell>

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
        positionClass={
          inspectorOpen ? 'right-4 left-4 lg:left-[444px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="distributor-bottom-dock"
        toggleTestId="distributor-toggle-dock-btn"
        telemetry={
          <>
            <span
              className="font-mono font-bold text-cyan-300 shrink-0"
              dir="ltr"
            >
              {telemetry.linePressureBar} Bar
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-[11px] text-slate-200 truncate max-w-[380px]">
              {telemetry.statusArabic}
            </span>
          </>
        }
      >
        {/* Row 1: Valve Mode & Live Actuation | Cylinders & Flexible Hoses */}
        <div className="flex flex-wrap items-stretch gap-2">
          <DockSection
            label="وضع الموزع والمحاكاة"
            icon={<Zap className="w-3.5 h-3.5" />}
            accentClass="text-cyan-300"
            className="flex-1 min-w-[360px]"
          >
            <div
              role="group"
              aria-label="نوع الموزع الهيدروليكي"
              className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5 flex-wrap max-w-full"
            >
              {MODE_TABS.map((tab) => {
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`distrib-mode-${tab.id}`}
                    aria-pressed={active}
                    onClick={() => setMode(tab.id)}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'oneui-active-capsule'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {mode === 'SINGLE_4_2' && (
              <>
                <DockButton
                  data-testid="distrib-42-toggle-l1"
                  aria-pressed={singleCoilOn}
                  variant={singleCoilOn ? 'success' : 'primary'}
                  onClick={() => setSingleCoilOn((v) => !v)}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>
                    {singleCoilOn
                      ? 'البوبينة L1 (24V ON) — P→A'
                      : 'فصل L1 (رجوع بالروسول P→B)'}
                  </span>
                </DockButton>

                <DockButton
                  data-testid="distrib-manual-override-a"
                  aria-pressed={manualOverrideA}
                  variant={manualOverrideA ? 'active' : 'default'}
                  onClick={() => setManualOverrideA((v) => !v)}
                >
                  <Hand className="w-3.5 h-3.5" />
                  <span>دفع يدوي L1</span>
                </DockButton>
              </>
            )}

            {mode === 'DOUBLE_4_3' && (
              <>
                <div
                  role="group"
                  aria-label="أوامر بوبينات 4/3"
                  className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5"
                >
                  <button
                    type="button"
                    data-testid="distrib-43-l1"
                    aria-pressed={doubleCommand === 'L1_A'}
                    onClick={() => setDoubleCommand('L1_A')}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      doubleCommand === 'L1_A'
                        ? 'bg-emerald-500/30 text-emerald-100 shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    <span>L1 (P→A)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="distrib-43-repos"
                    aria-pressed={doubleCommand === 'REPOS'}
                    onClick={() => setDoubleCommand('REPOS')}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      doubleCommand === 'REPOS'
                        ? 'oneui-active-capsule'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>الوسط 0</span>
                  </button>

                  <button
                    type="button"
                    data-testid="distrib-43-l2"
                    aria-pressed={doubleCommand === 'L2_B'}
                    onClick={() => setDoubleCommand('L2_B')}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      doubleCommand === 'L2_B'
                        ? 'bg-amber-500/30 text-amber-100 shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    <span>L2 (P→B)</span>
                  </button>
                </div>

                <DockButton
                  data-testid="distrib-center-toggle"
                  variant="default"
                  onClick={() =>
                    setCenterType((t) =>
                      t === 'TANDEM_PT' ? 'CLOSED' : 'TANDEM_PT',
                    )
                  }
                >
                  <Layers className="w-3.5 h-3.5 text-cyan-300" />
                  <span>
                    {centerType === 'TANDEM_PT' ? 'Centre tandem P→T' : 'Centre fermé'}
                  </span>
                </DockButton>

                <DockButton
                  aria-pressed={manualOverrideA}
                  variant={manualOverrideA ? 'active' : 'default'}
                  onClick={() => {
                    setManualOverrideA((v) => !v);
                    setManualOverrideB(false);
                  }}
                >
                  <span>يدوي L1</span>
                </DockButton>

                <DockButton
                  aria-pressed={manualOverrideB}
                  variant={manualOverrideB ? 'cutaway' : 'default'}
                  onClick={() => {
                    setManualOverrideB((v) => !v);
                    setManualOverrideA(false);
                  }}
                >
                  <span>يدوي L2</span>
                </DockButton>
              </>
            )}

            {mode === 'BANK_MULTI' && (
              <>
                <DockButton
                  data-testid="distrib-bank-autocycle"
                  aria-pressed={autoCycleBank}
                  variant={autoCycleBank ? 'success' : 'primary'}
                  onClick={() => setAutoCycleBank((v) => !v)}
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
                </DockButton>

                <div className="flex flex-wrap items-center gap-1">
                  {BANK_STATION_SPECS.map((st, idx) => {
                    const cmd = telemetry.bankStationCommands[idx];
                    const active = telemetry.selectedStationIndex === idx;
                    return (
                      <div
                        key={st.id}
                        className={`rounded-full px-1.5 py-0.5 border flex items-center gap-1 ${
                          active
                            ? 'bg-cyan-500/18 border-cyan-400/70'
                            : 'bg-white/[0.05] border-white/[0.1]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleStationCommand(idx, 'A')}
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold cursor-pointer ${
                            cmd === 'A'
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-white/[0.08] text-slate-300 hover:bg-white/[0.15]'
                          }`}
                        >
                          {st.codeA}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStationCommand(idx, 'NONE')}
                          className="text-[10px] text-slate-400 hover:text-white px-0.5 cursor-pointer"
                          title={st.titleAr}
                        >
                          0
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStationCommand(idx, 'B')}
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold cursor-pointer ${
                            cmd === 'B'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-white/[0.08] text-slate-300 hover:bg-white/[0.15]'
                          }`}
                        >
                          {st.codeB}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </DockSection>

          <DockSection
            label="الفيران والفليكسيبلات"
            icon={<Wrench className="w-3.5 h-3.5" />}
            accentClass="text-orange-300"
          >
            {mode !== 'BANK_MULTI' && (
              <div
                role="group"
                aria-label="نوع الفيران"
                className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5 flex-wrap max-w-full"
              >
                {ACTUATOR_OPTIONS.map((opt) => {
                  const active = actuatorType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`distrib-actuator-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => {
                        setActuatorType(opt.id);
                        if (opt.id === 'HYDRAULIC_MILL') {
                          setHosePressureClass('EN856_4SP');
                        }
                      }}
                      className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                        active
                          ? 'oneui-active-capsule'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div
              role="group"
              aria-label="رأس الفليكسيبل"
              className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5 flex-wrap max-w-full"
            >
              {FITTING_OPTIONS.map((fit) => {
                const active = hoseFitting === fit.id;
                return (
                  <button
                    key={fit.id}
                    type="button"
                    data-testid={`distrib-fitting-${fit.id}`}
                    aria-pressed={active}
                    onClick={() => setHoseFitting(fit.id)}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'oneui-active-capsule'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    {fit.label}
                  </button>
                );
              })}
            </div>

            {(mode === 'BANK_MULTI' || actuatorType !== 'PNEUMATIC_ISO15552') && (
              <div
                role="group"
                aria-label="فئة ضغط الفليكسيبل"
                className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5"
                dir="ltr"
              >
                {HOSE_CLASS_OPTIONS.map((hc) => {
                  const active = hosePressureClass === hc.id;
                  return (
                    <button
                      key={hc.id}
                      type="button"
                      data-testid={`distrib-hose-class-${hc.id}`}
                      aria-pressed={active}
                      onClick={() => setHosePressureClass(hc.id)}
                      className={`h-7 px-2.5 rounded-full text-[10.5px] font-mono font-bold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                        active
                          ? 'oneui-active-capsule'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                      }`}
                    >
                      {hc.label}
                    </button>
                  );
                })}
              </div>
            )}
          </DockSection>
        </div>

        {/* Row 2: Cutaway & Faults | Standardized Camera Rail */}
        <div className="flex flex-wrap items-stretch gap-2">
          <DockSection
            label="المقاطع والأعطال"
            icon={<Scissors className="w-3.5 h-3.5" />}
            accentClass="text-amber-300"
          >
            <DockButton
              data-testid="distrib-toggle-cutaway"
              aria-pressed={cutawayOpen}
              variant={cutawayOpen ? 'cutaway' : 'default'}
              onClick={() => setCutawayOpen((v) => !v)}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{cutawayOpen ? 'تشريح مفتوح' : 'غلاف مغلق'}</span>
            </DockButton>

            {mode !== 'BANK_MULTI' && (
              <div
                role="group"
                aria-label="حالة عطل الموزع"
                className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5"
              >
                {(['NONE', 'COIL_BURNT', 'SPOOL_JAMMED'] as const).map((f) => {
                  const active = faultType === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      data-testid={`distrib-fault-${f}`}
                      aria-pressed={active}
                      onClick={() => setFaultType(f)}
                      className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap ${
                        active
                          ? f === 'NONE'
                            ? 'bg-emerald-500/25 text-emerald-100'
                            : 'bg-rose-500/35 text-rose-100'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                      }`}
                    >
                      {f === 'NONE'
                        ? 'وضع سليم'
                        : f === 'COIL_BURNT'
                          ? 'ملف محترق'
                          : 'Tiroir عالق'}
                    </button>
                  );
                })}
              </div>
            )}
          </DockSection>

          <DockCameraRail
            options={CAMERA_PRESETS.map((p) => ({
              id: p.id,
              label: p.label,
              testId: `distrib-preset-${p.id}`,
            }))}
            activeId={activePreset}
            onSelect={handleFocusPreset}
            accentClass="text-cyan-300"
            className="flex-1 min-w-[340px]"
          />
        </div>
      </UnifiedControlDock>
    </div>
  );
};
