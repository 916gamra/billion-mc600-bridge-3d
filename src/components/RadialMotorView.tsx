import React, { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Gauge,
  Image as ImageIcon,
  Power,
  RefreshCw,
  Scissors,
  Sliders,
  Zap,
} from 'lucide-react';
import {
  DockButton,
  DockCameraRail,
  DockSection,
  UnifiedControlDock,
} from './UnifiedControlDock';
import { OneUiRangeSlider } from './OneUiRangeSlider';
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

import {
  RADIAL_MOTOR_PRESETS_I18N,
  SUB_ASSEMBLY_COMMON_I18N,
  SUB_ASSEMBLY_HEADERS_I18N,
  localizeSubAssemblyPart,
} from '../data/subAssembliesI18n';
import type { AppLocale } from '../utils/workspaceLocales';

interface RadialMotorViewProps {
  locale?: AppLocale;
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

export const RadialMotorView: React.FC<RadialMotorViewProps> = ({
  locale = 'ar',
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const isFr = locale === 'fr';
  const commonCopy = SUB_ASSEMBLY_COMMON_I18N[locale];
  const headerCopy = SUB_ASSEMBLY_HEADERS_I18N[locale];
  const presetButtons = RADIAL_MOTOR_PRESETS_I18N[locale];
  const [motorRunning, setMotorRunning] = useState(false);
  const [direction, setDirection] = useState<RadialMotorDirection>('REVERSE_CHARGE');
  const [cutawayOpen, setCutawayOpen] = useState(false);
  const [slowMotion, setSlowMotion] = useState(false);
  const [flowValvePct, setFlowValvePct] = useState(65);
  const [drainBlockedFault, setDrainBlockedFault] = useState(false);

  const controls = useMemo(
    () => ({
      motorRunning,
      direction,
      cutawayOpen,
      slowMotion,
      flowValvePct,
      drainBlockedFault,
    }),
    [motorRunning, direction, cutawayOpen, slowMotion, flowValvePct, drainBlockedFault],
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
    RadialMotorState,
    RadialMotorPartId,
    RadialMotorHoverInfo,
    typeof controls,
    RadialMotorCameraPresetId,
    RadialMotorSceneController,
    'INSPECT' | 'PARTS' | 'PHOTOS',
    typeof controls & { selectedPartId: RadialMotorPartId | null }
  >({
    initialState: INITIAL_RADIAL_MOTOR_STATE,
    initialPreset: 'ISOMETRIC',
    initialDrawerTab: 'INSPECT',
    inspectTab: 'INSPECT',
    webglErrorMessage: commonCopy.webglErrorGeneric,
    onInspectorOpenChange,
    createController: (mountEl, initState, cbs) =>
      new RadialMotorSceneController(mountEl, initState, cbs),
    controls,
    mapControls: (c, pid) => ({ ...c, selectedPartId: pid }),
  });

  const handleToggleCutaway = useCallback(() => {
    setCutawayOpen((prev) => {
      const next = !prev;
      handleFocusPreset(next ? 'STAR_CUTAWAY' : 'ISOMETRIC');
      if (next) {
        setSelectedPartId('oil_chambers');
      }
      return next;
    });
  }, [handleFocusPreset, setSelectedPartId]);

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
      <StudioCanvasStage
        locale={locale}
        canvasMountRef={canvasMountRef}
        canvasTestId="radial-motor-canvas-container"
        webglError={webglError}
        hoverInfo={hoverInfo}
        hoveredPart={hoveredPart}
      />

      {/* Organized One UI 8 Slide-Out Engineering Inspector Drawer */}
      <InspectorDrawerShell
        locale={locale}
        open={inspectorOpen}
        onClose={() => onInspectorOpenChange(false)}
        testId="radial-motor-inspector"
        ariaLabel={headerCopy.radialAria}
        widthClass="w-[408px]"
        title={headerCopy.radialTitle}
        subtitle="INTERMOT · 485 cc/tr · YV11 (Y03) · B5 (X05)"
        icon={<Gauge className="w-4 h-4" />}
        iconToneClass="bg-sky-500/12 text-sky-700 border-sky-500/25 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25"
        activeTab={drawerTab}
        onTabChange={(id) => setDrawerTab(id as 'INSPECT' | 'PARTS' | 'PHOTOS')}
        tabs={[
          { id: 'INSPECT', label: commonCopy.tabInspect, testId: 'radial-tab-inspect' },
          { id: 'PARTS', label: commonCopy.tabParts, count: RADIAL_MOTOR_PARTS.length, testId: 'radial-tab-parts' },
          { id: 'PHOTOS', label: commonCopy.tabPhotos, count: RADIAL_MOTOR_REFERENCE_ASSETS.length, testId: 'radial-tab-photos' },
        ]}
      >
        {drawerTab === 'INSPECT' && (
          <>
            <InspectorSection
              title={isFr ? 'Mesures Hydrauliques Live' : 'القياسات الهيدروليكية الحية'}
              meta={`${telemetry.torqueNm.toFixed(0)} N·m`}
              icon={<Zap className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0" />}
            >
              <div className="grid grid-cols-3 gap-2">
                <InspectorMetricCell
                  label={isFr ? 'Pression A/B' : 'الضغط A/B'}
                  value={`${telemetry.supplyPressureBar.toFixed(0)} Bar`}
                  valueClass="text-rose-600 dark:text-rose-300"
                />
                <InspectorMetricCell
                  label={isFr ? 'Vitesse Vis' : 'سرعة الفيس'}
                  value={`${telemetry.rpm.toFixed(1)} RPM`}
                  valueClass="text-sky-700 dark:text-sky-300"
                />
                <InspectorMetricCell
                  label={isFr ? 'Drain Carter' : 'تصريف Drain'}
                  value={`${telemetry.carterDrainBar.toFixed(1)} Bar`}
                  valueClass={drainDanger ? 'text-rose-600 dark:text-rose-300' : 'text-amber-700 dark:text-amber-300'}
                />
              </div>

              {drainDanger && (
                <div className="rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 dark:bg-rose-500/15 dark:border-rose-400/45 px-3 py-2 text-[11px] dark:text-rose-100 leading-snug">
                  {isFr
                    ? 'Alerte critique : pression Drain > 3 Bar (bouchage Drain) — risque éclatement Joint Spy !'
                    : 'تحذير حرج: ضغط تصريف العلبة تجاوز 3 Bar (انسداد خط Drain) — خطر انفجار مانع التسرب الأمامي (Joint Spy)!'}
                </div>
              )}

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
                  <span>{isFr ? 'Phase 5 cylindres (72°) :' : 'طور الأسطوانات الخمس (72°):'}</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300" dir="ltr">
                    B5 (X05): {telemetry.b5PulseActive ? 'PULSE ON' : 'LOW'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5 text-[10px] font-mono" dir="ltr">
                  {liveCylinderPhases.map((cyl) => {
                    const isRed = cyl.oilPhase === 'HIGH_PRESSURE';
                    const isBlue = cyl.oilPhase === 'RETURN';
                    return (
                      <div
                        key={cyl.index}
                        className={`rounded-xl py-1.5 px-1 text-center border ${
                          isRed
                            ? 'bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-500/20 dark:border-rose-400/50 dark:text-rose-200'
                            : isBlue
                              ? 'bg-sky-50 border-sky-300 text-sky-900 dark:bg-sky-500/20 dark:border-sky-400/50 dark:text-sky-200'
                              : 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400/45 dark:text-amber-200'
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
            </InspectorSection>

            {selectedPart ? (() => {
              const loc = localizeSubAssemblyPart(selectedPart, locale);
              return (
                <StudioPartInspectCard
                  title={loc.title}
                  frenchName={loc.secondaryTitle}
                  focusLabel={commonCopy.focusBtn}
                  contextLabel={isFr ? 'Circuit Hydraulique / Électrique' : 'الدائرة الهيدروليكية/الكهربائية'}
                  contextValue={selectedPart.hydraulicCircuit}
                  bodyText={loc.spec}
                  noteTitle={isFr ? 'Diagnostic & Maintenance' : 'توصية الصيانة والتشخيص'}
                  noteText={loc.note}
                  onFocus={() => handleFocusPreset(selectedPart.cameraPreset)}
                />
              );
            })() : (
              <InspectorSection>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {commonCopy.clickToInspectHint}
                </p>
              </InspectorSection>
            )}
          </>
        )}

        {drawerTab === 'PARTS' && (
          <InspectorSection
            title={
              isFr
                ? `Organes Moteur (${RADIAL_MOTOR_PARTS.length})`
                : `المكونات المعيارية للمحرك (${RADIAL_MOTOR_PARTS.length} أجزاء)`
            }
            icon={<Box className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />}
          >
            <StudioPartsList
              locale={locale}
              parts={RADIAL_MOTOR_PARTS}
              selectedPartId={selectedPartId}
              activeClassName="bg-sky-500/14 border border-sky-500/45 text-sky-950 dark:bg-sky-500/18 dark:border-sky-400/50 dark:text-sky-100"
              getTestId={(part) => `radial-part-btn-${part.id}`}
              onSelect={(part) => {
                const needsCutaway =
                  part.id === 'eccentric_cam' ||
                  part.id === 'pistons_conrods' ||
                  part.id === 'oil_chambers';
                const needsExterior =
                  part.id === 'rotary_distributor' ||
                  part.id === 'b5_rpm_sensor' ||
                  part.id === 'drain_plugs';
                setSelectedPartId(part.id);
                if (needsCutaway && !cutawayOpen) setCutawayOpen(true);
                if (needsExterior && cutawayOpen) setCutawayOpen(false);
                handleFocusPreset(part.cameraPreset);
                setDrawerTab('INSPECT');
              }}
            />
          </InspectorSection>
        )}

        {drawerTab === 'PHOTOS' && (
          <InspectorSection
            testId="standalone-motor-reference-photos"
            title={isFr ? 'Plans & Photos Locales (Offline)' : 'المراجع الهندسية والصور المحلية (Offline)'}
            icon={<ImageIcon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />}
          >
            <div className="grid grid-cols-2 gap-2.5">
              {RADIAL_MOTOR_REFERENCE_ASSETS.map((asset, idx) => (
                <StudioReferencePhotoCard
                  key={asset.id}
                  src={asset.path}
                  alt={asset.titleAr}
                  title={asset.titleAr}
                  onClick={() => setModalAssetPath(asset.path)}
                  className={`border-slate-900/10 hover:border-sky-500/50 dark:border-white/[0.08] dark:hover:border-sky-400/50 ${
                    idx === 2 ? 'col-span-2' : ''
                  }`}
                  imgClassName={`w-full ${
                    idx === 2 ? 'h-40' : 'h-28'
                  } object-contain p-1 ${asset.objectPositionClass} bg-white`}
                />
              ))}
            </div>
          </InspectorSection>
        )}
      </InspectorDrawerShell>

      {/* Unified Bottom Interactive Hydraulic Test Bench Dock */}
      <UnifiedControlDock
        locale={locale}
        title={headerCopy.radialDockTitle}
        icon={<Gauge className="w-3.5 h-3.5" />}
        accentClass="text-sky-700 dark:text-sky-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        positionClass={
          inspectorOpen ? 'right-3 left-3 lg:right-5 lg:left-[444px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="radial-control-dock"
        toggleTestId="radial-dock-toggle"
        telemetry={
          <>
            <span className="font-mono text-amber-700 dark:text-amber-300 whitespace-nowrap" dir="ltr">
              {telemetry.torqueNm.toFixed(0)} N·m · {telemetry.rpm.toFixed(1)} RPM ·{' '}
              {telemetry.supplyPressureBar.toFixed(0)} Bar
            </span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
              ·
            </span>
            <span
              className={`font-mono whitespace-nowrap ${
                drainDanger ? 'text-rose-600 dark:text-rose-300 font-bold' : 'text-emerald-700 dark:text-emerald-300'
              }`}
              dir="ltr"
            >
              DRAIN: {telemetry.carterDrainBar.toFixed(1)} Bar
            </span>
          </>
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-2">
          <DockSection
            label={isFr ? 'Commande & Simulation' : 'التشغيل والمحاكاة'}
            icon={<Power className="w-3.5 h-3.5" />}
            accentClass="text-emerald-700 dark:text-emerald-300"
          >
            <DockButton
              data-testid="radial-run-btn"
              aria-pressed={motorRunning}
              variant={motorRunning ? 'success' : 'primary'}
              onClick={() => setMotorRunning((v) => !v)}
            >
              <Power className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? motorRunning
                    ? 'Arrêter YV11 (ON)'
                    : 'Activer Vanne YV11'
                  : motorRunning
                    ? 'إيقاف YV11 (ON)'
                    : 'تشغيل صمام YV11'}
              </span>
            </DockButton>

            <DockButton
              data-testid="radial-direction-btn"
              variant="default"
              onClick={() =>
                setDirection((d) =>
                  d === 'REVERSE_CHARGE' ? 'FORWARD_PURGE' : 'REVERSE_CHARGE',
                )
              }
            >
              <RefreshCw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
              <span>
                {isFr
                  ? direction === 'REVERSE_CHARGE'
                    ? 'Dosage Bakélite ↺'
                    : 'Purge Inverse ↻'
                  : direction === 'REVERSE_CHARGE'
                    ? 'تعمير باكيليت ↺'
                    : 'تفريغ عكسي ↻'}
              </span>
            </DockButton>

            <DockButton
              data-testid="radial-slowmo-btn"
              aria-pressed={slowMotion}
              variant={slowMotion ? 'active' : 'default'}
              onClick={() => setSlowMotion((v) => !v)}
            >
              <span>{isFr ? 'Ralenti 0.25×' : 'بطيء 0.25×'}</span>
            </DockButton>
          </DockSection>

          <DockSection
            label={isFr ? 'Coupes & Défauts' : 'المقاطع والأعطال'}
            icon={<Scissors className="w-3.5 h-3.5" />}
            accentClass="text-amber-700 dark:text-amber-300"
          >
            <DockButton
              data-testid="radial-cutaway-btn"
              aria-pressed={cutawayOpen}
              variant={cutawayOpen ? 'cutaway' : 'default'}
              onClick={handleToggleCutaway}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? cutawayOpen
                    ? 'Fermer Coupe'
                    : 'Coupe Étoile 3D'
                  : cutawayOpen
                    ? 'إغلاق المقطع'
                    : 'مقطع نجمي 3D'}
              </span>
            </DockButton>

            <DockButton
              data-testid="radial-drain-fault-btn"
              aria-pressed={drainBlockedFault}
              variant={drainBlockedFault ? 'danger' : 'default'}
              onClick={() => setDrainBlockedFault((v) => !v)}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? drainBlockedFault
                    ? 'Débloquer Drain'
                    : 'Drain Bouché'
                  : drainBlockedFault
                    ? 'إصلاح Drain'
                    : 'انسداد Drain'}
              </span>
            </DockButton>
          </DockSection>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-2">
          <DockSection
            label={isFr ? 'Régulateur de Débit (Vitesse Vis · 0–10)' : 'منظّم التدفق (Vitesse Vis · 0–10)'}
            icon={<Sliders className="w-3.5 h-3.5" />}
            accentClass="text-sky-700 dark:text-sky-300"
          >
            <OneUiRangeSlider
              compact
              id="radial-flow-slider"
              testId="radial-flow-slider"
              label={isFr ? 'Grad. Valve Débit (P / T / Drain)' : 'تدريج صمام التدفق (P / T / Drain)'}
              ariaLabel={isFr ? 'Régulateur débit 0 à 10' : 'منظم التدفق 0 إلى 10 لسرعة اللولب'}
              icon={<Sliders className="w-3.5 h-3.5" />}
              readout={`${(flowValvePct / 10).toFixed(1)} · ${flowValvePct}%`}
              min={20}
              max={100}
              step={5}
              value={flowValvePct}
              onChange={setFlowValvePct}
              ticks={[
                { value: 20, label: '2.0' },
                { value: 60, label: '6.0' },
                { value: 100, label: '10.0' },
              ]}
            />
          </DockSection>

          <DockCameraRail
            locale={locale}
            label={commonCopy.cameraAnglesLabel}
            options={presetButtons.map((btn) => ({
              id: btn.id,
              label: btn.label,
              testId: `radial-preset-${btn.id}`,
            }))}
            activeId={activePreset}
            onSelect={handleFocusPreset}
            accentClass="text-sky-700 dark:text-sky-300"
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
