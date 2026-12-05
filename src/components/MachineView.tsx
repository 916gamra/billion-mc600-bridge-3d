import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Cpu,
  Crosshair,
  DoorOpen,
  Eye,
  EyeOff,
  Flame,
  Layers,
  Play,
  Power,
  RotateCw,
  Scissors,
  Square,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import {
  MACHINE_GROUPS,
  MACHINE_MANUAL_DIAGRAM_PATH,
  MACHINE_PARTS,
  MachineAssemblyGroupId,
  MachineCameraPresetId,
  MachinePartId,
  SafetyDoorsMode,
  findMachineGroupById,
  findMachinePartById,
} from '../data/machineSchema';
import {
  INITIAL_MACHINE_CONTROL_STATE,
  INITIAL_MACHINE_SNAPSHOT,
  MachineControlState,
  MachineKinematicSnapshot,
  PlcMode,
  isHydraulicInterlockSafe,
} from '../three/machineKinematics';
import {
  MachineHoverInfo,
  MachineSceneController,
  MachineSceneVisualState,
} from '../three/machineScene';

interface MachineViewProps {
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
  onOpenLubePumpView?: () => void;
}

const CAMERA_PRESET_BUTTONS: { id: MachineCameraPresetId; label: string }[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'SIDE_MANUAL', label: 'مقطع الدليل' },
  { id: 'CLAMPING', label: 'ركبة V والأسطوانتان' },
  { id: 'INJECTION', label: 'وحدة الحقن' },
  { id: 'HYDRAULIC', label: 'المجمع والـ YV' },
];

export const MachineView: React.FC<MachineViewProps> = ({
  inspectorOpen,
  onInspectorOpenChange,
  onOpenLubePumpView,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<MachineSceneController | null>(null);

  const [selectedPartId, setSelectedPartId] = useState<MachinePartId | null>(null);
  const [hoverInfo, setHoverInfo] = useState<MachineHoverInfo | null>(null);
  const [barrelCutaway, setBarrelCutaway] = useState(false);
  const [highlightGroup, setHighlightGroup] = useState<MachineAssemblyGroupId | 'ALL'>('ALL');
  const [activePreset, setActivePreset] = useState<MachineCameraPresetId>('ISOMETRIC');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [controlState, setControlState] = useState<MachineControlState>(
    INITIAL_MACHINE_CONTROL_STATE,
  );
  const [telemetry, setTelemetry] = useState<MachineKinematicSnapshot>(
    INITIAL_MACHINE_SNAPSHOT,
  );
  const [safetyAlert, setSafetyAlert] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: MachinePartId | null) => {
      setSelectedPartId(partId);
      if (partId) {
        onInspectorOpenChange(true);
      }
    },
    [onInspectorOpenChange],
  );

  const handleTelemetryUpdate = useCallback(
    (nextCtrl: MachineControlState, nextSnap: MachineKinematicSnapshot) => {
      setControlState(nextCtrl);
      setTelemetry(nextSnap);
    },
    [],
  );

  const callbacksRef = useRef({
    onSelectPart: handleSelectPart,
    onHoverPart: (info: MachineHoverInfo | null) => setHoverInfo(info),
    onTelemetryUpdate: handleTelemetryUpdate,
    onWebglError: (msg: string) => setWebglError(msg),
  });
  callbacksRef.current = {
    onSelectPart: handleSelectPart,
    onHoverPart: (info: MachineHoverInfo | null) => setHoverInfo(info),
    onTelemetryUpdate: handleTelemetryUpdate,
    onWebglError: (msg: string) => setWebglError(msg),
  };

  // Mount isolated WebGL MachineSceneController once when Machine tab is active
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const initialVisual: MachineSceneVisualState = {
      selectedPartId: null,
      doorsMode: INITIAL_MACHINE_CONTROL_STATE.doorsMode,
      barrelCutaway: false,
      highlightGroup: 'ALL',
    };

    try {
      const controller = new MachineSceneController(
        mountEl,
        initialVisual,
        {
          onSelectPart: (pid) => callbacksRef.current.onSelectPart(pid),
          onHoverPart: (info) => callbacksRef.current.onHoverPart(info),
          onTelemetryUpdate: (c, s) =>
            callbacksRef.current.onTelemetryUpdate(c, s),
          onWebglError: (msg) => callbacksRef.current.onWebglError(msg),
        },
        INITIAL_MACHINE_CONTROL_STATE,
      );
      controllerRef.current = controller;
      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch {
      setWebglError('تعذّر تهيئة بيئة العرض ثلاثي الأبعاد لآلة BILLION على هذا الجهاز.');
      return undefined;
    }
  }, []);

  // Push visual selection / cutaway / doors mode into WebGL controller
  useEffect(() => {
    controllerRef.current?.applyState({
      selectedPartId,
      doorsMode: controlState.doorsMode,
      barrelCutaway,
      highlightGroup,
    });
  }, [selectedPartId, controlState.doorsMode, barrelCutaway, highlightGroup]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((v) => !v);
      } else if (e.key === 'Escape') {
        if (manualModalOpen) {
          setManualModalOpen(false);
        } else {
          setSelectedPartId(null);
          setHighlightGroup('ALL');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [manualModalOpen]);

  const updateControl = useCallback(
    (
      updater: (prev: MachineControlState) => MachineControlState,
      requiresInterlock = false,
    ) => {
      setControlState((prev) => {
        const next = updater(prev);
        if (requiresInterlock) {
          const check = isHydraulicInterlockSafe(next);
          if (!check.ok) {
            setSafetyAlert(check.reasonArabic ?? 'إنترلوك أمان PLC نشط');
            return prev;
          }
        }
        setSafetyAlert(null);
        controllerRef.current?.applyControlState(next);
        return next;
      });
    },
    [],
  );

  const handleSetPlcMode = (mode: PlcMode) => {
    updateControl((prev) => ({
      ...prev,
      plcMode: mode,
      autoCycleActive: mode === 'MANUAL' ? false : prev.autoCycleActive,
      autoCyclePhase: mode === 'MANUAL' ? 'IDLE' : prev.autoCyclePhase,
    }));
  };

  const handleToggleMotor = () => {
    updateControl((prev) => {
      const nextMotor = !prev.motorOn;
      return {
        ...prev,
        motorOn: nextMotor,
        autoCycleActive: nextMotor ? prev.autoCycleActive : false,
        degassingPhase: nextMotor ? prev.degassingPhase : 'IDLE',
        screwTarget:
          !nextMotor && prev.screwTarget === 'CHARGING'
            ? 'RETRACTED'
            : prev.screwTarget,
      };
    });
  };

  const handleToggleHeater = () => {
    updateControl((prev) => ({ ...prev, heaterOn: !prev.heaterOn }));
  };

  const handleSetDoorsMode = (mode: SafetyDoorsMode) => {
    updateControl((prev) => ({
      ...prev,
      doorsMode: mode,
      autoCycleActive: mode === 'OPEN' ? false : prev.autoCycleActive,
    }));
  };

  const handleMoldCommand = (cmd: 'OPEN' | 'CLOSE') => {
    updateControl(
      (prev) => ({
        ...prev,
        plcMode: 'MANUAL',
        autoCycleActive: false,
        degassingPhase: 'IDLE',
        clampTarget: cmd === 'CLOSE' ? 'CLOSED' : 'OPEN',
      }),
      true,
    );
  };

  const handleTriggerDegassing = () => {
    updateControl(
      (prev) => ({
        ...prev,
        plcMode: 'MANUAL',
        autoCycleActive: false,
        clampTarget: 'CLOSED',
        degassingPhase:
          telemetry.clampProgress >= 0.96 ? 'RETRACT_MAIN_CYL' : 'PRE_CLOSE',
        degassingTimerSec: 0,
      }),
      true,
    );
  };

  const handleNozzleToggle = () => {
    updateControl(
      (prev) => ({
        ...prev,
        plcMode: 'MANUAL',
        autoCycleActive: false,
        nozzleTarget:
          prev.nozzleTarget === 'ADVANCED' ? 'RETRACTED' : 'ADVANCED',
      }),
      true,
    );
  };

  const handleInject = () => {
    updateControl(
      (prev) => ({
        ...prev,
        plcMode: 'MANUAL',
        autoCycleActive: false,
        screwTarget: prev.screwTarget === 'INJECTED' ? 'RETRACTED' : 'INJECTED',
      }),
      true,
    );
  };

  const handleCharge = () => {
    updateControl(
      (prev) => ({
        ...prev,
        plcMode: 'MANUAL',
        autoCycleActive: false,
        screwTarget:
          prev.screwTarget === 'CHARGING' ? 'RETRACTED' : 'CHARGING',
      }),
      true,
    );
  };

  const handleEjectToggle = () => {
    if (
      controlState.ejectorTarget === 'RETRACTED' &&
      telemetry.clampProgress > 0.15
    ) {
      setSafetyAlert(
        'إنترلوك ميكانيكي: افتح القالب أولاً قبل دفع مسامير الطاردة (Ejector)',
      );
      return;
    }
    updateControl(
      (prev) => ({
        ...prev,
        plcMode: 'MANUAL',
        autoCycleActive: false,
        ejectorTarget:
          prev.ejectorTarget === 'ADVANCED' ? 'RETRACTED' : 'ADVANCED',
      }),
      true,
    );
  };

  const handleToggleAutoCycle = () => {
    updateControl((prev) => {
      if (prev.autoCycleActive) {
        return { ...prev, autoCycleActive: false, autoCyclePhase: 'IDLE' };
      }
      const mode: PlcMode = prev.plcMode === 'MANUAL' ? 'SEMI_AUTO' : prev.plcMode;
      return {
        ...prev,
        plcMode: mode,
        autoCycleActive: true,
        autoCyclePhase: 'CLOSING',
        autoPhaseTimerSec: 0,
      };
    }, true);
  };

  const selectedPart = useMemo(
    () => findMachinePartById(selectedPartId),
    [selectedPartId],
  );
  const selectedGroupMeta = useMemo(
    () => (selectedPart ? findMachineGroupById(selectedPart.groupId) : undefined),
    [selectedPart],
  );

  const hoveredPart = useMemo(
    () => (hoverInfo ? findMachinePartById(hoverInfo.partId) : undefined),
    [hoverInfo],
  );

  const handleFocusPreset = (preset: MachineCameraPresetId) => {
    setActivePreset(preset);
    controllerRef.current?.focusPreset(preset);
  };

  const handleSelectFromTree = (partId: MachinePartId) => {
    setSelectedPartId(partId);
    const part = findMachinePartById(partId);
    if (part) {
      setActivePreset(part.cameraPreset);
      controllerRef.current?.focusPreset(part.cameraPreset);
      if (
        (part.id === 'toggle_mechanism' ||
          part.id === 'bakelite_mold' ||
          part.id === 'moving_platen' ||
          part.id === 'ejector_unit') &&
        controlState.doorsMode === 'CLOSED'
      ) {
        handleSetDoorsMode('HIDDEN');
      }
      if (part.id === 'screw_hyd_motor' && !barrelCutaway) {
        setBarrelCutaway(true);
      }
    }
  };

  return (
    <div
      data-testid="machine-3d-view"
      data-doors-mode={controlState.doorsMode}
      data-barrel-cutaway={barrelCutaway ? 'true' : 'false'}
      data-selected-machine-part={selectedPartId ?? 'none'}
      data-plc-mode={controlState.plcMode}
      data-motor-on={controlState.motorOn ? 'true' : 'false'}
      data-heater-on={controlState.heaterOn ? 'true' : 'false'}
      data-clamp-progress={telemetry.clampProgress.toFixed(2)}
      data-main-cyl-retract={telemetry.mainCylRetract.toFixed(2)}
      data-degassing-phase={controlState.degassingPhase}
      data-nozzle-progress={telemetry.nozzleProgress.toFixed(2)}
      data-inject-progress={telemetry.injectProgress.toFixed(2)}
      data-ejector-progress={telemetry.ejectorProgress.toFixed(2)}
      data-active-solenoids={telemetry.activeSolenoids.join(',') || 'none'}
      className="relative w-full h-full overflow-hidden bg-[#0d1219]"
    >
      {/* Dedicated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        data-testid="machine-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {/* WebGL Error Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d1219] p-6">
          <div className="max-w-md p-6 rounded-xl bg-[#131b26] border border-slate-700 text-center space-y-2">
            <h2 className="text-base font-bold text-amber-300">
              تعذّر تشغيل نموذج الآلة ثلاثي الأبعاد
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
            top: Math.max(64, hoverInfo.screenY - 52),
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
          <div className="text-[11px] text-slate-400 truncate mt-0.5 font-mono" dir="ltr">
            {hoveredPart.frenchName}
          </div>
        </div>
      )}

      {/* Contextual Machine Part Inspector & Live Telemetry Drawer (Left Side in RTL) */}
      {inspectorOpen && (
        <aside
          data-testid="machine-inspector-panel"
          aria-label="مفتش أجزاء آلة BILLION H 485/140"
          className="fixed top-14 left-0 bottom-0 z-20 w-[390px] max-w-[92vw] bg-[#101722] border-r border-slate-800 flex flex-col shadow-2xl"
        >
          {/* Drawer Header */}
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#131c2a]">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-100 truncate">
                هندسة وحركة BILLION H 485/140
              </h2>
              <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                Single V-Toggle · 2 Cylinders · {MACHINE_PARTS.length} Assemblies
              </p>
            </div>
            <button
              type="button"
              onClick={() => onInspectorOpenChange(false)}
              aria-label="إغلاق المفتش"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Live PLC I/O & Hydraulic Telemetry Card */}
            <div className="rounded-xl bg-[#141d2c] border border-slate-700/80 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>حالة PLC المباشرة (MC600AM)</span>
                </span>
                <span className="text-[11px] font-mono text-slate-300" dir="ltr">
                  {Math.round(telemetry.barrelTempC)}°C · {telemetry.systemPressureBar} Bar
                </span>
              </div>

              <div className="text-xs text-slate-200 bg-[#0d1420] border border-slate-800 rounded-lg px-2.5 py-1.5">
                {telemetry.statusArabic}
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-[#0d1420] border border-slate-800 rounded-lg p-2">
                  <div className="text-slate-400 mb-1">مداخل PLC (X):</div>
                  <div className="font-mono text-emerald-300 break-words" dir="ltr">
                    {telemetry.activeInputs.length > 0
                      ? telemetry.activeInputs.join(' · ')
                      : '—'}
                  </div>
                </div>
                <div className="bg-[#0d1420] border border-slate-800 rounded-lg p-2">
                  <div className="text-slate-400 mb-1">بوبينات الصمامات (YV):</div>
                  <div className="font-mono text-amber-300 break-words" dir="ltr">
                    {telemetry.activeSolenoids.length > 0
                      ? telemetry.activeSolenoids.join(' · ')
                      : 'IDLE'}
                  </div>
                </div>
              </div>
            </div>

            {/* Selected Part Engineering Card */}
            {selectedPart ? (
              <div className="rounded-xl bg-[#151f2e] border border-slate-700/80 p-3.5 space-y-3">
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
                      className="text-[11px] text-amber-300/90 font-mono mt-1"
                      dir="ltr"
                    >
                      {selectedPart.frenchName}
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                      {selectedPart.englishName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleFocusPreset(selectedPart.cameraPreset)}
                    title="تركيز الكاميرا على هذا المكون"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#1d2a3d] hover:bg-[#263750] border border-slate-700 text-[11px] text-sky-300 shrink-0 cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>تركيز</span>
                  </button>
                </div>

                {selectedGroupMeta && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#0e1520] border border-slate-800 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">مجموعة الحركة:</span>
                    <span className="font-mono text-amber-300" dir="ltr">
                      {selectedGroupMeta.threeGroupName}
                    </span>
                  </div>
                )}

                <div className="space-y-1.5 text-xs">
                  <div className="text-slate-400 font-semibold">المواصفات الميكانيكية</div>
                  <p className="text-slate-200 leading-relaxed">{selectedPart.spec}</p>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="text-slate-400 font-semibold">
                    الدور في حقن الباكيليت (Thermodur)
                  </div>
                  <p className="text-slate-200 leading-relaxed">
                    {selectedPart.bakeliteRole}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-sky-950/35 border border-sky-800/50 space-y-1 text-xs">
                  <div className="text-sky-300 font-semibold">
                    الربط الكهربائي والحركي
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {selectedPart.phase2ReadyNote}
                  </p>
                </div>

                {selectedPart.id === 'lubrication_unit' && onOpenLubePumpView && (
                  <button
                    type="button"
                    data-testid="machine-jump-lube-pump"
                    onClick={onOpenLubePumpView}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/35 border border-emerald-400/65 text-xs font-bold text-emerald-100 transition-colors cursor-pointer"
                  >
                    فحص مجسم مضخة التشحيم 3D مستقلاً (مع العلبة الداخلية 83106)
                  </button>
                )}

                {selectedPart.maintenancePoints.length > 0 && (
                  <div className="space-y-2 pt-1 border-t border-slate-800">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                      <Wrench className="w-3.5 h-3.5" />
                      <span>نقاط الصيانة (دليل BILLION Feuillet 5–18)</span>
                    </div>
                    <div className="space-y-1.5">
                      {selectedPart.maintenancePoints.map((mp) => (
                        <div
                          key={`${selectedPart.id}-${mp.code}`}
                          className="p-2 rounded-lg bg-[#0f1622] border border-slate-800/90 text-[11px] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="font-mono font-bold text-amber-300"
                              dir="ltr"
                            >
                              نقطة #{mp.code}
                            </span>
                            <span className="text-slate-400">{mp.interval}</span>
                          </div>
                          <p className="text-slate-200 leading-relaxed">
                            {mp.taskArabic}
                          </p>
                          {mp.lubricant && (
                            <div
                              className="text-[10px] font-mono text-emerald-300/90"
                              dir="ltr"
                            >
                              Lubrifiant: {mp.lubricant}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-[#141d2b] border border-slate-800 p-3.5 text-xs text-slate-300 leading-relaxed">
                انقر على أي كتلة أو حساس أو بوبينة YV في النموذج ثلاثي الأبعاد أو اخترها
                من الشجرة أدناه لعرض مواصفاتها الهندسية.
              </div>
            )}

            {/* Kinematic Group Filter & Interactive Sub-Assembly Tree */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span>هيكل المجموعات المستقلة ({MACHINE_PARTS.length} جزءاً)</span>
                </span>
                {highlightGroup !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setHighlightGroup('ALL')}
                    className="text-[11px] text-amber-300 hover:underline cursor-pointer"
                  >
                    إظهار الكل
                  </button>
                )}
              </div>

              {MACHINE_GROUPS.map((group) => {
                const groupParts = MACHINE_PARTS.filter((p) => p.groupId === group.id);
                const isHighlighted = highlightGroup === group.id;
                return (
                  <div
                    key={group.id}
                    className="rounded-xl bg-[#131b27] border border-slate-800/90 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setHighlightGroup(isHighlighted ? 'ALL' : group.id)
                      }
                      className={`w-full px-3 py-2.5 text-right flex items-center justify-between gap-2 border-b border-slate-800/80 transition-colors cursor-pointer ${
                        isHighlighted
                          ? 'bg-[#1c293d]'
                          : 'bg-[#162030] hover:bg-[#1a2638]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100">
                          {group.arabicTitle}
                        </div>
                        <div
                          className="text-[10px] font-mono text-slate-400 truncate"
                          dir="ltr"
                        >
                          {group.threeGroupName} · {groupParts.length} أجزاء
                        </div>
                      </div>
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: group.accent }}
                      />
                    </button>

                    <div className="divide-y divide-slate-800/60">
                      {groupParts.map((part) => {
                        const active = selectedPartId === part.id;
                        return (
                          <button
                            key={part.id}
                            type="button"
                            data-testid={`machine-part-btn-${part.id}`}
                            onClick={() => handleSelectFromTree(part.id)}
                            className={`w-full px-3 py-2 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              active
                                ? 'bg-amber-500/15 text-amber-200'
                                : 'hover:bg-[#1a2434] text-slate-300'
                            }`}
                          >
                            <span className="text-xs font-medium truncate">
                              {part.arabicTitle}
                            </span>
                            <span
                              className="text-[10px] font-mono text-slate-400 shrink-0"
                              dir="ltr"
                            >
                              {part.maintenancePoints[0]?.code
                                ? `#${part.maintenancePoints[0].code}`
                                : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      )}

      {/* Collapsible Two-Section Bottom Engineering Console (PLC Panel + Mechanical Actuators) */}
      <div
        className={`fixed bottom-3 right-0 z-20 flex justify-center px-3 pointer-events-none transition-all ${
          inspectorOpen ? 'left-[390px]' : 'left-0'
        }`}
      >
        {dockCollapsed ? (
          <button
            type="button"
            onClick={() => setDockCollapsed(false)}
            className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#101722] border border-slate-700/90 text-xs font-semibold text-slate-100 shadow-2xl hover:bg-[#172233] cursor-pointer"
          >
            <ChevronUp className="w-4 h-4 text-amber-400" />
            <span>إظهار لوحة التحكم PLC والآلة BILLION H 485/140</span>
          </button>
        ) : (
          <div className="pointer-events-auto max-w-[1260px] w-full rounded-xl bg-[#0f1621] border border-slate-700/90 shadow-2xl px-3 py-2 space-y-2">
            {/* Safety Interlock Banner (only shown when an operator command hits a PLC safety condition) */}
            {safetyAlert && (
              <div
                role="alert"
                className="px-2.5 py-1 rounded-lg bg-rose-950/90 border border-rose-500/70 text-xs text-rose-200 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>{safetyAlert}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSafetyAlert(null)}
                  className="text-rose-300 hover:text-white cursor-pointer"
                  aria-label="إغلاق التنبيه"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Row 1: PLC Control Panel (MS/MC Manual) + Mechanical Motion Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Section 1: PLC Panel (Mode, Motor ON/OFF, Heater ON/OFF) */}
              <div
                aria-label="لوحة تحكم PLC"
                className="flex flex-wrap items-center gap-1.5 px-2 py-1 rounded-lg bg-[#151e2c] border border-slate-700/80"
              >
                <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1 ml-1">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>PLC:</span>
                </span>

                <div className="inline-flex rounded-md bg-[#0d131d] border border-slate-700 p-0.5">
                  {(
                    [
                      { id: 'MANUAL', label: 'يدوي' },
                      { id: 'SEMI_AUTO', label: 'نصف أوتو' },
                      { id: 'AUTO', label: 'أوتو' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`machine-plc-mode-${m.id}`}
                      onClick={() => handleSetPlcMode(m.id)}
                      className={`px-2 py-1 rounded-sm text-[11px] font-medium cursor-pointer transition-colors ${
                        controlState.plcMode === m.id
                          ? 'bg-amber-500/25 text-amber-200'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {controlState.plcMode !== 'MANUAL' && (
                  <button
                    type="button"
                    data-testid="machine-cycle-run-btn"
                    onClick={handleToggleAutoCycle}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                      controlState.autoCycleActive
                        ? 'bg-rose-600/80 border-rose-400 text-white'
                        : 'bg-emerald-600/80 border-emerald-400 text-white'
                    }`}
                  >
                    {controlState.autoCycleActive ? (
                      <>
                        <Square className="w-3 h-3" />
                        <span>إيقاف الدورة</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        <span>تشغيل الدورة</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  data-testid="machine-motor-btn"
                  aria-pressed={controlState.motorOn}
                  onClick={handleToggleMotor}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                    controlState.motorOn
                      ? 'bg-emerald-600/25 border-emerald-400/70 text-emerald-200'
                      : 'bg-[#1a2232] border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Power className="w-3 h-3" />
                  <span>محرك 18.5kW {controlState.motorOn ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  data-testid="machine-heater-btn"
                  aria-pressed={controlState.heaterOn}
                  onClick={handleToggleHeater}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                    controlState.heaterOn
                      ? 'bg-orange-600/25 border-orange-400/70 text-orange-200'
                      : 'bg-[#1a2232] border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Flame className="w-3 h-3" />
                  <span>سخانات القالب ★ {Math.round(telemetry.barrelTempC)}°C</span>
                </button>
              </div>

              {/* Section 2: Mechanical Actuators (Door, Mold Open/Close, DEGASSING, Nozzle, Inject, Charge, Eject) */}
              <div
                aria-label="أزرار التشغيل الميكانيكي"
                className="flex flex-wrap items-center gap-1.5"
              >
                {/* Safety Door Open / Close */}
                <button
                  type="button"
                  data-testid="machine-door-toggle"
                  onClick={() =>
                    handleSetDoorsMode(
                      controlState.doorsMode === 'OPEN' ? 'CLOSED' : 'OPEN',
                    )
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                    controlState.doorsMode === 'OPEN'
                      ? 'bg-red-600/85 border-red-400 text-white'
                      : 'bg-[#162030] border-slate-700 text-slate-200 hover:bg-[#1e2b40]'
                  }`}
                >
                  <DoorOpen className="w-3.5 h-3.5" />
                  <span>
                    {controlState.doorsMode === 'OPEN' ? 'غلق الباب' : 'فتح الباب'}
                  </span>
                </button>

                {/* Mold Close / Mold Open */}
                <div className="inline-flex rounded-lg bg-[#162030] border border-slate-700 p-0.5">
                  <button
                    type="button"
                    data-testid="machine-mold-close"
                    onClick={() => handleMoldCommand('CLOSE')}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                      controlState.clampTarget === 'CLOSED' &&
                      controlState.degassingPhase === 'IDLE'
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    إغلاق القالب
                  </button>
                  <button
                    type="button"
                    data-testid="machine-mold-open"
                    onClick={() => handleMoldCommand('OPEN')}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                      controlState.clampTarget === 'OPEN'
                        ? 'bg-sky-500/25 text-sky-200'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    فتح القالب
                  </button>
                </div>

                {/* Bakelite DEGASSING (Breathing) */}
                <button
                  type="button"
                  data-testid="machine-degassing-btn"
                  onClick={handleTriggerDegassing}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                    controlState.degassingPhase !== 'IDLE'
                      ? 'bg-cyan-500/30 border-cyan-300 text-cyan-100'
                      : 'bg-amber-600/20 border-amber-500/70 text-amber-200 hover:bg-amber-600/35'
                  }`}
                >
                  <Wind className="w-3.5 h-3.5" />
                  <span>تنفيس (Degassing)</span>
                </button>

                {/* Nozzle Advance / Return */}
                <button
                  type="button"
                  data-testid="machine-nozzle-toggle"
                  onClick={handleNozzleToggle}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                    controlState.nozzleTarget === 'ADVANCED'
                      ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                      : 'bg-[#162030] border-slate-700 text-slate-200 hover:bg-[#1e2b40]'
                  }`}
                >
                  {controlState.nozzleTarget === 'ADVANCED'
                    ? 'تراجع الفوهة'
                    : 'تقدم الفوهة'}
                </button>

                {/* Inject */}
                <button
                  type="button"
                  data-testid="machine-inject-btn"
                  onClick={handleInject}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                    controlState.screwTarget === 'INJECTED'
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : 'bg-[#162030] border-slate-700 text-slate-200 hover:bg-[#1e2b40]'
                  }`}
                >
                  حقن (Inject)
                </button>

                {/* Charge / Feed */}
                <button
                  type="button"
                  data-testid="machine-charge-btn"
                  onClick={handleCharge}
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                    controlState.screwTarget === 'CHARGING'
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-[#162030] border-slate-700 text-slate-200 hover:bg-[#1e2b40]'
                  }`}
                >
                  <RotateCw className="w-3 h-3" />
                  <span>تعبئة (Charge)</span>
                </button>

                {/* Ejector Advance / Return */}
                <button
                  type="button"
                  data-testid="machine-eject-toggle"
                  onClick={handleEjectToggle}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                    controlState.ejectorTarget === 'ADVANCED'
                      ? 'bg-yellow-500/25 border-yellow-400 text-yellow-200'
                      : 'bg-[#162030] border-slate-700 text-slate-200 hover:bg-[#1e2b40]'
                  }`}
                >
                  {controlState.ejectorTarget === 'ADVANCED'
                    ? 'تراجع القاذف'
                    : 'قذف (Eject)'}
                </button>
              </div>
            </div>

            {/* Row 2: Camera Angles, Door Visibility, Cutaway, Manual & Live Status */}
            <div className="pt-1.5 border-t border-slate-800/85 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 ml-1">
                  <Camera className="w-3.5 h-3.5 text-amber-400" />
                  <span>الزاوية:</span>
                </span>
                {CAMERA_PRESET_BUTTONS.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    data-testid={`machine-preset-${btn.id}`}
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

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-300 bg-[#151e2c] border border-slate-800 rounded-md px-2 py-1 max-w-[300px] truncate">
                  {telemetry.statusArabic}
                </span>

                {/* Hide/Show Safety Door Cage for inspecting Single V-Toggle */}
                <button
                  type="button"
                  data-testid="machine-doors-HIDDEN"
                  onClick={() =>
                    handleSetDoorsMode(
                      controlState.doorsMode === 'HIDDEN' ? 'CLOSED' : 'HIDDEN',
                    )
                  }
                  aria-pressed={controlState.doorsMode === 'HIDDEN'}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    controlState.doorsMode === 'HIDDEN'
                      ? 'bg-red-500/25 border-red-400/70 text-red-200'
                      : 'bg-[#162030] border-slate-700/80 text-slate-300 hover:bg-[#1d2a3d]'
                  }`}
                >
                  {controlState.doorsMode === 'HIDDEN' ? (
                    <Eye className="w-3.5 h-3.5" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {controlState.doorsMode === 'HIDDEN'
                      ? 'إظهار الباب'
                      : 'إخفاء الباب'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="machine-toggle-cutaway"
                  onClick={() => setBarrelCutaway((v) => !v)}
                  aria-pressed={barrelCutaway}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    barrelCutaway
                      ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                      : 'bg-[#162030] border-slate-700/80 text-slate-300 hover:bg-[#1d2a3d]'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>مقطع البريمة</span>
                </button>

                <button
                  type="button"
                  data-testid="machine-open-manual"
                  onClick={() => setManualModalOpen(true)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#162030] hover:bg-[#1e2c42] border border-slate-700/80 text-[11px] font-medium text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                  <span>دليل 5–18</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDockCollapsed(true)}
                  title="إخفاء الشريط (H)"
                  aria-label="إخفاء الشريط"
                  className="p-1 rounded-md bg-[#162030] hover:bg-[#1e2c42] border border-slate-700/80 text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Authentic BILLION Manual Sheet 5-18 Reference Lightbox */}
      {manualModalOpen && (
        <div
          data-testid="machine-manual-modal"
          className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setManualModalOpen(false)}
        >
          <div
            className="max-w-4xl w-full max-h-[90vh] bg-[#101722] border border-slate-700 rounded-xl overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  المقطع الجانبي الأصلي — دليل الصيانة BILLION H 280/90 à H 1925/300
                </h3>
                <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                  Feuillet 5-18 · Entretien - Périodicités · Mobilux EP1 / Mobil Vactra 3 / Mobil DTE 25 HM 46
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                aria-label="إغلاق المخطط"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-3 flex justify-center bg-[#0a0f16]">
              <img
                src={MACHINE_MANUAL_DIAGRAM_PATH}
                alt="مقطع جانبي لآلة BILLION H-series من دليل الصيانة الأصلي Feuillet 5-18"
                className="max-h-[76vh] w-auto object-contain rounded-lg border border-slate-800"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
