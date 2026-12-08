import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Crosshair,
  Droplets,
  FileText,
  Image as ImageIcon,
  Maximize2,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import type { MachinePartId } from '../data/machineSchema';
import {
  PREVENTIVE_INTERVALS,
  PREVENTIVE_LUBRICANTS,
  PREVENTIVE_MANUAL_SHEET_PHOTO_PATH,
  PREVENTIVE_PLAQUE_REAL_PHOTO_PATH,
  PREVENTIVE_TASKS,
  evaluatePreventiveDueStatus,
  type PreventiveIntervalId,
} from '../data/preventiveMaintenanceCatalog';
import { ImageLightboxModal } from './ImageLightboxModal';

export interface PreventiveMaintenanceModalProps {
  onClose: () => void;
  onFocusPart?: (partId: MachinePartId) => void;
}

type ModalTabId = 'schedule' | 'manual_sheet' | 'real_plaque';

const PRESET_HOUR_COUNTERS = [8, 50, 300, 1000, 3000, 15000] as const;

export const PreventiveMaintenanceModal: React.FC<PreventiveMaintenanceModalProps> = ({
  onClose,
  onFocusPart,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTabId>('schedule');
  const [intervalFilter, setIntervalFilter] = useState<PreventiveIntervalId | 'all'>('all');
  const [operatingHours, setOperatingHours] = useState<number>(300);
  const [zoomPhoto, setZoomPhoto] = useState<{
    src: string;
    title: string;
    subtitle: string;
  } | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !zoomPhoto) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, zoomPhoto]);

  const dueStatusList = useMemo(
    () => evaluatePreventiveDueStatus(operatingHours),
    [operatingHours],
  );
  const dueMap = useMemo(
    () => new Map(dueStatusList.map((d) => [d.interval, d])),
    [dueStatusList],
  );

  const visibleTasks = useMemo(
    () =>
      intervalFilter === 'all'
        ? PREVENTIVE_TASKS
        : PREVENTIVE_TASKS.filter((t) => t.interval === intervalFilter),
    [intervalFilter],
  );

  const dueCount = useMemo(
    () => dueStatusList.filter((d) => d.isDueNow).length,
    [dueStatusList],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preventive-doc-modal-title"
      data-testid="machine-manual-modal"
    >
      <button
        type="button"
        aria-label="إغلاق نافذة الصيانة الوقائية"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/85 backdrop-blur-md cursor-default"
      />

      <div
        dir="rtl"
        className="relative z-10 w-full max-w-5xl max-h-[90vh] flex flex-col rounded-[28px] border border-slate-200 bg-white/95 dark:border-slate-700/80 dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-950/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/12 border border-amber-500/35 dark:bg-amber-500/15 dark:border-amber-500/40 flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <h2
                id="preventive-doc-modal-title"
                className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate"
              >
                بطاقة ووثيقة الصيانة الوقائية الأصلية — BILLION H 485/140
              </h2>
              <p className="text-[11px] font-mono text-amber-700 dark:text-amber-300/90 truncate">
                5 – 2 – Entretien – Périodicités · feuillet 5–18 · édition 23/06/88 · H 280/90 à H 1925/300
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الوثيقة"
            data-testid="preventive-modal-close"
            className="w-10 h-10 rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 px-5 py-2.5 border-b border-slate-200 bg-slate-50/70 dark:border-slate-800/80 dark:bg-slate-900/90">
          <button
            type="button"
            data-testid="preventive-tab-schedule"
            onClick={() => setActiveTab('schedule')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'schedule'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'bg-slate-200/80 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>الجدول الوقائي حسب العداد (1–36)</span>
          </button>

          <button
            type="button"
            data-testid="preventive-tab-manual"
            onClick={() => setActiveTab('manual_sheet')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'manual_sheet'
                ? 'bg-sky-500 text-white dark:text-slate-950 shadow-sm'
                : 'bg-slate-200/80 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>وثيقة الدليل الكاملة (Feuillet 5–18)</span>
          </button>

          <button
            type="button"
            data-testid="preventive-tab-plaque"
            onClick={() => setActiveTab('real_plaque')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'real_plaque'
                ? 'bg-emerald-500 text-white dark:text-slate-950 shadow-sm'
                : 'bg-slate-200/80 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>البطاقة الملصقة على الآلة الحقيقية</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 tech-scroll">
          {activeTab === 'schedule' && (
            <>
              {/* Hour Meter Bar */}
              <div className="rounded-3xl border border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-950/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      عداد ساعات التشغيل (Compteur horaire)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/14 text-amber-800 border border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300">
                      {operatingHours.toLocaleString('en-US')} h
                    </span>
                    {dueCount > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/14 text-emerald-800 border border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                        {dueCount} دورية مستحقة الآن
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {PRESET_HOUR_COUNTERS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setOperatingHours(h)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                          operatingHours === h
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-200/80 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                        }`}
                      >
                        {h}h
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="range"
                  min={0}
                  max={15000}
                  step={10}
                  value={operatingHours}
                  onChange={(e) => setOperatingHours(Number(e.target.value))}
                  aria-label="عداد ساعات التشغيل للصيانة الوقائية"
                  className="w-full accent-amber-500 cursor-pointer"
                />

                {/* Lubricant Legend matching the authentic BILLION Mobil color plaque */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  {PREVENTIVE_LUBRICANTS.map((lub) => (
                    <div
                      key={lub.id}
                      className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/90 p-2.5 flex items-start gap-2.5"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full mt-0.5 shrink-0 ring-2 ring-slate-900/10 dark:ring-white/15"
                        style={{ backgroundColor: lub.swatchHex }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-mono font-extrabold text-slate-900 dark:text-slate-100">
                            {lub.brand}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {lub.grade}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300/90 leading-snug mt-0.5">
                          {lub.roleArabic}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Periodicity Filter Row */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIntervalFilter('all')}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    intervalFilter === 'all'
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                      : 'bg-slate-200/80 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  الكل (36 نقطة)
                </button>
                {PREVENTIVE_INTERVALS.map((iv) => {
                  const status = dueMap.get(iv.id);
                  const active = intervalFilter === iv.id;
                  return (
                    <button
                      key={iv.id}
                      type="button"
                      data-testid={`preventive-filter-${iv.id}`}
                      onClick={() => setIntervalFilter(iv.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors border cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : status?.isDueNow
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/45 dark:hover:bg-emerald-500/25'
                            : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-700'
                      }`}
                    >
                      {iv.id === 'specific' && <Star className="w-3 h-3" />}
                      <span>{iv.shortLabel}</span>
                      {status?.isDueNow && !active && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Tasks Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleTasks.map((task) => {
                  const meta = PREVENTIVE_INTERVALS.find((m) => m.id === task.interval);
                  const status = dueMap.get(task.interval);
                  return (
                    <div
                      key={task.id}
                      className={`rounded-3xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
                        status?.isDueNow
                          ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-500/45 dark:bg-emerald-950/20'
                          : 'border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/55'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {task.points.map((pt) => (
                              <span
                                key={pt}
                                className="inline-flex items-center justify-center min-w-[26px] h-[26px] px-1.5 rounded-full text-[11px] font-mono font-extrabold text-white shadow-sm"
                                style={{ backgroundColor: task.colorHex }}
                              >
                                {pt}
                              </span>
                            ))}
                          </div>
                          <span className="text-[11px] font-mono font-bold text-slate-700 bg-white px-2.5 py-0.5 rounded-full border border-slate-200 dark:text-slate-300 dark:bg-slate-800/90 dark:border-slate-700">
                            {meta?.shortLabel}
                          </span>
                        </div>

                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                          {task.arabicText}
                        </p>
                        <p
                          dir="ltr"
                          className="text-[11px] font-mono text-slate-500 dark:text-slate-400 leading-snug text-left"
                        >
                          {task.points.join(' - ')} — {task.frenchText}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                        {task.lubricant ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300">
                            <Droplets className="w-3 h-3" />
                            {task.lubricant}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500">
                            {meta?.arabicHeading}
                          </span>
                        )}

                        {onFocusPart && (
                          <button
                            type="button"
                            onClick={() => {
                              onFocusPart(task.partId);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-500/12 text-sky-700 hover:bg-sky-500/20 border border-sky-500/30 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-sky-500/20 dark:border-slate-700 transition-colors cursor-pointer"
                          >
                            <Crosshair className="w-3 h-3" />
                            <span>إظهار على 3D</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'manual_sheet' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    صفحة الدليل الأصلي — BILLION 5–2 Entretien – Périodicités (feuillet 5–18)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    تشمل جميع النقاط من 1 إلى 36 وجدول زيوت Mobil الموصى بها (édition 23/06/88).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setZoomPhoto({
                      src: PREVENTIVE_MANUAL_SHEET_PHOTO_PATH,
                      title: 'وثيقة الصيانة الوقائية BILLION — feuillet 5–18',
                      subtitle: '5 – 2 – Entretien – Périodicités · H 280/90 à H 1925/300',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-sky-500/14 text-sky-800 border border-sky-500/35 hover:bg-sky-500/22 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-500/40 dark:hover:bg-sky-500/30 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>تكبير الوثيقة</span>
                </button>
              </div>

              <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white p-2 overflow-hidden">
                <img
                  src={PREVENTIVE_MANUAL_SHEET_PHOTO_PATH}
                  alt="وثيقة الصيانة الوقائية الأصلية لآلة BILLION Feuillet 5-18"
                  className="w-full max-h-[64vh] object-contain mx-auto rounded-2xl"
                />
              </div>
            </div>
          )}

          {activeTab === 'real_plaque' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    البطاقة الملونة الملتصقة فعلياً على بدن آلة BILLION H 485/140
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    مخطط النقاط الملونة (8h / 50h / 300h / 1000h / 3000h / ★) المطابق للبطاقة المضافة على المجسم ثلاثي الأبعاد.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setZoomPhoto({
                      src: PREVENTIVE_PLAQUE_REAL_PHOTO_PATH,
                      title: 'البطاقة الوقائية الحقيقية الملتصقة ببدن آلة BILLION',
                      subtitle: 'Mobilux EP1 · Mobil Vactra 3 · Mobil DTE 25 HM 46',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-emerald-500/14 text-emerald-800 border border-emerald-500/35 hover:bg-emerald-500/22 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/40 dark:hover:bg-emerald-500/30 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>تكبير الصورة</span>
                </button>
              </div>

              <div className="rounded-3xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950 p-2 overflow-hidden">
                <img
                  src={PREVENTIVE_PLAQUE_REAL_PHOTO_PATH}
                  alt="البطاقة الوقائية الحقيقية الملصقة على آلة BILLION"
                  className="w-full max-h-[64vh] object-contain mx-auto rounded-2xl"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50/90 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950/75 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>
              BILLION préconise les lubrifiants <strong className="text-slate-900 dark:text-slate-200">Mobil</strong> — اضغط على البطاقة البيضاء على هيكل الآلة 3D في أي وقت لفتح هذا الدليل.
            </span>
          </div>
          <span className="font-mono text-slate-500">H90/300F · feuillet 5–18</span>
        </div>
      </div>

      {zoomPhoto && (
        <ImageLightboxModal
          src={zoomPhoto.src}
          alt={zoomPhoto.title}
          title={zoomPhoto.title}
          subtitle={zoomPhoto.subtitle}
          lightImageBg
          onClose={() => setZoomPhoto(null)}
        />
      )}
    </div>
  );
};
