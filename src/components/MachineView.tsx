import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Cable,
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
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Square,
  Wind,
  Wrench,
  X,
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
import { PreventiveMaintenanceModal } from './PreventiveMaintenanceModal';
import {
  MACHINE_GROUPS,
  MACHINE_PARTS,
  MachineAssemblyGroupId,
  MachineCameraPresetId,
  MachinePartId,
  RADIAL_MOTOR_CUTAWAY_PHOTO_PATH,
  RADIAL_MOTOR_DIAGRAM_PHOTO_PATH,
  RADIAL_MOTOR_EXTERIOR_PHOTO_PATH,
  SafetyDoorsMode,
  TELEMECANIQUE_ZCP21_PHOTO_PATH,
  TELEMECANIQUE_ZCY45_PHOTO_PATH,
  findMachineGroupById,
  findMachinePartById,
} from '../data/machineSchema';
import {
  INITIAL_MACHINE_CONTROL_STATE,
  INITIAL_MACHINE_SNAPSHOT,
  MachineControlState,
  MachineKinematicSnapshot,
  PlcMode,
} from '../three/machineKinematics';
import {
  MachineAlertQuickFixAction,
  MachineBlockedCommandKind,
  MachineTopAlert,
  evaluateMachineCommandBlock,
  resolveActiveMachineTopAlert,
} from '../three/machineAlerts';
import { InjectionTuningState } from '../three/assemblies/injectionUnitKinematics';
import {
  JUNCTION_BOX_REFERENCE_PHOTOS,
  JunctionBoxId,
  MACHINE_FIELD_SENSORS,
  MACHINE_JUNCTION_BOXES,
  MACHINE_POWER_CIRCUITS,
  MACHINE_SOLENOID_CIRCUITS,
  THERMAL_PROBE_REFERENCE_PHOTOS,
  findFieldSensorByXvCode,
  findJunctionBoxById,
  getPowerCircuitsByJunctionBox,
  getSensorsByJunctionBox,
  getSolenoidsByJunctionBox,
  isFieldSensorLiveActive,
  isPowerCircuitLiveActive,
  isSolenoidCircuitLiveActive,
} from '../data/machineSensorWiring';
import {
  MachineHoverInfo,
  MachineSceneController,
  MachineSceneVisualState,
} from '../three/machineScene';

interface MachineViewProps {
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
  onOpenLubePumpView?: () => void;
  onOpenRadialMotorView?: () => void;
  onOpenBakeliteScrewView?: () => void;
  onOpenHydraulicCentralView?: () => void;
  onOpenDistributorView?: () => void;
  onOpenOilThermoregulatorView?: () => void;
}

const CAMERA_PRESET_BUTTONS: { id: MachineCameraPresetId; label: string }[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'SIDE_MANUAL', label: 'مقطع الدليل' },
  { id: 'CLAMPING', label: 'نظام الغلق الهيدرو-ميكانيكي' },
  { id: 'INJECTION', label: 'وحدة الحقن' },
  { id: 'RADIAL_MOTOR', label: 'محرك الفيس 5 نجوم' },
  { id: 'HYDRAULIC', label: 'المضخة والمجمع والـ YV' },
];

export const MachineView: React.FC<MachineViewProps> = ({
  inspectorOpen,
  onInspectorOpenChange,
  onOpenLubePumpView,
  onOpenRadialMotorView,
  onOpenBakeliteScrewView,
  onOpenHydraulicCentralView,
  onOpenDistributorView,
  onOpenOilThermoregulatorView,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<MachineSceneController | null>(null);

  const [selectedPartId, setSelectedPartId] = useState<MachinePartId | null>(null);
  const [hoverInfo, setHoverInfo] = useState<MachineHoverInfo | null>(null);
  const [barrelCutaway, setBarrelCutaway] = useState(false);
  const [showWiringHarness, setShowWiringHarness] = useState(true);
  const [highlightGroup, setHighlightGroup] = useState<MachineAssemblyGroupId | 'ALL'>('ALL');
  const [activePreset, setActivePreset] = useState<MachineCameraPresetId>('ISOMETRIC');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'TELEMETRY' | 'SENSORS' | 'PART' | 'TREE'>('TELEMETRY');
  const [selectedBoxFilter, setSelectedBoxFilter] = useState<JunctionBoxId | 'ALL'>('ALL');
  const [selectedSensorXvCode, setSelectedSensorXvCode] = useState<string | null>(null);
  const [sensorSearchQuery, setSensorSearchQuery] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    title: string;
    caption: string;
    path: string;
  } | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [controlState, setControlState] = useState<MachineControlState>(
    INITIAL_MACHINE_CONTROL_STATE,
  );
  const controlStateRef = useRef<MachineControlState>(
    INITIAL_MACHINE_CONTROL_STATE,
  );
  const [telemetry, setTelemetry] = useState<MachineKinematicSnapshot>(
    INITIAL_MACHINE_SNAPSHOT,
  );
  const telemetryRef = useRef<MachineKinematicSnapshot>(INITIAL_MACHINE_SNAPSHOT);
  const [blockedAlert, setBlockedAlert] = useState<MachineTopAlert | null>(null);
  const [dismissedAutoAlertId, setDismissedAutoAlertId] = useState<string | null>(
    null,
  );

  const handleSelectPart = useCallback(
    (partId: MachinePartId | null) => {
      setSelectedPartId(partId);
      if (partId) {
        setDrawerTab('PART');
        onInspectorOpenChange(true);
      }
    },
    [onInspectorOpenChange],
  );

  const handleSelectJunctionBox = useCallback(
    (boxId: JunctionBoxId, sensorXvCode?: string) => {
      setSelectedPartId('field_sensors');
      setSelectedBoxFilter(boxId);
      setSelectedSensorXvCode(sensorXvCode ?? null);
      setDrawerTab('SENSORS');
      onInspectorOpenChange(true);
    },
    [onInspectorOpenChange],
  );

  const handleTelemetryUpdate = useCallback(
    (nextCtrl: MachineControlState, nextSnap: MachineKinematicSnapshot) => {
      controlStateRef.current = nextCtrl;
      telemetryRef.current = nextSnap;
      setControlState(nextCtrl);
      setTelemetry(nextSnap);
    },
    [],
  );

  const callbacksRef = useRef({
    onSelectPart: handleSelectPart,
    onSelectJunctionBox: handleSelectJunctionBox,
    onHoverPart: (info: MachineHoverInfo | null) => setHoverInfo(info),
    onOpenPreventiveModal: () => setManualModalOpen(true),
    onTelemetryUpdate: handleTelemetryUpdate,
    onWebglError: (msg: string) => setWebglError(msg),
  });
  callbacksRef.current = {
    onSelectPart: handleSelectPart,
    onSelectJunctionBox: handleSelectJunctionBox,
    onHoverPart: (info: MachineHoverInfo | null) => setHoverInfo(info),
    onOpenPreventiveModal: () => setManualModalOpen(true),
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
      showWiringHarness: true,
      highlightGroup: 'ALL',
    };

    try {
      const controller = new MachineSceneController(
        mountEl,
        initialVisual,
        {
          onSelectPart: (pid) => callbacksRef.current.onSelectPart(pid),
          onSelectJunctionBox: (boxId, xv) =>
            callbacksRef.current.onSelectJunctionBox(boxId, xv),
          onHoverPart: (info) => callbacksRef.current.onHoverPart(info),
          onOpenPreventiveModal: () =>
            callbacksRef.current.onOpenPreventiveModal(),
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

  // Push visual selection / cutaway / wiring visibility / doors mode into WebGL controller
  useEffect(() => {
    controllerRef.current?.applyState({
      selectedPartId,
      doorsMode: controlState.doorsMode,
      barrelCutaway,
      showWiringHarness,
      highlightGroup,
    });
  }, [selectedPartId, controlState.doorsMode, barrelCutaway, showWiringHarness, highlightGroup]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((v) => !v);
      } else if (e.key === 'Escape') {
        if (lightboxPhoto) {
          setLightboxPhoto(null);
        } else if (manualModalOpen) {
          setManualModalOpen(false);
        } else {
          setSelectedPartId(null);
          setSelectedSensorXvCode(null);
          setHighlightGroup('ALL');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [manualModalOpen, lightboxPhoto]);

  // Auto-clear blocked-command alerts as soon as the operator resolves the underlying condition
  useEffect(() => {
    if (!blockedAlert) return;
    if (
      (blockedAlert.id === 'blocked-motor-off' && controlState.motorOn) ||
      (blockedAlert.id === 'blocked-doors-open' &&
        controlState.doorsMode !== 'OPEN') ||
      (blockedAlert.id === 'blocked-ejector-extended' &&
        telemetry.ejectorProgress <= 0.05 &&
        controlState.ejectorTarget === 'RETRACTED') ||
      (blockedAlert.id === 'blocked-lbar-crush' &&
        controlState.lBarOffsetMm <= 12) ||
      (blockedAlert.id === 'blocked-eject-closed-mold' &&
        telemetry.clampProgress <= 0.15 &&
        controlState.clampTarget === 'OPEN')
    ) {
      setBlockedAlert(null);
    }
  }, [
    blockedAlert,
    controlState.motorOn,
    controlState.doorsMode,
    controlState.ejectorTarget,
    controlState.lBarOffsetMm,
    controlState.clampTarget,
    telemetry.ejectorProgress,
    telemetry.clampProgress,
  ]);

  const activeTopAlert = useMemo(
    () =>
      resolveActiveMachineTopAlert({
        controlState,
        snapshot: telemetry,
        blockedAlert,
        dismissedAutoAlertId,
      }),
    [controlState, telemetry, blockedAlert, dismissedAutoAlertId],
  );

  const updateControl = useCallback(
    (
      updater: (prev: MachineControlState) => MachineControlState,
      commandKind?: MachineBlockedCommandKind,
    ) => {
      const next = updater(controlStateRef.current);
      if (commandKind) {
        const block = evaluateMachineCommandBlock(
          commandKind,
          next,
          telemetryRef.current,
        );
        if (block) {
          setBlockedAlert(block);
          setDismissedAutoAlertId(null);
          return;
        }
      }
      controlStateRef.current = next;
      setControlState(next);
      controllerRef.current?.applyControlState(next);
      setBlockedAlert(null);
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
        overtravelTestActive: false,
        clampTarget: cmd === 'CLOSE' ? 'CLOSED' : 'OPEN',
      }),
      cmd === 'CLOSE' ? 'CLOSE_MOLD' : 'OPEN_MOLD',
    );
  };

  const handleTriggerFc2SafetyTest = () => {
    setActivePreset('CLAMPING');
    controllerRef.current?.focusPreset('CLAMPING');
    updateControl(
      (prev) => ({
        ...prev,
        plcMode: 'MANUAL',
        autoCycleActive: false,
        degassingPhase: 'IDLE',
        doorsMode: prev.doorsMode === 'OPEN' ? 'HIDDEN' : prev.doorsMode,
        clampTarget: 'CLOSED',
        overtravelTestActive: true,
      }),
      'FC2_TEST',
    );
  };

  const handleTriggerDegassing = () => {
    updateControl(
      (prev) => ({
        ...prev,
        plcMode: 'MANUAL',
        autoCycleActive: false,
        overtravelTestActive: false,
        clampTarget: 'CLOSED',
        degassingPhase:
          telemetryRef.current.fc1ToggleStraight &&
          telemetryRef.current.plungerProgress >= 0.7
            ? 'RETRACT_PLUNGER'
            : 'PRE_CLOSE',
        degassingTimerSec: 0,
      }),
      'DEGASSING',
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
      'NOZZLE_TOGGLE',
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
      'INJECT',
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
      'CHARGE',
    );
  };

  const handleEjectToggle = () => {
    const advancing = controlStateRef.current.ejectorTarget === 'RETRACTED';
    updateControl(
      (prev) => ({
        ...prev,
        plcMode: 'MANUAL',
        autoCycleActive: false,
        ejectorTarget:
          prev.ejectorTarget === 'ADVANCED' ? 'RETRACTED' : 'ADVANCED',
      }),
      advancing ? 'EJECT_ADVANCE' : undefined,
    );
  };

  const handleToggleAutoCycle = () => {
    const starting = !controlStateRef.current.autoCycleActive;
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
    }, starting ? 'AUTO_CYCLE' : undefined);
  };

  const handleUpdateInjectionTuning = (patch: Partial<InjectionTuningState>) => {
    updateControl((prev) => ({
      ...prev,
      injectionTuning: {
        ...prev.injectionTuning,
        ...patch,
      },
    }));
  };

  const handleUpdateLBarOffset = (lBarOffsetMm: number) => {
    updateControl((prev) => ({
      ...prev,
      overtravelTestActive: false,
      lBarOffsetMm,
    }));
  };

  const handleQuickFixAlert = (action: MachineAlertQuickFixAction) => {
    switch (action) {
      case 'RETRACT_EJECTOR':
        updateControl((prev) => ({
          ...prev,
          plcMode: 'MANUAL',
          autoCycleActive: false,
          ejectorTarget: 'RETRACTED',
        }));
        break;
      case 'CLOSE_DOORS':
        updateControl((prev) => ({
          ...prev,
          doorsMode: 'CLOSED',
        }));
        break;
      case 'START_MOTOR':
        updateControl((prev) => ({
          ...prev,
          motorOn: true,
        }));
        break;
      case 'OPEN_MOLD':
        updateControl((prev) => ({
          ...prev,
          plcMode: 'MANUAL',
          autoCycleActive: false,
          degassingPhase: 'IDLE',
          overtravelTestActive: false,
          clampTarget: 'OPEN',
        }));
        break;
      case 'RESET_LBAR':
        updateControl((prev) => ({
          ...prev,
          plcMode: 'MANUAL',
          autoCycleActive: false,
          overtravelTestActive: false,
          clampTarget: 'OPEN',
          lBarOffsetMm: 0,
        }));
        break;
      case 'RETRACT_NOZZLE':
        updateControl((prev) => ({
          ...prev,
          plcMode: 'MANUAL',
          autoCycleActive: false,
          nozzleTarget: 'RETRACTED',
        }));
        break;
      case 'ENABLE_HEATERS':
        updateControl((prev) => ({
          ...prev,
          heaterOn: true,
        }));
        break;
      case 'DISMISS':
        if (blockedAlert) {
          setBlockedAlert(null);
        } else if (activeTopAlert) {
          setDismissedAutoAlertId(activeTopAlert.id);
        }
        break;
    }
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
  const hoveredSensor = useMemo(
    () => (hoverInfo?.sensorXvCode ? findFieldSensorByXvCode(hoverInfo.sensorXvCode) : undefined),
    [hoverInfo],
  );
  const hoveredBox = useMemo(
    () => (hoverInfo?.junctionBoxId ? findJunctionBoxById(hoverInfo.junctionBoxId) : undefined),
    [hoverInfo],
  );

  const filteredFieldSensors = useMemo(() => {
    const base =
      selectedBoxFilter === 'ALL'
        ? MACHINE_FIELD_SENSORS
        : getSensorsByJunctionBox(selectedBoxFilter);
    const q = sensorSearchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.xvCode.toLowerCase().includes(q) ||
        s.deviceCode.toLowerCase().includes(q) ||
        s.plcChannel.toLowerCase().includes(q) ||
        s.arabicName.toLowerCase().includes(q) ||
        s.frenchName.toLowerCase().includes(q) ||
        s.wireIn.terminalCode.toLowerCase().includes(q) ||
        s.wireOut.terminalCode.toLowerCase().includes(q) ||
        s.boxId.toLowerCase().includes(q),
    );
  }, [selectedBoxFilter, sensorSearchQuery]);

  const filteredSolenoids = useMemo(() => {
    const base =
      selectedBoxFilter === 'ALL'
        ? MACHINE_SOLENOID_CIRCUITS
        : getSolenoidsByJunctionBox(selectedBoxFilter);
    const q = sensorSearchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.yvCode.toLowerCase().includes(q) ||
        c.plcOutput.toLowerCase().includes(q) ||
        c.arabicName.toLowerCase().includes(q) ||
        c.frenchName.toLowerCase().includes(q) ||
        c.wirePlus.terminalCode.toLowerCase().includes(q) ||
        c.wireMinus.terminalCode.toLowerCase().includes(q) ||
        c.boxId.toLowerCase().includes(q),
    );
  }, [selectedBoxFilter, sensorSearchQuery]);

  const filteredPowerCircuits = useMemo(() => {
    const base =
      selectedBoxFilter === 'ALL'
        ? MACHINE_POWER_CIRCUITS
        : getPowerCircuitsByJunctionBox(selectedBoxFilter);
    const q = sensorSearchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.circuitId.toLowerCase().includes(q) ||
        c.armoireSource.toLowerCase().includes(q) ||
        c.arabicName.toLowerCase().includes(q) ||
        c.frenchName.toLowerCase().includes(q) ||
        c.cableSectionSpec.toLowerCase().includes(q) ||
        c.boxId.toLowerCase().includes(q) ||
        c.conductors.some(
          (w) =>
            w.terminalCode.toLowerCase().includes(q) ||
            w.phaseLabel.toLowerCase().includes(q),
        ),
    );
  }, [selectedBoxFilter, sensorSearchQuery]);

  const activeBoxSpec = useMemo(
    () =>
      selectedBoxFilter === 'ALL'
        ? undefined
        : findJunctionBoxById(selectedBoxFilter),
    [selectedBoxFilter],
  );

  const handleFocusPreset = (preset: MachineCameraPresetId) => {
    setActivePreset(preset);
    controllerRef.current?.focusPreset(preset);
  };

  const handleSelectFromTree = (partId: MachinePartId) => {
    setSelectedPartId(partId);
    setDrawerTab('PART');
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
      data-wiring-visible={showWiringHarness ? 'true' : 'false'}
      data-selected-machine-part={selectedPartId ?? 'none'}
      data-plc-mode={controlState.plcMode}
      data-motor-on={controlState.motorOn ? 'true' : 'false'}
      data-heater-on={controlState.heaterOn ? 'true' : 'false'}
      data-clamp-progress={telemetry.clampProgress.toFixed(2)}
      data-toggle-progress={telemetry.toggleProgress.toFixed(2)}
      data-plunger-progress={telemetry.plungerProgress.toFixed(2)}
      data-fc1={telemetry.fc1ToggleStraight ? 'true' : 'false'}
      data-fc2={telemetry.fc2PlungerMaxLimit ? 'true' : 'false'}
      data-fc-ver={telemetry.fcVerLocked ? 'true' : 'false'}
      data-fc-dever={telemetry.fcDeverUnlocked ? 'true' : 'false'}
      data-lbar-mm={String(controlState.lBarOffsetMm)}
      data-bp03={telemetry.bp03PressureReached ? 'true' : 'false'}
      data-clapet-locked={telemetry.pilotCheckValveLocked ? 'true' : 'false'}
      data-mold-seal-status={telemetry.moldSealStatus}
      data-tonnage={String(telemetry.clampingTonnageT)}
      data-plunger-bar={String(telemetry.plungerPressureBar)}
      data-main-cyl-retract={telemetry.mainCylRetract.toFixed(2)}
      data-degassing-phase={controlState.degassingPhase}
      data-nozzle-progress={telemetry.nozzleProgress.toFixed(2)}
      data-inject-progress={telemetry.injectProgress.toFixed(2)}
      data-ejector-progress={telemetry.ejectorProgress.toFixed(2)}
      data-fc-inj={telemetry.fcInjContact ? 'true' : 'false'}
      data-fc-dos={telemetry.fcDosContact ? 'true' : 'false'}
      data-fc-buse-av={telemetry.fcBuseAvContact ? 'true' : 'false'}
      data-fc-buse-ar={telemetry.fcBuseArContact ? 'true' : 'false'}
      data-back-pressure={String(controlState.injectionTuning.backPressureBar)}
      data-injection-flow={String(controlState.injectionTuning.injectionFlowPct)}
      data-dosage-stop={String(controlState.injectionTuning.dosageStopPct)}
      data-bakelite-warning={telemetry.bakeliteWarningCode}
      data-alarm-code={telemetry.alarmCode ?? 'none'}
      data-active-solenoids={telemetry.activeSolenoids.join(',') || 'none'}
      data-hopper-powder-pct={String(Math.round(telemetry.hopperPowderNorm * 100))}
      data-part-drop={telemetry.ejectedPartDropNorm.toFixed(2)}
      data-xv-sensor-count={String(MACHINE_FIELD_SENSORS.length)}
      data-yv-solenoid-count={String(MACHINE_SOLENOID_CIRCUITS.length)}
      data-power-circuit-count={String(MACHINE_POWER_CIRCUITS.length)}
      data-junction-box-count={String(MACHINE_JUNCTION_BOXES.length)}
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

      {/* Floating Samsung One UI 8 Alert & Guidance Capsule below Top Bar */}
      {activeTopAlert && (
        <div
          role="alert"
          aria-live="polite"
          data-testid="machine-top-alert-capsule"
          data-alert-code={activeTopAlert.code}
          data-alert-severity={activeTopAlert.severity}
          className="fixed top-[76px] inset-x-3 lg:inset-x-5 z-25 pointer-events-none flex justify-center"
        >
          <div
            className={`pointer-events-auto oneui-floating-bar w-full max-w-[1160px] rounded-[26px] md:rounded-full px-3 py-2 md:px-3.5 md:py-1.5 flex flex-col md:flex-row md:items-center justify-between gap-2 transition-all duration-200 ${
              activeTopAlert.severity === 'danger'
                ? '!border-rose-500/45 dark:!border-rose-400/50'
                : '!border-amber-500/45 dark:!border-amber-400/45'
            }`}
          >
            <div className="flex items-start md:items-center gap-2.5 min-w-0 flex-1">
              <span
                className={`w-8 h-8 rounded-full border inline-flex items-center justify-center shrink-0 ${
                  activeTopAlert.severity === 'danger'
                    ? 'bg-rose-500/14 border-rose-500/30 text-rose-600 dark:bg-rose-500/20 dark:border-rose-400/35 dark:text-rose-300'
                    : 'bg-amber-500/14 border-amber-500/30 text-amber-600 dark:bg-amber-500/20 dark:border-amber-400/35 dark:text-amber-300'
                }`}
              >
                {activeTopAlert.severity === 'danger' ? (
                  <ShieldAlert className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
              </span>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`text-xs font-bold leading-snug ${
                      activeTopAlert.severity === 'danger'
                        ? 'text-rose-700 dark:text-rose-200'
                        : 'text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    {activeTopAlert.titleArabic}
                  </span>
                  <span
                    dir="ltr"
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border shrink-0 ${
                      activeTopAlert.severity === 'danger'
                        ? 'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:bg-rose-500/20 dark:border-rose-400/40 dark:text-rose-200'
                        : 'bg-amber-500/12 border-amber-500/30 text-amber-800 dark:bg-amber-500/20 dark:border-amber-400/40 dark:text-amber-200'
                    }`}
                  >
                    {activeTopAlert.code}
                  </span>
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                  <span>{activeTopAlert.causeArabic}</span>{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {activeTopAlert.guidanceArabic}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 self-end md:self-center">
              {activeTopAlert.quickFixAction && activeTopAlert.quickFixLabel && (
                <button
                  type="button"
                  data-testid="machine-alert-quickfix-btn"
                  onClick={() =>
                    handleQuickFixAlert(activeTopAlert.quickFixAction!)
                  }
                  className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[11px] font-bold border transition-all duration-150 cursor-pointer whitespace-nowrap active:scale-[0.97] ${
                    activeTopAlert.severity === 'danger'
                      ? 'bg-rose-600 hover:bg-rose-700 border-rose-500 text-white shadow-sm dark:bg-rose-500 dark:hover:bg-rose-400 dark:text-slate-950'
                      : 'oneui-active-capsule border-slate-900/15 dark:border-white/25'
                  }`}
                >
                  <Wrench className="w-3 h-3 shrink-0" />
                  <span>{activeTopAlert.quickFixLabel}</span>
                </button>
              )}

              {activeTopAlert.dismissible && (
                <button
                  type="button"
                  data-testid="machine-alert-dismiss-btn"
                  onClick={() => handleQuickFixAlert('DISMISS')}
                  aria-label="إغلاق التنبيه"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] border border-slate-900/[0.1] text-slate-700 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] dark:border-white/[0.12] dark:text-slate-200 cursor-pointer transition-all"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Hover Tooltip */}
      {hoverInfo && hoveredPart && (
        <div
          className="fixed z-30 pointer-events-none px-3 py-1.5 rounded-2xl oneui-floating-bar max-w-[330px]"
          style={{
            left: Math.min(hoverInfo.screenX + 14, window.innerWidth - 340),
            top: Math.max(64, hoverInfo.screenY - 56),
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-xs shrink-0"
              style={{
                backgroundColor: hoverInfo.isPreventivePlaque
                  ? '#f59e0b'
                  : hoveredSensor
                    ? '#facc15'
                    : hoveredBox
                      ? hoveredBox.accentHex
                      : hoveredPart.accent,
              }}
            />
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {hoverInfo.isPreventivePlaque
                ? 'بطاقة الصيانة الوقائية BILLION (5–18)'
                : hoverInfo.workshopPropLabel
                  ? hoverInfo.workshopPropLabel
                  : hoveredSensor
                    ? `${hoveredSensor.xvCode} (${hoveredSensor.deviceCode}) · ${hoveredSensor.arabicName}`
                    : hoveredBox
                      ? hoveredBox.arabicTitle
                      : hoveredPart.arabicTitle}
            </span>
          </div>
          <div
            className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5 font-mono"
            dir={hoverInfo.isPreventivePlaque || hoverInfo.workshopPropLabel ? 'rtl' : 'ltr'}
          >
            {hoverInfo.isPreventivePlaque
              ? 'اضغط لفتح وثيقة الصيانة الوقائية وجدول الزيوت الكامل (1–36)'
              : hoverInfo.workshopPropLabel
                ? 'ميزان أرضي إلكتروني · MAX 150 kg · جدار الورشة الأيمن'
                : hoveredSensor
                  ? `${hoveredSensor.boxId} · IN:${hoveredSensor.wireIn.terminalCode} | OUT:${hoveredSensor.wireOut.terminalCode} → ${hoveredSensor.plcChannel}`
                  : hoveredBox
                    ? `${hoveredBox.id} IP65 · ${hoveredBox.glandCount} M20 · ${hoveredBox.terminalCount} Bornes (IN/OUT)`
                    : hoveredPart.frenchName}
          </div>
        </div>
      )}

      {/* Organized One UI 8 Contextual Machine Inspector Drawer */}
      <InspectorDrawerShell
        open={inspectorOpen}
        onClose={() => onInspectorOpenChange(false)}
        testId="machine-inspector-panel"
        ariaLabel="مفتش أجزاء آلة BILLION H 485/140"
        widthClass="w-[444px]"
        title="آلة BILLION H 485/140"
        subtitle={`Hydro-Mechanical · 6 JB · ${MACHINE_FIELD_SENSORS.length} XV · ${MACHINE_SOLENOID_CIRCUITS.length} YV · ${MACHINE_POWER_CIRCUITS.length} PWR`}
        icon={<Cpu className="w-4 h-4" />}
        iconToneClass="bg-rose-500/12 text-rose-700 border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/25"
        activeTab={drawerTab}
        onTabChange={(id) =>
          setDrawerTab(id as 'TELEMETRY' | 'SENSORS' | 'PART' | 'TREE')
        }
        tabs={[
          { id: 'TELEMETRY', label: 'PLC والضبط', testId: 'machine-tab-telemetry' },
          {
            id: 'SENSORS',
            label: 'الصناديق والأسلاك',
            count: MACHINE_JUNCTION_BOXES.length,
            testId: 'machine-tab-sensors',
          },
          { id: 'PART', label: 'فحص الجزء', testId: 'machine-tab-part' },
          { id: 'TREE', label: 'الأجزاء', count: MACHINE_PARTS.length, testId: 'machine-tab-tree' },
        ]}
      >
        {drawerTab === 'TELEMETRY' && (
          <>
            {/* Live PLC I/O & Hydraulic Telemetry Card */}
            <InspectorSection
              title="حالة PLC المباشرة (MC600AM)"
              meta={`${Math.round(telemetry.barrelTempC)}°C · ${telemetry.systemPressureBar} Bar`}
              icon={<Cpu className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />}
            >

              <div className="text-xs text-slate-800 bg-slate-900/[0.04] border border-slate-900/[0.08] dark:text-slate-200 dark:bg-[#0d1420] dark:border-slate-800 rounded-lg px-2.5 py-1.5">
                {telemetry.statusArabic}
              </div>

              {telemetry.alarmCode === 'ALM-EJECT' && (
                <div
                  role="alert"
                  data-testid="alm-eject-alert"
                  className="rounded-lg bg-rose-50 border border-rose-500/60 px-2.5 py-2 text-[11px] text-rose-900 dark:bg-rose-950/80 dark:border-rose-500/80 dark:text-rose-200 flex items-start gap-2"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>
                    إنذار أمان الطاردة X14 (ALM-EJECT): القالب محمي من الانطباق حتى تتراجع الطاردة بالكامل.
                  </span>
                </div>
              )}

              {telemetry.alarmCode === 'ALM-TOGGLE-CRUSH' && (
                <div
                  role="alert"
                  data-testid="alm-toggle-crush-alert"
                  className="rounded-lg bg-rose-50 border border-rose-500/75 px-2.5 py-2 text-[11px] text-rose-950 dark:bg-rose-950/85 dark:border-rose-500/90 dark:text-rose-100 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-bold text-rose-800 dark:text-rose-200">
                      خطر تهرّس القالب بالركبة (ALM-TOGGLE-CRUSH)
                    </div>
                    <p className="leading-relaxed text-rose-900/95 dark:text-rose-200/95">
                      البارة L متقدمة أكثر من اللازم (+{controlState.lBarOffsetMm} mm) فأوقف FC_DEVER الفيران Plongeur مبكراً؛ فاصطدم القالب قبل استقامة الركبة FC1 بقوة ميكانيكية عمياء بينما BP03 = 0 Bar لا يراقب فيران الركبة!
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div
                  className={`rounded-lg px-2 py-1.5 border flex items-center justify-between ${
                    telemetry.fc1ToggleStraight
                      ? 'bg-emerald-50 border-emerald-500/45 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-500/60 dark:text-emerald-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-600 dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span>FC1 الركبة</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {telemetry.fc1ToggleStraight ? '180° ON' : 'V-FOLD'}
                  </span>
                </div>
                <div
                  className={`rounded-lg px-2 py-1.5 border flex items-center justify-between ${
                    telemetry.bp03PressureReached
                      ? 'bg-emerald-50 border-emerald-500/45 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-500/60 dark:text-emerald-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-600 dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span>BP03 الضغط</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {telemetry.plungerPressureBar} Bar
                  </span>
                </div>
                <div
                  data-testid="badge-fc-ver"
                  className={`rounded-lg px-2 py-1.5 border flex items-center justify-between ${
                    telemetry.fcVerLocked
                      ? 'bg-emerald-50 border-emerald-500/50 text-emerald-900 dark:bg-emerald-950/55 dark:border-emerald-500/70 dark:text-emerald-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-600 dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span>FC_VER (شمال/سد)</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {telemetry.fcVerLocked ? 'LOCK ON' : 'OFF'}
                  </span>
                </div>
                <div
                  data-testid="badge-fc-dever"
                  className={`rounded-lg px-2 py-1.5 border flex items-center justify-between ${
                    telemetry.fcDeverUnlocked
                      ? 'bg-sky-50 border-sky-500/50 text-sky-900 dark:bg-sky-950/55 dark:border-sky-400/70 dark:text-sky-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-600 dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span>FC_DEVER (يمين/فتح)</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {telemetry.fcDeverUnlocked ? 'OPEN ON' : 'OFF'}
                  </span>
                </div>
                <div
                  className={`rounded-lg px-2 py-1.5 border flex items-center justify-between ${
                    telemetry.pilotCheckValveLocked
                      ? 'bg-cyan-50 border-cyan-500/50 text-cyan-900 dark:bg-cyan-950/55 dark:border-cyan-400/65 dark:text-cyan-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-600 dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span>Clapet الإحكام</span>
                  <span className="font-bold">
                    {telemetry.pilotCheckValveLocked ? 'محكم (0 رايش)' : 'مفتوح'}
                  </span>
                </div>
                <div
                  className={`rounded-lg px-2 py-1.5 border flex items-center justify-between ${
                    telemetry.fc2PlungerMaxLimit
                      ? 'bg-rose-50 border-rose-500/70 text-rose-900 dark:bg-rose-950/80 dark:border-rose-500 dark:text-rose-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-emerald-700 dark:bg-[#0d1420] dark:border-slate-800 dark:text-emerald-300'
                  }`}
                >
                  <span>FC2 أمان</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {telemetry.fc2PlungerMaxLimit ? 'ALM-PLONG' : 'SAFE'}
                  </span>
                </div>
              </div>

              <div className="rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800 px-2.5 py-1.5 flex items-center justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-400">قوة الغلق الفعلية (Plongeur):</span>
                <span className="font-mono font-bold text-amber-700 dark:text-amber-300" dir="ltr">
                  {telemetry.clampingTonnageT} T / 140 T
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800 rounded-lg p-2">
                  <div className="text-slate-500 dark:text-slate-400 mb-1">مداخل PLC (X / FC / BP):</div>
                  <div className="font-mono text-emerald-700 dark:text-emerald-300 break-words" dir="ltr">
                    {telemetry.activeInputs.length > 0
                      ? telemetry.activeInputs.join(' · ')
                      : '—'}
                  </div>
                </div>
                <div className="bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800 rounded-lg p-2">
                  <div className="text-slate-500 dark:text-slate-400 mb-1">بوبينات الصمامات (YV):</div>
                  <div className="font-mono text-amber-700 dark:text-amber-300 break-words" dir="ltr">
                    {telemetry.activeSolenoids.length > 0
                      ? telemetry.activeSolenoids.join(' · ')
                      : 'IDLE'}
                  </div>
                </div>
              </div>
            </InspectorSection>

            {/* Horizontal Inverted L-Bar (Barre en L à 4 vis) & Dual Plunger Switch Calibration Card */}
            <InspectorSection
              testId="lbar-calibration-card"
              title="ضبط بارة حرف L (سمك القالب وشوط Plongeur)"
              meta={`${controlState.lBarOffsetMm > 0 ? '+' : ''}${controlState.lBarOffsetMm} mm`}
              icon={<Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />}
            >
              <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                البارة <span className="font-mono font-bold text-amber-700 dark:text-amber-300" dir="ltr">L</span> ثابتة بمشبك <strong className="text-slate-950 dark:text-slate-100">4 براغي</strong> خارج منطقة الخطر، بينما يتحرك القاطعان مع الفيران بشكل معكوس: <span className="text-emerald-700 dark:text-emerald-300 font-semibold">الشمال FC_VER للسد</span> و<span className="text-sky-700 dark:text-sky-300 font-semibold">اليمين FC_DEVER للفتح</span>.
              </div>

              <label className="block space-y-1 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 dark:text-slate-300">إزاحة بارة حرف L عبر مشبك الـ 4 براغي</span>
                  <span
                    className={`font-mono font-bold ${
                      controlState.lBarOffsetMm > 12
                        ? 'text-rose-600 dark:text-rose-400'
                        : controlState.lBarOffsetMm > 0
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-amber-700 dark:text-amber-300'
                    }`}
                    dir="ltr"
                  >
                    {controlState.lBarOffsetMm > 0 ? '+' : ''}
                    {controlState.lBarOffsetMm} mm
                    {telemetry.cycleStrokeSavedPct > 0 && controlState.lBarOffsetMm <= 12
                      ? ` (-${telemetry.cycleStrokeSavedPct}% شوط)`
                      : ''}
                  </span>
                </div>
                <input
                  type="range"
                  min={-15}
                  max={22}
                  step={1}
                  data-testid="lbar-offset-slider"
                  aria-label="إزاحة بارة حرف L بالمليمتر"
                  value={controlState.lBarOffsetMm}
                  onChange={(e) => handleUpdateLBarOffset(Number(e.target.value))}
                  className={`w-full cursor-pointer ${
                    controlState.lBarOffsetMm > 12 ? 'accent-rose-500' : 'accent-amber-500'
                  }`}
                />
              </label>

              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <button
                  type="button"
                  data-testid="lbar-preset-thick"
                  onClick={() => handleUpdateLBarOffset(-10)}
                  className={`px-2 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                    controlState.lBarOffsetMm === -10
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-950 dark:bg-amber-500/20 dark:border-amber-400/70 dark:text-amber-100 font-semibold'
                      : 'bg-white/80 border-slate-900/[0.09] text-slate-700 hover:bg-white dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-300 dark:hover:bg-[#172233]'
                  }`}
                >
                  قالب سميك (-10 mm)
                </button>
                <button
                  type="button"
                  data-testid="lbar-preset-nominal"
                  onClick={() => handleUpdateLBarOffset(0)}
                  className={`px-2 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                    controlState.lBarOffsetMm === 0
                      ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-950 dark:bg-emerald-500/20 dark:border-emerald-400/70 dark:text-emerald-100 font-semibold'
                      : 'bg-white/80 border-slate-900/[0.09] text-slate-700 hover:bg-white dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-300 dark:hover:bg-[#172233]'
                  }`}
                >
                  ضبط قياسي (0 mm)
                </button>
                <button
                  type="button"
                  data-testid="lbar-preset-save"
                  onClick={() => handleUpdateLBarOffset(8)}
                  className={`px-2 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                    controlState.lBarOffsetMm === 8
                      ? 'bg-sky-500/15 border-sky-500/60 text-sky-950 dark:bg-sky-500/20 dark:border-sky-400/70 dark:text-sky-100 font-semibold'
                      : 'bg-white/80 border-slate-900/[0.09] text-slate-700 hover:bg-white dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-300 dark:hover:bg-[#172233]'
                  }`}
                >
                  ربح وقت وزيت (+8 mm)
                </button>
                <button
                  type="button"
                  data-testid="lbar-preset-crush"
                  onClick={() => handleUpdateLBarOffset(18)}
                  className={`px-2 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                    controlState.lBarOffsetMm === 18
                      ? 'bg-rose-500/20 border-rose-500/75 text-rose-950 dark:bg-rose-500/25 dark:border-rose-500/80 dark:text-rose-100 font-semibold'
                      : 'bg-rose-50/60 border-rose-500/30 text-rose-800 hover:bg-rose-50 dark:bg-[#0d1420] dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/50'
                  }`}
                >
                  اختبار خطر الركبة (+18 mm)
                </button>
              </div>

              {controlState.lBarOffsetMm > 12 && (
                <div
                  data-testid="lbar-danger-hint"
                  className="rounded-lg bg-rose-50 border border-rose-500/50 px-2.5 py-1.5 text-[11px] text-rose-900 dark:bg-rose-950/60 dark:border-rose-500/60 dark:text-rose-200 leading-relaxed"
                >
                  تحذير: تجاوز +12 mm يُبقي Plongeur متقدماً عند الفتح؛ عند الضغط على «غلق القالب» ستصطدم الركبة بالقالب قبل FC1 دون حماية BP03!
                </div>
              )}

              <div className="rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800/90 p-2.5 space-y-1 text-[11px]">
                <div className="font-bold text-amber-700 dark:text-amber-300">
                  القاعدة الذهبية لريغلاج البارة L (3 خطوات أمان):
                </div>
                <ol className="list-decimal list-inside space-y-0.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                  <li>أرجِع Plongeur للخلف وافرد الركبة يدوياً حتى FC1 مع خلوص 2–5 mm بين القالبين.</li>
                  <li>قدّم Plongeur ببطء حتى يتلامس القالب ويصل BP03 إلى 160 Bar (140T).</li>
                  <li>أرخِ الـ 4 براغي من الخارج وادفع البارة L حتى تلمس FC_VER الشمال ثم أعد الشد.</li>
                </ol>
              </div>
            </InspectorSection>

            {/* Interactive Bakelite Injection Valves & Mechanical Réglettes Tuning Card */}
            <InspectorSection
              testId="bakelite-injection-tuning-card"
              title="ضبط صمامات الحقن والمساطر (Bakelite)"
              meta={`${Math.round((controlState.injectionTuning.dosageStopPct / 100) * 485)} cm³`}
              icon={<SlidersHorizontal className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0" />}
            >

              {/* 4 Live Physical Contact Badges (Telemecanique ZCY45 on Screw & Carriage Réglettes) */}
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div
                  className={`rounded-lg px-2 py-1 border flex items-center justify-between ${
                    telemetry.fcInjContact
                      ? 'bg-emerald-50 border-emerald-500/50 text-emerald-900 dark:bg-emerald-950/55 dark:border-emerald-500/65 dark:text-emerald-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-600 dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span className="font-mono" dir="ltr">FC_INJ</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {telemetry.fcInjContact ? 'CONTACT' : 'OFF'}
                  </span>
                </div>
                <div
                  className={`rounded-lg px-2 py-1 border flex items-center justify-between ${
                    telemetry.fcDosContact
                      ? 'bg-amber-50 border-amber-500/50 text-amber-900 dark:bg-amber-950/55 dark:border-amber-500/65 dark:text-amber-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-600 dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span className="font-mono" dir="ltr">FC_DOS</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {telemetry.fcDosContact ? 'CONTACT' : 'OFF'}
                  </span>
                </div>
                <div
                  className={`rounded-lg px-2 py-1 border flex items-center justify-between ${
                    telemetry.fcBuseAvContact
                      ? 'bg-sky-50 border-sky-500/50 text-sky-900 dark:bg-sky-950/55 dark:border-sky-400/65 dark:text-sky-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-600 dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span className="font-mono" dir="ltr">X06 BUSE AV</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {telemetry.fcBuseAvContact ? 'SEATED' : 'OFF'}
                  </span>
                </div>
                <div
                  className={`rounded-lg px-2 py-1 border flex items-center justify-between ${
                    telemetry.fcBuseArContact
                      ? 'bg-emerald-50 border-emerald-500/50 text-emerald-900 dark:bg-emerald-950/55 dark:border-emerald-500/65 dark:text-emerald-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-600 dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-400'
                  }`}
                >
                  <span className="font-mono" dir="ltr">X07 BUSE AR</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {telemetry.fcBuseArContact ? 'ISOLATED' : 'OFF'}
                  </span>
                </div>
              </div>

              {/* Live Bakelite Hydraulic Valves & Adjustable FC_DOS Cam Sliders */}
              <div className="space-y-2 text-[11px]">
                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-700 dark:text-slate-300">
                      الضغط المعاكس (Contre-pression)
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        controlState.injectionTuning.backPressureBar > 22
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                      dir="ltr"
                    >
                      {controlState.injectionTuning.backPressureBar} Bar
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={35}
                    step={1}
                    data-testid="slider-back-pressure"
                    aria-label="الضغط المعاكس Contre-pression"
                    value={controlState.injectionTuning.backPressureBar}
                    onChange={(e) =>
                      handleUpdateInjectionTuning({
                        backPressureBar: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-700 dark:text-slate-300">
                      سرعة وتدفق الحقن (Débit d’injection)
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        controlState.injectionTuning.injectionFlowPct < 30 ||
                        controlState.injectionTuning.injectionFlowPct > 85
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-sky-700 dark:text-sky-300'
                      }`}
                      dir="ltr"
                    >
                      {controlState.injectionTuning.injectionFlowPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    step={1}
                    data-testid="slider-injection-flow"
                    aria-label="سرعة وتدفق الحقن Débit d'injection"
                    value={controlState.injectionTuning.injectionFlowPct}
                    onChange={(e) =>
                      handleUpdateInjectionTuning({
                        injectionFlowPct: Number(e.target.value),
                      })
                    }
                    className="w-full accent-sky-500 cursor-pointer"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-700 dark:text-slate-300">
                      سرعة دوران اللولب (Vitesse Vis)
                    </span>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300" dir="ltr">
                      {controlState.injectionTuning.screwRpmPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    step={1}
                    data-testid="slider-screw-rpm"
                    aria-label="سرعة دوران اللولب Vitesse Vis"
                    value={controlState.injectionTuning.screwRpmPct}
                    onChange={(e) =>
                      handleUpdateInjectionTuning({
                        screwRpmPct: Number(e.target.value),
                      })
                    }
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-700 dark:text-slate-300">
                      كامة التعبئة على المسطرة (Cale FC_DOS)
                    </span>
                    <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300" dir="ltr">
                      {controlState.injectionTuning.dosageStopPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={35}
                    max={100}
                    step={1}
                    data-testid="slider-dosage-stop"
                    aria-label="كامة التعبئة Cale FC_DOS"
                    value={controlState.injectionTuning.dosageStopPct}
                    onChange={(e) =>
                      handleUpdateInjectionTuning({
                        dosageStopPct: Number(e.target.value),
                      })
                    }
                    className="w-full accent-cyan-500 dark:accent-cyan-400 cursor-pointer"
                  />
                </label>
              </div>

              {telemetry.bakeliteWarningArabic && (
                <div
                  role="status"
                  data-testid="bakelite-process-warning"
                  className="rounded-lg bg-amber-50 border border-amber-500/60 px-2.5 py-2 text-[11px] text-amber-950 dark:bg-amber-950/70 dark:border-amber-500/70 dark:text-amber-200 leading-relaxed flex items-start gap-2"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>{telemetry.bakeliteWarningArabic}</span>
                </div>
              )}
            </InspectorSection>
          </>
        )}

        {drawerTab === 'SENSORS' && (
          <div data-testid="machine-sensors-panel" className="space-y-3">
            {/* 6 External IP65 Junction Boxes Selector & 3D Camera Zoom */}
            <InspectorSection
              title="صناديق التجميع الخارجية IP65 (Boîtes à borniers)"
              meta={`${MACHINE_JUNCTION_BOXES.length} صناديق · ${MACHINE_FIELD_SENSORS.length} XV · ${MACHINE_SOLENOID_CIRCUITS.length} YV · ${MACHINE_POWER_CIRCUITS.length} قدرة`}
              icon={<Cable className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />}
            >
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <button
                  type="button"
                  data-testid="jb-filter-ALL"
                  onClick={() => {
                    setSelectedBoxFilter('ALL');
                    setSelectedSensorXvCode(null);
                  }}
                  className={`col-span-2 px-2.5 py-2 rounded-xl border text-right transition-colors cursor-pointer ${
                    selectedBoxFilter === 'ALL'
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-950 dark:bg-amber-500/20 dark:border-amber-400/70 dark:text-amber-100 font-bold'
                      : 'bg-white/80 border-slate-900/[0.08] text-slate-700 hover:bg-white dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-300 dark:hover:bg-[#172233]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>كل الدوائر: الحساسات والبوبينات والقدرة</span>
                    <span className="font-mono text-[10px]" dir="ltr">
                      {MACHINE_FIELD_SENSORS.length} XV · {MACHINE_SOLENOID_CIRCUITS.length} YV · {MACHINE_POWER_CIRCUITS.length} PWR
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {MACHINE_JUNCTION_BOXES.length} صناديق · حساسات IN/OUT · بوبينات YV (+V/-V) · قدرة 380V و 220V
                  </div>
                </button>

                {MACHINE_JUNCTION_BOXES.map((box) => {
                  const active = selectedBoxFilter === box.id;
                  const boxSensors = getSensorsByJunctionBox(box.id);
                  const boxSolenoids = getSolenoidsByJunctionBox(box.id);
                  const boxPowers = getPowerCircuitsByJunctionBox(box.id);
                  const countBadge =
                    box.boxKind === 'SOLENOIDS_YV'
                      ? `${boxSolenoids.length} YV`
                      : box.boxKind === 'POWER_380_220'
                        ? `${boxPowers.length} PWR`
                        : `${boxSensors.length} XV`;
                  const shortCaption =
                    box.id === 'JB-01'
                      ? 'مؤخرة الآلة والركبة'
                      : box.id === 'JB-02'
                        ? 'مقدمة الطاولة والحقن'
                        : box.id === 'JB-03'
                          ? 'الهيدروليك وتشحيم XV'
                          : box.id === 'JB-04'
                            ? 'الجانب الخلفي · صوندات K4/K5 وخزان الزيت'
                            : box.id === 'JB-05'
                              ? 'الجانب الخلفي · صفّان YV + تشحيم'
                              : 'الجانب الخلفي · قدرة 380V (U·V·W) + 220V';
                  return (
                    <div
                      key={box.id}
                      className={`rounded-xl border p-2 transition-colors ${
                        active
                          ? 'bg-sky-500/12 border-sky-500/55 dark:bg-sky-500/18 dark:border-sky-400/65'
                          : 'bg-white/80 border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        data-testid={`jb-filter-${box.id}`}
                        onClick={() => {
                          setSelectedBoxFilter(box.id);
                          setSelectedSensorXvCode(null);
                        }}
                        className="w-full text-right cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="flex items-center gap-1.5 font-mono font-bold text-slate-900 dark:text-slate-100" dir="ltr">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: box.accentHex }}
                            />
                            {box.id}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400" dir="ltr">
                            {countBadge}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                          {shortCaption}
                        </div>
                      </button>
                      <button
                        type="button"
                        data-testid={`jb-zoom-${box.id}`}
                        onClick={() => {
                          setSelectedBoxFilter(box.id);
                          handleFocusPreset(box.cameraPreset);
                        }}
                        className="mt-1.5 w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-slate-900/[0.06] hover:bg-sky-500/15 text-[10px] font-semibold text-sky-800 dark:bg-slate-800/80 dark:hover:bg-sky-500/25 dark:text-sky-300 transition-colors cursor-pointer"
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>زوم 3D على {box.id}</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Active Box Engineering Spec Banner */}
              {activeBoxSpec && (
                <div
                  data-testid="active-jb-spec-card"
                  className="rounded-xl bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800 p-2.5 space-y-1.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {activeBoxSpec.arabicTitle}
                    </span>
                    <span
                      className="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold bg-slate-900/10 text-slate-800 dark:bg-slate-800 dark:text-amber-300 shrink-0"
                      dir="ltr"
                    >
                      {activeBoxSpec.terminalCount} Bornes
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeBoxSpec.subtitleArabic}
                  </p>
                  <div className="text-[10px] font-mono text-sky-700 dark:text-sky-300 break-words" dir="ltr">
                    {activeBoxSpec.trunkCableSpec}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {activeBoxSpec.enclosureSpec}
                  </div>
                </div>
              )}

              {/* Workshop Reference Photos of Real IP65 DIN Terminal Boxes & Thermal Probes */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
                  مرجع صناديق التجميع والـ Borniers الفعلية بالورشة (اضغط للتكبير)
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {JUNCTION_BOX_REFERENCE_PHOTOS.map((photo) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() =>
                        setLightboxPhoto({
                          title: photo.titleArabic,
                          caption: photo.caption,
                          path: photo.path,
                        })
                      }
                      className="rounded-lg overflow-hidden border border-slate-900/[0.1] dark:border-slate-700 bg-white hover:ring-2 hover:ring-sky-500 transition-all cursor-pointer"
                      title={photo.titleArabic}
                    >
                      <img
                        src={photo.path}
                        alt={photo.titleArabic}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-14 object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-1" data-testid="thermal-probe-reference-photos">
                <div className="text-[10px] font-bold text-rose-700 dark:text-rose-300">
                  مرجع صوندات الحرارة بالورشة (PT100 خزان الزيت + Wzp-291 القوالب K4/K5)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {THERMAL_PROBE_REFERENCE_PHOTOS.map((photo) => (
                    <button
                      key={photo.id}
                      type="button"
                      data-testid={`thermal-ref-${photo.id}`}
                      onClick={() =>
                        setLightboxPhoto({
                          title: photo.titleArabic,
                          caption: photo.caption,
                          path: photo.path,
                        })
                      }
                      className="rounded-lg overflow-hidden border border-rose-500/25 dark:border-rose-400/35 bg-white hover:ring-2 hover:ring-rose-500 transition-all cursor-pointer"
                      title={photo.titleArabic}
                    >
                      <img
                        src={photo.path}
                        alt={photo.titleArabic}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-14 object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </InspectorSection>

            {/* Color Key & Search Filter */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-2.5 py-2 rounded-xl bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800 text-[10px]">
                <span className="inline-flex items-center gap-1 text-slate-900 dark:text-slate-100 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-950 ring-1 ring-slate-400/70 inline-block" />
                  <span>XV IN أسود</span>
                </span>
                <span className="inline-flex items-center gap-1 text-amber-900 dark:text-yellow-300 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 ring-1 ring-yellow-600/40 inline-block" />
                  <span>XV OUT أصفر</span>
                </span>
                <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 ring-1 ring-red-700/40 inline-block" />
                  <span>YV +V أحمر</span>
                </span>
                <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 ring-1 ring-blue-700/40 inline-block" />
                  <span>YV -V أزرق</span>
                </span>
                <span className="inline-flex items-center gap-1 text-orange-800 dark:text-orange-300 font-semibold" dir="ltr">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
                  <span>380V (U·V·W) · 220V (P1·N)</span>
                </span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  data-testid="sensor-xv-search-input"
                  value={sensorSearchQuery}
                  onChange={(e) => setSensorSearchQuery(e.target.value)}
                  placeholder="بحث برمز XV أو YV3 أو YV-LUBE أو PWR-M1 أو 380V..."
                  className="w-full pr-8 pl-3 py-1.5 rounded-xl text-xs bg-white/90 border border-slate-900/[0.12] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50 dark:bg-[#0d1420] dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
              </div>
            </div>

            {/* Sorted XV-01..XV-33 Field Sensors & Thermal Probes with Explicit IN & OUT Terminals */}
            <div className="space-y-2" data-testid="sensor-xv-list">
              {filteredFieldSensors.map((sensor) => {
                const liveOn = isFieldSensorLiveActive(sensor, telemetry);
                const isMoving = sensor.kinematicMount !== 'STATIONARY';
                const isSelected = selectedSensorXvCode === sensor.xvCode;
                const parentBox = findJunctionBoxById(sensor.boxId);
                return (
                  <div
                    key={sensor.xvCode}
                    data-testid={`sensor-card-${sensor.xvCode}`}
                    onClick={() => {
                      setSelectedSensorXvCode(sensor.xvCode);
                      setSelectedPartId(sensor.machinePartId);
                      if (parentBox) {
                        handleFocusPreset(parentBox.cameraPreset);
                      }
                    }}
                    className={`rounded-2xl border p-2.5 space-y-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/12 border-amber-500/60 dark:bg-amber-500/15 dark:border-amber-400/70'
                        : 'bg-white/85 border-slate-900/[0.08] hover:border-sky-500/45 dark:bg-[#131b27] dark:border-slate-800/90 dark:hover:border-sky-400/50'
                    }`}
                  >
                    {/* Header Row: XV-xx Badge + Device Code + Live State */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span
                            className="px-1.5 py-0.5 rounded-md bg-yellow-400 text-slate-950 font-mono text-[11px] font-extrabold tracking-tight"
                            dir="ltr"
                          >
                            {sensor.xvCode}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded-md bg-slate-900/[0.07] dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-[10px] font-bold"
                            dir="ltr"
                          >
                            {sensor.deviceCode}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold border"
                            style={{
                              borderColor: `${parentBox?.accentHex ?? '#38bdf8'}66`,
                              color: parentBox?.accentHex ?? '#38bdf8',
                            }}
                            dir="ltr"
                          >
                            {sensor.boxId}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                              isMoving
                                ? 'bg-orange-500/12 text-orange-800 dark:bg-orange-500/18 dark:text-orange-300'
                                : 'bg-slate-900/[0.05] text-slate-600 dark:bg-slate-800/70 dark:text-slate-400'
                            }`}
                          >
                            {isMoving ? 'غورجي مرن متحرك' : 'غورجي 90° ثابت'}
                          </span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-neutral-900/90 text-slate-100 border border-slate-700 text-[10px] font-medium">
                            <span
                              className="w-2 h-2 rounded-full shrink-0 ring-1 ring-white/40"
                              style={{ backgroundColor: sensor.conduitMarker.colorHex }}
                            />
                            <span>{sensor.conduitMarker.colorNameAr}</span>
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 leading-snug">
                          {sensor.arabicName}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                          {sensor.frenchName} · PLC {sensor.plcChannel} ({sensor.contactType})
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold shrink-0 border ${
                          liveOn
                            ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-800 dark:bg-emerald-500/20 dark:border-emerald-400/60 dark:text-emerald-200'
                            : 'bg-slate-900/[0.05] border-slate-900/[0.1] text-slate-500 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400'
                        }`}
                        dir="ltr"
                      >
                        {liveOn ? '● ON' : '○ OFF'}
                      </span>
                    </div>

                    {/* Explicit 2-Wire Black IN / Yellow OUT Terminal Block Sorting inside Boîte */}
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div className="rounded-lg bg-slate-900/[0.06] border border-slate-900/20 dark:bg-slate-950/85 dark:border-slate-700 px-2 py-1.5 space-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            سلك المدخل (IN)
                          </span>
                          <span
                            className="font-mono font-extrabold text-slate-800 dark:text-slate-200"
                            dir="ltr"
                          >
                            {sensor.wireIn.terminalCode}
                          </span>
                        </div>
                        <div
                          className="font-mono text-slate-700 dark:text-slate-300 truncate"
                          dir="ltr"
                        >
                          Pin {sensor.wireIn.sensorPin} · {sensor.wireIn.label}
                        </div>
                        <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-slate-400/70"
                            style={{ backgroundColor: sensor.wireIn.colorHex }}
                          />
                          <span className="truncate">{sensor.wireIn.colorName}</span>
                        </div>
                      </div>

                      <div className="rounded-lg bg-yellow-400/[0.14] border border-yellow-500/45 dark:bg-yellow-500/12 dark:border-yellow-500/40 px-2 py-1.5 space-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-yellow-950 dark:text-yellow-200">
                            سلك المخرج (OUT)
                          </span>
                          <span
                            className="font-mono font-extrabold text-yellow-900 dark:text-yellow-300"
                            dir="ltr"
                          >
                            {sensor.wireOut.terminalCode}
                          </span>
                        </div>
                        <div
                          className="font-mono text-slate-700 dark:text-slate-300 truncate"
                          dir="ltr"
                        >
                          Pin {sensor.wireOut.sensorPin} · {sensor.wireOut.label}
                        </div>
                        <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-yellow-600/40"
                            style={{ backgroundColor: sensor.wireOut.colorHex }}
                          />
                          <span className="truncate">{sensor.wireOut.colorName}</span>
                        </div>
                      </div>
                    </div>

                    {/* Physical Conduit Routing Note */}
                    <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-900/[0.06] dark:border-slate-800 pt-1.5">
                      {sensor.routingNoteArabic}
                    </div>
                  </div>
                );
              })}

              {/* JB-05 Solenoid Valve Coils (+V Red / -V Blue) */}
              {filteredSolenoids.length > 0 && (
                <div className="space-y-2 pt-1" data-testid="solenoid-yv-list">
                  <div className="flex items-center justify-between px-1 text-[11px] font-bold text-red-700 dark:text-red-300">
                    <span>بوبينات الصمامات الكهربائية YV + بوبينة التشحيم (JB-05)</span>
                    <span className="font-mono text-[10px]" dir="ltr">
                      {filteredSolenoids.length} YV · +V / -V
                    </span>
                  </div>
                  {filteredSolenoids.map((circuit) => {
                    const liveOn = isSolenoidCircuitLiveActive(circuit, telemetry);
                    const isLube = circuit.mountLocation === 'LUBE_PUMP_INTERNAL';
                    return (
                      <div
                        key={circuit.yvCode}
                        data-testid={`solenoid-card-${circuit.yvCode}`}
                        onClick={() => {
                          setSelectedPartId(circuit.machinePartId);
                          handleFocusPreset('JB_SOLENOIDS');
                        }}
                        className="rounded-2xl border p-2.5 space-y-2 transition-colors cursor-pointer bg-white/85 border-slate-900/[0.08] hover:border-red-500/45 dark:bg-[#131b27] dark:border-slate-800/90 dark:hover:border-red-400/50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center flex-wrap gap-1.5">
                              <span
                                className="px-1.5 py-0.5 rounded-md bg-red-500 text-white font-mono text-[11px] font-extrabold tracking-tight"
                                dir="ltr"
                              >
                                {circuit.yvCode}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold border border-red-500/45 text-red-600 dark:text-red-300"
                                dir="ltr"
                              >
                                {circuit.boxId}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded-md bg-slate-900/[0.07] dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-[10px] font-bold"
                                dir="ltr"
                              >
                                PLC {circuit.plcOutput}
                              </span>
                              {isLube && (
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                                  بوبينة داخلية — مضخة التشحيم
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-neutral-900/90 text-slate-100 border border-slate-700 text-[10px] font-medium">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0 ring-1 ring-white/40"
                                  style={{ backgroundColor: circuit.conduitMarker.colorHex }}
                                />
                                <span>{circuit.conduitMarker.colorNameAr}</span>
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 leading-snug">
                              {circuit.arabicName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                              {circuit.frenchName}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold shrink-0 border ${
                              liveOn
                                ? 'bg-red-500/15 border-red-500/50 text-red-700 dark:bg-red-500/20 dark:border-red-400/60 dark:text-red-200'
                                : 'bg-slate-900/[0.05] border-slate-900/[0.1] text-slate-500 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400'
                            }`}
                            dir="ltr"
                          >
                            {liveOn ? '● ON' : '○ OFF'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                          <div className="rounded-lg bg-red-500/[0.10] border border-red-500/35 dark:bg-red-500/12 dark:border-red-500/35 px-2 py-1.5 space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-red-900 dark:text-red-200">
                                سلك +V (أحمر)
                              </span>
                              <span className="font-mono font-extrabold text-red-700 dark:text-red-300" dir="ltr">
                                {circuit.wirePlus.terminalCode}
                              </span>
                            </div>
                            <div className="font-mono text-slate-700 dark:text-slate-300 truncate" dir="ltr">
                              {circuit.wirePlus.coilPin}
                            </div>
                            <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300 truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: circuit.wirePlus.colorHex }}
                              />
                              <span className="truncate">{circuit.wirePlus.colorName}</span>
                            </div>
                          </div>

                          <div className="rounded-lg bg-blue-500/[0.10] border border-blue-500/35 dark:bg-blue-500/12 dark:border-blue-500/35 px-2 py-1.5 space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-blue-900 dark:text-blue-200">
                                سلك -V (أزرق)
                              </span>
                              <span className="font-mono font-extrabold text-blue-700 dark:text-blue-300" dir="ltr">
                                {circuit.wireMinus.terminalCode}
                              </span>
                            </div>
                            <div className="font-mono text-slate-700 dark:text-slate-300 truncate" dir="ltr">
                              {circuit.wireMinus.coilPin}
                            </div>
                            <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300 truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: circuit.wireMinus.colorHex }}
                              />
                              <span className="truncate">{circuit.wireMinus.colorName}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-900/[0.06] dark:border-slate-800 pt-1.5">
                          {circuit.routingNoteArabic}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* JB-06 Machine Power Circuits (380V 3Ph 3-Wire + 220V P1/N) */}
              {filteredPowerCircuits.length > 0 && (
                <div className="space-y-2 pt-1" data-testid="power-circuits-list">
                  <div className="flex items-center justify-between px-1 text-[11px] font-bold text-orange-700 dark:text-orange-300">
                    <span>دوائر القدرة الكهربائية 380V ثلاثي الطور و 220V (JB-06)</span>
                    <span className="font-mono text-[10px]" dir="ltr">
                      {filteredPowerCircuits.length} PWR
                    </span>
                  </div>
                  {filteredPowerCircuits.map((circuit) => {
                    const liveOn = isPowerCircuitLiveActive(circuit, telemetry);
                    const is380 = circuit.voltage === '380V_3PH';
                    return (
                      <div
                        key={circuit.circuitId}
                        data-testid={`power-card-${circuit.circuitId}`}
                        onClick={() => {
                          setSelectedPartId(circuit.machinePartId);
                          handleFocusPreset('JB_POWER');
                        }}
                        className="rounded-2xl border p-2.5 space-y-2 transition-colors cursor-pointer bg-white/85 border-orange-500/25 hover:border-orange-500/60 dark:bg-[#131b27] dark:border-orange-500/30 dark:hover:border-orange-400/60"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center flex-wrap gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded-md font-mono text-[11px] font-extrabold tracking-tight ${
                                  is380
                                    ? 'bg-orange-500 text-white'
                                    : 'bg-sky-500 text-white'
                                }`}
                                dir="ltr"
                              >
                                {circuit.circuitId}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold border border-orange-500/45 text-orange-700 dark:text-orange-300"
                                dir="ltr"
                              >
                                {is380 ? '380V 3Ph (U·V·W)' : '220V 1Ph (P1 + N)'}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded-md bg-slate-900/[0.07] dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-[10px] font-bold"
                                dir="ltr"
                              >
                                {circuit.boxId}
                              </span>
                              {circuit.kinematicMount === 'MOVING_PLATEN' && (
                                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                                  غورجي مرن متحرك
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 leading-snug">
                              {circuit.arabicName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                              {circuit.armoireSource} · {circuit.cableSectionSpec}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold shrink-0 border ${
                              liveOn
                                ? 'bg-orange-500/15 border-orange-500/50 text-orange-800 dark:bg-orange-500/20 dark:border-orange-400/60 dark:text-orange-200'
                                : 'bg-slate-900/[0.05] border-slate-900/[0.1] text-slate-500 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400'
                            }`}
                            dir="ltr"
                          >
                            {liveOn ? '● LIVE' : '○ OFF'}
                          </span>
                        </div>

                        <div
                          className={`grid gap-1.5 text-[10px] ${
                            circuit.conductors.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
                          }`}
                        >
                          {circuit.conductors.map((wire) => (
                            <div
                              key={wire.terminalCode}
                              className="rounded-lg bg-slate-900/[0.05] border border-slate-900/[0.14] dark:bg-slate-950/85 dark:border-slate-700 px-2 py-1.5 space-y-0.5"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono font-extrabold text-slate-900 dark:text-slate-100" dir="ltr">
                                  {wire.phaseLabel}
                                </span>
                                <span className="font-mono text-[9px] text-slate-500 dark:text-slate-400" dir="ltr">
                                  {wire.terminalCode}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300 truncate">
                                <span
                                  className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-slate-400/60"
                                  style={{ backgroundColor: wire.colorHex }}
                                />
                                <span className="truncate">{wire.colorName}</span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-900/[0.06] dark:border-slate-800 pt-1.5">
                          {circuit.routingNoteArabic}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {filteredFieldSensors.length === 0 &&
                filteredSolenoids.length === 0 &&
                filteredPowerCircuits.length === 0 && (
                <div className="rounded-xl bg-slate-900/[0.04] dark:bg-[#0d1420] p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  لا توجد دائرة أو حساس يطابق البحث الحالي.
                </div>
              )}
            </div>
          </div>
        )}

        {drawerTab === 'PART' && (
          <>
            {/* Selected Part Engineering Card */}
            {selectedPart ? (
              <div className="rounded-[22px] oneui-soft-card p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: selectedPart.accent }}
                      />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {selectedPart.arabicTitle}
                      </h3>
                    </div>
                    <p
                      className="text-[11px] text-amber-700 dark:text-amber-300/90 font-mono mt-1"
                      dir="ltr"
                    >
                      {selectedPart.frenchName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
                      {selectedPart.englishName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleFocusPreset(selectedPart.cameraPreset)}
                    title="تركيز الكاميرا على هذا المكون"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-500/12 hover:bg-sky-500/20 border border-sky-500/30 text-[11px] text-sky-700 dark:bg-[#1d2a3d] dark:hover:bg-[#263750] dark:border-slate-700 dark:text-sky-300 shrink-0 cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>تركيز</span>
                  </button>
                </div>

                {selectedGroupMeta && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0e1520] dark:border-slate-800 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 dark:text-slate-400">مجموعة الحركة:</span>
                    <span className="font-mono text-amber-700 dark:text-amber-300" dir="ltr">
                      {selectedGroupMeta.threeGroupName}
                    </span>
                  </div>
                )}

                <div className="space-y-1.5 text-xs">
                  <div className="text-slate-500 dark:text-slate-400 font-semibold">المواصفات الميكانيكية</div>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{selectedPart.spec}</p>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="text-slate-500 dark:text-slate-400 font-semibold">
                    الدور في حقن الباكيليت (Thermodur)
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                    {selectedPart.bakeliteRole}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 dark:bg-sky-950/35 dark:border-sky-800/50 space-y-1 text-xs">
                  <div className="text-sky-700 dark:text-sky-300 font-semibold">
                    الربط الكهربائي والحركي
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {selectedPart.phase2ReadyNote}
                  </p>
                </div>

                {(selectedPart.id === 'field_sensors' ||
                  selectedPart.id === 'toggle_mechanism' ||
                  selectedPart.id === 'injection_reglettes') && (
                  <div
                    data-testid="telemecanique-reference-photos"
                    className="rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-700/80 p-2.5 space-y-2"
                  >
                    <div className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                      مرجع قواطع Telemecanique الفعلية بالورشة
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <figure className="rounded-md bg-white border border-slate-900/[0.08] dark:bg-[#131d2d] dark:border-slate-800 overflow-hidden">
                        <img
                          src={TELEMECANIQUE_ZCP21_PHOTO_PATH}
                          alt="Telemecanique ZCP21 Poussoir à roulette"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-32 object-contain p-1 bg-white"
                        />
                        <figcaption className="p-1.5 text-[10px] leading-snug">
                          <div className="font-mono font-bold text-emerald-700 dark:text-emerald-300" dir="ltr">
                            ZCP21 (Poussoir)
                          </div>
                          <div className="text-slate-700 dark:text-slate-300">
                            للضغط المباشر (FC1 الركبة)
                          </div>
                        </figcaption>
                      </figure>
                      <figure className="rounded-md bg-white border border-slate-900/[0.08] dark:bg-[#131d2d] dark:border-slate-800 overflow-hidden">
                        <img
                          src={TELEMECANIQUE_ZCY45_PHOTO_PATH}
                          alt="Telemecanique ZCY45 Levier à roulette réglable"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-32 object-contain p-1 bg-white"
                        />
                        <figcaption className="p-1.5 text-[10px] leading-snug">
                          <div className="font-mono font-bold text-sky-700 dark:text-sky-300" dir="ltr">
                            ZCY45 (Levier)
                          </div>
                          <div className="text-slate-700 dark:text-slate-300">
                            للانزلاق (FC2 والمساطر)
                          </div>
                        </figcaption>
                      </figure>
                    </div>
                  </div>
                )}

                {selectedPart.id === 'screw_hyd_motor' && (
                  <div
                    data-testid="radial-motor-reference-photos"
                    className="rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-700/80 p-2.5 space-y-2"
                  >
                    <div className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                      مرجع محرك الفيس النجمي ذي الـ 5 مكابس (Moteur à pistons radiaux)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <figure className="rounded-md bg-white border border-slate-900/[0.08] dark:bg-[#131d2d] dark:border-slate-800 overflow-hidden">
                        <img
                          src={RADIAL_MOTOR_EXTERIOR_PHOTO_PATH}
                          alt="Moteur hydraulique à pistons radiaux INTERMOT 5 cylindres"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-28 object-contain p-1 bg-white"
                        />
                        <figcaption className="p-1.5 text-[10px] leading-snug">
                          <div className="font-mono font-bold text-amber-700 dark:text-amber-300" dir="ltr">
                            INTERMOT 5-Star
                          </div>
                          <div className="text-slate-700 dark:text-slate-300">
                            5 أسطوانات شعاعية + موزع خلفي
                          </div>
                        </figcaption>
                      </figure>
                      <figure className="rounded-md bg-white border border-slate-900/[0.08] dark:bg-[#131d2d] dark:border-slate-800 overflow-hidden">
                        <img
                          src={RADIAL_MOTOR_CUTAWAY_PHOTO_PATH}
                          alt="Coupe moteur à pistons radiaux: Admission rouge et Refoulement bleu"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-28 object-contain p-1 bg-white"
                        />
                        <figcaption className="p-1.5 text-[10px] leading-snug">
                          <div className="font-mono font-bold text-sky-700 dark:text-sky-300" dir="ltr">
                            Coupe Hydraulique
                          </div>
                          <div className="text-slate-700 dark:text-slate-300">
                            ضغط أحمر · رجوع أزرق · Carter أصفر
                          </div>
                        </figcaption>
                      </figure>
                    </div>
                    <figure className="rounded-md bg-white border border-slate-900/[0.08] dark:bg-[#131d2d] dark:border-slate-800 overflow-hidden">
                      <img
                        src={RADIAL_MOTOR_DIAGRAM_PHOTO_PATH}
                        alt="Schéma Came excentrique, Bielle et Boisseau cylindrique"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-40 object-contain p-1 bg-white"
                      />
                      <figcaption className="px-2 py-1 text-[10px] text-slate-700 dark:text-slate-300 flex items-center justify-between">
                        <span>مقطع الكامة اللامركزية والبييلات والموزع</span>
                        <span className="font-mono text-cyan-700 dark:text-cyan-300" dir="ltr">
                          Came · Bielle · Boisseau
                        </span>
                      </figcaption>
                    </figure>
                  </div>
                )}

                {selectedPart.id === 'screw_hyd_motor' && onOpenRadialMotorView && (
                  <button
                    type="button"
                    data-testid="machine-jump-radial-motor"
                    onClick={onOpenRadialMotorView}
                    className="w-full py-2 px-3 rounded-lg bg-sky-500/14 hover:bg-sky-500/22 border border-sky-500/45 text-xs font-bold text-sky-900 dark:bg-sky-600/25 dark:hover:bg-sky-600/35 dark:border-sky-400/65 dark:text-sky-100 transition-colors cursor-pointer"
                  >
                    فحص محرك الفيس النجمي 3D مستقلاً (المقطع والعزم واختبار Drain)
                  </button>
                )}

                {selectedPart.id === 'barrel_hopper' && onOpenBakeliteScrewView && (
                  <button
                    type="button"
                    data-testid="machine-jump-bakelite-screw"
                    onClick={onOpenBakeliteScrewView}
                    className="w-full py-2 px-3 rounded-lg bg-orange-500/14 hover:bg-orange-500/22 border border-orange-500/45 text-xs font-bold text-orange-900 dark:bg-orange-600/25 dark:hover:bg-orange-600/35 dark:border-orange-400/65 dark:text-orange-100 transition-colors cursor-pointer"
                  >
                    فحص لولب الباكيليت والكلابيط 3D مستقلاً (المناطق الثلاث واختبار التآكل)
                  </button>
                )}

                {(selectedPart.id === 'hydraulic_power_pack' ||
                  selectedPart.id === 'hydraulic_oil_tank') &&
                  onOpenHydraulicCentralView && (
                    <button
                      type="button"
                      data-testid="machine-jump-hydraulic-central"
                      onClick={onOpenHydraulicCentralView}
                      className="w-full py-2 px-3 rounded-lg bg-blue-500/14 hover:bg-blue-500/22 border border-blue-500/45 text-xs font-bold text-blue-900 dark:bg-blue-600/25 dark:hover:bg-blue-600/35 dark:border-blue-400/65 dark:text-blue-100 transition-colors cursor-pointer"
                    >
                      فتح استوديو المضخة الريشية وقارورة الآزوت 3D (تشريح + N2 + السحب)
                    </button>
                  )}

                {(selectedPart.id === 'hydraulic_manifold' ||
                  selectedPart.id === 'manifold_solenoids') &&
                  onOpenDistributorView && (
                    <button
                      type="button"
                      data-testid="machine-jump-distributor"
                      onClick={onOpenDistributorView}
                      className="w-full py-2 px-3 rounded-lg bg-cyan-500/14 hover:bg-cyan-500/22 border border-cyan-500/45 text-xs font-bold text-cyan-900 dark:bg-cyan-600/25 dark:hover:bg-cyan-600/35 dark:border-cyan-400/65 dark:text-cyan-100 transition-colors cursor-pointer"
                    >
                      فتح استوديو الموزعات 4/2 و 4/3 والموزع الكبير 3D (تشريح + Tiroir + LEDs)
                    </button>
                  )}

                {selectedPart.id === 'lubrication_unit' && onOpenLubePumpView && (
                  <button
                    type="button"
                    data-testid="machine-jump-lube-pump"
                    onClick={onOpenLubePumpView}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-500/14 hover:bg-emerald-500/22 border border-emerald-500/45 text-xs font-bold text-emerald-900 dark:bg-emerald-600/25 dark:hover:bg-emerald-600/35 dark:border-emerald-400/65 dark:text-emerald-100 transition-colors cursor-pointer"
                  >
                    فحص مجسم مضخة التشحيم 3D مستقلاً (مع العلبة الداخلية 83106)
                  </button>
                )}

                {selectedPart.id === 'oil_thermoregulator' && onOpenOilThermoregulatorView && (
                  <button
                    type="button"
                    data-testid="machine-jump-oil-thermo"
                    onClick={onOpenOilThermoregulatorView}
                    className="w-full py-2 px-3 rounded-lg bg-orange-500/14 hover:bg-orange-500/22 border border-orange-500/45 text-xs font-bold text-orange-900 dark:bg-orange-600/25 dark:hover:bg-orange-600/35 dark:border-orange-400/65 dark:text-orange-100 transition-colors cursor-pointer"
                  >
                    فتح استوديو مسخن الزيت 380V (العوّامة، الشوديير، السيرپونتان، الخراطيم)
                  </button>
                )}

                {selectedPart.maintenancePoints.length > 0 && (
                  <div className="space-y-2 pt-1 border-t border-slate-900/[0.08] dark:border-slate-800">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <Wrench className="w-3.5 h-3.5" />
                      <span>نقاط الصيانة (دليل BILLION Feuillet 5–18)</span>
                    </div>
                    <div className="space-y-1.5">
                      {selectedPart.maintenancePoints.map((mp) => (
                        <div
                          key={`${selectedPart.id}-${mp.code}`}
                          className="p-2 rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0f1622] dark:border-slate-800/90 text-[11px] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="font-mono font-bold text-amber-700 dark:text-amber-300"
                              dir="ltr"
                            >
                              نقطة #{mp.code}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">{mp.interval}</span>
                          </div>
                          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                            {mp.taskArabic}
                          </p>
                          {mp.lubricant && (
                            <div
                              className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300/90"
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
              <InspectorSection>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  انقر على أي كتلة أو حساس أو بوبينة YV في النموذج ثلاثي الأبعاد أو اخترها
                  من تبويب «الأجزاء» لعرض مواصفاتها الهندسية ونقاط الصيانة.
                </p>
              </InspectorSection>
            )}
          </>
        )}

        {drawerTab === 'TREE' && (
          <div className="space-y-3">
            {/* Kinematic Group Filter & Interactive Sub-Assembly Tree */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>هيكل المجموعات المستقلة ({MACHINE_PARTS.length} جزءاً)</span>
              </span>
              {highlightGroup !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setHighlightGroup('ALL')}
                  className="text-[11px] text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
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
                    className="rounded-xl bg-white/85 border border-slate-900/[0.09] dark:bg-[#131b27] dark:border-slate-800/90 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setHighlightGroup(isHighlighted ? 'ALL' : group.id)
                      }
                      className={`w-full px-3 py-2.5 text-right flex items-center justify-between gap-2 border-b border-slate-900/[0.08] dark:border-slate-800/80 transition-colors cursor-pointer ${
                        isHighlighted
                          ? 'bg-sky-500/10 dark:bg-[#1c293d]'
                          : 'bg-slate-900/[0.03] hover:bg-slate-900/[0.06] dark:bg-[#162030] dark:hover:bg-[#1a2638]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {group.arabicTitle}
                        </div>
                        <div
                          className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate"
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

                    <div className="divide-y divide-slate-900/[0.06] dark:divide-slate-800/60">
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
                                ? 'bg-amber-500/14 text-amber-950 dark:bg-amber-500/15 dark:text-amber-200'
                                : 'hover:bg-slate-900/[0.04] text-slate-700 dark:hover:bg-[#1a2434] dark:text-slate-300'
                            }`}
                          >
                            <span className="text-xs font-medium truncate">
                              {part.arabicTitle}
                            </span>
                            <span
                              className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0"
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
        )}
      </InspectorDrawerShell>

      {/* Unified Bottom Engineering Console (PLC Panel + Mechanical Actuators) */}
      <UnifiedControlDock
        title="لوحة التحكم PLC والآلة BILLION H 485/140"
        icon={<Cpu className="w-3.5 h-3.5" />}
        accentClass="text-amber-700 dark:text-amber-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        shortcutHint="H"
        positionClass={
          inspectorOpen ? 'right-4 left-4 lg:left-[472px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="machine-control-dock"
        toggleTestId="machine-dock-toggle"
        telemetry={
          <>
            <div
              data-testid="machine-hydro-telemetry-bar"
              className="inline-flex items-center gap-1.5 text-[11px] font-mono whitespace-nowrap"
              dir="ltr"
            >
              <span
                className={
                  telemetry.fc1ToggleStraight
                    ? 'text-emerald-700 dark:text-emerald-300 font-bold'
                    : 'text-slate-500 dark:text-slate-400'
                }
              >
                FC1:{telemetry.fc1ToggleStraight ? 'ON' : 'OFF'}
              </span>
              <span className="text-slate-300 dark:text-slate-600">|</span>
              <span
                className={
                  telemetry.bp03PressureReached
                    ? 'text-emerald-700 dark:text-emerald-300 font-bold'
                    : 'text-amber-700 dark:text-amber-300'
                }
              >
                BP03:{telemetry.plungerPressureBar}B/{telemetry.clampingTonnageT}T
              </span>
              <span className="text-slate-300 dark:text-slate-600">|</span>
              <span
                className={
                  telemetry.pilotCheckValveLocked
                    ? 'text-cyan-700 dark:text-cyan-300 font-bold'
                    : 'text-slate-500 dark:text-slate-400'
                }
              >
                Clapet:{telemetry.pilotCheckValveLocked ? 'LOCK' : 'OPEN'}
              </span>
              <span className="text-slate-300 dark:text-slate-600">|</span>
              <span
                className={
                  telemetry.fcVerLocked
                    ? 'text-emerald-700 dark:text-emerald-300 font-bold'
                    : telemetry.fcDeverUnlocked
                      ? 'text-sky-700 dark:text-sky-300 font-bold'
                      : 'text-slate-500 dark:text-slate-400'
                }
              >
                L:{telemetry.fcVerLocked ? 'VER' : telemetry.fcDeverUnlocked ? 'DEVER' : 'MID'}
              </span>
              <span className="text-slate-300 dark:text-slate-600">|</span>
              <span
                className={
                  telemetry.fc2PlungerMaxLimit || telemetry.alarmCode === 'ALM-TOGGLE-CRUSH'
                    ? 'text-rose-600 dark:text-rose-400 font-bold'
                    : 'text-emerald-700 dark:text-emerald-400'
                }
              >
                {telemetry.alarmCode === 'ALM-TOGGLE-CRUSH'
                  ? 'ALM-CRUSH'
                  : `FC2:${telemetry.fc2PlungerMaxLimit ? 'ALARM' : 'OK'}`}
              </span>
              <span className="text-slate-300 dark:text-slate-600">|</span>
              <span className="text-amber-800 dark:text-amber-200">
                TRÉMIE:{Math.round(telemetry.hopperPowderNorm * 100)}%
              </span>
            </div>
            <span className="text-[11px] text-slate-600 dark:text-slate-300 max-w-[240px] truncate">
              {telemetry.statusArabic}
            </span>
          </>
        }
        alertBanner={undefined}
      >
        {/* Row 1: PLC & Power | Mechanical Simulation Actuators */}
        <div className="grid grid-cols-1 xl:grid-cols-[auto_1fr] gap-2">
          <DockSection
            label="لوحة PLC والطاقة"
            icon={<Cpu className="w-3.5 h-3.5" />}
            accentClass="text-amber-700 dark:text-amber-300"
          >
            <div className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5">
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
                  aria-pressed={controlState.plcMode === m.id}
                  onClick={() => handleSetPlcMode(m.id)}
                  className={`h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap ${
                    controlState.plcMode === m.id
                      ? 'oneui-active-capsule'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {controlState.plcMode !== 'MANUAL' && (
              <DockButton
                data-testid="machine-cycle-run-btn"
                variant={controlState.autoCycleActive ? 'danger' : 'primary'}
                onClick={handleToggleAutoCycle}
              >
                {controlState.autoCycleActive ? (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    <span>إيقاف الدورة</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>تشغيل الدورة</span>
                  </>
                )}
              </DockButton>
            )}

            <DockButton
              data-testid="machine-motor-btn"
              aria-pressed={controlState.motorOn}
              variant={controlState.motorOn ? 'success' : 'default'}
              onClick={handleToggleMotor}
            >
              <Power className="w-3.5 h-3.5" />
              <span>محرك 18.5kW {controlState.motorOn ? 'ON' : 'OFF'}</span>
            </DockButton>

            <DockButton
              data-testid="machine-heater-btn"
              aria-pressed={controlState.heaterOn}
              variant={controlState.heaterOn ? 'cutaway' : 'default'}
              onClick={handleToggleHeater}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>سخانات {Math.round(telemetry.barrelTempC)}°C</span>
            </DockButton>
          </DockSection>

          <DockSection
            label="المحاكاة والتشغيل الميكانيكي"
            icon={<Play className="w-3.5 h-3.5" />}
            accentClass="text-emerald-700 dark:text-emerald-300"
          >
            <DockButton
              data-testid="machine-door-toggle"
              variant={controlState.doorsMode === 'OPEN' ? 'danger' : 'default'}
              onClick={() =>
                handleSetDoorsMode(
                  controlState.doorsMode === 'OPEN' ? 'CLOSED' : 'OPEN',
                )
              }
            >
              <DoorOpen className="w-3.5 h-3.5" />
              <span>
                {controlState.doorsMode === 'OPEN' ? 'غلق الباب' : 'فتح الباب'}
              </span>
            </DockButton>

            <div className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5">
              <button
                type="button"
                data-testid="machine-mold-close"
                onClick={() => handleMoldCommand('CLOSE')}
                className={`h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap ${
                  controlState.clampTarget === 'CLOSED' &&
                  !controlState.overtravelTestActive &&
                  controlState.degassingPhase === 'IDLE'
                    ? 'oneui-active-capsule'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                إغلاق القالب
              </button>
              <button
                type="button"
                data-testid="machine-mold-open"
                onClick={() => handleMoldCommand('OPEN')}
                className={`h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap ${
                  controlState.clampTarget === 'OPEN'
                    ? 'oneui-active-capsule'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                فتح القالب
              </button>
            </div>

            <DockButton
              data-testid="machine-nozzle-toggle"
              variant={controlState.nozzleTarget === 'ADVANCED' ? 'active' : 'default'}
              onClick={handleNozzleToggle}
            >
              <span>
                {controlState.nozzleTarget === 'ADVANCED'
                  ? 'تراجع الفوهة'
                  : 'تقدم الفوهة'}
              </span>
            </DockButton>

            <DockButton
              data-testid="machine-inject-btn"
              variant={controlState.screwTarget === 'INJECTED' ? 'cutaway' : 'default'}
              onClick={handleInject}
            >
              <span>حقن (Inject)</span>
            </DockButton>

            <DockButton
              data-testid="machine-charge-btn"
              variant={controlState.screwTarget === 'CHARGING' ? 'success' : 'default'}
              onClick={handleCharge}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>تعبئة (Charge)</span>
            </DockButton>

            <DockButton
              data-testid="machine-eject-toggle"
              variant={controlState.ejectorTarget === 'ADVANCED' ? 'cutaway' : 'default'}
              onClick={handleEjectToggle}
            >
              <span>
                {controlState.ejectorTarget === 'ADVANCED'
                  ? 'تراجع القاذف'
                  : 'قذف (Eject)'}
              </span>
            </DockButton>

            <DockButton
              data-testid="machine-degassing-btn"
              variant={controlState.degassingPhase !== 'IDLE' ? 'active' : 'default'}
              onClick={handleTriggerDegassing}
            >
              <Wind className="w-3.5 h-3.5" />
              <span>تنفيس يدوي</span>
            </DockButton>
          </DockSection>
        </div>

        {/* Row 2: Cutaway & Safety | Standardized Camera Rail */}
        <div className="grid grid-cols-1 xl:grid-cols-[auto_1fr] gap-2">
          <DockSection
            label="المقاطع والأمان"
            icon={<Scissors className="w-3.5 h-3.5" />}
            accentClass="text-sky-700 dark:text-sky-300"
          >
            <DockButton
              data-testid="machine-toggle-cutaway"
              variant={barrelCutaway ? 'cutaway' : 'default'}
              aria-pressed={barrelCutaway}
              onClick={() => setBarrelCutaway((v) => !v)}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>مقطع البريمة</span>
            </DockButton>

            <DockButton
              data-testid="machine-doors-HIDDEN"
              variant={controlState.doorsMode === 'HIDDEN' ? 'active' : 'default'}
              aria-pressed={controlState.doorsMode === 'HIDDEN'}
              onClick={() =>
                handleSetDoorsMode(
                  controlState.doorsMode === 'HIDDEN' ? 'CLOSED' : 'HIDDEN',
                )
              }
            >
              {controlState.doorsMode === 'HIDDEN' ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              <span>
                {controlState.doorsMode === 'HIDDEN' ? 'إظهار الباب' : 'إخفاء الباب'}
              </span>
            </DockButton>

            <DockButton
              data-testid="machine-toggle-wiring-btn"
              variant={!showWiringHarness ? 'active' : 'default'}
              aria-pressed={!showWiringHarness}
              onClick={() => setShowWiringHarness((v) => !v)}
            >
              <Cable className="w-3.5 h-3.5" />
              <span>
                {showWiringHarness ? 'إخفاء الأسلاك والعلب' : 'إظهار الأسلاك والعلب'}
              </span>
            </DockButton>

            <DockButton
              data-testid="machine-fc2-test-btn"
              variant={
                telemetry.fc2PlungerMaxLimit || controlState.overtravelTestActive
                  ? 'danger'
                  : 'default'
              }
              onClick={handleTriggerFc2SafetyTest}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-300" />
              <span>اختبار أمان FC2</span>
            </DockButton>

            <DockButton
              data-testid="machine-open-manual"
              onClick={() => setManualModalOpen(true)}
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
              <span>دليل 5–18</span>
            </DockButton>
          </DockSection>

          <DockCameraRail
            label="زوايا الكاميرا"
            accentClass="text-amber-700 dark:text-amber-300"
            options={CAMERA_PRESET_BUTTONS.map((btn) => ({
              id: btn.id,
              label: btn.label,
              testId: `machine-preset-${btn.id}`,
            }))}
            activeId={activePreset}
            onSelect={handleFocusPreset}
          />
        </div>
      </UnifiedControlDock>

      {/* Authentic BILLION Preventive Maintenance Document Modal (Feuillet 5-18 + Real Machine Plaque) */}
      {manualModalOpen && (
        <PreventiveMaintenanceModal
          onClose={() => setManualModalOpen(false)}
          onFocusPart={(pid) => {
            handleSelectPart(pid);
            const spec = findMachinePartById(pid);
            if (spec) {
              handleFocusPreset(spec.cameraPreset);
            }
          }}
        />
      )}

      {/* Workshop IP65 Junction Box Reference Photo Lightbox */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.title}
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full rounded-[24px] oneui-surface border border-slate-900/15 dark:border-slate-700 overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-900/10 dark:border-slate-800">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {lightboxPhoto.title}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                  {lightboxPhoto.caption}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="إغلاق الصورة"
                className="p-1.5 rounded-full hover:bg-slate-900/10 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-white p-3 flex items-center justify-center">
              <img
                src={lightboxPhoto.path}
                alt={lightboxPhoto.title}
                className="max-h-[70vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
