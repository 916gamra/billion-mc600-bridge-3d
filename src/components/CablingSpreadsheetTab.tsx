import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Crosshair,
  Eye,
  EyeOff,
  Info,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CONDUCTOR_SECTIONS,
  CablingDocument,
  CablingDomain,
  CablingLink,
  CablingSignalRole,
  CablingVoltageClass,
  ConductorSection,
  EditableComponentDescriptor,
  EditablePinDescriptor,
  JUNCTION_BOX_OPTIONS,
  JUNCTION_BOX_OPTIONS_FR,
  JunctionBoxTag,
  SIGNAL_ROLE_LABELS_AR,
  SIGNAL_ROLE_LABELS_FR,
  VOLTAGE_CLASS_DOT_COLORS,
  VOLTAGE_CLASS_LABELS_AR,
  VOLTAGE_CLASS_LABELS_FR,
  WIRE_COLOR_SWATCHES,
  WIRE_COLOR_SWATCHES_FR,
  createCablingLink,
  findEditablePin,
  getComponentShortLabelFr,
  groupEditablePins,
  suggestConductorSection,
  suggestSignalRole,
  suggestVoltageClass,
  suggestWireColor,
  validateCablingLink,
} from '../data/cablingDocument';
import { CablingLocale } from '../utils/cablingLocale';
import { CablingPickSlot } from './CablingEditorView';
import { OneUiSelect, type SelectOptionItem } from './OneUiSelect';

export interface SpreadsheetFilters {
  domain: 'ALL' | CablingDomain;
  voltage: 'ALL' | CablingVoltageClass;
  componentId: string;
  verified: 'ALL' | 'VERIFIED' | 'UNVERIFIED';
  search: string;
}

interface CablingSpreadsheetTabProps {
  locale: CablingLocale;
  document: CablingDocument;
  catalog: EditableComponentDescriptor[];
  filters: SpreadsheetFilters;
  onFiltersChange: (patch: Partial<SpreadsheetFilters>) => void;
  onAddLink: (link: CablingLink) => void;
  onUpdateLink: (linkId: string, updater: (link: CablingLink) => CablingLink) => void;
  onDeleteLink: (linkId: string) => void;
  onFocusWireIn3D: (link: CablingLink) => void;
  pickSlotMode: CablingPickSlot;
  onPickSlotModeChange: (slot: CablingPickSlot) => void;
  pickedPinRequest: {
    slot: 'from' | 'to';
    componentId: string;
    pinId: string;
    nonce: number;
  } | null;
  onStatusMessage: (tone: 'ok' | 'error', text: string) => void;
}

const QUICK_STARTER_PRESETS: readonly {
  id: string;
  label: string;
  domain: CablingDomain;
  fromComp: string;
  fromPin: string;
  toComp: string;
  toPin: string;
  voltage: CablingVoltageClass;
  role: CablingSignalRole;
  section: ConductorSection;
  color: string;
  tag: string;
  noteFr: string;
  noteAr: string;
}[] = [
  {
    id: 'k1_a1',
    label: '+24V → K1-A1',
    domain: 'CABINET_INTERNAL',
    fromComp: 'lrs350_24',
    fromPin: 'lrs_vpos_1',
    toComp: 'relays_k_bank',
    toPin: 'k1_a1',
    voltage: '24V_DC',
    role: 'RELAY_COIL',
    section: '0.75',
    color: '#facc15',
    tag: 'W-K1-A1',
    noteFr: 'Commun +24V DC bobine relais K1',
    noteAr: 'تغذية +24V DC مشتركة لملف الريليه K1',
  },
  {
    id: 'ek_k1_a2',
    label: 'EK112T → K1-A2',
    domain: 'CABINET_INTERNAL',
    fromComp: 'ek112t',
    fromPin: 'ek_tbus',
    toComp: 'relays_k_bank',
    toPin: 'k1_a2',
    voltage: '24V_DC',
    role: 'RELAY_COIL',
    section: '0.75',
    color: '#94a3b8',
    tag: 'W-K1-A2',
    noteFr: 'Commande Sink depuis EK112T vers K1-A2',
    noteAr: 'أمر سالب (Sink) من EK112T لتفعيل K1',
  },
  {
    id: 'k1_km1',
    label: 'K1 NO → KM1-A1 (220V)',
    domain: 'CABINET_INTERNAL',
    fromComp: 'relays_k_bank',
    fromPin: 'k1_14no',
    toComp: 'heater_contactors',
    toPin: 'km1_a1',
    voltage: '220V_AC',
    role: 'HEATER_CMD',
    section: '1.5',
    color: '#ef4444',
    tag: 'W-KM1-A1',
    noteFr: 'Contact K1 NO alimente bobine KM1 en 220V AC',
    noteAr: 'تماس K1 يغذي ملف كونتاكتور التسخين KM1 بـ 220V AC',
  },
  {
    id: 'xv01_x00',
    label: 'XV-01 → MC600AM X00',
    domain: 'MACHINE_FIELD',
    fromComp: 'machine_xv_sensors',
    fromPin: 'xv-01_out',
    toComp: 'mc600am',
    toPin: 'mc_x00',
    voltage: '24V_DC',
    role: 'SAFETY_LS',
    section: '0.75',
    color: '#22c55e',
    tag: 'JB01-X00',
    noteFr: 'Capteur sécurité porte via JB-01 vers entrée X00',
    noteAr: 'إشارة حساس أمان الباب من علبة JB-01 إلى مدخل X00',
  },
];

export const CablingSpreadsheetTab: React.FC<CablingSpreadsheetTabProps> = ({
  locale,
  document: cablingDoc,
  catalog,
  filters,
  onFiltersChange,
  onAddLink,
  onUpdateLink,
  onDeleteLink,
  onFocusWireIn3D,
  pickSlotMode,
  onPickSlotModeChange,
  pickedPinRequest,
  onStatusMessage,
}) => {
  const isAr = locale === 'ar';
  const menuDir = isAr ? 'rtl' : 'ltr';
  const voltageLabels = isAr ? VOLTAGE_CLASS_LABELS_AR : VOLTAGE_CLASS_LABELS_FR;
  const roleLabels = isAr ? SIGNAL_ROLE_LABELS_AR : SIGNAL_ROLE_LABELS_FR;

  const [domain, setDomain] = useState<CablingDomain>('CABINET_INTERNAL');
  const [fromCompId, setFromCompId] = useState('lrs350_24');
  const [fromPinId, setFromPinId] = useState('lrs_vpos_1');
  const [toCompId, setToCompId] = useState('relays_k_bank');
  const [toPinId, setToPinId] = useState('k1_a1');
  const [voltageClass, setVoltageClass] = useState<CablingVoltageClass>('24V_DC');
  const [signalRole, setSignalRole] = useState<CablingSignalRole>('RELAY_COIL');
  const [conductorSection, setConductorSection] = useState<ConductorSection>('0.75');
  const [cableTag, setCableTag] = useState('');
  const [junctionBox, setJunctionBox] = useState<JunctionBoxTag>('');
  const [wireColor, setWireColor] = useState('#facc15');
  const [note, setNote] = useState('');
  const [verified, setVerified] = useState(true);
  const [active, setActive] = useState(true);
  const [quickAddOpen, setQuickAddOpen] = useState(true);
  const [rowErrorId, setRowErrorId] = useState<{ id: string; text: string } | null>(null);

  const domainComponents = useMemo(
    () => catalog.filter((c) => c.domains.includes(domain)),
    [catalog, domain],
  );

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
    () => fromComp?.pins.find((p) => p.pinId === fromPinId) ?? fromComp?.pins[0],
    [fromComp, fromPinId],
  );
  const toPinMeta = useMemo(
    () => toComp?.pins.find((p) => p.pinId === toPinId) ?? toComp?.pins[0],
    [toComp, toPinId],
  );

  const groupedFromPins = useMemo(
    () => (fromComp ? groupEditablePins(fromComp.pins, locale) : []),
    [fromComp, locale],
  );
  const groupedToPins = useMemo(
    () => (toComp ? groupEditablePins(toComp.pins, locale) : []),
    [toComp, locale],
  );

  useEffect(() => {
    if (!pickedPinRequest) return;
    const comp = catalog.find((c) => c.id === pickedPinRequest.componentId);
    const pin = comp?.pins.find((p) => p.pinId === pickedPinRequest.pinId);
    if (!comp || !pin) return;

    if (pickedPinRequest.slot === 'from') {
      setFromCompId(comp.id);
      setFromPinId(pin.pinId);
      const nextV = suggestVoltageClass(pin, toPinMeta);
      const nextR = suggestSignalRole(pin, toPinMeta);
      setVoltageClass(nextV);
      setSignalRole(nextR);
      setConductorSection(suggestConductorSection(nextV, nextR));
      setWireColor(suggestWireColor(nextV, nextR));
    } else {
      setToCompId(comp.id);
      setToPinId(pin.pinId);
      const nextV = suggestVoltageClass(fromPinMeta, pin);
      const nextR = suggestSignalRole(fromPinMeta, pin);
      setVoltageClass(nextV);
      setSignalRole(nextR);
      setConductorSection(suggestConductorSection(nextV, nextR));
      setWireColor(suggestWireColor(nextV, nextR));
    }
  }, [pickedPinRequest, catalog]);

  const draftValidation = useMemo(() => {
    if (!fromPinMeta || !toPinMeta) {
      return { valid: false, isMultiDrop: false, issues: [] };
    }
    return validateCablingLink(
      {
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
        conductorSection,
        cableTag,
        junctionBox,
        note,
        verified,
        active,
      },
      cablingDoc.links,
      undefined,
      cablingDoc.nodes ?? [],
    );
  }, [
    domain,
    voltageClass,
    fromPinMeta,
    toPinMeta,
    signalRole,
    wireColor,
    conductorSection,
    cableTag,
    junctionBox,
    note,
    verified,
    active,
    cablingDoc.links,
    cablingDoc.nodes,
  ]);

  const handleDomainSwitch = (nextDomain: CablingDomain) => {
    setDomain(nextDomain);
    if (nextDomain === 'MACHINE_FIELD') {
      setFromCompId('machine_xv_sensors');
      setFromPinId('xv-01_out');
      setToCompId('mc600am');
      setToPinId('mc_x00');
      setVoltageClass('24V_DC');
      setSignalRole('SENSOR_X');
      setConductorSection('0.75');
      setJunctionBox('JB-01');
      setWireColor('#22c55e');
    } else {
      setFromCompId('lrs350_24');
      setFromPinId('lrs_vpos_1');
      setToCompId('relays_k_bank');
      setToPinId('k1_a1');
      setVoltageClass('24V_DC');
      setSignalRole('RELAY_COIL');
      setConductorSection('0.75');
      setJunctionBox('');
      setWireColor('#facc15');
    }
  };

  const applySmartDefaults = (
    nextFromPin?: EditablePinDescriptor,
    nextToPin?: EditablePinDescriptor,
  ) => {
    const v = suggestVoltageClass(nextFromPin, nextToPin);
    const r = suggestSignalRole(nextFromPin, nextToPin);
    setVoltageClass(v);
    setSignalRole(r);
    setConductorSection(suggestConductorSection(v, r));
    setWireColor(suggestWireColor(v, r));
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromPinMeta || !toPinMeta) return;
    if (!draftValidation.valid) {
      const firstErr = draftValidation.issues.find((i) => i.severity === 'error');
      onStatusMessage(
        'error',
        isAr
          ? (firstErr?.messageAr ?? 'تعذّرت إضافة الرابط بسبب تعارض كهربائي.')
          : (firstErr?.messageFr ??
            firstErr?.messageAr ??
            'Ajout refusé : incompatibilité électrique.'),
      );
      return;
    }

    const newLink = createCablingLink(
      {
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
        conductorSection,
        cableTag,
        junctionBox,
        sourceOfTruth: 'MANUAL',
        note,
        verified,
        active,
      },
      cablingDoc.links,
    );
    onAddLink(newLink);
    setCableTag('');
    setNote('');
    onStatusMessage(
      'ok',
      isAr
        ? `تمت إضافة الرابط ${newLink.linkId} (${fromPinMeta.code} → ${toPinMeta.code}) بنجاح.`
        : `Liaison ${newLink.linkId} ajoutée (${fromPinMeta.code} → ${toPinMeta.code}).`,
    );
  };

  const handleInlineLinkPatch = (
    link: CablingLink,
    patch: Partial<CablingLink>,
  ) => {
    const candidate: CablingLink = { ...link, ...patch };
    const check = validateCablingLink(
      candidate,
      cablingDoc.links,
      link.linkId,
      cablingDoc.nodes ?? [],
    );
    if (!check.valid) {
      const firstErr = check.issues.find((i) => i.severity === 'error');
      setRowErrorId({
        id: link.linkId,
        text: isAr
          ? (firstErr?.messageAr ?? 'تعارض كهربائي غير مسموح به.')
          : (firstErr?.messageFr ??
            firstErr?.messageAr ??
            'Modification non conforme.'),
      });
      return;
    }
    setRowErrorId(null);
    onUpdateLink(link.linkId, () => candidate);
  };

  const filteredLinks = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return cablingDoc.links.filter((link) => {
      if (filters.domain !== 'ALL' && link.domain !== filters.domain) return false;
      if (filters.voltage !== 'ALL' && link.voltageClass !== filters.voltage) return false;
      if (
        filters.componentId &&
        link.from.component !== filters.componentId &&
        link.to.component !== filters.componentId
      ) {
        return false;
      }
      if (filters.verified === 'VERIFIED' && !link.verified) return false;
      if (filters.verified === 'UNVERIFIED' && link.verified) return false;
      if (q) {
        const fromPin = findEditablePin(link.from.component, link.from.pin);
        const toPin = findEditablePin(link.to.component, link.to.pin);
        const haystack = [
          link.linkId,
          link.cableTag,
          link.junctionBox,
          link.note,
          link.voltageClass,
          link.signalRole,
          fromPin?.componentName ?? link.from.component,
          getComponentShortLabelFr(link.from.component, fromPin?.componentName),
          fromPin?.code ?? link.from.pin,
          toPin?.componentName ?? link.to.component,
          getComponentShortLabelFr(link.to.component, toPin?.componentName),
          toPin?.code ?? link.to.pin,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [cablingDoc.links, filters]);

  const hasActiveFilter =
    filters.domain !== 'ALL' ||
    filters.voltage !== 'ALL' ||
    filters.componentId !== '' ||
    filters.verified !== 'ALL' ||
    filters.search.trim() !== '';

  return (
    <div
      dir={menuDir}
      className={`flex flex-col h-full min-h-0 gap-2.5 ${
        isAr ? 'text-right' : 'text-left'
      }`}
    >
      {/* Collapsible Quick-Add Field Entry Bar */}
      <form
        onSubmit={handleQuickAdd}
        data-testid="cabling-quick-add-form"
        className="rounded-2xl bg-slate-900/[0.03] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.09] p-2.5 space-y-2 shrink-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setQuickAddOpen((v) => !v)}
              aria-expanded={quickAddOpen}
              className="text-xs font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer hover:text-sky-700 dark:hover:text-sky-300"
            >
              <Plus
                className={`w-3.5 h-3.5 transition-transform ${quickAddOpen ? 'rotate-45 text-slate-500' : 'text-sky-600 dark:text-sky-400'}`}
              />
              <span>
                {isAr ? 'إضافة رابط سلكي جديد' : 'Nouvelle liaison rapide'}
              </span>
            </button>
            {quickAddOpen && (
              <div className="inline-flex rounded-lg bg-slate-900/[0.05] dark:bg-black/35 p-0.5 border border-slate-900/[0.08] dark:border-white/[0.08]">
                {(['CABINET_INTERNAL', 'MACHINE_FIELD'] as CablingDomain[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDomainSwitch(d)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      domain === d
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {d === 'CABINET_INTERNAL'
                      ? isAr
                        ? 'داخل الخزانة'
                        : 'Armoire'
                      : isAr
                        ? 'ميدان الآلة (XV)'
                        : 'Terrain (XV)'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {quickAddOpen && (
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[10.5px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500" />
                {isAr ? 'قوالب:' : 'Modèles :'}
              </span>
              {QUICK_STARTER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setDomain(preset.domain);
                    setFromCompId(preset.fromComp);
                    setFromPinId(preset.fromPin);
                    setToCompId(preset.toComp);
                    setToPinId(preset.toPin);
                    setVoltageClass(preset.voltage);
                    setSignalRole(preset.role);
                    setConductorSection(preset.section);
                    setWireColor(preset.color);
                    setCableTag(preset.tag);
                    setJunctionBox(preset.domain === 'MACHINE_FIELD' ? 'JB-01' : '');
                    setNote(isAr ? preset.noteAr : preset.noteFr);
                  }}
                  className="px-2 py-0.5 rounded-md text-[10.5px] font-mono bg-white/80 hover:bg-amber-500/12 dark:bg-white/[0.06] dark:hover:bg-amber-400/15 border border-slate-900/[0.09] dark:border-white/[0.1] text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  dir="ltr"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {quickAddOpen && (
          <>
            {/* Inputs Row 1: From + To + 3D Pick */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor="ws-from-comp"
                    className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400 truncate"
                  >
                    {isAr ? 'المكوّن المصدر (From)' : 'Composant Source (From)'}
                  </label>
                  <button
                    type="button"
                    data-testid="ws-pick-from-btn"
                    onClick={() =>
                      onPickSlotModeChange(pickSlotMode === 'from' ? null : 'from')
                    }
                    className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-1.5 py-0.5 rounded cursor-pointer transition-colors shrink-0 ${
                      pickSlotMode === 'from'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-amber-700 hover:bg-amber-500/12 dark:text-amber-300'
                    }`}
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>
                      {pickSlotMode === 'from'
                        ? isAr
                          ? 'انقر 3D...'
                          : 'Cliquer 3D...'
                        : '3D'}
                    </span>
                  </button>
                </div>
                <OneUiSelect
                  id="ws-from-comp"
                  data-testid="ws-from-comp"
                  ariaLabel={isAr ? 'المكوّن المصدر' : 'Composant Source'}
                  variant="field"
                  menuDir={menuDir}
                  accent="amber"
                  value={fromComp?.id ?? ''}
                  onChange={(nextCompId) => {
                    const nextComp = catalog.find((c) => c.id === nextCompId);
                    setFromCompId(nextCompId);
                    const firstPin = nextComp?.pins[0];
                    if (firstPin) {
                      setFromPinId(firstPin.pinId);
                      applySmartDefaults(firstPin, toPinMeta);
                    }
                  }}
                  options={domainComponents.map((c) => ({
                    value: c.id,
                    label: isAr
                      ? c.shortLabel
                      : getComponentShortLabelFr(c.id, c.shortLabel),
                    keywords: `${c.name} ${c.id}`,
                  }))}
                  className="w-full"
                />
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <label
                  htmlFor="ws-from-pin"
                  className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400 truncate"
                >
                  {isAr ? 'الطرف المصدر (Pin)' : 'Borne Source (Pin)'}
                </label>
                <OneUiSelect
                  id="ws-from-pin"
                  data-testid="ws-from-pin"
                  ariaLabel={isAr ? 'الطرف المصدر' : 'Borne Source'}
                  variant="field"
                  menuDir={menuDir}
                  accent="amber"
                  mono
                  value={fromPinMeta?.pinId ?? ''}
                  onChange={(nextPinId) => {
                    setFromPinId(nextPinId);
                    const nextPin = fromComp?.pins.find((p) => p.pinId === nextPinId);
                    applySmartDefaults(nextPin, toPinMeta);
                  }}
                  options={groupedFromPins.flatMap<SelectOptionItem>((grp) =>
                    grp.pins.map((p) => ({
                      value: p.pinId,
                      label: `${p.code} — ${isAr ? p.arabicFunction : p.label}`,
                      code: p.code,
                      description: isAr ? p.arabicFunction : p.label,
                      group: grp.label,
                      keywords: `${p.code} ${p.label} ${p.arabicFunction} ${p.pinId}`,
                    })),
                  )}
                  searchPlaceholder={
                    isAr
                      ? 'ابحث برمز الطرف أو وظيفته...'
                      : 'Rechercher code ou fonction...'
                  }
                  menuMinWidth={290}
                  className="w-full"
                />
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor="ws-to-comp"
                    className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400 truncate"
                  >
                    {isAr ? 'المكوّن الوجهة (To)' : 'Composant Cible (To)'}
                  </label>
                  <button
                    type="button"
                    data-testid="ws-pick-to-btn"
                    onClick={() =>
                      onPickSlotModeChange(pickSlotMode === 'to' ? null : 'to')
                    }
                    className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-1.5 py-0.5 rounded cursor-pointer transition-colors shrink-0 ${
                      pickSlotMode === 'to'
                        ? 'bg-sky-500 text-white'
                        : 'text-sky-700 hover:bg-sky-500/12 dark:text-sky-300'
                    }`}
                  >
                    <Crosshair className="w-3 h-3" />
                    <span>
                      {pickSlotMode === 'to'
                        ? isAr
                          ? 'انقر 3D...'
                          : 'Cliquer 3D...'
                        : '3D'}
                    </span>
                  </button>
                </div>
                <OneUiSelect
                  id="ws-to-comp"
                  data-testid="ws-to-comp"
                  ariaLabel={isAr ? 'المكوّن الوجهة' : 'Composant Cible'}
                  variant="field"
                  menuDir={menuDir}
                  accent="sky"
                  value={toComp?.id ?? ''}
                  onChange={(nextCompId) => {
                    const nextComp = catalog.find((c) => c.id === nextCompId);
                    setToCompId(nextCompId);
                    const firstPin = nextComp?.pins[0];
                    if (firstPin) {
                      setToPinId(firstPin.pinId);
                      applySmartDefaults(fromPinMeta, firstPin);
                    }
                  }}
                  options={domainComponents.map((c) => ({
                    value: c.id,
                    label: isAr
                      ? c.shortLabel
                      : getComponentShortLabelFr(c.id, c.shortLabel),
                    keywords: `${c.name} ${c.id}`,
                  }))}
                  className="w-full"
                />
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <label
                  htmlFor="ws-to-pin"
                  className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400 truncate"
                >
                  {isAr ? 'الطرف الوجهة (Pin)' : 'Borne Cible (Pin)'}
                </label>
                <OneUiSelect
                  id="ws-to-pin"
                  data-testid="ws-to-pin"
                  ariaLabel={isAr ? 'الطرف الوجهة' : 'Borne Cible'}
                  variant="field"
                  menuDir={menuDir}
                  accent="sky"
                  mono
                  value={toPinMeta?.pinId ?? ''}
                  onChange={(nextPinId) => {
                    setToPinId(nextPinId);
                    const nextPin = toComp?.pins.find((p) => p.pinId === nextPinId);
                    applySmartDefaults(fromPinMeta, nextPin);
                  }}
                  options={groupedToPins.flatMap<SelectOptionItem>((grp) =>
                    grp.pins.map((p) => ({
                      value: p.pinId,
                      label: `${p.code} — ${isAr ? p.arabicFunction : p.label}`,
                      code: p.code,
                      description: isAr ? p.arabicFunction : p.label,
                      group: grp.label,
                      keywords: `${p.code} ${p.label} ${p.arabicFunction} ${p.pinId}`,
                    })),
                  )}
                  searchPlaceholder={
                    isAr
                      ? 'ابحث برمز الطرف أو وظيفته...'
                      : 'Rechercher code ou fonction...'
                  }
                  menuMinWidth={290}
                  className="w-full"
                />
              </div>
            </div>

            {/* Inputs Row 2: Single-Row Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 items-end">
              <div className="flex flex-col gap-1 min-w-0">
                <label
                  htmlFor="ws-voltage"
                  className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  {isAr ? 'فئة الجهد' : 'Tension'}
                </label>
                <OneUiSelect
                  id="ws-voltage"
                  data-testid="ws-voltage"
                  ariaLabel={isAr ? 'فئة الجهد' : 'Classe de tension'}
                  variant="field"
                  menuDir={menuDir}
                  value={voltageClass}
                  onChange={(v) => {
                    setVoltageClass(v);
                    setConductorSection(suggestConductorSection(v, signalRole));
                    setWireColor(suggestWireColor(v, signalRole));
                  }}
                  options={(
                    Object.keys(voltageLabels) as CablingVoltageClass[]
                  ).map((v) => ({
                    value: v,
                    label: voltageLabels[v],
                    dotColor: VOLTAGE_CLASS_DOT_COLORS[v],
                    keywords: v,
                  }))}
                  menuMinWidth={225}
                  className="w-full"
                />
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <label
                  htmlFor="ws-role"
                  className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  {isAr ? 'دور الإشارة' : 'Rôle signal'}
                </label>
                <OneUiSelect
                  id="ws-role"
                  ariaLabel={isAr ? 'دور الإشارة' : 'Rôle du signal'}
                  variant="field"
                  menuDir={menuDir}
                  value={signalRole}
                  onChange={(r) => setSignalRole(r)}
                  options={(Object.keys(roleLabels) as CablingSignalRole[]).map(
                    (r) => ({
                      value: r,
                      label: roleLabels[r],
                      keywords: r,
                    }),
                  )}
                  menuMinWidth={225}
                  className="w-full"
                />
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <label
                  htmlFor="ws-section"
                  className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  {isAr ? 'المقطع (mm²)' : 'Section (mm²)'}
                </label>
                <OneUiSelect
                  id="ws-section"
                  data-testid="ws-section"
                  ariaLabel={isAr ? 'مقطع السلك' : 'Section conducteur'}
                  variant="field"
                  menuDir={menuDir}
                  mono
                  dir="ltr"
                  searchable={false}
                  value={conductorSection}
                  onChange={(sec) => setConductorSection(sec)}
                  options={CONDUCTOR_SECTIONS.map((sec) => ({
                    value: sec,
                    label: `${sec} mm²`,
                  }))}
                  menuMinWidth={140}
                  className="w-full"
                />
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <label
                  htmlFor="ws-tag"
                  className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  {isAr ? 'وسم السلك' : 'Repère fil'}
                </label>
                <input
                  id="ws-tag"
                  data-testid="ws-tag-input"
                  type="text"
                  value={cableTag}
                  onChange={(e) => setCableTag(e.target.value)}
                  placeholder="W-24"
                  dir="ltr"
                  className="h-8 px-2.5 rounded-xl bg-white/95 dark:bg-[#0d1522] border border-slate-900/[0.13] dark:border-white/[0.13] text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <label
                  htmlFor="ws-jb"
                  className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  {isAr ? 'علبة التجميع' : 'Boîtier (JB)'}
                </label>
                <OneUiSelect
                  id="ws-jb"
                  ariaLabel={isAr ? 'علبة التجميع' : 'Boîtier de dérivation'}
                  variant="field"
                  menuDir={menuDir}
                  searchable={false}
                  value={junctionBox}
                  onChange={(jb) => setJunctionBox(jb)}
                  options={
                    isAr
                      ? JUNCTION_BOX_OPTIONS.map((opt) => ({
                          value: opt.value,
                          label: opt.labelAr,
                        }))
                      : JUNCTION_BOX_OPTIONS_FR.map((opt) => ({
                          value: opt.value,
                          label: opt.labelFr,
                        }))
                  }
                  menuMinWidth={210}
                  className="w-full"
                />
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <label
                  htmlFor="ws-note"
                  className="text-[10.5px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  {isAr ? 'ملاحظة ميدانية' : 'Note terrain'}
                </label>
                <input
                  id="ws-note"
                  data-testid="ws-note-input"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={
                    isAr ? 'رقم الكابل أو موقع السلك...' : 'N° câble ou repère...'
                  }
                  className="h-8 px-2.5 rounded-xl bg-white/95 dark:bg-[#0d1522] border border-slate-900/[0.13] dark:border-white/[0.13] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* Footer Action Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                  {isAr ? 'لون السلك:' : 'Couleur :'}
                </span>
                {(isAr ? WIRE_COLOR_SWATCHES : WIRE_COLOR_SWATCHES_FR).map(
                  (sw) => {
                    const label = 'labelAr' in sw ? sw.labelAr : sw.labelFr;
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        title={label}
                        aria-label={label}
                        onClick={() => setWireColor(sw.hex)}
                        className={`w-4 h-4 rounded-full border transition-transform cursor-pointer ${
                          wireColor === sw.hex
                            ? 'scale-125 ring-2 ring-sky-500 border-white'
                            : 'border-slate-900/20 dark:border-white/25 hover:scale-110'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    );
                  },
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verified}
                    onChange={(e) => setVerified(e.target.checked)}
                    className="accent-emerald-600 w-3.5 h-3.5 rounded"
                  />
                  <span>{isAr ? 'موثّق ميدانياً' : 'Vérifié'}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="accent-sky-600 w-3.5 h-3.5 rounded"
                  />
                  <span>{isAr ? 'عرض 3D' : 'Vue 3D'}</span>
                </label>
                <button
                  type="submit"
                  data-testid="ws-add-link-btn"
                  disabled={!draftValidation.valid}
                  className={`h-8 px-4 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-all shrink-0 ${
                    draftValidation.valid
                      ? 'oneui-primary-cta cursor-pointer active:scale-[0.98]'
                      : 'bg-slate-200 dark:bg-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إضافة الرابط' : 'Ajouter'}</span>
                </button>
              </div>
            </div>

            {draftValidation.issues.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                {draftValidation.issues.map((iss, idx) => (
                  <span
                    key={`${iss.code}-${idx}`}
                    className={`inline-flex items-center gap-1 font-medium ${
                      iss.severity === 'error'
                        ? 'text-rose-700 dark:text-rose-300'
                        : iss.severity === 'warning'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-sky-700 dark:text-sky-300'
                    }`}
                  >
                    {iss.severity === 'error' ? (
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    ) : iss.severity === 'warning' ? (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Info className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {isAr ? iss.messageAr : (iss.messageFr ?? iss.messageAr)}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </form>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[180px] max-w-[280px]">
            <Search
              className={`w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                isAr ? 'right-2.5' : 'left-2.5'
              }`}
            />
            <input
              type="text"
              data-testid="ws-table-search"
              aria-label={
                isAr
                  ? 'بحث داخل جدول الروابط'
                  : 'Rechercher dans le tableau des liaisons'
              }
              value={filters.search}
              onChange={(e) => onFiltersChange({ search: e.target.value })}
              placeholder={
                isAr
                  ? 'ابحث بوسم، طرف، مكون أو ملاحظة...'
                  : 'Rechercher repère, borne, composant...'
              }
              className={`w-full h-8 rounded-full bg-white/90 dark:bg-[#0d1420] border border-slate-900/[0.12] dark:border-white/[0.12] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 ${
                isAr ? 'pr-8 pl-7' : 'pl-8 pr-7'
              }`}
            />
            {filters.search && (
              <button
                type="button"
                aria-label={isAr ? 'مسح البحث' : 'Effacer la recherche'}
                onClick={() => onFiltersChange({ search: '' })}
                className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer ${
                  isAr ? 'left-2' : 'right-2'
                }`}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <OneUiSelect
            data-testid="ws-filter-domain"
            ariaLabel={isAr ? 'تصفية حسب النطاق' : 'Filtrer par domaine'}
            variant="pill"
            menuDir={menuDir}
            searchable={false}
            activeHighlight={filters.domain !== 'ALL'}
            value={filters.domain}
            onChange={(val) => onFiltersChange({ domain: val })}
            options={[
              {
                value: 'ALL' as const,
                label: isAr ? 'كل النطاقات' : 'Tous domaines',
              },
              {
                value: 'CABINET_INTERNAL' as const,
                label: isAr ? 'داخل الخزانة (Armoire)' : 'Armoire interne',
              },
              {
                value: 'MACHINE_FIELD' as const,
                label: isAr ? 'ميدان الآلة (XV)' : 'Terrain (XV)',
              },
            ]}
            menuMinWidth={200}
          />

          <OneUiSelect
            data-testid="ws-filter-voltage"
            ariaLabel={isAr ? 'تصفية حسب فئة الجهد' : 'Filtrer par tension'}
            variant="pill"
            menuDir={menuDir}
            searchable={false}
            activeHighlight={filters.voltage !== 'ALL'}
            value={filters.voltage}
            onChange={(val) => onFiltersChange({ voltage: val })}
            options={[
              {
                value: 'ALL' as const,
                label: isAr ? 'كل الجهود' : 'Toutes tensions',
              },
              ...(Object.keys(voltageLabels) as CablingVoltageClass[]).map(
                (v) => ({
                  value: v,
                  label: v,
                  dotColor: VOLTAGE_CLASS_DOT_COLORS[v],
                }),
              ),
            ]}
            menuMinWidth={165}
          />

          <OneUiSelect
            data-testid="ws-filter-component"
            ariaLabel={isAr ? 'تصفية حسب المكوّن' : 'Filtrer par composant'}
            variant="pill"
            menuDir={menuDir}
            activeHighlight={filters.componentId !== ''}
            value={filters.componentId}
            onChange={(val) => onFiltersChange({ componentId: val })}
            options={[
              { value: '', label: isAr ? 'كل المكوّنات' : 'Tous composants' },
              ...catalog.map((c) => ({
                value: c.id,
                label: isAr
                  ? c.shortLabel
                  : getComponentShortLabelFr(c.id, c.shortLabel),
                keywords: `${c.name} ${c.id}`,
              })),
            ]}
            menuMinWidth={220}
            className="max-w-[180px]"
          />

          <OneUiSelect
            data-testid="ws-filter-verified"
            ariaLabel={isAr ? 'تصفية حسب التوثيق' : 'Filtrer par vérification'}
            variant="pill"
            menuDir={menuDir}
            searchable={false}
            activeHighlight={filters.verified !== 'ALL'}
            value={filters.verified}
            onChange={(val) => onFiltersChange({ verified: val })}
            options={[
              {
                value: 'ALL' as const,
                label: isAr ? 'موثّق وغير موثّق' : 'Tout statut',
              },
              {
                value: 'VERIFIED' as const,
                label: isAr ? 'الموثّق فقط' : 'Vérifiés uniquement',
              },
              {
                value: 'UNVERIFIED' as const,
                label: isAr ? 'قيد المراجعة' : 'À vérifier',
              },
            ]}
            menuMinWidth={190}
          />

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() =>
                onFiltersChange({
                  domain: 'ALL',
                  voltage: 'ALL',
                  componentId: '',
                  verified: 'ALL',
                  search: '',
                })
              }
              className="h-8 px-2.5 rounded-full text-[11px] font-semibold text-sky-700 hover:bg-sky-500/10 dark:text-sky-300 cursor-pointer"
            >
              {isAr ? 'إعادة التصفية' : 'Réinitialiser'}
            </button>
          )}
        </div>

        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
          {isAr
            ? `عرض ${filteredLinks.length} / ${cablingDoc.links.length}`
            : `${filteredLinks.length} / ${cablingDoc.links.length}`}
        </span>
      </div>

      {rowErrorId && (
        <div
          role="alert"
          className="px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-500/35 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2 shrink-0"
        >
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              {isAr ? 'تعديل مرفوض للرابط' : 'Modification refusée sur'}{' '}
              <strong className="font-mono">{rowErrorId.id}</strong>:{' '}
              {rowErrorId.text}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setRowErrorId(null)}
            aria-label={isAr ? 'إغلاق التنبيه' : "Fermer l'alerte"}
            className="text-rose-700 dark:text-rose-300 hover:opacity-75 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Dense Inline-Editable Spreadsheet Table */}
      <div className="flex-1 min-h-0 overflow-auto tech-scroll rounded-2xl border border-slate-900/[0.09] dark:border-white/[0.1] bg-white/85 dark:bg-[#0b111c]/90">
        {filteredLinks.length === 0 ? (
          <div
            data-testid="cabling-empty-state"
            className="h-full min-h-[210px] flex flex-col items-center justify-center text-center p-6 gap-2"
          >
            <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {cablingDoc.links.length === 0
                ? isAr
                  ? 'مستند الكابلاج الميداني فارغ حالياً'
                  : 'Aucune liaison enregistrée'
                : isAr
                  ? 'لا توجد روابط مطابقة لشروط التصفية الحالية'
                  : 'Aucune liaison ne correspond aux filtres'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
              {cablingDoc.links.length === 0
                ? isAr
                  ? 'ابدأ من نموذج الإضافة السريعة أعلاه، أو اختر أحد القوالب الجاهزة، أو انتقل إلى تبويب «حسب المكوّن» لتوثيق أطراف MC600AM و K1–K6 و EK112T مباشرة.'
                  : 'Utilisez le formulaire ci-dessus, un modèle rapide, ou l’onglet « Par Composant » pour câbler MC600AM, K1–K6 et EK112T.'
                : isAr
                  ? 'غيّر فئة الجهد أو النطاق أو امسح البحث لعرض جميع الروابط المسجّلة.'
                  : 'Modifiez les filtres de tension, de domaine ou la recherche pour afficher vos liaisons.'}
            </p>
          </div>
        ) : (
          <table
            data-testid="cabling-spreadsheet-table"
            className={`w-full min-w-[920px] border-collapse text-xs ${
              isAr ? 'text-right' : 'text-left'
            }`}
          >
            <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-[#131c2b]/95 backdrop-blur-md border-b border-slate-900/[0.09] dark:border-white/[0.1] text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <tr>
                <th className="py-2 px-2.5 whitespace-nowrap">
                  {isAr ? 'المعرّف' : 'ID'}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {isAr ? 'الجهد' : 'Tension'}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {isAr ? 'المصدر (From)' : 'Source (From)'}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {isAr ? 'الوجهة (To)' : 'Cible (To)'}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {isAr ? 'المقطع' : 'Section'}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {isAr ? 'الوسم / العلبة' : 'Repère / JB'}
                </th>
                <th className="py-2 px-2 whitespace-nowrap">
                  {isAr ? 'ملاحظة ميدانية' : 'Note terrain'}
                </th>
                <th className="py-2 px-2 text-center whitespace-nowrap">
                  {isAr ? 'موثّق' : 'Vérif.'}
                </th>
                <th className="py-2 px-2 text-center whitespace-nowrap">3D</th>
                <th className="py-2 px-2 text-center whitespace-nowrap">
                  {isAr ? 'إجراء' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.07]">
              {filteredLinks.map((link) => {
                const fromPin = findEditablePin(link.from.component, link.from.pin);
                const toPin = findEditablePin(link.to.component, link.to.pin);
                const check = validateCablingLink(
                  link,
                  cablingDoc.links,
                  link.linkId,
                  cablingDoc.nodes ?? [],
                );
                const warnIssue = check.issues.find(
                  (i) => i.severity === 'warning' || i.severity === 'error',
                );
                const canRender3D =
                  link.active &&
                  !fromPin?.isVirtualMachineSensor &&
                  !toPin?.isVirtualMachineSensor;

                return (
                  <tr
                    key={link.linkId}
                    data-testid={`cabling-row-${link.linkId}`}
                    className={`transition-colors hover:bg-sky-500/[0.04] dark:hover:bg-sky-400/[0.05] ${
                      !link.active ? 'opacity-55' : ''
                    }`}
                  >
                    <td className="py-2 px-2.5 align-middle whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 border border-slate-900/20 dark:border-white/25"
                          style={{ backgroundColor: link.wireColor }}
                          title={link.wireColor}
                        />
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {link.linkId}
                        </span>
                        {link.nodeId ? (
                          <span
                            title={`${isAr ? 'فرع ضمن العقدة' : 'Nœud commun'} ${link.nodeId}`}
                            className="px-1.5 py-0.2 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[10px] font-mono font-bold"
                            dir="ltr"
                          >
                            {link.nodeId}
                          </span>
                        ) : (
                          check.isMultiDrop && (
                            <span
                              title="Multi-drop"
                              className="text-[10px] font-mono text-sky-700 dark:text-sky-300 font-semibold"
                            >
                              MD
                            </span>
                          )
                        )}
                        {warnIssue && (
                          <span
                            title={
                              isAr
                                ? warnIssue.messageAr
                                : (warnIssue.messageFr ?? warnIssue.messageAr)
                            }
                          >
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {link.domain === 'CABINET_INTERNAL'
                          ? isAr
                            ? 'خزانة'
                            : 'Armoire'
                          : isAr
                            ? 'ميدان XV'
                            : 'Terrain XV'}
                      </div>
                    </td>

                    <td className="py-2 px-2 align-middle whitespace-nowrap">
                      <OneUiSelect
                        data-testid={`row-voltage-${link.linkId}`}
                        ariaLabel={`${isAr ? 'الجهد' : 'Tension'} ${link.linkId}`}
                        variant="compact"
                        menuDir={menuDir}
                        mono
                        dir="ltr"
                        searchable={false}
                        value={link.voltageClass}
                        onChange={(v) =>
                          handleInlineLinkPatch(link, { voltageClass: v })
                        }
                        options={(
                          Object.keys(voltageLabels) as CablingVoltageClass[]
                        ).map((v) => ({
                          value: v,
                          label: v,
                          dotColor: VOLTAGE_CLASS_DOT_COLORS[v],
                        }))}
                        menuMinWidth={155}
                      />
                    </td>

                    <td className="py-2 px-2 align-middle">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                        {isAr
                          ? (fromPin?.componentName ?? link.from.component)
                          : getComponentShortLabelFr(
                              link.from.component,
                              fromPin?.componentName,
                            )}
                      </div>
                      <div
                        className="text-[11px] font-mono text-sky-700 dark:text-sky-300 mt-0.5"
                        dir="ltr"
                      >
                        {fromPin?.code ?? link.from.pin}
                      </div>
                    </td>

                    <td className="py-2 px-2 align-middle">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                        {isAr
                          ? (toPin?.componentName ?? link.to.component)
                          : getComponentShortLabelFr(
                              link.to.component,
                              toPin?.componentName,
                            )}
                      </div>
                      <div
                        className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 mt-0.5"
                        dir="ltr"
                      >
                        {toPin?.code ?? link.to.pin}
                      </div>
                    </td>

                    <td className="py-2 px-2 align-middle whitespace-nowrap">
                      <OneUiSelect
                        data-testid={`row-section-${link.linkId}`}
                        ariaLabel={`${isAr ? 'المقطع' : 'Section'} ${link.linkId}`}
                        variant="compact"
                        menuDir={menuDir}
                        mono
                        dir="ltr"
                        searchable={false}
                        value={link.conductorSection}
                        onChange={(sec) =>
                          handleInlineLinkPatch(link, { conductorSection: sec })
                        }
                        options={CONDUCTOR_SECTIONS.map((sec) => ({
                          value: sec,
                          label: `${sec} mm²`,
                        }))}
                        menuMinWidth={128}
                      />
                    </td>

                    <td className="py-2 px-2 align-middle">
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          aria-label={`Tag ${link.linkId}`}
                          value={link.cableTag}
                          onChange={(e) =>
                            handleInlineLinkPatch(link, {
                              cableTag: e.target.value.slice(0, 32),
                            })
                          }
                          placeholder="Tag"
                          dir="ltr"
                          className="w-20 h-7 px-1.5 rounded-lg bg-transparent hover:bg-slate-900/[0.04] focus:bg-white dark:focus:bg-[#0d1420] border border-slate-900/[0.09] dark:border-white/[0.1] font-mono text-[11px] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                        />
                        <OneUiSelect
                          data-testid={`row-jb-${link.linkId}`}
                          ariaLabel={`JB ${link.linkId}`}
                          variant="compact"
                          menuDir={menuDir}
                          mono
                          searchable={false}
                          value={link.junctionBox}
                          onChange={(jb) =>
                            handleInlineLinkPatch(link, { junctionBox: jb })
                          }
                          options={[
                            { value: '' as JunctionBoxTag, label: '—' },
                            { value: 'DIRECT' as JunctionBoxTag, label: 'DIR' },
                            { value: 'JB-01' as JunctionBoxTag, label: 'JB-01' },
                            { value: 'JB-02' as JunctionBoxTag, label: 'JB-02' },
                            { value: 'JB-03' as JunctionBoxTag, label: 'JB-03' },
                            { value: 'JB-04' as JunctionBoxTag, label: 'JB-04' },
                            { value: 'JB-05' as JunctionBoxTag, label: 'JB-05' },
                            { value: 'JB-06' as JunctionBoxTag, label: 'JB-06' },
                          ]}
                          menuMinWidth={135}
                        />
                      </div>
                    </td>

                    <td className="py-2 px-2 align-middle min-w-[170px]">
                      <input
                        type="text"
                        aria-label={`Note ${link.linkId}`}
                        value={link.note}
                        onChange={(e) =>
                          handleInlineLinkPatch(link, {
                            note: e.target.value.slice(0, 220),
                          })
                        }
                        placeholder={
                          isAr ? 'أضف ملاحظة ميدانية...' : 'Note terrain...'
                        }
                        className="w-full h-7 px-2 rounded-md bg-transparent hover:bg-slate-900/[0.04] focus:bg-white dark:focus:bg-[#0d1420] border border-transparent hover:border-slate-900/[0.1] focus:border-sky-500 dark:hover:border-white/[0.12] text-xs text-slate-800 dark:text-slate-200"
                      />
                    </td>

                    <td className="py-2 px-2 align-middle text-center">
                      <button
                        type="button"
                        data-testid={`cabling-verify-${link.linkId}`}
                        aria-pressed={link.verified}
                        onClick={() =>
                          handleInlineLinkPatch(link, {
                            verified: !link.verified,
                            lastVerifiedAt: !link.verified
                              ? new Date().toISOString().slice(0, 10)
                              : null,
                          })
                        }
                        className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                          link.verified
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                            : 'bg-slate-900/[0.04] dark:bg-white/[0.05] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 border border-slate-900/[0.08] dark:border-white/[0.08]'
                        }`}
                      >
                        {link.verified ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Check className="w-3.5 h-3.5 opacity-50" />
                        )}
                      </button>
                    </td>

                    <td className="py-2 px-2 align-middle text-center">
                      <button
                        type="button"
                        aria-pressed={link.active}
                        onClick={() =>
                          handleInlineLinkPatch(link, { active: !link.active })
                        }
                        className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                          link.active
                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/35'
                            : 'bg-slate-900/[0.04] dark:bg-white/[0.05] text-slate-400 border border-slate-900/[0.08] dark:border-white/[0.08]'
                        }`}
                      >
                        {link.active ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </td>

                    <td className="py-2 px-2 align-middle text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={!canRender3D}
                          onClick={() => onFocusWireIn3D(link)}
                          title={
                            canRender3D
                              ? isAr
                                ? 'تركيز السلك في مشهد الخزانة 3D'
                                : "Localiser dans l'armoire 3D"
                              : isAr
                                ? 'رابط ميداني افتراضي أو غير مفعّل'
                                : 'Liaison terrain virtuelle ou masquée'
                          }
                          className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors ${
                            canRender3D
                              ? 'text-slate-600 hover:text-sky-700 hover:bg-sky-500/10 dark:text-slate-300 dark:hover:text-sky-300 cursor-pointer'
                              : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          data-testid={`cabling-delete-${link.linkId}`}
                          onClick={() => onDeleteLink(link.linkId)}
                          className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-500/10 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
