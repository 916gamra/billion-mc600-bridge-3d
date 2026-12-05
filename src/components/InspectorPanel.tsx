import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  Cpu,
  GitBranch,
  Layers,
  Maximize2,
  ShieldAlert,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  CABINET_SCHEMA,
  CATEGORY_LABELS_AR,
  FaultScenario,
  PIN_DIRECTION_LABELS_AR,
  ReferenceAsset,
  findComponentById,
  findPin,
  findWireById,
  getWiresForPin,
} from '../data/cabinetSchema';
import { CYCLE_PHASES, CycleStepId } from '../state/cycleMachine';
import { SelectionTarget } from '../three/cabinetScene';

export type InspectorTab = 'INSPECT' | 'IO_MATRIX' | 'FAULTS' | 'PHOTOS';

interface InspectorPanelProps {
  open: boolean;
  activeTab: InspectorTab;
  selection: SelectionTarget;
  tracedWireIds: Set<string>;
  activeFaultId: string | null;
  currentStep: CycleStepId;
  onTabChange: (tab: InspectorTab) => void;
  onClose: () => void;
  onSelect: (target: SelectionTarget) => void;
  onFocusUnit: (componentId: string) => void;
  onTraceCurrent: () => void;
  onClearTrace: () => void;
  onActivateFault: (faultId: string) => void;
  onClearFault: () => void;
  onJumpToStep: (step: CycleStepId) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  open,
  activeTab,
  selection,
  tracedWireIds,
  activeFaultId,
  currentStep,
  onTabChange,
  onClose,
  onSelect,
  onFocusUnit,
  onTraceCurrent,
  onClearTrace,
  onActivateFault,
  onClearFault,
  onJumpToStep,
}) => {
  const [lightboxAsset, setLightboxAsset] = useState<ReferenceAsset | null>(null);

  if (!open) return null;

  const hasTrace = tracedWireIds.size > 0;

  return (
    <>
      <aside
        aria-label="لوحة الفحص والتشخيص"
        data-testid="inspector-panel"
        className="fixed top-16 left-4 bottom-[152px] z-20 w-[390px] max-w-[calc(100vw-2rem)] flex flex-col bg-[#111822]/96 border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0d131c]">
          <div className="flex items-center gap-2 min-w-0">
            <Wrench className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-100 truncate">
              {activeTab === 'IO_MATRIX'
                ? 'خريطة المداخل والمخارج والمخاطر (Manual I/O)'
                : activeTab === 'FAULTS'
                  ? 'محاكاة وتشخيص الأعطال (دليل التشغيل)'
                  : activeTab === 'PHOTOS'
                    ? 'الصور المرجعية الحقيقية للخزانة'
                    : selection?.kind === 'wire'
                      ? 'فحص السلك ومسار الإشارة'
                      : selection?.kind === 'pin'
                        ? 'فحص الطرف (Pin Terminal)'
                        : selection?.kind === 'component'
                          ? 'تفاصيل الوحدة الكهربائية'
                          : 'البطاقة التقنية — BILLION H 485/140'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة الفحص"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tabs Bar (4 Clean Tabs) */}
        <div
          role="tablist"
          aria-label="أقسام لوحة الفحص"
          className="grid grid-cols-4 gap-1 p-2 border-b border-slate-800 bg-[#0b1018]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'INSPECT'}
            data-testid="tab-inspect"
            onClick={() => onTabChange('INSPECT')}
            className={`px-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'INSPECT'
                ? 'bg-[#1c2738] text-amber-300 border border-amber-400/35'
                : 'text-slate-400 hover:text-slate-100 border border-transparent'
            }`}
          >
            الفحص
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'IO_MATRIX'}
            data-testid="tab-io-matrix"
            onClick={() => onTabChange('IO_MATRIX')}
            className={`px-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'IO_MATRIX'
                ? 'bg-emerald-500/18 text-emerald-200 border border-emerald-400/45'
                : 'text-slate-400 hover:text-slate-100 border border-transparent'
            }`}
          >
            خريطة I/O
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'FAULTS'}
            data-testid="tab-faults"
            onClick={() => onTabChange('FAULTS')}
            className={`px-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              activeTab === 'FAULTS'
                ? 'bg-rose-500/18 text-rose-200 border border-rose-400/45'
                : 'text-slate-400 hover:text-slate-100 border border-transparent'
            }`}
          >
            الأعطال ({CABINET_SCHEMA.faultScenarios.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'PHOTOS'}
            data-testid="tab-photos"
            onClick={() => onTabChange('PHOTOS')}
            className={`px-1.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              activeTab === 'PHOTOS'
                ? 'bg-sky-500/18 text-sky-200 border border-sky-400/45'
                : 'text-slate-400 hover:text-slate-100 border border-transparent'
            }`}
          >
            الصور ({CABINET_SCHEMA.referenceAssets.length})
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto tech-scroll p-4 space-y-5 text-sm">
          {activeTab === 'IO_MATRIX' ? (
            <FullIoMatrixView
              onSelectPin={(componentId, pinId) => {
                onSelect({ kind: 'pin', componentId, pinId });
                onFocusUnit(componentId);
                onTabChange('INSPECT');
              }}
              onFocusUnit={onFocusUnit}
            />
          ) : activeTab === 'FAULTS' ? (
            <FaultsDirectory
              activeFaultId={activeFaultId}
              onActivateFault={onActivateFault}
              onClearFault={onClearFault}
              onSelectWire={(wireId) => {
                onSelect({ kind: 'wire', wireId });
                onTabChange('INSPECT');
              }}
            />
          ) : activeTab === 'PHOTOS' ? (
            <ReferencePhotosGallery
              assets={CABINET_SCHEMA.referenceAssets}
              onOpenLightbox={setLightboxAsset}
            />
          ) : (
            <>
              {selection?.kind === 'wire' && (
                <WireDetails
                  wireId={selection.wireId}
                  hasTrace={hasTrace}
                  onSelect={onSelect}
                  onTraceCurrent={onTraceCurrent}
                  onClearTrace={onClearTrace}
                  onJumpToStep={onJumpToStep}
                />
              )}

              {selection?.kind === 'pin' && (
                <PinDetails
                  componentId={selection.componentId}
                  pinId={selection.pinId}
                  hasTrace={hasTrace}
                  onSelect={onSelect}
                  onFocusUnit={onFocusUnit}
                  onTraceCurrent={onTraceCurrent}
                  onClearTrace={onClearTrace}
                />
              )}

              {selection?.kind === 'component' && (
                <ComponentDetails
                  componentId={selection.componentId}
                  hasTrace={hasTrace}
                  onSelect={onSelect}
                  onFocusUnit={onFocusUnit}
                  onOpenIoMatrix={() => onTabChange('IO_MATRIX')}
                  onTraceCurrent={onTraceCurrent}
                  onClearTrace={onClearTrace}
                />
              )}

              {!selection && (
                <OverviewDetails
                  currentStep={currentStep}
                  onSelect={onSelect}
                  onJumpToStep={onJumpToStep}
                />
              )}
            </>
          )}
        </div>

        {/* Footer Quick Return */}
        {activeTab === 'INSPECT' && selection && (
          <div className="px-4 py-2.5 border-t border-slate-800 bg-[#0d131c] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelect(null)}
              className="text-xs text-slate-300 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              العودة إلى بطاقة الآلة العامة
            </button>
            {hasTrace && (
              <button
                type="button"
                onClick={onClearTrace}
                className="text-xs text-amber-300 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                إلغاء تتبع المسار
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Lightbox Modal for Real Hardware Reference Photos */}
      {lightboxAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxAsset.titleAr}
          onClick={() => setLightboxAsset(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full max-h-[88vh] flex flex-col bg-[#111822] border border-slate-700 rounded-xl overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0d131c]">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-100 truncate">
                  {lightboxAsset.titleAr}
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {lightboxAsset.captionAr}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxAsset(null)}
                aria-label="إغلاق معاينة الصورة"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#070b10] flex items-center justify-center p-3">
              <img
                src={lightboxAsset.path}
                alt={lightboxAsset.titleAr}
                referrerPolicy="no-referrer"
                className="max-h-[72vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

type IoScopeFilter = 'ALL' | 'CABINET_PACK' | 'MACHINE_FIELD' | 'HAZARDS';

const FullIoMatrixView: React.FC<{
  onSelectPin: (componentId: string, pinId: string) => void;
  onFocusUnit: (componentId: string) => void;
}> = ({ onSelectPin, onFocusUnit }) => {
  const [unitId, setUnitId] = useState<string>('mc600am');
  const [scopeFilter, setScopeFilter] = useState<IoScopeFilter>('ALL');

  const comp = findComponentById(unitId) ?? CABINET_SCHEMA.components[1];
  const packCount = comp.pins.filter((p) => p.wiringScope === 'CABINET_PACK').length;
  const fieldCount = comp.pins.length - packCount;
  const hazardCount = comp.pins.filter((p) => Boolean(p.hazardNote)).length;

  const filteredPins = comp.pins.filter((pin) => {
    if (scopeFilter === 'CABINET_PACK') return pin.wiringScope === 'CABINET_PACK';
    if (scopeFilter === 'MACHINE_FIELD') return pin.wiringScope === 'MACHINE_FIELD';
    if (scopeFilter === 'HAZARDS') return Boolean(pin.hazardNote);
    return true;
  });

  const unitShortNames: Record<string, string> = {
    lrs350_24: 'LRS-350-24',
    mc600am: 'MC600AM',
    ek112t: 'EK112T',
    heater_contactors: 'KM1/KM2',
    power_valves: 'VFD-VJ',
    dpx3_160: 'DPX³ 160',
    repartiteur_4p: 'Répartiteur',
    mold_star_heaters: 'القالب ★ 380V',
    billion_machine: 'آلة BILLION',
  };

  return (
    <div data-testid="io-matrix-view" className="space-y-3.5">
      {/* Unit Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-300">اختر الوحدة لعرض كافة أطرافها</span>
          <button
            type="button"
            onClick={() => onFocusUnit(comp.id)}
            className="text-[11px] text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
          >
            تركيز الكاميرا على الوحدة
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          {CABINET_SCHEMA.components.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setUnitId(c.id)}
              className={`px-2 py-1 rounded-md font-mono text-[11px] border transition-colors cursor-pointer tabular-nums ${
                c.id === comp.id
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 font-semibold'
                  : 'bg-[#141c28] border-slate-800 text-slate-400 hover:text-slate-100'
              }`}
              dir="ltr"
            >
              {unitShortNames[c.id] ?? c.id} ({c.pins.length})
            </button>
          ))}
        </div>
      </div>

      {/* Component Safety Summary */}
      <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/35 space-y-1">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>مخاطر الوحدة: {comp.arabicTitle}</span>
        </div>
        <p className="text-[11px] text-amber-100/85 leading-relaxed">
          {comp.safetyWarning}
        </p>
      </div>

      {/* Scope & Hazard Filter */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0c1118] border border-slate-800">
        {(
          [
            { id: 'ALL', label: `الكل (${comp.pins.length})` },
            { id: 'CABINET_PACK', label: `الخزانة (${packCount})` },
            { id: 'MACHINE_FIELD', label: `الآلة (${fieldCount})` },
            { id: 'HAZARDS', label: `مخاطر (${hazardCount})` },
          ] as { id: IoScopeFilter; label: string }[]
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            data-testid={`io-filter-${f.id.toLowerCase()}`}
            onClick={() => setScopeFilter(f.id)}
            className={`px-1 py-1 rounded-md text-[10px] font-medium transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
              scopeFilter === f.id
                ? f.id === 'HAZARDS'
                  ? 'bg-rose-500/25 text-rose-200 border border-rose-400/45'
                  : 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                : 'text-slate-400 hover:text-slate-100 border border-transparent'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Complete Pin List */}
      <div className="space-y-1.5">
        {filteredPins.map((pin) => {
          const isPack = pin.wiringScope === 'CABINET_PACK';
          return (
            <button
              key={pin.id}
              type="button"
              data-testid={`io-pin-${pin.id}`}
              onClick={() => onSelectPin(comp.id, pin.id)}
              className="w-full text-right p-2.5 rounded-lg bg-[#141d2a] hover:bg-[#1c283b] border border-slate-800/90 transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="font-mono text-xs font-bold text-amber-300 shrink-0"
                    dir="ltr"
                  >
                    {pin.code}
                  </span>
                  <span className="text-xs text-slate-100 truncate">
                    {pin.arabicFunction}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pin.hazardNote && (
                    <AlertTriangle
                      className="w-3.5 h-3.5 text-rose-400"
                      aria-label="تحذير ومخاطر"
                    />
                  )}
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                      isPack
                        ? 'bg-sky-500/18 text-sky-300 border border-sky-400/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {isPack ? 'خزانة' : 'آلة'}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                <span className="truncate font-mono" dir="ltr">
                  {pin.label}
                </span>
                <span className="font-mono shrink-0" dir="ltr">
                  {pin.voltage}
                </span>
              </div>
              {pin.hazardNote && (
                <div className="text-[10px] text-rose-300/90 leading-snug pt-0.5 border-t border-slate-800/70">
                  ⚠ {pin.hazardNote}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const FaultsDirectory: React.FC<{
  activeFaultId: string | null;
  onActivateFault: (faultId: string) => void;
  onClearFault: () => void;
  onSelectWire: (wireId: string) => void;
}> = ({ activeFaultId, onActivateFault, onClearFault, onSelectWire }) => {
  const activeFault: FaultScenario | undefined = CABINET_SCHEMA.faultScenarios.find(
    (f) => f.id === activeFaultId,
  );

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-lg bg-[#161f2c] border border-slate-800 space-y-1">
        <div className="text-xs font-semibold text-slate-200">
          محاكي أعطال دليل MS/MC-Servo (ص 9 · ص 20–24 · ص 77)
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          اختر أي عطل ميداني لعزل الأسلاك المتأثرة على الخزانة ثلاثية الأبعاد وعرض قراءة الأفوميتر وخطوات الفحص.
        </p>
      </div>

      {/* Fault Scenario Selector List */}
      <div className="space-y-2">
        {CABINET_SCHEMA.faultScenarios.map((fault) => {
          const isActive = fault.id === activeFaultId;
          return (
            <button
              key={fault.id}
              type="button"
              data-testid={`fault-btn-${fault.id}`}
              onClick={() =>
                isActive ? onClearFault() : onActivateFault(fault.id)
              }
              className={`w-full text-right p-3 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                isActive
                  ? 'bg-rose-950/45 border-rose-400/70 text-rose-50'
                  : 'bg-[#161f2c] hover:bg-[#1d2839] border-slate-800 text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{fault.titleAr}</span>
                <span
                  className={`font-mono text-[11px] shrink-0 px-1.5 py-0.5 rounded ${
                    isActive
                      ? 'bg-rose-500 text-slate-950 font-bold'
                      : 'bg-slate-800 text-rose-300'
                  }`}
                  dir="ltr"
                >
                  {fault.code}
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-400 truncate" dir="ltr">
                {fault.manualAlarmEn}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Fault Detailed Diagnostic Guide */}
      {activeFault && (
        <div
          data-testid="active-fault-details"
          className="p-3.5 rounded-xl bg-[#0d131c] border border-rose-500/45 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>بروتوكول التشخيص الفعّال ({activeFault.code})</span>
            </div>
            <button
              type="button"
              onClick={onClearFault}
              className="text-[11px] text-slate-300 hover:text-white cursor-pointer"
            >
              إلغاء المحاكاة
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-400">العَرض الميداني</div>
            <p className="text-xs text-slate-200 leading-relaxed">{activeFault.symptomAr}</p>
          </div>

          <div className="p-2.5 rounded-lg bg-[#161f2c] border border-slate-800 space-y-1">
            <div className="text-[11px] font-semibold text-amber-300">قراءة الأفوميتر المتوقعة</div>
            <p className="text-xs text-slate-200 leading-relaxed">
              {activeFault.meterReadingAr}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-400">خطوات الإصلاح المرحلية</div>
            <ol className="space-y-1.5 text-xs text-slate-200 leading-relaxed list-decimal pr-4">
              {activeFault.remedyStepsAr.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          {activeFault.standbyRemapHint && (
            <div className="p-2.5 rounded-lg bg-emerald-950/35 border border-emerald-500/35 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs text-emerald-100/90 leading-relaxed">
                {activeFault.standbyRemapHint}
              </p>
            </div>
          )}

          {/* Direct Wire Inspection Links */}
          <div className="space-y-1.5 pt-2 border-t border-slate-800">
            <div className="text-[11px] font-semibold text-slate-400">
              الأسلاك المظللة في المشهد ({activeFault.affectedWires.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeFault.affectedWires.map((wid) => {
                const w = findWireById(wid);
                if (!w) return null;
                return (
                  <button
                    key={wid}
                    type="button"
                    onClick={() => onSelectWire(wid)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#182232] hover:bg-[#233249] border border-slate-700 font-mono text-[11px] text-slate-100 cursor-pointer"
                    dir="ltr"
                  >
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: w.color }}
                    />
                    {w.code}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ReferencePhotosGallery: React.FC<{
  assets: ReferenceAsset[];
  onOpenLightbox: (asset: ReferenceAsset) => void;
}> = ({ assets, onOpenLightbox }) => {
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-lg bg-[#161f2c] border border-slate-800 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
          <Camera className="w-3.5 h-3.5" />
          <span>صور الخزانة الحقيقية المطابقة للنموذج</span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          اضغط على أي صورة للتكبير ومقارنة ترتيب المرابط الفعلي في MEAN WELL LRS-350-24 و PORCHESON MC600AM و EK112T مع النموذج ثلاثي الأبعاد.
        </p>
      </div>

      <div className="space-y-3">
        {assets.map((asset) => {
          const isFailed = failedIds.has(asset.id);
          return (
            <div
              key={asset.id}
              data-testid={`ref-photo-${asset.id}`}
              className="rounded-xl bg-[#0d131c] border border-slate-800 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => !isFailed && onOpenLightbox(asset)}
                className="relative block w-full h-44 bg-[#080c12] overflow-hidden group cursor-pointer"
              >
                {isFailed ? (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                    تعذّر تحميل الصورة المرجعية
                  </div>
                ) : (
                  <>
                    <img
                      src={asset.path}
                      alt={asset.titleAr}
                      referrerPolicy="no-referrer"
                      loading="eager"
                      onError={() =>
                        setFailedIds((prev) => new Set(prev).add(asset.id))
                      }
                      className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black/75 border border-slate-700 text-[11px] text-slate-100">
                      <Maximize2 className="w-3 h-3" />
                      تكبير
                    </span>
                  </>
                )}
              </button>
              <div className="p-3 space-y-1">
                <div className="text-xs font-semibold text-slate-100">
                  {asset.titleAr}
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {asset.captionAr}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const WireDetails: React.FC<{
  wireId: string;
  hasTrace: boolean;
  onSelect: (target: SelectionTarget) => void;
  onTraceCurrent: () => void;
  onClearTrace: () => void;
  onJumpToStep: (step: CycleStepId) => void;
}> = ({
  wireId,
  hasTrace,
  onSelect,
  onTraceCurrent,
  onClearTrace,
  onJumpToStep,
}) => {
  const wire = findWireById(wireId);
  if (!wire) return null;

  const fromData = findPin(wire.from[0], wire.from[1]);
  const toData = findPin(wire.to[0], wire.to[1]);
  const primaryPhase = CYCLE_PHASES[wire.step];

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <span
            className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/25"
            style={{ backgroundColor: wire.color }}
            aria-hidden="true"
          />
          <h3 className="text-base font-bold font-mono text-slate-50" dir="ltr">
            {wire.label}
          </h3>
        </div>
        <p className="text-xs text-slate-400">
          {CATEGORY_LABELS_AR[wire.category]} · الجهد المتوقع:{' '}
          <span className="font-mono text-slate-200" dir="ltr">
            {wire.voltage}
          </span>
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onTraceCurrent}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
        >
          <GitBranch className="w-3.5 h-3.5" />
          تتبع مسار الإشارة
        </button>
        {hasTrace && (
          <button
            type="button"
            onClick={onClearTrace}
            className="px-3 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            إظهار الكل
          </button>
        )}
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-800">
        <div className="text-xs font-semibold text-slate-400">مسار الربط (From → To)</div>
        <div className="space-y-2">
          {fromData && (
            <button
              type="button"
              onClick={() =>
                onSelect({
                  kind: 'pin',
                  componentId: fromData.component.id,
                  pinId: fromData.pin.id,
                })
              }
              className="w-full text-right p-2.5 rounded-lg bg-[#161f2c] hover:bg-[#1c2738] border border-slate-800 transition-colors cursor-pointer"
            >
              <div className="text-[11px] text-slate-400">المصدر (From)</div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="text-xs font-medium text-slate-100">
                  {fromData.component.arabicTitle}
                </span>
                <span className="font-mono text-xs text-amber-300" dir="ltr">
                  {fromData.pin.label}
                </span>
              </div>
            </button>
          )}
          {toData && (
            <button
              type="button"
              onClick={() =>
                onSelect({
                  kind: 'pin',
                  componentId: toData.component.id,
                  pinId: toData.pin.id,
                })
              }
              className="w-full text-right p-2.5 rounded-lg bg-[#161f2c] hover:bg-[#1c2738] border border-slate-800 transition-colors cursor-pointer"
            >
              <div className="text-[11px] text-slate-400">الوجهة (To)</div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="text-xs font-medium text-slate-100">
                  {toData.component.arabicTitle}
                </span>
                <span className="font-mono text-xs text-sky-300" dir="ltr">
                  {toData.pin.label}
                </span>
              </div>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3 pt-2 border-t border-slate-800">
        <div>
          <div className="text-xs font-semibold text-slate-400 mb-1">الوظيفة الهندسية</div>
          <p className="text-xs leading-relaxed text-slate-200">{wire.info}</p>
        </div>
        <div className="p-3 rounded-lg bg-[#161f2c] border border-slate-800 space-y-1">
          <div className="text-xs font-semibold text-amber-300">فحص الصيانة الميداني</div>
          <p className="text-xs leading-relaxed text-slate-300">{wire.diagnosticCheck}</p>
        </div>
      </div>

      {primaryPhase && (
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-400">المرحلة الأساسية في الدورة</div>
          <button
            type="button"
            onClick={() => onJumpToStep(wire.step as CycleStepId)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#161f2c] hover:bg-[#1e2a3c] border border-slate-800 text-xs transition-colors cursor-pointer"
          >
            <span className="text-slate-100 font-medium">{primaryPhase.titleAr}</span>
            <span className="font-mono text-amber-400 tabular-nums">Step {wire.step}</span>
          </button>
        </div>
      )}
    </div>
  );
};

const PinDetails: React.FC<{
  componentId: string;
  pinId: string;
  hasTrace: boolean;
  onSelect: (target: SelectionTarget) => void;
  onFocusUnit: (componentId: string) => void;
  onTraceCurrent: () => void;
  onClearTrace: () => void;
}> = ({
  componentId,
  pinId,
  hasTrace,
  onSelect,
  onFocusUnit,
  onTraceCurrent,
  onClearTrace,
}) => {
  const found = findPin(componentId, pinId);
  if (!found) return null;
  const { component, pin } = found;
  const connectedWires = getWiresForPin(componentId, pinId);
  const isPackWired = pin.wiringScope === 'CABINET_PACK';

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold font-mono text-amber-300" dir="ltr">
            {pin.label}
          </h3>
          <span className="font-mono text-xs text-slate-300 shrink-0" dir="ltr">
            {pin.voltage}
          </span>
        </div>
        <div className="text-sm font-semibold text-slate-100">
          {pin.arabicFunction}
        </div>
        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            {PIN_DIRECTION_LABELS_AR[pin.direction]} ·{' '}
            <button
              type="button"
              onClick={() => onSelect({ kind: 'component', componentId: component.id })}
              className="text-sky-300 hover:underline cursor-pointer"
            >
              {component.arabicTitle}
            </button>
          </span>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-medium shrink-0 ${
              isPackWired
                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
                : 'bg-slate-800 text-slate-300 border border-slate-700'
            }`}
          >
            {isPackWired ? 'موصول بالخزانة (Pack)' : 'طرف ميداني للآلة'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {connectedWires.length > 0 ? (
          <button
            type="button"
            onClick={onTraceCurrent}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            <GitBranch className="w-3.5 h-3.5" />
            تتبع الأسلاك المرتبطة
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onFocusUnit(component.id)}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#1c2738] hover:bg-[#243248] border border-slate-700 text-slate-100 font-medium text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Cpu className="w-3.5 h-3.5 text-amber-400" />
            تقريب الكاميرا على موقع الطرف
          </button>
        )}
        {hasTrace && (
          <button
            type="button"
            onClick={onClearTrace}
            className="px-3 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            إظهار الكل
          </button>
        )}
      </div>

      {pin.hazardNote && (
        <div
          data-testid="pin-hazard-alert"
          className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/45 space-y-1"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-300">
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>تنبيه ومخاطر الطرف (Safety Hazard)</span>
          </div>
          <p className="text-xs leading-relaxed text-rose-100/90">{pin.hazardNote}</p>
        </div>
      )}

      <div className="p-3 rounded-lg bg-[#161f2c] border border-slate-800 space-y-1">
        <div className="text-xs font-semibold text-slate-300">وظيفة الطرف وفحص الصيانة</div>
        <p className="text-xs leading-relaxed text-slate-300">{pin.maintenanceNote}</p>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-800">
        <div className="text-xs font-semibold text-slate-400 tabular-nums">
          الأسلاك المرسومة داخل الخزانة ({connectedWires.length})
        </div>
        {connectedWires.length === 0 ? (
          <p className="text-xs text-slate-400 leading-relaxed">
            هذا الطرف مخصص للربط الميداني المباشر مع حساسات أو صمامات جسم الآلة (خارج مخطط الربط الداخلي بين وحدات الـ Pack)، وهو موضح على اللوحة الفيزيائية للتحقق والتشخيص.
          </p>
        ) : (
          <div className="space-y-2">
            {connectedWires.map((w) => {
              const isFrom = w.from[0] === componentId && w.from[1] === pinId;
              const otherRef = isFrom ? w.to : w.from;
              const other = findPin(otherRef[0], otherRef[1]);
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelect({ kind: 'wire', wireId: w.id })}
                  className="w-full text-right p-2.5 rounded-lg bg-[#161f2c] hover:bg-[#1e2a3c] border border-slate-800 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-mono text-xs text-slate-100" dir="ltr">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: w.color }}
                      />
                      {w.label}
                    </span>
                    <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  </div>
                  {other && (
                    <div className="text-[11px] text-slate-400">
                      {isFrom ? 'يتجه إلى:' : 'قادم من:'} {other.component.arabicTitle} (
                      <span className="font-mono text-slate-300" dir="ltr">
                        {other.pin.code}
                      </span>
                      )
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

const ComponentDetails: React.FC<{
  componentId: string;
  hasTrace: boolean;
  onSelect: (target: SelectionTarget) => void;
  onFocusUnit: (componentId: string) => void;
  onOpenIoMatrix: () => void;
  onTraceCurrent: () => void;
  onClearTrace: () => void;
}> = ({
  componentId,
  hasTrace,
  onSelect,
  onFocusUnit,
  onOpenIoMatrix,
  onTraceCurrent,
  onClearTrace,
}) => {
  const comp = findComponentById(componentId);
  if (!comp) return null;

  const domainAr =
    comp.circuitDomain === 'CONTROL_WEAK'
      ? 'دائرة التحكم والتيار الضعيف (Ebb)'
      : comp.circuitDomain === 'POWER_RELAY'
        ? 'دائرة العزل والريليهات (HV Interface)'
        : 'قسم التيار القوي 380V والتناسبيات (Strong)';

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 shrink-0" style={{ color: comp.accent }} aria-hidden="true" />
          <h3 className="text-base font-bold text-slate-50">{comp.arabicTitle}</h3>
        </div>
        <p className="font-mono text-xs text-slate-400" dir="ltr">
          {comp.name} · {comp.dimensionsMm}
        </p>
        <p className="text-xs text-slate-300">
          {comp.zone} · {domainAr}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onTraceCurrent}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
        >
          <GitBranch className="w-3.5 h-3.5" />
          تتبع توصيلات الوحدة
        </button>
        <button
          type="button"
          onClick={() => onFocusUnit(comp.id)}
          className="px-3 py-2 rounded-lg bg-[#1c2738] hover:bg-[#25344b] border border-slate-700 text-slate-100 text-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          تقريب 3D
        </button>
        {hasTrace && (
          <button
            type="button"
            onClick={onClearTrace}
            className="px-2.5 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            الكل
          </button>
        )}
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-800">
        <div className="text-xs font-semibold text-slate-400">المواصفات التقنية</div>
        <div
          className="p-2.5 rounded-lg bg-[#0d131c] border border-slate-800 font-mono text-xs text-sky-300"
          dir="ltr"
        >
          {comp.spec}
        </div>
        <p className="text-xs leading-relaxed text-slate-200">{comp.notes}</p>
        <p className="text-xs leading-relaxed text-slate-300">{comp.roleInBakelite}</p>
      </div>

      <div className="p-3 rounded-lg bg-amber-950/35 border border-amber-500/35 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>تنبيه السلامة الكهربائية</span>
        </div>
        <p className="text-xs leading-relaxed text-amber-100/90">{comp.safetyWarning}</p>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-400 tabular-nums">
            أطراف التوصيل ({comp.pins.length} Pins)
          </div>
          <button
            type="button"
            onClick={onOpenIoMatrix}
            className="text-[11px] text-emerald-300 hover:underline cursor-pointer"
          >
            تصفية في خريطة I/O
          </button>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {comp.pins.map((pin) => (
            <button
              key={pin.id}
              type="button"
              onClick={() =>
                onSelect({
                  kind: 'pin',
                  componentId: comp.id,
                  pinId: pin.id,
                })
              }
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#161f2c] hover:bg-[#1e2a3c] border border-slate-800 text-xs transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono font-bold text-amber-300 shrink-0" dir="ltr">
                  {pin.code}
                </span>
                <span className="text-slate-200 truncate">{pin.arabicFunction}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {pin.hazardNote && (
                  <AlertTriangle className="w-3 h-3 text-rose-400" />
                )}
                <span className="font-mono text-[10px] text-slate-400" dir="ltr">
                  {pin.wiringScope === 'CABINET_PACK' ? 'Pack' : 'Field'}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const OverviewDetails: React.FC<{
  currentStep: CycleStepId;
  onSelect: (target: SelectionTarget) => void;
  onJumpToStep: (step: CycleStepId) => void;
}> = ({ currentStep, onSelect, onJumpToStep }) => {
  const spec = CABINET_SCHEMA.machineSpec;
  const activePhase = CYCLE_PHASES[currentStep];

  return (
    <div className="space-y-5">
      <div className="p-3 rounded-lg bg-[#161f2c] border border-slate-800 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            المرحلة الحالية للدورة
          </span>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {currentStep === 0 ? 'STANDBY' : `STEP ${currentStep}/6`}
          </span>
        </div>
        <div className="text-sm font-semibold text-slate-100">{activePhase.titleAr}</div>
        <p className="text-xs leading-relaxed text-slate-300">
          {activePhase.bakeliteProcessNote}
        </p>
        <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
          {activePhase.hydraulicContext}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
          <Zap className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
          مواصفات الآلة ومنظومة MC600AM + EK112T
        </div>
        <dl className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg bg-[#0d131c] text-xs">
          <SpecRow label="الطراز" value={spec.model} mono />
          <SpecRow label="المحرك الهيدروليكي" value={spec.hydraulicMotorPower} mono />
          <SpecRow label="التغذية الكهربائية" value={spec.supplyVoltage} mono />
          <SpecRow label="الضغط الأقصى" value={spec.maxSystemPressure} mono />
          <SpecRow label="الزيت الهيدروليكي" value={spec.hydraulicOil} mono />
          <SpecRow label="الصمامات التناسبية" value={spec.proportionalSpecs} mono />
          <SpecRow label="وحدة التحكم" value={spec.controllerUpgrade} />
          <SpecRow label="وحدة العزل" value={spec.relayInterface} />
          <SpecRow label="التأريض المطلوب" value={spec.earthingRequirement} />
        </dl>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          خصوصيات تشغيل الباكيليت (Thermosets)
        </div>
        <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pr-4">
          {spec.bakeliteNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-800">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
          <Layers className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
          استكشاف وحدات الخزانة ({CABINET_SCHEMA.components.length})
        </div>
        <div className="space-y-1.5">
          {CABINET_SCHEMA.components.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect({ kind: 'component', componentId: c.id })}
              className="w-full text-right px-3 py-2 rounded-lg bg-[#161f2c] hover:bg-[#1e2a3c] border border-slate-800 transition-colors cursor-pointer flex items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-semibold text-slate-100">{c.arabicTitle}</div>
                <div className="text-[11px] text-slate-400">{c.zone}</div>
              </div>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                {c.pins.length} Pins
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-800">
        <div className="text-xs font-semibold text-slate-400">تسلسل دورة الباكيليت (1–6)</div>
        <div className="grid grid-cols-2 gap-1.5">
          {CYCLE_PHASES.slice(1).map((phase) => (
            <button
              key={phase.step}
              type="button"
              onClick={() => onJumpToStep(phase.step)}
              className={`text-right px-2.5 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                currentStep === phase.step
                  ? 'bg-amber-500/15 border-amber-400/70 text-amber-200'
                  : 'bg-[#161f2c] border-slate-800 text-slate-300 hover:bg-[#1e2a3c]'
              }`}
            >
              <div className="font-mono text-[11px] text-amber-400 tabular-nums">
                Step {phase.step}
              </div>
              <div className="truncate font-medium">{phase.titleAr.replace(/^\d+\.\s*/, '')}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const SpecRow: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="flex items-center justify-between gap-3 px-3 py-2">
    <dt className="text-slate-400 shrink-0">{label}</dt>
    <dd
      className={`text-slate-100 text-left ${mono ? 'font-mono tabular-nums' : ''}`}
      dir={mono ? 'ltr' : 'rtl'}
    >
      {value}
    </dd>
  </div>
);
