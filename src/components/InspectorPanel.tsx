import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  Cpu,
  Download,
  GitBranch,
  Layers,
  Maximize2,
  Printer,
  Search,
  ShieldAlert,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  CABINET_SCHEMA,
  CATEGORY_LABELS_AR,
  CONDUCTOR_TYPE_LABELS_AR,
  CabinetWire,
  FaultScenario,
  PIN_DIRECTION_LABELS_AR,
  ReferenceAsset,
  WIRE_SCOPE_LABELS_AR,
  WireListFilter,
  auditCabinetSchema,
  filterWireList,
  findComponentById,
  findPin,
  findWireById,
  generateWireListCsv,
  getWiresForPin,
} from '../data/cabinetSchema';
import { CablingDocument } from '../data/cablingDocument';
import { CYCLE_PHASES, CycleStepId } from '../state/cycleMachine';
import { SelectionTarget } from '../three/cabinetScene';
import { InspectorDrawerShell } from './InspectorShell';
import { ImageLightboxModal } from './ImageLightboxModal';
import { CablingEditorView, CablingPickSlot } from './CablingEditorView';

export type InspectorTab =
  | 'INSPECT'
  | 'CABLING'
  | 'WIRES'
  | 'IO_MATRIX'
  | 'FAULTS'
  | 'PHOTOS';

interface InspectorPanelProps {
  open: boolean;
  activeTab: InspectorTab;
  selection: SelectionTarget;
  tracedWireIds: Set<string>;
  activeFaultId: string | null;
  currentStep: CycleStepId;
  cablingDoc: CablingDocument;
  customWires: CabinetWire[];
  showReferenceCabling: boolean;
  pickSlotMode: CablingPickSlot;
  pickedPinRequest: {
    slot: 'from' | 'to';
    componentId: string;
    pinId: string;
    nonce: number;
  } | null;
  onTabChange: (tab: InspectorTab) => void;
  onClose: () => void;
  onSelect: (target: SelectionTarget) => void;
  onFocusUnit: (componentId: string) => void;
  onTraceCurrent: () => void;
  onClearTrace: () => void;
  onActivateFault: (faultId: string) => void;
  onClearFault: () => void;
  onJumpToStep: (step: CycleStepId) => void;
  onCablingDocChange: (doc: CablingDocument) => void;
  onToggleReferenceCabling: () => void;
  onPickSlotModeChange: (slot: CablingPickSlot) => void;
  onFocusRelays: () => void;
  onOpenCablingWorkspace?: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  open,
  activeTab,
  selection,
  tracedWireIds,
  activeFaultId,
  currentStep,
  cablingDoc,
  customWires,
  showReferenceCabling,
  pickSlotMode,
  pickedPinRequest,
  onTabChange,
  onClose,
  onSelect,
  onFocusUnit,
  onTraceCurrent,
  onClearTrace,
  onActivateFault,
  onClearFault,
  onJumpToStep,
  onCablingDocChange,
  onToggleReferenceCabling,
  onPickSlotModeChange,
  onFocusRelays,
  onOpenCablingWorkspace,
}) => {
  const [lightboxAsset, setLightboxAsset] = useState<ReferenceAsset | null>(null);

  if (!open) return null;

  const hasTrace = tracedWireIds.size > 0;

  const drawerTitle =
    activeTab === 'CABLING'
      ? 'محرر الكابلاج الميداني (Cabling Editor)'
      : activeTab === 'WIRES'
        ? 'جدول الأسلاك والتصدير (Wire List)'
        : activeTab === 'IO_MATRIX'
          ? 'خريطة المداخل والمخارج والمخاطر'
          : activeTab === 'FAULTS'
            ? 'محاكاة وتشخيص الأعطال'
            : activeTab === 'PHOTOS'
              ? 'الصور المرجعية للخزانة'
              : selection?.kind === 'wire'
                ? 'فحص السلك ومسار الإشارة'
                : selection?.kind === 'pin'
                  ? 'فحص الطرف (Pin Terminal)'
                  : selection?.kind === 'component'
                    ? 'تفاصيل الوحدة الكهربائية'
                    : 'البطاقة التقنية للخزانة';

  return (
    <>
      <InspectorDrawerShell
        open={open}
        onClose={onClose}
        testId="inspector-panel"
        ariaLabel="لوحة الفحص والتشخيص"
        widthClass="w-[448px]"
        title={drawerTitle}
        subtitle="MC600AM · K1–K6 · EK112T · VFD-VJ"
        icon={<Wrench className="w-4 h-4" />}
        iconToneClass="bg-amber-500/12 text-amber-700 border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25"
        activeTab={activeTab}
        onTabChange={(id) => onTabChange(id as InspectorTab)}
        tabs={[
          { id: 'INSPECT', label: 'الفحص', testId: 'tab-inspect' },
          {
            id: 'CABLING',
            label: 'الكابلاج',
            count: cablingDoc.links.length,
            testId: 'tab-cabling',
          },
          {
            id: 'WIRES',
            label: 'الأسلاك',
            count: CABINET_SCHEMA.wires.length,
            testId: 'tab-wires',
          },
          { id: 'IO_MATRIX', label: 'I/O', testId: 'tab-io-matrix' },
          {
            id: 'FAULTS',
            label: 'الأعطال',
            count: CABINET_SCHEMA.faultScenarios.length,
            testId: 'tab-faults',
          },
          {
            id: 'PHOTOS',
            label: 'الصور',
            count: CABINET_SCHEMA.referenceAssets.length,
            testId: 'tab-photos',
          },
        ]}
        footer={
          activeTab === 'INSPECT' && selection ? (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelect(null)}
                className="text-xs text-slate-600 hover:text-amber-700 dark:text-slate-300 dark:hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                العودة إلى بطاقة الآلة العامة
              </button>
              {hasTrace && (
                <button
                  type="button"
                  onClick={onClearTrace}
                  className="text-xs text-amber-700 hover:text-amber-600 dark:text-amber-300 dark:hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  إلغاء تتبع المسار
                </button>
              )}
            </div>
          ) : undefined
        }
      >
        <div className="space-y-4 text-sm">
          {activeTab === 'CABLING' ? (
            <CablingEditorView
              document={cablingDoc}
              onDocumentChange={onCablingDocChange}
              showReferenceCabling={showReferenceCabling}
              onToggleReferenceCabling={onToggleReferenceCabling}
              pickSlotMode={pickSlotMode}
              onPickSlotModeChange={onPickSlotModeChange}
              pickedPinRequest={pickedPinRequest}
              onInspectCustomWire={(wireId) => {
                onSelect({ kind: 'wire', wireId });
                onTabChange('INSPECT');
              }}
              onFocusRelays={onFocusRelays}
              onOpenFullWorkspace={onOpenCablingWorkspace}
            />
          ) : activeTab === 'WIRES' ? (
            <WireListView
              selectedWireId={selection?.kind === 'wire' ? selection.wireId : null}
              onSelectWire={(wireId) => {
                onSelect({ kind: 'wire', wireId });
                onTabChange('INSPECT');
              }}
            />
          ) : activeTab === 'IO_MATRIX' ? (
            <FullIoMatrixView
              customWires={customWires}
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
                  customWires={customWires}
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
                  customWires={customWires}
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
      </InspectorDrawerShell>

      {/* Lightbox Modal for Real Hardware Reference Photos */}
      {lightboxAsset && (
        <ImageLightboxModal
          src={lightboxAsset.path}
          alt={lightboxAsset.titleAr}
          title={lightboxAsset.titleAr}
          subtitle={lightboxAsset.captionAr}
          onClose={() => setLightboxAsset(null)}
        />
      )}
    </>
  );
};

const WireListView: React.FC<{
  selectedWireId: string | null;
  onSelectWire: (wireId: string) => void;
}> = ({ selectedWireId, onSelectWire }) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<WireListFilter>('ALL');

  const audit = useMemo(() => auditCabinetSchema(CABINET_SCHEMA), []);
  const filteredWires = useMemo(
    () => filterWireList(CABINET_SCHEMA.wires, query, filter),
    [query, filter],
  );

  const handleExportCsv = () => {
    const csv = generateWireListCsv(CABINET_SCHEMA);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'billion-mc600am-wire-list.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <div data-testid="wire-list-view" className="space-y-3">
      {/* Compact Engineering Audit Strip */}
      <div className="grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-xl p-2 bg-white/85 border border-slate-900/[0.09] dark:bg-[#141d2a] dark:border-slate-800">
          <div className="text-[10px] text-slate-500 dark:text-slate-400">إجمالي الأسلاك</div>
          <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {audit.totalWires}
          </div>
        </div>
        <div className="rounded-xl p-2 bg-white/85 border border-slate-900/[0.09] dark:bg-[#141d2a] dark:border-slate-800">
          <div className="text-[10px] text-slate-500 dark:text-slate-400">داخلي / ميداني</div>
          <div className="font-mono text-sm font-bold text-sky-700 dark:text-sky-300 tabular-nums" dir="ltr">
            {audit.internalCabinetWires} / {audit.machineFieldWires}
          </div>
        </div>
        <div className="rounded-xl p-2 bg-white/85 border border-slate-900/[0.09] dark:bg-[#141d2a] dark:border-slate-800">
          <div className="text-[10px] text-slate-500 dark:text-slate-400">تأريض / محصّن</div>
          <div className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums" dir="ltr">
            {audit.peEarthWires} / {audit.shieldedOrTwistedWires}
          </div>
        </div>
      </div>

      {/* Search & Export Toolbar */}
      <div className="space-y-2">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="wire-search-input"
            aria-label="ابحث برقم السلك أو الطرف أو الصمام"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث: W-87 أو YV27 أو X14 أو CAN أو PE..."
            className="w-full h-9 pr-9 pl-3 rounded-xl bg-white border border-slate-900/12 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 dark:bg-[#121a26] dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-900/[0.05] border border-slate-900/10 dark:bg-[#0c1118] dark:border-slate-800">
          {(
            [
              { id: 'ALL', label: `الكل (${audit.totalWires})` },
              { id: 'INTERNAL_CABINET', label: `خزانة (${audit.internalCabinetWires})` },
              { id: 'MACHINE_FIELD', label: `ميدان (${audit.machineFieldWires})` },
              {
                id: 'SHIELDED_PE',
                label: `PE/درع (${audit.peEarthWires + audit.shieldedOrTwistedWires})`,
              },
            ] as { id: WireListFilter; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              data-testid={`wire-filter-${f.id.toLowerCase()}`}
              onClick={() => setFilter(f.id)}
              className={`px-1 py-1.5 rounded-lg text-[10px] font-medium transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                filter === f.id
                  ? 'bg-amber-500/18 text-amber-900 border border-amber-500/45 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/45 font-semibold'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 border border-transparent'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="export-wirelist-csv"
            onClick={handleExportCsv}
            className="flex-1 h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            تصدير جدول الأسلاك (CSV)
          </button>
          <button
            type="button"
            data-testid="print-wirelist"
            onClick={handlePrint}
            className="h-8 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-900/12 text-slate-800 dark:bg-[#16202e] dark:hover:bg-[#1f2d42] dark:border-slate-700 dark:text-slate-200 font-semibold text-[11px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            طباعة
          </button>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
        <span>نتائج الجدول: {filteredWires.length} سلك</span>
        <span className="font-mono text-[10px]" dir="ltr">
          W-01 → W-89
        </span>
      </div>

      {/* Wire Rows */}
      <div className="space-y-1.5">
        {filteredWires.length === 0 ? (
          <div className="p-4 rounded-xl text-center text-xs text-slate-500 dark:text-slate-400 bg-white/70 border border-slate-900/[0.08] dark:bg-[#141d2a] dark:border-slate-800">
            لا توجد أسلاك مطابقة لعبارة البحث الحالية.
          </div>
        ) : (
          filteredWires.map((w) => {
            const fromMeta = findPin(w.from[0], w.from[1]);
            const toMeta = findPin(w.to[0], w.to[1]);
            const isSelected = selectedWireId === w.id;
            const isPe = w.conductorType === 'PE_EARTH';
            const isShielded =
              w.conductorType === 'SHIELDED' || w.conductorType === 'TWISTED_PAIR';

            return (
              <button
                key={w.id}
                type="button"
                data-testid={`wire-list-row-${w.id}`}
                onClick={() => onSelectWire(w.id)}
                className={`w-full text-right p-2.5 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                  isSelected
                    ? 'bg-amber-500/12 border-amber-500/50 dark:bg-amber-500/15 dark:border-amber-400/50'
                    : 'bg-white/85 hover:bg-white border-slate-900/[0.09] dark:bg-[#141d2a] dark:hover:bg-[#1c283b] dark:border-slate-800/90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-xs shrink-0 border border-slate-900/20 dark:border-white/25"
                      style={
                        isPe
                          ? {
                              background:
                                'repeating-linear-gradient(45deg, #facc15 0 4px, #16a34a 4px 8px)',
                            }
                          : { backgroundColor: w.color }
                      }
                      aria-hidden="true"
                    />
                    <span
                      className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 shrink-0"
                      dir="ltr"
                    >
                      {w.code}
                    </span>
                    <span
                      className="text-[11px] font-medium text-slate-900 dark:text-slate-100 truncate"
                      dir="ltr"
                    >
                      {w.label.replace(/^W-\d+:\s*/, '')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {isPe && (
                      <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-lime-500/15 text-lime-800 border border-lime-600/30 dark:bg-lime-500/20 dark:text-lime-200 dark:border-lime-400/30">
                        PE ⏚
                      </span>
                    )}
                    {isShielded && (
                      <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-cyan-500/12 text-cyan-800 border border-cyan-500/30 dark:bg-cyan-500/20 dark:text-cyan-200 dark:border-cyan-400/30">
                        {w.conductorType === 'TWISTED_PAIR' ? 'مجدول' : 'محصّن'}
                      </span>
                    )}
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-medium ${
                        w.wireScope === 'INTERNAL_CABINET'
                          ? 'bg-sky-500/12 text-sky-800 border border-sky-500/30 dark:bg-sky-500/18 dark:text-sky-300 dark:border-sky-400/30'
                          : 'bg-slate-900/[0.06] text-slate-600 border border-slate-900/10 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {w.wireScope === 'INTERNAL_CABINET' ? 'خزانة' : 'ميدان'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono truncate" dir="ltr">
                    {fromMeta?.pin.code ?? w.from[1]} → {toMeta?.pin.code ?? w.to[1]}
                  </span>
                  <span className="font-mono shrink-0" dir="ltr">
                    {w.voltage}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

type IoScopeFilter = 'ALL' | 'CABINET_PACK' | 'MACHINE_FIELD' | 'HAZARDS';

const FullIoMatrixView: React.FC<{
  customWires: CabinetWire[];
  onSelectPin: (componentId: string, pinId: string) => void;
  onFocusUnit: (componentId: string) => void;
}> = ({ customWires, onSelectPin, onFocusUnit }) => {
  const [unitId, setUnitId] = useState<string>('mc600am');
  const [scopeFilter, setScopeFilter] = useState<IoScopeFilter>('ALL');

  const comp = findComponentById(unitId) ?? CABINET_SCHEMA.components[1];
  const packCount = comp.pins.filter((p) => p.wiringScope === 'CABINET_PACK').length;
  const fieldCount = comp.pins.length - packCount;
  const hazardCount = comp.pins.filter((p) => Boolean(p.hazardNote)).length;
  const getCombinedWires = (cId: string, pId: string) => [
    ...getWiresForPin(cId, pId),
    ...customWires.filter(
      (w) =>
        (w.from[0] === cId && w.from[1] === pId) ||
        (w.to[0] === cId && w.to[1] === pId),
    ),
  ];
  const wiredCount = comp.pins.filter(
    (p) => getCombinedWires(comp.id, p.id).length > 0,
  ).length;
  const spareCount = comp.pins.length - wiredCount;

  const filteredPins = comp.pins.filter((pin) => {
    if (scopeFilter === 'CABINET_PACK') return pin.wiringScope === 'CABINET_PACK';
    if (scopeFilter === 'MACHINE_FIELD') return pin.wiringScope === 'MACHINE_FIELD';
    if (scopeFilter === 'HAZARDS') return Boolean(pin.hazardNote);
    return true;
  });

  const unitShortNames: Record<string, string> = {
    relays_k_bank: 'Relais K1–K6',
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
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">اختر الوحدة لعرض كافة أطرافها</span>
          <button
            type="button"
            onClick={() => onFocusUnit(comp.id)}
            className="text-[11px] font-medium text-amber-700 hover:text-amber-600 dark:text-amber-300 dark:hover:text-amber-200 cursor-pointer whitespace-nowrap"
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
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-900 dark:bg-amber-500/20 dark:border-amber-400/60 dark:text-amber-200 font-semibold'
                  : 'bg-white/80 border-slate-900/10 text-slate-600 hover:text-slate-900 hover:bg-white dark:bg-[#141c28] dark:border-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
              dir="ltr"
            >
              {unitShortNames[c.id] ?? c.id} ({c.pins.length})
            </button>
          ))}
        </div>
      </div>

      {/* Component Safety Summary */}
      <div className="p-2.5 rounded-lg bg-amber-50/90 border border-amber-500/35 dark:bg-amber-950/30 dark:border-amber-500/35 space-y-1">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>مخاطر الوحدة: {comp.arabicTitle}</span>
        </div>
        <p className="text-[11px] text-amber-950/85 dark:text-amber-100/85 leading-relaxed">
          {comp.safetyWarning}
        </p>
      </div>

      {/* Scope & Hazard Filter */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-slate-900/[0.05] border border-slate-900/10 dark:bg-[#0c1118] dark:border-slate-800">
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
                  ? 'bg-rose-500/15 text-rose-800 border border-rose-500/40 dark:bg-rose-500/25 dark:text-rose-200 dark:border-rose-400/45'
                  : 'bg-sky-500/15 text-sky-900 border border-sky-500/40 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/40'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 border border-transparent'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Wired vs Spare Audit Summary */}
      <div className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] dark:bg-[#111924] dark:border-slate-800 tabular-nums">
        <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
          موصول بسلك: {wiredCount} طرف
        </span>
        <span className="text-slate-500 dark:text-slate-400">
          احتياطي / غير موصول: {spareCount}
        </span>
      </div>

      {/* Complete Pin List */}
      <div className="space-y-1.5">
        {filteredPins.map((pin) => {
          const isPack = pin.wiringScope === 'CABINET_PACK';
          const pinWires = getCombinedWires(comp.id, pin.id);
          const isWired = pinWires.length > 0;
          return (
            <button
              key={pin.id}
              type="button"
              data-testid={`io-pin-${pin.id}`}
              onClick={() => onSelectPin(comp.id, pin.id)}
              className="w-full text-right p-2.5 rounded-lg bg-white/85 hover:bg-white border border-slate-900/[0.09] dark:bg-[#141d2a] dark:hover:bg-[#1c283b] dark:border-slate-800/90 transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 shrink-0"
                    dir="ltr"
                  >
                    {pin.code}
                  </span>
                  <span className="text-xs text-slate-900 dark:text-slate-100 truncate">
                    {pin.arabicFunction}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {pin.hazardNote && (
                    <AlertTriangle
                      className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400"
                      aria-label="تحذير ومخاطر"
                    />
                  )}
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[9.5px] font-semibold ${
                      isWired
                        ? 'bg-emerald-500/12 text-emerald-800 border border-emerald-500/30 dark:bg-emerald-500/18 dark:text-emerald-300 dark:border-emerald-400/30'
                        : 'bg-slate-900/[0.04] text-slate-500 border border-slate-900/10 dark:bg-slate-800/70 dark:text-slate-400 dark:border-slate-700'
                    }`}
                    dir={isWired ? 'ltr' : undefined}
                  >
                    {isWired
                      ? pinWires.length > 1
                        ? `${pinWires[0].code} +${pinWires.length - 1}`
                        : pinWires[0].code
                      : 'احتياطي'}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                      isPack
                        ? 'bg-sky-500/12 text-sky-800 border border-sky-500/30 dark:bg-sky-500/18 dark:text-sky-300 dark:border-sky-400/30'
                        : 'bg-slate-900/[0.06] text-slate-600 border border-slate-900/10 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                    }`}
                  >
                    {isPack ? 'خزانة' : 'آلة'}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                <span className="truncate font-mono" dir="ltr">
                  {pin.label}
                </span>
                <span className="font-mono shrink-0" dir="ltr">
                  {pin.voltage}
                </span>
              </div>
              {pin.hazardNote && (
                <div className="text-[10px] text-rose-700 dark:text-rose-300/90 leading-snug pt-0.5 border-t border-slate-900/[0.08] dark:border-slate-800/70">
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
      <div className="p-3 rounded-lg bg-white/85 border border-slate-900/[0.09] dark:bg-[#161f2c] dark:border-slate-800 space-y-1">
        <div className="text-xs font-semibold text-slate-900 dark:text-slate-200">
          محاكي أعطال دليل MS/MC-Servo (ص 9 · ص 20–24 · ص 77)
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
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
                  ? 'bg-rose-50 border-rose-500/60 text-rose-950 dark:bg-rose-950/45 dark:border-rose-400/70 dark:text-rose-50'
                  : 'bg-white/85 hover:bg-white border-slate-900/[0.09] text-slate-800 dark:bg-[#161f2c] dark:hover:bg-[#1d2839] dark:border-slate-800 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{fault.titleAr}</span>
                <span
                  className={`font-mono text-[11px] shrink-0 px-1.5 py-0.5 rounded ${
                    isActive
                      ? 'bg-rose-600 text-white dark:bg-rose-500 dark:text-slate-950 font-bold'
                      : 'bg-rose-500/10 text-rose-700 dark:bg-slate-800 dark:text-rose-300'
                  }`}
                  dir="ltr"
                >
                  {fault.code}
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate" dir="ltr">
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
          className="p-3.5 rounded-xl bg-white/95 border border-rose-500/45 dark:bg-[#0d131c] dark:border-rose-500/45 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>بروتوكول التشخيص الفعّال ({activeFault.code})</span>
            </div>
            <button
              type="button"
              onClick={onClearFault}
              className="text-[11px] text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white cursor-pointer"
            >
              إلغاء المحاكاة
            </button>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">العَرض الميداني</div>
            <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">{activeFault.symptomAr}</p>
          </div>

          <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-500/30 dark:bg-[#161f2c] dark:border-slate-800 space-y-1">
            <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">قراءة الأفوميتر المتوقعة</div>
            <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
              {activeFault.meterReadingAr}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">خطوات الإصلاح المرحلية</div>
            <ol className="space-y-1.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed list-decimal pr-4">
              {activeFault.remedyStepsAr.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          {activeFault.standbyRemapHint && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-500/35 dark:bg-emerald-950/35 dark:border-emerald-500/35 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs text-emerald-950 dark:text-emerald-100/90 leading-relaxed">
                {activeFault.standbyRemapHint}
              </p>
            </div>
          )}

          {/* Direct Wire Inspection Links */}
          <div className="space-y-1.5 pt-2 border-t border-slate-900/[0.08] dark:border-slate-800">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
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
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/80 border border-slate-900/12 text-slate-900 dark:bg-[#182232] dark:hover:bg-[#233249] dark:border-slate-700 font-mono text-[11px] dark:text-slate-100 cursor-pointer"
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
      <div className="p-3 rounded-lg bg-white/85 border border-slate-900/[0.09] dark:bg-[#161f2c] dark:border-slate-800 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
          <Camera className="w-3.5 h-3.5" />
          <span>صور الخزانة الحقيقية المطابقة للنموذج</span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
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
              className="rounded-xl bg-white/90 border border-slate-900/[0.09] dark:bg-[#0d131c] dark:border-slate-800 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => !isFailed && onOpenLightbox(asset)}
                className="relative block w-full h-44 bg-slate-100 dark:bg-[#080c12] overflow-hidden group cursor-pointer"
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
                      loading="lazy"
                      decoding="async"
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
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {asset.titleAr}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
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
  customWires: CabinetWire[];
  hasTrace: boolean;
  onSelect: (target: SelectionTarget) => void;
  onTraceCurrent: () => void;
  onClearTrace: () => void;
  onJumpToStep: (step: CycleStepId) => void;
}> = ({
  wireId,
  customWires,
  hasTrace,
  onSelect,
  onTraceCurrent,
  onClearTrace,
  onJumpToStep,
}) => {
  const wire = findWireById(wireId) ?? customWires.find((w) => w.id === wireId);
  if (!wire) return null;

  const fromData = findPin(wire.from[0], wire.from[1]);
  const toData = findPin(wire.to[0], wire.to[1]);
  const primaryPhase = CYCLE_PHASES[wire.step];

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <span
            className="w-3.5 h-3.5 rounded-sm shrink-0 border border-slate-900/20 dark:border-white/25"
            style={{ backgroundColor: wire.color }}
            aria-hidden="true"
          />
          <h3 className="text-base font-bold font-mono text-slate-950 dark:text-slate-50" dir="ltr">
            {wire.label}
          </h3>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {CATEGORY_LABELS_AR[wire.category]} · الجهد المتوقع:{' '}
          <span className="font-mono text-slate-800 dark:text-slate-200" dir="ltr">
            {wire.voltage}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-sky-500/12 text-sky-800 border border-sky-500/30 dark:bg-sky-500/18 dark:text-sky-200 dark:border-sky-400/30">
            {WIRE_SCOPE_LABELS_AR[wire.wireScope]}
          </span>
          <span className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-emerald-500/12 text-emerald-800 border border-emerald-500/30 dark:bg-emerald-500/18 dark:text-emerald-200 dark:border-emerald-400/30">
            {CONDUCTOR_TYPE_LABELS_AR[wire.conductorType]}
          </span>
        </div>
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
            className="px-3 py-2 rounded-lg bg-slate-200/80 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 text-xs dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            إظهار الكل
          </button>
        )}
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-900/[0.08] dark:border-slate-800">
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">مسار الربط (From → To)</div>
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
              className="w-full text-right p-2.5 rounded-lg bg-white/85 hover:bg-white border border-slate-900/[0.09] dark:bg-[#161f2c] dark:hover:bg-[#1c2738] dark:border-slate-800 transition-colors cursor-pointer"
            >
              <div className="text-[11px] text-slate-500 dark:text-slate-400">المصدر (From)</div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="text-xs font-medium text-slate-900 dark:text-slate-100">
                  {fromData.component.arabicTitle}
                </span>
                <span className="font-mono text-xs text-amber-700 dark:text-amber-300" dir="ltr">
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
              className="w-full text-right p-2.5 rounded-lg bg-white/85 hover:bg-white border border-slate-900/[0.09] dark:bg-[#161f2c] dark:hover:bg-[#1c2738] dark:border-slate-800 transition-colors cursor-pointer"
            >
              <div className="text-[11px] text-slate-500 dark:text-slate-400">الوجهة (To)</div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="text-xs font-medium text-slate-900 dark:text-slate-100">
                  {toData.component.arabicTitle}
                </span>
                <span className="font-mono text-xs text-sky-700 dark:text-sky-300" dir="ltr">
                  {toData.pin.label}
                </span>
              </div>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3 pt-2 border-t border-slate-900/[0.08] dark:border-slate-800">
        <div>
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">الوظيفة الهندسية</div>
          <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">{wire.info}</p>
        </div>
        <div className="p-3 rounded-lg bg-white/85 border border-slate-900/[0.09] dark:bg-[#161f2c] dark:border-slate-800 space-y-1">
          <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">فحص الصيانة الميداني</div>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{wire.diagnosticCheck}</p>
        </div>
      </div>

      {primaryPhase && (
        <div className="pt-2 border-t border-slate-900/[0.08] dark:border-slate-800 space-y-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">المرحلة الأساسية في الدورة</div>
          <button
            type="button"
            onClick={() => onJumpToStep(wire.step as CycleStepId)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/85 hover:bg-white border border-slate-900/[0.09] dark:bg-[#161f2c] dark:hover:bg-[#1e2a3c] dark:border-slate-800 text-xs transition-colors cursor-pointer"
          >
            <span className="text-slate-900 dark:text-slate-100 font-medium">{primaryPhase.titleAr}</span>
            <span className="font-mono text-amber-700 dark:text-amber-400 tabular-nums">Step {wire.step}</span>
          </button>
        </div>
      )}
    </div>
  );
};

const PinDetails: React.FC<{
  componentId: string;
  pinId: string;
  customWires: CabinetWire[];
  hasTrace: boolean;
  onSelect: (target: SelectionTarget) => void;
  onFocusUnit: (componentId: string) => void;
  onTraceCurrent: () => void;
  onClearTrace: () => void;
}> = ({
  componentId,
  pinId,
  customWires,
  hasTrace,
  onSelect,
  onFocusUnit,
  onTraceCurrent,
  onClearTrace,
}) => {
  const found = findPin(componentId, pinId);
  if (!found) return null;
  const { component, pin } = found;
  const connectedWires = [
    ...getWiresForPin(componentId, pinId),
    ...customWires.filter(
      (w) =>
        (w.from[0] === componentId && w.from[1] === pinId) ||
        (w.to[0] === componentId && w.to[1] === pinId),
    ),
  ];
  const isPackWired = pin.wiringScope === 'CABINET_PACK';

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold font-mono text-amber-700 dark:text-amber-300" dir="ltr">
            {pin.label}
          </h3>
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300 shrink-0" dir="ltr">
            {pin.voltage}
          </span>
        </div>
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {pin.arabicFunction}
        </div>
        <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span>
            {PIN_DIRECTION_LABELS_AR[pin.direction]} ·{' '}
            <button
              type="button"
              onClick={() => onSelect({ kind: 'component', componentId: component.id })}
              className="text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
            >
              {component.arabicTitle}
            </button>
          </span>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-medium shrink-0 ${
              isPackWired
                ? 'bg-sky-500/12 text-sky-800 border border-sky-500/35 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/35'
                : 'bg-slate-900/[0.06] text-slate-700 border border-slate-900/12 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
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
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-900/12 text-slate-900 dark:bg-[#1c2738] dark:hover:bg-[#243248] dark:border-slate-700 dark:text-slate-100 font-medium text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Cpu className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            تقريب الكاميرا على موقع الطرف
          </button>
        )}
        {hasTrace && (
          <button
            type="button"
            onClick={onClearTrace}
            className="px-3 py-2 rounded-lg bg-slate-200/80 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 text-xs dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            إظهار الكل
          </button>
        )}
      </div>

      {pin.hazardNote && (
        <div
          data-testid="pin-hazard-alert"
          className="p-3 rounded-lg bg-rose-50 border border-rose-500/40 dark:bg-rose-950/40 dark:border-rose-500/45 space-y-1"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>تنبيه ومخاطر الطرف (Safety Hazard)</span>
          </div>
          <p className="text-xs leading-relaxed text-rose-950 dark:text-rose-100/90">{pin.hazardNote}</p>
        </div>
      )}

      <div className="p-3 rounded-lg bg-white/85 border border-slate-900/[0.09] dark:bg-[#161f2c] dark:border-slate-800 space-y-1">
        <div className="text-xs font-semibold text-slate-800 dark:text-slate-300">وظيفة الطرف وفحص الصيانة</div>
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{pin.maintenanceNote}</p>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-900/[0.08] dark:border-slate-800">
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
          الأسلاك المرسومة داخل الخزانة ({connectedWires.length})
        </div>
        {connectedWires.length === 0 ? (
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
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
                  className="w-full text-right p-2.5 rounded-lg bg-white/85 hover:bg-white border border-slate-900/[0.09] dark:bg-[#161f2c] dark:hover:bg-[#1e2a3c] dark:border-slate-800 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-mono text-xs text-slate-900 dark:text-slate-100" dir="ltr">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: w.color }}
                      />
                      {w.label}
                    </span>
                    <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                  </div>
                  {other && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      {isFrom ? 'يتجه إلى:' : 'قادم من:'} {other.component.arabicTitle} (
                      <span className="font-mono text-slate-800 dark:text-slate-300" dir="ltr">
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
          <h3 className="text-base font-bold text-slate-950 dark:text-slate-50">{comp.arabicTitle}</h3>
        </div>
        <p className="font-mono text-xs text-slate-600 dark:text-slate-400" dir="ltr">
          {comp.name} · {comp.dimensionsMm}
        </p>
        <p className="text-xs text-slate-700 dark:text-slate-300">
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
          className="px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-900/12 text-slate-900 dark:bg-[#1c2738] dark:hover:bg-[#25344b] dark:border-slate-700 dark:text-slate-100 text-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          تقريب 3D
        </button>
        {hasTrace && (
          <button
            type="button"
            onClick={onClearTrace}
            className="px-2.5 py-2 rounded-lg bg-slate-200/80 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 text-xs dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            الكل
          </button>
        )}
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-900/[0.08] dark:border-slate-800">
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">المواصفات التقنية</div>
        <div
          className="p-2.5 rounded-lg bg-slate-900/[0.04] border border-slate-900/[0.08] font-mono text-xs text-sky-800 dark:bg-[#0d131c] dark:border-slate-800 dark:text-sky-300"
          dir="ltr"
        >
          {comp.spec}
        </div>
        <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">{comp.notes}</p>
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{comp.roleInBakelite}</p>
      </div>

      <div className="p-3 rounded-lg bg-amber-50/90 border border-amber-500/35 dark:bg-amber-950/35 dark:border-amber-500/35 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>تنبيه السلامة الكهربائية</span>
        </div>
        <p className="text-xs leading-relaxed text-amber-950/85 dark:text-amber-100/90">{comp.safetyWarning}</p>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-900/[0.08] dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            أطراف التوصيل ({comp.pins.length} Pins)
          </div>
          <button
            type="button"
            onClick={onOpenIoMatrix}
            className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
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
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/85 hover:bg-white border border-slate-900/[0.09] dark:bg-[#161f2c] dark:hover:bg-[#1e2a3c] dark:border-slate-800 text-xs transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono font-bold text-amber-700 dark:text-amber-300 shrink-0" dir="ltr">
                  {pin.code}
                </span>
                <span className="text-slate-800 dark:text-slate-200 truncate">{pin.arabicFunction}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {pin.hazardNote && (
                  <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                )}
                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400" dir="ltr">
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
      <div className="p-3 rounded-lg bg-white/85 border border-slate-900/[0.09] dark:bg-[#161f2c] dark:border-slate-800 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            المرحلة الحالية للدورة
          </span>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {currentStep === 0 ? 'STANDBY' : `STEP ${currentStep}/6`}
          </span>
        </div>
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{activePhase.titleAr}</div>
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {activePhase.bakeliteProcessNote}
        </p>
        <div className="text-[11px] text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-900/[0.08] dark:border-slate-800">
          {activePhase.hydraulicContext}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
          <Zap className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          مواصفات الآلة ومنظومة MC600AM + EK112T
        </div>
        <dl className="divide-y divide-slate-900/[0.07] dark:divide-slate-800/80 border border-slate-900/[0.09] dark:border-slate-800 rounded-lg bg-white/85 dark:bg-[#0d131c] text-xs">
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
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          خصوصيات تشغيل الباكيليت (Thermosets)
        </div>
        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed list-disc pr-4">
          {spec.bakeliteNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-900/[0.08] dark:border-slate-800">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
          <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          استكشاف وحدات الخزانة ({CABINET_SCHEMA.components.length})
        </div>
        <div className="space-y-1.5">
          {CABINET_SCHEMA.components.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect({ kind: 'component', componentId: c.id })}
              className="w-full text-right px-3 py-2 rounded-lg bg-white/85 hover:bg-white border border-slate-900/[0.09] dark:bg-[#161f2c] dark:hover:bg-[#1e2a3c] dark:border-slate-800 transition-colors cursor-pointer flex items-center justify-between gap-2"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{c.arabicTitle}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">{c.zone}</div>
              </div>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                {c.pins.length} Pins
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-slate-900/[0.08] dark:border-slate-800">
        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">تسلسل دورة الباكيليت (1–6)</div>
        <div className="grid grid-cols-2 gap-1.5">
          {CYCLE_PHASES.slice(1).map((phase) => (
            <button
              key={phase.step}
              type="button"
              onClick={() => onJumpToStep(phase.step)}
              className={`text-right px-2.5 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                currentStep === phase.step
                  ? 'bg-amber-500/15 border-amber-500/60 text-amber-950 dark:border-amber-400/70 dark:text-amber-200'
                  : 'bg-white/85 border-slate-900/[0.09] text-slate-700 hover:bg-white dark:bg-[#161f2c] dark:border-slate-800 dark:text-slate-300 dark:hover:bg-[#1e2a3c]'
              }`}
            >
              <div className="font-mono text-[11px] text-amber-700 dark:text-amber-400 tabular-nums">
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
    <dt className="text-slate-500 dark:text-slate-400 shrink-0">{label}</dt>
    <dd
      className={`text-slate-900 dark:text-slate-100 text-left ${mono ? 'font-mono tabular-nums' : ''}`}
      dir={mono ? 'ltr' : 'rtl'}
    >
      {value}
    </dd>
  </div>
);
