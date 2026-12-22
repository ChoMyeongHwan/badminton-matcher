import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  LayoutGrid,
  ListOrdered,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { StatCard } from '@/components/ui/StatCard';
import { CourtCard } from '@/features/courts/CourtCard';
import { isSameSwapSlot } from '@/features/courts/swapSlot';
import { QueuedMatchCard } from '@/features/courts/QueuedMatchCard';
import { WaitingQueuePanel } from '@/features/courts/WaitingQueuePanel';
import type { ActionResult, ClubStore } from '@/hooks/useClubStore';
import { cn } from '@/lib/cn';
import type { Court, MatchScore, RequestedMatchType, SwapSlot } from '@/types';

export interface CourtsPageProps {
  store: ClubStore;
  onLoadSample: () => void;
  onNotify: (result: ActionResult) => void;
  onGoToMembers: () => void;
}

export function CourtsPage({
  store,
  onLoadSample,
  onNotify,
  onGoToMembers,
}: CourtsPageProps) {
  const [now, setNow] = useState(() => Date.now());
  const [selectedSlot, setSelectedSlot] = useState<SwapSlot | null>(null);
  const [cancelCourtTarget, setCancelCourtTarget] = useState<Court | null>(null);
  const waitingSectionRef = useRef<HTMLDivElement | null>(null);

  // 실시간 MM:SS 코트 타이머 (1초 간격 갱신)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // ESC 키로 탭-투-스왑 선택 해제
  useEffect(() => {
    if (!selectedSlot) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedSlot(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedSlot]);

  const waitingCounts = {
    total: store.waitingMembers.length,
    male: store.waitingMembers.filter((member) => member.gender === 'M').length,
    female: store.waitingMembers.filter((member) => member.gender === 'F').length,
  };

  const canCreateMD = waitingCounts.male >= 4;
  const canCreateWD = waitingCounts.female >= 4;
  const canCreateXD = waitingCounts.male >= 2 && waitingCounts.female >= 2;
  const canCreateAUTO = waitingCounts.total >= 4;

  const firstIdleCourt = store.courts.find((court) => court.status === 'idle') ?? null;

  const activeSelectedSlot = (() => {
    if (!selectedSlot) {
      return null;
    }
    if (selectedSlot.source === 'court') {
      const court = store.courts.find((item) => item.id === selectedSlot.courtId);
      if (
        !court?.currentMatch ||
        court.currentMatch[selectedSlot.team][selectedSlot.slotIndex] !== selectedSlot.memberId
      ) {
        return null;
      }
      return selectedSlot;
    }
    if (selectedSlot.source === 'queue') {
      const queued = store.queuedMatches.find((item) => item.id === selectedSlot.queueMatchId);
      if (!queued || queued[selectedSlot.team][selectedSlot.slotIndex] !== selectedSlot.memberId) {
        return null;
      }
      return selectedSlot;
    }
    return null;
  })();

  const selectedMember = activeSelectedSlot
    ? store.memberMap.get(activeSelectedSlot.memberId) ?? null
    : null;

  const handleSelectMatchSlot = (slot: SwapSlot) => {
    if (!activeSelectedSlot) {
      setSelectedSlot(slot);
      return;
    }
    if (isSameSwapSlot(activeSelectedSlot, slot)) {
      setSelectedSlot(null);
      return;
    }
    const result = store.swapPlayers(activeSelectedSlot, slot);
    onNotify(result);
    setSelectedSlot(null);
  };

  const handleSelectWaitingForSwap = (memberId: string) => {
    if (!activeSelectedSlot) {
      return;
    }
    const result = store.swapPlayers(activeSelectedSlot, {
      source: 'waiting',
      memberId,
    });
    onNotify(result);
    setSelectedSlot(null);
  };

  const handleScrollToWaiting = () => {
    waitingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCreateMatch = (requestedType: RequestedMatchType) => {
    setSelectedSlot(null);
    onNotify(store.createMatch(requestedType));
  };

  const handleAutoMatchCourt = (courtId: string, requestedType?: RequestedMatchType) => {
    setSelectedSlot(null);
    onNotify(store.autoMatchCourt(courtId, requestedType));
  };

  const handleDeployNextQueueToCourt = (courtId: string) => {
    const nextQueued = store.queuedMatches[0];
    if (!nextQueued) {
      return;
    }
    setSelectedSlot(null);
    onNotify(store.deployQueuedMatch(nextQueued.id, courtId));
  };

  const handleDeployQueuedMatch = (queueMatchId: string) => {
    setSelectedSlot(null);
    onNotify(store.deployQueuedMatch(queueMatchId));
  };

  const handleCancelQueuedMatch = (queueMatchId: string) => {
    setSelectedSlot(null);
    onNotify(store.cancelQueuedMatch(queueMatchId));
  };

  const handleCompleteMatch = (courtId: string, score?: MatchScore) => {
    setSelectedSlot(null);
    const result = store.completeCourtMatch(courtId, score);
    if (result.ok && result.canUndoComplete) {
      onNotify({
        ...result,
        action: {
          label: '되돌리기',
          onClick: () => onNotify(store.undoLastCompletedMatch()),
        },
      });
      return;
    }
    onNotify(result);
  };

  const handleRequestCancelMatch = (courtId: string) => {
    const target = store.courts.find((court) => court.id === courtId) ?? null;
    if (!target?.currentMatch) {
      return;
    }
    setCancelCourtTarget(target);
  };

  const handleConfirmCancelMatch = () => {
    if (!cancelCourtTarget) {
      return;
    }
    setSelectedSlot(null);
    onNotify(store.cancelCourtMatch(cancelCourtTarget.id));
    setCancelCourtTarget(null);
  };

  const handleToggleResting = (memberId: string) => {
    onNotify(store.toggleResting(memberId));
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 빈 모임 시작 안내 카드 (회원이 없을 때만 표시) */}
      {store.members.length === 0 && (
        <section
          aria-label="처음 시작 안내"
          className="rounded-2xl border-2 border-volt/70 bg-arena-ink p-4 sm:p-5 text-white shadow-md space-y-3.5"
        >
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-volt/15 px-2.5 py-0.5 text-[11px] font-black text-volt">
              처음 오셨나요? · DropIn
            </span>
            <h3 className="mt-1.5 text-base sm:text-lg font-black tracking-tight text-white">
              우리 모임 회원을 등록하거나 샘플 16명으로 바로 체험해 보세요
            </h3>
            <p className="mt-1 text-xs sm:text-sm font-medium text-slate-300">
              회원가입 없이 지금 사용하는 기기에 자동 저장됩니다. 카톡·엑셀 명단 붙여넣기도 지원합니다.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            <button
              type="button"
              onClick={onLoadSample}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-volt px-4 text-sm font-black text-arena-ink shadow-sm hover:bg-volt-strong active:scale-[0.98]"
            >
              <Users className="h-4 w-4" />
              샘플 16명으로 먼저 체험하기
            </button>
            <button
              type="button"
              onClick={onGoToMembers}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-arena-line bg-arena-panel px-4 text-sm font-black text-white hover:bg-slate-800 active:scale-[0.98]"
            >
              <UserPlus className="h-4 w-4 text-volt" />
              회원 직접 등록하기
            </button>
          </div>
        </section>
      )}

      {/* 모바일 전용 1줄 컴팩트 현황 바 */}
      <section
        aria-label="실시간 모임 요약"
        className="grid grid-cols-4 gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs md:hidden"
      >
        <div className="rounded-xl bg-court-soft px-2 py-2 text-center">
          <div className="text-[10px] font-bold text-court-strong">가동 코트</div>
          <div className="mt-0.5 text-base font-black text-arena-ink tabular-nums">
            {store.activeCourtCount}/{store.courts.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-2 py-2 text-center">
          <div className="text-[10px] font-bold text-slate-600">예정 경기</div>
          <div
            className={cn(
              'mt-0.5 text-base font-black tabular-nums',
              store.queuedMatches.length > 0 ? 'text-court-strong' : 'text-arena-ink',
            )}
          >
            {store.queuedMatches.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-2 py-2 text-center">
          <div className="text-[10px] font-bold text-slate-600">대기 선수</div>
          <div
            className={cn(
              'mt-0.5 text-base font-black tabular-nums',
              waitingCounts.total >= 4 ? 'text-court-strong' : 'text-arena-ink',
            )}
          >
            {waitingCounts.total}명
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-2 py-2 text-center">
          <div className="text-[10px] font-bold text-slate-600">완료 경기</div>
          <div className="mt-0.5 text-base font-black text-arena-ink tabular-nums">
            {store.matches.length}
          </div>
        </div>
      </section>

      {/* 데스크톱/태블릿용 4카드 현황 스코어보드 (코트 볼트 단일 컬러 체계) */}
      <section
        aria-label="실시간 모임 현황"
        className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-3"
      >
        <StatCard
          label="가동 코트"
          value={`${store.activeCourtCount}/${store.courts.length}`}
          sublabel={firstIdleCourt ? `${firstIdleCourt.label} 비어있음` : '전 코트 사용 중'}
          tone="court"
          icon={<LayoutGrid className="h-4 w-4 text-court" />}
        />
        <StatCard
          label="다음 예정 경기"
          value={`${store.queuedMatches.length}경기`}
          sublabel={store.queuedMatches.length > 0 ? '코트 비면 바로 투입' : '예정 경기 없음'}
          tone={store.queuedMatches.length > 0 ? 'ink' : 'default'}
          icon={
            <ListOrdered
              className={cn(
                'h-4 w-4',
                store.queuedMatches.length > 0 ? 'text-court' : 'text-slate-500',
              )}
            />
          }
        />
        <StatCard
          label="대기 선수"
          value={`${waitingCounts.total}명`}
          sublabel={`남 ${waitingCounts.male} · 여 ${waitingCounts.female}`}
          tone={waitingCounts.total >= 4 ? 'ink' : 'default'}
          icon={
            <Users
              className={cn('h-4 w-4', waitingCounts.total >= 4 ? 'text-court' : 'text-slate-500')}
            />
          }
        />
        <StatCard
          label="완료 경기"
          value={`${store.matches.length}경기`}
          sublabel={`오늘 출석 ${store.attendingMembers.length}명`}
          icon={<Trophy className="h-4 w-4 text-slate-500" />}
        />
      </section>

      {/* 탭-투-스왑 활성 안내 배너 + 대기 선수 바로가기 */}
      {activeSelectedSlot && selectedMember && (
        <div
          role="status"
          className="sticky top-16 z-20 flex flex-col gap-2.5 rounded-2xl border-2 border-volt bg-arena-ink px-4 py-3 text-white shadow-xl sm:flex-row sm:items-center sm:justify-between md:top-3"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-volt text-arena-ink">
              <ArrowLeftRight className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-black text-volt truncate">
                교체 선택: {selectedMember.name}
              </p>
              <p className="text-xs font-semibold text-slate-200">
                바꿀 다른 경기 선수나 대기 선수를 탭하세요
              </p>
            </div>
          </div>
          <div
            className={cn(
              'grid gap-2 sm:flex sm:shrink-0 sm:items-center',
              waitingCounts.total > 0 ? 'grid-cols-2' : 'grid-cols-1',
            )}
          >
            {waitingCounts.total > 0 && (
              <button
                type="button"
                onClick={handleScrollToWaiting}
                className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-volt px-3 text-xs font-black text-arena-ink hover:bg-volt-strong active:scale-[0.97]"
              >
                <ArrowDown className="h-3.5 w-3.5" />
                대기 선수 보기
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedSlot(null)}
              className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-arena-line bg-arena-panel px-3 text-xs font-black text-white hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
              취소
            </button>
          </div>
        </div>
      )}

      {/* 원터치 매치 생성 4버튼 데크 (인원 부족 버튼 사전 비활성 시각화) */}
      <section
        aria-label="매치 생성"
        className="rounded-2xl border-2 border-slate-200 bg-white p-3.5 sm:p-4 shadow-xs space-y-2.5 sm:space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm sm:text-base font-black text-arena-ink whitespace-nowrap">
              매치 생성
            </h3>
            <span
              className={cn(
                'rounded-lg px-2.5 py-0.5 text-xs font-black',
                firstIdleCourt
                  ? 'bg-court-soft text-court-strong'
                  : 'bg-arena-ink text-volt',
              )}
            >
              {firstIdleCourt
                ? `${firstIdleCourt.label} 바로 배정`
                : '전 코트 사용 중 → 다음 예정 경기에 추가'}
            </span>
          </div>
          <span className="text-xs font-bold text-slate-500 tabular-nums">
            대기 중: 남 {waitingCounts.male} · 여 {waitingCounts.female}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
          <button
            type="button"
            aria-disabled={!canCreateMD}
            onClick={() => handleCreateMatch('MD')}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center rounded-xl border-2 px-3 py-2 text-center transition-all active:scale-[0.97]',
              canCreateMD
                ? 'border-blue-700 bg-blue-600 text-white shadow-xs hover:bg-blue-700'
                : 'border-dashed border-slate-300 bg-slate-100/80 text-slate-500 opacity-75 hover:bg-slate-100',
            )}
          >
            <span className="text-sm font-black">남복 생성</span>
            <span className="text-[11px] font-bold opacity-90 tabular-nums">
              {canCreateMD
                ? `남 4명 (${waitingCounts.male}명 대기)`
                : `인원 부족 (남 ${4 - waitingCounts.male}명 필요)`}
            </span>
          </button>

          <button
            type="button"
            aria-disabled={!canCreateWD}
            onClick={() => handleCreateMatch('WD')}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center rounded-xl border-2 px-3 py-2 text-center transition-all active:scale-[0.97]',
              canCreateWD
                ? 'border-rose-700 bg-rose-600 text-white shadow-xs hover:bg-rose-700'
                : 'border-dashed border-slate-300 bg-slate-100/80 text-slate-500 opacity-75 hover:bg-slate-100',
            )}
          >
            <span className="text-sm font-black">여복 생성</span>
            <span className="text-[11px] font-bold opacity-90 tabular-nums">
              {canCreateWD
                ? `여 4명 (${waitingCounts.female}명 대기)`
                : `인원 부족 (여 ${4 - waitingCounts.female}명 필요)`}
            </span>
          </button>

          <button
            type="button"
            aria-disabled={!canCreateXD}
            onClick={() => handleCreateMatch('XD')}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center rounded-xl border-2 px-3 py-2 text-center transition-all active:scale-[0.97]',
              canCreateXD
                ? 'border-violet-700 bg-violet-600 text-white shadow-xs hover:bg-violet-700'
                : 'border-dashed border-slate-300 bg-slate-100/80 text-slate-500 opacity-75 hover:bg-slate-100',
            )}
          >
            <span className="text-sm font-black">혼복 생성</span>
            <span className="text-[11px] font-bold opacity-90 tabular-nums">
              {canCreateXD
                ? `남2·여2 (${waitingCounts.male}/${waitingCounts.female})`
                : `인원 부족 (남 ${waitingCounts.male}/2 · 여 ${waitingCounts.female}/2)`}
            </span>
          </button>

          <button
            type="button"
            aria-disabled={!canCreateAUTO}
            onClick={() => handleCreateMatch('AUTO')}
            className={cn(
              'flex min-h-[56px] flex-col items-center justify-center rounded-xl border-2 px-3 py-2 text-center transition-all active:scale-[0.97]',
              canCreateAUTO
                ? 'border-court-strong bg-court text-white shadow-xs hover:bg-court-strong'
                : 'border-dashed border-slate-300 bg-slate-100/80 text-slate-500 opacity-75 hover:bg-slate-100',
            )}
          >
            <span className="inline-flex items-center gap-1 text-sm font-black">
              <Sparkles className="h-4 w-4" />
              자동 매칭
            </span>
            <span className="text-[11px] font-bold opacity-90 tabular-nums">
              {canCreateAUTO ? '종목·실력 자동 맞춤' : `인원 부족 (${waitingCounts.total}/4명)`}
            </span>
          </button>
        </div>
      </section>

      {/* 1. 코트 보드 (1-6개 코트) */}
      <section aria-label="코트 현황" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-1">
          <h3 className="text-base font-black text-arena-ink whitespace-nowrap">
            코트 현황 ({store.activeCourtCount}/{store.courts.length})
          </h3>
          <span className="text-xs font-bold text-slate-500">
            선수 이름 탭 → 다른 선수 탭으로 자리 교체
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {store.courts.map((court) => (
            <CourtCard
              key={court.id}
              court={court}
              memberMap={store.memberMap}
              now={now}
              showGrade={store.settings.showGradeOnCourt}
              defaultTargetScore={store.settings.defaultTargetScore}
              maxAllowedScoreDiff={store.settings.maxAllowedScoreDiff}
              selectedSlot={activeSelectedSlot}
              hasQueuedMatch={store.queuedMatches.length > 0}
              waitingTotalCount={waitingCounts.total}
              onSelectSlot={handleSelectMatchSlot}
              onAutoMatch={handleAutoMatchCourt}
              onDeployNextQueue={handleDeployNextQueueToCourt}
              onCompleteMatch={handleCompleteMatch}
              onCancelMatch={handleRequestCancelMatch}
            />
          ))}
        </div>
      </section>

      {/* 2. 다음 예정 경기 목록 (Queue) */}
      <section aria-label="다음 예정 경기" className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-black text-arena-ink whitespace-nowrap">
              다음 예정 경기 ({store.queuedMatches.length})
            </h3>
            {store.queuedMatches.length > 0 && firstIdleCourt && (
              <span className="rounded-full bg-court-soft px-2.5 py-0.5 text-xs font-black text-court-strong">
                {firstIdleCourt.label} 투입 가능
              </span>
            )}
          </div>
        </div>

        {store.queuedMatches.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white/80 px-4 py-5 text-center">
            <p className="text-sm font-extrabold text-slate-700">예약된 다음 경기가 없습니다</p>
            <p className="mt-1 text-xs font-semibold text-slate-500">
              모든 코트가 사용 중일 때 위 매치 생성 버튼을 누르면 이곳에 다음 경기가 미리 편성됩니다.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {store.queuedMatches.map((queuedMatch, index) => (
              <QueuedMatchCard
                key={queuedMatch.id}
                queuedMatch={queuedMatch}
                queueOrder={index + 1}
                memberMap={store.memberMap}
                showGrade={store.settings.showGradeOnCourt}
                maxAllowedScoreDiff={store.settings.maxAllowedScoreDiff}
                selectedSlot={activeSelectedSlot}
                nextIdleCourtLabel={firstIdleCourt?.label ?? null}
                onSelectSlot={handleSelectMatchSlot}
                onDeploy={handleDeployQueuedMatch}
                onCancel={handleCancelQueuedMatch}
              />
            ))}
          </div>
        )}
      </section>

      {/* 3. 하단 대기 중인 선수 목록 */}
      <div ref={waitingSectionRef} className="scroll-mt-24">
        <WaitingQueuePanel
          waitingMembers={store.waitingMembers}
          restingMembers={store.restingMembers}
          now={now}
          isSwapMode={activeSelectedSlot !== null}
          selectedMemberName={selectedMember?.name ?? null}
          onSelectForSwap={handleSelectWaitingForSwap}
          onToggleResting={handleToggleResting}
          onGoToMembers={onGoToMembers}
        />
      </div>

      {/* 진행 중 경기 취소 확인 모달 */}
      <ConfirmModal
        open={cancelCourtTarget !== null}
        title={
          cancelCourtTarget
            ? `${cancelCourtTarget.label} 진행 중인 경기를 취소할까요?`
            : '진행 중인 경기를 취소할까요?'
        }
        description={
          '배정된 4명의 선수가 경기 수 증가 없이 대기 선수 목록으로 복귀합니다.\n경과 시간과 입력 중인 점수는 삭제됩니다.'
        }
        confirmLabel="경기 취소"
        tone="danger"
        onConfirm={handleConfirmCancelMatch}
        onCancel={() => setCancelCourtTarget(null)}
      />
    </div>
  );
}
