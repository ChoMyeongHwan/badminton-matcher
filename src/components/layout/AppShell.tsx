import type { ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';
import { BottomNav } from '@/components/layout/BottomNav';
import { SidebarNav } from '@/components/layout/SidebarNav';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { NAV_ITEMS } from '@/constants/navigation';
import { formatTodayKoreanDate } from '@/lib/date';
import type { NavTabId } from '@/types';

export interface AppShellProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  onOpenGuide: () => void;
  clubName: string;
  activeCourtCount: number;
  totalCourtCount: number;
  attendingCount: number;
  waitingCount: number;
  completedMatchCount: number;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  onOpenGuide,
  clubName,
  activeCourtCount,
  totalCourtCount,
  attendingCount,
  waitingCount,
  completedMatchCount,
  children,
}: AppShellProps) {
  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-arena-canvas text-arena-ink">
      {/* 데스크톱/태블릿 좌측 사이드바 */}
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        clubName={clubName}
        activeCourtCount={activeCourtCount}
        totalCourtCount={totalCourtCount}
        attendingCount={attendingCount}
        waitingCount={waitingCount}
        completedMatchCount={completedMatchCount}
      />

      {/* 모바일 상단 고정 스코어보드 헤더 */}
      <header className="sticky top-0 z-30 border-b border-arena-line bg-arena-ink text-white shadow-md pt-safe md:hidden">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="sm" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="truncate text-sm font-black tracking-tight text-white">
                  {clubName}
                </h1>
                <span className="shrink-0 rounded-md bg-volt/15 px-1.5 py-0.5 text-[10px] font-black tracking-wide text-volt">
                  DropIn
                </span>
              </div>
              <p className="truncate text-[11px] font-semibold text-teal-300">
                {formatTodayKoreanDate()} · {currentNav.label}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-lg bg-volt px-2.5 py-1.5 text-xs font-black text-arena-ink shadow-xs tabular-nums">
              {activeCourtCount}/{totalCourtCount} 코트
            </span>
            <button
              type="button"
              onClick={onOpenGuide}
              aria-label="사용 설명서 열기"
              title="1분 사용 설명서"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-arena-line bg-arena-panel text-volt hover:bg-slate-800 active:scale-[0.96]"
            >
              <HelpCircle className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* 메인 콘텐츠 영역 */}
      <div className="md:pl-64 lg:pl-72">
        <main className="mx-auto w-full max-w-6xl px-3.5 pt-3.5 pb-28 sm:px-6 md:pt-7 md:pb-10">
          {/* 데스크톱 페이지 헤더 */}
          <div className="hidden md:flex md:items-end md:justify-between md:mb-6">
            <div>
              <h2 className="text-2xl font-black tracking-tight text-arena-ink">
                {currentNav.label}
              </h2>
              <p className="mt-1 text-sm font-semibold text-slate-600">
                {currentNav.description}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2 text-xs font-bold text-slate-600">
              <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-arena-ink shadow-xs tabular-nums">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-court ring-2 ring-court/25" />
                출석 {attendingCount}명 · 대기 {waitingCount}명
              </span>
              <button
                type="button"
                onClick={onOpenGuide}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-slate-200 bg-white px-3.5 text-xs font-black text-arena-ink shadow-xs transition-colors hover:border-court/60 hover:bg-court-soft"
              >
                <HelpCircle className="h-4 w-4 text-court" />
                사용법
              </button>
            </div>
          </div>

          {children}
        </main>
      </div>

      {/* 모바일 하단 고정 내비게이션 바 */}
      <BottomNav
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        activeCourtCount={activeCourtCount}
        attendingCount={attendingCount}
        completedMatchCount={completedMatchCount}
      />
    </div>
  );
}
