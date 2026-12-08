import {
  CabinetSchema,
  CabinetWire,
  WireConductorType,
  WireScope,
} from './types';

export interface CabinetAuditSummary {
  totalComponents: number;
  totalPins: number;
  totalWires: number;
  internalCabinetWires: number;
  machineFieldWires: number;
  peEarthWires: number;
  shieldedOrTwistedWires: number;
  wiredMc600amPins: number;
  spareMc600amPins: number;
  unwiredMachineHarnessPins: string[];
  invalidWireRefs: string[];
  duplicateWireIds: string[];
  duplicateWireCodes: string[];
  lrsSourced220vWires: string[];
  directMcToVfdRunWires: string[];
}

export type WireListFilter =
  | 'ALL'
  | 'INTERNAL_CABINET'
  | 'MACHINE_FIELD'
  | 'SHIELDED_PE';

/**
 * Pure deterministic engineering auditor for CABINET_SCHEMA.
 * Checks referential integrity, unique codes, 220V distribution rules,
 * EK112T isolation rules, PE earthing, and machine-harness completeness.
 */
export function auditCabinetSchema(schema: CabinetSchema): CabinetAuditSummary {
  const pinSet = new Set<string>();
  const wiredPinSet = new Set<string>();

  for (const comp of schema.components) {
    for (const p of comp.pins) {
      pinSet.add(`${comp.id}::${p.id}`);
    }
  }

  const seenIds = new Set<string>();
  const seenCodes = new Set<string>();
  const duplicateWireIds: string[] = [];
  const duplicateWireCodes: string[] = [];
  const invalidWireRefs: string[] = [];
  const lrsSourced220vWires: string[] = [];
  const directMcToVfdRunWires: string[] = [];

  let internalCabinetWires = 0;
  let machineFieldWires = 0;
  let peEarthWires = 0;
  let shieldedOrTwistedWires = 0;

  for (const w of schema.wires) {
    if (seenIds.has(w.id)) duplicateWireIds.push(w.id);
    seenIds.add(w.id);

    if (seenCodes.has(w.code)) duplicateWireCodes.push(w.code);
    seenCodes.add(w.code);

    const fk = `${w.from[0]}::${w.from[1]}`;
    const tk = `${w.to[0]}::${w.to[1]}`;
    if (!pinSet.has(fk) || !pinSet.has(tk)) {
      invalidWireRefs.push(w.id);
    } else {
      wiredPinSet.add(fk);
      wiredPinSet.add(tk);
    }

    if (w.wireScope === 'INTERNAL_CABINET') internalCabinetWires++;
    else machineFieldWires++;

    if (w.conductorType === 'PE_EARTH') peEarthWires++;
    if (w.conductorType === 'SHIELDED' || w.conductorType === 'TWISTED_PAIR') {
      shieldedOrTwistedWires++;
    }

    // Rule: LRS-350-24 AC terminals must be inputs only, never source 220V to other units
    if (
      w.from[0] === 'lrs350_24' &&
      (w.from[1] === 'lrs_ac_l' || w.from[1] === 'lrs_ac_n')
    ) {
      lrsSourced220vWires.push(w.id);
    }

    // Rule: MC600AM Motor Run M must isolate through EK112T, never wire directly to VFD MI1/RUN
    if (w.from[0] === 'mc600am' && w.to[0] === 'power_valves' && w.to[1] === 'pv_mi1') {
      directMcToVfdRunWires.push(w.id);
    }
  }

  const mc = schema.components.find((c) => c.id === 'mc600am');
  let wiredMc600amPins = 0;
  let spareMc600amPins = 0;
  if (mc) {
    for (const p of mc.pins) {
      if (wiredPinSet.has(`mc600am::${p.id}`)) wiredMc600amPins++;
      else spareMc600amPins++;
    }
  }

  const unwiredMachineHarnessPins: string[] = [];
  for (const harnessId of ['billion_machine', 'mold_star_heaters']) {
    const comp = schema.components.find((c) => c.id === harnessId);
    if (!comp) continue;
    for (const p of comp.pins) {
      if (!wiredPinSet.has(`${comp.id}::${p.id}`)) {
        unwiredMachineHarnessPins.push(`${comp.id}::${p.id}`);
      }
    }
  }

  const totalPins = schema.components.reduce((acc, c) => acc + c.pins.length, 0);

  return {
    totalComponents: schema.components.length,
    totalPins,
    totalWires: schema.wires.length,
    internalCabinetWires,
    machineFieldWires,
    peEarthWires,
    shieldedOrTwistedWires,
    wiredMc600amPins,
    spareMc600amPins,
    unwiredMachineHarnessPins,
    invalidWireRefs,
    duplicateWireIds,
    duplicateWireCodes,
    lrsSourced220vWires,
    directMcToVfdRunWires,
  };
}

export function filterWireList(
  wires: readonly CabinetWire[],
  query: string,
  filter: WireListFilter,
): CabinetWire[] {
  const q = query.trim().toLowerCase();
  return wires.filter((w) => {
    if (filter === 'INTERNAL_CABINET' && w.wireScope !== 'INTERNAL_CABINET') {
      return false;
    }
    if (filter === 'MACHINE_FIELD' && w.wireScope !== 'MACHINE_FIELD') {
      return false;
    }
    if (
      filter === 'SHIELDED_PE' &&
      w.conductorType !== 'PE_EARTH' &&
      w.conductorType !== 'SHIELDED' &&
      w.conductorType !== 'TWISTED_PAIR'
    ) {
      return false;
    }
    if (!q) return true;
    const haystack = `${w.code} ${w.id} ${w.label} ${w.voltage} ${w.from.join(' ')} ${w.to.join(' ')} ${w.info}`.toLowerCase();
    return haystack.includes(q);
  });
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, ' ');
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export const WIRE_SCOPE_LABELS_AR: Record<WireScope, string> = {
  INTERNAL_CABINET: 'داخل الخزانة',
  MACHINE_FIELD: 'ميداني للآلة',
};

export const CONDUCTOR_TYPE_LABELS_AR: Record<WireConductorType, string> = {
  STANDARD: 'قياسي',
  SHIELDED: 'محصّن (Shielded)',
  TWISTED_PAIR: 'مجدول (Twisted Pair)',
  PE_EARTH: 'تأريض PE ⏚',
};

/**
 * Generates an Excel-compatible UTF-8 BOM RFC-4180 CSV wire schedule for workshop printing & auditing.
 */
export function generateWireListCsv(schema: CabinetSchema): string {
  const pinLookup = new Map<string, { compName: string; pinCode: string }>();
  for (const c of schema.components) {
    for (const p of c.pins) {
      pinLookup.set(`${c.id}::${p.id}`, { compName: c.name, pinCode: p.code });
    }
  }

  const header = [
    'Code',
    'Label',
    'Scope',
    'ConductorType',
    'Category',
    'Voltage',
    'FromComponent',
    'FromPin',
    'ToComponent',
    'ToPin',
    'Corridor',
    'ActiveSteps',
    'DiagnosticCheck',
  ];

  const rows = schema.wires.map((w) => {
    const fromMeta = pinLookup.get(`${w.from[0]}::${w.from[1]}`);
    const toMeta = pinLookup.get(`${w.to[0]}::${w.to[1]}`);
    return [
      w.code,
      w.label,
      w.wireScope,
      w.conductorType,
      w.category,
      w.voltage,
      fromMeta?.compName ?? w.from[0],
      fromMeta?.pinCode ?? w.from[1],
      toMeta?.compName ?? w.to[0],
      toMeta?.pinCode ?? w.to[1],
      w.corridor,
      w.activeSteps.join(';'),
      w.diagnosticCheck,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // UTF-8 BOM ensures Arabic text opens cleanly in Microsoft Excel
  return `\uFEFF${header.join(',')}\n${rows.join('\n')}`;
}
