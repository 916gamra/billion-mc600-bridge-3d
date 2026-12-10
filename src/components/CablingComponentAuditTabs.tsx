import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Cog,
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
  CABLING_NODE_KIND_DESC_FR,
  CABLING_NODE_KIND_LABELS_AR,
  CABLING_NODE_KIND_LABELS_FR,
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
  MAX_BRANCHES_PER_PIN,
  PIN_DIRECTION_SHORT_AR,
  PIN_DIRECTION_SHORT_FR,
  PIN_GROUP_LABELS_AR,
  PIN_GROUP_LABELS_FR,
  PIN_GROUP_ORDER,
  PinGroupCategory,
  VOLTAGE_CLASS_DOT_COLORS,
  buildAdaptiveComponentGraph,
  createCablingLink,
  findEditablePin,
  getCompatibleTargetPins,
  getComponentShortLabelFr,
  groupEditablePins,
  nextNodeId,
  suggestConductorSection,
  suggestNodeKind,
  suggestNodeLabel,
  suggestNodeLabelFr,
  suggestSignalRole,
  suggestVoltageClass,
  suggestWireColor,
  validateCablingLink,
} from '../data/cablingDocument';
import { CameraPresetId } from '../three/cabinetScene';
import {
  MachineTargetRef,
  findMachineTargetForCabinetPin,
} from '../data/crossWorkspaceLink';
import { CablingLocale } from '../utils/cablingLocale';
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
 * TAB 1 (DEFAULT): STRUCTURED SINGLE-ROW TABLE CABLING EDITOR (FR / AR)
 * ========================================================================== */

interface CablingComponentCentricTabProps {
  locale: CablingLocale;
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
  ) => { ok: boolean; nodeId?: string; errorMessage?: string };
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
  onJumpToMachine?: (target: MachineTargetRef) => void;
  onStatusMessage: (tone: 'ok' | 'error', text: string) => void;
}

type PinFilterMode = 'ALL' | 'WIRED' | 'EMPTY' | 'NODES';

export const CablingComponentCentricTab: React.FC<
  CablingComponentCentricTabProps
> = ({
  locale,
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
  onJumpToMachine,
  onStatusMessage,
}) => {
  const isAr = locale === 'ar';
  const menuDir = isAr ? 'rtl' : 'ltr';
  const dirShortMap = isAr ? PIN_DIRECTION_SHORT_AR : PIN_DIRECTION_SHORT_FR;
  const groupLabelsMap = isAr ? PIN_GROUP_LABELS_AR : PIN_GROUP_LABELS_FR;
  const nodeKindLabels = isAr
    ? CABLING_NODE_KIND_LABELS_AR
    : CABLING_NODE_KIND_LABELS_FR;
  const nodeKindDescs = isAr
    ? CABLING_NODE_KIND_DESC_AR
    : CABLING_NODE_KIND_DESC_FR;

  const nodeKindOptions = useMemo<OneUiSelectOption<CablingNodeKind>[]>(
    () =>
      (Object.keys(nodeKindLabels) as CablingNodeKind[]).map((k) => ({
        value: k,
        label: nodeKindLabels[k],
        description: nodeKindDescs[k],
        dotColor:
          k === 'POWER_BUS'
            ? '#f59e0b'
            : k === 'COMMON_RETURN'
              ? '#0ea5e9'
              : k === 'SIGNAL_SPLIT'
                ? '#a855f7'
                : '#10b981',
      })),
    [nodeKindLabels, nodeKindDescs],
  );

  const [selectedCompId, setSelectedCompId] = useState<string>('mc600am');
  const [highlightedPinId, setHighlightedPinId] = useState<string | null>(null);
  const [pinSearch, setPinSearch] = useState('');
  const [pinFilter, setPinFilter] = useState<PinFilterMode>('ALL');
  const [groupFilter, setGroupFilter] = useState<PinGroupCategory | 'ALL'>('ALL');
  const [showIncompatiblePins, setShowIncompatiblePins] = useState(false);

  const [rowDrafts, setRowDrafts] = useState<Record<string, PinRowDraftState>>(
    {},
  );
  const [expandedBranchRows, setExpandedBranchRows] = useState<
    Record<string, boolean>
  >({});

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

  const graph = useMemo(
    () => buildAdaptiveComponentGraph(cablingDoc, selectedComp.id),
    [cablingDoc, selectedComp.id],
  );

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

  const targetComponentOptions = useMemo<OneUiSelectOption<string>[]>(() => {
    const connectedIds = new Set(graph.connectedPeerIdsRanked);
    const rankedPeers: OneUiSelectOption<string>[] = [];
    const others: OneUiSelectOption<string>[] = [];

    for (const peerId of graph.connectedPeerIdsRanked) {
      const comp = catalog.find((c) => c.id === peerId);
      if (!comp) continue;
      const cnt = graph.connectedPeerCounts.get(peerId) ?? 0;
      const shortLbl = isAr
        ? comp.shortLabel
        : getComponentShortLabelFr(comp.id, comp.shortLabel);
      const title = isAr ? comp.arabicTitle : comp.name;
      rankedPeers.push({
        value: comp.id,
        label: shortLbl,
        description:
          comp.id === selectedComp.id
            ? isAr
              ? `${title} · ${cnt} رابط (نفس المكوّن متاح)`
              : `${title} · ${cnt} liaison(s) · même composant autorisé`
            : isAr
              ? `${title} · ${cnt} رابط حالي`
              : `${title} · ${cnt} liaison(s) active(s)`,
        group: isAr ? 'مرتبط بهذا المكوّن سابقاً' : 'Déjà liés à ce composant',
        keywords: `${comp.id} ${comp.name} ${comp.arabicTitle} ${shortLbl}`,
        dotColor: '#10b981',
      });
    }

    for (const comp of catalog) {
      if (connectedIds.has(comp.id)) continue;
      const shortLbl = isAr
        ? comp.shortLabel
        : getComponentShortLabelFr(comp.id, comp.shortLabel);
      const title = isAr ? comp.arabicTitle : comp.name;
      others.push({
        value: comp.id,
        label: shortLbl,
        description:
          comp.id === selectedComp.id
            ? isAr
              ? `${title} (ربط داخلي بين طرفين مختلفين)`
              : `${title} (câblage interne / même composant)`
            : title,
        group: isAr ? 'مكوّنات الخزانة والميدان' : 'Composants armoire & terrain',
        keywords: `${comp.id} ${comp.name} ${comp.arabicTitle} ${shortLbl}`,
        dotColor:
          comp.circuitDomain === 'STRONG_ELECTRIC'
            ? '#ef4444'
            : comp.circuitDomain === 'POWER_RELAY'
              ? '#f59e0b'
              : '#0ea5e9',
      });
    }

    return [...rankedPeers, ...others];
  }, [catalog, graph, selectedComp.id, isAr]);

  const availableGroups = useMemo(() => {
    const set = new Set<PinGroupCategory>();
    for (const p of selectedComp.pins) set.add(p.group);
    return PIN_GROUP_ORDER.filter((g) => set.has(g));
  }, [selectedComp]);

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
              `${getComponentShortLabelFr(c.peerComponentId, c.peerComponentLabel)} ${c.peerComponentLabel} ${c.peerPinCode} ${c.link.linkId} ${c.link.nodeId ?? ''} ${c.link.note}`,
          )
          .join(' ');
        const hay =
          `${p.code} ${p.label} ${p.arabicFunction} ${groupLabelsMap[p.group]} ${peerText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [selectedComp, pinSearch, pinFilter, groupFilter, graph, groupLabelsMap]);

  const pinGroups = useMemo(
    () => groupEditablePins(filteredPins, locale),
    [filteredPins, locale],
  );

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
      dir={menuDir}
      data-testid="cabling-component-tab"
      className={`flex flex-col h-full gap-2 overflow-hidden ${
        isAr ? 'text-right' : 'text-left'
      }`}
    >
      {/* Top Component Switcher + Summary Toolbar */}
      <div className="shrink-0 space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {catalog.map((comp) => {
            const isSel = comp.id === selectedComp.id;
            const linkCnt = componentCounts.get(comp.id) ?? 0;
            const shortLbl = isAr
              ? comp.shortLabel
              : getComponentShortLabelFr(comp.id, comp.shortLabel);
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
                className={`h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isSel
                    ? 'bg-sky-600 text-white border-sky-500 shadow-xs dark:bg-sky-500 dark:border-sky-400'
                    : 'bg-slate-900/[0.04] hover:bg-slate-900/[0.08] border-slate-900/[0.09] text-slate-700 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] dark:border-white/[0.1] dark:text-slate-200'
                }`}
              >
                <span>{shortLbl}</span>
                <span
                  className={`text-[10px] font-mono tabular-nums ${
                    isSel
                      ? 'text-sky-100'
                      : linkCnt > 0
                        ? 'text-emerald-700 dark:text-emerald-300 font-bold'
                        : 'text-slate-400'
                  }`}
                  dir="ltr"
                >
                  {linkCnt}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Component Compact Single-Bar Summary + Filter Strip */}
        <div className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-slate-900/[0.025] dark:bg-white/[0.03] px-3 py-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {isAr ? selectedComp.arabicTitle : selectedComp.name}
              </h3>
              <span
                className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums"
                dir="ltr"
              >
                {graph.documentedPinCount}/{selectedComp.pins.length}{' '}
                {isAr ? 'طرف' : 'bornes'} · {graph.totalLinks}{' '}
                {isAr
                  ? 'رابط'
                  : graph.totalLinks > 1
                    ? 'liaisons'
                    : 'liaison'}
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
                    className="px-2 py-0.5 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 font-semibold text-[10px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <ArrowLeftRight className="w-2.5 h-2.5" />
                    <span>
                      {isAr
                        ? peerComp.shortLabel
                        : getComponentShortLabelFr(
                            peerComp.id,
                            peerComp.shortLabel,
                          )}
                    </span>
                    <span className="font-mono tabular-nums" dir="ltr">
                      ({cnt})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {selectedComp.id !== 'machine_xv_sensors' && (
                <button
                  type="button"
                  onClick={() => onFocusComponent(selectedComp.id)}
                  className="h-7 px-2.5 rounded-full text-[11px] font-semibold bg-sky-500/12 hover:bg-sky-500/20 text-sky-800 dark:text-sky-200 border border-sky-500/30 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-3 h-3" />
                  <span>{isAr ? 'تركيز 3D' : 'Focus 3D'}</span>
                </button>
              )}

              <label
                data-testid="toggle-show-incompatible-pins"
                className="h-7 px-2.5 rounded-full text-[11px] font-semibold bg-slate-900/[0.04] dark:bg-white/[0.06] border border-slate-900/[0.09] dark:border-white/[0.1] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={showIncompatiblePins}
                  onChange={(e) => setShowIncompatiblePins(e.target.checked)}
                  className="accent-sky-600 w-3 h-3 rounded"
                />
                <span>{isAr ? 'إظهار كل الأطراف' : 'Toutes les bornes'}</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-900/[0.06] dark:border-white/[0.07]">
            <div className="relative flex-1 min-w-[180px] max-w-[280px]">
              <Search
                className={`w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                  isAr ? 'right-2.5' : 'left-2.5'
                }`}
              />
              <input
                type="text"
                data-testid="component-pin-search"
                value={pinSearch}
                onChange={(e) => setPinSearch(e.target.value)}
                placeholder={
                  isAr
                    ? 'بحث برمز الطرف أو الوظيفة (Y00, X05, A2)...'
                    : 'Rechercher borne ou fonction (Y00, X05, A2)...'
                }
                className={`w-full h-7 rounded-xl bg-white dark:bg-[#0f1724] border border-slate-900/[0.1] dark:border-white/[0.12] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 ${
                  isAr ? 'pr-8 pl-2.5' : 'pl-8 pr-2.5'
                }`}
              />
            </div>

            <div className="inline-flex items-center gap-0.5 bg-slate-900/[0.04] dark:bg-white/[0.04] p-0.5 rounded-full">
              {(
                [
                  {
                    id: 'ALL',
                    label: isAr
                      ? `الكل (${selectedComp.pins.length})`
                      : `Toutes (${selectedComp.pins.length})`,
                  },
                  {
                    id: 'WIRED',
                    label: isAr
                      ? `مربوط (${graph.documentedPinCount})`
                      : `Câblées (${graph.documentedPinCount})`,
                  },
                  {
                    id: 'EMPTY',
                    label: isAr
                      ? `فارغ (${selectedComp.pins.length - graph.documentedPinCount})`
                      : `Libres (${selectedComp.pins.length - graph.documentedPinCount})`,
                  },
                  {
                    id: 'NODES',
                    label: isAr
                      ? `عقد (${graph.nodesByPin.size})`
                      : `Nœuds (${graph.nodesByPin.size})`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  data-testid={`pin-filter-${f.id.toLowerCase()}`}
                  onClick={() => setPinFilter(f.id)}
                  className={`h-6 px-2.5 rounded-full text-[10.5px] font-semibold transition-colors cursor-pointer ${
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
              <div className="min-w-[155px]">
                <OneUiSelect
                  ariaLabel={
                    isAr ? 'تصفية حسب نوع الطرف' : 'Filtrer par type de borne'
                  }
                  variant="compact"
                  menuDir={menuDir}
                  searchable={false}
                  value={groupFilter}
                  onChange={setGroupFilter}
                  options={[
                    {
                      value: 'ALL' as const,
                      label: isAr ? 'كل الأنواع' : 'Tous les groupes',
                    },
                    ...availableGroups.map((g) => ({
                      value: g,
                      label: groupLabelsMap[g],
                    })),
                  ]}
                  menuMinWidth={200}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Real Aligned Table (Single Horizontal Row per Pin / Branch) */}
      <div
        data-testid="component-pins-list"
        className="flex-1 min-h-0 overflow-auto tech-scroll rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-white/85 dark:bg-[#0b111c]/90"
      >
        {pinGroups.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            {isAr
              ? 'لا توجد أطراف مطابقة للبحث أو التصفية الحالية.'
              : 'Aucune borne ne correspond aux filtres actuels.'}
          </div>
        ) : (
          <table
            data-testid="component-pins-table"
            className={`w-full min-w-[760px] table-fixed border-collapse text-xs ${
              isAr ? 'text-right' : 'text-left'
            }`}
          >
            <colgroup>
              <col className="w-[27%]" />
              <col className="w-[15.5%]" />
              <col className="w-[21%]" />
              <col className="w-[15.5%]" />
              <col className="w-[21%]" />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#131c2b]/95 backdrop-blur-md border-b border-slate-900/[0.09] dark:border-white/[0.1] text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <tr>
                <th className="py-2 px-2 whitespace-nowrap">
                  {isAr ? 'الطرف' : 'Borne'}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {isAr ? 'الوظيفة' : 'Fonction'}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {isAr ? 'المكوّن الوجهة / الرابط' : 'Composant cible / Liaison'}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {isAr ? 'الطرف الوجهة (Pin)' : 'Borne cible (Pin)'}
                </th>
                <th className="py-2 px-2 whitespace-nowrap text-center">
                  {isAr ? 'إجراء' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.07]">
              {pinGroups.map((bucket) => (
                <React.Fragment key={bucket.group}>
                  {/* Group Divider Row */}
                  <tr className="bg-slate-100/80 dark:bg-[#141e2f]/90 border-y border-slate-900/[0.07] dark:border-white/[0.08]">
                    <td
                      colSpan={5}
                      className="px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200"
                    >
                      <div className="flex items-center justify-between">
                        <span>{bucket.label}</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {bucket.pins.length} {isAr ? 'طرف' : 'bornes'}
                        </span>
                      </div>
                    </td>
                  </tr>

                  {bucket.pins.map((pin) => {
                    const rowKey = getRowKey(pin.pinId);
                    const conns = graph.linksByPin.get(pin.pinId) ?? [];
                    const pinNodes = graph.nodesByPin.get(pin.pinId) ?? [];
                    const primaryNode = pinNodes[0];
                    const isHighlighted = highlightedPinId === pin.pinId;
                    const atMaxBranches = conns.length >= MAX_BRANCHES_PER_PIN;
                    const isComposerOpen =
                      !atMaxBranches &&
                      (conns.length === 0 || Boolean(expandedBranchRows[rowKey]));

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
                        label: `${cand.pin.code} — ${isAr ? cand.pin.arabicFunction : cand.pin.label}`,
                        description: cand.isCompatible
                          ? `${dirShortMap[cand.pin.direction]} · ${cand.pin.allowedVoltages.join('/')}`
                          : `⚠ ${isAr ? cand.incompatibleReasonAr : (cand.incompatibleReasonFr ?? cand.incompatibleReasonAr)}`,
                        group: groupLabelsMap[cand.pin.group],
                        keywords: `${cand.pin.code} ${cand.pin.label} ${cand.pin.arabicFunction}`,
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
                      (isAr
                        ? suggestNodeLabel(pin, defaultNodeKind)
                        : suggestNodeLabelFr(pin, defaultNodeKind));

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
                          ? isAr
                            ? `تمت إضافة الفرع ${created.linkId} داخل العقدة ${primaryNode.nodeId} (${pin.code} → ${draftBuilt.targetPin.code}).`
                            : `Branche ${created.linkId} ajoutée au nœud ${primaryNode.nodeId} (${pin.code} → ${draftBuilt.targetPin.code}).`
                          : isAr
                            ? `تم ربط ${pin.code} ← ${draftBuilt.targetPin.code} (${created.linkId}).`
                            : `Liaison ${created.linkId} créée (${pin.code} → ${draftBuilt.targetPin.code}).`,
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
                          res.errorMessage ??
                            (isAr
                              ? 'تعذّر إنشاء العقدة بسبب تعارض كهربائي.'
                              : 'Impossible de créer le nœud commun (conflit électrique).'),
                        );
                        return;
                      }
                      onStatusMessage(
                        'ok',
                        isAr
                          ? `تم إنشاء عقدة التجميع ${res.nodeId} وربط الفروع على الطرف ${pin.code}.`
                          : `Nœud commun ${res.nodeId} créé et branches associées sur ${pin.code}.`,
                      );
                      clearRowDraft(pin.pinId);
                    };

                    const pinFunctionText = isAr ? pin.arabicFunction : pin.label;
                    const firstConn = conns[0];
                    const rowTone = isHighlighted
                      ? 'bg-sky-500/10'
                      : conns.length > 0
                        ? 'bg-emerald-500/[0.025] dark:bg-emerald-400/[0.03]'
                        : 'hover:bg-sky-500/[0.03]';

                    const renderBranchActions = (
                      conn: (typeof conns)[number],
                    ) => {
                      const canRender3D =
                        conn.link.active &&
                        !pin.isVirtualMachineSensor &&
                        !findEditablePin(
                          conn.peerComponentId,
                          conn.peerPinId,
                        )?.isVirtualMachineSensor;

                      return (
                        <div className="inline-flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateLink(conn.link.linkId, (l) => ({
                                ...l,
                                verified: !l.verified,
                                lastVerifiedAt: !l.verified
                                  ? new Date().toISOString().slice(0, 10)
                                  : null,
                              }))
                            }
                            title={
                              isAr
                                ? conn.link.verified
                                  ? 'موثّق ميدانياً'
                                  : 'تأكيد التوثيق'
                                : conn.link.verified
                                  ? 'Vérifié terrain'
                                  : 'Marquer vérifié'
                            }
                            className={`w-5 h-5 rounded-md inline-flex items-center justify-center cursor-pointer ${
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
                              onClick={() => onFocusWireIn3D(conn.link)}
                              title={
                                isAr
                                  ? 'عرض السلك في الخزانة 3D'
                                  : "Localiser dans l'armoire 3D"
                              }
                              className="w-5 h-5 rounded-md inline-flex items-center justify-center text-slate-500 hover:text-sky-600 hover:bg-sky-500/10 dark:text-slate-400 dark:hover:text-sky-300 cursor-pointer"
                            >
                              <Crosshair className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteLink(conn.link.linkId)}
                            title={isAr ? 'حذف الرابط' : 'Supprimer'}
                            className="w-5 h-5 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    };

                    const compactVoltageShort = (v: CablingVoltageClass) =>
                      v === '24V_DC'
                        ? '24V'
                        : v === '220V_AC'
                          ? '220V'
                          : v === '380V_AC'
                            ? '380V'
                            : v === 'ANALOG'
                              ? '0-10V'
                              : v === 'TC'
                                ? 'TC-K'
                                : v === 'CAN'
                                  ? 'CAN'
                                  : v;

                    const machineTarget = onJumpToMachine
                      ? findMachineTargetForCabinetPin(selectedComp.id, pin.pinId)
                      : null;

                    const renderPinIdentityCell = () => (
                      <div className="flex items-center gap-1 min-w-0 overflow-hidden">
                        <span
                          className="px-1.5 py-0.5 rounded bg-slate-900/[0.07] dark:bg-white/[0.09] font-mono text-[10.5px] font-bold text-slate-900 dark:text-white shrink-0"
                          dir="ltr"
                        >
                          {pin.code}
                        </span>
                        <span className="text-[9.5px] font-semibold px-1 py-0.5 rounded bg-sky-500/10 text-sky-800 dark:text-sky-200 shrink-0">
                          {dirShortMap[pin.direction]}
                        </span>
                        <span
                          title={pin.allowedVoltages.join(' / ')}
                          className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-600 dark:text-slate-300 shrink-0"
                          dir="ltr"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                VOLTAGE_CLASS_DOT_COLORS[
                                  pin.allowedVoltages[0]
                                ],
                            }}
                          />
                          {compactVoltageShort(pin.allowedVoltages[0])}
                        </span>
                        <span
                          data-testid={`pin-branch-count-${pin.pinId}`}
                          dir="ltr"
                          className={`px-1 py-0.5 rounded font-mono text-[9.5px] font-bold tabular-nums shrink-0 ${
                            atMaxBranches
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              : conns.length > 0
                                ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                : 'bg-slate-900/[0.05] dark:bg-white/[0.07] text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {conns.length}/{MAX_BRANCHES_PER_PIN}
                        </span>
                        {primaryNode && (
                          <button
                            type="button"
                            data-testid={`pin-node-badge-${pin.pinId}`}
                            onClick={() => onFocusNodeIn3D?.(primaryNode.nodeId)}
                            title={`${primaryNode.label} · ${nodeKindLabels[primaryNode.kind]}`}
                            className="px-1.5 py-0.5 rounded-full bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/40 text-violet-800 dark:text-violet-200 font-mono text-[9.5px] font-bold inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                            dir="ltr"
                          >
                            <Network className="w-2.5 h-2.5 shrink-0" />
                            <span>{primaryNode.nodeId}×{conns.length}</span>
                          </button>
                        )}
                        {machineTarget && onJumpToMachine && (
                          <button
                            type="button"
                            data-testid={`cabling-pin-jump-machine-${pin.pinId}`}
                            onClick={() => onJumpToMachine(machineTarget)}
                            title={
                              isAr
                                ? `عرض في الآلة 3D: ${machineTarget.labelAr}`
                                : `Voir sur Machine 3D : ${machineTarget.labelFr}`
                            }
                            className="px-1.5 py-0.5 rounded-full bg-rose-500/12 hover:bg-rose-500/22 border border-rose-500/35 text-rose-800 dark:text-rose-200 text-[9.5px] font-bold inline-flex items-center gap-0.5 cursor-pointer shrink-0"
                          >
                            <Cog className="w-2.5 h-2.5 shrink-0" />
                            <span>{isAr ? 'آلة' : '3D'}</span>
                          </button>
                        )}
                      </div>
                    );

                    const renderComposerCells = (isExtraBranchRow: boolean) => (
                      <>
                        {isExtraBranchRow && (
                          <>
                            <td className="py-1.5 px-2 align-middle whitespace-nowrap text-[10.5px] font-mono font-bold text-sky-700 dark:text-sky-300">
                              ↳ B{conns.length + 1}/{MAX_BRANCHES_PER_PIN}
                            </td>
                            <td className="py-1.5 px-2 align-middle truncate text-[10.5px] text-slate-400 dark:text-slate-500">
                              {isAr
                                ? 'فرع إضافي (نفس المكوّن متاح)'
                                : 'Nouvelle branche (même comp. OK)'}
                            </td>
                          </>
                        )}
                        <td className="py-1.5 px-2 align-middle">
                          <OneUiSelect
                            data-testid={`row-target-comp-${pin.pinId}`}
                            ariaLabel={
                              isAr
                                ? `اختر المكوّن الوجهة للطرف ${pin.code}`
                                : `Composant cible pour ${pin.code}`
                            }
                            variant="compact"
                            menuDir={menuDir}
                            placeholder={
                              isAr ? 'المكوّن الوجهة...' : 'Composant cible...'
                            }
                            searchPlaceholder={
                              isAr ? 'ابحث عن مكوّن...' : 'Rechercher un composant...'
                            }
                            value={rowState.targetCompId}
                            onChange={(nextCompId) =>
                              patchRowDraft(pin, {
                                targetCompId: nextCompId,
                                targetPinId: '',
                                voltageClass: undefined,
                              })
                            }
                            options={targetComponentOptions}
                            menuMinWidth={260}
                            className="w-full"
                          />
                        </td>
                        <td className="py-1.5 px-2 align-middle">
                          <OneUiSelect
                            data-testid={`row-target-pin-${pin.pinId}`}
                            ariaLabel={
                              isAr
                                ? `اختر الطرف الوجهة للطرف ${pin.code}`
                                : `Borne cible pour ${pin.code}`
                            }
                            variant="compact"
                            menuDir={menuDir}
                            disabled={!rowState.targetCompId}
                            placeholder={
                              !rowState.targetCompId
                                ? isAr
                                  ? 'اختر المكوّن أولاً...'
                                  : 'Choisir composant...'
                                : targetPinOptions.length === 0
                                  ? isAr
                                    ? 'لا أطراف متوافقة'
                                    : 'Aucune borne compatible'
                                  : isAr
                                    ? 'اختر الطرف الوجهة...'
                                    : 'Borne cible...'
                            }
                            searchPlaceholder={
                              isAr
                                ? 'ابحث برمز الطرف أو وظيفته...'
                                : 'Rechercher code ou fonction...'
                            }
                            value={rowState.targetPinId}
                            onChange={(nextPinId) =>
                              patchRowDraft(pin, {
                                targetPinId: nextPinId,
                                voltageClass: undefined,
                              })
                            }
                            options={targetPinOptions}
                            menuMinWidth={300}
                            className="w-full"
                          />
                        </td>
                        <td className="py-1.5 px-2.5 align-middle whitespace-nowrap text-center">
                          <div className="inline-flex items-center justify-center gap-1">
                            {draftBuilt &&
                            liveValidation?.valid &&
                            !showNodeConfirmPrompt ? (
                              <button
                                type="button"
                                data-testid={`row-commit-btn-${pin.pinId}`}
                                onClick={handleCommitDirectLink}
                                className={`h-7 px-3 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shadow-xs transition-colors ${
                                  primaryNode
                                    ? 'bg-violet-600 hover:bg-violet-500 text-white'
                                    : 'bg-sky-600 hover:bg-sky-500 text-white'
                                }`}
                              >
                                <Plus className="w-3 h-3" />
                                <span>
                                  {primaryNode
                                    ? `+ ${primaryNode.nodeId}`
                                    : isAr
                                      ? 'ربط'
                                      : 'Lier'}
                                </span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-300 dark:text-slate-600 font-mono">
                                —
                              </span>
                            )}
                            {(rowState.targetCompId ||
                              rowState.targetPinId ||
                              isExtraBranchRow) && (
                              <button
                                type="button"
                                onClick={() => clearRowDraft(pin.pinId)}
                                title={isAr ? 'إلغاء' : 'Fermer'}
                                className="w-7 h-7 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-900/[0.06] dark:hover:text-white dark:hover:bg-white/[0.08] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </>
                    );

                    return (
                      <React.Fragment key={pin.pinId}>
                        {/* Primary Single-Row Pin Entry */}
                        <tr
                          data-testid={`component-pin-row-${pin.pinId}`}
                          className={`transition-colors ${rowTone}`}
                        >
                          <td className="py-2 px-2 align-middle">
                            {renderPinIdentityCell()}
                          </td>

                          <td
                            className="py-2 px-2 align-middle truncate text-slate-700 dark:text-slate-300"
                            title={pinFunctionText}
                          >
                            {pinFunctionText}
                          </td>

                          {conns.length === 0 ? (
                            renderComposerCells(false)
                          ) : (
                            <>
                              {/* Wired Branch 1 displayed inline on the exact same row */}
                              <td
                                data-testid={`pin-connection-${firstConn.link.linkId}`}
                                className="py-2 px-2 align-middle"
                              >
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="px-1 py-0.2 rounded bg-slate-900/[0.06] dark:bg-white/[0.08] font-mono text-[9.5px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                                    B1
                                  </span>
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0 border border-slate-900/20 dark:border-white/25"
                                    style={{
                                      backgroundColor: firstConn.link.wireColor,
                                    }}
                                  />
                                  <span
                                    className="font-mono font-bold text-[10.5px] text-slate-500 dark:text-slate-400 shrink-0"
                                    dir="ltr"
                                  >
                                    {firstConn.link.linkId}
                                  </span>
                                  <span
                                    className={`text-[11px] font-bold shrink-0 ${
                                      firstConn.role === 'OUT'
                                        ? 'text-sky-700 dark:text-sky-300'
                                        : 'text-emerald-700 dark:text-emerald-300'
                                    }`}
                                  >
                                    {firstConn.role === 'OUT'
                                      ? isAr
                                        ? '←'
                                        : '→'
                                      : isAr
                                        ? '→'
                                        : '←'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleJumpToPeer(
                                        firstConn.peerComponentId,
                                        firstConn.peerPinId,
                                      )
                                    }
                                    className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-300 underline decoration-dotted underline-offset-2 cursor-pointer truncate min-w-0"
                                    title={
                                      isAr
                                        ? firstConn.peerComponentLabel
                                        : getComponentShortLabelFr(
                                            firstConn.peerComponentId,
                                            firstConn.peerComponentLabel,
                                          )
                                    }
                                  >
                                    {isAr
                                      ? firstConn.peerComponentLabel
                                      : getComponentShortLabelFr(
                                          firstConn.peerComponentId,
                                          firstConn.peerComponentLabel,
                                        )}
                                  </button>
                                </div>
                              </td>

                              <td className="py-2 px-2 align-middle">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span
                                    className="font-mono font-bold text-[11px] text-sky-700 dark:text-sky-300 shrink-0"
                                    dir="ltr"
                                  >
                                    {firstConn.peerPinCode}
                                  </span>
                                  <span
                                    className="text-[9.5px] font-mono text-slate-500 dark:text-slate-400 shrink-0"
                                    dir="ltr"
                                    title={firstConn.link.voltageClass}
                                  >
                                    {compactVoltageShort(firstConn.link.voltageClass)}
                                  </span>
                                  {firstConn.link.nodeId && (
                                    <span
                                      className="px-1 py-0.2 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 font-mono text-[9.5px] font-bold shrink-0"
                                      dir="ltr"
                                    >
                                      {firstConn.link.nodeId}
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="py-2 px-2 align-middle whitespace-nowrap text-center">
                                <div className="inline-flex items-center justify-center gap-1">
                                  {renderBranchActions(firstConn)}

                                  <button
                                    type="button"
                                    data-testid={`add-branch-btn-${pin.pinId}`}
                                    disabled={atMaxBranches}
                                    onClick={() =>
                                      setExpandedBranchRows((prev) => ({
                                        ...prev,
                                        [rowKey]: !prev[rowKey],
                                      }))
                                    }
                                    title={
                                      atMaxBranches
                                        ? isAr
                                          ? `الحد الأقصى ${MAX_BRANCHES_PER_PIN} فروع`
                                          : `Max ${MAX_BRANCHES_PER_PIN} branches`
                                        : isAr
                                          ? 'إضافة مكوّن/فرع إضافي (بحد 5)'
                                          : 'Ajouter une branche (max 5)'
                                    }
                                    className={`h-6 px-1.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-0.5 border transition-colors shrink-0 ${
                                      atMaxBranches
                                        ? 'bg-slate-900/[0.04] dark:bg-white/[0.04] border-slate-900/[0.08] dark:border-white/[0.08] text-slate-400 cursor-not-allowed'
                                        : expandedBranchRows[rowKey]
                                          ? 'bg-slate-900/10 dark:bg-white/15 border-slate-900/20 dark:border-white/20 text-slate-800 dark:text-white cursor-pointer'
                                          : 'bg-sky-500/12 hover:bg-sky-500/20 border-sky-500/35 text-sky-800 dark:text-sky-200 cursor-pointer'
                                    }`}
                                  >
                                    {atMaxBranches ? (
                                      <>
                                        <GitBranch className="w-2.5 h-2.5 shrink-0" />
                                        <span>
                                          {isAr ? 'الحد 5/5' : 'Max 5/5'}
                                        </span>
                                      </>
                                    ) : expandedBranchRows[rowKey] ? (
                                      <>
                                        <X className="w-2.5 h-2.5 shrink-0" />
                                        <span>{isAr ? 'إغلاق' : 'Fermer'}</span>
                                      </>
                                    ) : (
                                      <>
                                        <Plus className="w-2.5 h-2.5 shrink-0" />
                                        <span>
                                          {isAr
                                            ? `فرع ${conns.length}/5`
                                            : `Br. ${conns.length}/5`}
                                        </span>
                                      </>
                                    )}
                                  </button>

                                  {!primaryNode && (
                                    <button
                                      type="button"
                                      data-testid={`promote-node-btn-${pin.pinId}`}
                                      onClick={() => {
                                        const kind = suggestNodeKind(
                                          pin,
                                          firstConn.link.voltageClass,
                                        );
                                        const label = isAr
                                          ? suggestNodeLabel(pin, kind)
                                          : suggestNodeLabelFr(pin, kind);
                                        onPromotePinToNode(
                                          {
                                            component: pin.componentId,
                                            pin: pin.pinId,
                                          },
                                          firstConn.link.voltageClass,
                                          firstConn.link.domain,
                                          kind,
                                          label,
                                        );
                                      }}
                                      className="h-6 px-1.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-0.5 bg-violet-500/12 hover:bg-violet-500/22 border border-violet-500/35 text-violet-800 dark:text-violet-200 transition-colors cursor-pointer shrink-0"
                                      title={
                                        isAr
                                          ? 'إنشاء عقدة تجميع مشتركة على هذا الطرف'
                                          : 'Créer un nœud commun sur cette borne'
                                      }
                                    >
                                      <Network className="w-2.5 h-2.5 shrink-0" />
                                      <span>{isAr ? '+ عقدة' : '+ Nœud'}</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </>
                          )}
                        </tr>

                        {/* Extra Branches B2..B5 aligned in exact same columns */}
                        {conns.slice(1).map((conn, idx) => (
                          <tr
                            key={conn.link.linkId}
                            data-testid={`pin-connection-${conn.link.linkId}`}
                            className="bg-emerald-500/[0.015] dark:bg-emerald-400/[0.02]"
                          >
                            <td className="py-1.5 px-2 align-middle whitespace-nowrap text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                              ↳ B{idx + 2}
                            </td>
                            <td className="py-1.5 px-2 align-middle truncate text-[10.5px] text-slate-400 dark:text-slate-500">
                              {conn.link.nodeId
                                ? `${isAr ? 'عقدة' : 'Nœud'} ${conn.link.nodeId}`
                                : isAr
                                  ? 'توزيع متعدد'
                                  : 'Multi-départ'}
                            </td>
                            <td className="py-1.5 px-2 align-middle">
                              <div className="flex items-center gap-1 min-w-0">
                                <span className="px-1 py-0.2 rounded bg-slate-900/[0.06] dark:bg-white/[0.08] font-mono text-[9.5px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                                  B{idx + 2}
                                </span>
                                <span
                                  className="w-2 h-2 rounded-full shrink-0 border border-slate-900/20 dark:border-white/25"
                                  style={{ backgroundColor: conn.link.wireColor }}
                                />
                                <span
                                  className="font-mono font-bold text-[10.5px] text-slate-500 dark:text-slate-400 shrink-0"
                                  dir="ltr"
                                >
                                  {conn.link.linkId}
                                </span>
                                <span
                                  className={`text-[11px] font-bold shrink-0 ${
                                    conn.role === 'OUT'
                                      ? 'text-sky-700 dark:text-sky-300'
                                      : 'text-emerald-700 dark:text-emerald-300'
                                  }`}
                                >
                                  {conn.role === 'OUT'
                                    ? isAr
                                      ? '←'
                                      : '→'
                                    : isAr
                                      ? '→'
                                      : '←'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleJumpToPeer(
                                      conn.peerComponentId,
                                      conn.peerPinId,
                                    )
                                  }
                                  className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-300 underline decoration-dotted underline-offset-2 cursor-pointer truncate min-w-0"
                                  title={
                                    isAr
                                      ? conn.peerComponentLabel
                                      : getComponentShortLabelFr(
                                          conn.peerComponentId,
                                          conn.peerComponentLabel,
                                        )
                                  }
                                >
                                  {isAr
                                    ? conn.peerComponentLabel
                                    : getComponentShortLabelFr(
                                        conn.peerComponentId,
                                        conn.peerComponentLabel,
                                      )}
                                </button>
                              </div>
                            </td>
                            <td className="py-1.5 px-2 align-middle">
                              <div className="flex items-center gap-1 min-w-0">
                                <span
                                  className="font-mono font-bold text-[11px] text-sky-700 dark:text-sky-300 shrink-0"
                                  dir="ltr"
                                >
                                  {conn.peerPinCode}
                                </span>
                                <span
                                  className="text-[9.5px] font-mono text-slate-500 dark:text-slate-400 shrink-0"
                                  dir="ltr"
                                  title={conn.link.voltageClass}
                                >
                                  {compactVoltageShort(conn.link.voltageClass)}
                                </span>
                                {conn.link.nodeId && (
                                  <span
                                    className="px-1 py-0.2 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 font-mono text-[9.5px] font-bold shrink-0"
                                    dir="ltr"
                                  >
                                    {conn.link.nodeId}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-1.5 px-2 align-middle whitespace-nowrap text-center">
                              {renderBranchActions(conn)}
                            </td>
                          </tr>
                        ))}

                        {/* Expanded New Branch Composer Row (aligned in same columns) */}
                        {conns.length > 0 && isComposerOpen && (
                          <tr className="bg-sky-500/[0.04] dark:bg-sky-400/[0.05]">
                            {renderComposerCells(true)}
                          </tr>
                        )}

                        {/* Inline Contextual Prompts / Errors (Only shown when active) */}
                        {(isComposerOpen || conns.length === 0) &&
                          ((targetComp &&
                            targetPinOptions.length === 0 &&
                            !showIncompatiblePins) ||
                            hardErrors.length > 0 ||
                            (showNodeConfirmPrompt && draftBuilt) ||
                            (hardErrors.length === 0 &&
                              !showNodeConfirmPrompt &&
                              softNotices.length > 0)) && (
                            <tr className="bg-slate-50/70 dark:bg-white/[0.02]">
                              <td colSpan={5} className="px-3 py-2 space-y-1.5">
                                {targetComp &&
                                  targetPinOptions.length === 0 &&
                                  !showIncompatiblePins && (
                                    <div className="px-2.5 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                                      <span>
                                        {isAr
                                          ? `لا توجد أطراف متوافقة الجهد (${pin.allowedVoltages.join('/')}) داخل ${targetComp.shortLabel} — يتطلب عزل جلفاني.`
                                          : `Aucune borne compatible (${pin.allowedVoltages.join('/')}) sur ${getComponentShortLabelFr(targetComp.id, targetComp.shortLabel)} — isolation galvanique requise.`}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setShowIncompatiblePins(true)
                                        }
                                        className="underline font-bold shrink-0 cursor-pointer"
                                      >
                                        {isAr ? 'إظهار الكل' : 'Tout afficher'}
                                      </button>
                                    </div>
                                  )}

                                {hardErrors.length > 0 && (
                                  <div
                                    data-testid={`row-error-${pin.pinId}`}
                                    role="alert"
                                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/12 border border-rose-500/35 text-[11px] text-rose-800 dark:text-rose-200 flex flex-wrap items-center gap-2"
                                  >
                                    {hardErrors.map((err) => (
                                      <span
                                        key={err.code}
                                        className="inline-flex items-center gap-1.5 font-semibold"
                                      >
                                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                                        <span>
                                          {isAr
                                            ? err.messageAr
                                            : (err.messageFr ?? err.messageAr)}
                                        </span>
                                      </span>
                                    ))}
                                  </div>
                                )}

                                {showNodeConfirmPrompt && draftBuilt && (
                                  <div
                                    data-testid={`row-node-prompt-${pin.pinId}`}
                                    className="px-3 py-2 rounded-xl bg-violet-500/[0.09] dark:bg-violet-500/[0.14] border border-violet-500/35 flex flex-wrap items-center justify-between gap-2"
                                  >
                                    <div className="inline-flex items-center gap-2 text-xs font-bold text-violet-900 dark:text-violet-100">
                                      <Network className="w-4 h-4 text-violet-600 dark:text-violet-300 shrink-0" />
                                      <span>
                                        {isAr
                                          ? `الطرف مربوط مسبقاً — إنشاء عقدة تجميع (${upcomingNodeId})؟`
                                          : `Point commun détecté — Créer Nœud commun (${upcomingNodeId}) ?`}
                                      </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5 flex-1 justify-end">
                                      <div className="w-[185px]">
                                        <OneUiSelect
                                          data-testid={`node-kind-select-${pin.pinId}`}
                                          ariaLabel={
                                            isAr
                                              ? 'نوع عقدة التجميع'
                                              : 'Type de nœud commun'
                                          }
                                          variant="compact"
                                          menuDir={menuDir}
                                          searchable={false}
                                          value={defaultNodeKind}
                                          onChange={(nextKind) =>
                                            patchRowDraft(pin, {
                                              nodeKind: nextKind,
                                              nodeLabel: isAr
                                                ? suggestNodeLabel(pin, nextKind)
                                                : suggestNodeLabelFr(
                                                    pin,
                                                    nextKind,
                                                  ),
                                            })
                                          }
                                          options={nodeKindOptions}
                                          menuMinWidth={240}
                                          className="w-full"
                                        />
                                      </div>

                                      <input
                                        type="text"
                                        data-testid={`node-label-input-${pin.pinId}`}
                                        value={defaultNodeLabel}
                                        onChange={(e) =>
                                          patchRowDraft(pin, {
                                            nodeLabel: e.target.value.slice(0, 64),
                                          })
                                        }
                                        placeholder={
                                          isAr ? 'تسمية العقدة...' : 'Nom du nœud...'
                                        }
                                        className="w-[175px] h-8 px-2.5 rounded-xl bg-white dark:bg-[#0d1420] border border-violet-500/35 text-xs text-slate-900 dark:text-slate-100"
                                      />

                                      <button
                                        type="button"
                                        data-testid={`confirm-create-node-btn-${pin.pinId}`}
                                        onClick={handleCommitWithNewNode}
                                        className="h-8 px-3 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
                                      >
                                        <Sparkles className="w-3.5 h-3.5" />
                                        <span>
                                          {isAr
                                            ? `إنشاء ${upcomingNodeId} وربط`
                                            : `Créer Nœud ${upcomingNodeId} & Lier`}
                                        </span>
                                      </button>

                                      <button
                                        type="button"
                                        data-testid={`bypass-node-direct-btn-${pin.pinId}`}
                                        onClick={handleCommitDirectLink}
                                        className="h-8 px-2.5 rounded-full bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/15 border border-slate-900/12 dark:border-white/15 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer shrink-0"
                                      >
                                        {isAr ? 'فرع بدون عقدة' : 'Lier sans nœud'}
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {hardErrors.length === 0 &&
                                  !showNodeConfirmPrompt &&
                                  softNotices.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-2">
                                      {softNotices.map((iss) => (
                                        <span
                                          key={iss.code}
                                          className={`px-2.5 py-1 rounded-xl text-[10.5px] inline-flex items-center gap-1.5 ${
                                            iss.severity === 'warning'
                                              ? 'bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200'
                                              : 'bg-sky-500/10 border border-sky-500/25 text-sky-800 dark:text-sky-200'
                                          }`}
                                        >
                                          {iss.severity === 'warning' ? (
                                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                          ) : (
                                            <Info className="w-3.5 h-3.5 shrink-0" />
                                          )}
                                          <span>
                                            {isAr
                                              ? iss.messageAr
                                              : (iss.messageFr ?? iss.messageAr)}
                                          </span>
                                        </span>
                                      ))}
                                    </div>
                                  )}
                              </td>
                            </tr>
                          )}
                      </React.Fragment>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * TAB 3: COMMON NODES REGISTRY, MC600AM COVERAGE, 3D PICK & AUDIT (FR / AR)
 * ========================================================================== */

interface CablingPickAuditTabProps {
  locale: CablingLocale;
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
  locale,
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
  const isAr = locale === 'ar';
  const nodeKindLabels = isAr
    ? CABLING_NODE_KIND_LABELS_AR
    : CABLING_NODE_KIND_LABELS_FR;

  const mcCoverage = audit.componentCoverage.find(
    (c) => c.componentId === 'mc600am',
  );
  const mcPercent =
    mcCoverage && mcCoverage.totalPins > 0
      ? Math.round((mcCoverage.documentedPins / mcCoverage.totalPins) * 100)
      : 0;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="cabling-audit-tab"
      className={`flex flex-col h-full gap-3 overflow-y-auto tech-scroll ${
        isAr ? 'pl-0.5 text-right' : 'pr-0.5 text-left'
      }`}
    >
      {/* 1. Common Nodes Registry */}
      <div
        data-testid="audit-nodes-section"
        className="rounded-2xl border border-violet-500/25 bg-violet-500/[0.04] dark:bg-violet-500/[0.07] p-3 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Network className="w-4 h-4 text-violet-600 dark:text-violet-300" />
              <span>
                {isAr
                  ? 'سجل العقد المشتركة (Gathering Nodes)'
                  : 'Nœuds communs (Points de répartition)'}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAr
                ? 'تُظهر العقد الفروع المتعددة الموحدة كهربائياً وتنعكس كنقطة تفرّع 3D ونبضات متزامنة في الخزانة.'
                : 'Regroupent plusieurs branches sur une même borne avec repère 3D et impulsions synchronisées.'}
            </p>
          </div>
          <span
            className="text-xs font-mono font-bold text-violet-700 dark:text-violet-300 tabular-nums"
            dir="ltr"
          >
            {audit.nodesSummary.length}{' '}
            {isAr
              ? 'Nodes'
              : audit.nodesSummary.length > 1
                ? 'Nœuds'
                : 'Nœud'}
          </span>
        </div>

        {audit.nodesSummary.length === 0 ? (
          <div className="px-3 py-3 rounded-xl bg-white/70 dark:bg-[#0e1624]/80 border border-slate-900/[0.07] dark:border-white/[0.08] text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
            <span>
              {isAr
                ? 'لا توجد عقد تجميع بعد. عند إضافة فرع ثانٍ أو الضغط على «+ عقدة» في «حسب المكوّن»، سيتم إنشاؤها فوراً.'
                : 'Aucun nœud commun pour l’instant. Ajoutez une 2ᵉ branche ou cliquez sur « + Nœud commun » dans « Par Composant ».'}
            </span>
            <button
              type="button"
              onClick={() => onJumpToComponentPin('mc600am')}
              className="h-7 px-3 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-bold shrink-0 cursor-pointer"
            >
              {isAr ? 'فتح محرر المكوّن' : 'Ouvrir Par Composant'}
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
                      {nodeKindLabels[entry.node.kind]}
                    </span>
                    <span
                      className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400"
                      dir="ltr"
                    >
                      {entry.node.voltageClass}
                    </span>
                    {entry.hasVoltageConflict && (
                      <span className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400 inline-flex items-center gap-0.5">
                        <ShieldAlert className="w-3 h-3" />{' '}
                        {isAr ? 'تعارض جهد' : 'Conflit tension'}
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
                      {isAr ? 'تحرير الطرف' : 'Éditer borne'}
                    </button>
                    {onFocusNodeIn3D && (
                      <button
                        type="button"
                        onClick={() => onFocusNodeIn3D(entry.node.nodeId)}
                        title={isAr ? 'تركيز العقدة في 3D' : 'Localiser en 3D'}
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
                      title={isAr ? 'تبديل التوثيق' : 'Basculer vérifié'}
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
                      title={isAr ? 'إظهار/إخفاء في 3D' : 'Afficher/masquer 3D'}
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
                      title={
                        isAr
                          ? 'فك العقدة (مع الإبقاء على الروابط)'
                          : 'Dissocier le nœud'
                      }
                      className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>
                    {isAr ? 'المرساة:' : 'Ancrage :'}{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {isAr
                        ? entry.anchorComponentLabel
                        : getComponentShortLabelFr(
                            entry.node.anchor.component,
                            entry.anchorComponentLabel,
                          )}
                    </strong>{' '}
                    <span
                      className="font-mono text-sky-700 dark:text-sky-300"
                      dir="ltr"
                    >
                      {entry.anchorPinCode}
                    </span>
                  </span>
                  <span>·</span>
                  <span>
                    {isAr ? 'الفروع:' : 'Branches :'}{' '}
                    <strong className="font-mono tabular-nums" dir="ltr">
                      {entry.memberLinks.length}
                    </strong>{' '}
                    ({entry.activeMemberCount}{' '}
                    {isAr ? 'مفعّل 3D' : 'actives 3D'} ·{' '}
                    {entry.verifiedMemberCount}{' '}
                    {isAr ? 'موثّق' : 'vérifiées'})
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. MC600AM Coverage */}
      <div
        data-testid="audit-mc600am-coverage"
        className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-slate-900/[0.025] dark:bg-white/[0.03] p-3 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {isAr
                ? 'تغطية أطراف PLC MC600AM غير الموثّقة'
                : 'Couverture des bornes PLC MC600AM'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAr
                ? 'انقر على أي طرف غير موثّق للانتقال المباشر إليه وربطه فوراً.'
                : 'Cliquez sur une borne libre pour l’ouvrir directement dans « Par Composant ».'}
            </p>
          </div>
          <span
            className="text-xs font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums"
            dir="ltr"
          >
            {mcCoverage?.documentedPins ?? 0} / {mcCoverage?.totalPins ?? 0} (
            {mcPercent}%)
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
            <span>
              {isAr
                ? 'جميع أطراف MC600AM موثّقة بالكامل!'
                : 'Toutes les bornes MC600AM sont documentées !'}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1 max-h-[120px] overflow-y-auto tech-scroll pt-0.5">
            {audit.mc600amUndocumentedPins.slice(0, 48).map((p) => (
              <button
                key={p.pinId}
                type="button"
                onClick={() => onJumpToComponentPin('mc600am', p.pinId)}
                title={`${p.code} — ${isAr ? p.arabicFunction : p.label}`}
                className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#111927] hover:bg-sky-500/15 border border-slate-900/[0.09] dark:border-white/[0.1] hover:border-sky-500/40 font-mono text-[10.5px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                dir="ltr"
              >
                {p.code}
              </button>
            ))}
            {audit.mc600amUndocumentedPins.length > 48 && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 self-center px-1">
                +{audit.mc600amUndocumentedPins.length - 48}{' '}
                {isAr ? 'طرف آخر' : 'autres'}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 3. 3D Pick-to-Wire & Presets */}
      <div className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-slate-900/[0.025] dark:bg-white/[0.03] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {isAr
                ? 'التقاط البراغي المباشر من الخزانة 3D (Pick-to-Wire)'
                : 'Capture directe 3D (Pick-to-Wire)'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAr
                ? 'انقر لتحديد المصدر أو الوجهة مباشرة على مجسم الخزانة.'
                : 'Sélectionnez une borne Source ou Cible directement sur le modèle 3D.'}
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
              <span>{isAr ? 'التقاط المصدر' : 'Capturer Source'}</span>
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
              <span>{isAr ? 'التقاط الوجهة' : 'Capturer Cible'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-900/[0.06] dark:border-white/[0.07]">
          {(
            [
              {
                id: 'OVERVIEW',
                label: isAr ? 'الخزانة كاملة' : 'Vue générale',
              },
              {
                id: 'K_RELAYS',
                label: isAr ? 'تكبير ريليهات K1–K6' : 'Relais K1–K6',
              },
              {
                id: 'CONTROL',
                label: isAr ? 'MC600AM PLC' : 'PLC MC600AM',
              },
              {
                id: 'RELAY',
                label: isAr ? 'وحدة EK112T' : 'Module EK112T',
              },
              {
                id: 'FIELD',
                label: 'LRS-350 + KM1/KM2',
              },
              {
                id: 'STRONG',
                label: isAr ? 'التيار القوي 380V' : 'Puissance 380V',
              },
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

      {/* 4. Audit Summary Metrics */}
      <div className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-slate-900/[0.025] dark:bg-white/[0.03] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
          <span className="text-rose-700 dark:text-rose-300">
            <span className={`font-sans ${isAr ? 'ml-1' : 'mr-1'}`}>
              {isAr ? 'أخطاء:' : 'Erreurs:'}
            </span>
            <strong data-testid="audit-error-count">{audit.errorCount}</strong>
          </span>
          <span className="text-amber-700 dark:text-amber-300">
            <span className={`font-sans ${isAr ? 'ml-1' : 'mr-1'}`}>
              {isAr ? 'تحذيرات:' : 'Alertes:'}
            </span>
            <strong data-testid="audit-warning-count">{audit.warningCount}</strong>
          </span>
          <span className="text-slate-700 dark:text-slate-300">
            <span className={`font-sans ${isAr ? 'ml-1' : 'mr-1'}`}>
              {isAr ? 'غير موثّق:' : 'Non vérifiés:'}
            </span>
            <strong>{audit.unverifiedCount}</strong>
          </span>
          <span className="text-violet-700 dark:text-violet-300">
            <span className={`font-sans ${isAr ? 'ml-1' : 'mr-1'}`}>
              {isAr ? 'عقد التجميع:' : 'Nœuds:'}
            </span>
            <strong data-testid="audit-nodes-count">
              {audit.nodesSummary.length}
            </strong>
          </span>
          <span className="text-sky-700 dark:text-sky-300">
            <span className={`font-sans ${isAr ? 'ml-1' : 'mr-1'}`}>
              Multi-drop:
            </span>
            <strong>{audit.multiDropSources.length}</strong>
          </span>
        </div>
        {audit.errorCount === 0 && audit.warningCount === 0 && (
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>
              {isAr ? 'السجل الكهربائي سليم هندسياً' : 'Schéma conforme'}
            </span>
          </span>
        )}
      </div>

      {/* 5. Component Coverage Grid */}
      <div className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] p-3 space-y-2">
        <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
          {isAr
            ? 'نسبة تغطية وتوثيق مكوّنات الخزانة والآلة'
            : 'Couverture par composant'}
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
                    className={`text-xs font-bold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-300 cursor-pointer ${
                      isAr ? 'text-right' : 'text-left'
                    }`}
                  >
                    {isAr
                      ? cov.shortLabel
                      : getComponentShortLabelFr(cov.componentId, cov.shortLabel)}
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
                  <span>
                    {cov.totalLinks} {isAr ? 'رابط' : 'liaisons'}
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {cov.verifiedLinks} {isAr ? 'موثّق' : 'vérifiées'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. Multi-Drop Sources & Audit Findings */}
      {audit.multiDropSources.length > 0 && (
        <div className="rounded-2xl border border-sky-500/25 bg-sky-500/[0.05] p-3 space-y-1.5">
          <h3 className="text-xs font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? 'مصادر التوزيع المتعدد (Multi-drop Sources)'
                : 'Sources multi-départs (Multi-drop)'}
            </span>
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
                {isAr
                  ? src.componentId
                  : getComponentShortLabelFr(src.componentId)}{' '}
                · {src.pinCode}
                {src.nodeId ? ` (${src.nodeId})` : ''}
              </button>
              <span
                className="font-mono text-[11px] text-sky-700 dark:text-sky-300"
                dir="ltr"
              >
                {src.linkIds.join(', ')}
              </span>
            </div>
          ))}
        </div>
      )}

      {audit.findings.length > 0 && (
        <div className="rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] p-3 space-y-1.5">
          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
            {isAr
              ? `نتائج التدقيق الهندسي التلقائي (${audit.findings.length})`
              : `Résultats de l’audit automatique (${audit.findings.length})`}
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
                  <span
                    className={`font-mono font-bold ${isAr ? 'ml-1.5' : 'mr-1.5'}`}
                    dir="ltr"
                  >
                    [{f.linkId}]
                  </span>
                )}
                <span>{isAr ? f.messageAr : (f.messageFr ?? f.messageAr)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
