import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Cable,
  Cpu,
  Cog,
  GitBranch,
  Search,
  X,
} from 'lucide-react';
import {
  Mc600amIoCell,
  Mc600amLiveIoSnapshot,
} from '../state/mc600amLiveIo';
import { MachineTargetRef } from '../data/crossWorkspaceLink';
import type { AppLocale } from '../utils/workspaceLocales';

export interface Mc600amLiveIoCheckModalProps {
  open: boolean;
  onClose: () => void;
  locale: AppLocale;
  snapshot: Mc600amLiveIoSnapshot;
  sourceMode: 'MACHINE' | 'ARMOIRE';
  onChangeSourceMode: (mode: 'MACHINE' | 'ARMOIRE') => void;
  machineCycleHint: string;
  armoireCycleHint: string;
  onJumpToArmoire: (pinId: string) => void;
  onJumpToCabling: (pinId: string) => void;
  onJumpToMachine: (target: MachineTargetRef) => void;
}

const INPUT_BANKS = ['X00–X07', 'X10–X17', 'X20–X27', 'X30–X37'] as const;
const OUTPUT_BANKS = ['Y00–Y07', 'Y10–Y17', 'Y20–Y27', 'Y30–Y32'] as const;

export const Mc600amLiveIoCheckModal: React.FC<
  Mc600amLiveIoCheckModalProps
> = ({
  open,
  onClose,
  locale,
  snapshot,
  sourceMode,
  onChangeSourceMode,
  machineCycleHint,
  armoireCycleHint,
  onJumpToArmoire,
  onJumpToCabling,
  onJumpToMachine,
}) => {
  const isAr = locale === 'ar';
  const [filterMode, setFilterMode] = useState<'ALL' | 'ACTIVE' | 'FAULT'>(
    'ALL',
  );
  const [query, setQuery] = useState('');
  const [selectedCell, setSelectedCell] = useState<Mc600amIoCell | null>(null);

  const matchesFilter = (cell: Mc600amIoCell): boolean => {
    if (filterMode === 'ACTIVE' && cell.state !== 'ON' && cell.state !== 'PULSE') {
      return false;
    }
    if (filterMode === 'FAULT' && cell.state !== 'FAULT') {
      return false;
    }
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      cell.code.toLowerCase().includes(q) ||
      cell.labelFr.toLowerCase().includes(q) ||
      cell.labelAr.toLowerCase().includes(q) ||
      cell.linkedTag.toLowerCase().includes(q)
    );
  };

  const activeSelectedCell = useMemo(() => {
    if (!selectedCell) return snapshot.inputs[0] ?? null;
    const all = [...snapshot.inputs, ...snapshot.outputs, ...snapshot.auxChannels];
    return all.find((c) => c.pinId === selectedCell.pinId) ?? selectedCell;
  }, [selectedCell, snapshot]);

  if (!open) return null;

  const renderLedDot = (state: Mc600amIoCell['state']) => {
    if (state === 'FAULT') {
      return (
        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.9)] animate-pulse shrink-0" />
      );
    }
    if (state === 'PULSE') {
      return (
        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)] animate-ping shrink-0" />
      );
    }
    if (state === 'ON') {
      return (
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)] shrink-0" />
      );
    }
    return (
      <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600/70 shrink-0" />
    );
  };

  const renderCell = (cell: Mc600amIoCell) => {
    const isSel = activeSelectedCell?.pinId === cell.pinId;
    const toneClass =
      cell.state === 'FAULT'
        ? 'bg-rose-500/14 border-rose-500/45 text-rose-900 dark:text-rose-100'
        : cell.state === 'PULSE'
          ? 'bg-amber-500/14 border-amber-500/45 text-amber-950 dark:text-amber-100'
          : cell.state === 'ON'
            ? 'bg-emerald-500/14 border-emerald-500/45 text-emerald-950 dark:text-emerald-100'
            : 'bg-slate-900/[0.03] dark:bg-white/[0.035] border-slate-900/[0.08] dark:border-white/[0.08] text-slate-700 dark:text-slate-300';

    return (
      <button
        key={cell.pinId}
        type="button"
        data-testid={`io-matrix-cell-${cell.code}`}
        data-io-state={cell.state}
        onClick={() => setSelectedCell(cell)}
        className={`text-start px-2.5 py-2 rounded-xl border transition-all cursor-pointer flex flex-col gap-1 ${toneClass} ${
          isSel ? 'ring-2 ring-sky-500 dark:ring-sky-400' : 'hover:brightness-95 dark:hover:brightness-110'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5 w-full" dir="ltr">
          <div className="flex items-center gap-1.5 min-w-0">
            {renderLedDot(cell.state)}
            <span className="font-mono text-[11px] font-bold tracking-tight">
              {cell.code}
            </span>
          </div>
          {cell.linkedTag && (
            <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-black/[0.07] dark:bg-white/[0.1] truncate max-w-[78px]">
              {cell.linkedTag}
            </span>
          )}
        </div>
        <div className="text-[10px] leading-snug line-clamp-2 opacity-90">
          {isAr ? cell.labelAr : cell.labelFr}
        </div>
      </button>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PORCHESON MC600AM Input / Output Check"
      data-testid="mc600am-live-io-modal"
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-slate-950/60 backdrop-blur-md"
    >
      <div className="w-full max-w-[1160px] max-h-[92vh] oneui-dock-shell rounded-[28px] overflow-hidden flex flex-col border border-slate-900/15 dark:border-white/15 shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-900/[0.08] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 inline-flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-50 truncate">
                {isAr
                  ? 'شاشة فحص المداخل والمخارج الحية — PORCHESON MC600AM'
                  : 'Matrice Diagnostic I/O Temps Réel — PORCHESON MC600AM'}
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                {sourceMode === 'MACHINE' ? machineCycleHint : armoireCycleHint}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Source Toggle */}
            <div className="oneui-capsule-track rounded-full p-1 inline-flex items-center gap-1 text-[11px] font-semibold">
              <button
                type="button"
                data-testid="io-source-machine-btn"
                onClick={() => onChangeSourceMode('MACHINE')}
                className={`h-7 px-3 rounded-full inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  sourceMode === 'MACHINE'
                    ? 'oneui-active-capsule'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Cog className="w-3 h-3" />
                <span>{isAr ? 'محاكاة الآلة 3D' : 'Machine 3D Live'}</span>
              </button>
              <button
                type="button"
                data-testid="io-source-armoire-btn"
                onClick={() => onChangeSourceMode('ARMOIRE')}
                className={`h-7 px-3 rounded-full inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  sourceMode === 'ARMOIRE'
                    ? 'oneui-active-capsule'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Activity className="w-3 h-3" />
                <span>{isAr ? 'دورة الخزانة' : 'Cycle Armoire'}</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="close-mc600am-io-modal"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق النافذة' : 'Fermer'}
              className="w-8 h-8 rounded-full bg-slate-900/[0.06] hover:bg-slate-900/[0.12] dark:bg-white/[0.08] dark:hover:bg-white/[0.15] text-slate-700 dark:text-slate-200 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary & Filters Bar */}
        <div className="px-4 sm:px-5 py-2.5 bg-slate-900/[0.025] dark:bg-white/[0.025] border-b border-slate-900/[0.07] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 font-mono" dir="ltr">
              IN ON: {snapshot.activeInputCount}/32
            </span>
            <span className="px-2.5 py-1 rounded-full bg-sky-500/12 border border-sky-500/30 text-sky-800 dark:text-sky-200 font-mono" dir="ltr">
              OUT ON: {snapshot.activeOutputCount}/27
            </span>
            {snapshot.faultCount > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-800 dark:text-rose-200 font-mono inline-flex items-center gap-1" dir="ltr">
                <AlertTriangle className="w-3 h-3" />
                FAULT: {snapshot.faultCount}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
            <div className="oneui-capsule-track rounded-full p-0.5 inline-flex text-[11px] font-semibold">
              {(['ALL', 'ACTIVE', 'FAULT'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterMode(f)}
                  className={`h-7 px-2.5 rounded-full cursor-pointer transition-colors ${
                    filterMode === f
                      ? 'oneui-active-capsule'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f === 'ALL'
                    ? isAr
                      ? 'الكل'
                      : 'Tous'
                    : f === 'ACTIVE'
                      ? isAr
                        ? 'مُضاءة'
                        : 'Actifs'
                      : isAr
                        ? 'أعطال'
                        : 'Défauts'}
                </button>
              ))}
            </div>

            <div className="relative w-44 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isAr ? 'بحث X00, YV3, FC1...' : 'Filtrer X00, YV3, FC1...'
                }
                className="w-full h-8 ps-8 pe-3 rounded-full bg-white/85 dark:bg-black/40 border border-slate-900/[0.1] dark:border-white/[0.12] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
              />
            </div>
          </div>
        </div>

        {/* Scrollable Matrix Body */}
        <div className="flex-1 overflow-y-auto tech-scroll p-4 sm:p-5 space-y-5">
          {/* AUX Bar: Heaters / Motor / Lube / Proportional */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {isAr
                ? 'مخارج التسخين والمحرك والتناسبيات (T0/T3/M/OIL & ±P1/±F1/±P2)'
                : 'Sorties Chauffage, Moteur & Proportionnelles (T0/T3/M/OIL & ±P1/±F1/±P2)'}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {snapshot.auxChannels.filter(matchesFilter).map(renderCell)}
            </div>
          </section>

          {/* Two Columns: Input Check 1–4 (X00–X37) & Output Check 1–4 (Y00–Y32) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* INPUT CHECK */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wide">
                  {isAr
                    ? 'Input Check 1–4 · المداخل الرقمية (X00–X37)'
                    : 'Input Check 1–4 · Entrées Numériques (X00–X37)'}
                </h3>
                <span className="text-[10.5px] font-mono text-slate-500" dir="ltr">
                  32 Points
                </span>
              </div>

              {INPUT_BANKS.map((bank) => {
                const cells = snapshot.inputs.filter(
                  (c) => c.bank === bank && matchesFilter(c),
                );
                if (cells.length === 0) return null;
                return (
                  <div
                    key={bank}
                    className="rounded-2xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-slate-900/[0.015] dark:bg-white/[0.02] p-2.5 space-y-2"
                  >
                    <div
                      className="text-[10.5px] font-mono font-bold text-slate-500 dark:text-slate-400 px-1"
                      dir="ltr"
                    >
                      {bank}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {cells.map(renderCell)}
                    </div>
                  </div>
                );
              })}
            </section>

            {/* OUTPUT CHECK */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-sky-800 dark:text-sky-300 uppercase tracking-wide">
                  {isAr
                    ? 'Output Check 1–4 · مخارج الصمامات (Y00–Y32)'
                    : 'Output Check 1–4 · Sorties Électrovannes (Y00–Y32)'}
                </h3>
                <span className="text-[10.5px] font-mono text-slate-500" dir="ltr">
                  27 Points
                </span>
              </div>

              {OUTPUT_BANKS.map((bank) => {
                const cells = snapshot.outputs.filter(
                  (c) => c.bank === bank && matchesFilter(c),
                );
                if (cells.length === 0) return null;
                return (
                  <div
                    key={bank}
                    className="rounded-2xl border border-slate-900/[0.07] dark:border-white/[0.08] bg-slate-900/[0.015] dark:bg-white/[0.02] p-2.5 space-y-2"
                  >
                    <div
                      className="text-[10.5px] font-mono font-bold text-slate-500 dark:text-slate-400 px-1"
                      dir="ltr"
                    >
                      {bank}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {cells.map(renderCell)}
                    </div>
                  </div>
                );
              })}
            </section>
          </div>
        </div>

        {/* Selected Cell Action Footer */}
        {activeSelectedCell && (
          <div className="px-4 sm:px-5 py-3 border-t border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-900/[0.03] dark:bg-white/[0.04] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {renderLedDot(activeSelectedCell.state)}
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <span className="font-mono" dir="ltr">
                    {activeSelectedCell.code}
                  </span>
                  {activeSelectedCell.linkedTag && (
                    <span
                      className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-900/[0.07] dark:bg-white/[0.1]"
                      dir="ltr"
                    >
                      {activeSelectedCell.linkedTag}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[520px]">
                  {isAr ? activeSelectedCell.labelAr : activeSelectedCell.labelFr}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="io-jump-armoire-btn"
                onClick={() => {
                  onJumpToArmoire(activeSelectedCell.pinId);
                  onClose();
                }}
                className="h-8 px-3 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[11px] font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>{isAr ? 'تتبّع في الخزانة 3D' : 'Tracer Armoire 3D'}</span>
              </button>

              <button
                type="button"
                data-testid="io-jump-cabling-btn"
                onClick={() => {
                  onJumpToCabling(activeSelectedCell.pinId);
                  onClose();
                }}
                className="h-8 px-3 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Cable className="w-3.5 h-3.5" />
                <span>
                  {isAr ? 'فتح في محرر الكابلاج' : 'Éditeur Câblage'}
                </span>
              </button>

              {activeSelectedCell.machineTarget && (
                <button
                  type="button"
                  data-testid="io-jump-machine-btn"
                  onClick={() => {
                    onJumpToMachine(activeSelectedCell.machineTarget!);
                    onClose();
                  }}
                  className="h-8 px-3 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-[11px] font-bold text-rose-900 dark:text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Cog className="w-3.5 h-3.5" />
                  <span>
                    {isAr ? 'عرض في الآلة 3D' : 'Voir sur Machine 3D'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
