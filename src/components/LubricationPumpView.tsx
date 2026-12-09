import React, { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Droplets,
  Gauge,
  Image as ImageIcon,
  Power,
  Wrench,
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
import { ImageLightboxModal } from './ImageLightboxModal';
import {
  StudioCanvasStage,
  StudioPartInspectCard,
  StudioPartsList,
  StudioReferencePhotoCard,
  useStudioSceneView,
} from './StudioViewCommon';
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
  const [pumpRunning, setPumpRunning] = useState(false);
  const [junctionBoxOpen, setJunctionBoxOpen] = useState(false);
  const [lowOilFault, setLowOilFault] = useState(false);

  const controlsBase = useMemo(
    () => ({ pumpRunning, junctionBoxOpen, lowOilFault }),
    [pumpRunning, junctionBoxOpen, lowOilFault],
  );

  const {
    canvasMountRef,
    telemetry,
    selectedPartId,
    setSelectedPartId,
    hoverInfo,
    activePreset,
    dockCollapsed,
    setDockCollapsed,
    drawerTab,
    setDrawerTab,
    modalAssetPath,
    setModalAssetPath,
    webglError,
    handleFocusPreset,
  } = useStudioSceneView<
    LubePumpState,
    LubePumpPartId,
    LubePumpHoverInfo,
    typeof controlsBase,
    LubePumpCameraPresetId,
    LubePumpSceneController,
    'INSPECT' | 'PARTS' | 'PHOTOS',
    typeof controlsBase & { selectedPartId: LubePumpPartId | null }
  >({
    initialState: INITIAL_LUBE_PUMP_STATE,
    initialPreset: 'ISOMETRIC',
    initialDrawerTab: 'INSPECT',
    inspectTab: 'INSPECT',
    webglErrorMessage: 'تعذّر تشغيل العرض ثلاثي الأبعاد لمضخة التشحيم على هذا الجهاز.',
    onInspectorOpenChange,
    createController: (mountEl, initState, cbs) =>
      new LubePumpSceneController(mountEl, initState, cbs),
    controls: controlsBase,
    mapControls: (c, pid) => ({ ...c, selectedPartId: pid }),
  });

  const handleToggleJunctionBox = useCallback(() => {
    setJunctionBoxOpen((prev) => {
      const next = !prev;
      handleFocusPreset(next ? 'JUNCTION_BOX' : 'ISOMETRIC');
      if (next) {
        setSelectedPartId('junction_box_internal');
      }
      return next;
    });
  }, [handleFocusPreset, setSelectedPartId]);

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
      <StudioCanvasStage
        canvasMountRef={canvasMountRef}
        canvasTestId="lube-pump-canvas-container"
        webglError={webglError}
        hoverInfo={hoverInfo}
        hoveredPart={hoveredPart}
        tooltipMaxWidthClass="max-w-[280px]"
        tooltipRightClamp={290}
      />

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
        iconToneClass="bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/25"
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
              icon={<Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300 shrink-0" />}
            >
              <div
                className="text-[11px] font-mono text-amber-800 bg-slate-900/[0.04] border-slate-900/[0.08] dark:text-amber-200 dark:bg-black/30 border dark:border-white/[0.07] rounded-2xl px-3 py-2 space-y-1"
                dir="ltr"
              >
                <div>1) 220V Motor (P1 + N + PE) → JB-06 (R3 220V AC)</div>
                <div className="text-red-700 dark:text-red-300">
                  2) Bobine Interne YV-LUBE (+V Rouge / -V Bleu) → JB-05
                </div>
                <div className="text-slate-700 dark:text-slate-300">
                  3) Capteurs XV-21/XV-22 (X10/X11 IN Noir / OUT Jaune) → JB-03
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <InspectorMetricCell
                  label="محرك 220V + YV"
                  value={pumpRunning ? 'ON (P1/N)' : 'OFF'}
                  valueClass={pumpRunning ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'}
                />
                <InspectorMetricCell
                  label="عوامة X10"
                  value={telemetry.x10LowOilActive ? 'ALARM' : 'OK'}
                  valueClass={telemetry.x10LowOilActive ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}
                />
                <InspectorMetricCell
                  label="ضغط X11"
                  value={telemetry.x11PressureOk ? 'PRESS OK' : 'LOW'}
                  valueClass={telemetry.x11PressureOk ? 'text-sky-700 dark:text-sky-300' : 'text-slate-500 dark:text-slate-400'}
                />
              </div>
            </InspectorSection>

            {selectedPart ? (
              <StudioPartInspectCard
                title={selectedPart.arabicTitle}
                frenchName={selectedPart.frenchName}
                contextLabel="المسار الكهربائي/الميكانيكي"
                contextValue={selectedPart.electricalPath}
                contextValueClass="font-mono text-emerald-700 dark:text-emerald-300"
                contextLtr
                bodyText={selectedPart.spec}
                noteTitle="توصية الصيانة بالورشة"
                noteText={selectedPart.maintenanceNote}
                onFocus={() => handleFocusPreset(selectedPart.cameraPreset)}
              />
            ) : (
              <InspectorSection>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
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
            icon={<Box className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />}
          >
            <StudioPartsList
              parts={LUBE_PUMP_PARTS}
              selectedPartId={selectedPartId}
              activeClassName="bg-emerald-500/14 border border-emerald-500/45 text-emerald-950 dark:bg-emerald-500/18 dark:border-emerald-400/50 dark:text-emerald-100"
              onSelect={(part) => {
                setSelectedPartId(part.id);
                if (part.id === 'junction_box_internal' && !junctionBoxOpen) {
                  setJunctionBoxOpen(true);
                }
                handleFocusPreset(part.cameraPreset);
                setDrawerTab('INSPECT');
              }}
            />
          </InspectorSection>
        )}

        {drawerTab === 'PHOTOS' && (
          <InspectorSection
            title="صور الورشة المرجعية (Offline)"
            icon={<ImageIcon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />}
          >
            <div className="grid grid-cols-2 gap-2.5">
              {LUBE_PUMP_REFERENCE_ASSETS.map((asset) => (
                <StudioReferencePhotoCard
                  key={asset.id}
                  src={asset.path}
                  alt={asset.titleAr}
                  title={asset.titleAr}
                  onClick={() => setModalAssetPath(asset.path)}
                  className="border-slate-900/10 hover:border-emerald-500/50 dark:border-white/[0.08] dark:hover:border-emerald-400/50"
                  imgClassName="w-full h-24 object-cover bg-slate-900 group-hover:scale-105 transition-transform duration-200"
                />
              ))}
            </div>
          </InspectorSection>
        )}
      </InspectorDrawerShell>

      {/* Unified Bottom Control Dock */}
      <UnifiedControlDock
        title="مختبر مضخة التشحيم 3L · 220V AC"
        icon={<Droplets className="w-3.5 h-3.5" />}
        accentClass="text-emerald-700 dark:text-emerald-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        positionClass={
          inspectorOpen ? 'right-3 left-3 lg:right-5 lg:left-[444px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="lube-control-dock"
        toggleTestId="lube-dock-toggle"
        telemetry={
          <>
            <span className="font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap" dir="ltr">
              <Gauge className="w-3 h-3 inline mr-1 text-sky-600 dark:text-sky-400" />
              {telemetry.pressureKgCm2.toFixed(1)} kg/cm² ({(telemetry.pressureKgCm2 * 0.1).toFixed(2)} MPa)
            </span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
              ·
            </span>
            <span
              className={`font-mono whitespace-nowrap ${
                telemetry.x10LowOilActive ? 'text-rose-600 dark:text-rose-300 font-bold' : 'text-emerald-700 dark:text-emerald-300'
              }`}
              dir="ltr"
            >
              OIL: {Math.round(telemetry.oilLevelNorm * 100)}%
            </span>
          </>
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-2">
          <DockSection
            label="التشغيل والأعطال والعلبة"
            icon={<Power className="w-3.5 h-3.5" />}
            accentClass="text-emerald-700 dark:text-emerald-300"
          >
            <DockButton
              data-testid="lube-pulse-btn"
              aria-pressed={pumpRunning}
              variant={pumpRunning ? 'success' : 'primary'}
              onClick={() => setPumpRunning((v) => !v)}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {pumpRunning ? 'إيقاف نبضة 220V (R3)' : 'تشغيل نبضة 220V (R3)'}
              </span>
            </DockButton>

            <DockButton
              data-testid="lube-low-oil-btn"
              aria-pressed={lowOilFault}
              variant={lowOilFault ? 'danger' : 'default'}
              onClick={() => setLowOilFault((v) => !v)}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{lowOilFault ? 'إعادة تعبئة الزيت' : 'نقص الزيت X10'}</span>
            </DockButton>

            <DockButton
              data-testid="lube-junction-btn"
              aria-pressed={junctionBoxOpen}
              variant={junctionBoxOpen ? 'cutaway' : 'default'}
              onClick={handleToggleJunctionBox}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>
                {junctionBoxOpen ? 'إغلاق علبة Domino' : 'علبة التوصيل (Domino)'}
              </span>
            </DockButton>
          </DockSection>

          <DockCameraRail
            label="زوايا الكاميرا والوحدات"
            options={PRESET_BUTTONS.map((btn) => ({
              id: btn.id,
              label: btn.label,
              testId: `lube-preset-${btn.id}`,
            }))}
            activeId={activePreset}
            onSelect={handleFocusPreset}
            accentClass="text-emerald-700 dark:text-emerald-300"
          />
        </div>
      </UnifiedControlDock>

      {activeModalAsset && (
        <ImageLightboxModal
          src={activeModalAsset.path}
          alt={activeModalAsset.titleAr}
          title={activeModalAsset.titleAr}
          footer={activeModalAsset.caption}
          onClose={() => setModalAssetPath(null)}
        />
      )}
    </div>
  );
};
