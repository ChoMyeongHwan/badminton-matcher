import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
  action?: ToastAction;
}

export interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

/**
 * 모바일 하단 조작 영역(복귀/A승·B승/하단 탭)을 가리지 않도록
 * 상단 헤더 아래 슬림 플로팅 배너로 알림을 표시합니다.
 */
export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-50 flex justify-center px-3.5 md:top-5 md:left-64 lg:left-72"
    >
      <div
        className={cn(
          'pointer-events-auto flex w-full max-w-md items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 shadow-xl backdrop-blur-md',
          toast.type === 'success'
            ? 'border-volt/80 bg-arena-ink/95 text-white'
            : 'border-rose-500 bg-rose-950/95 text-white',
        )}
      >
        {toast.type === 'success' ? (
          <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-volt" />
        ) : (
          <AlertCircle className="h-4.5 w-4.5 shrink-0 text-rose-400" />
        )}
        <p className="flex-1 text-xs sm:text-sm font-bold leading-snug break-keep">
          {toast.text}
        </p>
        {toast.action && (
          <button
            type="button"
            onClick={() => {
              const runAction = toast.action?.onClick;
              onDismiss();
              runAction?.();
            }}
            className="shrink-0 rounded-lg bg-volt px-2.5 py-1.5 text-xs font-black text-arena-ink transition-colors hover:bg-volt-strong active:scale-[0.97]"
          >
            {toast.action.label}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="알림 닫기"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
