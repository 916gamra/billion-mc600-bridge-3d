import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  DoorOpen,
  Eye,
  EyeOff,
  Layers,
  Scissors,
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
  MachineHoverInfo,
  MachineSceneController,
  MachineSceneVisualState,
} from '../three/machineScene';

interface MachineViewProps {
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

const CAMERA_PRESET_BUTTONS: { id: MachineCameraPresetId; label: string }[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'SIDE_MANUAL', label: 'مقطع الدليل' },
  { id: 'CLAMPING', label: 'الغلق والركبة' },
  { id: 'INJECTION', label: 'وحدة الحقن' },
  { id: 'HYDRAULIC', label: 'الهيدروليك والقاعدة' },
];

export const MachineView: React.FC<MachineViewProps> = ({
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<MachineSceneController | null>(null);

  const [selectedPartId, setSelectedPartId] = useState<MachinePartId | null>(null);
  const [hoverInfo, setHoverInfo] = useState<MachineHoverInfo | null>(null);
  const [doorsMode, setDoorsMode] = useState<SafetyDoorsMode>('CLOSED');
  const [barrelCutaway, setBarrelCutaway] = useState(false);
  const [highlightGroup, setHighlightGroup] = useState<MachineAssemblyGroupId | 'ALL'>('ALL');
  const [activePreset, setActivePreset] = useState<MachineCameraPresetId>('ISOMETRIC');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: MachinePartId | null) => {
      setSelectedPartId(partId);
      if (partId) {
        onInspectorOpenChange(true);
      }
    },
    [onInspectorOpenChange],
  );

  const callbacksRef = useRef({
    onSelectPart: handleSelectPart,
    onHoverPart: (info: MachineHoverInfo | null) => setHoverInfo(info),
    onWebglError: (msg: string) => setWebglError(msg),
  });
  callbacksRef.current = {
    onSelectPart: handleSelectPart,
    onHoverPart: (info: MachineHoverInfo | null) => setHoverInfo(info),
    onWebglError: (msg: string) => setWebglError(msg),
  };

  // Mount isolated WebGL MachineSceneController when Machine tab becomes active
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const initialState: MachineSceneVisualState = {
      selectedPartId: null,
      doorsMode: 'CLOSED',
      barrelCutaway: false,
      highlightGroup: 'ALL',
    };

    try {
      const controller = new MachineSceneController(mountEl, initialState, {
        onSelectPart: (pid) => callbacksRef.current.onSelectPart(pid),
        onHoverPart: (info) => callbacksRef.current.onHoverPart(info),
        onWebglError: (msg) => callbacksRef.current.onWebglError(msg),
      });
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

  // Push reactive visual state into the WebGL controller without remounting
  useEffect(() => {
    controllerRef.current?.applyState({
      selectedPartId,
      doorsMode,
      barrelCutaway,
      highlightGroup,
    });
  }, [selectedPartId, doorsMode, barrelCutaway, highlightGroup]);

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
        doorsMode === 'CLOSED'
      ) {
        setDoorsMode('OPEN');
      }
      if (part.id === 'screw_hyd_motor' && !barrelCutaway) {
        setBarrelCutaway(true);
      }
    }
  };

  return (
    <div
      data-testid="machine-3d-view"
      data-doors-mode={doorsMode}
      data-barrel-cutaway={barrelCutaway ? 'true' : 'false'}
      data-selected-machine-part={selectedPartId ?? 'none'}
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

      {/* Contextual Machine Part Inspector & Kinematic Tree Drawer (Left Side in RTL) */}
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
                هندسة آلة BILLION H 485/140
              </h2>
              <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                Phase 1 · 3 Kinematic Groups · 16 Sub-Assemblies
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
                    الجاهزية للمرحلتين 2 و 3 (الحركة والحساسات)
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {selectedPart.phase2ReadyNote}
                  </p>
                </div>

                {/* BILLION Sheet 5-18 Maintenance Points */}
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
                انقر على أي كتلة ميكانيكية في النموذج ثلاثي الأبعاد أو اخترها من شجرة
                المجموعات أدناه لعرض مواصفاتها الهندسية ونقاط صيانتها من دليل BILLION
                الأصلي.
              </div>
            )}

            {/* Kinematic Group Filter & Interactive Sub-Assembly Tree */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span>هيكل المجموعات المستقلة (THREE.Group)</span>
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

      {/* Collapsible Bottom Engineering Dock (Auto-clears open Inspector Drawer) */}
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
            <span>إظهار أدوات الآلة BILLION H 485/140</span>
          </button>
        ) : (
          <div className="pointer-events-auto max-w-[1160px] w-full rounded-xl bg-[#101722]/96 border border-slate-700/85 shadow-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            {/* Camera Presets */}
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
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    activePreset === btn.id
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                      : 'bg-[#162030] border-slate-700/80 text-slate-300 hover:bg-[#1d2a3d]'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            {/* Inspection Controls: Safety Doors + Barrel Cutaway + Manual Schematic */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Safety Doors 3-state selector */}
              <div
                className="inline-flex items-center rounded-lg bg-[#151e2c] border border-slate-700/80 p-0.5"
                role="group"
                aria-label="حالة أبواب الأمان"
              >
                <span className="px-2 text-[11px] text-slate-400 flex items-center gap-1">
                  <DoorOpen className="w-3.5 h-3.5 text-red-400" />
                  <span>الأبواب:</span>
                </span>
                {(
                  [
                    { mode: 'CLOSED', label: 'مغلق', icon: Eye },
                    { mode: 'OPEN', label: 'مفتوح', icon: DoorOpen },
                    { mode: 'HIDDEN', label: 'مخفي', icon: EyeOff },
                  ] as const
                ).map(({ mode, label }) => (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`machine-doors-${mode}`}
                    onClick={() => setDoorsMode(mode)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      doorsMode === mode
                        ? 'bg-red-600/85 text-white'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Barrel Cutaway Toggle (Exposes Helical Bakelite Screw) */}
              <button
                type="button"
                data-testid="machine-toggle-cutaway"
                onClick={() => setBarrelCutaway((v) => !v)}
                aria-pressed={barrelCutaway}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  barrelCutaway
                    ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                    : 'bg-[#162030] border-slate-700/80 text-slate-300 hover:bg-[#1d2a3d]'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>مقطع البريمة</span>
              </button>

              {/* BILLION Authentic Sheet 5-18 Lightbox */}
              <button
                type="button"
                data-testid="machine-open-manual"
                onClick={() => setManualModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#162030] hover:bg-[#1e2c42] border border-slate-700/80 text-xs font-medium text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                <span>دليل BILLION 5–18</span>
              </button>

              {/* Collapse Dock */}
              <button
                type="button"
                onClick={() => setDockCollapsed(true)}
                title="إخفاء الشريط (H)"
                aria-label="إخفاء الشريط"
                className="p-1.5 rounded-lg bg-[#162030] hover:bg-[#1e2c42] border border-slate-700/80 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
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
