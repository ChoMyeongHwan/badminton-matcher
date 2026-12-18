import { cn } from '@/lib/cn';

export interface BrandLogoProps {
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * 파비콘·홈 화면 앱 아이콘과 통일된 셔틀매치 미니 코트 로고
 */
export function BrandLogo({ size = 'md', className }: BrandLogoProps) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl bg-emerald-600 shadow-sm ring-1 ring-emerald-400/50',
        size === 'sm' ? 'h-9 w-9 p-1.5' : 'h-11 w-11 p-2',
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 44 36" fill="none" className="h-full w-full">
        <rect
          x="1"
          y="1"
          width="42"
          height="34"
          rx="4"
          stroke="#ECFDF5"
          strokeWidth="2"
          fill="#059669"
        />
        <line
          x1="22"
          y1="1"
          x2="22"
          y2="35"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeDasharray="4 3"
        />
        <line x1="1" y1="18" x2="43" y2="18" stroke="#A7F3D0" strokeWidth="1.5" strokeOpacity="0.8" />
        <circle cx="11.5" cy="9.5" r="3.4" fill="#FFFFFF" />
        <circle cx="11.5" cy="26.5" r="3.4" fill="#FFFFFF" />
        <circle cx="32.5" cy="9.5" r="3.4" fill="#FDE047" />
        <circle cx="32.5" cy="26.5" r="3.4" fill="#FDE047" />
      </svg>
    </div>
  );
}
