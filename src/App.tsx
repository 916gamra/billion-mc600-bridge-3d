import React, { Suspense, lazy, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Wrench, X } from 'lucide-react';
import {
  CABINET_SCHEMA,
  CabinetWire,
  SignalCategory,
  findComponentById,
  findPin,
  findWireById,
} from './data/cabinetSchema';
import {
  CablingDocument,
  cablingLinkToCabinetWire,
  loadCablingDocumentFromStorage,
  saveCablingDocumentToStorage,
} from './data/cablingDocument';
import {
  CYCLE_PHASES,
  INITIAL_CYCLE_STATE,
  cycleReducer,
  getActiveWireIdsForStep,
  getPrimaryWireIdsForStep,
  traceSignalPath,
} from './state/cycleMachine';
import {
  CabinetSceneController,
  CameraMode,
  CameraPresetId,
  HoverInfo,
  SceneVisualState,
  SelectionTarget,
} from './three/cabinetScene';
import { ControlBar } from './components/ControlBar';
import { InspectorPanel, InspectorTab } from './components/InspectorPanel';
import { CablingPickSlot } from './components/CablingEditorView';
import {
  CablingWorkspaceView,
} from './components/CablingWorkspaceView';
import type { ComponentPinJumpTarget } from './components/CablingComponentAuditTabs';
import { OfflineIndicator } from './components/PWAControls';
import { TopWorkspaceBar, WorkspaceMode } from './components/TopWorkspaceBar';
import { SplashScreen } from './components/SplashScreen';
import { BillionBrandIcon } from './components/BillionBrandIcon';
import { Mc600amLiveIoCheckModal } from './components/Mc600amLiveIoCheckModal';
import { scheduleIdleWorkspacePrefetch, shouldSkipSplash } from './utils/offlinePreload';
import {
  UiTheme,
  applyUiThemeToDocument,
  persistUiTheme,
  resolveInitialUiTheme,
  toggleUiTheme,
} from './utils/uiTheme';
import {
  CameraSensitivitySettings,
  getCameraSensitivity,
  resetCameraSensitivity,
  setCameraSensitivity,
  subscribeCameraSensitivity,
} from './utils/cameraSensitivity';
import {
  getSubAssemblyWipNotice,
  isSubAssemblyWipWorkspace,
} from './utils/workspaceNotice';
import {
  AppLocale,
  LocalePageKey,
  WorkspaceLocalesState,
  getLocaleForWorkspace,
  persistWorkspaceLocales,
  resolveInitialWorkspaceLocales,
  setAllWorkspaceLocales,
  toggleWorkspacePageLocale,
} from './utils/workspaceLocales';
import {
  CabinetTargetRef,
  MachineTargetRef,
} from './data/crossWorkspaceLink';
import {
  CYCLE_PHASE_FR,
  localizeCabinetComponent,
  localizeCabinetPin,
} from './data/cabinetI18n';
import { formatMachineStatusText } from './data/machineI18n';
import { buildMc600amLiveIoSnapshot } from './state/mc600amLiveIo';
import {
  INITIAL_MACHINE_CONTROL_STATE,
  INITIAL_MACHINE_SNAPSHOT,
  MachineControlState,
  MachineKinematicSnapshot,
} from './three/machineKinematics';

const loadMachineView = () => import('./components/MachineView');
const loadLubricationPumpView = () => import('./components/LubricationPumpView');
const loadRadialMotorView = () => import('./components/RadialMotorView');
const loadBakeliteScrewView = () => import('./components/BakeliteScrewView');
const loadHydraulicCentralView = () => import('./components/HydraulicCentralView');
const loadDistributorView = () => import('./components/DistributorView');
const loadOilThermoregulatorView = () => import('./components/OilThermoregulatorView');

const MachineView = lazy(() =>
  loadMachineView().then((m) => ({ default: m.MachineView })),
);
const LubricationPumpView = lazy(() =>
  loadLubricationPumpView().then((m) => ({ default: m.LubricationPumpView })),
);
const RadialMotorView = lazy(() =>
  loadRadialMotorView().then((m) => ({ default: m.RadialMotorView })),
);
const BakeliteScrewView = lazy(() =>
  loadBakeliteScrewView().then((m) => ({ default: m.BakeliteScrewView })),
);
const HydraulicCentralView = lazy(() =>
  loadHydraulicCentralView().then((m) => ({ default: m.HydraulicCentralView })),
);
const DistributorView = lazy(() =>
  loadDistributorView().then((m) => ({ default: m.DistributorView })),
);
const OilThermoregulatorView = lazy(() =>
  loadOilThermoregulatorView().then((m) => ({ default: m.OilThermoregulatorView })),
);

const WorkspaceSuspenseFallback: React.FC<{ locale?: AppLocale }> = ({
  locale = 'ar',
}) => (
  <div className="w-full h-full flex items-center justify-center bg-[#0d1219]">
    <div className="oneui-floating-bar rounded-full px-5 py-3 inline-flex items-center gap-3">
      <BillionBrandIcon size={28} className="w-7 h-7 shrink-0" />
      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
        {locale === 'fr'
          ? 'Chargement de la scène 3D...'
          : 'جارٍ تحضير المشهد ثلاثي الأبعاد...'}
      </span>
    </div>
  </div>
);

interface SearchResultItem {
  key: string;
  label: string;
  sublabel: string;
  target: SelectionTarget;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<CabinetSceneController | null>(null);

  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return !shouldSkipSplash(window.location.search);
  });
  const [webglReady, setWebglReady] = useState(false);
  const [uiTheme, setUiTheme] = useState<UiTheme>(() => resolveInitialUiTheme());
  const [cameraSensitivity, setCameraSensitivityState] =
    useState<CameraSensitivitySettings>(() => getCameraSensitivity());

  useEffect(() => {
    applyUiThemeToDocument(uiTheme);
    persistUiTheme(uiTheme);
  }, [uiTheme]);

  useEffect(() => {
    return subscribeCameraSensitivity((next) => {
      setCameraSensitivityState(next);
    });
  }, []);

  const handleToggleUiTheme = useCallback(() => {
    setUiTheme((prev) => toggleUiTheme(prev));
  }, []);

  const handleChangeCameraSensitivity = useCallback(
    (patch: Partial<CameraSensitivitySettings>) => {
      setCameraSensitivity(patch);
    },
    [],
  );

  const handleResetCameraSensitivity = useCallback(() => {
    resetCameraSensitivity();
  }, []);

  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceMode>('ARMOIRE');
  const [wipNoticeDismissed, setWipNoticeDismissed] = useState(false);
  const [machineInspectorOpen, setMachineInspectorOpen] = useState(false);
  const [lubeInspectorOpen, setLubeInspectorOpen] = useState(false);
  const [radialMotorInspectorOpen, setRadialMotorInspectorOpen] = useState(false);
  const [bakeliteScrewInspectorOpen, setBakeliteScrewInspectorOpen] = useState(false);
  const [hydraulicCentralInspectorOpen, setHydraulicCentralInspectorOpen] = useState(false);
  const [distributorInspectorOpen, setDistributorInspectorOpen] = useState(false);
  const [oilThermoInspectorOpen, setOilThermoInspectorOpen] = useState(false);

  const [cycleState, dispatchCycle] = useReducer(
    cycleReducer,
    INITIAL_CYCLE_STATE,
  );
  const [selection, setSelection] = useState<SelectionTarget>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('INSPECT');
  const [tracedWireIds, setTracedWireIds] = useState<Set<string>>(() => new Set());
  const [activeFaultId, setActiveFaultId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<SignalCategory | 'ALL'>('ALL');
  const [componentFilter, setComponentFilter] = useState<string | null>(null);
  const [showReferenceCabling, setShowReferenceCabling] = useState(true);
  const [cablingDoc, setCablingDoc] = useState<CablingDocument>(() =>
    loadCablingDocumentFromStorage(),
  );
  const [cablingPickSlot, setCablingPickSlot] = useState<CablingPickSlot>(null);
  const [cablingFullscreenTable, setCablingFullscreenTable] = useState(false);
  const [workspaceLocales, setWorkspaceLocales] = useState<WorkspaceLocalesState>(
    () => resolveInitialWorkspaceLocales(),
  );

  useEffect(() => {
    persistWorkspaceLocales(workspaceLocales);
  }, [workspaceLocales]);

  const activeLocale = getLocaleForWorkspace(workspaceLocales, activeWorkspace);
  const armoireLocale = workspaceLocales.armoire;
  const machineLocale = workspaceLocales.machine;
  const cablingLocale = workspaceLocales.cabling;
  const subAssemblyLocale = workspaceLocales.subAssembly;

  const handleTogglePageLocale = useCallback((page: LocalePageKey) => {
    setWorkspaceLocales((prev) => toggleWorkspacePageLocale(prev, page));
  }, []);

  const handleSetAllLocales = useCallback((nextLocale: AppLocale) => {
    setWorkspaceLocales(setAllWorkspaceLocales(nextLocale));
  }, []);

  const [liveIoOpen, setLiveIoOpen] = useState(false);
  const [liveIoSourceMode, setLiveIoSourceMode] = useState<'MACHINE' | 'ARMOIRE'>(
    'ARMOIRE',
  );
  const [machineLiveControl, setMachineLiveControl] =
    useState<MachineControlState>(INITIAL_MACHINE_CONTROL_STATE);
  const [machineLiveSnapshot, setMachineLiveSnapshot] =
    useState<MachineKinematicSnapshot>(INITIAL_MACHINE_SNAPSHOT);
  const [cablingExternalJump, setCablingExternalJump] =
    useState<ComponentPinJumpTarget | null>(null);
  const [machineExternalJump, setMachineExternalJump] = useState<
    (MachineTargetRef & { nonce: number }) | null
  >(null);
  const pendingArmoirePresetRef = useRef<CameraPresetId | null>(null);
  const [pickedPinRequest, setPickedPinRequest] = useState<{
    slot: 'from' | 'to';
    componentId: string;
    pinId: string;
    nonce: number;
  } | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('3D');
  const [showDucts, setShowDucts] = useState(true);
  const [showEmcOverlay, setShowEmcOverlay] = useState(true);
  const [showPinLabels, setShowPinLabels] = useState(true);
  const [vfdCoverOpen, setVfdCoverOpen] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    saveCablingDocumentToStorage(cablingDoc);
  }, [cablingDoc]);

  const customWires = useMemo<CabinetWire[]>(() => {
    const wires: CabinetWire[] = [];
    cablingDoc.links.forEach((link, idx) => {
      const converted = cablingLinkToCabinetWire(link, idx);
      if (converted) wires.push(converted);
    });
    return wires;
  }, [cablingDoc.links]);

  const verifiedCustomWireIds = useMemo(() => {
    const set = new Set<string>();
    for (const link of cablingDoc.links) {
      if (link.verified) {
        set.add(`custom_${link.linkId.toLowerCase()}`);
      }
    }
    return set;
  }, [cablingDoc.links]);

  const effectiveShowReferenceCabling =
    activeWorkspace === 'CABLING_WORKSPACE'
      ? false
      : showReferenceCabling &&
        !(
          cablingDoc.policy.hideReferenceWhenCustomActive &&
          customWires.length > 0
        );

  const handleToggleReferenceCabling = useCallback(() => {
    if (
      showReferenceCabling &&
      cablingDoc.policy.hideReferenceWhenCustomActive &&
      customWires.length > 0
    ) {
      setCablingDoc((prev) => ({
        ...prev,
        policy: { ...prev.policy, hideReferenceWhenCustomActive: false },
      }));
      setShowReferenceCabling(true);
      return;
    }
    setShowReferenceCabling((v) => !v);
  }, [
    showReferenceCabling,
    cablingDoc.policy.hideReferenceWhenCustomActive,
    customWires.length,
  ]);

  const activeStepWireIds = useMemo(
    () => getActiveWireIdsForStep(cycleState.step),
    [cycleState.step],
  );
  const primaryStepWireIds = useMemo(
    () => getPrimaryWireIdsForStep(cycleState.step),
    [cycleState.step],
  );

  const effectiveTracedWireIds = useMemo(() => {
    if (activeWorkspace !== 'CABLING_WORKSPACE') return tracedWireIds;
    const customOnly = new Set<string>();
    tracedWireIds.forEach((id) => {
      if (id.startsWith('custom_')) customOnly.add(id);
    });
    return customOnly;
  }, [activeWorkspace, tracedWireIds]);

  const effectiveActiveStepWireIds = useMemo(() => {
    if (activeWorkspace !== 'CABLING_WORKSPACE') return activeStepWireIds;
    return cycleState.status === 'RUNNING' ? activeStepWireIds : new Set<string>();
  }, [activeWorkspace, activeStepWireIds, cycleState.status]);

  const effectivePrimaryStepWireIds = useMemo(() => {
    if (activeWorkspace !== 'CABLING_WORKSPACE') return primaryStepWireIds;
    return new Set<string>();
  }, [activeWorkspace, primaryStepWireIds]);

  const activeFault = useMemo(
    () => CABINET_SCHEMA.faultScenarios.find((f) => f.id === activeFaultId) ?? null,
    [activeFaultId],
  );

  const customNodes = useMemo(
    () => cablingDoc.nodes ?? [],
    [cablingDoc.nodes],
  );

  const currentCabinetVisualState = useMemo<SceneVisualState>(
    () => ({
      selection,
      tracedWireIds: effectiveTracedWireIds,
      activeStepWireIds: effectiveActiveStepWireIds,
      primaryStepWireIds: effectivePrimaryStepWireIds,
      categoryFilter,
      componentFilter,
      showReferenceCabling: effectiveShowReferenceCabling,
      customWires,
      customNodes,
      verifiedCustomWireIds,
      requireVerificationForSimulation:
        cablingDoc.policy.requireVerificationForSimulation,
      cameraMode,
      showDucts,
      showEmcOverlay,
      showPinLabels,
      vfdCoverOpen,
      simulationRunning: cycleState.status === 'RUNNING',
      psuFaultActive:
        activeWorkspace !== 'CABLING_WORKSPACE' &&
        activeFaultId === 'fault_psu_overload',
    }),
    [
      selection,
      effectiveTracedWireIds,
      effectiveActiveStepWireIds,
      effectivePrimaryStepWireIds,
      categoryFilter,
      componentFilter,
      effectiveShowReferenceCabling,
      customWires,
      customNodes,
      verifiedCustomWireIds,
      cablingDoc.policy.requireVerificationForSimulation,
      cameraMode,
      showDucts,
      showEmcOverlay,
      showPinLabels,
      vfdCoverOpen,
      cycleState.status,
      activeWorkspace,
      activeFaultId,
    ],
  );
  const latestVisualRef = useRef(currentCabinetVisualState);
  latestVisualRef.current = currentCabinetVisualState;

  const pickSlotRef = useRef<CablingPickSlot>(null);
  pickSlotRef.current = cablingPickSlot;
  const activeWorkspaceRef = useRef<WorkspaceMode>(activeWorkspace);
  activeWorkspaceRef.current = activeWorkspace;

  // Build stable callbacks ref so WebGL controller mounts cleanly
  const handleSceneSelect = useCallback((target: SelectionTarget) => {
    if (target?.kind === 'pin' && pickSlotRef.current) {
      const slot = pickSlotRef.current;
      setPickedPinRequest({
        slot,
        componentId: target.componentId,
        pinId: target.pinId,
        nonce: Date.now(),
      });
      setCablingPickSlot(null);
      if (activeWorkspaceRef.current === 'ARMOIRE') {
        setInspectorTab('CABLING');
        setInspectorOpen(true);
      }
      return;
    }
    if (target?.kind === 'node') {
      const memberIds = customWires
        .filter((cw) => cw.nodeId === target.nodeId)
        .map((cw) => cw.id);
      setTracedWireIds(new Set(memberIds));
      setSelection(target);
      return;
    }
    setSelection(target);
    if (target && activeWorkspaceRef.current === 'ARMOIRE') {
      setInspectorTab('INSPECT');
      setInspectorOpen(true);
    }
  }, [customWires]);

  const handleSceneHover = useCallback((info: HoverInfo | null) => {
    setHoverInfo(info);
  }, []);

  const callbacksRef = useRef({
    onSelect: handleSceneSelect,
    onHover: handleSceneHover,
    onWebglError: (msg: string) => setWebglError(msg),
  });
  callbacksRef.current = {
    onSelect: handleSceneSelect,
    onHover: handleSceneHover,
    onWebglError: (msg: string) => setWebglError(msg),
  };

  const isArmoireWebglActive =
    activeWorkspace === 'ARMOIRE' || activeWorkspace === 'CABLING_WORKSPACE';

  // Keep Cabinet Three.js controller alive across ARMOIRE <-> CABLING_WORKSPACE (1 WebGL context, zero teardown)
  useEffect(() => {
    if (!isArmoireWebglActive) {
      setHoverInfo(null);
      return undefined;
    }
    const mountEl = canvasMountRef.current;
    if (!mountEl) return undefined;

    try {
      const controller = new CabinetSceneController(
        mountEl,
        latestVisualRef.current,
        {
          onSelect: (t) => callbacksRef.current.onSelect(t),
          onHover: (info) => callbacksRef.current.onHover(info),
          onWebglError: (msg) => callbacksRef.current.onWebglError(msg),
        },
        CABINET_SCHEMA,
      );
      controllerRef.current = controller;
      setWebglReady(true);

      if (pendingArmoirePresetRef.current) {
        controller.focusPreset(pendingArmoirePresetRef.current);
        pendingArmoirePresetRef.current = null;
      }

      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch {
      setWebglReady(true);
      setWebglError(
        activeLocale === 'fr'
          ? 'Impossible d’initialiser la scène 3D WebGL sur cet appareil.'
          : 'تعذّر تهيئة بيئة العرض ثلاثي الأبعاد WebGL على هذا الجهاز.',
      );
      return undefined;
    }
  }, [isArmoireWebglActive]);

  // Quietly prefetch lazy-loaded secondary 3D workspace bundles during idle browser slices
  useEffect(() => {
    if (showSplash) return undefined;
    return scheduleIdleWorkspacePrefetch([
      loadMachineView,
      loadDistributorView,
      loadHydraulicCentralView,
      loadBakeliteScrewView,
      loadRadialMotorView,
      loadLubricationPumpView,
      loadOilThermoregulatorView,
    ]);
  }, [showSplash]);

  // Push reactive UI state into the Three.js controller without recreating canvas
  useEffect(() => {
    if (!isArmoireWebglActive) return;
    controllerRef.current?.applyState(currentCabinetVisualState);
  }, [isArmoireWebglActive, currentCabinetVisualState]);

  // Auto-advance cycle timer when running
  useEffect(() => {
    if (cycleState.status !== 'RUNNING') return;
    const phase = CYCLE_PHASES[cycleState.step];
    const delayMs = Math.max(1800, Math.round(phase.durationSec * 1000));
    const timer = window.setTimeout(() => {
      dispatchCycle({ type: 'TICK_COMPLETE' });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [cycleState.status, cycleState.step]);

  // Keyboard shortcuts (Armoire workspace only)
  useEffect(() => {
    if (activeWorkspace !== 'ARMOIRE') return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setTracedWireIds(new Set());
        setActiveFaultId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeWorkspace]);

  // Instant search index across components, pins, and wires
  const searchResults = useMemo<SearchResultItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: SearchResultItem[] = [];

    for (const w of CABINET_SCHEMA.wires) {
      if (
        w.label.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q) ||
        w.info.toLowerCase().includes(q)
      ) {
        results.push({
          key: `wire:${w.id}`,
          label: w.label,
          sublabel:
            armoireLocale === 'fr'
              ? `Fil · ${w.voltage}`
              : `سلك · ${w.voltage}`,
          target: { kind: 'wire', wireId: w.id },
        });
      }
    }

    for (const c of CABINET_SCHEMA.components) {
      const cLoc = localizeCabinetComponent(c, armoireLocale);
      if (
        c.name.toLowerCase().includes(q) ||
        c.arabicTitle.toLowerCase().includes(q) ||
        cLoc.title.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      ) {
        results.push({
          key: `comp:${c.id}`,
          label: cLoc.title,
          sublabel: c.name,
          target: { kind: 'component', componentId: c.id },
        });
      }
      for (const p of c.pins) {
        const pLoc = localizeCabinetPin(p, armoireLocale);
        if (
          p.label.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          p.arabicFunction.toLowerCase().includes(q) ||
          pLoc.func.toLowerCase().includes(q) ||
          (p.hazardNote && p.hazardNote.toLowerCase().includes(q))
        ) {
          results.push({
            key: `pin:${c.id}:${p.id}`,
            label: `${p.code} — ${pLoc.func}`,
            sublabel: `${c.id.toUpperCase()} · ${
              p.wiringScope === 'CABINET_PACK'
                ? armoireLocale === 'fr'
                  ? 'Armoire'
                  : 'خزانة'
                : armoireLocale === 'fr'
                  ? 'Machine'
                  : 'آلة'
            }`,
            target: { kind: 'pin', componentId: c.id, pinId: p.id },
          });
        }
      }
    }

    return results.slice(0, 8);
  }, [searchQuery, armoireLocale]);

  const handleTraceCurrent = useCallback(() => {
    if (!selection) return;
    setActiveFaultId(null);
    if (selection.kind === 'node') {
      const memberIds = customWires
        .filter((cw) => cw.nodeId === selection.nodeId)
        .map((cw) => cw.id);
      setTracedWireIds(new Set(memberIds));
      return;
    }
    const traced = traceSignalPath(selection);
    setTracedWireIds(traced);
  }, [selection, customWires]);

  const handleClearTrace = useCallback(() => {
    setTracedWireIds(new Set());
    setActiveFaultId(null);
  }, []);

  const handleActivateFault = useCallback((faultId: string) => {
    const fault = CABINET_SCHEMA.faultScenarios.find((f) => f.id === faultId);
    if (!fault) return;
    setActiveFaultId(fault.id);
    setTracedWireIds(new Set(fault.affectedWires));
    setSelection({ kind: 'component', componentId: fault.affectedComponentId });
    setCategoryFilter('ALL');
  }, []);

  const handleClearFault = useCallback(() => {
    setActiveFaultId(null);
    setTracedWireIds(new Set());
  }, []);

  const handleSelectFromSearch = (item: SearchResultItem) => {
    setActiveFaultId(null);
    setSelection(item.target);
    setInspectorTab('INSPECT');
    setInspectorOpen(true);
    setSearchQuery('');
    if (item.target && item.target.kind !== 'node') {
      setTracedWireIds(traceSignalPath(item.target));
    }
  };

  const activeInspectorOpen =
    activeWorkspace === 'ARMOIRE'
      ? inspectorOpen
      : activeWorkspace === 'CABLING_WORKSPACE'
        ? !cablingFullscreenTable
        : activeWorkspace === 'MACHINE'
          ? machineInspectorOpen
          : activeWorkspace === 'LUBE_PUMP'
            ? lubeInspectorOpen
            : activeWorkspace === 'RADIAL_MOTOR'
              ? radialMotorInspectorOpen
              : activeWorkspace === 'BAKELITE_SCREW'
                ? bakeliteScrewInspectorOpen
                : activeWorkspace === 'HYDRAULIC_CENTRAL'
                  ? hydraulicCentralInspectorOpen
                  : activeWorkspace === 'DISTRIBUTOR'
                    ? distributorInspectorOpen
                    : oilThermoInspectorOpen;

  const handleToggleActiveInspector = useCallback(() => {
    switch (activeWorkspace) {
      case 'ARMOIRE':
        setInspectorOpen((v) => !v);
        break;
      case 'CABLING_WORKSPACE':
        setCablingFullscreenTable((v) => !v);
        break;
      case 'MACHINE':
        setMachineInspectorOpen((v) => !v);
        break;
      case 'LUBE_PUMP':
        setLubeInspectorOpen((v) => !v);
        break;
      case 'RADIAL_MOTOR':
        setRadialMotorInspectorOpen((v) => !v);
        break;
      case 'BAKELITE_SCREW':
        setBakeliteScrewInspectorOpen((v) => !v);
        break;
      case 'HYDRAULIC_CENTRAL':
        setHydraulicCentralInspectorOpen((v) => !v);
        break;
      case 'DISTRIBUTOR':
        setDistributorInspectorOpen((v) => !v);
        break;
      case 'OIL_THERMOREGULATOR':
        setOilThermoInspectorOpen((v) => !v);
        break;
    }
  }, [activeWorkspace]);

  const handleFocusPreset = (preset: CameraPresetId) => {
    controllerRef.current?.focusPreset(preset);
  };

  const handleFocusUnit = useCallback((componentId: string) => {
    controllerRef.current?.focusComponent(componentId);
  }, []);

  const handleMachineTelemetryChange = useCallback(
    (ctrl: MachineControlState, snap: MachineKinematicSnapshot) => {
      setMachineLiveControl(ctrl);
      setMachineLiveSnapshot(snap);
    },
    [],
  );

  const handleOpenLiveIo = useCallback(() => {
    setLiveIoSourceMode(
      activeWorkspaceRef.current === 'MACHINE' ? 'MACHINE' : 'ARMOIRE',
    );
    setLiveIoOpen(true);
  }, []);

  const handleJumpToArmoire = useCallback((target: CabinetTargetRef) => {
    setLiveIoOpen(false);
    setActiveFaultId(null);
    const nextSelection: SelectionTarget = target.pinId
      ? { kind: 'pin', componentId: target.componentId, pinId: target.pinId }
      : target.wireId
        ? { kind: 'wire', wireId: target.wireId }
        : { kind: 'component', componentId: target.componentId };
    setSelection(nextSelection);

    const traced = new Set<string>();
    traceSignalPath(nextSelection).forEach((wid) => traced.add(wid));
    if (target.wireId) traced.add(target.wireId);
    setTracedWireIds(traced);

    setInspectorTab('INSPECT');
    setInspectorOpen(true);
    setActiveWorkspace('ARMOIRE');

    if (controllerRef.current) {
      pendingArmoirePresetRef.current = null;
      controllerRef.current.focusPreset(target.armoirePreset);
    } else {
      pendingArmoirePresetRef.current = target.armoirePreset;
    }
  }, []);

  const handleJumpToArmoireByPinId = useCallback(
    (pinId: string) => {
      const connectedWire = CABINET_SCHEMA.wires.find(
        (w) =>
          (w.from[0] === 'mc600am' && w.from[1] === pinId) ||
          (w.to[0] === 'mc600am' && w.to[1] === pinId),
      );
      handleJumpToArmoire({
        componentId: 'mc600am',
        pinId,
        wireId: connectedWire?.id,
        armoirePreset: 'CONTROL',
      });
    },
    [handleJumpToArmoire],
  );

  const handleJumpToCabling = useCallback((target: CabinetTargetRef) => {
    setLiveIoOpen(false);
    setCablingFullscreenTable(false);
    setActiveWorkspace('CABLING_WORKSPACE');
    setCablingExternalJump({
      componentId: target.componentId,
      pinId: target.pinId,
      nonce: Date.now(),
    });
  }, []);

  const handleJumpToCablingByPinId = useCallback(
    (pinId: string) => {
      handleJumpToCabling({
        componentId: 'mc600am',
        pinId,
        armoirePreset: 'CONTROL',
      });
    },
    [handleJumpToCabling],
  );

  const handleJumpToMachine = useCallback((target: MachineTargetRef) => {
    setLiveIoOpen(false);
    setMachineInspectorOpen(true);
    setMachineExternalJump({ ...target, nonce: Date.now() });
    setActiveWorkspace('MACHINE');
  }, []);

  const liveIoSnapshot = useMemo(
    () =>
      liveIoSourceMode === 'MACHINE'
        ? buildMc600amLiveIoSnapshot({
            mode: 'MACHINE',
            control: machineLiveControl,
            snapshot: machineLiveSnapshot,
          })
        : buildMc600amLiveIoSnapshot({
            mode: 'ARMOIRE',
            step: cycleState.step,
            faultId: activeFaultId,
          }),
    [
      liveIoSourceMode,
      machineLiveControl,
      machineLiveSnapshot,
      cycleState.step,
      activeFaultId,
    ],
  );

  const liveIoModalLocale: AppLocale =
    activeWorkspace === 'MACHINE' ? machineLocale : armoireLocale;
  const machineCycleHint = formatMachineStatusText(
    machineLiveSnapshot,
    machineLiveControl,
    liveIoModalLocale,
  );
  const armoireCycleHint =
    liveIoModalLocale === 'fr'
      ? CYCLE_PHASE_FR[cycleState.step].titleFr
      : CYCLE_PHASES[cycleState.step].titleAr;

  const hoverLabel = useMemo(() => {
    if (!hoverInfo?.target) return null;
    const t = hoverInfo.target;
    if (t.kind === 'node') {
      const node = customNodes.find((n) => n.nodeId === t.nodeId);
      if (!node) return null;
      const memberCnt = customWires.filter((w) => w.nodeId === node.nodeId).length;
      return {
        title:
          armoireLocale === 'fr'
            ? `Nœud ${node.nodeId} · ${node.label}`
            : `عقدة ${node.nodeId} · ${node.label}`,
        subtitle:
          armoireLocale === 'fr'
            ? `${node.voltageClass} · ${memberCnt} branches actives`
            : `${node.voltageClass} · ${memberCnt} فروع متزامنة`,
        color: '#8b5cf6',
      };
    }
    if (t.kind === 'wire') {
      const w =
        findWireById(t.wireId) ?? customWires.find((cw) => cw.id === t.wireId);
      return w ? { title: w.label, subtitle: w.voltage, color: w.color } : null;
    }
    if (t.kind === 'pin') {
      const found = findPin(t.componentId, t.pinId);
      if (!found) return null;
      const pLoc = localizeCabinetPin(found.pin, armoireLocale);
      const cLoc = localizeCabinetComponent(found.component, armoireLocale);
      return {
        title: `${found.pin.code} · ${pLoc.func}`,
        subtitle: `${cLoc.title} · ${found.pin.voltage}`,
        color: found.component.accent,
      };
    }
    const comp = findComponentById(t.componentId);
    if (!comp) return null;
    const cLoc = localizeCabinetComponent(comp, armoireLocale);
    return { title: cLoc.title, subtitle: comp.spec, color: comp.accent };
  }, [hoverInfo, customWires, customNodes, armoireLocale]);

  return (
    <div
      data-testid="armoire-app"
      data-ui-theme={uiTheme}
      data-active-workspace={activeWorkspace}
      data-cycle-step={cycleState.step}
      data-cycle-status={cycleState.status}
      data-camera-mode={cameraMode}
      data-vfd-cover-open={vfdCoverOpen ? 'true' : 'false'}
      data-traced-count={tracedWireIds.size}
      data-component-filter={componentFilter ?? 'ALL'}
      data-reference-cabling={effectiveShowReferenceCabling ? 'true' : 'false'}
      data-custom-links-count={cablingDoc.links.length}
      data-custom-nodes-count={customNodes.length}
      data-active-fault={activeFaultId ?? 'none'}
      data-selection={
        selection
          ? selection.kind === 'wire'
            ? `wire:${selection.wireId}`
            : selection.kind === 'node'
              ? `node:${selection.nodeId}`
              : selection.kind === 'pin'
                ? `pin:${selection.componentId}:${selection.pinId}`
                : `component:${selection.componentId}`
          : 'none'
      }
      className="relative w-screen h-screen overflow-hidden bg-[#0d1219] select-none"
    >
      {/* Active 3D Workspace Viewport (Strictly 1 WebGL context mounted at a time; shared across ARMOIRE & CABLING_WORKSPACE) */}
      {isArmoireWebglActive ? (
        <div
          className={
            activeWorkspace === 'CABLING_WORKSPACE'
              ? `w-full h-full pt-[74px] pb-3 px-3 lg:px-5 2xl:px-6 flex flex-col lg:flex-row gap-3 2xl:gap-4 bg-[#e9eef6] dark:bg-[#080c13] overflow-y-auto lg:overflow-hidden tech-scroll ${
                  cablingFullscreenTable ? 'justify-center' : ''
                }`
              : 'absolute inset-0 w-full h-full'
          }
        >
          <div
            data-testid="armoire-3d-viewport"
            className={
              activeWorkspace === 'CABLING_WORKSPACE'
                ? cablingFullscreenTable
                  ? 'hidden'
                  : 'relative w-full shrink-0 lg:w-[34%] xl:w-[36%] 2xl:w-[37%] h-[260px] sm:h-[320px] lg:h-full rounded-[28px] overflow-hidden border border-slate-900/[0.12] dark:border-white/[0.12] bg-[#070a10] shadow-lg'
                : 'absolute inset-0 w-full h-full'
            }
          >
            <div
              ref={canvasMountRef}
              data-testid="cabinet-canvas-container"
              className="w-full h-full"
            />

            {activeWorkspace === 'CABLING_WORKSPACE' && cablingPickSlot && (
              <div className="absolute top-3 inset-x-3 z-20 pointer-events-none flex justify-center">
                <div
                  dir={cablingLocale === 'ar' ? 'rtl' : 'ltr'}
                  className="px-3.5 py-1.5 rounded-full bg-amber-400 text-slate-950 text-xs font-bold shadow-lg"
                >
                  {cablingLocale === 'ar'
                    ? cablingPickSlot === 'from'
                      ? 'انقر على البرغي المصدر (From) في الخزانة 3D'
                      : 'انقر على البرغي الوجهة (To) في الخزانة 3D'
                    : cablingPickSlot === 'from'
                      ? 'Cliquez sur la borne Source (From) dans l’armoire 3D'
                      : 'Cliquez sur la borne Cible (To) dans l’armoire 3D'}
                </div>
              </div>
            )}

            {webglError && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d1219] p-6">
                <div className="max-w-md p-6 rounded-xl bg-[#131b26] border border-slate-700 text-center space-y-2">
                  <h2 className="text-base font-bold text-amber-300">
                    {activeLocale === 'fr'
                      ? 'Impossible d’initialiser la scène 3D'
                      : 'تعذّر تشغيل المشهد ثلاثي الأبعاد'}
                  </h2>
                  <p className="text-sm text-slate-300">{webglError}</p>
                </div>
              </div>
            )}
          </div>

          {activeWorkspace === 'CABLING_WORKSPACE' && (
            <CablingWorkspaceView
              locale={cablingLocale}
              document={cablingDoc}
              onDocumentChange={setCablingDoc}
              fullscreenTable={cablingFullscreenTable}
              onToggleFullscreenTable={() =>
                setCablingFullscreenTable((v) => !v)
              }
              simulationRunning={cycleState.status === 'RUNNING'}
              onToggleSimulation={() =>
                dispatchCycle({
                  type: cycleState.status === 'RUNNING' ? 'PAUSE' : 'PLAY',
                })
              }
              pickSlotMode={cablingPickSlot}
              onPickSlotModeChange={setCablingPickSlot}
              pickedPinRequest={pickedPinRequest}
              externalJumpTarget={cablingExternalJump}
              onJumpToMachine={handleJumpToMachine}
              onFocusWireIn3D={(link) => {
                setCablingFullscreenTable(false);
                setSelection({
                  kind: 'wire',
                  wireId: `custom_${link.linkId.toLowerCase()}`,
                });
                handleFocusUnit(link.to.component);
              }}
              onFocusNodeIn3D={(nodeId) => {
                setCablingFullscreenTable(false);
                const node = customNodes.find((n) => n.nodeId === nodeId);
                const memberWireIds = customWires
                  .filter((cw) => cw.nodeId === nodeId)
                  .map((cw) => cw.id);
                setTracedWireIds(new Set(memberWireIds));
                setSelection({ kind: 'node', nodeId });
                if (node) {
                  handleFocusUnit(node.anchor.component);
                }
              }}
              onFocusComponent={(compId) => {
                setCablingFullscreenTable(false);
                setSelection({ kind: 'component', componentId: compId });
                handleFocusUnit(compId);
              }}
              onFocusPreset={(preset) => {
                setCablingFullscreenTable(false);
                handleFocusPreset(preset);
              }}
            />
          )}
        </div>
      ) : (
        <Suspense fallback={<WorkspaceSuspenseFallback locale={activeLocale} />}>
          {activeWorkspace === 'MACHINE' ? (
            <div className="absolute inset-0 w-full h-full">
              <MachineView
                locale={machineLocale}
                inspectorOpen={machineInspectorOpen}
                onInspectorOpenChange={setMachineInspectorOpen}
                externalJumpTarget={machineExternalJump}
                onTelemetryChange={handleMachineTelemetryChange}
                onJumpToArmoire={handleJumpToArmoire}
                onJumpToCabling={handleJumpToCabling}
                onOpenLiveIo={() => {
                  setLiveIoSourceMode('MACHINE');
                  setLiveIoOpen(true);
                }}
                onOpenLubePumpView={() => setActiveWorkspace('LUBE_PUMP')}
                onOpenRadialMotorView={() => setActiveWorkspace('RADIAL_MOTOR')}
                onOpenBakeliteScrewView={() => setActiveWorkspace('BAKELITE_SCREW')}
                onOpenHydraulicCentralView={() => setActiveWorkspace('HYDRAULIC_CENTRAL')}
                onOpenDistributorView={() => setActiveWorkspace('DISTRIBUTOR')}
                onOpenOilThermoregulatorView={() => setActiveWorkspace('OIL_THERMOREGULATOR')}
              />
            </div>
          ) : activeWorkspace === 'LUBE_PUMP' ? (
            <div className="absolute inset-0 w-full h-full">
              <LubricationPumpView
                inspectorOpen={lubeInspectorOpen}
                onInspectorOpenChange={setLubeInspectorOpen}
              />
            </div>
          ) : activeWorkspace === 'RADIAL_MOTOR' ? (
            <div className="absolute inset-0 w-full h-full">
              <RadialMotorView
                inspectorOpen={radialMotorInspectorOpen}
                onInspectorOpenChange={setRadialMotorInspectorOpen}
              />
            </div>
          ) : activeWorkspace === 'BAKELITE_SCREW' ? (
            <div className="absolute inset-0 w-full h-full">
              <BakeliteScrewView
                inspectorOpen={bakeliteScrewInspectorOpen}
                onInspectorOpenChange={setBakeliteScrewInspectorOpen}
              />
            </div>
          ) : activeWorkspace === 'HYDRAULIC_CENTRAL' ? (
            <div className="absolute inset-0 w-full h-full">
              <HydraulicCentralView
                inspectorOpen={hydraulicCentralInspectorOpen}
                onInspectorOpenChange={setHydraulicCentralInspectorOpen}
              />
            </div>
          ) : activeWorkspace === 'DISTRIBUTOR' ? (
            <div className="absolute inset-0 w-full h-full">
              <DistributorView
                inspectorOpen={distributorInspectorOpen}
                onInspectorOpenChange={setDistributorInspectorOpen}
              />
            </div>
          ) : (
            <div className="absolute inset-0 w-full h-full">
              <OilThermoregulatorView
                inspectorOpen={oilThermoInspectorOpen}
                onInspectorOpenChange={setOilThermoInspectorOpen}
              />
            </div>
          )}
        </Suspense>
      )}

      {/* Floating Samsung One UI 8 Capsule Top Navigation Bar */}
      <TopWorkspaceBar
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={setActiveWorkspace}
        uiTheme={uiTheme}
        onToggleTheme={handleToggleUiTheme}
        inspectorOpen={activeInspectorOpen}
        onToggleInspector={handleToggleActiveInspector}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        searchResults={searchResults.map(({ key, label, sublabel }) => ({
          key,
          label,
          sublabel,
        }))}
        onSelectSearchItem={(key) => {
          const found = searchResults.find((r) => r.key === key);
          if (found) handleSelectFromSearch(found);
        }}
        activeFaultCode={activeFault?.code ?? null}
        onClearFault={handleClearFault}
        tracedCount={tracedWireIds.size}
        onClearTrace={handleClearTrace}
        cameraSensitivity={cameraSensitivity}
        onChangeCameraSensitivity={handleChangeCameraSensitivity}
        onResetCameraSensitivity={handleResetCameraSensitivity}
        activeLocale={activeLocale}
        workspaceLocales={workspaceLocales}
        onTogglePageLocale={handleTogglePageLocale}
        onSetAllLocales={handleSetAllLocales}
        onOpenLiveIo={handleOpenLiveIo}
      />

      {/* Work-in-Progress Notice Capsule — strictly for the 6 Sub-Assembly Tabs only */}
      {isSubAssemblyWipWorkspace(activeWorkspace) && !wipNoticeDismissed && (() => {
        const subWipNotice = getSubAssemblyWipNotice(subAssemblyLocale);
        return (
          <div
            role="status"
            aria-live="polite"
            dir={subAssemblyLocale === 'ar' ? 'rtl' : 'ltr'}
            data-testid="sub-assembly-wip-banner"
            data-workspace={activeWorkspace}
            className="fixed top-[74px] inset-x-3 lg:inset-x-5 z-20 pointer-events-none flex justify-center"
          >
            <div className="pointer-events-auto w-full max-w-[760px] rounded-[24px] md:rounded-full px-3.5 py-2 flex items-center justify-between gap-3 bg-white/95 dark:bg-[#17202c]/95 border border-amber-500/40 dark:border-amber-400/35 shadow-[0_12px_30px_-10px_rgba(15,23,42,0.32)]">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:bg-amber-400/15 dark:border-amber-400/35 dark:text-amber-300 inline-flex items-center justify-center shrink-0">
                  <Wrench className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                  <span className="inline-flex w-fit items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-800 dark:bg-amber-400/18 dark:text-amber-200 shrink-0">
                    {subWipNotice.badge}
                  </span>
                  <p className="text-[11px] sm:text-xs font-medium text-slate-800 dark:text-slate-200 leading-snug">
                    {subWipNotice.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="sub-assembly-wip-dismiss"
                aria-label={subWipNotice.dismissAriaLabel}
                onClick={() => setWipNoticeDismissed(true)}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-900/[0.08] dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* Non-intrusive Offline Mode Indicator */}
      <OfflineIndicator locale={activeLocale} />

      {/* Hover Readout shared across Armoire & Cabling Workspace 3D */}
      {isArmoireWebglActive &&
        !(activeWorkspace === 'CABLING_WORKSPACE' && cablingFullscreenTable) &&
        hoverInfo &&
        hoverLabel && (
          <div
            className="fixed z-30 pointer-events-none px-3 py-1.5 rounded-xl oneui-floating-bar max-w-[260px]"
            style={{
              left: Math.min(hoverInfo.screenX + 14, window.innerWidth - 270),
              top: Math.max(82, hoverInfo.screenY - 46),
            }}
          >
            <div className="flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: hoverLabel.color }}
              />
              <span
                className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate font-mono"
                dir="ltr"
              >
                {hoverLabel.title}
              </span>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
              {hoverLabel.subtitle}
            </div>
          </div>
        )}

      {/* Armoire-Specific Inspector & Bottom Control Dock */}
      {activeWorkspace === 'ARMOIRE' && (
        <>

          <InspectorPanel
            open={inspectorOpen}
            locale={armoireLocale}
            activeTab={inspectorTab}
            selection={selection}
            tracedWireIds={tracedWireIds}
            activeFaultId={activeFaultId}
            currentStep={cycleState.step}
            cablingDoc={cablingDoc}
            customWires={customWires}
            showReferenceCabling={effectiveShowReferenceCabling}
            pickSlotMode={cablingPickSlot}
            pickedPinRequest={pickedPinRequest}
            onTabChange={setInspectorTab}
            onClose={() => {
              setCablingPickSlot(null);
              setInspectorOpen(false);
            }}
            onSelect={(t) => setSelection(t)}
            onFocusUnit={handleFocusUnit}
            onTraceCurrent={handleTraceCurrent}
            onClearTrace={handleClearTrace}
            onActivateFault={handleActivateFault}
            onClearFault={handleClearFault}
            onJumpToStep={(s) => dispatchCycle({ type: 'JUMP_STEP', step: s })}
            onCablingDocChange={setCablingDoc}
            onToggleReferenceCabling={handleToggleReferenceCabling}
            onPickSlotModeChange={setCablingPickSlot}
            onFocusRelays={() => handleFocusPreset('K_RELAYS')}
            onOpenCablingWorkspace={() => {
              setInspectorOpen(false);
              setActiveWorkspace('CABLING_WORKSPACE');
            }}
            onOpenLiveIo={() => {
              setLiveIoSourceMode('ARMOIRE');
              setLiveIoOpen(true);
            }}
            onJumpToMachine={handleJumpToMachine}
          />

          <ControlBar
            collapsed={dockCollapsed}
            inspectorOpen={inspectorOpen}
            locale={armoireLocale}
            onToggleCollapsed={() => setDockCollapsed((v) => !v)}
            simulationStatus={cycleState.status}
            currentStep={cycleState.step}
            cameraMode={cameraMode}
            showDucts={showDucts}
            showEmcOverlay={showEmcOverlay}
            showPinLabels={showPinLabels}
            vfdCoverOpen={vfdCoverOpen}
            showReferenceCabling={effectiveShowReferenceCabling}
            categoryFilter={categoryFilter}
            componentFilter={componentFilter}
            onPlayPause={() =>
              dispatchCycle({
                type: cycleState.status === 'RUNNING' ? 'PAUSE' : 'PLAY',
              })
            }
            onStepPrev={() => dispatchCycle({ type: 'STEP_PREV' })}
            onStepNext={() => dispatchCycle({ type: 'STEP_NEXT' })}
            onJumpStep={(s) => dispatchCycle({ type: 'JUMP_STEP', step: s })}
            onResetCycle={() => {
              dispatchCycle({ type: 'RESET' });
              setTracedWireIds(new Set());
              setActiveFaultId(null);
            }}
            onCameraModeChange={(m) => setCameraMode(m)}
            onToggleDucts={() => setShowDucts((v) => !v)}
            onToggleEmcOverlay={() => setShowEmcOverlay((v) => !v)}
            onTogglePinLabels={() => setShowPinLabels((v) => !v)}
            onToggleVfdCover={() => setVfdCoverOpen((v) => !v)}
            onToggleReferenceCabling={handleToggleReferenceCabling}
            onCategoryFilterChange={(c) => setCategoryFilter(c)}
            onComponentFilterChange={(cid) => setComponentFilter(cid)}
            onFocusPreset={handleFocusPreset}
          />
        </>
      )}

      {/* Live PORCHESON MC600AM Input/Output Check Diagnostic Matrix */}
      <Mc600amLiveIoCheckModal
        open={liveIoOpen}
        onClose={() => setLiveIoOpen(false)}
        locale={liveIoModalLocale}
        snapshot={liveIoSnapshot}
        sourceMode={liveIoSourceMode}
        onChangeSourceMode={setLiveIoSourceMode}
        machineCycleHint={machineCycleHint}
        armoireCycleHint={armoireCycleHint}
        onJumpToArmoire={handleJumpToArmoireByPinId}
        onJumpToCabling={handleJumpToCablingByPinId}
        onJumpToMachine={handleJumpToMachine}
      />

      {/* Executive Launch Splash Screen (skippable via ?autostart=1) */}
      {showSplash && (
        <SplashScreen
          webglReady={webglReady}
          onEnter={() => setShowSplash(false)}
        />
      )}
    </div>
  );
}
