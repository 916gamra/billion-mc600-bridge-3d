import React, { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Gauge,
  Image as ImageIcon,
  Power,
  RefreshCw,
  Scissors,
  Sliders,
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
  useStudioSceneView,
} from './StudioViewCommon';
import {
  INITIAL_RADIAL_MOTOR_STATE,
  RADIAL_MOTOR_PARTS,
  RADIAL_MOTOR_REFERENCE_ASSETS,
  RADIAL_MOTOR_SPECS,
  RadialMotorCameraPresetId,
  RadialMotorDirection,
  RadialMotorPartId,
  RadialMotorState,
  findRadialMotorPartById,
} from '../three/assemblies/radialMotorState';
import { solveRadialPistonMotor } from '../three/assemblies/radialPistonMotorKinematics';
import {
  RadialMotorHoverInfo,
  RadialMotorSceneController,
} from '../three/radialMotorScene';

interface RadialMotorViewProps {
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

const PRESET_BUTTONS: { id: RadialMotorCameraPresetId; label: string }[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'STAR_CUTAWAY', label: 'المقطع النجمي' },
  { id: 'ECCENTRIC_PISTONS', label: 'الكامة والمكابس' },
  { id: 'DISTRIBUTOR_PORTS', label: 'الموزّع وحساس B5' },
];

export const RadialMotorView: React.FC<RadialMotorViewProps> = ({
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const [motorRunning, setMotorRunning] = useState(false);
  const [direction, setDirection] = useState<RadialMotorDirection>('REVERSE_CHARGE');
  const [cutawayOpen, setCutawayOpen] = useState(false);
  const [slowMotion, setSlowMotion] = useState(false);
  const [flowValvePct, setFlowValvePct] = useState(65);
  const [drainBlockedFault, setDrainBlockedFault] = useState(false);

  const controls = useMemo(
    () => ({
      motorRunning,
      direction,
      cutawayOpen,
      slowMotion,
      flowValvePct,
      drainBlockedFault,
    }),
    [motorRunning, direction, cutawayOpen, slowMotion, flowValvePct, drainBlockedFault],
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
    RadialMotorState,
    RadialMotorPartId,
    RadialMotorHoverInfo,
    typeof controls,
    RadialMotorCameraPresetId,
    RadialMotorSceneController,
    'INSPECT' | 'PARTS' | 'PHOTOS',
    typeof controls & { selectedPartId: RadialMotorPartId | null }
  >({
    initialState: INITIAL_RADIAL_MOTOR_STATE,
    initialPreset: 'ISOMETRIC',
    initialDrawerTab: 'INSPECT',
    inspectTab: 'INSPECT',
    webglErrorMessage: 'تعذّر تشغيل العرض ثلاثي الأبعاد لمحرك الفيس النجمي على هذا الجهاز.',
    onInspectorOpenChange,
    createController: (mountEl, initState, cbs) =>
      new RadialMotorSceneController(mountEl, initState, cbs),
    controls,
    mapControls: (c, pid) => ({ ...c, selectedPartId: pid }),
  });

  const handleToggleCutaway = useCallback(() => {
    setCutawayOpen((prev) => {
      const next = !prev;
      handleFocusPreset(next ? 'STAR_CUTAWAY' : 'ISOMETRIC');
      if (next) {
        setSelectedPartId('oil_chambers');
      }
      return next;
    });
  }, [handleFocusPreset, setSelectedPartId]);

  const selectedPart = useMemo(
    () => findRadialMotorPartById(selectedPartId),
    [selectedPartId],
  );
  const hoveredPart = useMemo(
    () => (hoverInfo ? findRadialMotorPartById(hoverInfo.partId) : null),
    [hoverInfo],
  );

  const liveCylinderPhases = useMemo(
    () =>
      solveRadialPistonMotor(
        telemetry.shaftAngleRad,
        telemetry.direction === 'REVERSE_CHARGE',
      ).cylinders,
    [telemetry.shaftAngleRad, telemetry.direction],
  );

  const activeModalAsset = useMemo(
    () => RADIAL_MOTOR_REFERENCE_ASSETS.find((a) => a.path === modalAssetPath) ?? null,
    [modalAssetPath],
  );

  const drainDanger = telemetry.carterDrainBar > RADIAL_MOTOR_SPECS.maxSafeDrainBar;

  return (
    <div
      data-testid="radial-motor-workspace"
      data-motor-running={motorRunning ? 'true' : 'false'}
      data-cutaway-open={cutawayOpen ? 'true' : 'false'}
      data-direction={direction}
      data-drain-fault={drainDanger ? 'true' : 'false'}
      data-torque-nm={telemetry.torqueNm.toFixed(1)}
      className="relative w-full h-full bg-[#0d1219]"
    >
      <StudioCanvasStage
        canvasMountRef={canvasMountRef}
        canvasTestId="radial-motor-canvas-container"
        webglError={webglError}
        hoverInfo={hoverInfo}
        hoveredPart={hoveredPart}
      />

      {/* Organized One UI 8 Slide-Out Engineering Inspector Drawer */}
      <InspectorDrawerShell
        open={inspectorOpen}
        onClose={() => onInspectorOpenChange(false)}
        testId="radial-motor-inspector"
        ariaLabel="مفتش مكونات محرك الفيس الهيدروليكي النجمي"
        widthClass="w-[408px]"
        title="محرك الفيس النجمي 5 مكابس"
        subtitle="INTERMOT · 485 cc/tr · YV11 (Y03) · B5 (X05)"
        icon={<Gauge className="w-4 h-4" />}
        iconToneClass="bg-sky-500/12 text-sky-700 border-sky-500/25 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25"
        activeTab={drawerTab}
        onTabChange={(id) => setDrawerTab(id as 'INSPECT' | 'PARTS' | 'PHOTOS')}
        tabs={[
          { id: 'INSPECT', label: 'القياسات والأطوار', testId: 'radial-tab-inspect' },
          { id: 'PARTS', label: 'المكونات', count: RADIAL_MOTOR_PARTS.length, testId: 'radial-tab-parts' },
          { id: 'PHOTOS', label: 'الصور', count: RADIAL_MOTOR_REFERENCE_ASSETS.length, testId: 'radial-tab-photos' },
        ]}
      >
        {drawerTab === 'INSPECT' && (
          <>
            <InspectorSection
              title="القياسات الهيدروليكية الحية"
              meta={`${telemetry.torqueNm.toFixed(0)} N·m`}
              icon={<Zap className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0" />}
            >
              <div className="grid grid-cols-3 gap-2">
                <InspectorMetricCell
                  label="الضغط A/B"
                  value={`${telemetry.supplyPressureBar.toFixed(0)} Bar`}
                  valueClass="text-rose-600 dark:text-rose-300"
                />
                <InspectorMetricCell
                  label="سرعة الفيس"
                  value={`${telemetry.rpm.toFixed(1)} RPM`}
                  valueClass="text-sky-700 dark:text-sky-300"
                />
                <InspectorMetricCell
                  label="تصريف Drain"
                  value={`${telemetry.carterDrainBar.toFixed(1)} Bar`}
                  valueClass={drainDanger ? 'text-rose-600 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'}
                />
              </div>

              {drainDanger && (
                <div className="rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 dark:bg-rose-500/15 dark:border-rose-400/45 px-3 py-2 text-[11px] dark:text-rose-100 leading-snug">
                  تحذير حرج: ضغط تصريف العلبة تجاوز 3 Bar (انسداد خط Drain) — خطر انفجار
                  مانع التسرب الأمامي (Joint Spy)!
                </div>
              )}

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
                  <span>طور الأسطوانات الخمس (72°):</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300" dir="ltr">
                    B5 (X05): {telemetry.b5PulseActive ? 'PULSE ON' : 'LOW'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 text-[10px] font-mono" dir="ltr">
                  {liveCylinderPhases.map((cyl) => {
                    const isRed = cyl.oilPhase === 'HIGH_PRESSURE';
                    const isBlue = cyl.oilPhase === 'RETURN';
                    return (
                      <div
                        key={cyl.index}
                        className={`rounded-xl py-1.5 px-1 text-center border ${
                          isRed
                            ? 'bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-500/20 dark:border-rose-400/50 dark:text-rose-200'
                            : isBlue
                              ? 'bg-sky-50 border-sky-300 text-sky-900 dark:bg-sky-500/20 dark:border-sky-400/50 dark:text-sky-200'
                              : 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400/45 dark:text-amber-200'
                        }`}
                      >
                        <div className="font-bold">C{cyl.index + 1}</div>
                        <div className="text-[9px]">
                          {isRed ? 'ADM' : isBlue ? 'REF' : 'PM'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </InspectorSection>

            {selectedPart ? (
              <StudioPartInspectCard
                title={selectedPart.arabicTitle}
                frenchName={selectedPart.frenchName}
                contextLabel="الدائرة الهيدروليكية/الكهربائية"
                contextValue={selectedPart.hydraulicCircuit}
                bodyText={selectedPart.spec}
                noteTitle="توصية الصيانة والتشخيص"
                noteText={selectedPart.maintenanceNote}
                onFocus={() => handleFocusPreset(selectedPart.cameraPreset)}
              />
            ) : (
              <InspectorSection>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  انقر على أي جزء في المحرك ثلاثي الأبعاد (الأسطوانات الخمس، الموزّع الخلفي،
                  حساس B5، أو افتح المقطع النجمي للكامة والمكابس) لعرض مواصفاته الهندسية.
                </p>
              </InspectorSection>
            )}
          </>
        )}

        {drawerTab === 'PARTS' && (
          <InspectorSection
            title={`المكونات المعيارية للمحرك (${RADIAL_MOTOR_PARTS.length} أجزاء)`}
            icon={<Box className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />}
          >
            <StudioPartsList
              parts={RADIAL_MOTOR_PARTS}
              selectedPartId={selectedPartId}
              activeClassName="bg-sky-500/14 border border-sky-500/45 text-sky-950 dark:bg-sky-500/18 dark:border-sky-400/50 dark:text-sky-100"
              getTestId={(part) => `radial-part-btn-${part.id}`}
              onSelect={(part) => {
                const needsCutaway =
                  part.id === 'eccentric_cam' ||
                  part.id === 'pistons_conrods' ||
                  part.id === 'oil_chambers';
                const needsExterior =
                  part.id === 'rotary_distributor' ||
                  part.id === 'b5_rpm_sensor' ||
                  part.id === 'drain_plugs';
                setSelectedPartId(part.id);
                if (needsCutaway && !cutawayOpen) setCutawayOpen(true);
                if (needsExterior && cutawayOpen) setCutawayOpen(false);
                handleFocusPreset(part.cameraPreset);
                setDrawerTab('INSPECT');
              }}
            />
          </InspectorSection>
        )}

        {drawerTab === 'PHOTOS' && (
          <InspectorSection
            testId="standalone-motor-reference-photos"
            title="المراجع الهندسية والصور المحلية (Offline)"
            icon={<ImageIcon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />}
          >
            <div className="grid grid-cols-2 gap-2.5">
              {RADIAL_MOTOR_REFERENCE_ASSETS.map((asset, idx) => (
                <StudioReferencePhotoCard
                  key={asset.id}
                  src={asset.path}
                  alt={asset.titleAr}
                  title={asset.titleAr}
                  onClick={() => setModalAssetPath(asset.path)}
                  className={`border-slate-900/10 hover:border-sky-500/50 dark:border-white/[0.08] dark:hover:border-sky-400/50 ${
                    idx === 2 ? 'col-span-2' : ''
                  }`}
                  imgClassName={`w-full ${
                    idx === 2 ? 'h-40' : 'h-28'
                  } object-contain p-1 ${asset.objectPositionClass} bg-white`}
                />
              ))}
            </div>
          </InspectorSection>
        )}
      </InspectorDrawerShell>

      {/* Unified Bottom Interactive Hydraulic Test Bench Dock */}
      <UnifiedControlDock
        title="مختبر محرك الفيس النجمي 5×72° (INTERMOT 485 cc)"
        icon={<Gauge className="w-3.5 h-3.5" />}
        accentClass="text-sky-700 dark:text-sky-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        positionClass={
          inspectorOpen ? 'right-4 left-4 lg:left-[436px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="radial-control-dock"
        toggleTestId="radial-dock-toggle"
        telemetry={
          <>
            <span className="font-mono text-amber-700 dark:text-amber-300" dir="ltr">
              {telemetry.torqueNm.toFixed(0)} N·m · {telemetry.rpm.toFixed(1)} RPM ·{' '}
              {telemetry.supplyPressureBar.toFixed(0)} Bar
            </span>
            <span
              className={`font-mono ${
                drainDanger ? 'text-rose-600 dark:text-rose-300 font-bold' : 'text-emerald-700 dark:text-emerald-300'
              }`}
              dir="ltr"
            >
              DRAIN: {telemetry.carterDrainBar.toFixed(1)} Bar
            </span>
          </>
        }
      >
        <div className="flex flex-wrap items-stretch gap-2">
          <DockSection
            label="التشغيل والمحاكاة"
            icon={<Power className="w-3.5 h-3.5" />}
            accentClass="text-emerald-700 dark:text-emerald-300"
            className="flex-1 min-w-[340px]"
          >
            <DockButton
              data-testid="radial-run-btn"
              aria-pressed={motorRunning}
              variant={motorRunning ? 'success' : 'primary'}
              onClick={() => setMotorRunning((v) => !v)}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {motorRunning ? 'إيقاف YV11 (تدوير ON)' : 'تشغيل صمام YV11 (تدوير)'}
              </span>
            </DockButton>

            <DockButton
              data-testid="radial-direction-btn"
              variant="default"
              onClick={() =>
                setDirection((d) =>
                  d === 'REVERSE_CHARGE' ? 'FORWARD_PURGE' : 'REVERSE_CHARGE',
                )
              }
            >
              <RefreshCw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
              <span>
                {direction === 'REVERSE_CHARGE'
                  ? 'تعمير باكيليت (Dosage · 1 بوبينة ↺)'
                  : 'اختبار عكسي (Purge يدوي ↻)'}
              </span>
            </DockButton>

            <DockButton
              data-testid="radial-slowmo-btn"
              aria-pressed={slowMotion}
              variant={slowMotion ? 'active' : 'default'}
              onClick={() => setSlowMotion((v) => !v)}
            >
              <span>حركة بطيئة 0.25×</span>
            </DockButton>
          </DockSection>

          <DockSection
            label="المقاطع والأعطال"
            icon={<Scissors className="w-3.5 h-3.5" />}
            accentClass="text-amber-700 dark:text-amber-300"
          >
            <DockButton
              data-testid="radial-cutaway-btn"
              aria-pressed={cutawayOpen}
              variant={cutawayOpen ? 'cutaway' : 'default'}
              onClick={handleToggleCutaway}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>
                {cutawayOpen ? 'إغلاق المقطع الخارجي' : 'فتح المقطع النجمي 3D'}
              </span>
            </DockButton>

            <DockButton
              data-testid="radial-drain-fault-btn"
              aria-pressed={drainBlockedFault}
              variant={drainBlockedFault ? 'danger' : 'default'}
              onClick={() => setDrainBlockedFault((v) => !v)}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {drainBlockedFault ? 'إصلاح خط التصريف' : 'اختبار انسداد Drain'}
              </span>
            </DockButton>
          </DockSection>
        </div>

        <div className="flex flex-wrap items-stretch gap-2">
          <DockSection
            label="منظّم التدفق 0–10 (Vitesse Vis) · Clapet roue libre · 3 خطوط (P / T / Drain)"
            icon={<Sliders className="w-3.5 h-3.5" />}
            accentClass="text-sky-700 dark:text-sky-300"
            className="flex-1 min-w-[280px]"
          >
            <div className="flex items-center gap-3 w-full px-1 py-0.5 text-[11px]">
              <label htmlFor="radial-flow-slider" className="text-slate-700 dark:text-slate-300 shrink-0">
                تدريج 0–10:
              </label>
              <input
                id="radial-flow-slider"
                data-testid="radial-flow-slider"
                type="range"
                min={20}
                max={100}
                step={5}
                value={flowValvePct}
                onChange={(e) => setFlowValvePct(Number(e.target.value))}
                className="flex-1 accent-sky-600 dark:accent-sky-400 cursor-pointer"
              />
              <span className="font-mono font-bold text-sky-700 dark:text-sky-300 w-20 text-left" dir="ltr">
                {(flowValvePct / 10).toFixed(1)} ({flowValvePct}%)
              </span>
            </div>
          </DockSection>

          <DockCameraRail
            options={PRESET_BUTTONS.map((btn) => ({
              id: btn.id,
              label: btn.label,
              testId: `radial-preset-${btn.id}`,
            }))}
            activeId={activePreset}
            onSelect={handleFocusPreset}
            accentClass="text-sky-700 dark:text-sky-300"
          />
        </div>
      </UnifiedControlDock>

      {activeModalAsset && (
        <ImageLightboxModal
          src={activeModalAsset.path}
          alt={activeModalAsset.titleAr}
          title={activeModalAsset.titleAr}
          footer={activeModalAsset.caption}
          onClose={() => setModalAssetPath(null)}
        />
      )}
    </div>
  );
};
