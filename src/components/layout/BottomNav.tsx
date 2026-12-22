import { History, LayoutGrid, Settings, Users } from 'lucide-react';
import type { ComponentType } from 'react';
import { NAV_ITEMS } from '@/constants/navigation';
import { cn } from '@/lib/cn';
import type { NavTabId } from '@/types';

const TAB_ICONS: Record<NavTabId, ComponentType<{ className?: string }>> = {
  courts: LayoutGrid,
  members: Users,
  history: History,
  settings: Settings,
};

export interface BottomNavProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  activeCourtCount: number;
  attendingCount: number;
  completedMatchCount: number;
}

/**
 * 모바일 전용 하단 고정 내비게이션 바
 * 사이드바와 동일한 배지 기준(가동 코트 / 오늘 출석 / 완료 경기)을 표시합니다.
 */
export function BottomNav({
  activeTab,
  onSelectTab,
  activeCourtCount,
  attendingCount,
  completedMatchCount,
}: BottomNavProps) {
  return (
    <nav
      aria-label="하단 내비게이션"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md shadow-[0_-6px_24px_rgba(11,18,32,0.10)] pb-safe md:hidden"
    >
      <div className="grid grid-cols-4">
        {NAV_ITEMS.map((item) => {
          const Icon = TAB_ICONS[item.id];
          const isActive = activeTab === item.id;
          const dotBadge =
            item.id === 'courts' && activeCourtCount > 0
              ? String(activeCourtCount)
              : item.id === 'members' && attendingCount > 0
                ? String(attendingCount)
                : item.id === 'history' && completedMatchCount > 0
                  ? String(completedMatchCount)
                  : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative flex min-h-[64px] flex-col items-center justify-center gap-1 px-1 pt-2 pb-1.5 transition-colors active:bg-slate-100',
                isActive ? 'text-arena-ink' : 'text-slate-500',
              )}
            >
              {/* 상단 활성 인디케이터 바 */}
              {isActive && (
                <span
                  className="absolute top-0 left-3.5 right-3.5 h-1 rounded-b-full bg-court"
                  aria-hidden="true"
                />
              )}
              <span
                className={cn(
                  'relative flex h-8 w-12 items-center justify-center rounded-xl transition-colors',
                  isActive ? 'bg-court-soft text-court-strong' : 'text-slate-500',
                )}
              >
                <Icon className="h-5 w-5" />
                {dotBadge && (
                  <span
                    className={cn(
                      'absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-black tabular-nums',
                      isActive ? 'bg-arena-ink text-volt' : 'bg-arena-ink text-white',
                    )}
                  >
                    {dotBadge}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  'text-[11px] leading-none tracking-tight',
                  isActive ? 'font-black text-arena-ink' : 'font-bold text-slate-600',
                )}
              >
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
