import { MATCH_TYPE_META } from '@/constants/matchTypes';
import { cn } from '@/lib/cn';
import type { MatchType } from '@/types';

export interface MatchTypeBadgeProps {
  type: MatchType;
  variant?: 'solid' | 'soft';
  size?: 'sm' | 'md' | 'lg';
  showDot?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<MatchTypeBadgeProps['size']>, string> = {
  sm: 'px-2 py-0.5 text-xs gap-1.5',
  md: 'px-2.5 py-1 text-xs sm:text-sm gap-1.5',
  lg: 'px-3 py-1.5 text-sm gap-2',
};

/**
 * 종목별 고대비 배지
 * - 남복(MD): 블루
 * - 여복(WD): 핑크/로즈
 * - 혼복(XD): 퍼플/바이올렛
 */
export function MatchTypeBadge({
  type,
  variant = 'solid',
  size = 'md',
  showDot = false,
  className,
}: MatchTypeBadgeProps) {
  const theme = MATCH_TYPE_META[type];

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-lg border font-extrabold tracking-tight whitespace-nowrap',
        variant === 'solid' ? theme.solidClass : theme.softClass,
        SIZE_CLASSES[size],
        className,
      )}
    >
      {showDot && (
        <span
          className={cn(
            'h-2 w-2 rounded-full',
            variant === 'solid' ? 'bg-white' : theme.accentDotClass,
          )}
          aria-hidden="true"
        />
      )}
      {theme.label}
    </span>
  );
}
