import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';

export type ConfirmModalVariant = 'danger' | 'warning' | 'primary';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  highlightLabel?: string | null;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmModalVariant;
  isLoading?: boolean;
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
}

const VARIANT_CONFIG: Record<
  ConfirmModalVariant,
  {
    iconWrap: string;
    confirmBtn: string;
    highlightBox: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  danger: {
    iconWrap:
      'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/70',
    confirmBtn:
      'bg-red-600 hover:bg-red-700 text-white focus-visible:ring-red-500/40',
    highlightBox:
      'bg-red-50/90 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-red-900 dark:text-red-100',
    Icon: AlertTriangle,
  },
  warning: {
    iconWrap:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    confirmBtn:
      'bg-amber-600 hover:bg-amber-700 text-white focus-visible:ring-amber-500/40',
    highlightBox:
      'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-100',
    Icon: AlertTriangle,
  },
  primary: {
    iconWrap:
      'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    confirmBtn:
      'bg-emerald-600 hover:bg-emerald-700 text-white focus-visible:ring-emerald-500/40',
    highlightBox:
      'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-100',
    Icon: CheckCircle2,
  },
};

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  description,
  highlightLabel,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  isLoading = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onCancel]);

  if (!isOpen || typeof document === 'undefined') return null;

  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.danger;
  const IconComponent = cfg.Icon || Info;

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-description"
      onClick={() => {
        if (!isLoading) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${cfg.iconWrap}`}
            >
              <IconComponent className="w-5 h-5" />
            </div>

            <div className="flex-1 min-w-0">
              <h3
                id="confirm-modal-title"
                className="text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug"
              >
                {title}
              </h3>
              <p
                id="confirm-modal-description"
                className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed"
              >
                {description}
              </p>
            </div>

            <button
              type="button"
              onClick={onCancel}
              disabled={isLoading}
              aria-label="Fechar janela de confirmação"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {highlightLabel && (
            <div className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold ${cfg.highlightBox}`}>
              {highlightLabel}
            </div>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              disabled={isLoading}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {cancelLabel}
            </button>

            <button
              type="button"
              onClick={() => {
                void onConfirm();
              }}
              disabled={isLoading}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 whitespace-nowrap ${cfg.confirmBtn}`}
            >
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isLoading ? 'Processando...' : confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
