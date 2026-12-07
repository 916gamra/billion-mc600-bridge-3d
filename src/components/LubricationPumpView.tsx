import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Crosshair,
  Droplets,
  Gauge,
  Image as ImageIcon,
  Power,
  Scissors,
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
  const [drawerTab, setDrawerTab] = useState<'INSPECT' | 'PARTS' | 'PHOTOS'>('INSPECT');
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: LubePumpPartId | null) => {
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
        testId="lube-pump-inspector"
        ariaLabel="مفتش مكونات مضخة التشحيم المركزية 3L"
        widthClass="w-[404px]"
        title="مضخة التشحيم المركزي 3L"
        subtitle="MC600AM OIL → EK112T X07 → R3 220V AC"
        icon={<Droplets className="w-4 h-4" />}
        iconToneClass="bg-emerald-500/15 text-emerald-300 border-emerald-400/25"
        activeTab={drawerTab}
        onTabChange={(id) => setDrawerTab(id as 'INSPECT' | 'PARTS' | 'PHOTOS')}
        tabs={[
          { id: 'INSPECT', label: 'القياسات والفحص', testId: 'lube-tab-inspect' },
          { id: 'PARTS', label: 'المكونات', count: LUBE_PUMP_PARTS.length, testId: 'lube-tab-parts' },
          { id: 'PHOTOS', label: 'الصور', count: LUBE_PUMP_REFERENCE_ASSETS.length, testId: 'lube-tab-photos' },
        ]}
      >
        {drawerTab === 'INSPECT' && (
          <>
            <InspectorSection
              title="سلسلة التغذية والإنذار بالورشة"
              meta={`${telemetry.pressureKgCm2.toFixed(1)} kg/cm²`}
              icon={<Zap className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
            >
              <div
                className="text-[11px] font-mono text-amber-200 bg-black/30 border border-white/[0.07] rounded-2xl px-3 py-2"
                dir="ltr"
              >
                MC600AM OIL → EK112T X07 → EK112T R3 (220V AC) → Domino 5P
              </div>
              <div className="grid grid-cols-3 gap-2">
                <InspectorMetricCell
                  label="خرج R3"
                  value={pumpRunning ? '220V ON' : 'OFF'}
                  valueClass={pumpRunning ? 'text-emerald-300' : 'text-slate-400'}
                />
                <InspectorMetricCell
                  label="عوامة X10"
                  value={telemetry.x10LowOilActive ? 'ALARM' : 'OK'}
                  valueClass={telemetry.x10LowOilActive ? 'text-rose-300' : 'text-emerald-300'}
                />
                <InspectorMetricCell
                  label="ضغط X11"
                  value={telemetry.x11PressureOk ? 'PRESS OK' : 'LOW'}
                  valueClass={telemetry.x11PressureOk ? 'text-sky-300' : 'text-slate-400'}
                />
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
                  <span className="text-slate-400">المسار الكهربائي/الميكانيكي: </span>
                  <span className="font-mono text-emerald-300" dir="ltr">
                    {selectedPart.electricalPath}
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{selectedPart.spec}</p>
                <div className="p-3 rounded-2xl bg-amber-500/[0.08] border border-amber-400/25 text-xs text-amber-100/90 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300 mb-1">
                    <Wrench className="w-3.5 h-3.5" />
                    <span>توصية الصيانة بالورشة</span>
                  </div>
                  {selectedPart.maintenanceNote}
                </div>
              </InspectorSection>
            ) : (
              <InspectorSection>
                <p className="text-xs text-slate-300 leading-relaxed">
                  انقر على أي جزء في المجسم ثلاثي الأبعاد (الخزان الشفاف، الغطاء الأصفر،
                  المانومتر، العوامة X10، أو علبة التوصيل الداخلية) أو اختره من تبويب «المكونات» لعرض مواصفاته الهندسية.
                </p>
              </InspectorSection>
            )}
          </>
        )}

        {drawerTab === 'PARTS' && (
          <InspectorSection
            title={`المكونات المعيارية للمضخة (${LUBE_PUMP_PARTS.length} أجزاء)`}
            icon={<Box className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
          >
            <div className="space-y-1.5">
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
                      setDrawerTab('INSPECT');
                    }}
                    className={`w-full px-3 py-2.5 rounded-2xl text-right flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-500/18 border border-emerald-400/50 text-emerald-100'
                        : 'oneui-soft-row text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{part.arabicTitle}</div>
                      <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5" dir="ltr">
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
            title="صور الورشة المرجعية (Offline)"
            icon={<ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
          >
            <div className="grid grid-cols-2 gap-2.5">
              {LUBE_PUMP_REFERENCE_ASSETS.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setModalAssetPath(asset.path)}
                  className="group rounded-2xl bg-black/30 border border-white/[0.08] hover:border-emerald-400/50 overflow-hidden text-right cursor-pointer transition-colors"
                >
                  <img
                    src={asset.path}
                    alt={asset.titleAr}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-24 object-cover bg-slate-900 group-hover:scale-105 transition-transform duration-200"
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

      {/* Unified Bottom Control Dock */}
      <UnifiedControlDock
        title="مختبر مضخة التشحيم 3L · 220V AC"
        icon={<Droplets className="w-3.5 h-3.5" />}
        accentClass="text-emerald-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        positionClass={
          inspectorOpen ? 'right-4 left-4 lg:left-[432px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="lube-control-dock"
        toggleTestId="lube-dock-toggle"
        telemetry={
          <>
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
          </>
        }
      >
        <div className="flex flex-wrap items-stretch gap-2">
          {/* Section 1: Simulation & Faults */}
          <DockSection
            label="التشغيل والمحاكاة"
            icon={<Power className="w-3.5 h-3.5" />}
            accentClass="text-emerald-300"
            className="flex-1 min-w-[280px]"
          >
            <DockButton
              data-testid="lube-pulse-btn"
              aria-pressed={pumpRunning}
              variant={pumpRunning ? 'success' : 'primary'}
              onClick={() => setPumpRunning((v) => !v)}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {pumpRunning
                  ? 'إيقاف نبضة 220V (R3 ON)'
                  : 'تشغيل نبضة 220V AC (OIL → R3)'}
              </span>
            </DockButton>

            <DockButton
              data-testid="lube-low-oil-btn"
              aria-pressed={lowOilFault}
              variant={lowOilFault ? 'danger' : 'default'}
              onClick={() => setLowOilFault((v) => !v)}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{lowOilFault ? 'إعادة تعبئة الزيت' : 'اختبار نقص الزيت X10'}</span>
            </DockButton>
          </DockSection>

          {/* Section 2: Cutaway & Internal Inspection */}
          <DockSection
            label="المقاطع والعلبة الداخلية"
            icon={<Scissors className="w-3.5 h-3.5" />}
            accentClass="text-amber-300"
          >
            <DockButton
              data-testid="lube-junction-btn"
              aria-pressed={junctionBoxOpen}
              variant={junctionBoxOpen ? 'cutaway' : 'default'}
              onClick={handleToggleJunctionBox}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>
                {junctionBoxOpen
                  ? 'إغلاق علبة التوصيل الداخلية'
                  : 'فتح علبة التوصيل (Domino / 83106)'}
              </span>
            </DockButton>
          </DockSection>

          {/* Section 3: Standardized Camera Rail */}
          <DockCameraRail
            options={PRESET_BUTTONS.map((btn) => ({
              id: btn.id,
              label: btn.label,
              testId: `lube-preset-${btn.id}`,
            }))}
            activeId={activePreset}
            onSelect={handleFocusPreset}
            accentClass="text-emerald-300"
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
