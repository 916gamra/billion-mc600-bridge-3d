import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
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
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: RadialMotorPartId | null) => {
      setSelectedPartId(partId);
      if (partId) {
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
          <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5" dir="ltr">
            {hoveredPart.frenchName}
          </div>
        </div>
      )}

      {/* Collapsible Slide-Out Engineering Inspector Drawer */}
      {inspectorOpen && (
        <aside
          data-testid="radial-motor-inspector"
          aria-label="مفتش مكونات محرك الفيس الهيدروليكي النجمي"
          className="fixed top-14 left-0 bottom-0 z-20 w-[400px] max-w-[92vw] bg-[#101722] border-r border-slate-800 flex flex-col shadow-2xl"
        >
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#131c2a]">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-100 truncate">
                محرك الفيس النجمي ذو 5 مكابس (INTERMOT)
              </h2>
              <p className="text-[11px] text-sky-300 font-mono truncate" dir="ltr">
                Moteur à pistons radiaux · 485 cc/tr · YV11 (Y03) · B5 (X05)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onInspectorOpenChange(false)}
              aria-label="إغلاق مفتش محرك الفيس"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Live Hydraulic Telemetry & 5-Cylinder Phase Matrix */}
            <div className="rounded-xl bg-[#141d2c] border border-slate-700/80 p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-sky-300">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" />
                  <span>القياسات الهيدروليكية الحية</span>
                </span>
                <span className="font-mono text-amber-300" dir="ltr">
                  {telemetry.torqueNm.toFixed(0)} N·m
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono" dir="ltr">
                <div className="px-2 py-1.5 rounded-md bg-[#0d1420] border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400">PRESSION A/B</div>
                  <div className="text-rose-300 font-bold">
                    {telemetry.supplyPressureBar.toFixed(0)} Bar
                  </div>
                </div>
                <div className="px-2 py-1.5 rounded-md bg-[#0d1420] border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400">VITESSE VIS</div>
                  <div className="text-sky-300 font-bold">
                    {telemetry.rpm.toFixed(1)} RPM
                  </div>
                </div>
                <div
                  className={`px-2 py-1.5 rounded-md border text-center ${
                    drainDanger
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-[#0d1420] border-slate-800 text-amber-300'
                  }`}
                >
                  <div className="text-[10px] text-slate-300">DRAIN CARTER</div>
                  <div className="font-bold">{telemetry.carterDrainBar.toFixed(1)} Bar</div>
                </div>
              </div>

              {drainDanger && (
                <div className="rounded-lg bg-rose-950/60 border border-rose-500/70 px-2.5 py-1.5 text-[11px] text-rose-100 leading-snug">
                  تحذير حرج: ضغط تصريف العلبة تجاوز 3 Bar (انسداد خط Drain) — خطر انفجار
                  مانع التسرب الأمامي (Joint Spy)!
                </div>
              )}

              {/* Live 5-Cylinder Phase Readout (Matching unilim.fr RED/BLUE color coding) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>طور الأسطوانات الخمس (72°):</span>
                  <span className="font-mono" dir="ltr">
                    B5 (X05): {telemetry.b5PulseActive ? 'PULSE ON' : 'LOW'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1 text-[10px] font-mono" dir="ltr">
                  {liveCylinderPhases.map((cyl) => {
                    const isRed = cyl.oilPhase === 'HIGH_PRESSURE';
                    const isBlue = cyl.oilPhase === 'RETURN';
                    return (
                      <div
                        key={cyl.index}
                        className={`rounded-md py-1 px-1 text-center border ${
                          isRed
                            ? 'bg-rose-600/25 border-rose-400/70 text-rose-200'
                            : isBlue
                              ? 'bg-sky-600/25 border-sky-400/70 text-sky-200'
                              : 'bg-amber-600/20 border-amber-400/60 text-amber-200'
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
            </div>

            {/* Selected Sub-Part Engineering Details */}
            {selectedPart ? (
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
                    <p className="text-[11px] text-amber-300 font-mono mt-1" dir="ltr">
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

                <div className="px-2.5 py-1.5 rounded-lg bg-[#0d1420] border border-slate-800 text-[11px]">
                  <span className="text-slate-400">الدائرة الهيدروليكية/الكهربائية: </span>
                  <span className="text-sky-300 font-medium">
                    {selectedPart.hydraulicCircuit}
                  </span>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{selectedPart.spec}</p>

                <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-800/50 text-xs text-amber-100/90 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300 mb-1">
                    <Wrench className="w-3.5 h-3.5" />
                    <span>توصية الصيانة والتشخيص</span>
                  </div>
                  {selectedPart.maintenanceNote}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#141d2b] border border-slate-800 p-3 text-xs text-slate-300 leading-relaxed">
                انقر على أي جزء في المحرك ثلاثي الأبعاد (الأسطوانات الخمس، الموزّع الخلفي،
                سدادات التنفيس، حساس B5، أو افتح المقطع النجمي للنقر على الكامة والمكابس
                وغرف الزيت) لعرض مواصفاته الهندسية.
              </div>
            )}

            {/* Sub-Parts Interactive Catalog */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Box className="w-3.5 h-3.5 text-amber-400" />
                <span>المكونات المعيارية للمحرك ({RADIAL_MOTOR_PARTS.length} أجزاء)</span>
              </div>
              <div className="rounded-xl bg-[#131b27] border border-slate-800 divide-y divide-slate-800/70 overflow-hidden">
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
                      }}
                      className={`w-full px-3 py-2 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1c2a3f] text-amber-200'
                          : 'hover:bg-[#182233] text-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">
                          {part.arabicTitle}
                        </div>
                        <div
                          className="text-[10px] font-mono text-slate-400 truncate"
                          dir="ltr"
                        >
                          {part.englishName}
                        </div>
                      </div>
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: part.accent }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Offline Workshop & Technical Reference Photos */}
            <div data-testid="standalone-motor-reference-photos" className="space-y-2">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                <span>المراجع الهندسية والصور المحلية (3 مراجع Offline)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {RADIAL_MOTOR_REFERENCE_ASSETS.map((asset, idx) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => setModalAssetPath(asset.path)}
                    className={`group rounded-lg bg-[#141d2b] border border-slate-800 hover:border-amber-400/60 overflow-hidden text-right cursor-pointer ${
                      idx === 2 ? 'col-span-2' : ''
                    }`}
                  >
                    <img
                      src={asset.path}
                      alt={asset.titleAr}
                      className={`w-full ${
                        idx === 2 ? 'h-32' : 'h-24'
                      } object-cover ${asset.objectPositionClass} bg-white`}
                    />
                    <div className="p-2 text-[11px] text-slate-200 leading-snug line-clamp-2">
                      {asset.titleAr}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Bottom Interactive Hydraulic Test Bench Dock */}
      <div className="fixed bottom-3 inset-x-3 z-20 pointer-events-none flex justify-center">
        <div className="pointer-events-auto w-full max-w-5xl rounded-xl bg-[#0f1622]/96 border border-slate-700/90 shadow-2xl overflow-hidden">
          <div className="px-3 py-1.5 bg-[#131d2c] border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-[11px] flex-wrap">
              <span className="inline-flex items-center gap-1.5 font-bold text-sky-300">
                <Gauge className="w-3.5 h-3.5" />
                <span>مختبر محرك الفيس النجمي 5×72° (INTERMOT 485 cc)</span>
              </span>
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
            </div>

            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              aria-label={dockCollapsed ? 'إظهار لوحة التحكم' : 'طي لوحة التحكم'}
              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-100 cursor-pointer"
            >
              <span>{dockCollapsed ? 'توسيع' : 'طي'}</span>
              {dockCollapsed ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {!dockCollapsed && (
            <div className="p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Primary Hydraulic Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="radial-run-btn"
                    aria-pressed={motorRunning}
                    onClick={() => setMotorRunning((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      motorRunning
                        ? 'bg-emerald-600/30 border-emerald-400 text-emerald-100'
                        : 'bg-[#172233] border-slate-700 text-slate-100 hover:bg-[#1f2e45]'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>
                      {motorRunning ? 'إيقاف YV11 (تدوير ON)' : 'تشغيل صمام YV11 (تدوير)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="radial-cutaway-btn"
                    aria-pressed={cutawayOpen}
                    onClick={handleToggleCutaway}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      cutawayOpen
                        ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                        : 'bg-[#172233] border-slate-700 text-slate-200 hover:bg-[#1f2e45]'
                    }`}
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>
                      {cutawayOpen ? 'إغلاق المقطع الخارجي' : 'فتح المقطع النجمي 3D'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="radial-direction-btn"
                    onClick={() =>
                      setDirection((d) =>
                        d === 'REVERSE_CHARGE' ? 'FORWARD_PURGE' : 'REVERSE_CHARGE',
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border bg-[#172233] border-slate-700 text-amber-200 hover:bg-[#1f2e45] transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {direction === 'REVERSE_CHARGE'
                        ? 'الاتجاه: تعبئة عكسية ↺'
                        : 'الاتجاه: تفريغ أمامي ↻'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="radial-slowmo-btn"
                    aria-pressed={slowMotion}
                    onClick={() => setSlowMotion((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      slowMotion
                        ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                        : 'bg-[#172233] border-slate-700 text-slate-300 hover:bg-[#1f2e45]'
                    }`}
                  >
                    <span>حركة بطيئة 0.25×</span>
                  </button>

                  <button
                    type="button"
                    data-testid="radial-drain-fault-btn"
                    aria-pressed={drainBlockedFault}
                    onClick={() => setDrainBlockedFault((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      drainBlockedFault
                        ? 'bg-rose-600/30 border-rose-400 text-rose-100'
                        : 'bg-[#172233] border-slate-700 text-slate-300 hover:bg-[#1f2e45]'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      {drainBlockedFault ? 'إصلاح خط التصريف' : 'اختبار انسداد Drain'}
                    </span>
                  </button>
                </div>

                {/* Camera Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                    <Camera className="w-3.5 h-3.5 text-amber-400" />
                    <span>الزاوية:</span>
                  </span>
                  {PRESET_BUTTONS.map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      data-testid={`radial-preset-${btn.id}`}
                      onClick={() => handleFocusPreset(btn.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        activePreset === btn.id
                          ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                          : 'bg-[#162030] border-slate-700/80 text-slate-300 hover:bg-[#1d2a3d]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Vitesse Vis Flow Valve Slider */}
              <div className="flex items-center gap-3 pt-1 border-t border-slate-800/80 text-[11px]">
                <label
                  htmlFor="radial-flow-slider"
                  className="inline-flex items-center gap-1.5 text-slate-300 shrink-0"
                >
                  <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                  <span>صمام تدفق سرعة الفيس (Vitesse Vis):</span>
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
                <span className="font-mono text-sky-300 w-10 text-left" dir="ltr">
                  {flowValvePct}%
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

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
