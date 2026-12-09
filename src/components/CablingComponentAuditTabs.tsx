import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Crosshair,
  Eye,
  GitBranch,
  Info,
  Layers,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  CablingDocument,
  CablingDocumentAudit,
  CablingLink,
  CablingVoltageClass,
  EditableComponentDescriptor,
  EditablePinDescriptor,
  createCablingLink,
  findEditablePin,
  suggestConductorSection,
  suggestSignalRole,
  suggestVoltageClass,
  suggestWireColor,
  validateCablingLink,
} from '../data/cablingDocument';
import { CameraPresetId } from '../three/cabinetScene';
import { CablingPickSlot } from './CablingEditorView';
import { groupEditablePins } from './CablingSpreadsheetTab';
import { OneUiSelect } from './OneUiSelect';

const VOLTAGE_DOT_COLORS: Record<CablingVoltageClass, string> = {
  '24V_DC': '#f59e0b',
  '220V_AC': '#f97316',
  '380V_AC': '#ef4444',
  ANALOG: '#06b6d4',
  TC: '#10b981',
  CAN: '#8b5cf6',
};

/* ──────────────────────────────────────────────────────────────────────────
 * MODE 2: COMPONENT-CENTRIC FIELD ENTRY ("حسب المكوّن")
 * ────────────────────────────────────────────────────────────────────────── */

interface CablingComponentCentricTabProps {
  document: CablingDocument;
  catalog: EditableComponentDescriptor[];
  onAddLink: (link: CablingLink) => void;
  onUpdateLink: (linkId: string, updater: (link: CablingLink) => CablingLink) => void;
  onDeleteLink: (linkId: string) => void;
  onFocusComponent: (componentId: string) => void;
  onStatusMessage: (tone: 'ok' | 'error', text: string) => void;
}

export const CablingComponentCentricTab: React.FC<CablingComponentCentricTabProps> = ({
  document: cablingDoc,
  catalog,
  onAddLink,
  onUpdateLink,
  onDeleteLink,
  onFocusComponent,
  onStatusMessage,
}) => {
  const [selectedCompId, setSelectedCompId] = useState<string>('relays_k_bank');
  const [pinFilter, setPinFilter] = useState<'ALL' | 'DOCUMENTED' | 'UNDOCUMENTED'>('ALL');
  const [assigningPinId, setAssigningPinId] = useState<string | null>(null);
  const [targetCompId, setTargetCompId] = useState<string>('heater_contactors');
  const [targetPinId, setTargetPinId] = useState<string>('km1_a1');
  const [targetVoltage, setTargetVoltage] = useState<CablingVoltageClass>('220V_AC');
  const [targetNote, setTargetNote] = useState<string>('');
  const [assignError, setAssignError] = useState<string | null>(null);

  const selectedComp = useMemo(
    () => catalog.find((c) => c.id === selectedCompId) ?? catalog[0],
    [catalog, selectedCompId],
  );

  // Map every pin of selected component to all links touching it
  const pinLinksMap = useMemo(() => {
    const map = new Map<string, { link: CablingLink; role: 'FROM' | 'TO' }[]>();
    if (!selectedComp) return map;
    for (const l of cablingDoc.links) {
      if (l.from.component === selectedComp.id) {
        const arr = map.get(l.from.pin) ?? [];
        arr.push({ link: l, role: 'FROM' });
        map.set(l.from.pin, arr);
      }
      if (l.to.component === selectedComp.id) {
        const arr = map.get(l.to.pin) ?? [];
        arr.push({ link: l, role: 'TO' });
        map.set(l.to.pin, arr);
      }
    }
    return map;
  }, [cablingDoc.links, selectedComp]);

  const componentStats = useMemo(() => {
    return catalog.map((comp) => {
      const touched = new Set<string>();
      for (const l of cablingDoc.links) {
        if (l.from.component === comp.id) touched.add(l.from.pin);
        if (l.to.component === comp.id) touched.add(l.to.pin);
      }
      return {
        comp,
        documentedCount: touched.size,
        totalPins: comp.pins.length,
      };
    });
  }, [catalog, cablingDoc.links]);

  const filteredGroupedPins = useMemo(() => {
    if (!selectedComp) return [];
    const pins = selectedComp.pins.filter((p) => {
      const count = pinLinksMap.get(p.pinId)?.length ?? 0;
      if (pinFilter === 'DOCUMENTED') return count > 0;
      if (pinFilter === 'UNDOCUMENTED') return count === 0;
      return true;
    });
    return groupEditablePins(pins);
  }, [selectedComp, pinLinksMap, pinFilter]);

  const targetComp = useMemo(
    () => catalog.find((c) => c.id === targetCompId) ?? catalog[0],
    [catalog, targetCompId],
  );

  const openQuickAssign = (pin: EditablePinDescriptor) => {
    setAssignError(null);
    setAssigningPinId(pin.pinId);
    // Pick a smart default target component based on pin group
    const defaultTargetCompId =
      pin.group === 'RELAY_CONTACT'
        ? 'heater_contactors'
        : pin.group === 'RELAY_COIL'
          ? pin.pinId.endsWith('_a1')
            ? 'lrs350_24'
            : 'ek112t'
          : pin.componentId === 'mc600am'
            ? 'ek112t'
            : 'mc600am';
    const nextComp =
      catalog.find((c) => c.id === defaultTargetCompId) ??
      catalog.find((c) => c.id !== pin.componentId) ??
      catalog[0];
    const nextPin =
      nextComp.pins.find((tp) =>
        tp.allowedVoltages.some((v) => pin.allowedVoltages.includes(v)),
      ) ?? nextComp.pins[0];

    setTargetCompId(nextComp.id);
    setTargetPinId(nextPin?.pinId ?? '');
    setTargetVoltage(suggestVoltageClass(pin, nextPin));
    setTargetNote('');
  };

  const handleConfirmAssign = (sourcePin: EditablePinDescriptor) => {
    const destPin = targetComp?.pins.find((p) => p.pinId === targetPinId);
    if (!destPin) return;

    const isField =
      sourcePin.isVirtualMachineSensor ||
      destPin.isVirtualMachineSensor ||
      sourcePin.componentId === 'billion_machine' ||
      destPin.componentId === 'billion_machine' ||
      sourcePin.componentId === 'mold_star_heaters' ||
      destPin.componentId === 'mold_star_heaters';

    const role = suggestSignalRole(sourcePin, destPin);
    const section = suggestConductorSection(targetVoltage, role);
    const color = suggestWireColor(targetVoltage, role);

    const draft = {
      domain: (isField ? 'MACHINE_FIELD' : 'CABINET_INTERNAL') as
        | 'CABINET_INTERNAL'
        | 'MACHINE_FIELD',
      voltageClass: targetVoltage,
      from: {
        component: sourcePin.componentId,
        pin: sourcePin.pinId,
        direction: sourcePin.direction,
      },
      to: {
        component: destPin.componentId,
        pin: destPin.pinId,
        direction: destPin.direction,
      },
      signalRole: role,
      wireColor: color,
      conductorSection: section,
      junctionBox: (isField ? 'DIRECT' : '') as '' | 'DIRECT',
      note: targetNote,
      verified: true,
      active: true,
    };

    const check = validateCablingLink(draft, cablingDoc.links);
    if (!check.valid) {
      const firstErr = check.issues.find((i) => i.severity === 'error');
      setAssignError(firstErr?.messageAr ?? 'تعارض كهربائي غير مسموح به.');
      return;
    }

    const created = createCablingLink(draft, cablingDoc.links);
    onAddLink(created);
    setAssignError(null);
    setAssigningPinId(null);
    onStatusMessage(
      'ok',
      `تم ربط ${sourcePin.code} ← ${destPin.code} (${created.linkId}) وتوثيقه.`,
    );
  };

  return (
    <div
      data-testid="cabling-component-mode"
      className="flex flex-col md:flex-row gap-3 h-full min-h-0"
    >
      {/* Component Directory Sidebar */}
      <aside className="md:w-[235px] shrink-0 flex flex-row md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto tech-scroll pb-1 md:pb-0">
        {componentStats.map(({ comp, documentedCount, totalPins }) => {
          const isSelected = selectedComp?.id === comp.id;
          const pct = totalPins > 0 ? Math.round((documentedCount / totalPins) * 100) : 0;
          return (
            <button
              key={comp.id}
              type="button"
              data-testid={`comp-select-${comp.id}`}
              onClick={() => {
                setSelectedCompId(comp.id);
                setAssigningPinId(null);
                setAssignError(null);
              }}
              className={`shrink-0 md:shrink text-right rounded-xl px-3 py-2 border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-sky-500/12 border-sky-500/45 text-slate-900 dark:bg-sky-400/15 dark:border-sky-400/45 dark:text-white'
                  : 'bg-white/75 dark:bg-white/[0.03] border-slate-900/[0.08] dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold truncate">{comp.shortLabel}</span>
                <span
                  className="text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0"
                  dir="ltr"
                >
                  {documentedCount}/{totalPins}
                </span>
              </div>
              <div className="mt-1.5 h-1 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </aside>

      {/* Selected Component Pins Matrix */}
      {selectedComp && (
        <div className="flex-1 min-w-0 flex flex-col min-h-0 rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-white/85 dark:bg-[#0b111c]/90 overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-900/[0.08] dark:border-white/[0.09] flex flex-wrap items-center justify-between gap-2 shrink-0 bg-slate-50/80 dark:bg-[#111927]/80">
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                {selectedComp.arabicTitle}
              </h3>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                {selectedComp.name} · {selectedComp.pins.length} طرف
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="inline-flex rounded-lg bg-slate-900/[0.05] dark:bg-black/35 p-0.5 border border-slate-900/[0.08] dark:border-white/[0.08]">
                {(
                  [
                    ['ALL', 'الكل'],
                    ['UNDOCUMENTED', 'غير موثّق'],
                    ['DOCUMENTED', 'موثّق'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPinFilter(key)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                      pinFilter === key
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {selectedComp.id !== 'machine_xv_sensors' && (
                <button
                  type="button"
                  onClick={() => onFocusComponent(selectedComp.id)}
                  className="h-7 px-2.5 rounded-full bg-sky-500/12 hover:bg-sky-500/20 border border-sky-500/30 text-[11px] font-semibold text-sky-800 dark:text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span>تركيز 3D</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto tech-scroll p-3 space-y-4">
            {filteredGroupedPins.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500 dark:text-slate-400">
                لا توجد أطراف في هذه التصفية حالياً.
              </div>
            ) : (
              filteredGroupedPins.map((grp) => (
                <section key={grp.group} className="space-y-1.5">
                  <h4 className="text-[11px] font-bold text-slate-600 dark:text-slate-300 border-b border-slate-900/[0.07] dark:border-white/[0.08] pb-1 flex items-center justify-between">
                    <span>{grp.label}</span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {grp.pins.length}
                    </span>
                  </h4>
                  <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                    {grp.pins.map((pin) => {
                      const linked = pinLinksMap.get(pin.pinId) ?? [];
                      const isAssigning = assigningPinId === pin.pinId;

                      return (
                        <div
                          key={pin.pinId}
                          data-testid={`comp-pin-row-${pin.pinId}`}
                          className="py-2 flex flex-col gap-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                                  dir="ltr"
                                >
                                  {pin.code}
                                </span>
                                <span className="text-[11px] text-slate-600 dark:text-slate-300">
                                  {pin.arabicFunction}
                                </span>
                                <span
                                  className="text-[10px] font-mono text-slate-400 dark:text-slate-500"
                                  dir="ltr"
                                >
                                  {pin.allowedVoltages.join(' / ')}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              data-testid={`comp-assign-btn-${pin.pinId}`}
                              onClick={() =>
                                isAssigning
                                  ? setAssigningPinId(null)
                                  : openQuickAssign(pin)
                              }
                              className="h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 bg-slate-900/[0.05] hover:bg-sky-500/15 text-slate-800 hover:text-sky-800 dark:bg-white/[0.07] dark:hover:bg-sky-400/20 dark:text-slate-200 dark:hover:text-sky-200 transition-colors cursor-pointer shrink-0"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{isAssigning ? 'إلغاء' : 'ربط إلى...'}</span>
                            </button>
                          </div>

                          {/* Existing links on this pin (multi-drop friendly) */}
                          {linked.length > 0 && (
                            <div className="pr-3 border-r-2 border-emerald-500/40 space-y-1">
                              {linked.map(({ link, role }) => {
                                const peer =
                                  role === 'FROM'
                                    ? findEditablePin(link.to.component, link.to.pin)
                                    : findEditablePin(link.from.component, link.from.pin);
                                return (
                                  <div
                                    key={link.linkId}
                                    className="flex items-center justify-between gap-2 text-[11px] bg-slate-900/[0.025] dark:bg-white/[0.03] rounded-lg px-2.5 py-1.5"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: link.wireColor }}
                                      />
                                      <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                                        {link.linkId}
                                      </span>
                                      <span className="text-slate-500 dark:text-slate-400">
                                        {role === 'FROM' ? '← إلى' : '← من'}
                                      </span>
                                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                        {peer?.componentName ?? ''} ·{' '}
                                        <span className="font-mono text-sky-700 dark:text-sky-300">
                                          {peer?.code ?? ''}
                                        </span>
                                      </span>
                                      <span
                                        className="font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0"
                                        dir="ltr"
                                      >
                                        {link.voltageClass} · {link.conductorSection}mm²
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUpdateLink(link.linkId, (cur) => ({
                                            ...cur,
                                            verified: !cur.verified,
                                          }))
                                        }
                                        aria-label={`تبديل التوثيق للرابط ${link.linkId}`}
                                        className={`p-1 rounded cursor-pointer ${
                                          link.verified
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-slate-400 hover:text-slate-700'
                                        }`}
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onDeleteLink(link.linkId)}
                                        aria-label={`حذف الرابط ${link.linkId}`}
                                        className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Inline Quick-Assign Bar */}
                          {isAssigning && (
                            <div className="rounded-xl bg-sky-500/[0.06] dark:bg-sky-400/[0.08] border border-sky-500/30 p-2.5 space-y-2">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <OneUiSelect
                                  ariaLabel="المكوّن الوجهة"
                                  data-testid="comp-assign-target-comp"
                                  variant="field"
                                  value={targetCompId}
                                  onChange={(nextCompId) => {
                                    const nextC = catalog.find((c) => c.id === nextCompId);
                                    setTargetCompId(nextCompId);
                                    const firstMatch =
                                      nextC?.pins.find((tp) =>
                                        tp.allowedVoltages.some((v) =>
                                          pin.allowedVoltages.includes(v),
                                        ),
                                      ) ?? nextC?.pins[0];
                                    setTargetPinId(firstMatch?.pinId ?? '');
                                    setTargetVoltage(suggestVoltageClass(pin, firstMatch));
                                    setAssignError(null);
                                  }}
                                  options={catalog.map((c) => ({
                                    value: c.id,
                                    label: c.shortLabel,
                                    keywords: `${c.name} ${c.id}`,
                                  }))}
                                  className="w-full"
                                />

                                <OneUiSelect
                                  ariaLabel="الطرف الوجهة"
                                  data-testid="comp-assign-target-pin"
                                  variant="field"
                                  mono
                                  value={targetPinId}
                                  onChange={(nextPinId) => {
                                    setTargetPinId(nextPinId);
                                    const nextP = targetComp?.pins.find(
                                      (p) => p.pinId === nextPinId,
                                    );
                                    setTargetVoltage(suggestVoltageClass(pin, nextP));
                                    setAssignError(null);
                                  }}
                                  options={(targetComp?.pins ?? []).map((tp) => ({
                                    value: tp.pinId,
                                    label: `${tp.code} — ${tp.arabicFunction}`,
                                    code: tp.code,
                                    description: tp.arabicFunction,
                                    keywords: `${tp.code} ${tp.arabicFunction} ${tp.pinId}`,
                                  }))}
                                  searchPlaceholder="ابحث برمز الطرف..."
                                  menuMinWidth={260}
                                  className="w-full"
                                />

                                <OneUiSelect
                                  ariaLabel="فئة الجهد"
                                  data-testid="comp-assign-voltage"
                                  variant="field"
                                  mono
                                  dir="ltr"
                                  value={targetVoltage}
                                  onChange={(v) => setTargetVoltage(v)}
                                  options={pin.allowedVoltages.map((v) => ({
                                    value: v,
                                    label: v,
                                    dotColor: VOLTAGE_DOT_COLORS[v],
                                  }))}
                                  menuMinWidth={160}
                                  className="w-full"
                                />
                              </div>

                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  aria-label="ملاحظة الربط"
                                  value={targetNote}
                                  onChange={(e) => setTargetNote(e.target.value)}
                                  placeholder="ملاحظة ميدانية اختيارية..."
                                  className="flex-1 h-8 px-2.5 rounded-lg bg-white dark:bg-[#0d1420] border border-slate-900/[0.12] dark:border-white/[0.12] text-xs text-slate-900 dark:text-slate-100"
                                />
                                <button
                                  type="button"
                                  data-testid="comp-assign-confirm-btn"
                                  onClick={() => handleConfirmAssign(pin)}
                                  className="h-8 px-3.5 rounded-full oneui-primary-cta text-xs font-bold cursor-pointer shrink-0"
                                >
                                  حفظ الربط
                                </button>
                              </div>

                              {assignError && (
                                <p className="text-[11px] text-rose-700 dark:text-rose-300 flex items-center gap-1">
                                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                                  <span>{assignError}</span>
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ──────────────────────────────────────────────────────────────────────────
 * MODE 3: 3D PICK, LIVE ENGINEERING AUDIT & WORKSHOP GUIDE ("الالتقاط والتدقيق")
 * ────────────────────────────────────────────────────────────────────────── */

interface CablingPickAuditTabProps {
  audit: CablingDocumentAudit;
  pickSlotMode: CablingPickSlot;
  onPickSlotModeChange: (slot: CablingPickSlot) => void;
  onFocusPreset: (preset: CameraPresetId) => void;
  onFocusComponent: (componentId: string) => void;
  onJumpToSpreadsheet: () => void;
}

const CAMERA_FOCUS_BUTTONS: readonly { id: CameraPresetId; label: string }[] = [
  { id: 'OVERVIEW', label: 'الخزانة كاملة' },
  { id: 'K_RELAYS', label: 'الريليهات K1–K6' },
  { id: 'CONTROL', label: 'MC600AM' },
  { id: 'RELAY', label: 'لوحة EK112T' },
  { id: 'FIELD', label: 'LRS-350 و KM1/KM2' },
  { id: 'STRONG', label: 'القسم القوي VFD/DPX³' },
];

export const CablingPickAuditTab: React.FC<CablingPickAuditTabProps> = ({
  audit,
  pickSlotMode,
  onPickSlotModeChange,
  onFocusPreset,
  onFocusComponent,
  onJumpToSpreadsheet,
}) => {
  return (
    <div
      data-testid="cabling-audit-mode"
      className="h-full min-h-0 overflow-y-auto tech-scroll space-y-3.5 pl-0.5"
    >
      {/* 1. Interactive 3D Screw Picking Console */}
      <section className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-white/85 dark:bg-[#0b111c]/90 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Crosshair className="w-4 h-4 text-amber-500" />
              <span>التقاط البراغي والأطراف مباشرة من الخزانة 3D</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              فعّل وضع الالتقاط ثم انقر مباشرة على أي برغي في مشهد الخزانة لتعبئة المصدر أو الوجهة تلقائياً في الجدول.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onPickSlotModeChange(pickSlotMode === 'from' ? null : 'from')
              }
              className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                pickSlotMode === 'from'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-amber-500/12 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/35'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{pickSlotMode === 'from' ? 'جارٍ التقاط المصدر...' : 'التقاط المصدر (From)'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onPickSlotModeChange(pickSlotMode === 'to' ? null : 'to')
              }
              className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                pickSlotMode === 'to'
                  ? 'bg-sky-500 text-white shadow-sm'
                  : 'bg-sky-500/12 hover:bg-sky-500/20 text-sky-800 dark:text-sky-200 border border-sky-500/35'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{pickSlotMode === 'to' ? 'جارٍ التقاط الوجهة...' : 'التقاط الوجهة (To)'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-1">
            توجيه الكاميرا سريعاً:
          </span>
          {CAMERA_FOCUS_BUTTONS.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => onFocusPreset(btn.id)}
              className="h-7 px-2.5 rounded-full text-[11px] font-medium bg-slate-900/[0.045] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>
      </section>

      {/* 2. Live Engineering Audit Report */}
      <section className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-white/85 dark:bg-[#0b111c]/90 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>تقرير التدقيق الكهربائي الحي (Live Audit)</span>
          </h3>
          <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums">
            <span className="text-rose-700 dark:text-rose-300 font-semibold">
              أخطاء: {audit.errorCount}
            </span>
            <span className="text-amber-700 dark:text-amber-300 font-semibold">
              تحذيرات: {audit.warningCount}
            </span>
            <span className="text-sky-700 dark:text-sky-300 font-semibold">
              Multi-drop: {audit.multiDropSources.length}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              قيد المراجعة: {audit.unverifiedCount}
            </span>
          </div>
        </div>

        {audit.findings.length === 0 ? (
          <div className="rounded-xl bg-emerald-500/[0.08] border border-emerald-500/25 px-3 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              لا توجد أخطاء أو تحذيرات عزل/مقطع/أزواج مفقودة في الروابط المسجّلة حالياً.
            </span>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[220px] overflow-y-auto tech-scroll">
            {audit.findings.map((finding) => (
              <div
                key={finding.id}
                className={`rounded-xl px-3 py-2 text-xs flex items-start justify-between gap-2 border ${
                  finding.severity === 'error'
                    ? 'bg-rose-500/[0.08] border-rose-500/30 text-rose-800 dark:text-rose-200'
                    : finding.severity === 'warning'
                      ? 'bg-amber-500/[0.08] border-amber-500/30 text-amber-900 dark:text-amber-200'
                      : 'bg-sky-500/[0.07] border-sky-500/25 text-sky-900 dark:text-sky-200'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  {finding.severity === 'error' ? (
                    <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  ) : finding.severity === 'warning' ? (
                    <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  ) : (
                    <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  )}
                  <span className="leading-relaxed">
                    {finding.linkId && (
                      <strong className="font-mono ml-1.5">{finding.linkId}</strong>
                    )}
                    {finding.messageAr}
                  </span>
                </div>
                {finding.linkId && (
                  <button
                    type="button"
                    onClick={onJumpToSpreadsheet}
                    className="text-[11px] font-semibold underline shrink-0 cursor-pointer"
                  >
                    عرض بالجدول
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Multi-drop summary */}
        {audit.multiDropSources.length > 0 && (
          <div className="pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
            <h4 className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-sky-500" />
              <span>نقاط التوزيع المتعدد (Multi-drop)</span>
            </h4>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {audit.multiDropSources.map((src) => (
                <div
                  key={`${src.componentId}:${src.pinId}`}
                  className="px-2.5 py-1 rounded-lg bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/[0.08] dark:border-white/[0.08] font-mono"
                  dir="ltr"
                >
                  {src.pinCode} → {src.linkIds.join(', ')}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Component Coverage Matrix */}
        <div className="pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
          <h4 className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-amber-500" />
            <span>تغطية توثيق المكوّنات</span>
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {audit.componentCoverage.map((cov) => {
              const pct =
                cov.totalPins > 0
                  ? Math.round((cov.documentedPins / cov.totalPins) * 100)
                  : 0;
              return (
                <button
                  key={cov.componentId}
                  type="button"
                  onClick={() => onFocusComponent(cov.componentId)}
                  className="text-right p-2 rounded-xl bg-slate-900/[0.03] hover:bg-slate-900/[0.06] dark:bg-white/[0.03] dark:hover:bg-white/[0.06] border border-slate-900/[0.07] dark:border-white/[0.08] transition-colors cursor-pointer"
                >
                  <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {cov.shortLabel}
                  </div>
                  <div
                    className="flex items-center justify-between text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1"
                    dir="ltr"
                  >
                    <span>
                      {cov.documentedPins}/{cov.totalPins} pins
                    </span>
                    <span>{pct}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Concise Field Transfer Guide */}
      <section className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-white/85 dark:bg-[#0b111c]/90 p-3.5 space-y-2">
        <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
          <BookOpen className="w-4 h-4 text-sky-500" />
          <span>دليل ميداني سريع: كيف تنقل توصيلات الخزانة الحقيقية إلى هنا؟</span>
        </h3>
        <ol className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed list-decimal list-inside">
          <li>
            <strong className="text-slate-900 dark:text-slate-100">ابدأ بالتغذية والريليهات:</strong>{' '}
            أدخل خطوط <span className="font-mono">+24V / 0V</span> من <span className="font-mono">LRS-350-24</span> إلى ملفات <span className="font-mono">K1–K6</span> وبطاقة <span className="font-mono">EK112T</span> أولاً.
          </li>
          <li>
            <strong className="text-slate-900 dark:text-slate-100">وثّق حسب المكوّن:</strong>{' '}
            استخدم تبويب «حسب المكوّن» لاختيار <span className="font-mono">MC600AM</span> أو <span className="font-mono">K1–K6</span> وتعيين كل برغي بضغطة واحدة مع دعم <span className="font-mono">Multi-drop</span>.
          </li>
          <li>
            <strong className="text-slate-900 dark:text-slate-100">افصل الميدان عن الخزانة:</strong>{' '}
            سجّل حساسات <span className="font-mono">XV-01..XV-33</span> تحت نطاق «ميدان الآلة» مع رقم علبة التجميع (<span className="font-mono">JB-01..JB-04</span>) ووسم الكابل.
          </li>
          <li>
            <strong className="text-slate-900 dark:text-slate-100">احفظ وصدّر دورياً:</strong>{' '}
            احفظ نسخة محلية مؤرّخة بعد كل جلسة، وصدّر ملف <span className="font-mono">JSON</span> للنسخ الاحتياطي أو <span className="font-mono">CSV</span> للطباعة في الورشة.
          </li>
        </ol>
      </section>
    </div>
  );
};
