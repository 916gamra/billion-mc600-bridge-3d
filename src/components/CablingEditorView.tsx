import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  Info,
  Layers,
  Maximize2,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CABLING_DOMAIN_LABELS_AR,
  CablingDocument,
  CablingDomain,
  CablingLink,
  CablingLinkDraft,
  CablingSignalRole,
  CablingVoltageClass,
  EditableComponentDescriptor,
  EditablePinDescriptor,
  PIN_GROUP_LABELS_AR,
  PinGroupCategory,
  SIGNAL_ROLE_LABELS_AR,
  VOLTAGE_CLASS_LABELS_AR,
  WIRE_COLOR_SWATCHES,
  createCablingLink,
  createEmptyCablingDocument,
  findEditablePin,
  formatCablingExportFilename,
  getEditableCablingCatalog,
  nextLinkId,
  parseAndValidateCablingDocument,
  serializeCablingDocument,
  suggestSignalRole,
  suggestVoltageClass,
  validateCablingLink,
} from '../data/cablingDocument';

export type CablingPickSlot = 'from' | 'to' | null;

interface CablingEditorViewProps {
  document: CablingDocument;
  onDocumentChange: (nextDoc: CablingDocument) => void;
  showReferenceCabling: boolean;
  onToggleReferenceCabling: () => void;
  pickSlotMode: CablingPickSlot;
  onPickSlotModeChange: (slot: CablingPickSlot) => void;
  pickedPinRequest: {
    slot: 'from' | 'to';
    componentId: string;
    pinId: string;
    nonce: number;
  } | null;
  onInspectCustomWire: (wireId: string) => void;
  onFocusRelays: () => void;
  onOpenFullWorkspace?: () => void;
}

type TableFilter = 'ALL' | 'CABINET_INTERNAL' | 'MACHINE_FIELD' | 'VERIFIED';

const PIN_GROUP_ORDER: readonly PinGroupCategory[] = [
  'POWER_24V',
  'RELAY_COIL',
  'RELAY_CONTACT',
  'OUTPUT_Y',
  'INPUT_X',
  'ANALOG_RULER',
  'THERMOCOUPLE',
  'COMM_BUS',
  'POWER_AC',
];

function groupPinsByCategory(
  pins: readonly EditablePinDescriptor[],
): { group: PinGroupCategory; label: string; pins: EditablePinDescriptor[] }[] {
  const byGroup = new Map<PinGroupCategory, EditablePinDescriptor[]>();
  for (const pin of pins) {
    const bucket = byGroup.get(pin.group);
    if (bucket) {
      bucket.push(pin);
    } else {
      byGroup.set(pin.group, [pin]);
    }
  }
  const result: {
    group: PinGroupCategory;
    label: string;
    pins: EditablePinDescriptor[];
  }[] = [];
  for (const g of PIN_GROUP_ORDER) {
    const list = byGroup.get(g);
    if (list && list.length > 0) {
      result.push({ group: g, label: PIN_GROUP_LABELS_AR[g], pins: list });
    }
  }
  return result;
}

export const CablingEditorView: React.FC<CablingEditorViewProps> = ({
  document: cablingDoc,
  onDocumentChange,
  showReferenceCabling,
  onToggleReferenceCabling,
  pickSlotMode,
  onPickSlotModeChange,
  pickedPinRequest,
  onInspectCustomWire,
  onFocusRelays,
  onOpenFullWorkspace,
}) => {
  const catalog = useMemo(() => getEditableCablingCatalog(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [domain, setDomain] = useState<CablingDomain>('CABINET_INTERNAL');
  const [fromCompId, setFromCompId] = useState<string>('lrs350_24');
  const [fromPinId, setFromPinId] = useState<string>('lrs_vpos_1');
  const [toCompId, setToCompId] = useState<string>('relays_k_bank');
  const [toPinId, setToPinId] = useState<string>('k1_a1');
  const [voltageClass, setVoltageClass] = useState<CablingVoltageClass>('24V_DC');
  const [signalRole, setSignalRole] = useState<CablingSignalRole>('RELAY_COIL');
  const [wireColor, setWireColor] = useState<string>('#facc15');
  const [note, setNote] = useState<string>('');
  const [verified, setVerified] = useState<boolean>(false);
  const [active, setActive] = useState<boolean>(true);
  const [tableFilter, setTableFilter] = useState<TableFilter>('ALL');
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const domainComponents = useMemo<EditableComponentDescriptor[]>(() => {
    return catalog.filter((c) => c.domains.includes(domain));
  }, [catalog, domain]);

  const fromComp = useMemo(
    () =>
      domainComponents.find((c) => c.id === fromCompId) ??
      catalog.find((c) => c.id === fromCompId) ??
      domainComponents[0],
    [catalog, domainComponents, fromCompId],
  );

  const toComp = useMemo(
    () =>
      domainComponents.find((c) => c.id === toCompId) ??
      catalog.find((c) => c.id === toCompId) ??
      domainComponents[Math.min(1, domainComponents.length - 1)],
    [catalog, domainComponents, toCompId],
  );

  const fromPinMeta = useMemo(
    () =>
      fromComp?.pins.find((p) => p.pinId === fromPinId) ?? fromComp?.pins[0],
    [fromComp, fromPinId],
  );

  const toPinMeta = useMemo(
    () => toComp?.pins.find((p) => p.pinId === toPinId) ?? toComp?.pins[0],
    [toComp, toPinId],
  );

  const fromPinGroups = useMemo(
    () => groupPinsByCategory(fromComp?.pins ?? []),
    [fromComp],
  );
  const toPinGroups = useMemo(
    () => groupPinsByCategory(toComp?.pins ?? []),
    [toComp],
  );

  // Sync pin selection when a 3D pin is picked directly from the Armoire canvas
  useEffect(() => {
    if (!pickedPinRequest) return;
    const pickedMeta = findEditablePin(
      pickedPinRequest.componentId,
      pickedPinRequest.pinId,
    );
    if (!pickedMeta) return;

    const compEntry = catalog.find((c) => c.id === pickedPinRequest.componentId);
    if (compEntry && !compEntry.domains.includes(domain)) {
      setDomain(compEntry.domains[0] ?? 'CABINET_INTERNAL');
    }

    if (pickedPinRequest.slot === 'from') {
      setFromCompId(pickedPinRequest.componentId);
      setFromPinId(pickedPinRequest.pinId);
      const nextVoltage = suggestVoltageClass(pickedMeta, toPinMeta);
      setVoltageClass(nextVoltage);
      setSignalRole(suggestSignalRole(pickedMeta, toPinMeta));
      setStatusBanner({
        tone: 'ok',
        text: `تم التقاط المصدر من 3D: ${pickedMeta.componentName} (${pickedMeta.code})`,
      });
    } else {
      setToCompId(pickedPinRequest.componentId);
      setToPinId(pickedPinRequest.pinId);
      const nextVoltage = suggestVoltageClass(fromPinMeta, pickedMeta);
      setVoltageClass(nextVoltage);
      setSignalRole(suggestSignalRole(fromPinMeta, pickedMeta));
      setStatusBanner({
        tone: 'ok',
        text: `تم التقاط الوجهة من 3D: ${pickedMeta.componentName} (${pickedMeta.code})`,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedPinRequest?.nonce]);

  const handleDomainSwitch = (nextDomain: CablingDomain) => {
    setDomain(nextDomain);
    const list = catalog.filter((c) => c.domains.includes(nextDomain));
    if (nextDomain === 'MACHINE_FIELD') {
      const xv = list.find((c) => c.id === 'machine_xv_sensors');
      const plc = list.find((c) => c.id === 'mc600am');
      if (xv && plc) {
        setFromCompId(xv.id);
        setFromPinId(xv.pins[0]?.pinId ?? '');
        setToCompId(plc.id);
        const firstX = plc.pins.find((p) => p.group === 'INPUT_X') ?? plc.pins[0];
        setToPinId(firstX?.pinId ?? '');
        setVoltageClass('24V_DC');
        setSignalRole('SENSOR_X');
        setWireColor('#38bdf8');
      }
    } else {
      setFromCompId('lrs350_24');
      setFromPinId('lrs_vpos_1');
      setToCompId('relays_k_bank');
      setToPinId('k1_a1');
      setVoltageClass('24V_DC');
      setSignalRole('RELAY_COIL');
      setWireColor('#facc15');
    }
  };

  const applySmartDefaults = (
    nextFrom: EditablePinDescriptor | undefined,
    nextTo: EditablePinDescriptor | undefined,
  ) => {
    setVoltageClass(suggestVoltageClass(nextFrom, nextTo));
    setSignalRole(suggestSignalRole(nextFrom, nextTo));
  };

  const handleFromCompChange = (nextCompId: string) => {
    setFromCompId(nextCompId);
    const comp = catalog.find((c) => c.id === nextCompId);
    const firstPin = comp?.pins[0];
    if (firstPin) {
      setFromPinId(firstPin.pinId);
      applySmartDefaults(firstPin, toPinMeta);
    }
  };

  const handleFromPinChange = (nextPinId: string) => {
    setFromPinId(nextPinId);
    const pin = fromComp?.pins.find((p) => p.pinId === nextPinId);
    applySmartDefaults(pin, toPinMeta);
  };

  const handleToCompChange = (nextCompId: string) => {
    setToCompId(nextCompId);
    const comp = catalog.find((c) => c.id === nextCompId);
    const firstPin = comp?.pins[0];
    if (firstPin) {
      setToPinId(firstPin.pinId);
      applySmartDefaults(fromPinMeta, firstPin);
    }
  };

  const handleToPinChange = (nextPinId: string) => {
    setToPinId(nextPinId);
    const pin = toComp?.pins.find((p) => p.pinId === nextPinId);
    applySmartDefaults(fromPinMeta, pin);
  };

  const draftLink: CablingLinkDraft | null = useMemo(() => {
    if (!fromPinMeta || !toPinMeta) return null;
    return {
      domain,
      voltageClass,
      from: {
        component: fromPinMeta.componentId,
        pin: fromPinMeta.pinId,
        direction: fromPinMeta.direction,
      },
      to: {
        component: toPinMeta.componentId,
        pin: toPinMeta.pinId,
        direction: toPinMeta.direction,
      },
      signalRole,
      wireColor,
      note: note.trim(),
      verified,
      active,
    };
  }, [
    domain,
    voltageClass,
    fromPinMeta,
    toPinMeta,
    signalRole,
    wireColor,
    note,
    verified,
    active,
  ]);

  const validation = useMemo(() => {
    if (!draftLink) {
      return { valid: false, isMultiDrop: false, issues: [] };
    }
    return validateCablingLink(draftLink, cablingDoc.links);
  }, [draftLink, cablingDoc.links]);

  const handleAddLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftLink || !validation.valid) return;
    const nextLink: CablingLink = createCablingLink(draftLink, cablingDoc.links);
    const today = new Date().toISOString().slice(0, 10);
    onDocumentChange({
      ...cablingDoc,
      updatedAt: today,
      links: [...cablingDoc.links, nextLink],
    });
    setNote('');
    onPickSlotModeChange(null);
    setStatusBanner({
      tone: 'ok',
      text: `تمت إضافة الرابط ${nextLink.linkId} وحفظه تلقائياً في المستند.`,
    });
  };

  const handleToggleLinkField = (
    linkId: string,
    field: 'verified' | 'active',
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    onDocumentChange({
      ...cablingDoc,
      updatedAt: today,
      links: cablingDoc.links.map((l) =>
        l.linkId === linkId ? { ...l, [field]: !l[field] } : l,
      ),
    });
  };

  const handleDeleteLink = (linkId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    onDocumentChange({
      ...cablingDoc,
      updatedAt: today,
      links: cablingDoc.links.filter((l) => l.linkId !== linkId),
    });
  };

  const handleExportJson = () => {
    const json = serializeCablingDocument(cablingDoc);
    const filename = formatCablingExportFilename();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = filename;
    window.document.body.appendChild(a);
    a.click();
    window.document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusBanner({
      tone: 'ok',
      text: `تم تصدير ملف ${filename} (${cablingDoc.links.length} رابط).`,
    });
  };

  const handleImportJsonFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = parseAndValidateCablingDocument(raw);
      if (!parsed.ok) {
        setStatusBanner({ tone: 'error', text: parsed.errorAr });
        return;
      }
      onDocumentChange(parsed.document);
      setStatusBanner({
        tone: 'ok',
        text: `تم استيراد ${parsed.document.links.length} رابط بنجاح بعد اجتياز التحقق الكهربائي.`,
      });
    } catch {
      setStatusBanner({
        tone: 'error',
        text: 'تعذّرت قراءة ملف JSON المختار.',
      });
    }
  };

  const handleClearAll = () => {
    onDocumentChange(createEmptyCablingDocument());
    setConfirmClear(false);
    setStatusBanner({
      tone: 'ok',
      text: 'تم تفريغ جدول الكابلاج المخصص مع الإبقاء على طبقة المرجع الأولي سليمة.',
    });
  };

  const applyRelayPresetDraft = (kind: 'PLUS24_K1_A1' | 'EK_T00_K1_A2') => {
    setDomain('CABINET_INTERNAL');
    if (kind === 'PLUS24_K1_A1') {
      setFromCompId('lrs350_24');
      setFromPinId('lrs_vpos_1');
      setToCompId('relays_k_bank');
      setToPinId('k1_a1');
      setVoltageClass('24V_DC');
      setSignalRole('RELAY_COIL');
      setWireColor('#facc15');
      setNote('تغذية +24V DC مشترك لملف الريليه K1-A1');
    } else {
      setFromCompId('ek112t');
      setFromPinId('ek_tbus');
      setToCompId('relays_k_bank');
      setToPinId('k1_a2');
      setVoltageClass('24V_DC');
      setSignalRole('RELAY_COIL');
      setWireColor('#94a3b8');
      setNote('مخرج EK112T السالب (Sink) نحو ملف الريليه K1-A2');
    }
  };

  const activeCount = cablingDoc.links.filter((l) => l.active).length;
  const verifiedCount = cablingDoc.links.filter((l) => l.verified).length;

  const filteredLinks = useMemo(() => {
    return cablingDoc.links.filter((l) => {
      if (tableFilter === 'CABINET_INTERNAL') return l.domain === 'CABINET_INTERNAL';
      if (tableFilter === 'MACHINE_FIELD') return l.domain === 'MACHINE_FIELD';
      if (tableFilter === 'VERIFIED') return l.verified;
      return true;
    });
  }, [cablingDoc.links, tableFilter]);

  return (
    <div data-testid="cabling-editor-view" className="space-y-3.5">
      {onOpenFullWorkspace && (
        <button
          type="button"
          data-testid="open-full-cabling-workspace-btn"
          onClick={onOpenFullWorkspace}
          className="w-full py-2.5 px-3.5 rounded-2xl oneui-primary-cta inline-flex items-center justify-center gap-2 text-xs font-bold cursor-pointer active:scale-[0.99] transition-transform"
        >
          <Maximize2 className="w-3.5 h-3.5 shrink-0" />
          <span>فتح مساحة عمل «محرر الكابلاج» الكاملة (جدول + مكوّنات + تدقيق)</span>
        </button>
      )}
      {/* Compact Telemetry & Reference Layer Switch */}
      <div className="grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-xl p-2 bg-white/85 border border-slate-900/[0.09] dark:bg-[#141d2a] dark:border-slate-800">
          <div className="text-[10px] text-slate-500 dark:text-slate-400">روابط مخصصة</div>
          <div
            data-testid="cabling-total-count"
            className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums"
          >
            {cablingDoc.links.length}
          </div>
        </div>
        <div className="rounded-xl p-2 bg-white/85 border border-slate-900/[0.09] dark:bg-[#141d2a] dark:border-slate-800">
          <div className="text-[10px] text-slate-500 dark:text-slate-400">نشط على 3D</div>
          <div className="font-mono text-sm font-bold text-sky-700 dark:text-sky-300 tabular-nums">
            {activeCount}
          </div>
        </div>
        <div className="rounded-xl p-2 bg-white/85 border border-slate-900/[0.09] dark:bg-[#141d2a] dark:border-slate-800">
          <div className="text-[10px] text-slate-500 dark:text-slate-400">موثّق ميدانياً</div>
          <div className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {verifiedCount}
          </div>
        </div>
      </div>

      {/* Reference Cabling Toggle + Relays Quick Focus */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          data-testid="cabling-toggle-reference"
          onClick={onToggleReferenceCabling}
          aria-pressed={showReferenceCabling}
          className={`flex-1 h-8 px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
            showReferenceCabling
              ? 'bg-sky-500/12 border-sky-500/35 text-sky-900 dark:bg-sky-500/18 dark:border-sky-400/40 dark:text-sky-200'
              : 'bg-white/85 border-slate-900/12 text-slate-700 dark:bg-[#141d2a] dark:border-slate-700 dark:text-slate-300'
          }`}
        >
          {showReferenceCabling ? (
            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>
            {showReferenceCabling
              ? 'المرجع الأولي ظاهر (89)'
              : 'المرجع الأولي مخفي'}
          </span>
        </button>

        <button
          type="button"
          onClick={onFocusRelays}
          className="h-8 px-2.5 rounded-xl bg-amber-500/14 hover:bg-amber-500/22 border border-amber-500/35 text-amber-900 dark:text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>ريليهات K1–K6</span>
        </button>
      </div>

      {/* JSON Export / Import Toolbar */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          data-testid="cabling-export-json-btn"
          onClick={handleExportJson}
          className="flex-1 h-8 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>تصدير JSON</span>
        </button>

        <button
          type="button"
          data-testid="cabling-import-json-btn"
          onClick={() => fileInputRef.current?.click()}
          className="flex-1 h-8 px-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-900/12 text-slate-800 dark:bg-[#16202e] dark:hover:bg-[#1f2d42] dark:border-slate-700 dark:text-slate-200 font-semibold text-[11px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>استيراد JSON</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          aria-label="استيراد ملف كابلاج JSON"
          onChange={handleImportJsonFile}
          className="hidden"
        />

        {cablingDoc.links.length > 0 &&
          (confirmClear ? (
            <button
              type="button"
              onClick={handleClearAll}
              className="h-8 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            >
              تأكيد المسح
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              aria-label="تفريغ كل الروابط المخصصة"
              title="تفريغ كل الروابط المخصصة"
              className="h-8 px-2.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-900/12 text-rose-700 dark:bg-[#16202e] dark:hover:bg-rose-950/40 dark:border-slate-700 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ))}
      </div>

      {statusBanner && (
        <div
          data-testid="cabling-status-banner"
          className={`p-2.5 rounded-xl text-[11px] leading-snug border flex items-start gap-2 ${
            statusBanner.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-500/35 text-emerald-900 dark:bg-emerald-950/35 dark:border-emerald-500/40 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-500/40 text-rose-900 dark:bg-rose-950/40 dark:border-rose-500/45 dark:text-rose-200'
          }`}
        >
          {statusBanner.tone === 'ok' ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span className="flex-1">{statusBanner.text}</span>
        </div>
      )}

      {/* Link Builder Form */}
      <form
        onSubmit={handleAddLink}
        className="p-3 rounded-2xl bg-white/90 border border-slate-900/[0.1] dark:bg-[#121a26] dark:border-slate-800 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
            إنشاء رابط كابلاج جديد
          </span>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-900/[0.06] text-slate-600 dark:bg-slate-800 dark:text-slate-300" dir="ltr">
            {nextLinkId(cablingDoc.links)}
          </span>
        </div>

        {/* Strict Domain Selector */}
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/[0.05] border border-slate-900/10 dark:bg-[#0b1017] dark:border-slate-800"
          role="group"
          aria-label="نطاق الكابلاج"
        >
          {(
            ['CABINET_INTERNAL', 'MACHINE_FIELD'] as CablingDomain[]
          ).map((d) => (
            <button
              key={d}
              type="button"
              data-testid={`cabling-domain-${d.toLowerCase()}`}
              onClick={() => handleDomainSwitch(d)}
              className={`py-1.5 px-2 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                domain === d
                  ? 'bg-amber-500/18 text-amber-950 border border-amber-500/45 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-400/45'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 border border-transparent'
              }`}
            >
              {CABLING_DOMAIN_LABELS_AR[d]}
            </button>
          ))}
        </div>

        {/* 3D Interactive Pin Pick Mode Controls */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="cabling-pick-from-3d"
            onClick={() =>
              onPickSlotModeChange(pickSlotMode === 'from' ? null : 'from')
            }
            aria-pressed={pickSlotMode === 'from'}
            className={`h-7 px-2 rounded-lg border text-[10.5px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              pickSlotMode === 'from'
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-900/[0.04] hover:bg-slate-900/[0.08] border-slate-900/10 text-slate-700 dark:bg-[#172130] dark:hover:bg-[#1e2c40] dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <Crosshair className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>التقاط المصدر من 3D</span>
          </button>
          <button
            type="button"
            data-testid="cabling-pick-to-3d"
            onClick={() =>
              onPickSlotModeChange(pickSlotMode === 'to' ? null : 'to')
            }
            aria-pressed={pickSlotMode === 'to'}
            className={`h-7 px-2 rounded-lg border text-[10.5px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              pickSlotMode === 'to'
                ? 'bg-sky-500 text-slate-950 border-sky-400'
                : 'bg-slate-900/[0.04] hover:bg-slate-900/[0.08] border-slate-900/10 text-slate-700 dark:bg-[#172130] dark:hover:bg-[#1e2c40] dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <Crosshair className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>التقاط الوجهة من 3D</span>
          </button>
        </div>

        {pickSlotMode && (
          <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/12 border border-amber-500/40 text-[10.5px] text-amber-900 dark:text-amber-200">
            انقر الآن على أي مسمار/طرف في المشهد ثلاثي الأبعاد لتعيينه كـ{' '}
            <strong>{pickSlotMode === 'from' ? 'المصدر (From)' : 'الوجهة (To)'}</strong>.
          </div>
        )}

        {/* Source (From) Picker */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label
              htmlFor="cabling-from-comp"
              className="font-semibold text-slate-700 dark:text-slate-300"
            >
              المصدر (From)
            </label>
            {fromPinMeta && (
              <span className="font-mono text-[10px] text-amber-700 dark:text-amber-300" dir="ltr">
                {fromPinMeta.direction} · {fromPinMeta.allowedVoltages.join('/')}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <select
              id="cabling-from-comp"
              data-testid="cabling-from-comp"
              aria-label="مكوّن المصدر"
              value={fromComp?.id ?? ''}
              onChange={(e) => handleFromCompChange(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-900/14 text-xs text-slate-900 focus:outline-none focus:border-amber-500 dark:bg-[#0c121b] dark:border-slate-700 dark:text-slate-100"
            >
              {domainComponents.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortLabel} ({c.pins.length})
                </option>
              ))}
            </select>
            <select
              data-testid="cabling-from-pin"
              aria-label="طرف المصدر"
              value={fromPinMeta?.pinId ?? ''}
              onChange={(e) => handleFromPinChange(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-900/14 text-xs text-slate-900 focus:outline-none focus:border-amber-500 dark:bg-[#0c121b] dark:border-slate-700 dark:text-slate-100"
            >
              {fromPinGroups.map((grp) => (
                <optgroup key={grp.group} label={grp.label}>
                  {grp.pins.map((p) => (
                    <option key={p.pinId} value={p.pinId}>
                      {p.code} — {p.arabicFunction}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        {/* Target (To) Picker */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <label
              htmlFor="cabling-to-comp"
              className="font-semibold text-slate-700 dark:text-slate-300"
            >
              الوجهة (To)
            </label>
            {toPinMeta && (
              <span className="font-mono text-[10px] text-sky-700 dark:text-sky-300" dir="ltr">
                {toPinMeta.direction} · {toPinMeta.allowedVoltages.join('/')}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <select
              id="cabling-to-comp"
              data-testid="cabling-to-comp"
              aria-label="مكوّن الوجهة"
              value={toComp?.id ?? ''}
              onChange={(e) => handleToCompChange(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-900/14 text-xs text-slate-900 focus:outline-none focus:border-sky-500 dark:bg-[#0c121b] dark:border-slate-700 dark:text-slate-100"
            >
              {domainComponents.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortLabel} ({c.pins.length})
                </option>
              ))}
            </select>
            <select
              data-testid="cabling-to-pin"
              aria-label="طرف الوجهة"
              value={toPinMeta?.pinId ?? ''}
              onChange={(e) => handleToPinChange(e.target.value)}
              className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-900/14 text-xs text-slate-900 focus:outline-none focus:border-sky-500 dark:bg-[#0c121b] dark:border-slate-700 dark:text-slate-100"
            >
              {toPinGroups.map((grp) => (
                <optgroup key={grp.group} label={grp.label}>
                  {grp.pins.map((p) => (
                    <option key={p.pinId} value={p.pinId}>
                      {p.code} — {p.arabicFunction}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        {/* Voltage Class & Signal Role */}
        <div className="grid grid-cols-2 gap-1.5">
          <div className="space-y-0.5">
            <label
              htmlFor="cabling-voltage-select"
              className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400"
            >
              فئة الجهد
            </label>
            <select
              id="cabling-voltage-select"
              data-testid="cabling-voltage-select"
              value={voltageClass}
              onChange={(e) =>
                setVoltageClass(e.target.value as CablingVoltageClass)
              }
              className="w-full h-8 px-2 rounded-lg bg-white border border-slate-900/14 text-[11px] text-slate-900 focus:outline-none focus:border-amber-500 dark:bg-[#0c121b] dark:border-slate-700 dark:text-slate-100"
            >
              {(Object.keys(VOLTAGE_CLASS_LABELS_AR) as CablingVoltageClass[]).map(
                (v) => (
                  <option key={v} value={v}>
                    {VOLTAGE_CLASS_LABELS_AR[v]}
                  </option>
                ),
              )}
            </select>
          </div>
          <div className="space-y-0.5">
            <label
              htmlFor="cabling-role-select"
              className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400"
            >
              دور الإشارة
            </label>
            <select
              id="cabling-role-select"
              data-testid="cabling-role-select"
              value={signalRole}
              onChange={(e) =>
                setSignalRole(e.target.value as CablingSignalRole)
              }
              className="w-full h-8 px-2 rounded-lg bg-white border border-slate-900/14 text-[11px] text-slate-900 focus:outline-none focus:border-amber-500 dark:bg-[#0c121b] dark:border-slate-700 dark:text-slate-100"
            >
              {(Object.keys(SIGNAL_ROLE_LABELS_AR) as CablingSignalRole[]).map(
                (r) => (
                  <option key={r} value={r}>
                    {SIGNAL_ROLE_LABELS_AR[r]}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>

        {/* Wire Color Swatches */}
        <div className="space-y-1">
          <div className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400">
            لون السلك
          </div>
          <div className="flex flex-wrap gap-1.5">
            {WIRE_COLOR_SWATCHES.map((sw) => (
              <button
                key={sw.hex}
                type="button"
                title={sw.labelAr}
                aria-label={sw.labelAr}
                aria-pressed={wireColor === sw.hex}
                onClick={() => setWireColor(sw.hex)}
                className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                  wireColor === sw.hex
                    ? 'scale-115 border-slate-950 dark:border-white ring-2 ring-amber-400/70'
                    : 'border-slate-900/20 dark:border-white/25 hover:scale-105'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
        </div>

        {/* Note & Flags */}
        <input
          type="text"
          data-testid="cabling-note-input"
          aria-label="ملاحظة ميدانية للرابط"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="ملاحظة ميدانية (مثلاً: سلك أزرق 0.75mm² عبر المجرى الأيسر)..."
          className="w-full h-8 px-2.5 rounded-lg bg-white border border-slate-900/14 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 dark:bg-[#0c121b] dark:border-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500"
        />

        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-300">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={verified}
              onChange={(e) => setVerified(e.target.checked)}
              className="rounded accent-emerald-600"
            />
            <span>موثّق من الخزانة</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="rounded accent-sky-600"
            />
            <span>إظهار السلك في 3D</span>
          </label>
        </div>

        {/* Real-time Electrical Validation Banner */}
        {validation.issues.length > 0 && (
          <div
            data-testid="cabling-validation-banner"
            className="space-y-1.5"
          >
            {validation.issues.map((issue, idx) => (
              <div
                key={`${issue.code}-${idx}`}
                data-severity={issue.severity}
                className={`p-2 rounded-lg text-[10.5px] leading-snug border flex items-start gap-1.5 ${
                  issue.severity === 'error'
                    ? 'bg-rose-50 border-rose-500/45 text-rose-900 dark:bg-rose-950/45 dark:border-rose-500/50 dark:text-rose-200'
                    : issue.severity === 'warning'
                      ? 'bg-amber-50 border-amber-500/45 text-amber-950 dark:bg-amber-950/40 dark:border-amber-500/45 dark:text-amber-200'
                      : 'bg-sky-50 border-sky-500/40 text-sky-900 dark:bg-sky-950/40 dark:border-sky-500/45 dark:text-sky-200'
                }`}
              >
                {issue.severity === 'error' ? (
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                ) : issue.severity === 'warning' ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{issue.messageAr}</span>
              </div>
            ))}
          </div>
        )}

        <button
          type="submit"
          data-testid="cabling-add-link-btn"
          disabled={!validation.valid}
          className={`w-full h-9 rounded-xl font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors ${
            validation.valid
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
              : 'bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed'
          }`}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>إضافة الرابط للكابلاج</span>
        </button>
      </form>

      {/* Links Table Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
            جدول روابط الكابلاج الميداني ({filteredLinks.length})
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-900/[0.05] border border-slate-900/10 dark:bg-[#0c1118] dark:border-slate-800">
          {(
            [
              { id: 'ALL', label: `الكل (${cablingDoc.links.length})` },
              {
                id: 'CABINET_INTERNAL',
                label: `خزانة (${cablingDoc.links.filter((l) => l.domain === 'CABINET_INTERNAL').length})`,
              },
              {
                id: 'MACHINE_FIELD',
                label: `ميدان (${cablingDoc.links.filter((l) => l.domain === 'MACHINE_FIELD').length})`,
              },
              { id: 'VERIFIED', label: `موثّق (${verifiedCount})` },
            ] as { id: TableFilter; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTableFilter(f.id)}
              className={`py-1 px-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                tableFilter === f.id
                  ? 'bg-sky-500/16 text-sky-950 border border-sky-500/40 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/40'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 border border-transparent'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filteredLinks.length === 0 ? (
          <div
            data-testid="cabling-empty-state"
            className="p-3.5 rounded-2xl bg-white/80 border border-slate-900/[0.09] dark:bg-[#141d2a] dark:border-slate-800 space-y-2.5 text-center"
          >
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              ريليهات <span className="font-mono font-bold" dir="ltr">K1–K6</span> مضافة في الخزانة بدون كابلاج أولي (0 سلك). ابدأ بتوصيل أطراف <span className="font-mono" dir="ltr">A1 / A2 / COM / NO / NC</span> حسب الواقع الفعلي في خزانتك.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => applyRelayPresetDraft('PLUS24_K1_A1')}
                className="px-2.5 py-1 rounded-lg bg-amber-500/14 hover:bg-amber-500/22 border border-amber-500/35 text-[10.5px] font-semibold text-amber-900 dark:text-amber-200 cursor-pointer"
              >
                تحضير: +24V → K1-A1
              </button>
              <button
                type="button"
                onClick={() => applyRelayPresetDraft('EK_T00_K1_A2')}
                className="px-2.5 py-1 rounded-lg bg-sky-500/14 hover:bg-sky-500/22 border border-sky-500/35 text-[10.5px] font-semibold text-sky-900 dark:text-sky-200 cursor-pointer"
              >
                تحضير: EK112T T00 → K1-A2
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            {filteredLinks.map((link) => {
              const fromMeta = findEditablePin(link.from.component, link.from.pin);
              const toMeta = findEditablePin(link.to.component, link.to.pin);
              const is3dRenderable =
                !fromMeta?.isVirtualMachineSensor && !toMeta?.isVirtualMachineSensor;
              const wireId = `custom_${link.linkId.toLowerCase()}`;

              return (
                <div
                  key={link.linkId}
                  data-testid={`cabling-link-row-${link.linkId}`}
                  className="p-2.5 rounded-xl bg-white/90 border border-slate-900/[0.09] dark:bg-[#141d2a] dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-xs shrink-0 border border-slate-900/20 dark:border-white/25"
                        style={{ backgroundColor: link.wireColor }}
                        aria-hidden="true"
                      />
                      <span
                        className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 shrink-0"
                        dir="ltr"
                      >
                        {link.linkId}
                      </span>
                      <span
                        className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-900/[0.06] text-slate-700 dark:bg-slate-800 dark:text-slate-300 shrink-0"
                        dir="ltr"
                      >
                        {link.voltageClass}
                      </span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold shrink-0 ${
                        link.domain === 'CABINET_INTERNAL'
                          ? 'bg-sky-500/12 text-sky-800 border border-sky-500/30 dark:bg-sky-500/18 dark:text-sky-300 dark:border-sky-400/30'
                          : 'bg-purple-500/12 text-purple-800 border border-purple-500/30 dark:bg-purple-500/18 dark:text-purple-200 dark:border-purple-400/30'
                      }`}
                    >
                      {link.domain === 'CABINET_INTERNAL' ? 'خزانة' : 'ميدان'}
                    </span>
                  </div>

                  <div
                    className="font-mono text-[10.5px] text-slate-800 dark:text-slate-200 truncate"
                    dir="ltr"
                  >
                    {fromMeta?.componentName ?? link.from.component} [{fromMeta?.code ?? link.from.pin}] →{' '}
                    {toMeta?.componentName ?? link.to.component} [{toMeta?.code ?? link.to.pin}]
                  </div>

                  {link.note && (
                    <div className="text-[10.5px] text-slate-600 dark:text-slate-400 leading-snug">
                      {link.note}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-900/[0.07] dark:border-slate-800/80">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleLinkField(link.linkId, 'verified')
                        }
                        aria-pressed={link.verified}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                          link.verified
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
                            : 'bg-slate-900/[0.04] border-slate-900/10 text-slate-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400'
                        }`}
                      >
                        {link.verified ? 'موثّق ✓' : 'غير موثّق'}
                      </button>

                      {is3dRenderable ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleLinkField(link.linkId, 'active')
                          }
                          aria-pressed={link.active}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                            link.active
                              ? 'bg-sky-500/15 border-sky-500/40 text-sky-800 dark:text-sky-200'
                              : 'bg-slate-900/[0.04] border-slate-900/10 text-slate-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400'
                          }`}
                        >
                          {link.active ? 'ظاهر 3D' : 'مخفي 3D'}
                        </button>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-900/[0.05] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          توثيق XV
                        </span>
                      )}

                      {is3dRenderable && link.active && (
                        <button
                          type="button"
                          onClick={() => onInspectCustomWire(wireId)}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold text-amber-700 hover:bg-amber-500/10 dark:text-amber-300 cursor-pointer"
                        >
                          فحص
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteLink(link.linkId)}
                      aria-label={`حذف الرابط ${link.linkId}`}
                      className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-500/10 dark:hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
