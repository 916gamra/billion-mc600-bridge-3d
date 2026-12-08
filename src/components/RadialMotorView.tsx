import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Crosshair,
  Gauge,
  Image as ImageIcon,
  Power,
  RefreshCw,
  Scissors,
  Sliders,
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
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<RadialMotorSceneController | null>(null);

  const [motorRunning, setMotorRunning] = useState(false);
  const [direction, setDirection] = useState<RadialMotorDirection>('REVERSE_CHARGE');
  const [cutawayOpen, setCutawayOpen] = useState(false);
  const [slowMotion, setSlowMotion] = useState(false);
  const [flowValvePct, setFlowValvePct] = useState(65);
  const [drainBlockedFault, setDrainBlockedFault] = useState(false);
  const [telemetry, setTelemetry] = useState<RadialMotorState>(INITIAL_RADIAL_MOTOR_STATE);
  const [selectedPartId, setSelectedPartId] = useState<RadialMotorPartId | null>(null);
  const [hoverInfo, setHoverInfo] = useState<RadialMotorHoverInfo | null>(null);
  const [activePreset, setActivePreset] = useState<RadialMotorCameraPresetId>('ISOMETRIC');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'INSPECT' | 'PARTS' | 'PHOTOS'>('INSPECT');
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: RadialMotorPartId | null) => {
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
    onHoverPart: (info: RadialMotorHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: RadialMotorState) => setTelemetry(st),
    onWebglError: (msg: string) => setWebglError(msg),
  });
  callbacksRef.current = {
    onSelectPart: handleSelectPart,
    onHoverPart: (info: RadialMotorHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: RadialMotorState) => setTelemetry(st),
    onWebglError: (msg: string) => setWebglError(msg),
  };

  // Mount isolated standalone WebGL scene once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return undefined;

    try {
      const controller = new RadialMotorSceneController(
        mountEl,
        INITIAL_RADIAL_MOTOR_STATE,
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
      setWebglError('تعذّر تشغيل العرض ثلاثي الأبعاد لمحرك الفيس النجمي على هذا الجهاز.');
      return undefined;
    }
  }, []);

  // Push reactive controls to Three.js controller
  useEffect(() => {
    controllerRef.current?.applyControls({
      motorRunning,
      direction,
      cutawayOpen,
      slowMotion,
      flowValvePct,
      drainBlockedFault,
      selectedPartId,
    });
  }, [
    motorRunning,
    direction,
    cutawayOpen,
    slowMotion,
    flowValvePct,
    drainBlockedFault,
    selectedPartId,
  ]);

  const handleFocusPreset = useCallback((preset: RadialMotorCameraPresetId) => {
    setActivePreset(preset);
    controllerRef.current?.focusPreset(preset);
  }, []);

  const handleToggleCutaway = useCallback(() => {
    setCutawayOpen((prev) => {
      const next = !prev;
      const targetPreset: RadialMotorCameraPresetId = next ? 'STAR_CUTAWAY' : 'ISOMETRIC';
      setActivePreset(targetPreset);
      controllerRef.current?.focusPreset(targetPreset);
      if (next) {
        setSelectedPartId('oil_chambers');
      }
      return next;
    });
  }, []);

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
      {/* Full-viewport 3D Canvas */}
      <div
        ref={canvasMountRef}
        data-testid="radial-motor-canvas-container"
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

      {/* Floating Hover Tooltip */}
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
          <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5" dir="ltr">
            {hoveredPart.frenchName}
          </div>
        </div>
      )}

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
        iconToneClass="bg-sky-500/15 text-sky-300 border-sky-400/25"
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
              icon={<Zap className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
            >
              <div className="grid grid-cols-3 gap-2">
                <InspectorMetricCell
                  label="الضغط A/B"
                  value={`${telemetry.supplyPressureBar.toFixed(0)} Bar`}
                  valueClass="text-rose-300"
                />
                <InspectorMetricCell
                  label="سرعة الفيس"
                  value={`${telemetry.rpm.toFixed(1)} RPM`}
                  valueClass="text-sky-300"
                />
                <InspectorMetricCell
                  label="تصريف Drain"
                  value={`${telemetry.carterDrainBar.toFixed(1)} Bar`}
                  valueClass={drainDanger ? 'text-rose-300' : 'text-amber-300'}
                />
              </div>

              {drainDanger && (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-400/45 px-3 py-2 text-[11px] text-rose-100 leading-snug">
                  تحذير حرج: ضغط تصريف العلبة تجاوز 3 Bar (انسداد خط Drain) — خطر انفجار
                  مانع التسرب الأمامي (Joint Spy)!
                </div>
              )}

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                  <span>طور الأسطوانات الخمس (72°):</span>
                  <span className="font-mono text-slate-300" dir="ltr">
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
                            ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                            : isBlue
                              ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                              : 'bg-amber-500/15 border-amber-400/45 text-amber-200'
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
                <p className="text-[11px] text-amber-300 font-mono" dir="ltr">
                  {selectedPart.frenchName}
                </p>
                <div className="px-3 py-2 rounded-2xl bg-black/25 border border-white/[0.07] text-[11px]">
                  <span className="text-slate-400">الدائرة الهيدروليكية/الكهربائية: </span>
                  <span className="text-sky-300 font-medium">
                    {selectedPart.hydraulicCircuit}
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{selectedPart.spec}</p>
                <div className="p-3 rounded-2xl bg-amber-500/[0.08] border border-amber-400/25 text-xs text-amber-100/90 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300 mb-1">
                    <Wrench className="w-3.5 h-3.5" />
                    <span>توصية الصيانة والتشخيص</span>
                  </div>
                  {selectedPart.maintenanceNote}
                </div>
              </InspectorSection>
            ) : (
              <InspectorSection>
                <p className="text-xs text-slate-300 leading-relaxed">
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
            icon={<Box className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
          >
            <div className="space-y-1.5">
              {RADIAL_MOTOR_PARTS.map((part) => {
                const active = selectedPartId === part.id;
                const needsCutaway =
                  part.id === 'eccentric_cam' ||
                  part.id === 'pistons_conrods' ||
                  part.id === 'oil_chambers';
                const needsExterior =
                  part.id === 'rotary_distributor' ||
                  part.id === 'b5_rpm_sensor' ||
                  part.id === 'drain_plugs';
                return (
                  <button
                    key={part.id}
                    type="button"
                    data-testid={`radial-part-btn-${part.id}`}
                    onClick={() => {
                      setSelectedPartId(part.id);
                      if (needsCutaway && !cutawayOpen) setCutawayOpen(true);
                      if (needsExterior && cutawayOpen) setCutawayOpen(false);
                      handleFocusPreset(part.cameraPreset);
                      setDrawerTab('INSPECT');
                    }}
                    className={`w-full px-3 py-2.5 rounded-2xl text-right flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-500/18 border border-sky-400/50 text-sky-100'
                        : 'oneui-soft-row text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {part.arabicTitle}
                      </div>
                      <div
                        className="text-[10px] font-mono text-slate-400 truncate mt-0.5"
                        dir="ltr"
                      >
                        {part.englishName}
                      </div>
                    </div>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: part.accent }}
                    />
                  </button>
                );
              })}
            </div>
          </InspectorSection>
        )}

        {drawerTab === 'PHOTOS' && (
          <InspectorSection
            testId="standalone-motor-reference-photos"
            title="المراجع الهندسية والصور المحلية (Offline)"
            icon={<ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
          >
            <div className="grid grid-cols-2 gap-2.5">
              {RADIAL_MOTOR_REFERENCE_ASSETS.map((asset, idx) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setModalAssetPath(asset.path)}
                  className={`group rounded-2xl bg-black/30 border border-white/[0.08] hover:border-sky-400/50 overflow-hidden text-right cursor-pointer transition-colors ${
                    idx === 2 ? 'col-span-2' : ''
                  }`}
                >
                  <img
                    src={asset.path}
                    alt={asset.titleAr}
                    loading="lazy"
                    decoding="async"
                    className={`w-full ${
                      idx === 2 ? 'h-40' : 'h-28'
                    } object-contain p-1 ${asset.objectPositionClass} bg-white`}
                  />
                  <div className="p-2 text-[11px] text-slate-200 leading-snug line-clamp-2">
                    {asset.titleAr}
                  </div>
                </button>
              ))}
            </div>
          </InspectorSection>
        )}
      </InspectorDrawerShell>

      {/* Unified Bottom Interactive Hydraulic Test Bench Dock */}
      <UnifiedControlDock
        title="مختبر محرك الفيس النجمي 5×72° (INTERMOT 485 cc)"
        icon={<Gauge className="w-3.5 h-3.5" />}
        accentClass="text-sky-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        positionClass={
          inspectorOpen ? 'right-4 left-4 lg:left-[436px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="radial-control-dock"
        toggleTestId="radial-dock-toggle"
        telemetry={
          <>
            <span className="font-mono text-amber-300" dir="ltr">
              {telemetry.torqueNm.toFixed(0)} N·m · {telemetry.rpm.toFixed(1)} RPM ·{' '}
              {telemetry.supplyPressureBar.toFixed(0)} Bar
            </span>
            <span
              className={`font-mono ${
                drainDanger ? 'text-rose-300 font-bold' : 'text-emerald-300'
              }`}
              dir="ltr"
            >
              DRAIN: {telemetry.carterDrainBar.toFixed(1)} Bar
            </span>
          </>
        }
      >
        {/* Row 1: Hydraulic Actuation & Cutaway / Faults */}
        <div className="flex flex-wrap items-stretch gap-2">
          <DockSection
            label="التشغيل والمحاكاة"
            icon={<Power className="w-3.5 h-3.5" />}
            accentClass="text-emerald-300"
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
              <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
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
            accentClass="text-amber-300"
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

        {/* Row 2: Vitesse Vis Flow Tuning | Standardized Camera Rail */}
        <div className="flex flex-wrap items-stretch gap-2">
          <DockSection
            label="منظّم التدفق 0–10 (Vitesse Vis) · Clapet roue libre · 3 خطوط (P / T / Drain)"
            icon={<Sliders className="w-3.5 h-3.5" />}
            accentClass="text-sky-300"
            className="flex-1 min-w-[280px]"
          >
            <div className="flex items-center gap-3 w-full px-1 py-0.5 text-[11px]">
              <label htmlFor="radial-flow-slider" className="text-slate-300 shrink-0">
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
                className="flex-1 accent-sky-400 cursor-pointer"
              />
              <span className="font-mono font-bold text-sky-300 w-20 text-left" dir="ltr">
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
            accentClass="text-sky-300"
          />
        </div>
      </UnifiedControlDock>

      {/* Reference Photo Lightbox Modal */}
      {activeModalAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeModalAsset.titleAr}
          className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setModalAssetPath(null)}
        >
          <div
            className="max-w-3xl w-full rounded-xl bg-[#101722] border border-slate-700 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-100">
                {activeModalAsset.titleAr}
              </div>
              <button
                type="button"
                onClick={() => setModalAssetPath(null)}
                aria-label="إغلاق الصورة"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#090d14] flex justify-center">
              <img
                src={activeModalAsset.path}
                alt={activeModalAsset.titleAr}
                className="max-h-[72vh] object-contain rounded-lg"
              />
            </div>
            <div className="px-4 py-2.5 text-xs text-slate-300 border-t border-slate-800">
              {activeModalAsset.caption}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
