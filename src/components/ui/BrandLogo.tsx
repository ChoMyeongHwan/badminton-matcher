import { useId } from 'react';
import { cn } from '@/lib/cn';

export interface BrandLogoProps {
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * 파비콘·홈 화면 앱 아이콘과 통일된 드롭인(DropIn) 드롭샷 셔틀콕 엠블럼
 */
export function BrandLogo({ size = 'md', className }: BrandLogoProps) {
  const uid = useId();
  const bgId = `${uid}-bg`;
  const arcId = `${uid}-arc`;

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-arena-panel shadow-sm ring-1 ring-volt/40',
        size === 'sm' ? 'h-9 w-9' : 'h-11 w-11',
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" fill="none" className="h-full w-full">
        <defs>
          <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#152542" />
            <stop offset="100%" stopColor="#0B1220" />
          </linearGradient>
          <linearGradient id={arcId} x1="10" y1="30" x2="34" y2="17" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.18" />
            <stop offset="55%" stopColor="#2DD4BF" />
            <stop offset="100%" stopColor="#B4F439" />
          </linearGradient>
        </defs>

        <rect width="64" height="64" rx="14" fill={`url(#${bgId})`} />

        {/* 코트 네트 라인 + 착지 포인트 */}
        <line
          x1="11"
          y1="51"
          x2="53"
          y2="51"
          stroke="#2DD4BF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeOpacity="0.4"
        />
        <line
          x1="15"
          y1="51"
          x2="36"
          y2="51"
          stroke="#2DD4BF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
        <circle cx="48.5" cy="51" r="4.8" fill="#B4F439" fillOpacity="0.22" />
        <circle cx="48.5" cy="51" r="2.3" fill="#B4F439" />

        {/* 드롭샷 궤적 아크 */}
        <path
          d="M11 33 C14 14, 27 11, 35 19"
          stroke={`url(#${arcId})`}
          strokeWidth="3.6"
          strokeLinecap="round"
        />

        {/* 3갈래 깃털 셔틀콕 */}
        <g transform="translate(39 33) rotate(48)">
          <path d="M-15.5 -9.5 L-4.2 -3.6 L-4.2 -1.6 L-14.2 -4.8 Z" fill="#D9F99D" />
          <path d="M-17 -2.1 L-4.2 -1.1 L-4.2 1.1 L-17 2.1 Z" fill="#FFFFFF" />
          <path d="M-15.5 9.5 L-14.2 4.8 L-4.2 1.6 L-4.2 3.6 Z" fill="#D9F99D" />
          <rect x="-4.4" y="-4.8" width="2.8" height="9.6" rx="1.3" fill="#14B8A6" />
          <path
            d="M-0.9 -4.8 H2.2 C5.5 -4.8 7.8 -2.7 7.8 0 C7.8 2.7 5.5 4.8 2.2 4.8 H-0.9 Z"
            fill="#B4F439"
          />
          <circle cx="3.3" cy="-1.5" r="1.25" fill="#FFFFFF" fillOpacity="0.9" />
        </g>
      </svg>
    </div>
  );
}
