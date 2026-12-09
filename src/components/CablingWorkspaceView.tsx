import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CablingDocument,
  CablingLink,
  CablingLinkDraft,
  CablingNode,
  CablingNodeAnchor,
  CablingNodeKind,
  CablingSnapshotRecord,
  CablingVoltageClass,
  auditCablingDocument,
  computeCablingCounters,
  createCablingNode,
  createEmptyCablingDocument,
  createNodeAndBindBranch,
  deleteCablingSnapshot,
  dissolveNodeInDocument,
  formatCablingCsvFilename,
  formatCablingExportFilename,
  getEditableCablingCatalog,
  loadCablingSnapshots,
  parseAndValidateCablingDocument,
  saveCablingSnapshot,
  serializeCablingDocument,
  serializeCablingDocumentToCsv,
} from '../data/cablingDocument';
import { CameraPresetId } from '../three/cabinetScene';
import { downloadTextFile } from '../utils/fileDownload';
import { CablingPickSlot } from './CablingEditorView';
import {
  CablingSpreadsheetTab,
  SpreadsheetFilters,
} from './CablingSpreadsheetTab';
import {
  CablingComponentCentricTab,
  CablingPickAuditTab,
  ComponentPinJumpTarget,
} from './CablingComponentAuditTabs';

export type CablingWorkspaceTab = 'COMPONENT' | 'SPREADSHEET' | 'AUDIT';

export interface CablingWorkspaceViewProps {
  document: CablingDocument;
  onDocumentChange: (nextDoc: CablingDocument) => void;
  effectiveShowReferenceCabling: boolean;
  showReferenceCabling: boolean;
  onToggleReferenceCabling: () => void;
  fullscreenTable: boolean;
  onToggleFullscreenTable: () => void;
  pickSlotMode: CablingPickSlot;
  onPickSlotModeChange: (slot: CablingPickSlot) => void;
  pickedPinRequest: {
    slot: 'from' | 'to';
    componentId: string;
    pinId: string;
    nonce: number;
  } | null;
  onFocusWireIn3D: (link: CablingLink) => void;
  onFocusNodeIn3D?: (nodeId: string) => void;
  onFocusComponent: (componentId: string) => void;
  onFocusPreset: (preset: CameraPresetId) => void;
}

export const CablingWorkspaceView: React.FC<CablingWorkspaceViewProps> = ({
  document: cablingDoc,
  onDocumentChange,
  effectiveShowReferenceCabling,
  showReferenceCabling,
  onToggleReferenceCabling,
  fullscreenTable,
  onToggleFullscreenTable,
  pickSlotMode,
  onPickSlotModeChange,
  pickedPinRequest,
  onFocusWireIn3D,
  onFocusNodeIn3D,
  onFocusComponent,
  onFocusPreset,
}) => {
  const catalog = useMemo(() => getEditableCablingCatalog(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<CablingWorkspaceTab>('COMPONENT');
  const [componentJumpTarget, setComponentJumpTarget] =
    useState<ComponentPinJumpTarget | null>(null);
  const [filters, setFilters] = useState<SpreadsheetFilters>({
    domain: 'ALL',
    voltage: 'ALL',
    componentId: '',
    verified: 'ALL',
    search: '',
  });
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [snapshots, setSnapshots] = useState<CablingSnapshotRecord[]>(() =>
    loadCablingSnapshots(),
  );
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const counters = useMemo(() => computeCablingCounters(cablingDoc), [cablingDoc]);
  const audit = useMemo(() => auditCablingDocument(cablingDoc), [cablingDoc]);

  const showToast = (tone: 'ok' | 'error', text: string) => {
    setStatusMessage({ tone, text });
  };

  const updateDocument = (updater: (cur: CablingDocument) => CablingDocument) => {
    const next = updater(cablingDoc);
    onDocumentChange({
      ...next,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
  };

  const handleAddLink = (link: CablingLink) => {
    updateDocument((cur) => ({
      ...cur,
      links: [...cur.links, link],
    }));
  };

  const handleUpdateLink = (
    linkId: string,
    updater: (link: CablingLink) => CablingLink,
  ) => {
    updateDocument((cur) => ({
      ...cur,
      links: cur.links.map((l) => (l.linkId === linkId ? updater(l) : l)),
    }));
  };

  const handleDeleteLink = (linkId: string) => {
    updateDocument((cur) => ({
      ...cur,
      links: cur.links.filter((l) => l.linkId !== linkId),
    }));
    showToast('ok', `تم حذف الرابط ${linkId}.`);
  };

  const handleCreateNodeWithBranch = (
    anchor: CablingNodeAnchor,
    draft: CablingLinkDraft,
    options?: { kind?: CablingNodeKind; label?: string; note?: string },
  ): { ok: boolean; nodeId?: string; errorAr?: string } => {
    const res = createNodeAndBindBranch(cablingDoc, anchor, draft, options);
    if (!res.ok) {
      const firstErr = res.validation.issues.find((i) => i.severity === 'error');
      return {
        ok: false,
        errorAr: firstErr?.messageAr ?? 'فشل التحقق الكهربائي للعقدة.',
      };
    }
    onDocumentChange(res.document);
    return { ok: true, nodeId: res.node.nodeId };
  };

  const handlePromotePinToNode = (
    anchor: CablingNodeAnchor,
    voltageClass: CablingVoltageClass,
    domain: 'CABINET_INTERNAL' | 'MACHINE_FIELD',
    kind: CablingNodeKind,
    label: string,
  ) => {
    updateDocument((cur) => {
      const newNode = createCablingNode(
        {
          label,
          voltageClass,
          domain,
          kind,
          anchor,
          allowOverride: true,
          note: '',
          active: true,
          verified: false,
        },
        cur.nodes ?? [],
      );
      const updatedLinks = cur.links.map((l) => {
        const touches =
          (l.from.component === anchor.component && l.from.pin === anchor.pin) ||
          (l.to.component === anchor.component && l.to.pin === anchor.pin);
        if (touches && !l.nodeId && l.voltageClass === voltageClass) {
          return { ...l, nodeId: newNode.nodeId };
        }
        return l;
      });
      return {
        ...cur,
        nodes: [...(cur.nodes ?? []), newNode],
        links: updatedLinks,
      };
    });
    showToast('ok', `تم تحويل الطرف إلى عقدة تجميع مشتركة (${label}).`);
  };

  const handleUpdateNode = (
    nodeId: string,
    updater: (node: CablingNode) => CablingNode,
  ) => {
    updateDocument((cur) => ({
      ...cur,
      nodes: (cur.nodes ?? []).map((n) => (n.nodeId === nodeId ? updater(n) : n)),
    }));
  };

  const handleDissolveNode = (nodeId: string) => {
    onDocumentChange(dissolveNodeInDocument(cablingDoc, nodeId));
    showToast('ok', `تم فك العقدة ${nodeId} مع الإبقاء على روابطها.`);
  };

  const handleJumpToComponentPin = (componentId: string, pinId?: string) => {
    setActiveTab('COMPONENT');
    setComponentJumpTarget({ componentId, pinId, nonce: Date.now() });
  };

  const handleExportJson = () => {
    downloadTextFile(
      serializeCablingDocument(cablingDoc),
      formatCablingExportFilename(),
      'application/json;charset=utf-8',
    );
    showToast('ok', 'تم تصدير ملف الكابلاج الميداني بصيغة JSON (v2).');
  };

  const handleExportCsv = () => {
    downloadTextFile(
      serializeCablingDocumentToCsv(cablingDoc),
      formatCablingCsvFilename(),
      'text/csv;charset=utf-8',
    );
    showToast('ok', 'تم تصدير جدول الكابلاج بصيغة CSV الجاهزة للطباعة و Excel.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseAndValidateCablingDocument(text);
      if (!parsed.ok) {
        showToast('error', parsed.errorAr);
        return;
      }
      onDocumentChange(parsed.document);
      showToast(
        'ok',
        `تم استيراد ${parsed.document.links.length} رابط بنجاح بعد اجتياز التحقق الكهربائي.`,
      );
    } catch {
      showToast('error', 'تعذّرت قراءة الملف المختار.');
    }
  };

  const handleSaveSnapshot = () => {
    const nextList = saveCablingSnapshot(cablingDoc, snapshotLabel);
    setSnapshots(nextList);
    setSnapshotLabel('');
    showToast('ok', 'تم حفظ نسخة محلية مؤرّخة من مستند الكابلاج.');
  };

  const handleRestoreSnapshot = (snap: CablingSnapshotRecord) => {
    onDocumentChange(snap.document);
    setSnapshotsOpen(false);
    showToast('ok', `تم استرجاع النسخة «${snap.label}» (${snap.linkCount} رابط).`);
  };

  const handleDeleteSnapshot = (id: string) => {
    setSnapshots(deleteCablingSnapshot(id));
  };

  const handleFilterVoltage = (v: CablingVoltageClass) => {
    setActiveTab('SPREADSHEET');
    setFilters((prev) => ({
      ...prev,
      voltage: prev.voltage === v ? 'ALL' : v,
    }));
  };

  const analogTcCanCount =
    counters.byVoltage.ANALOG + counters.byVoltage.TC + counters.byVoltage.CAN;

  return (
    <section
      data-testid="cabling-workspace-panel"
      aria-label="مساحة عمل محرر الكابلاج الميداني"
      className={`flex-1 min-w-0 min-h-[680px] lg:min-h-0 lg:h-full oneui-floating-drawer rounded-[28px] flex flex-col overflow-hidden ${
        fullscreenTable ? 'max-w-[1920px] w-full' : ''
      }`}
    >
      {/* Top Workspace Header & Controls */}
      <div className="px-2.5 sm:px-4 pt-3 pb-2.5 border-b border-slate-900/[0.08] dark:border-white/[0.09] space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Mode Segmented Control */}
          <div
            role="tablist"
            aria-label="أوضاع محرر الكابلاج"
            className="oneui-capsule-track max-w-full overflow-x-auto no-scrollbar rounded-full p-1 inline-flex items-center gap-0.5 sm:gap-1"
          >
            {(
              [
                { id: 'COMPONENT', label: 'حسب المكوّن', icon: Cpu, testId: 'cabling-mode-component' },
                { id: 'SPREADSHEET', label: 'الجدول السريع', icon: Table2, testId: 'cabling-mode-spreadsheet' },
                { id: 'AUDIT', label: 'العقد والتدقيق', icon: ShieldCheck, testId: 'cabling-mode-audit' },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={tab.testId}
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-8 px-2 sm:px-3 rounded-full inline-flex items-center gap-1 sm:gap-1.5 text-[10.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'oneui-active-capsule'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.id === 'AUDIT' && audit.errorCount + audit.warningCount > 0 && (
                    <span
                      className="text-[10.5px] font-mono font-bold tabular-nums text-amber-600 dark:text-amber-300"
                      dir="ltr"
                    >
                      ({audit.errorCount + audit.warningCount})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Primary Actions: Reference Layer Toggle, Export JSON/CSV, Import, Snapshots, Fullscreen Table */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="ws-toggle-reference-btn"
              onClick={onToggleReferenceCabling}
              aria-pressed={!effectiveShowReferenceCabling}
              title="إظهار أو إخفاء الكابلاج المرجعي الافتراضي (89 سلكاً)"
              className={`h-8 px-3 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                !effectiveShowReferenceCabling
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:bg-emerald-400/18 dark:border-emerald-400/45 dark:text-emerald-200'
                  : 'bg-slate-900/[0.045] hover:bg-slate-900/[0.09] border-slate-900/[0.1] text-slate-700 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/[0.12] dark:text-slate-200'
              }`}
            >
              {effectiveShowReferenceCabling ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              <span>
                {effectiveShowReferenceCabling
                  ? 'المرجع ظاهر (89)'
                  : 'المستند الميداني فقط'}
              </span>
            </button>

            <button
              type="button"
              data-testid="ws-export-json-btn"
              onClick={handleExportJson}
              className="h-8 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 bg-slate-900/[0.045] hover:bg-slate-900/[0.1] border border-slate-900/[0.1] text-slate-700 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/[0.12] dark:text-slate-200 cursor-pointer"
              title="تصدير مستند الكابلاج بصيغة JSON"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>

            <button
              type="button"
              data-testid="ws-export-csv-btn"
              onClick={handleExportCsv}
              className="h-8 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 bg-slate-900/[0.045] hover:bg-slate-900/[0.1] border border-slate-900/[0.1] text-slate-700 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/[0.12] dark:text-slate-200 cursor-pointer"
              title="تصدير جدول الكابلاج بصيغة CSV للطباعة أو Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              data-testid="ws-import-json-btn"
              onClick={() => fileInputRef.current?.click()}
              className="h-8 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 bg-slate-900/[0.045] hover:bg-slate-900/[0.1] border border-slate-900/[0.1] text-slate-700 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/[0.12] dark:text-slate-200 cursor-pointer"
              title="استيراد ملف كابلاج JSON (v1 أو v2)"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>استيراد</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJson}
              className="hidden"
            />

            {/* Local Dated Snapshots Popover */}
            <div className="relative">
              <button
                type="button"
                data-testid="ws-snapshots-btn"
                onClick={() => setSnapshotsOpen((v) => !v)}
                aria-expanded={snapshotsOpen}
                className={`h-8 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
                  snapshotsOpen
                    ? 'bg-sky-500/15 border-sky-500/40 text-sky-800 dark:text-sky-200'
                    : 'bg-slate-900/[0.045] hover:bg-slate-900/[0.1] border-slate-900/[0.1] text-slate-700 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/[0.12] dark:text-slate-200'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>النسخ ({snapshots.length})</span>
              </button>

              {snapshotsOpen && (
                <div
                  role="dialog"
                  aria-label="النسخ المحلية المؤرّخة"
                  data-testid="ws-snapshots-popover"
                  className="absolute top-[calc(100%+8px)] left-0 w-[300px] max-w-[calc(100vw-32px)] oneui-floating-drawer rounded-2xl p-3 z-40 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      نسخ محلية مؤرّخة (Snapshots)
                    </h4>
                    <button
                      type="button"
                      onClick={() => setSnapshotsOpen(false)}
                      aria-label="إغلاق نافذة النسخ"
                      className="text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      data-testid="ws-snapshot-label-input"
                      value={snapshotLabel}
                      onChange={(e) => setSnapshotLabel(e.target.value)}
                      placeholder="اسم النسخة (مثلاً: بعد فحص K1-K6)"
                      className="flex-1 h-8 px-2.5 rounded-lg bg-white dark:bg-[#0d1420] border border-slate-900/[0.12] dark:border-white/[0.12] text-xs text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      data-testid="ws-save-snapshot-btn"
                      onClick={handleSaveSnapshot}
                      className="h-8 px-3 rounded-lg oneui-primary-cta text-xs font-bold cursor-pointer shrink-0"
                    >
                      حفظ
                    </button>
                  </div>

                  {snapshots.length === 0 ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center py-2">
                      لا توجد نسخ محفوظة بعد.
                    </p>
                  ) : (
                    <div className="max-h-[180px] overflow-y-auto tech-scroll divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
                      {snapshots.map((snap) => (
                        <div
                          key={snap.id}
                          className="py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {snap.label}
                            </div>
                            <div
                              className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400"
                              dir="ltr"
                            >
                              {snap.savedAt.slice(0, 16).replace('T', ' ')} · {snap.linkCount} links
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleRestoreSnapshot(snap)}
                              title="استرجاع هذه النسخة"
                              aria-label={`استرجاع النسخة ${snap.label}`}
                              className="p-1.5 rounded-lg text-sky-700 hover:bg-sky-500/12 dark:text-sky-300 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSnapshot(snap.id)}
                              title="حذف هذه النسخة"
                              aria-label={`حذف النسخة ${snap.label}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              data-testid="ws-fullscreen-table-btn"
              onClick={onToggleFullscreenTable}
              aria-pressed={fullscreenTable}
              title={fullscreenTable ? 'العودة لتقسيم 3D + الجدول' : 'ملء الشاشة للجدول'}
              className="h-8 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 bg-slate-900/[0.045] hover:bg-slate-900/[0.1] border border-slate-900/[0.1] text-slate-700 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] dark:border-white/[0.12] dark:text-slate-200 cursor-pointer"
            >
              {fullscreenTable ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {fullscreenTable ? 'إظهار 3D' : 'توسيع الجدول'}
              </span>
            </button>
          </div>
        </div>

        {/* Unboxed Tabular Live Counters Strip (Zero-Pill Discipline) + Policy Controls */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.06] text-[11.5px]">
          <div
            data-testid="cabling-live-counters"
            className="flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono tabular-nums"
          >
            <span className="text-slate-700 dark:text-slate-200">
              <span className="font-sans text-slate-500 dark:text-slate-400 ml-1">الإجمالي:</span>
              <strong data-testid="counter-total">{counters.total}</strong>
            </span>
            <span className="text-emerald-700 dark:text-emerald-300">
              <span className="font-sans text-slate-500 dark:text-slate-400 ml-1">موثّق:</span>
              <strong data-testid="counter-verified">{counters.verified}</strong>
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => handleFilterVoltage('24V_DC')}
              className={`cursor-pointer transition-colors ${
                filters.voltage === '24V_DC'
                  ? 'text-amber-700 dark:text-amber-300 underline font-bold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-300'
              }`}
              dir="ltr"
            >
              24V DC: <strong data-testid="counter-24v">{counters.byVoltage['24V_DC']}</strong>
            </button>
            <button
              type="button"
              onClick={() => handleFilterVoltage('220V_AC')}
              className={`cursor-pointer transition-colors ${
                filters.voltage === '220V_AC'
                  ? 'text-rose-700 dark:text-rose-300 underline font-bold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300'
              }`}
              dir="ltr"
            >
              220V AC: <strong data-testid="counter-220v">{counters.byVoltage['220V_AC']}</strong>
            </button>
            <button
              type="button"
              onClick={() => handleFilterVoltage('380V_AC')}
              className={`cursor-pointer transition-colors ${
                filters.voltage === '380V_AC'
                  ? 'text-orange-700 dark:text-orange-300 underline font-bold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-orange-700 dark:hover:text-orange-300'
              }`}
              dir="ltr"
            >
              380V AC: <strong data-testid="counter-380v">{counters.byVoltage['380V_AC']}</strong>
            </button>
            <span className="text-purple-700 dark:text-purple-300" dir="ltr">
              Analog/TC/CAN: <strong>{analogTcCanCount}</strong>
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
            <span className="text-slate-600 dark:text-slate-400">
              <span className="font-sans ml-1">خزانة:</span>
              <strong>{counters.cabinetInternal}</strong>
              <span className="mx-1.5">·</span>
              <span className="font-sans ml-1">ميدان:</span>
              <strong>{counters.machineField}</strong>
              <span className="mx-1.5">·</span>
              <span className="font-sans ml-1 text-violet-700 dark:text-violet-300">عقد:</span>
              <strong
                data-testid="counter-nodes"
                className="text-violet-700 dark:text-violet-300"
              >
                {counters.nodesCount}
              </strong>
            </span>
          </div>

          {/* Document Policy Switches + Clear All */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                data-testid="policy-hide-ref-checkbox"
                checked={cablingDoc.policy.hideReferenceWhenCustomActive}
                onChange={(e) =>
                  updateDocument((cur) => ({
                    ...cur,
                    policy: {
                      ...cur.policy,
                      hideReferenceWhenCustomActive: e.target.checked,
                    },
                  }))
                }
                className="accent-sky-600 w-3.5 h-3.5 rounded"
              />
              <span>إخفاء المرجع تلقائياً عند التفعيل</span>
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                data-testid="policy-verified-sim-checkbox"
                checked={cablingDoc.policy.requireVerificationForSimulation}
                onChange={(e) =>
                  updateDocument((cur) => ({
                    ...cur,
                    policy: {
                      ...cur.policy,
                      requireVerificationForSimulation: e.target.checked,
                    },
                  }))
                }
                className="accent-emerald-600 w-3.5 h-3.5 rounded"
              />
              <span>المحاكاة للموثّق فقط</span>
            </label>

            {cablingDoc.links.length > 0 &&
              (confirmClearAll ? (
                <span className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onDocumentChange(createEmptyCablingDocument());
                      setConfirmClearAll(false);
                      showToast('ok', 'تم مسح جميع الروابط المخصصة.');
                    }}
                    className="text-rose-700 dark:text-rose-300 font-bold underline cursor-pointer"
                  >
                    تأكيد المسح
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                  >
                    إلغاء
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                >
                  تفريغ الجدول
                </button>
              ))}
          </div>
        </div>

        {/* Status Toast Feedback */}
        {statusMessage && (
          <div
            role="status"
            className={`px-3 py-1.5 rounded-xl text-xs flex items-center justify-between gap-2 ${
              statusMessage.tone === 'ok'
                ? 'bg-emerald-500/12 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-500/12 border border-rose-500/30 text-rose-800 dark:text-rose-200'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {statusMessage.tone === 'ok' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              aria-label="إغلاق الرسالة"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Active Tab Content */}
      <div className="flex-1 min-h-0 p-3.5 overflow-hidden">
        {activeTab === 'SPREADSHEET' ? (
          <CablingSpreadsheetTab
            document={cablingDoc}
            catalog={catalog}
            filters={filters}
            onFiltersChange={(patch) =>
              setFilters((prev) => ({ ...prev, ...patch }))
            }
            onAddLink={handleAddLink}
            onUpdateLink={handleUpdateLink}
            onDeleteLink={handleDeleteLink}
            onFocusWireIn3D={onFocusWireIn3D}
            pickSlotMode={pickSlotMode}
            onPickSlotModeChange={onPickSlotModeChange}
            pickedPinRequest={pickedPinRequest}
            onStatusMessage={showToast}
          />
        ) : activeTab === 'COMPONENT' ? (
          <CablingComponentCentricTab
            document={cablingDoc}
            catalog={catalog}
            jumpTarget={componentJumpTarget}
            onAddLink={handleAddLink}
            onUpdateLink={handleUpdateLink}
            onDeleteLink={handleDeleteLink}
            onCreateNodeWithBranch={handleCreateNodeWithBranch}
            onPromotePinToNode={handlePromotePinToNode}
            onFocusWireIn3D={onFocusWireIn3D}
            onFocusComponent={onFocusComponent}
            onFocusNodeIn3D={onFocusNodeIn3D}
            onStatusMessage={showToast}
          />
        ) : (
          <CablingPickAuditTab
            audit={audit}
            pickSlotMode={pickSlotMode}
            onPickSlotModeChange={onPickSlotModeChange}
            onFocusPreset={onFocusPreset}
            onFocusComponent={onFocusComponent}
            onFocusNodeIn3D={onFocusNodeIn3D}
            onUpdateNode={handleUpdateNode}
            onDissolveNode={handleDissolveNode}
            onJumpToComponentPin={handleJumpToComponentPin}
            onJumpToSpreadsheet={() => setActiveTab('SPREADSHEET')}
          />
        )}
      </div>

      {/* Subtle Document Metadata Footer */}
      <div className="px-4 py-2 border-t border-slate-900/[0.07] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0 bg-slate-50/60 dark:bg-black/20">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono" dir="ltr">
            {cablingDoc.machine} · {cablingDoc.controller} · v{cablingDoc.version}
          </span>
          <label className="inline-flex items-center gap-1">
            <span>الفني:</span>
            <input
              type="text"
              value={cablingDoc.author}
              onChange={(e) =>
                updateDocument((cur) => ({
                  ...cur,
                  author: e.target.value.slice(0, 60),
                }))
              }
              placeholder="اسم المسؤول..."
              className="w-28 h-6 px-1.5 rounded bg-transparent hover:bg-slate-900/[0.05] focus:bg-white dark:focus:bg-[#0d1420] border border-transparent hover:border-slate-900/[0.1] focus:border-sky-500 text-[11px] text-slate-800 dark:text-slate-200"
            />
          </label>
        </div>
        <span className="font-mono tabular-nums" dir="ltr">
          Updated {cablingDoc.updatedAt} · Ref Layer:{' '}
          {showReferenceCabling && !effectiveShowReferenceCabling
            ? 'AUTO-HIDDEN'
            : effectiveShowReferenceCabling
              ? 'ON'
              : 'OFF'}
        </span>
      </div>
    </section>
  );
};
