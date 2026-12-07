import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Crosshair,
  Flame,
  Image as ImageIcon,
  Play,
  Scissors,
  Sliders,
  Thermometer,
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
  InspectorMetricCell,
  InspectorSection,
} from './InspectorShell';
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

interface BakeliteScrewViewProps {
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

const PRESET_BUTTONS: { id: BakeliteScrewCameraPresetId; label: string }[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'ZONES_SIDE', label: 'المناطق الثلاث' },
  { id: 'CLAPET_CLOSEUP', label: 'مقطع الكلابيط' },
  { id: 'OIL_JACKET', label: 'أنابيب الزيت 90°' },
];

const PHASE_LABELS: Record<BakeliteScrewPhase, string> = {
  IDLE: 'توقف / استعداد',
  DOSAGE: 'تعمار وتلدين (Dosage)',
  INJECTION: 'حقن داخل القالب (Injection)',
  MAINTIEN: 'ضغط مستمر (Maintien)',
  CURE_HOLD: 'تصلّب داخل القالب 175°C',
  PURGE_AIR: 'تفريغ في الهواء (Purge à l’air)',
  EJECTION: 'قذف بالطاردة والروسورات (Éjection)',
};

export const BakeliteScrewView: React.FC<BakeliteScrewViewProps> = ({
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<BakeliteScrewSceneController | null>(null);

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
  const [telemetry, setTelemetry] = useState<BakeliteScrewState>(
    INITIAL_BAKELITE_SCREW_STATE,
  );
  const [selectedPartId, setSelectedPartId] = useState<BakeliteScrewPartId | null>(null);
  const [hoverInfo, setHoverInfo] = useState<BakeliteScrewHoverInfo | null>(null);
  const [activePreset, setActivePreset] = useState<BakeliteScrewCameraPresetId>('ISOMETRIC');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'INSPECT' | 'PARTS' | 'PHOTOS'>('INSPECT');
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: BakeliteScrewPartId | null) => {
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
    onHoverPart: (info: BakeliteScrewHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: BakeliteScrewState) => {
      setTelemetry(st);
      setPhase(st.phase);
      setNozzleRetracted(st.nozzleRetracted);
    },
    onWebglError: (msg: string) => setWebglError(msg),
  });
  callbacksRef.current = {
    onSelectPart: handleSelectPart,
    onHoverPart: (info: BakeliteScrewHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: BakeliteScrewState) => {
      setTelemetry(st);
      setPhase(st.phase);
      setNozzleRetracted(st.nozzleRetracted);
    },
    onWebglError: (msg: string) => setWebglError(msg),
  };

  // Mount isolated standalone WebGL scene once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return undefined;

    try {
      const controller = new BakeliteScrewSceneController(
        mountEl,
        INITIAL_BAKELITE_SCREW_STATE,
        {
          onSelectPart: (pid) => callbacksRef.current.onSelectPart(pid),
          onHoverPart: (info) => callbacksRef.current.onHoverPart(info),
          onStateUpdate: (st) => callbacksRef.current.onStateUpdate(st),
          onWebglError: (msg) => callbacksRef.current.onWebglError(msg),
        },
      );
      controllerRef.current = controller;
      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch {
      setWebglError('تعذّر تشغيل العرض ثلاثي الأبعاد للولب الباكيليت على هذا الجهاز.');
      return undefined;
    }
  }, []);

  // Push reactive controls to Three.js controller
  useEffect(() => {
    controllerRef.current?.applyControls({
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
      selectedPartId,
    });
  }, [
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
    selectedPartId,
  ]);

  const handleFocusPreset = useCallback((preset: BakeliteScrewCameraPresetId) => {
    setActivePreset(preset);
    controllerRef.current?.focusPreset(preset);
  }, []);

  const handleSetPhase = useCallback((next: BakeliteScrewPhase) => {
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
      setActivePreset('ISOMETRIC');
      controllerRef.current?.focusPreset('ISOMETRIC');
    } else if (next === 'PURGE_AIR') {
      setSelectedPartId(null);
    }
  }, []);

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
      ? 'خطر التصلّب النهائي (ALM-CURE)'
      : cooldown50Mode
        ? 'وضع التبريد الآمن للتوقف (50°C)'
        : oilTempSetpointC < BAKELITE_THERMAL_LIMITS.minSafeOilC
          ? 'بارد (< 80°C · عجن صعب)'
          : oilTempSetpointC > BAKELITE_THERMAL_LIMITS.maxSafeOilC
            ? 'حار (> 100°C · خطر التصلّب)'
            : 'مثالي للباكيليت (80–100°C)';

  const clapetStatusArabic =
    telemetry.clapetState === 'OPEN_DOSAGE'
      ? 'مفتوح للأمام (مرور المادة)'
      : telemetry.clapetState === 'LEAKING_WORN'
        ? 'تسريب خلفي (تآكل الكلابيط!)'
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
      {/* Full-viewport 3D Canvas */}
      <div
        ref={canvasMountRef}
        data-testid="bakelite-screw-canvas-container"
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
          className="fixed z-30 pointer-events-none px-3 py-1.5 rounded-lg bg-[#0d131c]/95 border border-slate-700 shadow-xl max-w-[300px]"
          style={{
            left: Math.min(hoverInfo.screenX + 14, window.innerWidth - 310),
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
        testId="bakelite-screw-inspector"
        ariaLabel="مفتش لولب التلدين والكلابيط المانع للرجوع"
        widthClass="w-[412px]"
        title="لولب الحقن والكلابيط"
        subtitle="Bakélite Thermodur · Huile 80–100°C · Clapet Bague/Siège"
        icon={<Flame className="w-4 h-4" />}
        iconToneClass="bg-orange-500/15 text-orange-300 border-orange-400/25"
        activeTab={drawerTab}
        onTabChange={(id) => setDrawerTab(id as 'INSPECT' | 'PARTS' | 'PHOTOS')}
        tabs={[
          { id: 'INSPECT', label: 'الحرارة والفحص', testId: 'screw-tab-inspect' },
          { id: 'PARTS', label: 'المكونات', count: BAKELITE_SCREW_PARTS.length, testId: 'screw-tab-parts' },
          { id: 'PHOTOS', label: 'المخططات', count: BAKELITE_SCREW_REFERENCE_ASSETS.length, testId: 'screw-tab-photos' },
        ]}
      >
        {drawerTab === 'INSPECT' && (
          <>
            <InspectorSection
              title={PHASE_LABELS[telemetry.phase]}
              meta={`${telemetry.meltTempC.toFixed(1)}°C`}
              icon={<Flame className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
            >
              <div className="grid grid-cols-3 gap-2">
                <InspectorMetricCell
                  label="الوسادة Matelas"
                  value={`${Math.round(telemetry.meltCushionNorm * 120)} mm`}
                  valueClass="text-amber-300"
                />
                <InspectorMetricCell
                  label="القالب 175°C"
                  value={`${Math.round(telemetry.moldFillNorm * 100)}%`}
                  valueClass={
                    wornClapetFault && telemetry.moldFillNorm > 0.1
                      ? 'text-rose-300'
                      : 'text-emerald-300'
                  }
                />
                <InspectorMetricCell
                  label="الضغط"
                  value={`${telemetry.hydraulicPressureBar.toFixed(0)} Bar`}
                  valueClass="text-sky-300"
                />
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div
                  className={`rounded-2xl px-3 py-2 border flex items-center justify-between gap-2 ${
                    telemetry.clapetState === 'LEAKING_WORN'
                      ? 'bg-rose-500/15 border-rose-400/50 text-rose-100'
                      : telemetry.clapetState === 'SEALED_INJECTION'
                        ? 'bg-emerald-500/14 border-emerald-400/40 text-emerald-100'
                        : 'bg-amber-500/12 border-amber-400/35 text-amber-100'
                  }`}
                >
                  <span className="font-semibold">الكلابيط (Clapet):</span>
                  <span>{clapetStatusArabic}</span>
                </div>

                <div
                  className={`rounded-2xl px-3 py-2 border flex items-center justify-between gap-2 ${
                    telemetry.thermalCureSeizure
                      ? 'bg-rose-500/20 border-rose-400 text-rose-100 font-bold'
                      : 'bg-black/25 border-white/[0.07] text-slate-200'
                  }`}
                >
                  <span className="text-slate-400">زيت التسخين:</span>
                  <span>{oilBandStatus}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <InspectorMetricCell
                    label="مضخة الزيت"
                    value={`${telemetry.oilFlowLpm.toFixed(1)} L/m`}
                    valueClass="text-orange-300"
                  />
                  <InspectorMetricCell
                    label="دوران اللولب"
                    value={
                      telemetry.screwMotorRpm === 0
                        ? '0 (ARRÊT)'
                        : `${telemetry.screwMotorRpm} REV`
                    }
                    valueClass={telemetry.screwMotorRpm < 0 ? 'text-sky-300' : 'text-slate-400'}
                  />
                  <InspectorMetricCell
                    label="فصل الفوهة"
                    value={telemetry.nozzleRetracted ? 'معزول' : 'ملتصق 175°'}
                    valueClass={telemetry.nozzleRetracted ? 'text-emerald-300' : 'text-amber-300'}
                    ltr={false}
                  />
                  <InspectorMetricCell
                    label="الطاردة Éjection"
                    value={`${Math.round(telemetry.ejectorNorm * 100)}%`}
                    valueClass="text-sky-300"
                  />
                </div>
              </div>

              {telemetry.thermalCureSeizure && (
                <div className="rounded-2xl bg-rose-500/18 border border-rose-400/55 px-3 py-2 text-[11px] text-rose-100 leading-relaxed">
                  إنذار حرج (ALM-CURE): تجاوزت عجينة الباكيليت 116°C فتصلّبت كيميائياً
                  داخل الأنبوب! أوقف التدوير في المكان نفسه، فعّل التبريد 50°C واخفض حرارة
                  الزيت إلى 80–100°C مع إجراء Purge à l’air.
                </div>
              )}

              {wornClapetFault && (
                <div className="rounded-2xl bg-amber-500/15 border border-amber-400/50 px-3 py-2 text-[11px] text-amber-100 leading-relaxed">
                  عطل الكلابيط نشط: لاحظ تسريب المادة للخلف بين الـ Bague والـ Siège،
                  وهبوط الوسادة (Matelas) حتى الصفر مع خروج القطعة ناقصة (Short-Shot ≈ 66%)!
                </div>
              )}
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
                  <span className="text-slate-400">الدور الحراري والميكانيكي: </span>
                  <span className="text-amber-200">{selectedPart.thermalMechanicalRole}</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{selectedPart.spec}</p>
                <div className="p-3 rounded-2xl bg-amber-500/[0.08] border border-amber-400/25 text-xs text-amber-100/90 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300 mb-1">
                    <Wrench className="w-3.5 h-3.5" />
                    <span>توصية التشغيل والصيانة</span>
                  </div>
                  {selectedPart.maintenanceNote}
                </div>
              </InspectorSection>
            ) : (
              <InspectorSection>
                <p className="text-xs text-slate-300 leading-relaxed">
                  انقر على أي جزء في المجسم ثلاثي الأبعاد (القمع، الأنبوب، لفائف النحاس،
                  اللولب، الكلابيط الذهبي، أو القالب الساخن) لعرض شرحه الهندسي.
                </p>
              </InspectorSection>
            )}
          </>
        )}

        {drawerTab === 'PARTS' && (
          <InspectorSection
            title={`المكونات المعيارية للولب (${BAKELITE_SCREW_PARTS.length} أجزاء)`}
            icon={<Box className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
          >
            <div className="space-y-1.5">
              {BAKELITE_SCREW_PARTS.map((part) => {
                const active = selectedPartId === part.id;
                return (
                  <button
                    key={part.id}
                    type="button"
                    data-testid={`screw-part-btn-${part.id}`}
                    onClick={() => {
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
                    className={`w-full px-3 py-2.5 rounded-2xl text-right flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-orange-500/18 border border-orange-400/50 text-orange-100'
                        : 'oneui-soft-row text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {part.arabicTitle}
                      </div>
                      <div
                        className="text-[10px] font-mono text-slate-400 truncate mt-0.5"
                        dir="ltr"
                      >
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
            testId="screw-reference-photos"
            title="المخططات المرجعية المحلية (Offline)"
            icon={<ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
          >
            <div className="grid grid-cols-2 gap-2.5">
              {BAKELITE_SCREW_REFERENCE_ASSETS.map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setModalAssetPath(asset.path)}
                  className="group rounded-2xl bg-black/30 border border-white/[0.08] hover:border-orange-400/50 overflow-hidden text-right cursor-pointer transition-colors"
                >
                  <img
                    src={asset.path}
                    alt={asset.titleAr}
                    loading="lazy"
                    decoding="async"
                    className={`w-full h-28 object-contain p-1 ${asset.objectPositionClass} bg-white`}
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

      {/* Unified Bottom Interactive Bakelite Plasticizing Control Dock */}
      <UnifiedControlDock
        title="مختبر لولب الباكيليت والكلابيط (Vis + Clapet)"
        icon={<Flame className="w-3.5 h-3.5" />}
        accentClass="text-amber-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        positionClass={
          inspectorOpen ? 'right-4 left-4 lg:left-[440px]' : 'inset-x-3 lg:inset-x-5'
        }
        dockTestId="screw-control-dock"
        toggleTestId="screw-dock-toggle"
        telemetry={
          <>
            <span className="font-mono text-slate-200" dir="ltr">
              OIL {oilTempSetpointC}°C ({telemetry.oilFlowLpm.toFixed(1)} L/m) → MELT{' '}
              {telemetry.meltTempC.toFixed(1)}°C
            </span>
            <span className="font-mono text-sky-300" dir="ltr">
              VIS: {telemetry.screwMotorRpm === 0 ? '0 RPM' : `${telemetry.screwMotorRpm} RPM (عكسي)`} · MATELAS:{' '}
              {Math.round(telemetry.meltCushionNorm * 120)}mm · MOULE:{' '}
              {Math.round(telemetry.moldFillNorm * 100)}% · TRÉMIE:{' '}
              {Math.round(telemetry.hopperPowderNorm * 100)}%
            </span>
          </>
        }
      >
        {/* Row 1: Injection Phases & Cycle | Cutaways & Fault Lab */}
        <div className="flex flex-wrap items-stretch gap-2">
          <DockSection
            label="مراحل الحقن والمحاكاة"
            icon={<Play className="w-3.5 h-3.5" />}
            accentClass="text-amber-300"
            className="flex-1 min-w-[440px]"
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
              <span>{autoCycle ? 'دورة أوتو ON' : 'دورة كاملة'}</span>
            </DockButton>

            <div
              role="group"
              aria-label="مراحل لولب الباكيليت"
              className="oneui-capsule-track rounded-full p-0.5 inline-flex items-center gap-0.5 flex-wrap max-w-full"
            >
              {(
                [
                  { id: 'DOSAGE', testId: 'screw-phase-dosage', label: '1. تعمار' },
                  { id: 'INJECTION', testId: 'screw-phase-injection', label: '2. حقن' },
                  { id: 'MAINTIEN', testId: 'screw-phase-maintien', label: '3. ضغط' },
                  { id: 'PURGE_AIR', testId: 'screw-phase-purge', label: '4. تفريغ' },
                  { id: 'EJECTION', testId: 'screw-phase-ejection', label: '5. قذف' },
                ] as const
              ).map((step) => {
                const active = phase === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    data-testid={step.testId}
                    aria-pressed={active}
                    onClick={() => handleSetPhase(step.id)}
                    className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'oneui-active-capsule'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                    }`}
                  >
                    {step.label}
                  </button>
                );
              })}
            </div>

            <DockButton
              data-testid="screw-recul-buse-btn"
              aria-pressed={nozzleRetracted}
              variant={nozzleRetracted ? 'success' : 'default'}
              onClick={() => setNozzleRetracted((v) => !v)}
            >
              <span>{nozzleRetracted ? 'Recul Buse: معزولة' : 'Recul Buse: ملتصقة'}</span>
            </DockButton>
          </DockSection>

          <DockSection
            label="المقاطع والأعطال"
            icon={<Scissors className="w-3.5 h-3.5" />}
            accentClass="text-sky-300"
          >
            <DockButton
              data-testid="screw-cutaway-btn"
              aria-pressed={cutawayOpen}
              variant={cutawayOpen ? 'cutaway' : 'default'}
              onClick={() => setCutawayOpen((v) => !v)}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{cutawayOpen ? 'مقطع مفتوح' : 'مغلق'}</span>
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
              <span>{cooldown50Mode ? 'تبريد 50°C ON' : 'تبريد 50°C'}</span>
            </DockButton>

            <DockButton
              data-testid="screw-worn-clapet-btn"
              aria-pressed={wornClapetFault}
              variant={wornClapetFault ? 'danger' : 'default'}
              onClick={() => setWornClapetFault((v) => !v)}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{wornClapetFault ? 'استبدال الكلابيط' : 'تآكل الكلابيط'}</span>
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
              <span>{idleSpinFault ? 'إيقاف الخطر!' : 'تدوير في مكانه'}</span>
            </DockButton>
          </DockSection>
        </div>

        {/* Row 2: Thermal & Back-Pressure Sliders | Standardized Camera Rail */}
        <div className="flex flex-wrap items-stretch gap-2">
          <DockSection
            label="ضبط الحرارة والضغط المعاكس"
            icon={<Sliders className="w-3.5 h-3.5" />}
            accentClass="text-orange-300"
            className="flex-1 min-w-[360px]"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full px-1 py-0.5 text-[11px]">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="screw-oil-temp-slider"
                  className="inline-flex items-center gap-1 text-slate-300 shrink-0"
                >
                  <Thermometer className="w-3.5 h-3.5 text-orange-400" />
                  <span>الزيت (80–100°C):</span>
                </label>
                <input
                  id="screw-oil-temp-slider"
                  data-testid="screw-oil-temp-slider"
                  type="range"
                  min={50}
                  max={125}
                  step={1}
                  value={oilTempSetpointC}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setCooldown50Mode(val <= 55);
                    setOilTempSetpointC(val);
                  }}
                  className="flex-1 accent-orange-400 cursor-pointer"
                />
                <span
                  className={`font-mono w-10 text-left font-bold ${
                    oilTempSetpointC >= 112
                      ? 'text-rose-300'
                      : oilTempSetpointC >= 80 && oilTempSetpointC <= 100
                        ? 'text-emerald-300'
                        : 'text-amber-300'
                  }`}
                  dir="ltr"
                >
                  {oilTempSetpointC}°C
                </span>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="screw-backpressure-slider"
                  className="inline-flex items-center gap-1 text-slate-300 shrink-0"
                >
                  <Sliders className="w-3.5 h-3.5 text-sky-400" />
                  <span>الضغط المعاكس:</span>
                </label>
                <input
                  id="screw-backpressure-slider"
                  data-testid="screw-backpressure-slider"
                  type="range"
                  min={5}
                  max={35}
                  step={1}
                  value={backPressureBar}
                  onChange={(e) => setBackPressureBar(Number(e.target.value))}
                  className="flex-1 accent-sky-400 cursor-pointer"
                />
                <span className="font-mono font-bold text-sky-300 w-12 text-left" dir="ltr">
                  {backPressureBar} Bar
                </span>
              </div>
            </div>
          </DockSection>

          <DockCameraRail
            options={PRESET_BUTTONS.map((btn) => ({
              id: btn.id,
              label: btn.label,
              testId: `screw-preset-${btn.id}`,
            }))}
            activeId={activePreset}
            onSelect={handleFocusPreset}
            accentClass="text-amber-300"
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
