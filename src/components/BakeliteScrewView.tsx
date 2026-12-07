import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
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
import { UnifiedControlDock } from './UnifiedControlDock';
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
  const [modalAssetPath, setModalAssetPath] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: BakeliteScrewPartId | null) => {
      setSelectedPartId(partId);
      if (partId) {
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
          data-testid="bakelite-screw-inspector"
          aria-label="مفتش لولب التلدين والكلابيط المانع للرجوع"
          className="fixed top-14 left-0 bottom-0 z-20 w-[405px] max-w-[92vw] bg-[#101722] border-r border-slate-800 flex flex-col shadow-2xl"
        >
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#131c2a]">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-100 truncate">
                لولب الحقن والكلابيط (Vis de Plastification)
              </h2>
              <p className="text-[11px] text-amber-300 font-mono truncate" dir="ltr">
                Bakélite Thermodur · Huile 80–100°C · Clapet Bague/Siège
              </p>
            </div>
            <button
              type="button"
              onClick={() => onInspectorOpenChange(false)}
              aria-label="إغلاق مفتش لولب الحقن"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Live Bakelite Thermal & Clapet Telemetry Card */}
            <div className="rounded-xl bg-[#141d2c] border border-slate-700/80 p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{PHASE_LABELS[telemetry.phase]}</span>
                </span>
                <span className="font-mono text-slate-200" dir="ltr">
                  {telemetry.meltTempC.toFixed(1)}°C
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono" dir="ltr">
                <div className="px-2 py-1.5 rounded-md bg-[#0d1420] border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400">MATELAS</div>
                  <div className="text-amber-300 font-bold">
                    {Math.round(telemetry.meltCushionNorm * 120)} mm
                  </div>
                </div>
                <div className="px-2 py-1.5 rounded-md bg-[#0d1420] border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400">MOULE 175°C</div>
                  <div
                    className={`font-bold ${
                      wornClapetFault && telemetry.moldFillNorm > 0.1
                        ? 'text-rose-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {Math.round(telemetry.moldFillNorm * 100)}%
                  </div>
                </div>
                <div className="px-2 py-1.5 rounded-md bg-[#0d1420] border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400">PRESSION</div>
                  <div className="text-sky-300 font-bold">
                    {telemetry.hydraulicPressureBar.toFixed(0)} Bar
                  </div>
                </div>
              </div>

              {/* Clapet Valve & Thermal Band Readouts */}
              <div className="space-y-1.5 text-[11px]">
                <div
                  className={`rounded-lg px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                    telemetry.clapetState === 'LEAKING_WORN'
                      ? 'bg-rose-950/60 border-rose-500 text-rose-100'
                      : telemetry.clapetState === 'SEALED_INJECTION'
                        ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-100'
                        : 'bg-amber-950/40 border-amber-500/50 text-amber-100'
                  }`}
                >
                  <span className="font-semibold">الكلابيط (Clapet):</span>
                  <span>{clapetStatusArabic}</span>
                </div>

                <div
                  className={`rounded-lg px-2.5 py-1.5 border flex items-center justify-between gap-2 ${
                    telemetry.thermalCureSeizure
                      ? 'bg-rose-950/75 border-rose-500 text-rose-100 font-bold'
                      : 'bg-[#0d1420] border-slate-800 text-slate-200'
                  }`}
                >
                  <span className="text-slate-400">زيت التسخين:</span>
                  <span>{oilBandStatus}</span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]" dir="ltr">
                  <div className="rounded-lg px-2.5 py-1.5 bg-[#0d1420] border border-slate-800 flex items-center justify-between">
                    <span className="text-slate-400">POMPE</span>
                    <span className="text-orange-300 font-bold">
                      {telemetry.oilFlowLpm.toFixed(1)} L/m
                    </span>
                  </div>
                  <div className="rounded-lg px-2.5 py-1.5 bg-[#0d1420] border border-slate-800 flex items-center justify-between">
                    <span className="text-slate-400">VIS RPM</span>
                    <span
                      className={`font-bold ${
                        telemetry.screwMotorRpm < 0
                          ? 'text-sky-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {telemetry.screwMotorRpm === 0
                        ? '0 (ARRÊT)'
                        : `${telemetry.screwMotorRpm} REV`}
                    </span>
                  </div>
                  <div className="rounded-lg px-2.5 py-1.5 bg-[#0d1420] border border-slate-800 flex items-center justify-between">
                    <span className="text-slate-400">RECUL BUSE</span>
                    <span
                      className={`font-bold ${
                        telemetry.nozzleRetracted ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {telemetry.nozzleRetracted ? 'معزول (ISOLÉ)' : 'ملتصق (175°C)'}
                    </span>
                  </div>
                  <div className="rounded-lg px-2.5 py-1.5 bg-[#0d1420] border border-slate-800 flex items-center justify-between">
                    <span className="text-slate-400">ÉJECTION</span>
                    <span className="text-sky-300 font-bold">
                      {Math.round(telemetry.ejectorNorm * 100)}%
                    </span>
                  </div>
                </div>
              </div>

              {telemetry.thermalCureSeizure && (
                <div className="rounded-lg bg-rose-950/70 border border-rose-500 px-2.5 py-2 text-[11px] text-rose-100 leading-relaxed">
                  إنذار حرج (ALM-CURE): تجاوزت عجينة الباكيليت 116°C فتصلّبت كيميائياً
                  داخل الأنبوب! أوقف التدوير في المكان نفسه، فعّل التبريد 50°C واخفض حرارة
                  الزيت إلى 80–100°C مع إجراء Purge à l’air.
                </div>
              )}

              {wornClapetFault && (
                <div className="rounded-lg bg-amber-950/55 border border-amber-500/70 px-2.5 py-2 text-[11px] text-amber-100 leading-relaxed">
                  عطل الكلابيط نشط: لاحظ تسريب المادة للخلف بين الـ Bague والـ Siège،
                  وهبوط الوسادة (Matelas) حتى الصفر مع خروج القطعة ناقصة (Short-Shot ≈ 66%)!
                </div>
              )}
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
                  <span className="text-slate-400">الدور الحراري والميكانيكي: </span>
                  <span className="text-amber-200">{selectedPart.thermalMechanicalRole}</span>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{selectedPart.spec}</p>

                <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-800/50 text-xs text-amber-100/90 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-300 mb-1">
                    <Wrench className="w-3.5 h-3.5" />
                    <span>توصية التشغيل والصيانة</span>
                  </div>
                  {selectedPart.maintenanceNote}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#141d2b] border border-slate-800 p-3 text-xs text-slate-300 leading-relaxed">
                انقر على أي جزء في المجسم ثلاثي الأبعاد (القمع، الأنبوب، لفائف النحاس،
                اللولب، الكلابيط الذهبي، غرفة الوسادة، أو القالب الساخن) لعرض شرحه الهندسي.
              </div>
            )}

            {/* Sub-Parts Interactive Catalog */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Box className="w-3.5 h-3.5 text-amber-400" />
                <span>المكونات المعيارية للولب ({BAKELITE_SCREW_PARTS.length} أجزاء)</span>
              </div>
              <div className="rounded-xl bg-[#131b27] border border-slate-800 divide-y divide-slate-800/70 overflow-hidden">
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
                      }}
                      className={`w-full px-3 py-2 text-right flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1c2a3f] text-amber-200'
                          : 'hover:bg-[#182233] text-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">
                          {part.arabicTitle}
                        </div>
                        <div
                          className="text-[10px] font-mono text-slate-400 truncate"
                          dir="ltr"
                        >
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

            {/* Offline Technical Reference Diagrams */}
            <div data-testid="screw-reference-photos" className="space-y-2">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                <span>المخططات المرجعية المحلية (4 صور Offline)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {BAKELITE_SCREW_REFERENCE_ASSETS.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => setModalAssetPath(asset.path)}
                    className="group rounded-lg bg-[#141d2b] border border-slate-800 hover:border-amber-400/60 overflow-hidden text-right cursor-pointer"
                  >
                    <img
                      src={asset.path}
                      alt={asset.titleAr}
                      className={`w-full h-28 object-contain p-1 ${asset.objectPositionClass} bg-white`}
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

      {/* Unified Bottom Interactive Bakelite Plasticizing Control Dock */}
      <UnifiedControlDock
        title="مختبر لولب الباكيليت والكلابيط (Vis + Clapet)"
        icon={<Flame className="w-3.5 h-3.5" />}
        accentClass="text-amber-300"
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Process Phase Buttons + Auto Cycle + Fault Simulation */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="screw-phase-dosage"
                    aria-pressed={phase === 'DOSAGE'}
                    onClick={() => handleSetPhase('DOSAGE')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      phase === 'DOSAGE'
                        ? 'bg-sky-600/30 border-sky-400 text-sky-100'
                        : 'bg-[#172233] border-slate-700 text-slate-200 hover:bg-[#1f2e45]'
                    }`}
                  >
                    1. تعمار (Dosage)
                  </button>

                  <button
                    type="button"
                    data-testid="screw-phase-injection"
                    aria-pressed={phase === 'INJECTION'}
                    onClick={() => handleSetPhase('INJECTION')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      phase === 'INJECTION'
                        ? 'bg-orange-600/35 border-orange-400 text-orange-100'
                        : 'bg-[#172233] border-slate-700 text-slate-200 hover:bg-[#1f2e45]'
                    }`}
                  >
                    2. حقن (Injection)
                  </button>

                  <button
                    type="button"
                    data-testid="screw-phase-maintien"
                    aria-pressed={phase === 'MAINTIEN'}
                    onClick={() => handleSetPhase('MAINTIEN')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      phase === 'MAINTIEN'
                        ? 'bg-amber-600/30 border-amber-400 text-amber-100'
                        : 'bg-[#172233] border-slate-700 text-slate-200 hover:bg-[#1f2e45]'
                    }`}
                  >
                    3. ضغط مستمر (Maintien)
                  </button>

                  <button
                    type="button"
                    data-testid="screw-phase-purge"
                    aria-pressed={phase === 'PURGE_AIR'}
                    onClick={() => handleSetPhase('PURGE_AIR')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      phase === 'PURGE_AIR'
                        ? 'bg-rose-600/35 border-rose-400 text-rose-100'
                        : 'bg-[#172233] border-slate-700 text-slate-200 hover:bg-[#1f2e45]'
                    }`}
                  >
                    4. تفريغ (Purge à l’air)
                  </button>

                  <button
                    type="button"
                    data-testid="screw-phase-ejection"
                    aria-pressed={phase === 'EJECTION'}
                    onClick={() => handleSetPhase('EJECTION')}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      phase === 'EJECTION'
                        ? 'bg-teal-600/35 border-teal-400 text-teal-100'
                        : 'bg-[#172233] border-slate-700 text-slate-200 hover:bg-[#1f2e45]'
                    }`}
                  >
                    5. قذف + روسورات (Éjection)
                  </button>

                  <button
                    type="button"
                    data-testid="screw-auto-cycle-btn"
                    aria-pressed={autoCycle}
                    onClick={() => {
                      setIdleSpinFault(false);
                      setAutoCycle((v) => {
                        const next = !v;
                        if (next && phase === 'IDLE') setPhase('DOSAGE');
                        return next;
                      });
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      autoCycle
                        ? 'bg-emerald-600/30 border-emerald-400 text-emerald-100'
                        : 'bg-[#172233] border-slate-700 text-slate-200 hover:bg-[#1f2e45]'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{autoCycle ? 'دورة أوتو ON' : 'دورة كاملة'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="screw-recul-buse-btn"
                    aria-pressed={nozzleRetracted}
                    onClick={() => setNozzleRetracted((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      nozzleRetracted
                        ? 'bg-emerald-700/30 border-emerald-400 text-emerald-100'
                        : 'bg-[#172233] border-slate-700 text-slate-300 hover:bg-[#1f2e45]'
                    }`}
                  >
                    {nozzleRetracted ? 'Recul Buse: معزولة' : 'Recul Buse: ملتصقة'}
                  </button>

                  <button
                    type="button"
                    data-testid="screw-cutaway-btn"
                    aria-pressed={cutawayOpen}
                    onClick={() => setCutawayOpen((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      cutawayOpen
                        ? 'bg-cyan-600/25 border-cyan-400 text-cyan-100'
                        : 'bg-[#172233] border-slate-700 text-slate-300 hover:bg-[#1f2e45]'
                    }`}
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>{cutawayOpen ? 'مقطع مفتوح' : 'مغلق'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="screw-slowmo-btn"
                    aria-pressed={slowMotion}
                    onClick={() => setSlowMotion((v) => !v)}
                    className={`px-2 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      slowMotion
                        ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                        : 'bg-[#172233] border-slate-700 text-slate-300 hover:bg-[#1f2e45]'
                    }`}
                  >
                    0.25×
                  </button>

                  <button
                    type="button"
                    data-testid="screw-worn-clapet-btn"
                    aria-pressed={wornClapetFault}
                    onClick={() => setWornClapetFault((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      wornClapetFault
                        ? 'bg-rose-600/35 border-rose-400 text-rose-100'
                        : 'bg-[#172233] border-slate-700 text-slate-300 hover:bg-[#1f2e45]'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>
                      {wornClapetFault ? 'استبدال الكلابيط' : 'اختبار تآكل الكلابيط'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="screw-idle-spin-btn"
                    aria-pressed={idleSpinFault}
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
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      idleSpinFault
                        ? 'bg-rose-700/45 border-rose-400 text-rose-100'
                        : 'bg-[#172233] border-slate-700 text-slate-300 hover:bg-[#1f2e45]'
                    }`}
                  >
                    {idleSpinFault ? 'إيقاف تدوير الخطر!' : 'تدوير في مكانه (خطر!)'}
                  </button>

                  <button
                    type="button"
                    data-testid="screw-cooldown-50-btn"
                    aria-pressed={cooldown50Mode}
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
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      cooldown50Mode
                        ? 'bg-sky-600/35 border-sky-400 text-sky-100'
                        : 'bg-[#172233] border-slate-700 text-slate-300 hover:bg-[#1f2e45]'
                    }`}
                  >
                    {cooldown50Mode ? 'تبريد التوقف: 50°C' : 'تبريد 50°C'}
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
                      data-testid={`screw-preset-${btn.id}`}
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

              {/* Dual Thermal Oil Temperature & Contre-Pression Tuning Sliders */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t border-slate-800/80 text-[11px]">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="screw-oil-temp-slider"
                    className="inline-flex items-center gap-1 text-slate-300 shrink-0"
                  >
                    <Thermometer className="w-3.5 h-3.5 text-orange-400" />
                    <span>حرارة الزيت (50°C توقف · 80–100°C):</span>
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
                    className={`font-mono w-12 text-left font-bold ${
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
                    <span>الضغط المعاكس (Contre-pression):</span>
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
                  <span className="font-mono text-sky-300 w-14 text-left" dir="ltr">
                    {backPressureBar} Bar
                  </span>
                </div>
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
