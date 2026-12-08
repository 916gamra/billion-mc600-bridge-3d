import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  Flame,
  Power,
  Scissors,
  Thermometer,
  Wrench,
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
  INITIAL_OIL_THERMOREGULATOR_STATE,
  OIL_THERMOREGULATOR_PARTS,
  OIL_THERMO_CONSTANTS,
  OilThermoregulatorCameraPresetId,
  OilThermoregulatorPartId,
  OilThermoregulatorState,
  findOilThermoregulatorPartById,
} from '../three/assemblies/oilThermoregulatorState';
import {
  OilThermoregulatorHoverInfo,
  OilThermoregulatorSceneController,
} from '../three/oilThermoregulatorScene';

interface OilThermoregulatorViewProps {
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
}

const PRESET_BUTTONS: {
  id: OilThermoregulatorCameraPresetId;
  label: string;
}[] = [
  { id: 'ISOMETRIC', label: 'منظور 3D' },
  { id: 'CUTAWAY_INTERNALS', label: 'الشوديير والزيت' },
  { id: 'FLOAT_SAFETY', label: 'العوامة و Fin de course' },
  { id: 'COFFRET_380V', label: 'الكوفري 380V' },
  { id: 'FLEXIBLES_BARREL', label: 'فليكسيبلات الزيت والماء' },
];

export const OilThermoregulatorView: React.FC<OilThermoregulatorViewProps> = ({
  inspectorOpen,
  onInspectorOpenChange,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<OilThermoregulatorSceneController | null>(null);

  const [powerOn, setPowerOn] = useState(true);
  const [cutawayOpen, setCutawayOpen] = useState(true);
  const [setpointC, setSetpointC] = useState<number>(
    OIL_THERMO_CONSTANTS.nominalSetpointC,
  );
  const [lowOilFault, setLowOilFault] = useState(false);
  const [bakeliteShearOverheat, setBakeliteShearOverheat] = useState(false);

  const [telemetry, setTelemetry] = useState<OilThermoregulatorState>(
    INITIAL_OIL_THERMOREGULATOR_STATE,
  );
  const [selectedPartId, setSelectedPartId] =
    useState<OilThermoregulatorPartId | null>(null);
  const [hoverInfo, setHoverInfo] =
    useState<OilThermoregulatorHoverInfo | null>(null);
  const [activePreset, setActivePreset] =
    useState<OilThermoregulatorCameraPresetId>('ISOMETRIC');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'INSPECT' | 'PARTS'>('INSPECT');
  const [webglError, setWebglError] = useState<string | null>(null);

  const handleSelectPart = useCallback(
    (partId: OilThermoregulatorPartId | null) => {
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
    onHoverPart: (info: OilThermoregulatorHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: OilThermoregulatorState) => setTelemetry(st),
    onWebglError: (msg: string) => setWebglError(msg),
  });
  callbacksRef.current = {
    onSelectPart: handleSelectPart,
    onHoverPart: (info: OilThermoregulatorHoverInfo | null) => setHoverInfo(info),
    onStateUpdate: (st: OilThermoregulatorState) => setTelemetry(st),
    onWebglError: (msg: string) => setWebglError(msg),
  };

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return undefined;
    try {
      const controller = new OilThermoregulatorSceneController(
        mountEl,
        INITIAL_OIL_THERMOREGULATOR_STATE,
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
      setWebglError('تعذّر تشغيل المشهد ثلاثي الأبعاد لمسخن الزيت.');
      return undefined;
    }
  }, []);

  useEffect(() => {
    controllerRef.current?.applyControls({
      powerOn,
      cutawayOpen,
      setpointC,
      lowOilFault,
      bakeliteShearOverheat,
    });
  }, [powerOn, cutawayOpen, setpointC, lowOilFault, bakeliteShearOverheat]);

  const selectedSpec = useMemo(
    () => findOilThermoregulatorPartById(selectedPartId),
    [selectedPartId],
  );
  const hoveredSpec = useMemo(
    () => findOilThermoregulatorPartById(hoverInfo?.partId),
    [hoverInfo],
  );

  const handleCameraPreset = (preset: OilThermoregulatorCameraPresetId) => {
    setActivePreset(preset);
    controllerRef.current?.focusPreset(preset);
  };

  const modeBadge = useMemo(() => {
    switch (telemetry.mode) {
      case 'LOW_OIL_LOCKOUT':
        return { text: 'إنذار مستوى منخفض — قطع 380V', color: 'text-rose-300' };
      case 'COOLING_WATER_ACTIVE':
        return { text: 'تبريد بالماء البارد نشط (Serpentin)', color: 'text-sky-300' };
      case 'HEATING':
        return { text: 'تسخين مستمر — Thermoplongeurs 380V', color: 'text-orange-300' };
      case 'THERMAL_HOLD':
        return { text: 'استقرار حراري — المضخة تدور', color: 'text-emerald-300' };
      default:
        return { text: 'القاطع 380V متوقف (OFF)', color: 'text-slate-400' };
    }
  }, [telemetry.mode]);

  return (
    <div
      data-testid="oil-thermoregulator-view"
      data-thermo-mode={telemetry.mode}
      data-float-ok={telemetry.floatSwitchOk ? 'true' : 'false'}
      data-cooling-open={telemetry.coolingSolenoidOpen ? 'true' : 'false'}
      className="relative w-full h-full overflow-hidden bg-[#0b1017] select-none"
    >
      <div
        ref={canvasMountRef}
        data-testid="oil-thermoregulator-canvas-container"
        className="w-full h-full"
      />

      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b1017] p-6">
          <div className="max-w-md p-6 rounded-xl bg-[#131b26] border border-slate-700 text-center space-y-2">
            <h2 className="text-base font-bold text-amber-300">
              تعذّر تشغيل المشهد ثلاثي الأبعاد
            </h2>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {hoverInfo && hoveredSpec && (
        <div
          className="fixed z-30 pointer-events-none px-3 py-1.5 rounded-lg bg-[#0d131c]/95 border border-slate-700 shadow-xl max-w-[260px]"
          style={{
            left: Math.min(hoverInfo.screenX + 14, window.innerWidth - 270),
            top: Math.max(82, hoverInfo.screenY - 48),
          }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-xs shrink-0"
              style={{ backgroundColor: hoveredSpec.accent }}
            />
            <span className="text-xs font-semibold text-slate-100 truncate">
              {hoveredSpec.arabicTitle}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 truncate mt-0.5 font-mono" dir="ltr">
            {hoveredSpec.frenchName}
          </div>
        </div>
      )}

      <InspectorDrawerShell
        open={inspectorOpen}
        onClose={() => onInspectorOpenChange(false)}
        title="مسخن الزيت 380V (Thermorégulateur)"
        subtitle="Huile caloporteuse · Flotteur hors huile · Serpentin"
        icon={<Thermometer className="w-4 h-4" />}
        iconToneClass="bg-orange-500/15 text-orange-300 border-orange-400/25"
        ariaLabel="مفتش مسخن الزيت 380V"
        testId="oil-thermoregulator-inspector"
        tabs={[
          { id: 'INSPECT', label: 'القياسات والمكونات' },
          { id: 'PARTS', label: `الأجزاء (${OIL_THERMOREGULATOR_PARTS.length})` },
        ]}
        activeTab={drawerTab}
        onTabChange={(t) => setDrawerTab(t as 'INSPECT' | 'PARTS')}
      >
        {drawerTab === 'INSPECT' ? (
          <div className="space-y-3">
            <InspectorSection title="المبدأ التشغيلي والحرارة">
              <div className="grid grid-cols-2 gap-2">
                <InspectorMetricCell
                  label="حرارة الزيت PV"
                  value={`${telemetry.oilTempC.toFixed(1)} °C`}
                  valueClass={telemetry.coolingSolenoidOpen ? 'text-sky-300' : 'text-amber-300'}
                />
                <InspectorMetricCell
                  label="الهدف SV"
                  value={`${telemetry.setpointC.toFixed(0)} °C`}
                  valueClass="text-emerald-300"
                />
                <InspectorMetricCell
                  label="مضخة التروس"
                  value={`${telemetry.oilFlowLpm.toFixed(0)} L/min`}
                  valueClass={telemetry.pumpRunning ? 'text-emerald-300' : 'text-rose-300'}
                />
                <InspectorMetricCell
                  label="العوامة (FC)"
                  value={telemetry.floatSwitchOk ? 'OK (مغمور)' : 'TRIPPED!'}
                  valueClass={telemetry.floatSwitchOk ? 'text-emerald-300' : 'text-rose-300'}
                />
              </div>
              <div className="mt-2.5 text-[11px] leading-relaxed text-slate-300 bg-black/30 rounded-xl p-2.5 border border-white/[0.06]">
                يعمل الجهاز في <strong className="text-amber-300">دائرة مغلقة مستمرة</strong>:
                تدفع المضخة زيت <span className="font-mono text-amber-200">Huile caloporteuse</span>{' '}
                عبر الشوديير ثم مباشرة نحو لويات أنبوب الحقن، ليعود للخزان عبر خط Retour.
                وعند ارتفاع الحرارة بفعل احتكاك الفيس يفتح صمام الماء البارد تلقائياً داخل السيرپونتان النحاسي.
              </div>
            </InspectorSection>

            {selectedSpec ? (
              <InspectorSection title={selectedSpec.arabicTitle}>
                <div className="text-[11px] font-mono text-orange-300 mb-1.5" dir="ltr">
                  {selectedSpec.frenchName}
                </div>
                <p className="text-xs text-slate-200 leading-relaxed mb-2">
                  {selectedSpec.engineeringPrinciple}
                </p>
                <div className="text-[11px] text-slate-400 bg-black/25 rounded-lg p-2 border border-white/[0.06]">
                  <div>
                    <strong className="text-slate-200">المواصفات:</strong> {selectedSpec.spec}
                  </div>
                  <div className="mt-1 text-amber-300/90">
                    <strong>الأمان:</strong> {selectedSpec.safetyNote}
                  </div>
                </div>
              </InspectorSection>
            ) : (
              <div className="text-xs text-slate-400 text-center py-4">
                اضغط على أي جزء في المشهد ثلاثي الأبعاد (العوّامة، الشوديير، السيرپونتان، الخراطيم) لعرض تفاصيله الهندسية.
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {OIL_THERMOREGULATOR_PARTS.map((part) => {
              const active = selectedPartId === part.id;
              return (
                <button
                  key={part.id}
                  type="button"
                  onClick={() => {
                    setSelectedPartId(part.id);
                    controllerRef.current?.setSelectedPart(part.id);
                    handleCameraPreset(part.cameraPreset);
                    setDrawerTab('INSPECT');
                  }}
                  className={`w-full text-right p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-orange-500/15 border-orange-400/50 text-white'
                      : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] text-slate-200'
                  }`}
                >
                  <div className="text-xs font-semibold">{part.arabicTitle}</div>
                  <div className="text-[10.5px] font-mono text-slate-400 mt-0.5" dir="ltr">
                    {part.frenchName}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </InspectorDrawerShell>

      <UnifiedControlDock
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        dockTestId="oil-thermoregulator-dock"
        title="مسخن الزيت 380V (Thermorégulateur)"
        icon={<Thermometer className="w-4 h-4" />}
        accentClass="text-orange-400"
        telemetry={
          <span className="flex items-center gap-2 font-mono" dir="ltr">
            <span className={modeBadge.color}>{modeBadge.text}</span>
            <span>·</span>
            <span>PV:{telemetry.oilTempC.toFixed(1)}°C</span>
            <span>SV:{telemetry.setpointC.toFixed(0)}°C</span>
            <span>Flow:{telemetry.oilFlowLpm.toFixed(0)}L/m</span>
            <span>Eau:{telemetry.coolingSolenoidOpen ? 'ON' : 'OFF'}</span>
          </span>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-2.5">
          <DockSection
            label="التحكم والتجارب الهندسية (380V & Sécurité)"
            icon={<Wrench className="w-3.5 h-3.5" />}
            accentClass="text-orange-300"
          >
            <DockButton
              onClick={() => setPowerOn((v) => !v)}
              active={powerOn}
              variant={powerOn ? 'success' : 'default'}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{powerOn ? 'قاطع 380V ON' : 'قاطع 380V OFF'}</span>
            </DockButton>

            <DockButton
              onClick={() => setCutawayOpen((v) => !v)}
              active={cutawayOpen}
              variant={cutawayOpen ? 'cutaway' : 'default'}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{cutawayOpen ? 'مقطع داخلي مفتوح' : 'إغلاق الغطاء'}</span>
            </DockButton>

            <DockButton
              onClick={() => setBakeliteShearOverheat((v) => !v)}
              active={bakeliteShearOverheat}
              variant={bakeliteShearOverheat ? 'active' : 'default'}
            >
              <Droplets className="w-3.5 h-3.5" />
              <span>احتكاك الفيس (+حرارة ← تبريد الماء)</span>
            </DockButton>

            <DockButton
              onClick={() => setLowOilFault((v) => !v)}
              active={lowOilFault}
              variant={lowOilFault ? 'danger' : 'default'}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{lowOilFault ? 'إنهاء هبوط الزيت' : 'تجربة هبوط الزيت (FC)'}</span>
            </DockButton>

            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/[0.08]">
              <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              <span className="text-[11px] font-semibold text-slate-200 whitespace-nowrap">
                حرارة SV: {setpointC}°C
              </span>
              <input
                type="range"
                aria-label="درجة حرارة الزيت المستهدفة SV"
                min={OIL_THERMO_CONSTANTS.minSetpointC}
                max={OIL_THERMO_CONSTANTS.maxSetpointC}
                step={5}
                value={setpointC}
                onChange={(e) => setSetpointC(Number(e.target.value))}
                className="w-24 accent-orange-500 cursor-pointer"
              />
            </div>
          </DockSection>

          <DockCameraRail
            options={PRESET_BUTTONS}
            activeId={activePreset}
            onSelect={(id) => handleCameraPreset(id)}
          />
        </div>
      </UnifiedControlDock>
    </div>
  );
};
