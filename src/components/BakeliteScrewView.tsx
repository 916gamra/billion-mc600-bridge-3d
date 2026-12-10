import React, { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Flame,
  Image as ImageIcon,
  Play,
  Scissors,
  Sliders,
  Thermometer,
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
  StudioSegmentedCapsules,
  useStudioSceneView,
} from './StudioViewCommon';
import {
  BAKELITE_SCREW_PARTS,
  BAKELITE_SCREW_REFERENCE_ASSETS,
  BAKELITE_THERMAL_LIMITS,
  BakeliteScrewCameraPresetId,
  BakeliteScrewPartId,
  BakeliteScrewPhase,
  BakeliteScrewState,
  INITIAL_BAKELITE_SCREW_STATE,
  findBakeliteScrewPartById,
} from '../three/assemblies/bakeliteScrewState';
import {
  BakeliteScrewHoverInfo,
  BakeliteScrewSceneController,
} from '../three/bakeliteScrewScene';

import {
  BAKELITE_SCREW_PHASES_I18N,
  BAKELITE_SCREW_PRESETS_I18N,
  SUB_ASSEMBLY_COMMON_I18N,
  SUB_ASSEMBLY_HEADERS_I18N,
  localizeSubAssemblyPart,
} from '../data/subAssembliesI18n';
import type { AppLocale } from '../utils/workspaceLocales';

interface BakeliteScrewViewProps {
  locale?: AppLocale;
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

export const BakeliteScrewView: React.FC<BakeliteScrewViewProps> = ({
  locale = 'ar',
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const isFr = locale === 'fr';
  const commonCopy = SUB_ASSEMBLY_COMMON_I18N[locale];
  const headerCopy = SUB_ASSEMBLY_HEADERS_I18N[locale];
  const presetButtons = BAKELITE_SCREW_PRESETS_I18N[locale];
  const phaseCopy = BAKELITE_SCREW_PHASES_I18N[locale];
  const [phase, setPhase] = useState<BakeliteScrewPhase>('DOSAGE');
  const [autoCycle, setAutoCycle] = useState(false);
  const [cutawayOpen, setCutawayOpen] = useState(true);
  const [slowMotion, setSlowMotion] = useState(false);
  const [nozzleRetracted, setNozzleRetracted] = useState(true);
  const [idleSpinFault, setIdleSpinFault] = useState(false);
  const [cooldown50Mode, setCooldown50Mode] = useState(false);
  const [oilTempSetpointC, setOilTempSetpointC] = useState(90);
  const [backPressureBar, setBackPressureBar] = useState(16);
  const [wornClapetFault, setWornClapetFault] = useState(false);

  const controlsBase = useMemo(
    () => ({
      phase,
      autoCycle,
      cutawayOpen,
      slowMotion,
      nozzleRetracted,
      idleSpinFault,
      cooldown50Mode,
      oilTempSetpointC,
      backPressureBar,
      wornClapetFault,
    }),
    [
      phase,
      autoCycle,
      cutawayOpen,
      slowMotion,
      nozzleRetracted,
      idleSpinFault,
      cooldown50Mode,
      oilTempSetpointC,
      backPressureBar,
      wornClapetFault,
    ],
  );

  const handleStateSync = useCallback((st: BakeliteScrewState) => {
    setPhase(st.phase);
    setNozzleRetracted(st.nozzleRetracted);
  }, []);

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
    BakeliteScrewState,
    BakeliteScrewPartId,
    BakeliteScrewHoverInfo,
    typeof controlsBase,
    BakeliteScrewCameraPresetId,
    BakeliteScrewSceneController,
    'INSPECT' | 'PARTS' | 'PHOTOS',
    typeof controlsBase & { selectedPartId: BakeliteScrewPartId | null }
  >({
    initialState: INITIAL_BAKELITE_SCREW_STATE,
    initialPreset: 'ISOMETRIC',
    initialDrawerTab: 'INSPECT',
    inspectTab: 'INSPECT',
    webglErrorMessage: commonCopy.webglErrorGeneric,
    onInspectorOpenChange,
    onStateSync: handleStateSync,
    createController: (mountEl, initState, cbs) =>
      new BakeliteScrewSceneController(mountEl, initState, cbs),
    controls: controlsBase,
    mapControls: (c, pid) => ({ ...c, selectedPartId: pid }),
  });

  const handleSetPhase = useCallback(
    (next: BakeliteScrewPhase) => {
      setAutoCycle(false);
      setIdleSpinFault(false);
      setPhase(next);
      if (next === 'INJECTION' || next === 'MAINTIEN') {
        setNozzleRetracted(false);
      }
      if (next === 'PURGE_AIR' || next === 'EJECTION' || next === 'CURE_HOLD') {
        setNozzleRetracted(true);
      }
      if (next === 'INJECTION') {
        setSelectedPartId('check_ring_clapet');
      } else if (next === 'EJECTION') {
        setSelectedPartId(null);
        handleFocusPreset('ISOMETRIC');
      } else if (next === 'PURGE_AIR') {
        setSelectedPartId(null);
      }
    },
    [handleFocusPreset, setSelectedPartId],
  );

  const selectedPart = useMemo(
    () => findBakeliteScrewPartById(selectedPartId),
    [selectedPartId],
  );
  const hoveredPart = useMemo(
    () => (hoverInfo ? findBakeliteScrewPartById(hoverInfo.partId) : null),
    [hoverInfo],
  );
  const activeModalAsset = useMemo(
    () => BAKELITE_SCREW_REFERENCE_ASSETS.find((a) => a.path === modalAssetPath) ?? null,
    [modalAssetPath],
  );

  const oilBandStatus =
    telemetry.thermalCureSeizure
      ? isFr
        ? 'Risque Prise Chimique (ALM-CURE)'
        : 'خطر التصلّب النهائي (ALM-CURE)'
      : cooldown50Mode
        ? isFr
          ? 'Refroidissement Arrêt Sécurité (50°C)'
          : 'وضع التبريد الآمن للتوقف (50°C)'
        : oilTempSetpointC < BAKELITE_THERMAL_LIMITS.minSafeOilC
          ? isFr
            ? 'Froid (< 80°C · malaxage dur)'
            : 'بارد (< 80°C · عجن صعب)'
          : oilTempSetpointC > BAKELITE_THERMAL_LIMITS.maxSafeOilC
            ? isFr
              ? 'Chaud (> 100°C · risque polymérisation)'
              : 'حار (> 100°C · خطر التصلّب)'
            : isFr
              ? 'Nominal Bakélite (80–100°C)'
              : 'مثالي للباكيليت (80–100°C)';

  const clapetStatusText =
    telemetry.clapetState === 'OPEN_DOSAGE'
      ? isFr
        ? 'Ouvert Avant (Passage matière)'
        : 'مفتوح للأمام (مرور المادة)'
      : telemetry.clapetState === 'LEAKING_WORN'
        ? isFr
          ? 'Fuite Arrière (Clapet usé !)'
          : 'تسريب خلفي (تآكل الكلابيط!)'
        : isFr
          ? 'Étanche 100% sur Siège'
          : 'مغلق 100% على Siège (مكبس إبرة)';

  return (
    <div
      data-testid="bakelite-screw-workspace"
      data-phase={telemetry.phase}
      data-clapet-state={telemetry.clapetState}
      data-worn-clapet={wornClapetFault ? 'true' : 'false'}
      data-cure-seizure={telemetry.thermalCureSeizure ? 'true' : 'false'}
      data-nozzle-retracted={telemetry.nozzleRetracted ? 'true' : 'false'}
      data-ejector-pct={Math.round(telemetry.ejectorNorm * 100)}
      data-mold-fill-pct={Math.round(telemetry.moldFillNorm * 100)}
      data-oil-flow-lpm={telemetry.oilFlowLpm.toFixed(1)}
      data-motor-rpm={telemetry.screwMotorRpm}
      data-hopper-powder-pct={Math.round(telemetry.hopperPowderNorm * 100)}
      data-part-drop={telemetry.partDropNorm.toFixed(2)}
      className="relative w-full h-full bg-[#0d1219]"
    >
      <StudioCanvasStage
        locale={locale}
        canvasMountRef={canvasMountRef}
        canvasTestId="bakelite-screw-canvas-container"
        webglError={webglError}
        hoverInfo={hoverInfo}
        hoveredPart={hoveredPart}
        tooltipMaxWidthClass="max-w-[300px]"
        tooltipRightClamp={310}
      />

      {/* Organized One UI 8 Slide-Out Engineering Inspector Drawer */}
      <InspectorDrawerShell
        locale={locale}
        open={inspectorOpen}
        onClose={() => onInspectorOpenChange(false)}
        testId="bakelite-screw-inspector"
        ariaLabel={headerCopy.screwAria}
        widthClass="w-[412px]"
        title={headerCopy.screwTitle}
        subtitle={headerCopy.screwSubtitle}
        icon={<Flame className="w-4 h-4" />}
        iconToneClass="bg-orange-500/12 text-orange-700 border-orange-500/25 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-400/25"
        activeTab={drawerTab}
        onTabChange={(id) => setDrawerTab(id as 'INSPECT' | 'PARTS' | 'PHOTOS')}
        tabs={[
          { id: 'INSPECT', label: isFr ? 'Thermique & Diag.' : 'الحرارة والفحص', testId: 'screw-tab-inspect' },
          { id: 'PARTS', label: commonCopy.tabParts, count: BAKELITE_SCREW_PARTS.length, testId: 'screw-tab-parts' },
          { id: 'PHOTOS', label: isFr ? 'Schémas' : 'المخططات', count: BAKELITE_SCREW_REFERENCE_ASSETS.length, testId: 'screw-tab-photos' },
        ]}
      >
        {drawerTab === 'INSPECT' && (
          <>
            <InspectorSection
              title={phaseCopy.labels[telemetry.phase]}
              meta={`${telemetry.meltTempC.toFixed(1)}°C`}
              icon={<Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />}
            >
              <div className="grid grid-cols-3 gap-2">
                <InspectorMetricCell
                  label={isFr ? 'Matelas' : 'الوسادة Matelas'}
                  value={`${Math.round(telemetry.meltCushionNorm * 120)} mm`}
                  valueClass="text-amber-700 dark:text-amber-300"
                />
                <InspectorMetricCell
                  label={isFr ? 'Moule 175°C' : 'القالب 175°C'}
                  value={`${Math.round(telemetry.moldFillNorm * 100)}%`}
                  valueClass={
                    wornClapetFault && telemetry.moldFillNorm > 0.1
                      ? 'text-rose-600 dark:text-rose-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }
                />
                <InspectorMetricCell
                  label={isFr ? 'Pression' : 'الضغط'}
                  value={`${telemetry.hydraulicPressureBar.toFixed(0)} Bar`}
                  valueClass="text-sky-700 dark:text-sky-300"
                />
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div
                  className={`rounded-2xl px-3 py-2 border flex items-center justify-between gap-2 ${
                    telemetry.clapetState === 'LEAKING_WORN'
                      ? 'bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-500/15 dark:border-rose-400/50 dark:text-rose-100'
                      : telemetry.clapetState === 'SEALED_INJECTION'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-500/14 dark:border-emerald-400/40 dark:text-emerald-100'
                        : 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-500/12 dark:border-amber-400/35 dark:text-amber-100'
                  }`}
                >
                  <span className="font-semibold">Clapet :</span>
                  <span>{clapetStatusText}</span>
                </div>

                <div
                  className={`rounded-2xl px-3 py-2 border flex items-center justify-between gap-2 ${
                    telemetry.thermalCureSeizure
                      ? 'bg-rose-50 border-rose-400 text-rose-900 dark:bg-rose-500/20 dark:border-rose-400 dark:text-rose-100 font-bold'
                      : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-800 dark:bg-black/25 dark:border-white/[0.07] dark:text-slate-200'
                  }`}
                >
                  <span className="text-slate-500 dark:text-slate-400">
                    {isFr ? 'Huile Fourreau :' : 'زيت التسخين:'}
                  </span>
                  <span>{oilBandStatus}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <InspectorMetricCell
                    label={isFr ? 'Pompe Huile' : 'مضخة الزيت'}
                    value={`${telemetry.oilFlowLpm.toFixed(1)} L/m`}
                    valueClass="text-orange-700 dark:text-orange-300"
                  />
                  <InspectorMetricCell
                    label={isFr ? 'Rotation Vis' : 'دوران اللولب'}
                    value={
                      telemetry.screwMotorRpm === 0
                        ? '0 (ARRÊT)'
                        : `${telemetry.screwMotorRpm} REV`
                    }
                    valueClass={telemetry.screwMotorRpm < 0 ? 'text-sky-700 dark:text-sky-300' : 'text-slate-500 dark:text-slate-400'}
                  />
                  <InspectorMetricCell
                    label={isFr ? 'Recul Buse' : 'فصل الفوهة'}
                    value={
                      telemetry.nozzleRetracted
                        ? isFr
                          ? 'Reculée'
                          : 'معزول'
                        : isFr
                          ? 'Contact 175°'
                          : 'ملتصق 175°'
                    }
                    valueClass={telemetry.nozzleRetracted ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}
                    ltr={false}
                  />
                  <InspectorMetricCell
                    label={isFr ? 'Éjection' : 'الطاردة Éjection'}
                    value={`${Math.round(telemetry.ejectorNorm * 100)}%`}
                    valueClass="text-sky-700 dark:text-sky-300"
                  />
                </div>
              </div>

              {telemetry.thermalCureSeizure && (
                <div className="rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 dark:bg-rose-500/18 dark:border-rose-400/55 px-3 py-2 text-[11px] dark:text-rose-100 leading-relaxed">
                  {isFr
                    ? 'ALM-CURE : la Bakélite a dépassé 116°C et polymérise dans le fourreau ! Arrêt rotation, activer refroidissement 50°C et Purge à l’air.'
                    : 'إنذار حرج (ALM-CURE): تجاوزت عجينة الباكيليت 116°C فتصلّبت كيميائياً داخل الأنبوب! أوقف التدوير في المكان نفسه، فعّل التبريد 50°C واخفض حرارة الزيت إلى 80–100°C مع إجراء Purge à l’air.'}
                </div>
              )}

              {wornClapetFault && (
                <div className="rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400/50 px-3 py-2 text-[11px] dark:text-amber-100 leading-relaxed">
                  {isFr
                    ? 'Clapet usé actif : fuite matière vers l’arrière entre Bague et Siège, chute Matelas à 0 et pièce incomplète (Short-Shot ≈ 66%) !'
                    : 'عطل الكلابيط نشط: لاحظ تسريب المادة للخلف بين الـ Bague والـ Siège، وهبوط الوسادة (Matelas) حتى الصفر مع خروج القطعة ناقصة (Short-Shot ≈ 66%)!'}
                </div>
              )}
            </InspectorSection>

            {selectedPart ? (() => {
              const loc = localizeSubAssemblyPart(selectedPart, locale);
              return (
                <StudioPartInspectCard
                  title={loc.title}
                  frenchName={loc.secondaryTitle}
                  focusLabel={commonCopy.focusBtn}
                  contextLabel={isFr ? 'Rôle Thermique & Mécanique' : 'الدور الحراري والميكانيكي'}
                  contextValue={selectedPart.thermalMechanicalRole}
                  contextValueClass="text-amber-800 dark:text-amber-200"
                  bodyText={loc.spec}
                  noteTitle={commonCopy.maintenanceNoteTitle}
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
                ? `Organes Vis (${BAKELITE_SCREW_PARTS.length})`
                : `المكونات المعيارية للولب (${BAKELITE_SCREW_PARTS.length} أجزاء)`
            }
            icon={<Box className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />}
          >
            <StudioPartsList
              locale={locale}
              parts={BAKELITE_SCREW_PARTS}
              selectedPartId={selectedPartId}
              activeClassName="bg-orange-500/14 border border-orange-500/45 text-orange-950 dark:bg-orange-500/18 dark:border-orange-400/50 dark:text-orange-100"
              getTestId={(part) => `screw-part-btn-${part.id}`}
              onSelect={(part) => {
                setSelectedPartId(part.id);
                if (
                  part.id === 'check_ring_clapet' ||
                  part.id === 'helical_screw' ||
                  part.id === 'melt_cushion_zone'
                ) {
                  setCutawayOpen(true);
                }
                handleFocusPreset(part.cameraPreset);
                setDrawerTab('INSPECT');
              }}
            />
          </InspectorSection>
        )}

        {drawerTab === 'PHOTOS' && (
          <InspectorSection
            testId="screw-reference-photos"
            title={isFr ? 'Schémas Référence (Offline)' : 'المخططات المرجعية المحلية (Offline)'}
            icon={<ImageIcon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />}
          >
            <div className="grid grid-cols-2 gap-2.5">
              {BAKELITE_SCREW_REFERENCE_ASSETS.map((asset) => (
                <StudioReferencePhotoCard
                  key={asset.id}
                  src={asset.path}
                  alt={asset.titleAr}
                  title={asset.titleAr}
                  onClick={() => setModalAssetPath(asset.path)}
                  className="border-slate-900/10 hover:border-orange-500/50 dark:border-white/[0.08] dark:hover:border-orange-400/50"
                  imgClassName={`w-full h-28 object-contain p-1 ${asset.objectPositionClass} bg-white`}
                />
              ))}
            </div>
          </InspectorSection>
        )}
      </InspectorDrawerShell>

      {/* Unified Bottom Interactive Bakelite Plasticizing Control Dock */}
      <UnifiedControlDock
        locale={locale}
        title={headerCopy.screwDockTitle}
        icon={<Flame className="w-3.5 h-3.5" />}
        accentClass="text-amber-700 dark:text-amber-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        positionClass={
          inspectorOpen ? 'right-3 left-3 lg:right-5 lg:left-[444px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="screw-control-dock"
        toggleTestId="screw-dock-toggle"
        telemetry={
          <>
            <span className="font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap" dir="ltr">
              OIL {oilTempSetpointC}°C ({telemetry.oilFlowLpm.toFixed(1)} L/m) → MELT{' '}
              {telemetry.meltTempC.toFixed(1)}°C
            </span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">
              ·
            </span>
            <span className="font-mono text-sky-700 dark:text-sky-300 whitespace-nowrap" dir="ltr">
              VIS: {telemetry.screwMotorRpm === 0 ? '0 RPM' : `${telemetry.screwMotorRpm} RPM`} · MATELAS:{' '}
              {Math.round(telemetry.meltCushionNorm * 120)}mm · MOULE:{' '}
              {Math.round(telemetry.moldFillNorm * 100)}%
            </span>
          </>
        }
      >
        <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-2">
          <DockSection
            label={isFr ? 'Phases d’injection & Simulation' : 'مراحل الحقن والمحاكاة'}
            icon={<Play className="w-3.5 h-3.5" />}
            accentClass="text-amber-700 dark:text-amber-300"
          >
            <DockButton
              data-testid="screw-auto-cycle-btn"
              aria-pressed={autoCycle}
              variant={autoCycle ? 'success' : 'primary'}
              onClick={() => {
                setIdleSpinFault(false);
                setAutoCycle((v) => {
                  const next = !v;
                  if (next && phase === 'IDLE') setPhase('DOSAGE');
                  return next;
                });
              }}
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? autoCycle
                    ? 'Cycle Auto ON'
                    : 'Cycle Complet'
                  : autoCycle
                    ? 'دورة أوتو ON'
                    : 'دورة كاملة'}
              </span>
            </DockButton>

            <StudioSegmentedCapsules
              ariaLabel={isFr ? 'Phases vis Bakélite' : 'مراحل لولب الباكيليت'}
              options={phaseCopy.options}
              activeId={phase}
              onSelect={handleSetPhase}
            />

            <DockButton
              data-testid="screw-recul-buse-btn"
              aria-pressed={nozzleRetracted}
              variant={nozzleRetracted ? 'success' : 'default'}
              onClick={() => setNozzleRetracted((v) => !v)}
            >
              <span>
                {isFr
                  ? nozzleRetracted
                    ? 'Recul Buse : Isolée'
                    : 'Recul Buse : Contact'
                  : nozzleRetracted
                    ? 'Recul Buse: معزولة'
                    : 'Recul Buse: ملتصقة'}
              </span>
            </DockButton>
          </DockSection>

          <DockSection
            label={isFr ? 'Coupes & Défauts' : 'المقاطع والأعطال'}
            icon={<Scissors className="w-3.5 h-3.5" />}
            accentClass="text-sky-700 dark:text-sky-300"
          >
            <DockButton
              data-testid="screw-cutaway-btn"
              aria-pressed={cutawayOpen}
              variant={cutawayOpen ? 'cutaway' : 'default'}
              onClick={() => setCutawayOpen((v) => !v)}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? cutawayOpen
                    ? 'Coupe Ouverte'
                    : 'Fermé'
                  : cutawayOpen
                    ? 'مقطع مفتوح'
                    : 'مغلق'}
              </span>
            </DockButton>

            <DockButton
              data-testid="screw-slowmo-btn"
              aria-pressed={slowMotion}
              variant={slowMotion ? 'active' : 'default'}
              onClick={() => setSlowMotion((v) => !v)}
            >
              <span>0.25×</span>
            </DockButton>

            <DockButton
              data-testid="screw-cooldown-50-btn"
              aria-pressed={cooldown50Mode}
              variant={cooldown50Mode ? 'active' : 'default'}
              onClick={() => {
                setCooldown50Mode((v) => {
                  const next = !v;
                  if (next) {
                    setIdleSpinFault(false);
                    setOilTempSetpointC(50);
                  } else {
                    setOilTempSetpointC(90);
                  }
                  return next;
                });
              }}
            >
              <span>
                {isFr
                  ? cooldown50Mode
                    ? 'Refroid. 50°C ON'
                    : 'Refroid. 50°C'
                  : cooldown50Mode
                    ? 'تبريد 50°C ON'
                    : 'تبريد 50°C'}
              </span>
            </DockButton>

            <DockButton
              data-testid="screw-worn-clapet-btn"
              aria-pressed={wornClapetFault}
              variant={wornClapetFault ? 'danger' : 'default'}
              onClick={() => setWornClapetFault((v) => !v)}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {isFr
                  ? wornClapetFault
                    ? 'Changer Clapet'
                    : 'Clapet Usé'
                  : wornClapetFault
                    ? 'استبدال الكلابيط'
                    : 'تآكل الكلابيط'}
              </span>
            </DockButton>

            <DockButton
              data-testid="screw-idle-spin-btn"
              aria-pressed={idleSpinFault}
              variant={idleSpinFault ? 'danger' : 'default'}
              onClick={() => {
                setAutoCycle(false);
                setIdleSpinFault((v) => {
                  const next = !v;
                  if (next) {
                    setCooldown50Mode(false);
                    setPhase('IDLE');
                  }
                  return next;
                });
              }}
            >
              <span>
                {isFr
                  ? idleSpinFault
                    ? 'Stop Danger !'
                    : 'Rotation Sur Place'
                  : idleSpinFault
                    ? 'إيقاف الخطر!'
                    : 'تدوير في مكانه'}
              </span>
            </DockButton>
          </DockSection>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-2">
          <DockSection
            label={isFr ? 'Réglage Huile & Contre-Pression' : 'ضبط الحرارة والضغط المعاكس'}
            icon={<Sliders className="w-3.5 h-3.5" />}
            accentClass="text-orange-700 dark:text-orange-300"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full min-w-0">
              <OneUiRangeSlider
                compact
                id="screw-oil-temp-slider"
                testId="screw-oil-temp-slider"
                label={isFr ? 'Temp. Huile (80–100°C)' : 'حرارة الزيت (80–100°C)'}
                ariaLabel={isFr ? 'Température huile chauffage' : 'درجة حرارة زيت تسخين الأسطوانة'}
                icon={<Thermometer className="w-3.5 h-3.5" />}
                readout={`${oilTempSetpointC}°C`}
                readoutTone={
                  oilTempSetpointC >= 112
                    ? 'danger'
                    : oilTempSetpointC >= 80 && oilTempSetpointC <= 100
                      ? 'ok'
                      : 'warn'
                }
                min={50}
                max={125}
                step={1}
                value={oilTempSetpointC}
                onChange={(val) => {
                  setCooldown50Mode(val <= 55);
                  setOilTempSetpointC(val);
                }}
                ticks={[
                  { value: 50, label: '50°' },
                  { value: 90, label: '90°' },
                  { value: 125, label: '125°' },
                ]}
              />

              <OneUiRangeSlider
                compact
                id="screw-backpressure-slider"
                testId="screw-backpressure-slider"
                label={isFr ? 'Contre-Pression' : 'الضغط المعاكس'}
                ariaLabel={isFr ? 'Contre-pression dosage' : 'الضغط المعاكس أثناء التعمار'}
                icon={<Sliders className="w-3.5 h-3.5" />}
                readout={`${backPressureBar} Bar`}
                min={5}
                max={35}
                step={1}
                value={backPressureBar}
                onChange={setBackPressureBar}
                ticks={[
                  { value: 5, label: '5' },
                  { value: 20, label: '20' },
                  { value: 35, label: '35 Bar' },
                ]}
              />
            </div>
          </DockSection>

          <DockCameraRail
            locale={locale}
            label={commonCopy.cameraAnglesLabel}
            options={presetButtons.map((btn) => ({
              id: btn.id,
              label: btn.label,
              testId: `screw-preset-${btn.id}`,
            }))}
            activeId={activePreset}
            onSelect={handleFocusPreset}
            accentClass="text-amber-700 dark:text-amber-300"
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
