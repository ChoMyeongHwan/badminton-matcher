import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 md:bottom-6 md:left-64 lg:left-72"
    >
      <div
        className={cn(
          'pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border-2 px-4 py-3.5 shadow-xl',
          toast.type === 'success'
            ? 'border-emerald-500 bg-slate-950 text-white'
            : 'border-rose-500 bg-rose-950 text-white',
        )}
      >
        {toast.type === 'success' ? (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
        ) : (
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
        )}
        <p className="flex-1 text-sm font-bold leading-snug">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="알림 닫기"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
