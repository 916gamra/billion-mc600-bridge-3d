import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Crosshair,
  Eye,
  EyeOff,
  GitBranch,
  Info,
  Link2,
  Network,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CABLING_NODE_KIND_DESC_AR,
  CABLING_NODE_KIND_LABELS_AR,
  CablingDocument,
  CablingDocumentAudit,
  CablingLink,
  CablingLinkDraft,
  CablingNode,
  CablingNodeAnchor,
  CablingNodeKind,
  CablingVoltageClass,
  EditableComponentDescriptor,
  EditablePinDescriptor,
  PIN_DIRECTION_SHORT_AR,
  PIN_GROUP_LABELS_AR,
  PIN_GROUP_ORDER,
  PinGroupCategory,
  VOLTAGE_CLASS_DOT_COLORS,
  buildAdaptiveComponentGraph,
  createCablingLink,
  findEditablePin,
  getCompatibleTargetPins,
  groupEditablePins,
  nextNodeId,
  suggestConductorSection,
  suggestNodeKind,
  suggestNodeLabel,
  suggestSignalRole,
  suggestVoltageClass,
  suggestWireColor,
  validateCablingLink,
} from '../data/cablingDocument';
import { CameraPresetId } from '../three/cabinetScene';
import { CablingPickSlot } from './CablingEditorView';
import {
  OneUiSelect,
  type SelectOptionItem as OneUiSelectOption,
} from './OneUiSelect';

interface PinRowDraftState {
  targetCompId: string;
  targetPinId: string;
  voltageClass?: CablingVoltageClass;
  nodeKind?: CablingNodeKind;
  nodeLabel?: string;
  note: string;
}

export interface ComponentPinJumpTarget {
  componentId: string;
  pinId?: string;
  nonce: number;
}

/* ============================================================================
 * TAB 1 (DEFAULT): INTELLIGENT COMPONENT-ROW EDITOR WITH ADAPTIVE GRAPH & NODES
 * ========================================================================== */

interface CablingComponentCentricTabProps {
  document: CablingDocument;
  catalog: EditableComponentDescriptor[];
  jumpTarget: ComponentPinJumpTarget | null;
  onAddLink: (link: CablingLink) => void;
  onUpdateLink: (
    linkId: string,
    updater: (link: CablingLink) => CablingLink,
  ) => void;
  onDeleteLink: (linkId: string) => void;
  onCreateNodeWithBranch: (
    anchor: CablingNodeAnchor,
    draft: CablingLinkDraft,
    options?: { kind?: CablingNodeKind; label?: string; note?: string },
  ) => { ok: boolean; nodeId?: string; errorAr?: string };
  onPromotePinToNode: (
    anchor: CablingNodeAnchor,
    voltageClass: CablingVoltageClass,
    domain: 'CABINET_INTERNAL' | 'MACHINE_FIELD',
    kind: CablingNodeKind,
    label: string,
  ) => void;
  onFocusWireIn3D: (link: CablingLink) => void;
  onFocusComponent: (componentId: string) => void;
  onFocusNodeIn3D?: (nodeId: string) => void;
  onStatusMessage: (tone: 'ok' | 'error', text: string) => void;
}

type PinFilterMode = 'ALL' | 'WIRED' | 'EMPTY' | 'NODES';

const NODE_KIND_OPTIONS: OneUiSelectOption<CablingNodeKind>[] = (
  Object.keys(CABLING_NODE_KIND_LABELS_AR) as CablingNodeKind[]
).map((k) => ({
  value: k,
  label: CABLING_NODE_KIND_LABELS_AR[k],
  description: CABLING_NODE_KIND_DESC_AR[k],
  dotColor:
    k === 'POWER_BUS'
      ? '#f59e0b'
      : k === 'COMMON_RETURN'
        ? '#0ea5e9'
        : k === 'SIGNAL_SPLIT'
          ? '#a855f7'
          : '#10b981',
}));

export const CablingComponentCentricTab: React.FC<
  CablingComponentCentricTabProps
> = ({
  document: cablingDoc,
  catalog,
  jumpTarget,
  onAddLink,
  onUpdateLink,
  onDeleteLink,
  onCreateNodeWithBranch,
  onPromotePinToNode,
  onFocusWireIn3D,
  onFocusComponent,
  onFocusNodeIn3D,
  onStatusMessage,
}) => {
  // Default to MC600AM PLC (primary cabinet hub)
  const [selectedCompId, setSelectedCompId] = useState<string>('mc600am');
  const [highlightedPinId, setHighlightedPinId] = useState<string | null>(null);
  const [pinSearch, setPinSearch] = useState('');
  const [pinFilter, setPinFilter] = useState<PinFilterMode>('ALL');
  const [groupFilter, setGroupFilter] = useState<PinGroupCategory | 'ALL'>('ALL');
  const [showIncompatiblePins, setShowIncompatiblePins] = useState(false);

  // Per-pin inline row drafts (keyed by `${compId}::${pinId}`)
  const [rowDrafts, setRowDrafts] = useState<Record<string, PinRowDraftState>>(
    {},
  );
  // Expanded `+ فرع` inline composers for pins that already have >=1 link
  const [expandedBranchRows, setExpandedBranchRows] = useState<
    Record<string, boolean>
  >({});

  // Handle jump requests from Audit tab or peer links
  useEffect(() => {
    if (!jumpTarget) return;
    if (catalog.some((c) => c.id === jumpTarget.componentId)) {
      setSelectedCompId(jumpTarget.componentId);
      setPinFilter('ALL');
      setGroupFilter('ALL');
      setPinSearch('');
      setHighlightedPinId(jumpTarget.pinId ?? null);
    }
  }, [jumpTarget, catalog]);

  // Smoothly scroll highlighted pin into view when jumping from Audit or Peer chip
  useEffect(() => {
    if (!highlightedPinId) return;
    const el = document.querySelector(
      `[data-testid="component-pin-row-${highlightedPinId}"]`,
    );
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedPinId, selectedCompId]);

  const selectedComp = useMemo(
    () => catalog.find((c) => c.id === selectedCompId) ?? catalog[0],
    [catalog, selectedCompId],
  );

  // Adaptive bidirectional graph for the currently selected component
  const graph = useMemo(
    () => buildAdaptiveComponentGraph(cablingDoc, selectedComp.id),
    [cablingDoc, selectedComp.id],
  );

  // Component selector dropdown options (showing live link counts)
  const componentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of cablingDoc.links) {
      map.set(l.from.component, (map.get(l.from.component) ?? 0) + 1);
      if (l.to.component !== l.from.component) {
        map.set(l.to.component, (map.get(l.to.component) ?? 0) + 1);
      }
    }
    return map;
  }, [cablingDoc.links]);

  // Prioritized destination component options: already-connected peers first!
  const targetComponentOptions = useMemo<OneUiSelectOption<string>[]>(() => {
    const connectedIds = new Set(graph.connectedPeerIdsRanked);
    const rankedPeers: OneUiSelectOption<string>[] = [];
    const others: OneUiSelectOption<string>[] = [];

    for (const peerId of graph.connectedPeerIdsRanked) {
      const comp = catalog.find((c) => c.id === peerId);
      if (!comp) continue;
      const cnt = graph.connectedPeerCounts.get(peerId) ?? 0;
      rankedPeers.push({
        value: comp.id,
        label: comp.shortLabel,
        description: `${comp.arabicTitle} · ${cnt} رابط حالي`,
        group: 'مرتبط بهذا المكوّن سابقاً',
        dotColor: '#10b981',
      });
    }

    for (const comp of catalog) {
      if (connectedIds.has(comp.id)) continue;
      others.push({
        value: comp.id,
        label: comp.shortLabel,
        description:
          comp.id === selectedComp.id
            ? `${comp.arabicTitle} (ربط داخلي بين طرفين مختلفين)`
            : comp.arabicTitle,
        group: 'مكوّنات الخزانة والميدان',
        dotColor:
          comp.circuitDomain === 'STRONG_ELECTRIC'
            ? '#ef4444'
            : comp.circuitDomain === 'POWER_RELAY'
              ? '#f59e0b'
              : '#0ea5e9',
      });
    }

    return [...rankedPeers, ...others];
  }, [catalog, graph, selectedComp.id]);

  // Available pin groups inside selected component
  const availableGroups = useMemo(() => {
    const set = new Set<PinGroupCategory>();
    for (const p of selectedComp.pins) set.add(p.group);
    return PIN_GROUP_ORDER.filter((g) => set.has(g));
  }, [selectedComp]);

  // Filtered pin rows
  const filteredPins = useMemo(() => {
    const q = pinSearch.trim().toLowerCase();
    return selectedComp.pins.filter((p) => {
      if (groupFilter !== 'ALL' && p.group !== groupFilter) return false;
      const conns = graph.linksByPin.get(p.pinId) ?? [];
      const pinNodes = graph.nodesByPin.get(p.pinId) ?? [];
      if (pinFilter === 'WIRED' && conns.length === 0) return false;
      if (pinFilter === 'EMPTY' && conns.length > 0) return false;
      if (pinFilter === 'NODES' && pinNodes.length === 0) return false;
      if (q) {
        const peerText = conns
          .map(
            (c) =>
              `${c.peerComponentLabel} ${c.peerPinCode} ${c.link.linkId} ${c.link.nodeId ?? ''} ${c.link.note}`,
          )
          .join(' ');
        const hay =
          `${p.code} ${p.arabicFunction} ${p.label} ${PIN_GROUP_LABELS_AR[p.group]} ${peerText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedComp, pinSearch, pinFilter, groupFilter, graph]);

  const pinGroups = useMemo(() => groupEditablePins(filteredPins), [filteredPins]);

  const getRowKey = (pinId: string) => `${selectedComp.id}::${pinId}`;

  const patchRowDraft = (
    pin: EditablePinDescriptor,
    patch: Partial<PinRowDraftState>,
  ) => {
    const key = getRowKey(pin.pinId);
    setRowDrafts((prev) => {
      const cur: PinRowDraftState = prev[key] ?? {
        targetCompId: '',
        targetPinId: '',
        note: '',
      };
      return {
        ...prev,
        [key]: { ...cur, ...patch },
      };
    });
  };

  const clearRowDraft = (pinId: string) => {
    const key = getRowKey(pinId);
    setRowDrafts((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setExpandedBranchRows((prev) => ({ ...prev, [key]: false }));
  };

  const handleJumpToPeer = (peerCompId: string, peerPinId: string) => {
    setSelectedCompId(peerCompId);
    setPinFilter('ALL');
    setGroupFilter('ALL');
    setPinSearch('');
    setHighlightedPinId(peerPinId);
  };

  const buildDraftForPinRow = (
    sourcePin: EditablePinDescriptor,
    rowState: PinRowDraftState,
    existingNode?: CablingNode,
  ): {
    draft: CablingLinkDraft;
    targetPin: EditablePinDescriptor;
  } | null => {
    if (!rowState.targetCompId || !rowState.targetPinId) return null;
    const targetPin = findEditablePin(
      rowState.targetCompId,
      rowState.targetPinId,
    );
    if (!targetPin) return null;

    const suggestedV = suggestVoltageClass(sourcePin, targetPin);
    const voltageClass = rowState.voltageClass ?? suggestedV;
    const signalRole = suggestSignalRole(sourcePin, targetPin);
    const wireColor = suggestWireColor(voltageClass, signalRole);
    const conductorSection = suggestConductorSection(voltageClass, signalRole);
    const isField =
      sourcePin.isVirtualMachineSensor ||
      targetPin.isVirtualMachineSensor ||
      sourcePin.componentId === 'billion_machine' ||
      targetPin.componentId === 'billion_machine' ||
      sourcePin.componentId === 'mold_star_heaters' ||
      targetPin.componentId === 'mold_star_heaters';

    const draft: CablingLinkDraft = {
      domain: isField ? 'MACHINE_FIELD' : 'CABINET_INTERNAL',
      voltageClass,
      from: {
        component: sourcePin.componentId,
        pin: sourcePin.pinId,
        direction: sourcePin.direction,
      },
      to: {
        component: targetPin.componentId,
        pin: targetPin.pinId,
        direction: targetPin.direction,
      },
      signalRole,
      wireColor,
      conductorSection,
      note: rowState.note.trim(),
      verified: false,
      active: true,
      ...(existingNode ? { nodeId: existingNode.nodeId } : {}),
    };

    return { draft, targetPin };
  };

  const upcomingNodeId = useMemo(
    () => nextNodeId(cablingDoc.nodes ?? []),
    [cablingDoc.nodes],
  );

  return (
    <div
      data-testid="cabling-component-tab"
      className="flex flex-col h-full gap-2.5 overflow-hidden"
    >
      {/* Top Component Switcher Strip (Samsung One UI 8 Capsules) */}
      <div className="shrink-0 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {catalog.map((comp) => {
            const isSel = comp.id === selectedComp.id;
            const linkCnt = componentCounts.get(comp.id) ?? 0;
            return (
              <button
                key={comp.id}
                type="button"
                data-testid={`comp-chip-${comp.id}`}
                onClick={() => {
                  setSelectedCompId(comp.id);
                  setGroupFilter('ALL');
                  setPinSearch('');
                  setHighlightedPinId(null);
                }}
                className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  isSel
                    ? 'bg-sky-600 text-white border-sky-500 shadow-sm dark:bg-sky-500 dark:border-sky-400'
                    : 'bg-slate-900/[0.04] hover:bg-slate-900/[0.08] border-slate-900/[0.09] text-slate-700 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] dark:border-white/[0.1] dark:text-slate-200'
                }`}
              >
                <span>{comp.shortLabel}</span>
                <span
                  className={`text-[10.5px] font-mono tabular-nums ${
                    isSel
                      ? 'text-sky-100'
                      : linkCnt > 0
                        ? 'text-emerald-700 dark:text-emerald-300 font-bold'
                        : 'text-slate-400'
                  }`}
                  dir="ltr"
                >
                  {linkCnt > 0 ? `${linkCnt}` : `0`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Component Engineering Summary + Filter Controls */}
        <div className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-slate-900/[0.025] dark:bg-white/[0.03] px-3 py-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {selectedComp.arabicTitle}
                </h3>
                <span
                  className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums"
                  dir="ltr"
                >
                  {graph.documentedPinCount}/{selectedComp.pins.length} طرف موثّق ·{' '}
                  {graph.totalLinks} رابط
                </span>
              </div>
              {graph.connectedPeerIdsRanked.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="text-slate-500 dark:text-slate-400">
                    مرتبط بـ:
                  </span>
                  {graph.connectedPeerIdsRanked.map((peerId) => {
                    const peerComp = catalog.find((c) => c.id === peerId);
                    const cnt = graph.connectedPeerCounts.get(peerId) ?? 0;
                    if (!peerComp) return null;
                    return (
                      <button
                        key={peerId}
                        type="button"
                        onClick={() => {
                          setSelectedCompId(peerId);
                          setGroupFilter('ALL');
                          setHighlightedPinId(null);
                        }}
                        className="px-2 py-0.5 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 font-semibold text-[10.5px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <ArrowLeftRight className="w-2.5 h-2.5" />
                        <span>{peerComp.shortLabel}</span>
                        <span className="font-mono tabular-nums" dir="ltr">
                          ({cnt})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {selectedComp.id !== 'machine_xv_sensors' && (
                <button
                  type="button"
                  onClick={() => onFocusComponent(selectedComp.id)}
                  className="h-7 px-2.5 rounded-full text-[11px] font-semibold bg-sky-500/12 hover:bg-sky-500/20 text-sky-800 dark:text-sky-200 border border-sky-500/30 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-3 h-3" />
                  <span>تركيز 3D</span>
                </button>
              )}

              <label
                data-testid="toggle-show-incompatible-pins"
                className="h-7 px-2.5 rounded-full text-[11px] font-semibold bg-slate-900/[0.04] dark:bg-white/[0.06] border border-slate-900/[0.09] dark:border-white/[0.1] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer select-none"
                title="تصفية الأطراف المتوافقة كهربائياً افتراضياً؛ فعّل لإظهار جميع الأطراف واختبار حماية التعارض"
              >
                <input
                  type="checkbox"
                  checked={showIncompatiblePins}
                  onChange={(e) => setShowIncompatiblePins(e.target.checked)}
                  className="accent-sky-600 w-3 h-3 rounded"
                />
                <span>إظهار كل الأطراف</span>
              </label>
            </div>
          </div>

          {/* Search + Status Filter + Pin Group Filter */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-900/[0.06] dark:border-white/[0.07]">
            <div className="relative flex-1 min-w-[155px] max-w-[260px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="component-pin-search"
                value={pinSearch}
                onChange={(e) => setPinSearch(e.target.value)}
                placeholder="بحث برمز الطرف أو الوظيفة (Y00, X05, A2)..."
                className="w-full h-8 pr-8 pl-2.5 rounded-xl bg-white dark:bg-[#0f1724] border border-slate-900/[0.1] dark:border-white/[0.12] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>

            <div className="inline-flex items-center gap-1 bg-slate-900/[0.04] dark:bg-white/[0.04] p-0.5 rounded-full">
              {(
                [
                  { id: 'ALL', label: `الكل (${selectedComp.pins.length})` },
                  { id: 'WIRED', label: `مربوط (${graph.documentedPinCount})` },
                  {
                    id: 'EMPTY',
                    label: `فارغ (${selectedComp.pins.length - graph.documentedPinCount})`,
                  },
                  { id: 'NODES', label: `عقد (${graph.nodesByPin.size})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  data-testid={`pin-filter-${f.id.toLowerCase()}`}
                  onClick={() => setPinFilter(f.id)}
                  className={`h-7 px-2.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    pinFilter === f.id
                      ? 'bg-white dark:bg-[#1a2538] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {availableGroups.length > 1 && (
              <div className="min-w-[145px]">
                <OneUiSelect
                  ariaLabel="تصفية حسب نوع الطرف"
                  variant="compact"
                  searchable={false}
                  value={groupFilter}
                  onChange={setGroupFilter}
                  options={[
                    { value: 'ALL' as const, label: 'كل الأنواع' },
                    ...availableGroups.map((g) => ({
                      value: g,
                      label: PIN_GROUP_LABELS_AR[g],
                    })),
                  ]}
                  menuMinWidth={185}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Component-Row Pin Table */}
      <div
        data-testid="component-pins-list"
        className="flex-1 min-h-0 overflow-y-auto tech-scroll space-y-3 pl-0.5"
      >
        {pinGroups.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            لا توجد أطراف مطابقة للبحث أو التصفية الحالية.
          </div>
        ) : (
          pinGroups.map((bucket) => (
            <section
              key={bucket.group}
              className="rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.09] bg-white/80 dark:bg-[#0e1522]/85 overflow-hidden"
            >
              {/* Group Section Header */}
              <div className="px-3 py-1.5 bg-slate-100/90 dark:bg-[#141e2f]/95 border-b border-slate-900/[0.07] dark:border-white/[0.08] flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>{bucket.label}</span>
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {bucket.pins.length} طرف
                </span>
              </div>

              <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.07]">
                {bucket.pins.map((pin) => {
                  const rowKey = getRowKey(pin.pinId);
                  const conns = graph.linksByPin.get(pin.pinId) ?? [];
                  const pinNodes = graph.nodesByPin.get(pin.pinId) ?? [];
                  const primaryNode = pinNodes[0];
                  const isHighlighted = highlightedPinId === pin.pinId;
                  const isBranchOpen =
                    conns.length === 0 || Boolean(expandedBranchRows[rowKey]);

                  const rowState: PinRowDraftState = rowDrafts[rowKey] ?? {
                    targetCompId: '',
                    targetPinId: '',
                    note: '',
                  };

                  const targetComp = rowState.targetCompId
                    ? catalog.find((c) => c.id === rowState.targetCompId)
                    : undefined;

                  const targetPinCandidates = targetComp
                    ? getCompatibleTargetPins(
                        pin,
                        targetComp,
                        showIncompatiblePins,
                      )
                    : [];

                  const targetPinOptions: OneUiSelectOption<string>[] =
                    targetPinCandidates.map((cand) => ({
                      value: cand.pin.pinId,
                      code: cand.pin.code,
                      label: `${cand.pin.code} — ${cand.pin.arabicFunction}`,
                      description: cand.isCompatible
                        ? `${PIN_DIRECTION_SHORT_AR[cand.pin.direction]} · ${cand.pin.allowedVoltages.join('/')}`
                        : `⚠ ${cand.incompatibleReasonAr}`,
                      group: PIN_GROUP_LABELS_AR[cand.pin.group],
                      dotColor: cand.isCompatible
                        ? VOLTAGE_CLASS_DOT_COLORS[
                            cand.sharedVoltages[0] ??
                              cand.pin.allowedVoltages[0]
                          ]
                        : '#ef4444',
                    }));

                  const draftBuilt = buildDraftForPinRow(
                    pin,
                    rowState,
                    primaryNode,
                  );

                  const liveValidation = draftBuilt
                    ? validateCablingLink(
                        draftBuilt.draft,
                        cablingDoc.links,
                        undefined,
                        cablingDoc.nodes ?? [],
                      )
                    : null;

                  // Needs inline Node prompt when pin ALREADY has >=1 connection, NO active node on this pin yet,
                  // and the candidate link is electrically valid!
                  const showNodeConfirmPrompt = Boolean(
                    draftBuilt &&
                      liveValidation?.valid &&
                      conns.length > 0 &&
                      !primaryNode,
                  );

                  const defaultNodeKind =
                    rowState.nodeKind ??
                    (draftBuilt
                      ? suggestNodeKind(pin, draftBuilt.draft.voltageClass)
                      : 'DISTRIBUTION');
                  const defaultNodeLabel =
                    rowState.nodeLabel ??
                    suggestNodeLabel(pin, defaultNodeKind);

                  const hardErrors =
                    liveValidation?.issues.filter(
                      (i) => i.severity === 'error',
                    ) ?? [];
                  const softNotices =
                    liveValidation?.issues.filter(
                      (i) => i.severity !== 'error',
                    ) ?? [];

                  const handleCommitDirectLink = () => {
                    if (!draftBuilt || !liveValidation?.valid) return;
                    const created = createCablingLink(
                      draftBuilt.draft,
                      cablingDoc.links,
                    );
                    onAddLink(created);
                    onStatusMessage(
                      'ok',
                      primaryNode
                        ? `تمت إضافة الفرع ${created.linkId} داخل العقدة ${primaryNode.nodeId} (${pin.code} → ${draftBuilt.targetPin.code}).`
                        : `تم ربط ${pin.code} ← ${draftBuilt.targetPin.code} (${created.linkId}).`,
                    );
                    clearRowDraft(pin.pinId);
                  };

                  const handleCommitWithNewNode = () => {
                    if (!draftBuilt || !liveValidation?.valid) return;
                    const res = onCreateNodeWithBranch(
                      { component: pin.componentId, pin: pin.pinId },
                      draftBuilt.draft,
                      {
                        kind: defaultNodeKind,
                        label: defaultNodeLabel,
                      },
                    );
                    if (!res.ok) {
                      onStatusMessage(
                        'error',
                        res.errorAr ?? 'تعذّر إنشاء العقدة بسبب تعارض كهربائي.',
                      );
                      return;
                    }
                    onStatusMessage(
                      'ok',
                      `تم إنشاء عقدة التجميع ${res.nodeId} وربط جميع الفروع المشتركة على الطرف ${pin.code}.`,
                    );
                    clearRowDraft(pin.pinId);
                  };

                  return (
                    <div
                      key={pin.pinId}
                      data-testid={`component-pin-row-${pin.pinId}`}
                      className={`px-3 py-2.5 transition-colors ${
                        isHighlighted
                          ? 'bg-sky-500/10 ring-1 ring-inset ring-sky-500/45'
                          : conns.length > 0
                            ? 'bg-emerald-500/[0.025] dark:bg-emerald-400/[0.03]'
                            : ''
                      }`}
                    >
                      {/* Row Top Band: Pin Identity + Badges + Existing Status */}
                      <div className="flex flex-col xl:flex-row xl:items-center gap-2">
                        {/* Col 1: Pin Identity & Electrical Intelligence */}
                        <div className="xl:w-[290px] shrink-0 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="px-2 py-0.5 rounded-lg bg-slate-900/[0.07] dark:bg-white/[0.09] font-mono text-xs font-bold text-slate-900 dark:text-white"
                              dir="ltr"
                            >
                              {pin.code}
                            </span>
                            <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md bg-sky-500/10 text-sky-800 dark:text-sky-200">
                              {PIN_DIRECTION_SHORT_AR[pin.direction]}
                            </span>
                            <span
                              className="inline-flex items-center gap-1 text-[10.5px] font-mono text-slate-600 dark:text-slate-300"
                              dir="ltr"
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{
                                  backgroundColor:
                                    VOLTAGE_CLASS_DOT_COLORS[
                                      pin.allowedVoltages[0]
                                    ],
                                }}
                              />
                              {pin.allowedVoltages.join('/')}
                            </span>
                            {primaryNode ? (
                              <button
                                type="button"
                                data-testid={`pin-node-badge-${pin.pinId}`}
                                onClick={() =>
                                  onFocusNodeIn3D?.(primaryNode.nodeId)
                                }
                                title={`${primaryNode.label} · ${CABLING_NODE_KIND_LABELS_AR[primaryNode.kind]}`}
                                className="px-2 py-0.5 rounded-full bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/40 text-violet-800 dark:text-violet-200 font-mono text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Network className="w-3 h-3" />
                                <span dir="ltr">{primaryNode.nodeId}</span>
                                <span>×{conns.length}</span>
                              </button>
                            ) : conns.length > 0 ? (
                              <span className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                                مربوط ×{conns.length}
                              </span>
                            ) : (
                              <span className="text-[10.5px] text-slate-400 dark:text-slate-500">
                                فارغ
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-700 dark:text-slate-300 mt-0.5 truncate" title={pin.arabicFunction}>
                            {pin.arabicFunction}
                          </div>
                        </div>

                        {/* Col 2: Inline Row Destination Pickers (Direct Wiring!) */}
                        <div className="flex-1 min-w-0">
                          {conns.length > 0 && (
                            <div className="space-y-1 mb-1.5">
                              {conns.map((conn) => {
                                const canRender3D =
                                  conn.link.active &&
                                  !pin.isVirtualMachineSensor &&
                                  !findEditablePin(
                                    conn.peerComponentId,
                                    conn.peerPinId,
                                  )?.isVirtualMachineSensor;

                                return (
                                  <div
                                    key={conn.link.linkId}
                                    data-testid={`pin-connection-${conn.link.linkId}`}
                                    className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#131d2e] border border-slate-900/[0.08] dark:border-white/[0.1] text-xs"
                                  >
                                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                      <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-slate-900/20 dark:border-white/25"
                                        style={{
                                          backgroundColor: conn.link.wireColor,
                                        }}
                                      />
                                      <span
                                        className="font-mono font-bold text-[11px] text-slate-500 dark:text-slate-400"
                                        dir="ltr"
                                      >
                                        {conn.link.linkId}
                                      </span>
                                      <span
                                        className={`text-[11px] font-bold ${
                                          conn.role === 'OUT'
                                            ? 'text-sky-700 dark:text-sky-300'
                                            : 'text-emerald-700 dark:text-emerald-300'
                                        }`}
                                      >
                                        {conn.role === 'OUT' ? '→' : '←'}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleJumpToPeer(
                                            conn.peerComponentId,
                                            conn.peerPinId,
                                          )
                                        }
                                        title="الانتقال إلى هذا المكوّن لمشاهدة الربط المتبادل"
                                        className="font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-300 underline decoration-dotted underline-offset-2 cursor-pointer"
                                      >
                                        {conn.peerComponentLabel}
                                      </button>
                                      <span
                                        className="font-mono font-bold text-[11px] text-sky-700 dark:text-sky-300"
                                        dir="ltr"
                                      >
                                        {conn.peerPinCode}
                                      </span>
                                      <span
                                        className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400"
                                        dir="ltr"
                                      >
                                        {conn.link.voltageClass}
                                      </span>
                                      {conn.link.nodeId && (
                                        <span
                                          className="px-1.5 py-0.2 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 font-mono text-[10px] font-bold"
                                          dir="ltr"
                                        >
                                          {conn.link.nodeId}
                                        </span>
                                      )}
                                      {conn.peerArabicFunction && (
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline truncate max-w-[180px]">
                                          · {conn.peerArabicFunction}
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUpdateLink(conn.link.linkId, (l) => ({
                                            ...l,
                                            verified: !l.verified,
                                            lastVerifiedAt: !l.verified
                                              ? new Date()
                                                  .toISOString()
                                                  .slice(0, 10)
                                              : null,
                                          }))
                                        }
                                        title={
                                          conn.link.verified
                                            ? 'موثّق ميدانياً'
                                            : 'تأكيد التوثيق الميداني'
                                        }
                                        className={`w-6 h-6 rounded-lg inline-flex items-center justify-center cursor-pointer ${
                                          conn.link.verified
                                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                            : 'text-slate-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]'
                                        }`}
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      </button>
                                      {canRender3D && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onFocusWireIn3D(conn.link)
                                          }
                                          title="عرض السلك في الخزانة 3D"
                                          className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-sky-600 hover:bg-sky-500/10 dark:text-slate-400 dark:hover:text-sky-300 cursor-pointer"
                                        >
                                          <Crosshair className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onDeleteLink(conn.link.linkId)
                                        }
                                        title="حذف الرابط"
                                        className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}

                              {/* Action Strip for Wired Pin: + Branch & Promote to Node */}
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <button
                                  type="button"
                                  data-testid={`add-branch-btn-${pin.pinId}`}
                                  onClick={() =>
                                    setExpandedBranchRows((prev) => ({
                                      ...prev,
                                      [rowKey]: !prev[rowKey],
                                    }))
                                  }
                                  className={`h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
                                    expandedBranchRows[rowKey]
                                      ? 'bg-slate-900/10 dark:bg-white/15 border-slate-900/20 dark:border-white/20 text-slate-800 dark:text-white'
                                      : 'bg-violet-500/10 hover:bg-violet-500/18 border-violet-500/30 text-violet-800 dark:text-violet-200'
                                  }`}
                                >
                                  {expandedBranchRows[rowKey] ? (
                                    <>
                                      <X className="w-3 h-3" />
                                      <span>إغلاق الفرع</span>
                                    </>
                                  ) : (
                                    <>
                                      <GitBranch className="w-3 h-3" />
                                      <span>
                                        {primaryNode
                                          ? `+ فرع في ${primaryNode.nodeId}`
                                          : '+ فرع / عقدة تجميع'}
                                      </span>
                                    </>
                                  )}
                                </button>

                                {!primaryNode && (
                                  <button
                                    type="button"
                                    data-testid={`promote-node-btn-${pin.pinId}`}
                                    onClick={() => {
                                      const firstConn = conns[0].link;
                                      const kind = suggestNodeKind(
                                        pin,
                                        firstConn.voltageClass,
                                      );
                                      const label = suggestNodeLabel(pin, kind);
                                      onPromotePinToNode(
                                        {
                                          component: pin.componentId,
                                          pin: pin.pinId,
                                        },
                                        firstConn.voltageClass,
                                        firstConn.domain,
                                        kind,
                                        label,
                                      );
                                    }}
                                    className="h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 bg-slate-900/[0.04] hover:bg-violet-500/15 border border-slate-900/[0.09] hover:border-violet-500/35 text-slate-600 hover:text-violet-800 dark:bg-white/[0.05] dark:text-slate-300 dark:hover:text-violet-200 transition-colors cursor-pointer"
                                    title="تعيين هذا الطرف كنقطة تجميع مشتركة (Gathering Node)"
                                  >
                                    <Network className="w-3 h-3" />
                                    <span>تحويل إلى عقدة</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Inline Row Dropdowns (Component -> Grouped Compatible Pins -> Instant Action) */}
                          {isBranchOpen && (
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <div className="min-w-0 w-full sm:w-[175px] shrink-0">
                                  <OneUiSelect
                                    data-testid={`row-target-comp-${pin.pinId}`}
                                    ariaLabel={`اختر المكوّن الوجهة للطرف ${pin.code}`}
                                    variant="compact"
                                    placeholder="المكوّن الوجهة..."
                                    searchPlaceholder="ابحث عن مكوّن..."
                                    value={rowState.targetCompId}
                                    onChange={(nextCompId) =>
                                      patchRowDraft(pin, {
                                        targetCompId: nextCompId,
                                        targetPinId: '',
                                        voltageClass: undefined,
                                      })
                                    }
                                    options={targetComponentOptions}
                                    menuMinWidth={240}
                                  />
                                </div>

                                <div className="min-w-0 flex-1 basis-[180px] max-w-full">
                                  <OneUiSelect
                                    data-testid={`row-target-pin-${pin.pinId}`}
                                    ariaLabel={`اختر الطرف الوجهة للطرف ${pin.code}`}
                                    variant="compact"
                                    disabled={!rowState.targetCompId}
                                    placeholder={
                                      !rowState.targetCompId
                                        ? 'اختر المكوّن أولاً...'
                                        : targetPinOptions.length === 0
                                          ? 'لا أطراف متوافقة الجهد'
                                          : 'اختر الطرف (مجمّعة حسب النوع)...'
                                    }
                                    searchPlaceholder="ابحث برمز الطرف أو وظيفته..."
                                    value={rowState.targetPinId}
                                    onChange={(nextPinId) =>
                                      patchRowDraft(pin, {
                                        targetPinId: nextPinId,
                                        voltageClass: undefined,
                                      })
                                    }
                                    options={targetPinOptions}
                                    menuMinWidth={300}
                                  />
                                </div>

                                {/* Direct 1-click commit button when valid & NOT needing first-time Node confirmation */}
                                {draftBuilt &&
                                  liveValidation?.valid &&
                                  !showNodeConfirmPrompt && (
                                    <button
                                      type="button"
                                      data-testid={`row-commit-btn-${pin.pinId}`}
                                      onClick={handleCommitDirectLink}
                                      className={`h-8 px-3 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer shadow-xs transition-colors ${
                                        primaryNode
                                          ? 'bg-violet-600 hover:bg-violet-500 text-white'
                                          : 'bg-sky-600 hover:bg-sky-500 text-white'
                                      }`}
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>
                                        {primaryNode
                                          ? `إضافة لـ ${primaryNode.nodeId}`
                                          : 'ربط'}
                                      </span>
                                    </button>
                                  )}

                                {(rowState.targetCompId ||
                                  rowState.targetPinId) && (
                                  <button
                                    type="button"
                                    onClick={() => clearRowDraft(pin.pinId)}
                                    title="مسح الاختيار"
                                    className="w-7 h-7 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-900/[0.06] dark:hover:text-white dark:hover:bg-white/[0.08] cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              {/* Helpful hint when destination component has 0 compatible pins and toggle is off */}
                              {targetComp &&
                                targetPinOptions.length === 0 &&
                                !showIncompatiblePins && (
                                  <div className="px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                                    <span>
                                      لا توجد أطراف متوافقة الجهد ({pin.allowedVoltages.join('/')}) داخل {targetComp.shortLabel} — يتطلب عزل جلفاني عبر ريليه أو EK112T.
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setShowIncompatiblePins(true)
                                      }
                                      className="underline font-bold shrink-0 cursor-pointer"
                                    >
                                      إظهار الكل
                                    </button>
                                  </div>
                                )}

                              {/* Hard Electrical Errors (NEVER bypassed by Node!) */}
                              {hardErrors.length > 0 && (
                                <div
                                  data-testid={`row-error-${pin.pinId}`}
                                  role="alert"
                                  className="px-2.5 py-2 rounded-xl bg-rose-500/12 border border-rose-500/35 text-[11.5px] text-rose-800 dark:text-rose-200 space-y-1"
                                >
                                  {hardErrors.map((err) => (
                                    <div
                                      key={err.code}
                                      className="flex items-start gap-1.5 font-semibold"
                                    >
                                      <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                                      <span>{err.messageAr}</span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Inline Gathering Node Confirmation Panel (on 2nd branch from already-wired pin) */}
                              {showNodeConfirmPrompt && draftBuilt && (
                                <div
                                  data-testid={`row-node-prompt-${pin.pinId}`}
                                  className="p-2.5 rounded-2xl bg-violet-500/[0.09] dark:bg-violet-500/[0.14] border border-violet-500/35 space-y-2"
                                >
                                  <div className="flex items-start gap-2 text-xs text-violet-900 dark:text-violet-100">
                                    <Network className="w-4 h-4 text-violet-600 dark:text-violet-300 shrink-0 mt-0.5" />
                                    <div>
                                      <div className="font-bold">
                                        هذا الطرف مربوط مسبقاً — تحويل إلى عقدة تجميع ({upcomingNodeId}) وإضافة الفرع؟
                                      </div>
                                      <div className="text-[11px] text-violet-800/80 dark:text-violet-200/80 mt-0.5">
                                        سيتم ربط الفرع السابق والجديد معاً ضمن عقدة واحدة تظهر في مشهد الخزانة 3D والمحاكاة الكهربائية المتزامنة.
                                      </div>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    <OneUiSelect
                                      data-testid={`node-kind-select-${pin.pinId}`}
                                      ariaLabel="نوع عقدة التجميع"
                                      variant="compact"
                                      searchable={false}
                                      value={defaultNodeKind}
                                      onChange={(nextKind) =>
                                        patchRowDraft(pin, {
                                          nodeKind: nextKind,
                                          nodeLabel: suggestNodeLabel(
                                            pin,
                                            nextKind,
                                          ),
                                        })
                                      }
                                      options={NODE_KIND_OPTIONS}
                                      menuMinWidth={240}
                                    />
                                    <input
                                      type="text"
                                      data-testid={`node-label-input-${pin.pinId}`}
                                      value={defaultNodeLabel}
                                      onChange={(e) =>
                                        patchRowDraft(pin, {
                                          nodeLabel: e.target.value.slice(0, 64),
                                        })
                                      }
                                      placeholder="تسمية العقدة..."
                                      className="h-8 px-2.5 rounded-xl bg-white dark:bg-[#0d1420] border border-violet-500/35 text-xs text-slate-900 dark:text-slate-100"
                                    />
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      data-testid={`confirm-create-node-btn-${pin.pinId}`}
                                      onClick={handleCommitWithNewNode}
                                      className="h-8 px-3.5 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                                    >
                                      <Sparkles className="w-3.5 h-3.5" />
                                      <span>
                                        إنشاء العقدة {upcomingNodeId} وربط الفرع
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      data-testid={`bypass-node-direct-btn-${pin.pinId}`}
                                      onClick={handleCommitDirectLink}
                                      className="h-8 px-3 rounded-full bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/15 border border-slate-900/12 dark:border-white/15 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                                    >
                                      ربط كفرع بدون عقدة
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Soft Info / Engineering Hints */}
                              {hardErrors.length === 0 &&
                                !showNodeConfirmPrompt &&
                                softNotices.length > 0 && (
                                  <div className="space-y-1">
                                    {softNotices.map((iss) => (
                                      <div
                                        key={iss.code}
                                        className={`px-2.5 py-1 rounded-xl text-[11px] flex items-start gap-1.5 ${
                                          iss.severity === 'warning'
                                            ? 'bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200'
                                            : 'bg-sky-500/10 border border-sky-500/25 text-sky-800 dark:text-sky-200'
                                        }`}
                                      >
                                        {iss.severity === 'warning' ? (
                                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                        ) : (
                                          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                        )}
                                        <span>{iss.messageAr}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * TAB 3: GATHERING NODES REGISTRY, MC600AM COVERAGE, 3D PICK & AUDIT
 * ========================================================================== */

interface CablingPickAuditTabProps {
  audit: CablingDocumentAudit;
  pickSlotMode: CablingPickSlot;
  onPickSlotModeChange: (slot: CablingPickSlot) => void;
  onFocusPreset: (preset: CameraPresetId) => void;
  onFocusComponent: (componentId: string) => void;
  onFocusNodeIn3D?: (nodeId: string) => void;
  onUpdateNode: (
    nodeId: string,
    updater: (node: CablingNode) => CablingNode,
  ) => void;
  onDissolveNode: (nodeId: string) => void;
  onJumpToComponentPin: (componentId: string, pinId?: string) => void;
  onJumpToSpreadsheet: () => void;
}

export const CablingPickAuditTab: React.FC<CablingPickAuditTabProps> = ({
  audit,
  pickSlotMode,
  onPickSlotModeChange,
  onFocusPreset,
  onFocusComponent,
  onFocusNodeIn3D,
  onUpdateNode,
  onDissolveNode,
  onJumpToComponentPin,
  onJumpToSpreadsheet,
}) => {
  const mcCoverage = audit.componentCoverage.find(
    (c) => c.componentId === 'mc600am',
  );
  const mcPercent =
    mcCoverage && mcCoverage.totalPins > 0
      ? Math.round((mcCoverage.documentedPins / mcCoverage.totalPins) * 100)
      : 0;

  return (
    <div
      data-testid="cabling-audit-tab"
      className="flex flex-col h-full gap-3 overflow-y-auto tech-scroll pl-0.5"
    >
      {/* 1. Gathering Nodes Registry (العقد المشتركة) */}
      <div
        data-testid="audit-nodes-section"
        className="rounded-2xl border border-violet-500/25 bg-violet-500/[0.04] dark:bg-violet-500/[0.07] p-3 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Network className="w-4 h-4 text-violet-600 dark:text-violet-300" />
              <span>سجل العقد المشتركة (Gathering Nodes)</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              تُظهر العقد الفروع المتعددة الموحدة كهربائياً وتنعكس كنقطة تفرّع 3D ونبضات متزامنة في الخزانة.
            </p>
          </div>
          <span
            className="text-xs font-mono font-bold text-violet-700 dark:text-violet-300 tabular-nums"
            dir="ltr"
          >
            {audit.nodesSummary.length} Nodes
          </span>
        </div>

        {audit.nodesSummary.length === 0 ? (
          <div className="px-3 py-3 rounded-xl bg-white/70 dark:bg-[#0e1624]/80 border border-slate-900/[0.07] dark:border-white/[0.08] text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
            <span>
              لا توجد عقد تجميع بعد. عند إضافة فرع ثانٍ على أي طرف في تبويب «حسب المكوّن»، سيقترح المحرر إنشاء عقدة تجميع تلقائياً.
            </span>
            <button
              type="button"
              onClick={() => onJumpToComponentPin('mc600am')}
              className="h-7 px-3 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-bold shrink-0 cursor-pointer"
            >
              فتح محرر المكوّن
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {audit.nodesSummary.map((entry) => (
              <div
                key={entry.node.nodeId}
                data-testid={`audit-node-card-${entry.node.nodeId}`}
                className="p-2.5 rounded-xl bg-white dark:bg-[#111927] border border-slate-900/[0.08] dark:border-white/[0.1] space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/35 text-violet-800 dark:text-violet-200 font-mono text-[11px] font-bold"
                      dir="ltr"
                    >
                      {entry.node.nodeId}
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {entry.node.label}
                    </span>
                    <span className="text-[10.5px] px-1.5 py-0.5 rounded-md bg-slate-900/[0.05] dark:bg-white/[0.08] text-slate-600 dark:text-slate-300">
                      {CABLING_NODE_KIND_LABELS_AR[entry.node.kind]}
                    </span>
                    <span
                      className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400"
                      dir="ltr"
                    >
                      {entry.node.voltageClass}
                    </span>
                    {entry.hasVoltageConflict && (
                      <span className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400 inline-flex items-center gap-0.5">
                        <ShieldAlert className="w-3 h-3" /> تعارض جهد
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToComponentPin(
                          entry.node.anchor.component,
                          entry.node.anchor.pin,
                        )
                      }
                      className="h-7 px-2 rounded-lg text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/10 cursor-pointer"
                    >
                      تحرير الطرف
                    </button>
                    {onFocusNodeIn3D && (
                      <button
                        type="button"
                        onClick={() => onFocusNodeIn3D(entry.node.nodeId)}
                        title="تركيز العقدة وفروعها في 3D"
                        className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-violet-600 hover:bg-violet-500/10 dark:text-slate-300 cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateNode(entry.node.nodeId, (n) => ({
                          ...n,
                          verified: !n.verified,
                        }))
                      }
                      title="تبديل حالة التوثيق"
                      className={`w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer ${
                        entry.node.verified
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-400 hover:bg-slate-900/[0.06]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateNode(entry.node.nodeId, (n) => ({
                          ...n,
                          active: !n.active,
                        }))
                      }
                      title="إظهار أو إخفاء العقدة في 3D"
                      className={`w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer ${
                        entry.node.active
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          : 'text-slate-400 hover:bg-slate-900/[0.06]'
                      }`}
                    >
                      {entry.node.active ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      data-testid={`dissolve-node-${entry.node.nodeId}`}
                      onClick={() => onDissolveNode(entry.node.nodeId)}
                      title="فك العقدة (مع الإبقاء على الروابط)"
                      className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>
                    المرساة:{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {entry.anchorComponentLabel}
                    </strong>{' '}
                    <span className="font-mono text-sky-700 dark:text-sky-300" dir="ltr">
                      {entry.anchorPinCode}
                    </span>
                  </span>
                  <span>·</span>
                  <span>
                    الفروع:{' '}
                    <strong className="font-mono tabular-nums" dir="ltr">
                      {entry.memberLinks.length}
                    </strong>{' '}
                    ({entry.activeMemberCount} مفعّل 3D · {entry.verifiedMemberCount} موثّق)
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. MC600AM Undocumented Pins Coverage Report */}
      <div
        data-testid="audit-mc600am-coverage"
        className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-slate-900/[0.025] dark:bg-white/[0.03] p-3 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              تغطية أطراف PLC MC600AM غير الموثّقة
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              انقر على أي طرف غير موثّق للانتقال المباشر إليه في جدول المكوّن وربطه فوراً.
            </p>
          </div>
          <span
            className="text-xs font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums"
            dir="ltr"
          >
            {mcCoverage?.documentedPins ?? 0} / {mcCoverage?.totalPins ?? 0} ({mcPercent}%)
          </span>
        </div>

        <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full bg-sky-500 transition-all"
            style={{ width: `${mcPercent}%` }}
          />
        </div>

        {audit.mc600amUndocumentedPins.length === 0 ? (
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>جميع أطراف MC600AM موثّقة بالكامل!</span>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1 max-h-[120px] overflow-y-auto tech-scroll pt-0.5">
            {audit.mc600amUndocumentedPins.slice(0, 48).map((p) => (
              <button
                key={p.pinId}
                type="button"
                onClick={() => onJumpToComponentPin('mc600am', p.pinId)}
                title={`${p.code} — ${p.arabicFunction}`}
                className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#111927] hover:bg-sky-500/15 border border-slate-900/[0.09] dark:border-white/[0.1] hover:border-sky-500/40 font-mono text-[10.5px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                dir="ltr"
              >
                {p.code}
              </button>
            ))}
            {audit.mc600amUndocumentedPins.length > 48 && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 self-center px-1">
                +{audit.mc600amUndocumentedPins.length - 48} طرف آخر
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3. 3D Pick-to-Wire Mode & Quick Camera Presets */}
      <div className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-slate-900/[0.025] dark:bg-white/[0.03] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              التقاط البراغي المباشر من الخزانة 3D (Pick-to-Wire)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              انقر لتحديد المصدر أو الوجهة مباشرة على مجسم الخزانة، مع تكبير فوري للمنطقة المطلوبة.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onPickSlotModeChange(pickSlotMode === 'from' ? null : 'from');
                onJumpToSpreadsheet();
              }}
              className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                pickSlotMode === 'from'
                  ? 'bg-amber-400 text-slate-950 border-amber-500'
                  : 'bg-sky-500/12 text-sky-800 dark:text-sky-200 border-sky-500/35 hover:bg-sky-500/20'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>التقاط المصدر</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onPickSlotModeChange(pickSlotMode === 'to' ? null : 'to');
                onJumpToSpreadsheet();
              }}
              className={`h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
                pickSlotMode === 'to'
                  ? 'bg-amber-400 text-slate-950 border-amber-500'
                  : 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border-emerald-500/35 hover:bg-emerald-500/20'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>التقاط الوجهة</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-900/[0.06] dark:border-white/[0.07]">
          {(
            [
              { id: 'OVERVIEW', label: 'الخزانة كاملة' },
              { id: 'K_RELAYS', label: 'تكبير ريليهات K1–K6' },
              { id: 'CONTROL', label: 'MC600AM PLC' },
              { id: 'RELAY', label: 'وحدة EK112T' },
              { id: 'FIELD', label: 'LRS-350 + KM1/KM2' },
              { id: 'STRONG', label: 'التيار القوي 380V' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onFocusPreset(p.id)}
              className="h-7 px-2.5 rounded-full text-[11px] font-semibold bg-white dark:bg-[#111927] hover:bg-sky-500/12 border border-slate-900/[0.09] dark:border-white/[0.1] text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Audit Summary Metrics (Unboxed Tabular Strip) */}
      <div className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-slate-900/[0.025] dark:bg-white/[0.03] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
          <span className="text-rose-700 dark:text-rose-300">
            <span className="font-sans ml-1">أخطاء:</span>
            <strong data-testid="audit-error-count">{audit.errorCount}</strong>
          </span>
          <span className="text-amber-700 dark:text-amber-300">
            <span className="font-sans ml-1">تحذيرات:</span>
            <strong data-testid="audit-warning-count">{audit.warningCount}</strong>
          </span>
          <span className="text-slate-700 dark:text-slate-300">
            <span className="font-sans ml-1">غير موثّق:</span>
            <strong>{audit.unverifiedCount}</strong>
          </span>
          <span className="text-violet-700 dark:text-violet-300">
            <span className="font-sans ml-1">عقد التجميع:</span>
            <strong data-testid="audit-nodes-count">{audit.nodesSummary.length}</strong>
          </span>
          <span className="text-sky-700 dark:text-sky-300">
            <span className="font-sans ml-1">نقاط Multi-drop:</span>
            <strong>{audit.multiDropSources.length}</strong>
          </span>
        </div>
        {audit.errorCount === 0 && audit.warningCount === 0 && (
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>السجل الكهربائي سليم هندسياً</span>
          </span>
        )}
      </div>

      {/* 5. Component Coverage Grid */}
      <div className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] p-3 space-y-2">
        <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
          نسبة تغطية وتوثيق مكوّنات الخزانة والآلة
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
          {audit.componentCoverage.map((cov) => {
            const pct =
              cov.totalPins > 0
                ? Math.round((cov.documentedPins / cov.totalPins) * 100)
                : 0;
            return (
              <div
                key={cov.componentId}
                className="rounded-xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-900/[0.02] dark:bg-white/[0.02] p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onJumpToComponentPin(cov.componentId)}
                    className="text-xs font-bold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-300 text-right cursor-pointer"
                  >
                    {cov.shortLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => onFocusComponent(cov.componentId)}
                    className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums hover:text-sky-600 cursor-pointer"
                    dir="ltr"
                  >
                    {cov.documentedPins}/{cov.totalPins}
                  </button>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-sky-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
                  <span>{cov.totalLinks} رابط</span>
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {cov.verifiedLinks} موثّق
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. Multi-Drop Sources & Missing Pairs & All Audit Findings */}
      {audit.multiDropSources.length > 0 && (
        <div className="rounded-2xl border border-sky-500/25 bg-sky-500/[0.05] p-3 space-y-1.5">
          <h3 className="text-xs font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" />
            <span>مصادر التوزيع المتعدد (Multi-drop Sources)</span>
          </h3>
          {audit.multiDropSources.map((src) => (
            <div
              key={`${src.componentId}:${src.pinId}`}
              className="text-xs text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2"
            >
              <button
                type="button"
                onClick={() =>
                  onJumpToComponentPin(src.componentId, src.pinId)
                }
                className="font-mono hover:underline cursor-pointer"
                dir="ltr"
              >
                {src.componentId} · {src.pinCode}
                {src.nodeId ? ` (${src.nodeId})` : ''}
              </button>
              <span className="font-mono text-[11px] text-sky-700 dark:text-sky-300" dir="ltr">
                {src.linkIds.join(', ')}
              </span>
            </div>
          ))}
        </div>
      )}

      {audit.findings.length > 0 && (
        <div className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] p-3 space-y-1.5">
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
            نتائج التدقيق الهندسي التلقائي ({audit.findings.length})
          </h3>
          {audit.findings.map((f) => (
            <div
              key={f.id}
              className={`px-2.5 py-1.5 rounded-xl text-[11.5px] flex items-start gap-2 ${
                f.severity === 'error'
                  ? 'bg-rose-500/10 border border-rose-500/30 text-rose-800 dark:text-rose-200'
                  : f.severity === 'warning'
                    ? 'bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200'
                    : 'bg-sky-500/8 border border-sky-500/20 text-sky-800 dark:text-sky-200'
              }`}
            >
              {f.severity === 'error' ? (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              ) : f.severity === 'warning' ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              )}
              <div>
                {f.linkId && (
                  <span className="font-mono font-bold ml-1.5" dir="ltr">
                    [{f.linkId}]
                  </span>
                )}
                <span>{f.messageAr}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
