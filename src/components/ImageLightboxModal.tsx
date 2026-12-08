import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ImageLightboxModalProps {
  src: string;
  alt: string;
  title?: string;
  subtitle?: string;
  footer?: string;
  testId?: string;
  lightImageBg?: boolean;
  onClose: () => void;
}

/**
 * Accessible full-screen photo lightbox modal shared across all 3D views & inspector panels.
 * Uses a native `<button>` backdrop and Escape key dismissal (zero clickable `<div>` handlers).
 */
export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  src,
  alt,
  title,
  subtitle,
  footer,
  testId,
  lightImageBg = false,
  onClose,
}) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title ?? alt}
      data-testid={testId}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="إغلاق معاينة الصورة"
        onClick={onClose}
        className="absolute inset-0 w-full h-full bg-black/85 backdrop-blur-sm cursor-default border-0 p-0"
      />
      <div className="relative z-10 max-w-4xl w-full max-h-[90vh] flex flex-col rounded-xl overflow-hidden border border-slate-700 bg-[#101722] shadow-2xl">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-[#0d131c]">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-100 truncate">
              {title ?? alt}
            </h3>
            {subtitle && (
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الصورة"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div
          className={`flex-1 overflow-auto p-3 flex items-center justify-center ${
            lightImageBg ? 'bg-white' : 'bg-[#090d14]'
          }`}
        >
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className={`max-h-[74vh] w-auto object-contain rounded-lg ${
              lightImageBg ? '' : 'border border-slate-800'
            }`}
          />
        </div>
        {footer && (
          <div className="px-4 py-2.5 text-xs text-slate-300 border-t border-slate-800 bg-[#0d1420]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
