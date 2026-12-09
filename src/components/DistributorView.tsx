import React, { useCallback, useMemo, useState } from 'react';
import {
  GitBranch,
  Hand,
  Image as ImageIcon,
  Layers,
  Play,
  RotateCcw,
  Scissors,
  Square,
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
  InspectorDrawerShell,
  InspectorMetricCell,
  InspectorSection,
} from './InspectorShell';
import { ImageLightboxModal } from './ImageLightboxModal';
import {
  StudioCanvasStage,
  StudioPartInspectCard,
  StudioPartsList,
  StudioReferencePhotoCard,
  StudioSegmentedCapsules,
  useStudioSceneView,
} from './StudioViewCommon';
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

const MODE_TABS: { id: DistributorViewMode; label: string; testId: string }[] = [
  { id: 'SINGLE_4_2', label: '4/2 بوبينة', testId: 'distrib-mode-SINGLE_4_2' },
  { id: 'DOUBLE_4_3', label: '4/3 بوبينتان', testId: 'distrib-mode-DOUBLE_4_3' },
  { id: 'BANK_MULTI', label: 'موزع كبير 6×2', testId: 'distrib-mode-BANK_MULTI' },
];

const CAMERA_PRESETS: { id: DistributorCameraPresetId; label: string }[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'SPOOL_CUTAWAY', label: 'تشريح T·A·P·B والـ Tiroir' },
  { id: 'DIN_COILS', label: 'البوبينات وفيشة DIN واللمبة' },
  { id: 'CYLINDER_LOAD', label: 'الفيران والفليكسيبلات' },
];

const ACTUATOR_OPTIONS: { id: ActuatorTechnology; label: string; testId: string }[] = [
  { id: 'HYDRAULIC_WELDED', label: 'ملحوم 50/30', testId: 'distrib-actuator-HYDRAULIC_WELDED' },
  { id: 'HYDRAULIC_MILL', label: 'ثقيل 80/50', testId: 'distrib-actuator-HYDRAULIC_MILL' },
  { id: 'PNEUMATIC_ISO15552', label: 'هوائي ISO', testId: 'distrib-actuator-PNEUMATIC_ISO15552' },
];

const FITTING_OPTIONS: { id: HoseFittingHead; label: string; testId: string }[] = [
  { id: 'STRAIGHT_SWIVEL', label: 'مستقيم', testId: 'distrib-fitting-STRAIGHT_SWIVEL' },
  { id: 'ELBOW_90', label: 'كود 90°', testId: 'distrib-fitting-ELBOW_90' },
  { id: 'BANJO_BOLT', label: 'بانجو', testId: 'distrib-fitting-BANJO_BOLT' },
];

const HOSE_CLASS_OPTIONS: { id: HosePressureClass; label: string; testId: string }[] = [
  { id: 'EN853_2SN', label: '2SN · 215B', testId: 'distrib-hose-class-EN853_2SN' },
  { id: 'EN856_4SP', label: '4SP · 380B', testId: 'distrib-hose-class-EN856_4SP' },
];

const FAULT_OPTIONS: { id: DistributorFaultType; label: string; testId: string }[] = [
  { id: 'NONE', label: 'وضع سليم', testId: 'distrib-fault-NONE' },
  { id: 'COIL_BURNT', label: 'ملف محترق', testId: 'distrib-fault-COIL_BURNT' },
  { id: 'SPOOL_JAMMED', label: 'Tiroir عالق', testId: 'distrib-fault-SPOOL_JAMMED' },
];

const GALLERY_FILTERS: {
  id: 'ALL' | DistributorReferenceCategory;
  label: string;
  testId: string;
}[] = [
  { id: 'ALL', label: 'الكل (18)', testId: 'distrib-gallery-filter-ALL' },
  { id: 'CYLINDERS', label: 'الفيرانات (5)', testId: 'distrib-gallery-filter-CYLINDERS' },
  { id: 'HOSES', label: 'الفليكسيبلات (3)', testId: 'distrib-gallery-filter-HOSES' },
  { id: 'VALVES', label: 'الموزعات (10)', testId: 'distrib-gallery-filter-VALVES' },
];

export const DistributorView: React.FC<DistributorViewProps> = ({
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const [mode, setMode] = useState<DistributorViewMode>(INITIAL_DISTRIBUTOR_STATE.mode);
  const [cutawayOpen, setCutawayOpen] = useState(INITIAL_DISTRIBUTOR_STATE.cutawayOpen);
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
  const [bankStationCommands, setBankStationCommands] = useState<Array<'NONE' | 'A' | 'B'>>(
    INITIAL_DISTRIBUTOR_STATE.bankStationCommands,
  );
  const [autoCycleBank, setAutoCycleBank] = useState(false);

  const controlsBase = useMemo(
    () => ({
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
    }),
    [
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
    DistributorState,
    DistributorPartId,
    DistributorHoverInfo,
    typeof controlsBase,
    DistributorCameraPresetId,
    DistributorSceneController,
    'INSPECT' | 'PARTS' | 'PHOTOS',
    typeof controlsBase & { selectedPartId: DistributorPartId | null }
  >({
    initialState: INITIAL_DISTRIBUTOR_STATE,
    initialPreset: 'ISOMETRIC',
    initialDrawerTab: 'INSPECT',
    inspectTab: 'INSPECT',
    initialSelectedPartId: 'connected_cylinder',
    webglErrorMessage: 'تعذّر تشغيل العرض ثلاثي الأبعاد للموزعات الهيدروليكية.',
    onInspectorOpenChange,
    createController: (mountEl, initState, cbs) =>
      new DistributorSceneController(mountEl, initState, cbs),
    controls: controlsBase,
    mapControls: (c, pid) => ({ ...c, selectedPartId: pid }),
  });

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
  const actuatorPhys = useMemo(() => computeActuatorPhysics(actuatorType), [actuatorType]);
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
    () => DISTRIBUTOR_REFERENCE_ASSETS.find((a) => a.path === modalAssetPath) ?? null,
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
      <StudioCanvasStage
        canvasMountRef={canvasMountRef}
        canvasTestId="distributor-canvas"
        webglError={webglError}
        hoverInfo={hoverInfo}
        hoveredPart={hoveredPart}
      />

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
        iconToneClass="bg-cyan-500/12 text-cyan-700 border-cyan-500/25 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-400/25"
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
              icon={<GitBranch className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-300 shrink-0" />}
              tone="cyan"
            >
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-2xl bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-black/25 dark:border-white/[0.07] p-2.5 space-y-1">
                  <div className="font-bold text-emerald-700 dark:text-emerald-300 font-mono" dir="ltr">
                    4/2 Monostable
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    <strong>بوبينة واحدة (L1)</strong> + <strong>روسول واحد</strong>.
                    عند فصل 24V يُرجع الروسول الفيران فوراً للخلف.
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-black/25 dark:border-white/[0.07] p-2.5 space-y-1">
                  <div className="font-bold text-amber-700 dark:text-amber-300 font-mono" dir="ltr">
                    4/3 Bistable
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    <strong>بوبينتان (L1/L2)</strong> + <strong>نابضا توسيط</strong>.
                    عند فصل 24V يتمركز في الوسط (0) لتثبيت الفيران.
                  </p>
                </div>
              </div>
            </InspectorSection>

            {selectedPart && (
              <StudioPartInspectCard
                title={selectedPart.arabicTitle}
                frenchName={selectedPart.frenchName}
                frenchNameClass="text-cyan-700 dark:text-cyan-300"
                bodyText={selectedPart.roleArabic}
                noteText={selectedPart.diagnosticNoteArabic}
                onFocus={() => handleFocusPreset(selectedPart.cameraPreset)}
              />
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
                  valueClass="text-emerald-700 dark:text-emerald-300"
                />
                <InspectorMetricCell
                  label="قوة السحب"
                  value={`${actuatorPhys.retractForceKn} kN`}
                  valueClass="text-sky-700 dark:text-sky-300"
                />
                <InspectorMetricCell
                  label="تسارع الرجوع"
                  value={`×${actuatorPhys.retractSpeedRatio}`}
                  valueClass="text-amber-700 dark:text-amber-300"
                />
              </div>
              <div className="rounded-2xl bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-black/25 dark:border-white/[0.07] p-3 space-y-1 text-[11px]">
                <div className="font-mono text-cyan-800 dark:text-cyan-200 font-semibold" dir="ltr">
                  {hoseSpec.codeFr}
                </div>
                <div className="text-slate-800 dark:text-slate-200 font-medium">{hoseSpec.fittingTitleAr}</div>
                <div className="text-slate-600 dark:text-slate-400 leading-relaxed">{hoseSpec.mountingAdviceAr}</div>
              </div>
              {hoseSpec.pressureWarningAr && (
                <div
                  data-testid="hose-pressure-warning"
                  className="rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 dark:bg-rose-500/18 dark:border-rose-400/55 p-2.5 text-[11px] dark:text-rose-100 font-semibold leading-relaxed"
                >
                  {hoseSpec.pressureWarningAr}
                </div>
              )}
            </InspectorSection>
          </>
        )}

        {drawerTab === 'PARTS' && (
          <InspectorSection title={`مكوّنات الموزع والفيران (${DISTRIBUTOR_PARTS.length})`}>
            <StudioPartsList
              parts={DISTRIBUTOR_PARTS}
              selectedPartId={selectedPartId}
              subtitleKey="none"
              activeClassName="bg-cyan-500/14 border border-cyan-500/45 text-cyan-950 dark:bg-cyan-500/18 dark:border-cyan-400/55 dark:text-cyan-100 font-semibold"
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
            testId="distributor-photo-gallery"
            title={`المراجع الواقعية (${DISTRIBUTOR_REFERENCE_ASSETS.length} صورة)`}
            icon={<ImageIcon className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-300 shrink-0" />}
          >
            <StudioSegmentedCapsules
              ariaLabel="تصفية صور الموزعات والفليكسيبلات"
              options={GALLERY_FILTERS}
              activeId={galleryFilter}
              onSelect={setGalleryFilter}
              className="oneui-capsule-track rounded-full p-0.5 flex items-center gap-0.5 flex-wrap"
              itemClassName="flex-1 min-w-fit h-7 px-2 rounded-full text-[10.5px] font-semibold cursor-pointer transition-colors"
            />

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {filteredGalleryAssets.map((asset) => (
                <StudioReferencePhotoCard
                  key={asset.id}
                  testId={`distrib-photo-card-${asset.id}`}
                  src={asset.path}
                  alt={asset.title}
                  title={asset.title}
                  subtitle={asset.subtitle}
                  onClick={() => setModalAssetPath(asset.path)}
                  className="border-slate-900/10 hover:border-cyan-500/55 dark:border-white/[0.08] dark:hover:border-cyan-400/55 flex flex-col"
                  imgClassName="w-full h-24 object-contain p-1 bg-white group-hover:scale-105 transition-transform duration-200"
                />
              ))}
            </div>
          </InspectorSection>
        )}
      </InspectorDrawerShell>

      {activeModalAsset && (
        <ImageLightboxModal
          src={activeModalAsset.path}
          alt={activeModalAsset.title}
          title={activeModalAsset.title}
          footer={activeModalAsset.subtitle}
          testId="distributor-photo-modal"
          lightImageBg
          onClose={() => setModalAssetPath(null)}
        />
      )}

      {/* Unified Bottom Interactive Collapsible Control Dock */}
      <UnifiedControlDock
        title="مختبر الموزعات الهيدروليكية 4/2 · 4/3 · Bloc 6"
        icon={<GitBranch className="w-3.5 h-3.5" />}
        accentClass="text-cyan-700 dark:text-cyan-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        positionClass={
          inspectorOpen ? 'right-3 left-3 lg:right-5 lg:left-[444px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="distributor-bottom-dock"
        toggleTestId="distributor-toggle-dock-btn"
        telemetry={
          <>
            <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300 shrink-0 whitespace-nowrap" dir="ltr">
              {telemetry.linePressureBar} Bar
            </span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="text-[11px] text-slate-700 dark:text-slate-200 truncate max-w-[360px]">
              {telemetry.statusArabic}
            </span>
          </>
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-2">
          <DockSection
            label="وضع الموزع والمحاكاة"
            icon={<Zap className="w-3.5 h-3.5" />}
            accentClass="text-cyan-700 dark:text-cyan-300"
          >
            <StudioSegmentedCapsules
              ariaLabel="نوع الموزع الهيدروليكي"
              options={MODE_TABS}
              activeId={mode}
              onSelect={setMode}
            />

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
                  className="oneui-capsule-track rounded-[18px] p-1 inline-flex items-center gap-0.5 flex-wrap max-w-full"
                >
                  {(
                    [
                      {
                        id: 'L1_A' as DoubleCoilCommand,
                        testId: 'distrib-43-l1',
                        label: 'L1 (P→A)',
                        activeCls: 'bg-emerald-500/20 text-emerald-900 dark:bg-emerald-500/30 dark:text-emerald-100 shadow-xs',
                        icon: <Zap className="w-3 h-3" />,
                      },
                      {
                        id: 'REPOS' as DoubleCoilCommand,
                        testId: 'distrib-43-repos',
                        label: 'الوسط 0',
                        activeCls: 'oneui-active-capsule',
                        icon: <RotateCcw className="w-3 h-3" />,
                      },
                      {
                        id: 'L2_B' as DoubleCoilCommand,
                        testId: 'distrib-43-l2',
                        label: 'L2 (P→B)',
                        activeCls: 'bg-amber-500/22 text-amber-900 dark:bg-amber-500/30 dark:text-amber-100 shadow-xs',
                        icon: <Zap className="w-3 h-3" />,
                      },
                    ] as const
                  ).map((cmd) => {
                    const active = doubleCommand === cmd.id;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        data-testid={cmd.testId}
                        aria-pressed={active}
                        onClick={() => setDoubleCommand(cmd.id)}
                        className={`h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-all duration-150 cursor-pointer whitespace-nowrap ${
                          active
                            ? cmd.activeCls
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/[0.06] dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.08]'
                        }`}
                      >
                        {cmd.icon}
                        <span>{cmd.label}</span>
                      </button>
                    );
                  })}
                </div>

                <DockButton
                  data-testid="distrib-center-toggle"
                  variant="default"
                  onClick={() =>
                    setCenterType((t) => (t === 'TANDEM_PT' ? 'CLOSED' : 'TANDEM_PT'))
                  }
                >
                  <Layers className="w-3.5 h-3.5 text-cyan-700 dark:text-cyan-300" />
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
                            ? 'bg-cyan-500/14 border-cyan-500/50 dark:bg-cyan-500/18 dark:border-cyan-400/70'
                            : 'bg-slate-900/[0.04] border-slate-900/[0.09] dark:bg-white/[0.05] dark:border-white/[0.1]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleStationCommand(idx, 'A')}
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold cursor-pointer ${
                            cmd === 'A'
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-900/[0.07] text-slate-700 hover:bg-slate-900/[0.12] dark:bg-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.15]'
                          }`}
                        >
                          {st.codeA}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStationCommand(idx, 'NONE')}
                          className="text-[10px] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white px-0.5 cursor-pointer"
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
                              : 'bg-slate-900/[0.07] text-slate-700 hover:bg-slate-900/[0.12] dark:bg-white/[0.08] dark:text-slate-300 dark:hover:bg-white/[0.15]'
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
            accentClass="text-orange-700 dark:text-orange-300"
          >
            {mode !== 'BANK_MULTI' && (
              <StudioSegmentedCapsules
                ariaLabel="نوع الفيران"
                options={ACTUATOR_OPTIONS}
                activeId={actuatorType}
                onSelect={(id) => {
                  setActuatorType(id);
                  if (id === 'HYDRAULIC_MILL') {
                    setHosePressureClass('EN856_4SP');
                  }
                }}
              />
            )}

            <StudioSegmentedCapsules
              ariaLabel="رأس الفليكسيبل"
              options={FITTING_OPTIONS}
              activeId={hoseFitting}
              onSelect={setHoseFitting}
            />

            {(mode === 'BANK_MULTI' || actuatorType !== 'PNEUMATIC_ISO15552') && (
              <StudioSegmentedCapsules
                ariaLabel="فئة ضغط الفليكسيبل"
                options={HOSE_CLASS_OPTIONS}
                activeId={hosePressureClass}
                onSelect={setHosePressureClass}
                dir="ltr"
                itemClassName="h-7 px-2.5 rounded-full text-[10.5px] font-mono font-bold transition-all duration-150 cursor-pointer whitespace-nowrap"
              />
            )}
          </DockSection>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-2">
          <DockSection
            label="المقاطع والأعطال"
            icon={<Scissors className="w-3.5 h-3.5" />}
            accentClass="text-amber-700 dark:text-amber-300"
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
              <StudioSegmentedCapsules
                ariaLabel="حالة عطل الموزع"
                options={FAULT_OPTIONS}
                activeId={faultType}
                onSelect={setFaultType}
                getActiveClass={(id) =>
                  id === 'NONE'
                    ? 'bg-emerald-500/18 text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-100'
                    : 'bg-rose-500/20 text-rose-900 dark:bg-rose-500/35 dark:text-rose-100'
                }
              />
            )}
          </DockSection>

          <DockCameraRail
            label="زوايا الكاميرا والوحدات"
            options={CAMERA_PRESETS.map((p) => ({
              id: p.id,
              label: p.label,
              testId: `distrib-preset-${p.id}`,
            }))}
            activeId={activePreset}
            onSelect={handleFocusPreset}
            accentClass="text-cyan-700 dark:text-cyan-300"
          />
        </div>
      </UnifiedControlDock>
    </div>
  );
};
