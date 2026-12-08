import React, { useEffect, useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

/**
 * In-app PWA install trigger mounted in the top header.
 * Auto-hides when already running in standalone installed mode;
 * triggers native Chromium install prompt or displays an Arabic iOS Safari guide.
 */
export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuide]);

  if (isInstalled) return null;

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={isInstallable ? () => void install() : () => setShowGuide(true)}
        title="تثبيت التطبيق للعمل دون إنترنت"
        aria-label="تثبيت التطبيق"
        className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full bg-emerald-500/12 hover:bg-emerald-500/20 active:scale-[0.98] border border-emerald-600/25 text-xs font-semibold text-emerald-800 dark:bg-white/[0.08] dark:hover:bg-white/[0.15] dark:border-white/[0.12] dark:text-emerald-200 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300 shrink-0" />
        <span className="hidden 2xl:inline">تثبيت التطبيق</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          data-testid="pwa-install-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="إغلاق نافذة التثبيت"
            onClick={() => setShowGuide(false)}
            className="absolute inset-0 w-full h-full bg-black/75 cursor-default border-0 p-0"
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl oneui-floating-drawer p-5 space-y-4 text-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="pwa-install-guide-title"
                className="text-sm font-bold text-slate-900 dark:text-slate-100"
              >
                {isIOS
                  ? 'تثبيت التطبيق على iOS (العمل دون إنترنت)'
                  : 'تثبيت التوأم الرقمي للعمل دون إنترنت (Offline PWA)'}
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-900/[0.06] dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-2.5 list-decimal list-inside leading-relaxed">
                <li className="flex items-center gap-1.5">
                  <span>اضغط على زر المشاركة</span>
                  <Share className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 inline shrink-0" />
                  <span>في شريط متصفح Safari.</span>
                </li>
                <li>
                  مرّر للأسفل واختر{' '}
                  <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                </li>
                <li>
                  اضغط <strong>إضافة</strong> لتشغيل التوأم الرقمي للخزانة والآلة بوضع مستقل دون إنترنت.
                </li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-500/35 text-emerald-900 dark:bg-emerald-950/35 dark:border-emerald-500/40 dark:text-emerald-200">
                  تم تخزين جميع النماذج ثلاثية الأبعاد والأسلاك والصور المرجعية في ذاكرة المتصفح المحلية (Service Worker)، ويعمل التطبيق بالكامل حتى عند انقطاع الإنترنت.
                </div>
                <ol className="space-y-2 list-decimal list-inside">
                  <li>
                    في متصفح <strong>Chrome / Edge</strong>: اضغط على أيقونة التثبيت في شريط العنوان أو افتح قائمة المتصفح (⋮) واختر{' '}
                    <strong>تثبيت التطبيق (Install App)</strong>.
                  </li>
                  <li>
                    إذا كنت تفتح المعاينة داخل نافذة مضمّنة، افتح الرابط المباشر للتطبيق في تبويب مستقل لتفعيل التثبيت الفوري على سطح المكتب أو الهاتف.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
            >
              حسناً
            </button>
          </div>
        </div>
      )}
    </>
  );
};

/**
 * Non-intrusive connectivity banner displayed only when the browser is offline.
 */
export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      data-testid="offline-indicator"
      className="fixed top-[78px] right-4 z-30 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50/95 border border-amber-500/45 text-xs font-medium text-amber-950 dark:bg-[#1a1814]/90 dark:border-amber-400/60 dark:text-amber-200 backdrop-blur-xl shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
      <span>وضع عدم الاتصال (Offline) — يعمل التطبيق من الذاكرة المحلية</span>
    </div>
  );
};
