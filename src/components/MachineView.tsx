import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Cable,
  Cpu,
  Crosshair,
  DoorOpen,
  Eye,
  EyeOff,
  Flame,
  GitBranch,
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
import {
  CabinetTargetRef,
  JUNCTION_BOX_TO_CABINET,
  MACHINE_PART_TO_CABINET,
  MachineTargetRef,
  POWER_CIRCUIT_TO_CABINET,
  SENSOR_XV_TO_CABINET,
  SOLENOID_YV_TO_CABINET,
} from '../data/crossWorkspaceLink';
import {
  formatMachineStatusText,
  localizeFieldSensor,
  localizeJunctionBox,
  localizeMachineAlert,
  localizeMachineGroup,
  localizeMachinePart,
  localizePowerCircuit,
  localizeSolenoidCircuit,
} from '../data/machineI18n';
import type { AppLocale } from '../utils/workspaceLocales';

interface MachineViewProps {
  locale?: AppLocale;
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
  externalJumpTarget?: (MachineTargetRef & { nonce: number }) | null;
  onTelemetryChange?: (
    ctrl: MachineControlState,
    snap: MachineKinematicSnapshot,
  ) => void;
  onJumpToArmoire?: (target: CabinetTargetRef) => void;
  onJumpToCabling?: (target: CabinetTargetRef) => void;
  onOpenLiveIo?: () => void;
  onOpenLubePumpView?: () => void;
  onOpenRadialMotorView?: () => void;
  onOpenBakeliteScrewView?: () => void;
  onOpenHydraulicCentralView?: () => void;
  onOpenDistributorView?: () => void;
  onOpenOilThermoregulatorView?: () => void;
}

const CAMERA_PRESET_BUTTONS_BI: Record<
  AppLocale,
  { id: MachineCameraPresetId; label: string }[]
> = {
  ar: [
    { id: 'ISOMETRIC', label: 'منظور 3D' },
    { id: 'SIDE_MANUAL', label: 'مقطع الدليل' },
    { id: 'CLAMPING', label: 'نظام الغلق الهيدرو-ميكانيكي' },
    { id: 'INJECTION', label: 'وحدة الحقن' },
    { id: 'RADIAL_MOTOR', label: 'محرك الفيس 5 نجوم' },
    { id: 'HYDRAULIC', label: 'المضخة والمجمع والـ YV' },
  ],
  fr: [
    { id: 'ISOMETRIC', label: 'Vue 3D' },
    { id: 'SIDE_MANUAL', label: 'Coupe Manuel' },
    { id: 'CLAMPING', label: 'Fermeture 140T' },
    { id: 'INJECTION', label: 'Unité Injection' },
    { id: 'RADIAL_MOTOR', label: 'Moteur 5 Étoiles' },
    { id: 'HYDRAULIC', label: 'Pompe & Bloc YV' },
  ],
};

export const MachineView: React.FC<MachineViewProps> = ({
  locale = 'ar',
  inspectorOpen,
  onInspectorOpenChange,
  externalJumpTarget,
  onTelemetryChange,
  onJumpToArmoire,
  onJumpToCabling,
  onOpenLiveIo,
  onOpenLubePumpView,
  onOpenRadialMotorView,
  onOpenBakeliteScrewView,
  onOpenHydraulicCentralView,
  onOpenDistributorView,
  onOpenOilThermoregulatorView,
}) => {
  const isAr = locale === 'ar';
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<MachineSceneController | null>(null);

  const [selectedPartId, setSelectedPartId] = useState<MachinePartId | null>(null);
  const [hoverInfo, setHoverInfo] = useState<MachineHoverInfo | null>(null);
  const [rearFrameVisible, setRearFrameVisible] = useState(true);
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
      setSelectedSensorXvCode(null);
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

  const onTelemetryChangeRef = useRef(onTelemetryChange);
  onTelemetryChangeRef.current = onTelemetryChange;

  const handleTelemetryUpdate = useCallback(
    (nextCtrl: MachineControlState, nextSnap: MachineKinematicSnapshot) => {
      controlStateRef.current = nextCtrl;
      telemetryRef.current = nextSnap;
      setControlState(nextCtrl);
      setTelemetry(nextSnap);
      onTelemetryChangeRef.current?.(nextCtrl, nextSnap);
    },
    [],
  );

  useEffect(() => {
    onTelemetryChangeRef.current?.(
      controlStateRef.current,
      telemetryRef.current,
    );
  }, []);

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
      selectedSensorXvCode: null,
      doorsMode: INITIAL_MACHINE_CONTROL_STATE.doorsMode,
      rearFrameVisible: true,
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

  // Push visual selection / cutaway / wiring visibility / doors & rear enclosure mode into WebGL controller
  useEffect(() => {
    controllerRef.current?.applyState({
      selectedPartId,
      selectedSensorXvCode,
      doorsMode: controlState.doorsMode,
      rearFrameVisible,
      barrelCutaway,
      showWiringHarness,
      highlightGroup,
    });
  }, [
    selectedPartId,
    selectedSensorXvCode,
    controlState.doorsMode,
    rearFrameVisible,
    barrelCutaway,
    showWiringHarness,
    highlightGroup,
  ]);

  // Smoothly scroll the selected sensor card into view when picked directly in the 3D scene
  useEffect(() => {
    if (drawerTab !== 'SENSORS' || !selectedSensorXvCode) return;
    const cardEl = document.querySelector(
      `[data-testid="sensor-card-${selectedSensorXvCode}"]`,
    );
    if (cardEl && typeof cardEl.scrollIntoView === 'function') {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [drawerTab, selectedSensorXvCode]);

  // External bi-directional jump from Armoire / Cabling / Live I/O Matrix
  useEffect(() => {
    if (!externalJumpTarget) return;
    setSelectedPartId(externalJumpTarget.partId);
    setSelectedBoxFilter(externalJumpTarget.boxId ?? 'ALL');
    setSelectedSensorXvCode(externalJumpTarget.sensorXvCode ?? null);
    setDrawerTab(externalJumpTarget.drawerTab);
    onInspectorOpenChange(true);
    setActivePreset(externalJumpTarget.cameraPreset);
    controllerRef.current?.focusPreset(externalJumpTarget.cameraPreset);

    if (
      (externalJumpTarget.partId === 'plunger_lock_cylinder' ||
        externalJumpTarget.partId === 'toggle_mechanism' ||
        externalJumpTarget.partId === 'bakelite_mold' ||
        externalJumpTarget.partId === 'moving_platen' ||
        externalJumpTarget.partId === 'ejector_unit') &&
      controlStateRef.current.doorsMode === 'CLOSED'
    ) {
      const nextCtrl = { ...controlStateRef.current, doorsMode: 'HIDDEN' as const };
      controlStateRef.current = nextCtrl;
      setControlState(nextCtrl);
      controllerRef.current?.applyControlState(nextCtrl);
      onTelemetryChangeRef.current?.(nextCtrl, telemetryRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalJumpTarget?.nonce]);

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

  const activeTopAlertLoc = useMemo(
    () =>
      activeTopAlert
        ? localizeMachineAlert(activeTopAlert, controlState, telemetry, locale)
        : null,
    [activeTopAlert, controlState, telemetry, locale],
  );

  const liveStatusText = useMemo(
    () => formatMachineStatusText(telemetry, controlState, locale),
    [telemetry, controlState, locale],
  );

  const bakeliteWarningText = useMemo(() => {
    if (isAr) return telemetry.bakeliteWarningArabic;
    switch (telemetry.bakeliteWarningCode) {
      case 'HIGH_BACK_PRESSURE_CURE_RISK':
        return 'Contre-pression élevée (> 22 Bar) : risque de prise en masse par échauffement excessif dans le fourreau !';
      case 'SLOW_INJECTION_POLYMERIZATION_RISK':
        return 'Débit d’injection trop lent (< 30%) : risque de polymérisation prématurée dans les canaux du moule.';
      case 'FAST_INJECTION_BURN_RISK':
        return 'Débit d’injection trop rapide (> 85%) : risque de brûlures (effet diesel) par cisaillement au seuil.';
      case 'NOZZLE_HOT_MOLD_CURE_RISK':
        return 'Buse maintenue contre le moule chaud (175°C) : reculez la buse (YV9) pour l’isolation thermique !';
      default:
        return '';
    }
  }, [isAr, telemetry.bakeliteWarningArabic, telemetry.bakeliteWarningCode]);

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
      onTelemetryChangeRef.current?.(next, telemetryRef.current);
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
    setSelectedSensorXvCode(null);
    setDrawerTab('PART');
    const part = findMachinePartById(partId);
    if (part) {
      setActivePreset(part.cameraPreset);
      controllerRef.current?.focusPreset(part.cameraPreset);
      if (
        (part.id === 'plunger_lock_cylinder' ||
          part.id === 'toggle_mechanism' ||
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
      data-rear-frame-visible={rearFrameVisible ? 'true' : 'false'}
      data-barrel-cutaway={barrelCutaway ? 'true' : 'false'}
      data-wiring-visible={showWiringHarness ? 'true' : 'false'}
      data-selected-machine-part={selectedPartId ?? 'none'}
      data-selected-sensor-xv={selectedSensorXvCode ?? 'none'}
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
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d1219] p-6"
        >
          <div className="max-w-md p-6 rounded-xl bg-[#131b26] border border-slate-700 text-center space-y-2">
            <h2 className="text-base font-bold text-amber-300">
              {isAr
                ? 'تعذّر تشغيل نموذج الآلة ثلاثي الأبعاد'
                : 'Impossible de démarrer le modèle 3D de la machine'}
            </h2>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {/* Floating Samsung One UI 8 Alert & Guidance Capsule below Top Bar */}
      {activeTopAlert && activeTopAlertLoc && (
        <div
          role="alert"
          aria-live="polite"
          data-testid="machine-top-alert-capsule"
          data-alert-code={activeTopAlert.code}
          data-alert-severity={activeTopAlert.severity}
          dir={isAr ? 'rtl' : 'ltr'}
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
                    {activeTopAlertLoc.title}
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
                  <span>{activeTopAlertLoc.cause}</span>{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {activeTopAlertLoc.guidance}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 self-end md:self-center">
              {activeTopAlert.quickFixAction && activeTopAlertLoc.quickFixLabel && (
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
                  <span>{activeTopAlertLoc.quickFixLabel}</span>
                </button>
              )}

              {activeTopAlert.dismissible && (
                <button
                  type="button"
                  data-testid="machine-alert-dismiss-btn"
                  onClick={() => handleQuickFixAlert('DISMISS')}
                  aria-label={isAr ? 'إغلاق التنبيه' : 'Fermer l’alerte'}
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
          dir={isAr ? 'rtl' : 'ltr'}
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
                ? isAr
                  ? 'بطاقة الصيانة الوقائية BILLION (5–18)'
                  : 'Plaque Maintenance Préventive BILLION (5–18)'
                : hoverInfo.workshopPropLabel
                  ? isAr
                    ? hoverInfo.workshopPropLabel
                    : 'Balance Industrielle (MAX 150 kg)'
                  : hoveredSensor
                    ? `${hoveredSensor.xvCode} (${hoveredSensor.deviceCode}) · ${
                        isAr ? hoveredSensor.arabicName : hoveredSensor.frenchName
                      }`
                    : hoveredBox
                      ? isAr
                        ? hoveredBox.arabicTitle
                        : hoveredBox.frenchTitle
                      : isAr
                        ? hoveredPart.arabicTitle
                        : hoveredPart.frenchName}
            </span>
          </div>
          <div
            className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5 font-mono"
            dir={
              hoverInfo.isPreventivePlaque || hoverInfo.workshopPropLabel
                ? isAr
                  ? 'rtl'
                  : 'ltr'
                : 'ltr'
            }
          >
            {hoverInfo.isPreventivePlaque
              ? isAr
                ? 'اضغط لفتح وثيقة الصيانة الوقائية وجدول الزيوت الكامل (1–36)'
                : 'Cliquez pour ouvrir le manuel préventif & graissage (1–36)'
              : hoverInfo.workshopPropLabel
                ? isAr
                  ? 'ميزان أرضي إلكتروني · MAX 150 kg · جدار الورشة الأيمن'
                  : 'Balance au sol électronique · MAX 150 kg · Mur atelier droit'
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
        locale={locale}
        testId="machine-inspector-panel"
        ariaLabel={
          isAr
            ? 'مفتش أجزاء آلة BILLION H 485/140'
            : 'Inspecteur Presse BILLION H 485/140'
        }
        widthClass="w-[444px]"
        title={isAr ? 'آلة BILLION H 485/140' : 'Presse BILLION H 485/140'}
        subtitle={`Hydro-Mechanical · 6 JB · ${MACHINE_FIELD_SENSORS.length} XV · ${MACHINE_SOLENOID_CIRCUITS.length} YV · ${MACHINE_POWER_CIRCUITS.length} PWR`}
        icon={<Cpu className="w-4 h-4" />}
        iconToneClass="bg-rose-500/12 text-rose-700 border-rose-500/25 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/25"
        activeTab={drawerTab}
        onTabChange={(id) =>
          setDrawerTab(id as 'TELEMETRY' | 'SENSORS' | 'PART' | 'TREE')
        }
        tabs={[
          {
            id: 'TELEMETRY',
            label: isAr ? 'PLC والضبط' : 'PLC & Réglages',
            testId: 'machine-tab-telemetry',
          },
          {
            id: 'SENSORS',
            label: isAr ? 'الصناديق والأسلاك' : 'Boîtes & Câbles',
            count: MACHINE_JUNCTION_BOXES.length,
            testId: 'machine-tab-sensors',
          },
          {
            id: 'PART',
            label: isAr ? 'فحص الجزء' : 'Pièce 3D',
            testId: 'machine-tab-part',
          },
          {
            id: 'TREE',
            label: isAr ? 'الأجزاء' : 'Arbre',
            count: MACHINE_PARTS.length,
            testId: 'machine-tab-tree',
          },
        ]}
      >
        {drawerTab === 'TELEMETRY' && (
          <>
            {/* Live PLC I/O & Hydraulic Telemetry Card */}
            <InspectorSection
              title={
                isAr
                  ? 'حالة PLC المباشرة (MC600AM)'
                  : 'État PLC Temps Réel (MC600AM)'
              }
              meta={`${Math.round(telemetry.barrelTempC)}°C · ${telemetry.systemPressureBar} Bar`}
              icon={<Cpu className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />}
            >
              <div className="text-xs text-slate-800 bg-slate-900/[0.04] border border-slate-900/[0.08] dark:text-slate-200 dark:bg-[#0d1420] dark:border-slate-800 rounded-lg px-2.5 py-1.5">
                {liveStatusText}
              </div>

              {onOpenLiveIo && (
                <button
                  type="button"
                  data-testid="machine-open-live-io-btn"
                  onClick={onOpenLiveIo}
                  className="w-full h-9 px-3 rounded-xl bg-sky-500/14 hover:bg-sky-500/22 border border-sky-500/40 text-xs font-bold text-sky-900 dark:bg-sky-500/18 dark:hover:bg-sky-500/28 dark:border-sky-400/50 dark:text-sky-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Activity className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isAr
                      ? 'فحص مداخل ومخارج MC600AM الحية (X00–Y32)'
                      : 'Matrice Input / Output MC600AM Live (X00–Y32)'}
                  </span>
                </button>
              )}

              {telemetry.alarmCode === 'ALM-EJECT' && (
                <div
                  role="alert"
                  data-testid="alm-eject-alert"
                  className="rounded-lg bg-rose-50 border border-rose-500/60 px-2.5 py-2 text-[11px] text-rose-900 dark:bg-rose-950/80 dark:border-rose-500/80 dark:text-rose-200 flex items-start gap-2"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>
                    {isAr
                      ? 'إنذار أمان الطاردة X14 (ALM-EJECT): القالب محمي من الانطباق حتى تتراجع الطاردة بالكامل.'
                      : 'Alarme Sécurité Éjecteur X14 (ALM-EJECT) : fermeture bloquée tant que les broches ne sont pas rentrées.'}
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
                      {isAr
                        ? 'خطر تهرّس القالب بالركبة (ALM-TOGGLE-CRUSH)'
                        : 'Risque d’écrasement moule par genouillère (ALM-TOGGLE-CRUSH)'}
                    </div>
                    <p className="leading-relaxed text-rose-900/95 dark:text-rose-200/95">
                      {isAr
                        ? `البارة L متقدمة أكثر من اللازم (+${controlState.lBarOffsetMm} mm) فأوقف FC_DEVER الفيران Plongeur مبكراً؛ فاصطدم القالب قبل استقامة الركبة FC1 بقوة ميكانيكية عمياء بينما BP03 = 0 Bar لا يراقب فيران الركبة!`
                        : `Barre L trop avancée (+${controlState.lBarOffsetMm} mm) : FC_DEVER a arrêté le Plongeur prématurément ; choc mécanique avant FC1 avec BP03 = 0 Bar !`}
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
                  <span>{isAr ? 'FC1 الركبة' : 'FC1 Genouillère'}</span>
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
                  <span>{isAr ? 'BP03 الضغط' : 'BP03 Pression'}</span>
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
                  <span>
                    {isAr ? 'FC_VER (شمال/سد)' : 'FC_VER (G/Verr.)'}
                  </span>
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
                  <span>
                    {isAr ? 'FC_DEVER (يمين/فتح)' : 'FC_DEVER (D/Ouv.)'}
                  </span>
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
                  <span>{isAr ? 'Clapet الإحكام' : 'Clapet Piloté'}</span>
                  <span className="font-bold">
                    {telemetry.pilotCheckValveLocked
                      ? isAr
                        ? 'محكم (0 رايش)'
                        : 'VERROUILLÉ'
                      : isAr
                        ? 'مفتوح'
                        : 'OUVERT'}
                  </span>
                </div>
                <div
                  className={`rounded-lg px-2 py-1.5 border flex items-center justify-between ${
                    telemetry.fc2PlungerMaxLimit
                      ? 'bg-rose-50 border-rose-500/70 text-rose-900 dark:bg-rose-950/80 dark:border-rose-500 dark:text-rose-200'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-emerald-700 dark:bg-[#0d1420] dark:border-slate-800 dark:text-emerald-300'
                  }`}
                >
                  <span>{isAr ? 'FC2 أمان' : 'FC2 Sécurité'}</span>
                  <span className="font-mono font-bold" dir="ltr">
                    {telemetry.fc2PlungerMaxLimit ? 'ALM-PLONG' : 'SAFE'}
                  </span>
                </div>
              </div>

              <div className="rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800 px-2.5 py-1.5 flex items-center justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-400">
                  {isAr
                    ? 'قوة الغلق الفعلية (Plongeur):'
                    : 'Force de verrouillage (Plongeur) :'}
                </span>
                <span className="font-mono font-bold text-amber-700 dark:text-amber-300" dir="ltr">
                  {telemetry.clampingTonnageT} T / 140 T
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800 rounded-lg p-2">
                  <div className="text-slate-500 dark:text-slate-400 mb-1">
                    {isAr
                      ? 'مداخل PLC (X / FC / BP):'
                      : 'Entrées PLC (X / FC / BP) :'}
                  </div>
                  <div className="font-mono text-emerald-700 dark:text-emerald-300 break-words" dir="ltr">
                    {telemetry.activeInputs.length > 0
                      ? telemetry.activeInputs.join(' · ')
                      : '—'}
                  </div>
                </div>
                <div className="bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800 rounded-lg p-2">
                  <div className="text-slate-500 dark:text-slate-400 mb-1">
                    {isAr
                      ? 'بوبينات الصمامات (YV):'
                      : 'Bobines Électrovannes (YV) :'}
                  </div>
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
              title={
                isAr
                  ? 'ضبط بارة حرف L (سمك القالب وشوط Plongeur)'
                  : 'Réglage Barre en L (Épaisseur Moule & Plongeur)'
              }
              meta={`${controlState.lBarOffsetMm > 0 ? '+' : ''}${controlState.lBarOffsetMm} mm`}
              icon={<Wrench className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />}
            >
              <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                {isAr ? (
                  <>
                    البارة <span className="font-mono font-bold text-amber-700 dark:text-amber-300" dir="ltr">L</span> ثابتة بمشبك <strong className="text-slate-950 dark:text-slate-100">4 براغي</strong> خارج منطقة الخطر، بينما يتحرك القاطعان مع الفيران بشكل معكوس: <span className="text-emerald-700 dark:text-emerald-300 font-semibold">الشمال FC_VER للسد</span> و<span className="text-sky-700 dark:text-sky-300 font-semibold">اليمين FC_DEVER للفتح</span>.
                  </>
                ) : (
                  <>
                    La barre <span className="font-mono font-bold text-amber-700 dark:text-amber-300" dir="ltr">L</span> est fixée par une bride <strong className="text-slate-950 dark:text-slate-100">4 vis</strong> hors zone de danger, tandis que les deux contacts voyagent avec le vérin : <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Gauche FC_VER (fermeture)</span> et <span className="text-sky-700 dark:text-sky-300 font-semibold">Droite FC_DEVER (ouverture)</span>.
                  </>
                )}
              </div>

              <label className="block space-y-1 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 dark:text-slate-300">
                    {isAr
                      ? 'إزاحة بارة حرف L عبر مشبك الـ 4 براغي'
                      : 'Décalage Barre en L (bride 4 vis)'}
                  </span>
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
                      ? ` (-${telemetry.cycleStrokeSavedPct}% ${isAr ? 'شوط' : 'course'})`
                      : ''}
                  </span>
                </div>
                <input
                  type="range"
                  min={-15}
                  max={22}
                  step={1}
                  data-testid="lbar-offset-slider"
                  aria-label={
                    isAr
                      ? 'إزاحة بارة حرف L بالمليمتر'
                      : 'Décalage Barre en L en mm'
                  }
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
                  {isAr ? 'قالب سميك (-10 mm)' : 'Moule épais (-10 mm)'}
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
                  {isAr ? 'ضبط قياسي (0 mm)' : 'Réglage nominal (0 mm)'}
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
                  {isAr ? 'ربح وقت وزيت (+8 mm)' : 'Gain cycle & huile (+8 mm)'}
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
                  {isAr ? 'اختبار خطر الركبة (+18 mm)' : 'Test écrasement (+18 mm)'}
                </button>
              </div>

              {controlState.lBarOffsetMm > 12 && (
                <div
                  data-testid="lbar-danger-hint"
                  className="rounded-lg bg-rose-50 border border-rose-500/50 px-2.5 py-1.5 text-[11px] text-rose-900 dark:bg-rose-950/60 dark:border-rose-500/60 dark:text-rose-200 leading-relaxed"
                >
                  {isAr
                    ? 'تحذير: تجاوز +12 mm يُبقي Plongeur متقدماً عند الفتح؛ عند الضغط على «غلق القالب» ستصطدم الركبة بالقالب قبل FC1 دون حماية BP03!'
                    : 'Attention : au-delà de +12 mm le Plongeur reste partiellement avancé ; à la fermeture la genouillère butera avant FC1 sans protection BP03 !'}
                </div>
              )}

              <div className="rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800/90 p-2.5 space-y-1 text-[11px]">
                <div className="font-bold text-amber-700 dark:text-amber-300">
                  {isAr
                    ? 'القاعدة الذهبية لريغلاج البارة L (3 خطوات أمان):'
                    : 'Règle d’or réglage Barre L (3 étapes sécurité) :'}
                </div>
                <ol className="list-decimal list-inside space-y-0.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                  {isAr ? (
                    <>
                      <li>أرجِع Plongeur للخلف وافرد الركبة يدوياً حتى FC1 مع خلوص 2–5 mm بين القالبين.</li>
                      <li>قدّم Plongeur ببطء حتى يتلامس القالب ويصل BP03 إلى 160 Bar (140T).</li>
                      <li>أرخِ الـ 4 براغي من الخارج وادفع البارة L حتى تلمس FC_VER الشمال ثم أعد الشد.</li>
                    </>
                  ) : (
                    <>
                      <li>Reculez le Plongeur et dépliez la genouillère à FC1 avec 2–5 mm de jeu moule.</li>
                      <li>Avancez lentement le Plongeur jusqu’au contact moule à 160 Bar sur BP03 (140T).</li>
                      <li>Desserrez les 4 vis extérieures, amenez la Barre L au contact de FC_VER puis resserrez.</li>
                    </>
                  )}
                </ol>
              </div>
            </InspectorSection>

            {/* Interactive Bakelite Injection Valves & Mechanical Réglettes Tuning Card */}
            <InspectorSection
              testId="bakelite-injection-tuning-card"
              title={
                isAr
                  ? 'ضبط صمامات الحقن والمساطر (Bakelite)'
                  : 'Réglage Vannes Injection & Réglettes (Bakélite)'
              }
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
                      {isAr
                        ? 'الضغط المعاكس (Contre-pression)'
                        : 'Contre-pression (Soupape)'}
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
                    aria-label="Contre-pression"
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
                      {isAr
                        ? 'سرعة وتدفق الحقن (Débit d’injection)'
                        : 'Débit d’injection (Vitesse Vis)'}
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
                    aria-label="Débit d'injection"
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
                      {isAr
                        ? 'سرعة دوران اللولب (Vitesse Vis)'
                        : 'Vitesse de rotation Vis (YV11)'}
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
                    aria-label="Vitesse Vis"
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
                      {isAr
                        ? 'كامة التعبئة على المسطرة (Cale FC_DOS)'
                        : 'Position Cale Dosage (FC_DOS)'}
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
                    aria-label="Cale FC_DOS"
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

              {bakeliteWarningText && (
                <div
                  role="status"
                  data-testid="bakelite-process-warning"
                  className="rounded-lg bg-amber-50 border border-amber-500/60 px-2.5 py-2 text-[11px] text-amber-950 dark:bg-amber-950/70 dark:border-amber-500/70 dark:text-amber-200 leading-relaxed flex items-start gap-2"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>{bakeliteWarningText}</span>
                </div>
              )}
            </InspectorSection>
          </>
        )}

        {drawerTab === 'SENSORS' && (
          <div data-testid="machine-sensors-panel" className="space-y-3">
            {/* 6 External IP65 Junction Boxes Selector & 3D Camera Zoom */}
            <InspectorSection
              title={
                isAr
                  ? 'صناديق التجميع الخارجية IP65 (Boîtes à borniers)'
                  : 'Boîtes de Jonction IP65 Externes (Borniers)'
              }
              meta={`${MACHINE_JUNCTION_BOXES.length} ${isAr ? 'صناديق' : 'Boîtes'} · ${MACHINE_FIELD_SENSORS.length} XV · ${MACHINE_SOLENOID_CIRCUITS.length} YV · ${MACHINE_POWER_CIRCUITS.length} ${isAr ? 'قدرة' : 'PWR'}`}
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
                  className={`col-span-2 px-2.5 py-2 rounded-xl border text-start transition-colors cursor-pointer ${
                    selectedBoxFilter === 'ALL'
                      ? 'bg-amber-500/15 border-amber-500/60 text-amber-950 dark:bg-amber-500/20 dark:border-amber-400/70 dark:text-amber-100 font-bold'
                      : 'bg-white/80 border-slate-900/[0.08] text-slate-700 hover:bg-white dark:bg-[#0d1420] dark:border-slate-800 dark:text-slate-300 dark:hover:bg-[#172233]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span>
                      {isAr
                        ? 'كل الدوائر: الحساسات والبوبينات والقدرة'
                        : 'Tous Circuits : Capteurs, Bobines & Puissance'}
                    </span>
                    <span className="font-mono text-[10px]" dir="ltr">
                      {MACHINE_FIELD_SENSORS.length} XV · {MACHINE_SOLENOID_CIRCUITS.length} YV · {MACHINE_POWER_CIRCUITS.length} PWR
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr
                      ? `${MACHINE_JUNCTION_BOXES.length} صناديق · حساسات IN/OUT · بوبينات YV (+V/-V) · قدرة 380V و 220V`
                      : `${MACHINE_JUNCTION_BOXES.length} Boîtes · Capteurs IN/OUT · Bobines YV (+V/-V) · Puissance 380V & 220V`}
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
                  const shortCaption = isAr
                    ? box.id === 'JB-01'
                      ? 'مؤخرة الآلة والركبة'
                      : box.id === 'JB-02'
                        ? 'مقدمة الطاولة والحقن'
                        : box.id === 'JB-03'
                          ? 'الهيدروليك وتشحيم XV'
                          : box.id === 'JB-04'
                            ? 'الجانب الخلفي · صوندات K4/K5 وخزان الزيت'
                            : box.id === 'JB-05'
                              ? 'الجانب الخلفي · صفّان YV + تشحيم'
                              : 'الجانب الخلفي · قدرة 380V (U·V·W) + 220V'
                    : box.id === 'JB-01'
                      ? 'Arrière & Genouillère'
                      : box.id === 'JB-02'
                        ? 'Avant Chariot & Injection'
                        : box.id === 'JB-03'
                          ? 'Hydraulique & Graissage XV'
                          : box.id === 'JB-04'
                            ? 'Face Arrière · Sondes K4/K5 & Huile'
                            : box.id === 'JB-05'
                              ? 'Face Arrière · 2 Rangées YV + Lube'
                              : 'Face Arrière · Puissance 380V + 220V';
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
                        className="w-full text-start cursor-pointer"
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
                        <span>
                          {isAr ? `زوم 3D على ${box.id}` : `Zoom 3D ${box.id}`}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Active Box Engineering Spec Banner */}
              {activeBoxSpec && (() => {
                const boxLoc = localizeJunctionBox(activeBoxSpec, locale);
                const boxTarget = JUNCTION_BOX_TO_CABINET[activeBoxSpec.id];
                return (
                  <div
                    data-testid="active-jb-spec-card"
                    className="rounded-xl bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-800 p-2.5 space-y-1.5 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {boxLoc.title}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold bg-slate-900/10 text-slate-800 dark:bg-slate-800 dark:text-amber-300 shrink-0"
                        dir="ltr"
                      >
                        {activeBoxSpec.terminalCount} Bornes
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {boxLoc.subtitle}
                    </p>
                    <div className="text-[10px] font-mono text-sky-700 dark:text-sky-300 break-words" dir="ltr">
                      {activeBoxSpec.trunkCableSpec}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {boxLoc.enclosureSpec}
                    </div>
                    {boxTarget && (onJumpToArmoire || onJumpToCabling) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-900/[0.06] dark:border-slate-800">
                        {onJumpToArmoire && (
                          <button
                            type="button"
                            data-testid={`jb-jump-armoire-${activeBoxSpec.id}`}
                            onClick={() => onJumpToArmoire(boxTarget)}
                            className="h-7 px-2.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[10.5px] font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <GitBranch className="w-3 h-3" />
                            <span>
                              {isAr ? 'تتبّع في الخزانة 3D' : 'Tracer Armoire 3D'}
                            </span>
                          </button>
                        )}
                        {onJumpToCabling && (
                          <button
                            type="button"
                            data-testid={`jb-jump-cabling-${activeBoxSpec.id}`}
                            onClick={() => onJumpToCabling(boxTarget)}
                            className="h-7 px-2.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[10.5px] font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Cable className="w-3 h-3" />
                            <span>
                              {isAr ? 'فتح في محرر الكابلاج' : 'Éditeur Câblage'}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Workshop Reference Photos of Real IP65 DIN Terminal Boxes & Thermal Probes */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
                  {isAr
                    ? 'مرجع صناديق التجميع والـ Borniers الفعلية بالورشة (اضغط للتكبير)'
                    : 'Référence atelier boîtes de jonction & borniers DIN (cliquez pour zoom)'}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {JUNCTION_BOX_REFERENCE_PHOTOS.map((photo) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() =>
                        setLightboxPhoto({
                          title: isAr ? photo.titleArabic : photo.caption,
                          caption: photo.caption,
                          path: photo.path,
                        })
                      }
                      className="rounded-lg overflow-hidden border border-slate-900/[0.1] dark:border-slate-700 bg-white hover:ring-2 hover:ring-sky-500 transition-all cursor-pointer"
                      title={isAr ? photo.titleArabic : photo.caption}
                    >
                      <img
                        src={photo.path}
                        alt={isAr ? photo.titleArabic : photo.caption}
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
                  {isAr
                    ? 'مرجع صوندات الحرارة بالورشة (PT100 خزان الزيت + Wzp-291 القوالب K4/K5)'
                    : 'Référence atelier sondes thermiques (PT100 cuve huile + Wzp-291 moules K4/K5)'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {THERMAL_PROBE_REFERENCE_PHOTOS.map((photo) => (
                    <button
                      key={photo.id}
                      type="button"
                      data-testid={`thermal-ref-${photo.id}`}
                      onClick={() =>
                        setLightboxPhoto({
                          title: isAr ? photo.titleArabic : photo.caption,
                          caption: photo.caption,
                          path: photo.path,
                        })
                      }
                      className="rounded-lg overflow-hidden border border-rose-500/25 dark:border-rose-400/35 bg-white hover:ring-2 hover:ring-rose-500 transition-all cursor-pointer"
                      title={isAr ? photo.titleArabic : photo.caption}
                    >
                      <img
                        src={photo.path}
                        alt={isAr ? photo.titleArabic : photo.caption}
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
                  <span>{isAr ? 'XV IN أسود' : 'XV IN Noir'}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-amber-900 dark:text-yellow-300 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 ring-1 ring-yellow-600/40 inline-block" />
                  <span>{isAr ? 'XV OUT أصفر' : 'XV OUT Jaune'}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 ring-1 ring-red-700/40 inline-block" />
                  <span>{isAr ? 'YV +V أحمر' : 'YV +V Rouge'}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 ring-1 ring-blue-700/40 inline-block" />
                  <span>{isAr ? 'YV -V أزرق' : 'YV -V Bleu'}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-orange-800 dark:text-orange-300 font-semibold" dir="ltr">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
                  <span>380V (U·V·W) · 220V (P1·N)</span>
                </span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  data-testid="sensor-xv-search-input"
                  value={sensorSearchQuery}
                  onChange={(e) => setSensorSearchQuery(e.target.value)}
                  placeholder={
                    isAr
                      ? 'بحث برمز XV أو YV3 أو YV-LUBE أو PWR-M1 أو 380V...'
                      : 'Rechercher XV, YV3, YV-LUBE, PWR-M1 ou 380V...'
                  }
                  className="w-full ps-8 pe-3 py-1.5 rounded-xl text-xs bg-white/90 border border-slate-900/[0.12] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50 dark:bg-[#0d1420] dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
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
                const sensorLoc = localizeFieldSensor(sensor, locale);
                const cabTarget = SENSOR_XV_TO_CABINET[sensor.xvCode];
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
                            {isMoving
                              ? isAr
                                ? 'غورجي مرن متحرك'
                                : 'Gaine souple mobile'
                              : isAr
                                ? 'غورجي 90° ثابت'
                                : 'Gaine 90° fixe'}
                          </span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-neutral-900/90 text-slate-100 border border-slate-700 text-[10px] font-medium">
                            <span
                              className="w-2 h-2 rounded-full shrink-0 ring-1 ring-white/40"
                              style={{ backgroundColor: sensor.conduitMarker.colorHex }}
                            />
                            <span>{sensorLoc.ringColor}</span>
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 leading-snug">
                          {sensorLoc.name}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                          {isAr ? `${sensor.frenchName} · ` : ''}PLC {sensor.plcChannel} ({sensor.contactType})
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
                            {isAr ? 'سلك المدخل (IN)' : 'Fil Entrée (IN)'}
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
                          <span className="truncate">{sensorLoc.wireInColor}</span>
                        </div>
                      </div>

                      <div className="rounded-lg bg-yellow-400/[0.14] border border-yellow-500/45 dark:bg-yellow-500/12 dark:border-yellow-500/40 px-2 py-1.5 space-y-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-yellow-950 dark:text-yellow-200">
                            {isAr ? 'سلك المخرج (OUT)' : 'Fil Sortie (OUT)'}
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
                          <span className="truncate">{sensorLoc.wireOutColor}</span>
                        </div>
                      </div>
                    </div>

                    {/* Physical Conduit Routing Note */}
                    <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-900/[0.06] dark:border-slate-800 pt-1.5">
                      {sensorLoc.routingNote}
                    </div>

                    {cabTarget && (onJumpToArmoire || onJumpToCabling) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-900/[0.06] dark:border-slate-800">
                        {onJumpToArmoire && (
                          <button
                            type="button"
                            data-testid={`machine-xv-jump-armoire-${sensor.xvCode}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpToArmoire(cabTarget);
                            }}
                            className="h-7 px-2.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[10.5px] font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <GitBranch className="w-3 h-3" />
                            <span>
                              {isAr ? 'تتبّع في الخزانة 3D' : 'Tracer Armoire 3D'}
                            </span>
                          </button>
                        )}
                        {onJumpToCabling && (
                          <button
                            type="button"
                            data-testid={`machine-xv-jump-cabling-${sensor.xvCode}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpToCabling(cabTarget);
                            }}
                            className="h-7 px-2.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[10.5px] font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Cable className="w-3 h-3" />
                            <span>
                              {isAr ? 'فتح في محرر الكابلاج' : 'Éditeur Câblage'}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* JB-05 Solenoid Valve Coils (+V Red / -V Blue) */}
              {filteredSolenoids.length > 0 && (
                <div className="space-y-2 pt-1" data-testid="solenoid-yv-list">
                  <div className="flex items-center justify-between px-1 text-[11px] font-bold text-red-700 dark:text-red-300">
                    <span>
                      {isAr
                        ? 'بوبينات الصمامات الكهربائية YV + بوبينة التشحيم (JB-05)'
                        : 'Bobines Électrovannes YV + Graissage (JB-05)'}
                    </span>
                    <span className="font-mono text-[10px]" dir="ltr">
                      {filteredSolenoids.length} YV · +V / -V
                    </span>
                  </div>
                  {filteredSolenoids.map((circuit) => {
                    const liveOn = isSolenoidCircuitLiveActive(circuit, telemetry);
                    const isLube = circuit.mountLocation === 'LUBE_PUMP_INTERNAL';
                    const solLoc = localizeSolenoidCircuit(circuit, locale);
                    const cabTarget = SOLENOID_YV_TO_CABINET[circuit.yvCode];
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
                                  {isAr
                                    ? 'بوبينة داخلية — مضخة التشحيم'
                                    : 'Bobine interne — Graissage'}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-neutral-900/90 text-slate-100 border border-slate-700 text-[10px] font-medium">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0 ring-1 ring-white/40"
                                  style={{ backgroundColor: circuit.conduitMarker.colorHex }}
                                />
                                <span>{solLoc.ringColor}</span>
                              </span>
                            </div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 leading-snug">
                              {solLoc.name}
                            </div>
                            {isAr && (
                              <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400" dir="ltr">
                                {circuit.frenchName}
                              </div>
                            )}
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
                                {isAr ? 'سلك +V (أحمر)' : 'Fil +V (Rouge)'}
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
                              <span className="truncate">{solLoc.plusColor}</span>
                            </div>
                          </div>

                          <div className="rounded-lg bg-blue-500/[0.10] border border-blue-500/35 dark:bg-blue-500/12 dark:border-blue-500/35 px-2 py-1.5 space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-blue-900 dark:text-blue-200">
                                {isAr ? 'سلك -V (أزرق)' : 'Fil -V (Bleu)'}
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
                              <span className="truncate">{solLoc.minusColor}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-900/[0.06] dark:border-slate-800 pt-1.5">
                          {solLoc.routingNote}
                        </div>

                        {cabTarget && (onJumpToArmoire || onJumpToCabling) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-900/[0.06] dark:border-slate-800">
                            {onJumpToArmoire && (
                              <button
                                type="button"
                                data-testid={`machine-yv-jump-armoire-${circuit.yvCode}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onJumpToArmoire(cabTarget);
                                }}
                                className="h-7 px-2.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[10.5px] font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <GitBranch className="w-3 h-3" />
                                <span>
                                  {isAr ? 'تتبّع في الخزانة 3D' : 'Tracer Armoire 3D'}
                                </span>
                              </button>
                            )}
                            {onJumpToCabling && (
                              <button
                                type="button"
                                data-testid={`machine-yv-jump-cabling-${circuit.yvCode}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onJumpToCabling(cabTarget);
                                }}
                                className="h-7 px-2.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[10.5px] font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Cable className="w-3 h-3" />
                                <span>
                                  {isAr ? 'فتح في محرر الكابلاج' : 'Éditeur Câblage'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* JB-06 Machine Power Circuits (380V 3Ph 3-Wire + 220V P1/N) */}
              {filteredPowerCircuits.length > 0 && (
                <div className="space-y-2 pt-1" data-testid="power-circuits-list">
                  <div className="flex items-center justify-between px-1 text-[11px] font-bold text-orange-700 dark:text-orange-300">
                    <span>
                      {isAr
                        ? 'دوائر القدرة الكهربائية 380V ثلاثي الطور و 220V (JB-06)'
                        : 'Circuits Puissance 380V Triphasé & 220V (JB-06)'}
                    </span>
                    <span className="font-mono text-[10px]" dir="ltr">
                      {filteredPowerCircuits.length} PWR
                    </span>
                  </div>
                  {filteredPowerCircuits.map((circuit) => {
                    const liveOn = isPowerCircuitLiveActive(circuit, telemetry);
                    const is380 = circuit.voltage === '380V_3PH';
                    const pwrLoc = localizePowerCircuit(circuit, locale);
                    const cabTarget = POWER_CIRCUIT_TO_CABINET[circuit.circuitId];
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
                                  {isAr ? 'غورجي مرن متحرك' : 'Gaine souple mobile'}
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 leading-snug">
                              {pwrLoc.name}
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
                                <span className="truncate">{pwrLoc.conductorColor(wire)}</span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="text-[10px] text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-900/[0.06] dark:border-slate-800 pt-1.5">
                          {pwrLoc.routingNote}
                        </div>

                        {cabTarget && (onJumpToArmoire || onJumpToCabling) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-900/[0.06] dark:border-slate-800">
                            {onJumpToArmoire && (
                              <button
                                type="button"
                                data-testid={`machine-pwr-jump-armoire-${circuit.circuitId}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onJumpToArmoire(cabTarget);
                                }}
                                className="h-7 px-2.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[10.5px] font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <GitBranch className="w-3 h-3" />
                                <span>
                                  {isAr ? 'تتبّع في الخزانة 3D' : 'Tracer Armoire 3D'}
                                </span>
                              </button>
                            )}
                            {onJumpToCabling && (
                              <button
                                type="button"
                                data-testid={`machine-pwr-jump-cabling-${circuit.circuitId}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onJumpToCabling(cabTarget);
                                }}
                                className="h-7 px-2.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[10.5px] font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Cable className="w-3 h-3" />
                                <span>
                                  {isAr ? 'فتح في محرر الكابلاج' : 'Éditeur Câblage'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {filteredFieldSensors.length === 0 &&
                filteredSolenoids.length === 0 &&
                filteredPowerCircuits.length === 0 && (
                <div className="rounded-xl bg-slate-900/[0.04] dark:bg-[#0d1420] p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  {isAr
                    ? 'لا توجد دائرة أو حساس يطابق البحث الحالي.'
                    : 'Aucun circuit ou capteur trouvé pour cette recherche.'}
                </div>
              )}
            </div>
          </div>
        )}

        {drawerTab === 'PART' && (() => {
          const partLoc = selectedPart ? localizeMachinePart(selectedPart, locale) : null;
          const groupLoc = selectedGroupMeta
            ? localizeMachineGroup(
                selectedGroupMeta.id,
                selectedGroupMeta.arabicTitle,
                selectedGroupMeta.frenchTitle,
                selectedGroupMeta.summary,
                locale,
              )
            : null;
          const partCabinetTarget = selectedPart
            ? MACHINE_PART_TO_CABINET[selectedPart.id]
            : undefined;
          return (
            <>
              {/* Selected Part Engineering Card */}
              {selectedPart && partLoc ? (
                <div className="rounded-[22px] oneui-soft-card p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: selectedPart.accent }}
                        />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {partLoc.title}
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
                      title={
                        isAr
                          ? 'تركيز الكاميرا على هذا المكون'
                          : 'Centrer la caméra sur cet organe'
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-500/12 hover:bg-sky-500/20 border border-sky-500/30 text-[11px] text-sky-700 dark:bg-[#1d2a3d] dark:hover:bg-[#263750] dark:border-slate-700 dark:text-sky-300 shrink-0 cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تركيز' : 'Focus'}</span>
                    </button>
                  </div>

                  {selectedGroupMeta && (
                    <div className="px-2.5 py-1.5 rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0e1520] dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">
                        {isAr ? 'مجموعة الحركة:' : 'Groupe Cinématique:'}
                      </span>
                      <span
                        className="font-mono text-amber-700 dark:text-amber-300 truncate"
                        dir="ltr"
                        title={groupLoc?.title}
                      >
                        {selectedGroupMeta.threeGroupName}
                      </span>
                    </div>
                  )}

                  <div className="space-y-1.5 text-xs">
                    <div className="text-slate-500 dark:text-slate-400 font-semibold">
                      {isAr ? 'المواصفات الميكانيكية' : 'Spécifications mécaniques'}
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{partLoc.spec}</p>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="text-slate-500 dark:text-slate-400 font-semibold">
                      {isAr
                        ? 'الدور في حقن الباكيليت (Thermodur)'
                        : 'Rôle Injection Bakélite (Thermodur)'}
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                      {partLoc.bakeliteRole}
                    </p>
                  </div>

                  <div className="p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 dark:bg-sky-950/35 dark:border-sky-800/50 space-y-1 text-xs">
                    <div className="text-sky-700 dark:text-sky-300 font-semibold">
                      {isAr ? 'الربط الكهربائي والحركي' : 'Liaison Électrique & Cinématique'}
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {partLoc.phase2ReadyNote}
                    </p>
                  </div>

                  {partCabinetTarget && (onJumpToArmoire || onJumpToCabling) && (
                    <div className="flex flex-wrap gap-1.5">
                      {onJumpToArmoire && (
                        <button
                          type="button"
                          data-testid="machine-part-jump-armoire-btn"
                          onClick={() => onJumpToArmoire(partCabinetTarget)}
                          className="flex-1 min-w-[140px] py-1.5 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-[11px] font-bold text-amber-900 dark:bg-amber-500/18 dark:hover:bg-amber-500/28 dark:text-amber-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Cpu className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تتبّع في الخزانة 3D' : 'Tracer dans Armoire 3D'}</span>
                        </button>
                      )}
                      {onJumpToCabling && (
                        <button
                          type="button"
                          data-testid="machine-part-jump-cabling-btn"
                          onClick={() => onJumpToCabling(partCabinetTarget)}
                          className="flex-1 min-w-[140px] py-1.5 px-2.5 rounded-lg bg-emerald-500/14 hover:bg-emerald-500/24 border border-emerald-500/40 text-[11px] font-bold text-emerald-900 dark:bg-emerald-500/18 dark:hover:bg-emerald-500/28 dark:text-emerald-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Cable className="w-3.5 h-3.5" />
                          <span>{isAr ? 'فتح في محرر الكابلاج' : 'Ouvrir Éditeur Câblage'}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {(selectedPart.id === 'field_sensors' ||
                    selectedPart.id === 'plunger_lock_cylinder' ||
                    selectedPart.id === 'toggle_mechanism' ||
                    selectedPart.id === 'injection_reglettes') && (
                    <div
                      data-testid="telemecanique-reference-photos"
                      className="rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0d1420] dark:border-slate-700/80 p-2.5 space-y-2"
                    >
                      <div className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                        {isAr
                          ? 'مرجع قواطع Telemecanique الفعلية بالورشة'
                          : 'Référence Fins de Course Telemecanique Atelier'}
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
                              {isAr ? 'للضغط المباشر (FC1 الركبة)' : 'Appui direct (FC1 Genouillère)'}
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
                              {isAr ? 'للانزلاق (FC2 والمساطر)' : 'Came glissante (FC2 & Règles)'}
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
                        {isAr
                          ? 'مرجع محرك الفيس النجمي ذي الـ 5 مكابس (Moteur à pistons radiaux)'
                          : 'Référence Moteur à Pistons Radiaux 5 Étoiles'}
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
                              {isAr ? '5 أسطوانات شعاعية + موزع خلفي' : '5 cylindres radiaux + distributeur'}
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
                              {isAr
                                ? 'ضغط أحمر · رجوع أزرق · Carter أصفر'
                                : 'Pression rouge · Retour bleu · Carter jaune'}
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
                          <span>
                            {isAr
                              ? 'مقطع الكامة اللامركزية والبييلات والموزع'
                              : 'Coupe Came Excentrique, Bielles & Boisseau'}
                          </span>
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
                      {isAr
                        ? 'فحص محرك الفيس النجمي 3D مستقلاً (المقطع والعزم واختبار Drain)'
                        : 'Studio Moteur Radiaux 3D (Coupe, Couple & Test Drain)'}
                    </button>
                  )}

                  {selectedPart.id === 'barrel_hopper' && onOpenBakeliteScrewView && (
                    <button
                      type="button"
                      data-testid="machine-jump-bakelite-screw"
                      onClick={onOpenBakeliteScrewView}
                      className="w-full py-2 px-3 rounded-lg bg-orange-500/14 hover:bg-orange-500/22 border border-orange-500/45 text-xs font-bold text-orange-900 dark:bg-orange-600/25 dark:hover:bg-orange-600/35 dark:border-orange-400/65 dark:text-orange-100 transition-colors cursor-pointer"
                    >
                      {isAr
                        ? 'فحص لولب الباكيليت والكلابيط 3D مستقلاً (المناطق الثلاث واختبار التآكل)'
                        : 'Studio Vis Bakélite & Clapet 3D (3 Zones & Usure)'}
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
                        {isAr
                          ? 'فتح استوديو المضخة الريشية وقارورة الآزوت 3D (تشريح + N2 + السحب)'
                          : 'Studio Centrale Hydraulique & Accumulateur N2 3D'}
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
                        {isAr
                          ? 'فتح استوديو الموزعات 4/2 و 4/3 والموزع الكبير 3D (تشريح + Tiroir + LEDs)'
                          : 'Studio Distributeurs 4/2 & 4/3 3D (Tiroirs & LEDs)'}
                      </button>
                    )}

                  {selectedPart.id === 'lubrication_unit' && onOpenLubePumpView && (
                    <button
                      type="button"
                      data-testid="machine-jump-lube-pump"
                      onClick={onOpenLubePumpView}
                      className="w-full py-2 px-3 rounded-lg bg-emerald-500/14 hover:bg-emerald-500/22 border border-emerald-500/45 text-xs font-bold text-emerald-900 dark:bg-emerald-600/25 dark:hover:bg-emerald-600/35 dark:border-emerald-400/65 dark:text-emerald-100 transition-colors cursor-pointer"
                    >
                      {isAr
                        ? 'فحص مجسم مضخة التشحيم 3D مستقلاً (مع العلبة الداخلية 83106)'
                        : 'Studio Pompe de Graissage 3D (Boîtier Interne 83106)'}
                    </button>
                  )}

                  {selectedPart.id === 'oil_thermoregulator' && onOpenOilThermoregulatorView && (
                    <button
                      type="button"
                      data-testid="machine-jump-oil-thermo"
                      onClick={onOpenOilThermoregulatorView}
                      className="w-full py-2 px-3 rounded-lg bg-orange-500/14 hover:bg-orange-500/22 border border-orange-500/45 text-xs font-bold text-orange-900 dark:bg-orange-600/25 dark:hover:bg-orange-600/35 dark:border-orange-400/65 dark:text-orange-100 transition-colors cursor-pointer"
                    >
                      {isAr
                        ? 'فتح استوديو مسخن الزيت 380V (العوّامة، الشوديير، السيرپونتان، الخراطيم)'
                        : 'Studio Thermorégulateur Huile 380V (Chaudière & Flexibles)'}
                    </button>
                  )}

                  {selectedPart.maintenancePoints.length > 0 && (
                    <div className="space-y-2 pt-1 border-t border-slate-900/[0.08] dark:border-slate-800">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <Wrench className="w-3.5 h-3.5" />
                        <span>
                          {isAr
                            ? 'نقاط الصيانة (دليل BILLION Feuillet 5–18)'
                            : 'Points de Maintenance (BILLION Feuillet 5–18)'}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {selectedPart.maintenancePoints.map((mp, idx) => (
                          <div
                            key={`${selectedPart.id}-${mp.code}`}
                            className="p-2 rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#0f1622] dark:border-slate-800/90 text-[11px] space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="font-mono font-bold text-amber-700 dark:text-amber-300"
                                dir="ltr"
                              >
                                {isAr ? `نقطة #${mp.code}` : `Point #${mp.code}`}
                              </span>
                              <span className="text-slate-500 dark:text-slate-400">{mp.interval}</span>
                            </div>
                            <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                              {partLoc.maintenancePoints[idx] ?? mp.taskArabic}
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
                    {isAr
                      ? 'انقر على أي كتلة أو حساس أو بوبينة YV في النموذج ثلاثي الأبعاد أو اخترها من تبويب «الأجزاء» لعرض مواصفاتها الهندسية ونقاط الصيانة.'
                      : 'Cliquez sur un organe, capteur ou bobine YV dans la scène 3D ou choisissez-le depuis l’onglet «Organes» pour afficher ses spécifications et points de maintenance.'}
                  </p>
                </InspectorSection>
              )}
            </>
          );
        })()}

        {drawerTab === 'TREE' && (
          <div className="space-y-3">
            {/* Kinematic Group Filter & Interactive Sub-Assembly Tree */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>
                  {isAr
                    ? `هيكل المجموعات المستقلة (${MACHINE_PARTS.length} جزءاً)`
                    : `Arbre Sous-Ensembles (${MACHINE_PARTS.length} pièces)`}
                </span>
              </span>
              {highlightGroup !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setHighlightGroup('ALL')}
                  className="text-[11px] text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                >
                  {isAr ? 'إظهار الكل' : 'Tout afficher'}
                </button>
              )}
            </div>

              {MACHINE_GROUPS.map((group) => {
                const groupParts = MACHINE_PARTS.filter((p) => p.groupId === group.id);
                const isHighlighted = highlightGroup === group.id;
                const groupLoc = localizeMachineGroup(
                  group.id,
                  group.arabicTitle,
                  group.frenchTitle,
                  group.summary,
                  locale,
                );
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
                      className={`w-full px-3 py-2.5 text-start flex items-center justify-between gap-2 border-b border-slate-900/[0.08] dark:border-slate-800/80 transition-colors cursor-pointer ${
                        isHighlighted
                          ? 'bg-sky-500/10 dark:bg-[#1c293d]'
                          : 'bg-slate-900/[0.03] hover:bg-slate-900/[0.06] dark:bg-[#162030] dark:hover:bg-[#1a2638]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {groupLoc.title}
                        </div>
                        <div
                          className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate"
                          dir="ltr"
                        >
                          {group.threeGroupName} · {groupParts.length}{' '}
                          {isAr ? 'أجزاء' : 'pièces'}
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
                        const pLoc = localizeMachinePart(part, locale);
                        return (
                          <button
                            key={part.id}
                            type="button"
                            data-testid={`machine-part-btn-${part.id}`}
                            onClick={() => handleSelectFromTree(part.id)}
                            className={`w-full px-3 py-2 text-start flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              active
                                ? 'bg-amber-500/14 text-amber-950 dark:bg-amber-500/15 dark:text-amber-200'
                                : 'hover:bg-slate-900/[0.04] text-slate-700 dark:hover:bg-[#1a2434] dark:text-slate-300'
                            }`}
                          >
                            <span className="text-xs font-medium truncate">
                              {pLoc.title}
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
        title={
          isAr
            ? 'لوحة التحكم PLC والآلة BILLION H 485/140'
            : 'Pupitre PLC & Presse BILLION H 485/140'
        }
        icon={<Cpu className="w-3.5 h-3.5" />}
        accentClass="text-amber-700 dark:text-amber-300"
        locale={locale}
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
              {liveStatusText}
            </span>
          </>
        }
        alertBanner={undefined}
      >
        {/* Row 1: PLC & Power | Mechanical Simulation Actuators */}
        <div className="grid grid-cols-1 xl:grid-cols-[auto_1fr] gap-2">
          <DockSection
            label={isAr ? 'لوحة PLC والطاقة' : 'Automate & Énergie'}
            icon={<Cpu className="w-3.5 h-3.5" />}
            accentClass="text-amber-700 dark:text-amber-300"
          >
            <div className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5">
              {(
                [
                  { id: 'MANUAL', label: isAr ? 'يدوي' : 'Manuel' },
                  { id: 'SEMI_AUTO', label: isAr ? 'نصف أوتو' : 'Semi-Auto' },
                  { id: 'AUTO', label: isAr ? 'أوتو' : 'Auto' },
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
                    <span>{isAr ? 'إيقاف الدورة' : 'Arrêter Cycle'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تشغيل الدورة' : 'Démarrer Cycle'}</span>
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
              <span>
                {isAr ? 'محرك 18.5kW' : 'Moteur 18.5kW'}{' '}
                {controlState.motorOn ? 'ON' : 'OFF'}
              </span>
            </DockButton>

            <DockButton
              data-testid="machine-heater-btn"
              aria-pressed={controlState.heaterOn}
              variant={controlState.heaterOn ? 'cutaway' : 'default'}
              onClick={handleToggleHeater}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>
                {isAr ? 'سخانات' : 'Chauffe'} {Math.round(telemetry.barrelTempC)}°C
              </span>
            </DockButton>
          </DockSection>

          <DockSection
            label={
              isAr ? 'المحاكاة والتشغيل الميكانيكي' : 'Cinématique & Simulation'
            }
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
                {isAr
                  ? controlState.doorsMode === 'OPEN'
                    ? 'غلق الباب'
                    : 'فتح الباب'
                  : controlState.doorsMode === 'OPEN'
                    ? 'Fermer Porte'
                    : 'Ouvrir Porte'}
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
                {isAr ? 'إغلاق القالب' : 'Fermer Moule'}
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
                {isAr ? 'فتح القالب' : 'Ouvrir Moule'}
              </button>
            </div>

            <DockButton
              data-testid="machine-nozzle-toggle"
              variant={controlState.nozzleTarget === 'ADVANCED' ? 'active' : 'default'}
              onClick={handleNozzleToggle}
            >
              <span>
                {isAr
                  ? controlState.nozzleTarget === 'ADVANCED'
                    ? 'تراجع الفوهة'
                    : 'تقدم الفوهة'
                  : controlState.nozzleTarget === 'ADVANCED'
                    ? 'Reculer Buse'
                    : 'Avancer Buse'}
              </span>
            </DockButton>

            <DockButton
              data-testid="machine-inject-btn"
              variant={controlState.screwTarget === 'INJECTED' ? 'cutaway' : 'default'}
              onClick={handleInject}
            >
              <span>{isAr ? 'حقن (Inject)' : 'Injecter'}</span>
            </DockButton>

            <DockButton
              data-testid="machine-charge-btn"
              variant={controlState.screwTarget === 'CHARGING' ? 'success' : 'default'}
              onClick={handleCharge}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{isAr ? 'تعبئة (Charge)' : 'Dosage'}</span>
            </DockButton>

            <DockButton
              data-testid="machine-eject-toggle"
              variant={controlState.ejectorTarget === 'ADVANCED' ? 'cutaway' : 'default'}
              onClick={handleEjectToggle}
            >
              <span>
                {isAr
                  ? controlState.ejectorTarget === 'ADVANCED'
                    ? 'تراجع القاذف'
                    : 'قذف (Eject)'
                  : controlState.ejectorTarget === 'ADVANCED'
                    ? 'Rentrer Éject.'
                    : 'Éjection'}
              </span>
            </DockButton>

            <DockButton
              data-testid="machine-degassing-btn"
              variant={controlState.degassingPhase !== 'IDLE' ? 'active' : 'default'}
              onClick={handleTriggerDegassing}
            >
              <Wind className="w-3.5 h-3.5" />
              <span>{isAr ? 'تنفيس يدوي' : 'Dégazage'}</span>
            </DockButton>
          </DockSection>
        </div>

        {/* Row 2: Cutaway & Safety | Standardized Camera Rail */}
        <div className="grid grid-cols-1 xl:grid-cols-[auto_1fr] gap-2">
          <DockSection
            label={isAr ? 'المقاطع والأمان' : 'Coupes & Sécurité'}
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
              <span>{isAr ? 'مقطع البريمة' : 'Coupe Fourreau'}</span>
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
                {isAr
                  ? controlState.doorsMode === 'HIDDEN'
                    ? 'إظهار الباب'
                    : 'إخفاء الباب'
                  : controlState.doorsMode === 'HIDDEN'
                    ? 'Afficher Porte'
                    : 'Masquer Porte'}
              </span>
            </DockButton>

            <DockButton
              data-testid="machine-rear-frame-toggle"
              variant={!rearFrameVisible ? 'active' : 'default'}
              aria-pressed={!rearFrameVisible}
              onClick={() => setRearFrameVisible((v) => !v)}
            >
              {!rearFrameVisible ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              <span>
                {isAr
                  ? rearFrameVisible
                    ? 'إخفاء الكادر'
                    : 'إظهار الكادر'
                  : rearFrameVisible
                    ? 'Masquer Carter Ar.'
                    : 'Afficher Carter Ar.'}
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
                {isAr
                  ? showWiringHarness
                    ? 'إخفاء الأسلاك والعلب'
                    : 'إظهار الأسلاك والعلب'
                  : showWiringHarness
                    ? 'Masquer Câbles & JB'
                    : 'Afficher Câbles & JB'}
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
              <span>{isAr ? 'اختبار أمان FC2' : 'Test Sécurité FC2'}</span>
            </DockButton>

            <DockButton
              data-testid="machine-open-manual"
              onClick={() => setManualModalOpen(true)}
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
              <span>{isAr ? 'دليل 5–18' : 'Manuel 5–18'}</span>
            </DockButton>
          </DockSection>

          <DockCameraRail
            locale={locale}
            label={isAr ? 'زوايا الكاميرا' : 'Vues Caméra'}
            accentClass="text-amber-700 dark:text-amber-300"
            options={CAMERA_PRESET_BUTTONS_BI[locale].map((btn) => ({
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
          locale={locale}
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
          dir={isAr ? 'rtl' : 'ltr'}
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
                aria-label={isAr ? 'إغلاق الصورة' : 'Fermer l’image'}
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
