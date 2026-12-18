import {
  BookOpen,
  History,
  LayoutGrid,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { MatchTypeBadge } from '@/components/ui/MatchTypeBadge';
import { MATCH_TYPE_ORDER } from '@/constants/matchTypes';
import { NAV_ITEMS } from '@/constants/navigation';
import { cn } from '@/lib/cn';
import { formatTodayKoreanDate } from '@/lib/date';
import type { NavTabId } from '@/types';

const TAB_ICONS: Record<NavTabId, ComponentType<{ className?: string }>> = {
  courts: LayoutGrid,
  members: Users,
  history: History,
  settings: Settings,
};

export interface SidebarNavProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  onOpenGuide: () => void;
  clubName: string;
  activeCourtCount: number;
  totalCourtCount: number;
  attendingCount: number;
  waitingCount: number;
  completedMatchCount: number;
}

export function SidebarNav({
  activeTab,
  onSelectTab,
  onOpenGuide,
  clubName,
  activeCourtCount,
  totalCourtCount,
  attendingCount,
  waitingCount,
  completedMatchCount,
}: SidebarNavProps) {
  const badges: Partial<Record<NavTabId, string>> = {
    courts: `${activeCourtCount}/${totalCourtCount}`,
    members: `${attendingCount}명`,
    history: `${completedMatchCount}`,
  };

  return (
    <aside
      aria-label="주요 메뉴"
      className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 lg:w-72 md:flex-col bg-slate-950 text-white border-r border-slate-800"
    >
      {/* 브랜드 및 모임 헤더 */}
      <div className="px-5 pt-6 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <BrandLogo size="md" />
          <div className="min-w-0">
            <h1 className="truncate text-base font-black tracking-tight text-white">
              {clubName}
            </h1>
            <p className="text-xs font-semibold text-emerald-400">
              {formatTodayKoreanDate()} · 셔틀매치
            </p>
          </div>
        </div>

        {/* 실시간 현장 요약 스코어보드 */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-900 p-2.5 border border-slate-800">
          <div className="text-center">
            <div className="text-[11px] font-semibold text-slate-400">출석</div>
            <div className="mt-0.5 text-lg font-black text-white tabular-nums">
              {attendingCount}
            </div>
          </div>
          <div className="border-x border-slate-800 text-center">
            <div className="text-[11px] font-semibold text-slate-400">대기</div>
            <div className="mt-0.5 text-lg font-black text-amber-300 tabular-nums">
              {waitingCount}
            </div>
          </div>
          <div className="text-center">
            <div className="text-[11px] font-semibold text-slate-400">가동</div>
            <div className="mt-0.5 text-lg font-black text-emerald-400 tabular-nums">
              {activeCourtCount}/{totalCourtCount}
            </div>
          </div>
        </div>
      </div>

      {/* 네비게이션 버튼 */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = TAB_ICONS[item.id];
          const isActive = activeTab === item.id;
          const badge = badges[item.id];

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex w-full min-h-[52px] items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-all active:scale-[0.99]',
                isActive
                  ? 'bg-emerald-500 text-slate-950 font-black shadow-md'
                  : 'text-slate-300 font-bold hover:bg-slate-900 hover:text-white',
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={cn(
                    'h-5 w-5 shrink-0',
                    isActive ? 'text-slate-950' : 'text-slate-400',
                  )}
                />
                <span className="truncate text-sm">{item.label}</span>
              </span>
              {badge && (
                <span
                  className={cn(
                    'rounded-lg px-2 py-0.5 text-xs font-extrabold tabular-nums',
                    isActive
                      ? 'bg-slate-950/15 text-slate-950'
                      : 'bg-slate-800 text-slate-200',
                  )}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* 하단 사용 설명서 버튼 · 종목 범례 · 자동저장 표시 */}
      <div className="border-t border-slate-800 p-4 space-y-3">
        <button
          type="button"
          onClick={onOpenGuide}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 text-xs font-black text-emerald-300 transition-colors hover:bg-emerald-500/20"
        >
          <BookOpen className="h-4 w-4" />
          1분 사용 설명서 보기
        </button>

        <div>
          <p className="text-[11px] font-bold tracking-wider text-slate-400">종목 배지 구분</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MATCH_TYPE_ORDER.map((type) => (
              <MatchTypeBadge key={type} type={type} variant="solid" size="sm" />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 border border-slate-800">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>로그인 없음 · 이 기기에 자동 저장</span>
        </div>
      </div>
    </aside>
  );
}
