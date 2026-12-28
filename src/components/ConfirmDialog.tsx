import { X } from 'lucide-react';
import { Language } from '../i18n/translations';

interface ConfirmDialogProps {
  isOpen: boolean;
  lang?: Language;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  lang = 'ar',
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#06071b]/60 backdrop-blur-xs animate-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="relative w-full max-w-md glass-modal rounded-3xl p-6 space-y-4 animate-modal">
        <button
          type="button"
          onClick={onCancel}
          aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
          className={`absolute top-4 ${lang === 'ar' ? 'left-4' : 'right-4'} p-1.5 rounded-full glass-control text-[#3e405e] dark:text-[#9bb5c4] hover:brightness-95 cursor-pointer`}
        >
          <X className="w-4 h-4" />
        </button>

        <h3
          id="confirm-title"
          className={`font-display text-lg font-bold text-[#06071b] dark:text-[#e8f2f8] ${
            lang === 'ar' ? 'pl-8' : 'pr-8'
          }`}
        >
          {title}
        </h3>
        <p className="text-sm text-[#3e405e] dark:text-[#9bb5c4] leading-relaxed">{description}</p>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-2xl border border-[#dcdef2] dark:border-[#1d313b] bg-[#FFFFFF] dark:bg-[#050d10] text-xs font-semibold text-[#06071b] dark:text-[#e8f2f8] hover:bg-[#eef0fb] dark:hover:bg-[#13232b] transition-colors cursor-pointer"
          >
            {cancelLabel || (lang === 'ar' ? 'إلغاء' : 'Cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-2xl text-xs font-semibold transition-colors cursor-pointer ${
              destructive
                ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                : 'btn-gradient'
            }`}
          >
            {confirmLabel || (lang === 'ar' ? 'تأكيد' : 'Confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
