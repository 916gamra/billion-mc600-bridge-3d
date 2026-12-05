import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Droplets,
  Gauge,
  Image as ImageIcon,
  Power,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  INITIAL_LUBE_PUMP_STATE,
  LUBE_PUMP_PARTS,
  LUBE_PUMP_REFERENCE_ASSETS,
  LubePumpCameraPresetId,
  LubePumpPartId,
  LubePumpState,
  findLubePumpPartById,
} from '../three/assemblies/lubricationPumpState';
import {
  LubePumpHoverInfo,
  LubePumpSceneController,
} from '../three/lubePumpScene';

interface LubricationPumpViewProps {
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

const PRESET_BUTTONS: { id: LubePumpCameraPresetId; label: string }[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'TANK_FLOAT', label: 'الخزان والعوامة X10' },
  { id: 'MANOMETER_MOTOR', label: 'المانومتر والمحرك' },
  { id: 'JUNCTION_BOX', label: 'العلبة الداخلية 83106' },
];

export const LubricationPumpView: React.FC<LubricationPumpViewProps> = ({
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<LubePumpSceneController | null>(null);

  const [pumpRunning, setPumpRunning] = useState(false);
  const [junctionBoxOpen, setJunctionBoxOpen] = useState(false);
  const [lowOilFault, setLowOilFault] = useState(false);
  const [telemetry, setTelemetry] = useState<LubePumpState>(INITIAL_LUBE_PUMP_STATE);
  const [selectedPartId, setSelectedPartId] = useState<LubePumpPartId | null>(null);
  const [hoverInfo, setHoverInfo] = useState<LubePumpHoverInfo | null>(null);
  const [activePreset, setActivePreset] = useState<LubePumpCameraPresetId>('ISOMETRIC');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: LubePumpPartId | null) => {
      setSelectedPartId(partId);
      if (partId) {
        onInspectorOpenChange(true);
      }
    },
    [onInspectorOpenChange],
  );

  const callbacksRef = useRef({
    onSelectPart: handleSelectPart,
    onHoverPart: (info: LubePumpHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: LubePumpState) => setTelemetry(st),
    onWebglError: (msg: string) => setWebglError(msg),
  });
  callbacksRef.current = {
    onSelectPart: handleSelectPart,
    onHoverPart: (info: LubePumpHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: LubePumpState) => setTelemetry(st),
    onWebglError: (msg: string) => setWebglError(msg),
  };

  // Mount isolated standalone WebGL scene once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return undefined;

    try {
      const controller = new LubePumpSceneController(mountEl, INITIAL_LUBE_PUMP_STATE, {
        onSelectPart: (pid) => callbacksRef.current.onSelectPart(pid),
        onHoverPart: (info) => callbacksRef.current.onHoverPart(info),
        onStateUpdate: (st) => callbacksRef.current.onStateUpdate(st),
        onWebglError: (msg) => callbacksRef.current.onWebglError(msg),
      });
      controllerRef.current = controller;
      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch {
      setWebglError('تعذّر تشغيل العرض ثلاثي الأبعاد لمضخة التشحيم على هذا الجهاز.');
      return undefined;
    }
  }, []);

  // Push control toggles to Three.js controller
  useEffect(() => {
    controllerRef.current?.applyControls({
      pumpRunning,
      junctionBoxOpen,
      lowOilFault,
      selectedPartId,
    });
  }, [pumpRunning, junctionBoxOpen, lowOilFault, selectedPartId]);

  const handleFocusPreset = useCallback((preset: LubePumpCameraPresetId) => {
    setActivePreset(preset);
    controllerRef.current?.focusPreset(preset);
  }, []);

  const handleToggleJunctionBox = useCallback(() => {
    setJunctionBoxOpen((prev) => {
      const next = !prev;
      const targetPreset: LubePumpCameraPresetId = next ? 'JUNCTION_BOX' : 'ISOMETRIC';
      setActivePreset(targetPreset);
      controllerRef.current?.focusPreset(targetPreset);
      if (next) {
        setSelectedPartId('junction_box_internal');
      }
      return next;
    });
  }, []);

  const selectedPart = useMemo(
    () => findLubePumpPartById(selectedPartId),
    [selectedPartId],
  );
  const hoveredPart = useMemo(
    () => (hoverInfo ? findLubePumpPartById(hoverInfo.partId) : null),
    [hoverInfo],
  );

  const activeModalAsset = useMemo(
    () => LUBE_PUMP_REFERENCE_ASSETS.find((a) => a.path === modalAssetPath) ?? null,
    [modalAssetPath],
  );

  return (
    <div
      data-testid="lube-pump-workspace"
      data-pump-running={pumpRunning ? 'true' : 'false'}
      data-junction-open={junctionBoxOpen ? 'true' : 'false'}
      data-low-oil={telemetry.x10LowOilActive ? 'true' : 'false'}
      data-pressure-kg={telemetry.pressureKgCm2.toFixed(1)}
      className="relative w-full h-full bg-[#0d1219]"
    >
      {/* Full-viewport 3D Canvas */}
      <div
        ref={canvasMountRef}
        data-testid="lube-pump-canvas-container"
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
          className="fixed z-30 pointer-events-none px-3 py-1.5 rounded-lg bg-[#0d131c]/95 border border-slate-700 shadow-xl max-w-[280px]"
          style={{
            left: Math.min(hoverInfo.screenX + 14, window.innerWidth - 290),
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
          data-testid="lube-pump-inspector"
          aria-label="مفتش مكونات مضخة التشحيم المركزية 3L"
          className="fixed top-14 left-0 bottom-0 z-20 w-[390px] max-w-[92vw] bg-[#101722] border-r border-slate-800 flex flex-col shadow-2xl"
        >
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#131c2a]">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-100 truncate">
                مضخة التشحيم المركزي (Pompe de Graissage 3L)
              </h2>
              <p className="text-[11px] text-emerald-300 font-mono truncate" dir="ltr">
                MC600AM OIL → EK112T X07 → R3 220V AC
              </p>
            </div>
            <button
              type="button"
              onClick={() => onInspectorOpenChange(false)}
              aria-label="إغلاق مفتش مضخة التشحيم"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Electrical Path & Live PLC Feedback Banner */}
            <div className="rounded-xl bg-[#141d2c] border border-slate-700/80 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" />
                  <span>سلسلة التغذية والإنذار بالورشة</span>
                </span>
                <span className="font-mono text-slate-200" dir="ltr">
                  {telemetry.pressureKgCm2.toFixed(1)} kg/cm²
                </span>
              </div>
              <div
                className="text-[11px] font-mono text-amber-200 bg-[#0d1420] border border-slate-800 rounded-lg px-2.5 py-1.5"
                dir="ltr"
              >
                MC600AM OIL → EK112T X07 → EK112T R3 (220V AC) → Domino 5P
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono" dir="ltr">
                <div
                  className={`px-2 py-1 rounded-md border text-center ${
                    pumpRunning
                      ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-200'
                      : 'bg-[#0d1420] border-slate-800 text-slate-400'
                  }`}
                >
                  R3: {pumpRunning ? '220V ON' : 'OFF'}
                </div>
                <div
                  className={`px-2 py-1 rounded-md border text-center ${
                    telemetry.x10LowOilActive
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-[#0d1420] border-slate-800 text-emerald-300'
                  }`}
                >
                  X10: {telemetry.x10LowOilActive ? 'ALARM' : 'OK'}
                </div>
                <div
                  className={`px-2 py-1 rounded-md border text-center ${
                    telemetry.x11PressureOk
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-[#0d1420] border-slate-800 text-slate-400'
                  }`}
                >
                  X11: {telemetry.x11PressureOk ? 'PRESS OK' : 'LOW'}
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
                  <span className="text-slate-400">المسار الكهربائي/الميكانيكي: </span>
                  <span className="font-mono text-emerald-300" dir="ltr">
                    {selectedPart.electricalPath}
                  </span>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{selectedPart.spec}</p>

                <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-800/50 text-xs text-amber-100/90 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300 mb-1">
                    <Wrench className="w-3.5 h-3.5" />
                    <span>توصية الصيانة بالورشة</span>
                  </div>
                  {selectedPart.maintenanceNote}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#141d2b] border border-slate-800 p-3 text-xs text-slate-300 leading-relaxed">
                انقر على أي جزء في المجسم ثلاثي الأبعاد (الخزان الشفاف، الغطاء الأصفر،
                المانومتر، العوامة X10، أو علبة التوصيل الداخلية) لعرض مواصفاته الهندسية.
              </div>
            )}

            {/* Sub-Parts Interactive Catalog */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Box className="w-3.5 h-3.5 text-amber-400" />
                <span>المكونات المعيارية للمضخة ({LUBE_PUMP_PARTS.length} أجزاء)</span>
              </div>
              <div className="rounded-xl bg-[#131b27] border border-slate-800 divide-y divide-slate-800/70 overflow-hidden">
                {LUBE_PUMP_PARTS.map((part) => {
                  const active = selectedPartId === part.id;
                  return (
                    <button
                      key={part.id}
                      type="button"
                      onClick={() => {
                        setSelectedPartId(part.id);
                        if (part.id === 'junction_box_internal' && !junctionBoxOpen) {
                          setJunctionBoxOpen(true);
                        }
                        handleFocusPreset(part.cameraPreset);
                      }}
                      className={`w-full px-3 py-2 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active ? 'bg-[#1c2a3f] text-amber-200' : 'hover:bg-[#182233] text-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{part.arabicTitle}</div>
                        <div className="text-[10px] font-mono text-slate-400 truncate" dir="ltr">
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

            {/* Real Workshop Reference Photos */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                <span>صور الورشة المرجعية (4 صور محلية Offline)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {LUBE_PUMP_REFERENCE_ASSETS.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => setModalAssetPath(asset.path)}
                    className="group rounded-lg bg-[#141d2b] border border-slate-800 hover:border-amber-400/60 overflow-hidden text-right cursor-pointer"
                  >
                    <img
                      src={asset.path}
                      alt={asset.titleAr}
                      className="w-full h-24 object-cover bg-slate-900"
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

      {/* Bottom Interactive Control Dock (Clean Industrial Slate, No backdrop-blur) */}
      <div className="fixed bottom-3 inset-x-3 z-20 pointer-events-none flex justify-center">
        <div className="pointer-events-auto w-full max-w-4xl rounded-xl bg-[#0f1622]/96 border border-slate-700/90 shadow-2xl overflow-hidden">
          <div className="px-3 py-1.5 bg-[#131d2c] border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-[11px] flex-wrap">
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
                <Droplets className="w-3.5 h-3.5" />
                <span>مختبر مضخة التشحيم 3L · 220V AC</span>
              </span>
              <span className="font-mono text-slate-300" dir="ltr">
                <Gauge className="w-3 h-3 inline mr-1 text-sky-400" />
                {telemetry.pressureKgCm2.toFixed(1)} kg/cm² ({(telemetry.pressureKgCm2 * 0.1).toFixed(2)} MPa)
              </span>
              <span
                className={`font-mono ${
                  telemetry.x10LowOilActive ? 'text-rose-300 font-bold' : 'text-emerald-300'
                }`}
                dir="ltr"
              >
                OIL: {Math.round(telemetry.oilLevelNorm * 100)}%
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
            <div className="p-2.5 flex flex-wrap items-center justify-between gap-2">
              {/* Primary Simulation Toggles */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="lube-pulse-btn"
                  aria-pressed={pumpRunning}
                  onClick={() => setPumpRunning((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    pumpRunning
                      ? 'bg-emerald-600/30 border-emerald-400 text-emerald-100'
                      : 'bg-[#172233] border-slate-700 text-slate-100 hover:bg-[#1f2e45]'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>
                    {pumpRunning
                      ? 'إيقاف نبضة 220V (R3 ON)'
                      : 'تشغيل نبضة 220V AC (OIL → R3)'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="lube-junction-btn"
                  aria-pressed={junctionBoxOpen}
                  onClick={handleToggleJunctionBox}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    junctionBoxOpen
                      ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                      : 'bg-[#172233] border-slate-700 text-slate-200 hover:bg-[#1f2e45]'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>
                    {junctionBoxOpen
                      ? 'إغلاق علبة التوصيل الداخلية'
                      : 'فتح علبة التوصيل (Domino / 83106)'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="lube-low-oil-btn"
                  aria-pressed={lowOilFault}
                  onClick={() => setLowOilFault((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    lowOilFault
                      ? 'bg-rose-600/30 border-rose-400 text-rose-100'
                      : 'bg-[#172233] border-slate-700 text-slate-300 hover:bg-[#1f2e45]'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>{lowOilFault ? 'إعادة تعبئة الزيت' : 'اختبار نقص الزيت X10'}</span>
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
                    data-testid={`lube-preset-${btn.id}`}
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
