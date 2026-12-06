import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cog,
  Cpu,
  Disc3,
  Droplets,
  Flame,
  Gauge,
  GitBranch,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react';
import {
  CABINET_SCHEMA,
  SignalCategory,
  findComponentById,
  findPin,
  findWireById,
} from './data/cabinetSchema';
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
import { MachineView } from './components/MachineView';
import { LubricationPumpView } from './components/LubricationPumpView';
import { RadialMotorView } from './components/RadialMotorView';
import { BakeliteScrewView } from './components/BakeliteScrewView';
import { HydraulicCentralView } from './components/HydraulicCentralView';
import { DistributorView } from './components/DistributorView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';

type WorkspaceMode =
  | 'ARMOIRE'
  | 'MACHINE'
  | 'LUBE_PUMP'
  | 'RADIAL_MOTOR'
  | 'BAKELITE_SCREW'
  | 'HYDRAULIC_CENTRAL'
  | 'DISTRIBUTOR';

interface SearchResultItem {
  key: string;
  label: string;
  sublabel: string;
  target: SelectionTarget;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<CabinetSceneController | null>(null);

  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceMode>('ARMOIRE');
  const [machineInspectorOpen, setMachineInspectorOpen] = useState(false);
  const [lubeInspectorOpen, setLubeInspectorOpen] = useState(false);
  const [radialMotorInspectorOpen, setRadialMotorInspectorOpen] = useState(false);
  const [bakeliteScrewInspectorOpen, setBakeliteScrewInspectorOpen] = useState(false);
  const [hydraulicCentralInspectorOpen, setHydraulicCentralInspectorOpen] = useState(false);
  const [distributorInspectorOpen, setDistributorInspectorOpen] = useState(false);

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
  const [cameraMode, setCameraMode] = useState<CameraMode>('3D');
  const [showDucts, setShowDucts] = useState(true);
  const [showEmcOverlay, setShowEmcOverlay] = useState(true);
  const [showPinLabels, setShowPinLabels] = useState(true);
  const [vfdCoverOpen, setVfdCoverOpen] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const activeStepWireIds = useMemo(
    () => getActiveWireIdsForStep(cycleState.step),
    [cycleState.step],
  );
  const primaryStepWireIds = useMemo(
    () => getPrimaryWireIdsForStep(cycleState.step),
    [cycleState.step],
  );

  const activeFault = useMemo(
    () => CABINET_SCHEMA.faultScenarios.find((f) => f.id === activeFaultId) ?? null,
    [activeFaultId],
  );

  const currentCabinetVisualState = useMemo<SceneVisualState>(
    () => ({
      selection,
      tracedWireIds,
      activeStepWireIds,
      primaryStepWireIds,
      categoryFilter,
      cameraMode,
      showDucts,
      showEmcOverlay,
      showPinLabels,
      vfdCoverOpen,
      simulationRunning: cycleState.status === 'RUNNING',
      psuFaultActive: activeFaultId === 'fault_psu_overload',
    }),
    [
      selection,
      tracedWireIds,
      activeStepWireIds,
      primaryStepWireIds,
      categoryFilter,
      cameraMode,
      showDucts,
      showEmcOverlay,
      showPinLabels,
      vfdCoverOpen,
      cycleState.status,
      activeFaultId,
    ],
  );
  const latestVisualRef = useRef(currentCabinetVisualState);
  latestVisualRef.current = currentCabinetVisualState;

  // Build stable callbacks ref so WebGL controller mounts cleanly
  const handleSceneSelect = useCallback((target: SelectionTarget) => {
    setSelection(target);
    if (target) {
      setInspectorTab('INSPECT');
      setInspectorOpen(true);
    }
  }, []);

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

  // Mount Cabinet Three.js controller ONLY when ARMOIRE tab is active (1 WebGL context at a time)
  useEffect(() => {
    if (activeWorkspace !== 'ARMOIRE') {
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

      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch {
      setWebglError('تعذّر تهيئة بيئة العرض ثلاثي الأبعاد WebGL على هذا الجهاز.');
      return undefined;
    }
  }, [activeWorkspace]);

  // Push reactive UI state into the Three.js controller without recreating canvas
  useEffect(() => {
    if (activeWorkspace !== 'ARMOIRE') return;
    controllerRef.current?.applyState(currentCabinetVisualState);
  }, [activeWorkspace, currentCabinetVisualState]);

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
        setSearchFocused(false);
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
          sublabel: `سلك · ${w.voltage}`,
          target: { kind: 'wire', wireId: w.id },
        });
      }
    }

    for (const c of CABINET_SCHEMA.components) {
      if (
        c.name.toLowerCase().includes(q) ||
        c.arabicTitle.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      ) {
        results.push({
          key: `comp:${c.id}`,
          label: c.arabicTitle,
          sublabel: c.name,
          target: { kind: 'component', componentId: c.id },
        });
      }
      for (const p of c.pins) {
        if (
          p.label.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          p.arabicFunction.toLowerCase().includes(q) ||
          (p.hazardNote && p.hazardNote.toLowerCase().includes(q))
        ) {
          results.push({
            key: `pin:${c.id}:${p.id}`,
            label: `${p.code} — ${p.arabicFunction}`,
            sublabel: `${c.id.toUpperCase()} · ${p.wiringScope === 'CABINET_PACK' ? 'خزانة' : 'آلة'}`,
            target: { kind: 'pin', componentId: c.id, pinId: p.id },
          });
        }
      }
    }

    return results.slice(0, 8);
  }, [searchQuery]);

  const handleTraceCurrent = useCallback(() => {
    if (!selection) return;
    setActiveFaultId(null);
    const traced = traceSignalPath(selection);
    setTracedWireIds(traced);
  }, [selection]);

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
    setSearchFocused(false);
    if (item.target) {
      setTracedWireIds(traceSignalPath(item.target));
    }
  };

  const handleFocusPreset = (preset: CameraPresetId) => {
    controllerRef.current?.focusPreset(preset);
  };

  const handleFocusUnit = useCallback((componentId: string) => {
    controllerRef.current?.focusComponent(componentId);
  }, []);

  const hoverLabel = useMemo(() => {
    if (!hoverInfo?.target) return null;
    const t = hoverInfo.target;
    if (t.kind === 'wire') {
      const w = findWireById(t.wireId);
      return w ? { title: w.label, subtitle: w.voltage, color: w.color } : null;
    }
    if (t.kind === 'pin') {
      const found = findPin(t.componentId, t.pinId);
      return found
        ? {
            title: `${found.pin.code} · ${found.pin.arabicFunction}`,
            subtitle: `${found.component.arabicTitle} · ${found.pin.voltage}`,
            color: found.component.accent,
          }
        : null;
    }
    const comp = findComponentById(t.componentId);
    return comp
      ? { title: comp.arabicTitle, subtitle: comp.spec, color: comp.accent }
      : null;
  }, [hoverInfo]);

  return (
    <div
      data-testid="armoire-app"
      data-active-workspace={activeWorkspace}
      data-cycle-step={cycleState.step}
      data-cycle-status={cycleState.status}
      data-camera-mode={cameraMode}
      data-vfd-cover-open={vfdCoverOpen ? 'true' : 'false'}
      data-traced-count={tracedWireIds.size}
      data-active-fault={activeFaultId ?? 'none'}
      data-selection={
        selection
          ? selection.kind === 'wire'
            ? `wire:${selection.wireId}`
            : selection.kind === 'pin'
              ? `pin:${selection.componentId}:${selection.pinId}`
              : `component:${selection.componentId}`
          : 'none'
      }
      className="relative w-screen h-screen overflow-hidden bg-[#0d1219] select-none"
    >
      {/* Active 3D Workspace Viewport (Strictly 1 WebGL context mounted at a time) */}
      {activeWorkspace === 'ARMOIRE' ? (
        <>
          <div
            ref={canvasMountRef}
            data-testid="cabinet-canvas-container"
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
        </>
      ) : activeWorkspace === 'MACHINE' ? (
        <div className="absolute inset-0 w-full h-full">
          <MachineView
            inspectorOpen={machineInspectorOpen}
            onInspectorOpenChange={setMachineInspectorOpen}
            onOpenLubePumpView={() => setActiveWorkspace('LUBE_PUMP')}
            onOpenRadialMotorView={() => setActiveWorkspace('RADIAL_MOTOR')}
            onOpenBakeliteScrewView={() => setActiveWorkspace('BAKELITE_SCREW')}
            onOpenHydraulicCentralView={() => setActiveWorkspace('HYDRAULIC_CENTRAL')}
            onOpenDistributorView={() => setActiveWorkspace('DISTRIBUTOR')}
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
      ) : (
        <div className="absolute inset-0 w-full h-full">
          <DistributorView
            inspectorOpen={distributorInspectorOpen}
            onInspectorOpenChange={setDistributorInspectorOpen}
          />
        </div>
      )}

      {/* Minimal Top Bar (Single Row, Non-Obstructive, Clean Workspace Switcher) */}
      <header className="fixed top-0 inset-x-0 z-20 h-14 px-3 flex items-center justify-between gap-2 bg-[#0d1219]/95 border-b border-slate-800/85">
        {/* Zone 1: Brand + Primary Workspace Tabs (Armoire 3D vs Machine 3D) */}
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <h1
            className="text-sm md:text-base font-bold text-slate-100 whitespace-nowrap shrink-0 font-mono"
            dir="ltr"
          >
            BILLION H 485/140
          </h1>

          <nav
            aria-label="التبديل بين مساحات العمل ثلاثية الأبعاد"
            className="inline-flex items-center rounded-lg bg-[#141c28] border border-slate-700/85 p-0.5 shrink-0"
          >
            <button
              type="button"
              data-testid="workspace-tab-armoire"
              aria-pressed={activeWorkspace === 'ARMOIRE'}
              onClick={() => setActiveWorkspace('ARMOIRE')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'ARMOIRE'
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/60'
                  : 'text-slate-300 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>الخزانة 3D</span>
            </button>
            <button
              type="button"
              data-testid="workspace-tab-machine"
              aria-pressed={activeWorkspace === 'MACHINE'}
              onClick={() => setActiveWorkspace('MACHINE')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'MACHINE'
                  ? 'bg-red-600/25 text-red-200 border border-red-400/60'
                  : 'text-slate-300 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Cog className="w-3.5 h-3.5" />
              <span>الآلة 3D</span>
            </button>
            <button
              type="button"
              data-testid="workspace-tab-lube-pump"
              aria-pressed={activeWorkspace === 'LUBE_PUMP'}
              onClick={() => setActiveWorkspace('LUBE_PUMP')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'LUBE_PUMP'
                  ? 'bg-emerald-600/25 text-emerald-200 border border-emerald-400/60'
                  : 'text-slate-300 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Droplets className="w-3.5 h-3.5" />
              <span>مضخة التشحيم</span>
            </button>
            <button
              type="button"
              data-testid="workspace-tab-radial-motor"
              aria-pressed={activeWorkspace === 'RADIAL_MOTOR'}
              onClick={() => setActiveWorkspace('RADIAL_MOTOR')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'RADIAL_MOTOR'
                  ? 'bg-sky-600/25 text-sky-200 border border-sky-400/60'
                  : 'text-slate-300 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Disc3 className="w-3.5 h-3.5" />
              <span>محرك الفيس</span>
            </button>
            <button
              type="button"
              data-testid="workspace-tab-bakelite-screw"
              aria-pressed={activeWorkspace === 'BAKELITE_SCREW'}
              onClick={() => setActiveWorkspace('BAKELITE_SCREW')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'BAKELITE_SCREW'
                  ? 'bg-orange-600/25 text-orange-200 border border-orange-400/65'
                  : 'text-slate-300 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>لولب الحقن</span>
            </button>
            <button
              type="button"
              data-testid="workspace-tab-hydraulic-central"
              aria-pressed={activeWorkspace === 'HYDRAULIC_CENTRAL'}
              onClick={() => setActiveWorkspace('HYDRAULIC_CENTRAL')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'HYDRAULIC_CENTRAL'
                  ? 'bg-blue-600/25 text-blue-200 border border-blue-400/65'
                  : 'text-slate-300 hover:text-slate-100 border border-transparent'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" />
              <span>المضخة والآزوت</span>
            </button>
            <button
              type="button"
              data-testid="workspace-tab-distributor"
              aria-pressed={activeWorkspace === 'DISTRIBUTOR'}
              onClick={() => setActiveWorkspace('DISTRIBUTOR')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeWorkspace === 'DISTRIBUTOR'
                  ? 'bg-cyan-600/25 text-cyan-200 border border-cyan-400/65'
                  : 'text-slate-300 hover:text-slate-100 border border-transparent'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>الموزعات 4/2 و 4/3</span>
            </button>
          </nav>
        </div>

        {/* Zone 2: Contextual Center — Search in Armoire OR Quiet Spec Line in Machine */}
        {activeWorkspace === 'ARMOIRE' ? (
          <div className="relative flex-1 max-w-xs">
            <label htmlFor="io-search-input" className="sr-only">
              بحث عن سلك أو نقطة إدخال/إخراج
            </label>
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="io-search-input"
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن LRS-350، KM1، X05، YV02، P2، CAN..."
              className="w-full pr-9 pl-8 py-1.5 rounded-lg bg-[#141c28] border border-slate-700/80 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {searchFocused && searchResults.length > 0 && (
              <div
                role="listbox"
                aria-label="نتائج البحث"
                className="absolute top-full mt-1.5 inset-x-0 bg-[#111822] border border-slate-700 rounded-lg shadow-2xl overflow-hidden z-30"
              >
                {searchResults.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    role="option"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectFromSearch(item);
                    }}
                    className="w-full text-right px-3 py-2 hover:bg-[#1b2638] border-b border-slate-800/70 last:border-b-0 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs font-medium text-slate-100 truncate">
                      {item.label}
                    </span>
                    <span
                      className="text-[11px] text-slate-400 shrink-0 font-mono"
                      dir="ltr"
                    >
                      {item.sublabel}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : activeWorkspace === 'MACHINE' ? (
          <div
            className="hidden 2xl:flex items-center gap-1.5 text-[11px] text-slate-400 whitespace-nowrap font-mono min-w-0 truncate"
            dir="ltr"
          >
            <span>140T · V-Toggle · Bakélite · 18.5 kW</span>
          </div>
        ) : activeWorkspace === 'LUBE_PUMP' ? (
          <div
            className="hidden 2xl:flex items-center gap-1.5 text-[11px] text-emerald-300/90 whitespace-nowrap font-mono min-w-0 truncate"
            dir="ltr"
          >
            <span>Pompe 3L · 220V (EK112T R3) · Domino · 83106</span>
          </div>
        ) : activeWorkspace === 'RADIAL_MOTOR' ? (
          <div
            className="hidden 2xl:flex items-center gap-1.5 text-[11px] text-sky-300/90 whitespace-nowrap font-mono min-w-0 truncate"
            dir="ltr"
          >
            <span>INTERMOT 5×72° · 485 cc/tr · YV11 (Y03) · B5 (X05)</span>
          </div>
        ) : activeWorkspace === 'BAKELITE_SCREW' ? (
          <div
            className="hidden 2xl:flex items-center gap-1.5 text-[11px] text-orange-300/90 whitespace-nowrap font-mono min-w-0 truncate"
            dir="ltr"
          >
            <span>Vis Bakélite · Huile 80–100°C · Clapet Bague/Siège</span>
          </div>
        ) : activeWorkspace === 'HYDRAULIC_CENTRAL' ? (
          <div
            className="hidden 2xl:flex items-center gap-1.5 text-[11px] text-blue-300/90 whitespace-nowrap font-mono min-w-0 truncate"
            dir="ltr"
          >
            <span>Pompe Palettes · Accum. N2 · Robinet FC · SG-127</span>
          </div>
        ) : (
          <div
            className="hidden xl:flex items-center gap-1.5 text-[11px] text-cyan-300/90 whitespace-nowrap font-mono min-w-0 truncate"
            dir="ltr"
          >
            <span>Distributeurs 4/2 & 4/3 · Tiroir · Ressorts · DIN LEDs</span>
          </div>
        )}

        {/* Zone 3: Contextual Actions + PWA Install + Inspector Drawer Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {activeWorkspace === 'ARMOIRE' &&
            (activeFault ? (
              <button
                type="button"
                onClick={handleClearFault}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/60 text-xs text-rose-200 hover:bg-rose-500/30 transition-colors cursor-pointer whitespace-nowrap"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>إنهاء عطل {activeFault.code}</span>
              </button>
            ) : (
              tracedWireIds.size > 0 && (
                <button
                  type="button"
                  onClick={handleClearTrace}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/50 text-xs text-amber-200 hover:bg-amber-500/25 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>إنهاء التتبع ({tracedWireIds.size})</span>
                </button>
              )
            ))}

          <PWAInstallButton />

          {activeWorkspace === 'ARMOIRE' ? (
            <button
              type="button"
              data-testid="toggle-inspector-btn"
              onClick={() => setInspectorOpen((v) => !v)}
              aria-expanded={inspectorOpen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#192434] hover:bg-[#223147] border border-slate-700 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PanelLeftOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {inspectorOpen ? 'إخفاء المفتش' : 'الفحص · I/O · الأعطال · الصور'}
              </span>
            </button>
          ) : activeWorkspace === 'MACHINE' ? (
            <button
              type="button"
              data-testid="toggle-machine-inspector-btn"
              onClick={() => setMachineInspectorOpen((v) => !v)}
              aria-expanded={machineInspectorOpen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#192434] hover:bg-[#223147] border border-slate-700 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PanelLeftOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {machineInspectorOpen ? 'إخفاء المفتش' : 'أجزاء الآلة · دليل 5–18'}
              </span>
            </button>
          ) : activeWorkspace === 'LUBE_PUMP' ? (
            <button
              type="button"
              data-testid="toggle-lube-inspector-btn"
              onClick={() => setLubeInspectorOpen((v) => !v)}
              aria-expanded={lubeInspectorOpen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#192434] hover:bg-[#223147] border border-slate-700 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PanelLeftOpen className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {lubeInspectorOpen ? 'إخفاء المفتش' : 'أجزاء المضخة · الصور'}
              </span>
            </button>
          ) : activeWorkspace === 'RADIAL_MOTOR' ? (
            <button
              type="button"
              data-testid="toggle-radial-motor-inspector-btn"
              onClick={() => setRadialMotorInspectorOpen((v) => !v)}
              aria-expanded={radialMotorInspectorOpen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#192434] hover:bg-[#223147] border border-slate-700 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PanelLeftOpen className="w-3.5 h-3.5 text-sky-400" />
              <span>
                {radialMotorInspectorOpen ? 'إخفاء المفتش' : 'أجزاء المحرك · القياسات'}
              </span>
            </button>
          ) : activeWorkspace === 'BAKELITE_SCREW' ? (
            <button
              type="button"
              data-testid="toggle-screw-inspector-btn"
              onClick={() => setBakeliteScrewInspectorOpen((v) => !v)}
              aria-expanded={bakeliteScrewInspectorOpen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#192434] hover:bg-[#223147] border border-slate-700 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PanelLeftOpen className="w-3.5 h-3.5 text-orange-400" />
              <span>
                {bakeliteScrewInspectorOpen ? 'إخفاء المفتش' : 'المناطق · الكلابيط · الصور'}
              </span>
            </button>
          ) : activeWorkspace === 'HYDRAULIC_CENTRAL' ? (
            <button
              type="button"
              data-testid="toggle-hydraulic-central-inspector-btn"
              onClick={() => setHydraulicCentralInspectorOpen((v) => !v)}
              aria-expanded={hydraulicCentralInspectorOpen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#192434] hover:bg-[#223147] border border-slate-700 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PanelLeftOpen className="w-3.5 h-3.5 text-blue-400" />
              <span>
                {hydraulicCentralInspectorOpen ? 'إخفاء المفتش' : 'المضخة · الآزوت · الخزان'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="toggle-distributor-inspector-btn"
              onClick={() => setDistributorInspectorOpen((v) => !v)}
              aria-expanded={distributorInspectorOpen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#192434] hover:bg-[#223147] border border-slate-700 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <PanelLeftOpen className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                {distributorInspectorOpen ? 'إخفاء المفتش' : '4/2 مقابل 4/3 · الصور'}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Non-intrusive Offline Mode Indicator */}
      <OfflineIndicator />

      {/* Armoire-Specific Floating Hover Readout, Inspector & Bottom Control Dock */}
      {activeWorkspace === 'ARMOIRE' && (
        <>
          {hoverInfo && hoverLabel && (
            <div
              className="fixed z-30 pointer-events-none px-3 py-1.5 rounded-lg bg-[#0d131c]/95 border border-slate-700 shadow-xl max-w-[260px]"
              style={{
                left: Math.min(hoverInfo.screenX + 14, window.innerWidth - 270),
                top: Math.max(64, hoverInfo.screenY - 46),
              }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: hoverLabel.color }}
                />
                <span
                  className="text-xs font-semibold text-slate-100 truncate font-mono"
                  dir="ltr"
                >
                  {hoverLabel.title}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                {hoverLabel.subtitle}
              </div>
            </div>
          )}

          <InspectorPanel
            open={inspectorOpen}
            activeTab={inspectorTab}
            selection={selection}
            tracedWireIds={tracedWireIds}
            activeFaultId={activeFaultId}
            currentStep={cycleState.step}
            onTabChange={setInspectorTab}
            onClose={() => setInspectorOpen(false)}
            onSelect={(t) => setSelection(t)}
            onFocusUnit={handleFocusUnit}
            onTraceCurrent={handleTraceCurrent}
            onClearTrace={handleClearTrace}
            onActivateFault={handleActivateFault}
            onClearFault={handleClearFault}
            onJumpToStep={(s) => dispatchCycle({ type: 'JUMP_STEP', step: s })}
          />

          <ControlBar
            collapsed={dockCollapsed}
            onToggleCollapsed={() => setDockCollapsed((v) => !v)}
            simulationStatus={cycleState.status}
            currentStep={cycleState.step}
            cameraMode={cameraMode}
            showDucts={showDucts}
            showEmcOverlay={showEmcOverlay}
            showPinLabels={showPinLabels}
            vfdCoverOpen={vfdCoverOpen}
            categoryFilter={categoryFilter}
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
            onCategoryFilterChange={(c) => setCategoryFilter(c)}
            onFocusPreset={handleFocusPreset}
          />
        </>
      )}
    </div>
  );
}
