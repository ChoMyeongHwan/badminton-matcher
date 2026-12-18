import { SKILL_GRADE_META } from '@/constants/matchTypes';
import { cn } from '@/lib/cn';
import type { SkillGrade } from '@/types';

export interface GradeBadgeProps {
  grade: SkillGrade;
  size?: 'sm' | 'md';
  className?: string;
}

export function GradeBadge({ grade, size = 'sm', className }: GradeBadgeProps) {
  const meta = SKILL_GRADE_META[grade];

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-md border font-bold tracking-tight whitespace-nowrap',
        meta.badgeClass,
        size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs',
        className,
      )}
    >
      {meta.label}
    </span>
  );
}
