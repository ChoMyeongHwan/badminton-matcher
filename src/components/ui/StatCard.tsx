import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: ReactNode;
  tone?: 'default' | 'court' | 'ink';
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<StatCardProps['tone']>, string> = {
  default: 'border-slate-200 bg-white',
  court: 'border-teal-300 bg-court-soft/80',
  ink: 'border-arena-ink/20 bg-white ring-1 ring-arena-ink/5',
};

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'default',
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border p-3.5 sm:p-4 shadow-xs transition-colors',
        TONE_CLASSES[tone],
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs sm:text-sm font-bold text-slate-600">{label}</span>
        {icon && <span className="text-slate-500">{icon}</span>}
      </div>
      <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
        <span className="text-2xl sm:text-3xl font-black tracking-tight text-arena-ink tabular-nums">
          {value}
        </span>
        {sublabel && <span className="text-xs font-semibold text-slate-600">{sublabel}</span>}
      </div>
    </div>
  );
}
