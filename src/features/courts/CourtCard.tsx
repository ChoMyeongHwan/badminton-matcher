import { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  Check,
  Clock,
  Hash,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { GradeBadge } from '@/components/ui/GradeBadge';
import { MatchTypeBadge } from '@/components/ui/MatchTypeBadge';
import {
  BALANCE_LABEL_META,
  formatSkillScore,
  GENDER_META,
  MATCH_TYPE_META,
} from '@/constants/matchTypes';
import { isSameSwapSlot } from '@/features/courts/swapSlot';
import { cn } from '@/lib/cn';
import { formatElapsedTimer } from '@/lib/date';
import { evaluateTeamBalance } from '@/utils/matchingEngine';
import type { Court, MatchScore, Member, RequestedMatchType, SwapSlot } from '@/types';

export interface PlayerSlotButtonProps {
  member: Member | undefined;
  slot: SwapSlot;
  selectedSlot: SwapSlot | null;
  showGrade: boolean;
  onSelectSlot: (slot: SwapSlot) => void;
}

export function PlayerSlotButton({
  member,
  slot,
  selectedSlot,
  showGrade,
  onSelectSlot,
}: PlayerSlotButtonProps) {
  const isSelected = isSameSwapSlot(selectedSlot, slot);
  const isSwapTarget = selectedSlot !== null && !isSelected;

  if (!member) {
    return (
      <div className="min-h-[52px] rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-400">
        알 수 없는 회원
      </div>
    );
  }

  const genderMeta = GENDER_META[member.gender];

  return (
    <button
      type="button"
      onClick={() => onSelectSlot(slot)}
      aria-pressed={isSelected}
      className={cn(
        'flex min-h-[60px] w-full flex-col justify-center gap-1 rounded-xl border-2 px-3 py-2 text-left shadow-2xs transition-all active:scale-[0.98]',
        isSelected
          ? 'border-arena-ink bg-volt-soft ring-2 ring-volt'
          : isSwapTarget
            ? 'border-dashed border-court bg-white hover:bg-court-soft'
            : 'border-slate-200 bg-white hover:border-slate-400',
      )}
    >
      {/* 1행: 성별 + 한글 이름 최우선 표시 + 급수 배지 (이름 말줄임 방지) */}
      <div className="flex w-full items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[11px] font-black',
              genderMeta.badgeClass,
            )}
          >
            {genderMeta.short}
          </span>
          <span className="truncate text-sm sm:text-base font-black text-arena-ink">
            {member.name}
          </span>
        </div>

        {showGrade && (
          <div className="shrink-0">
            <GradeBadge grade={member.grade} size="sm" />
          </div>
        )}
      </div>

      {/* 2행: 실력 점수 + 교체 상태 표시 (이름과 가로 폭 경쟁 제거) */}
      <div className="flex w-full items-center justify-between gap-2 pl-8">
        <span className="text-[11px] font-bold text-slate-500 tabular-nums whitespace-nowrap">
          {formatSkillScore(member.skillScore)}점
        </span>
        {isSelected && (
          <span className="inline-flex shrink-0 items-center rounded-md bg-arena-ink px-1.5 py-0.5 text-[10px] font-black text-volt whitespace-nowrap">
            교체 선택 중
          </span>
        )}
        {isSwapTarget && (
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-court-soft px-1.5 py-0.5 text-[10px] font-black text-court-strong whitespace-nowrap">
            <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
            교체 가능
          </span>
        )}
      </div>
    </button>
  );
}

export interface CourtCardProps {
  court: Court;
  memberMap: Map<string, Member>;
  now: number;
  showGrade: boolean;
  defaultTargetScore: number;
  maxAllowedScoreDiff: number;
  selectedSlot: SwapSlot | null;
  hasQueuedMatch: boolean;
  waitingTotalCount: number;
  onSelectSlot: (slot: SwapSlot) => void;
  onAutoMatch: (courtId: string, requestedType?: RequestedMatchType) => void;
  onDeployNextQueue: (courtId: string) => void;
  onCompleteMatch: (courtId: string, score?: MatchScore) => void;
  onCancelMatch: (courtId: string) => void;
}

export function CourtCard({
  court,
  memberMap,
  now,
  showGrade,
  defaultTargetScore,
  maxAllowedScoreDiff,
  selectedSlot,
  hasQueuedMatch,
  waitingTotalCount,
  onSelectSlot,
  onAutoMatch,
  onDeployNextQueue,
  onCompleteMatch,
  onCancelMatch,
}: CourtCardProps) {
  const [scoringMatchId, setScoringMatchId] = useState<string | null>(null);
  const [scoreA, setScoreA] = useState('');
  const [scoreB, setScoreB] = useState('');

  const liveMatch = court.currentMatch;
  const isPlaying = court.status === 'playing' && liveMatch !== null;
  const showScoreInputs = isPlaying && scoringMatchId === liveMatch.id;
  const matchTheme = liveMatch ? MATCH_TYPE_META[liveMatch.matchType] : null;

  const teamAMembers = liveMatch
    ? liveMatch.teamA
        .map((id) => memberMap.get(id))
        .filter((member): member is Member => member !== undefined)
    : [];
  const teamBMembers = liveMatch
    ? liveMatch.teamB
        .map((id) => memberMap.get(id))
        .filter((member): member is Member => member !== undefined)
    : [];
  const balance = evaluateTeamBalance(teamAMembers, teamBMembers, maxAllowedScoreDiff);

  const handleComplete = () => {
    const trimmedA = scoreA.trim();
    const trimmedB = scoreB.trim();
    const parsedA = Number(trimmedA);
    const parsedB = Number(trimmedB);

    const hasValidScore =
      showScoreInputs &&
      trimmedA !== '' &&
      trimmedB !== '' &&
      Number.isFinite(parsedA) &&
      Number.isFinite(parsedB) &&
      parsedA >= 0 &&
      parsedB >= 0;

    onCompleteMatch(
      court.id,
      hasValidScore ? { teamA: Math.floor(parsedA), teamB: Math.floor(parsedB) } : undefined,
    );
    setScoringMatchId(null);
    setScoreA('');
    setScoreB('');
  };

  return (
    <article
      className={cn(
        '@container flex flex-col overflow-hidden rounded-2xl border-2 border-t-4 bg-white shadow-sm transition-shadow',
        isPlaying && matchTheme
          ? cn('border-slate-300', matchTheme.borderTopClass)
          : 'border-slate-200 border-t-slate-300',
      )}
    >
      {/* 코트 헤더: 코트명 + 실시간 경과 타이머 + 밸런스/종목 배지 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-lg font-black tracking-tight text-arena-ink">{court.label}</h3>
          {isPlaying && liveMatch ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-arena-ink px-2.5 py-1 text-xs font-black text-volt tabular-nums">
              <span className="h-2 w-2 rounded-full bg-volt animate-pulse" />
              <Clock className="h-3.5 w-3.5" />
              {formatElapsedTimer(liveMatch.startedAt, now)}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700">
              빈 코트
            </span>
          )}
        </div>

        {isPlaying && liveMatch && (
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={cn(
                'inline-flex items-center rounded-lg border px-2 py-1 text-xs font-extrabold tabular-nums',
                BALANCE_LABEL_META[balance.balanceLabel].badgeClass,
              )}
              title={`양 팀 점수 차이 ${formatSkillScore(balance.scoreDiff)}점`}
            >
              {balance.balanceLabel} · 차이 {formatSkillScore(balance.scoreDiff)}
            </span>
            <MatchTypeBadge type={liveMatch.matchType} variant="solid" size="md" />
          </div>
        )}
      </div>

      {/* 코트 본문 */}
      {isPlaying && liveMatch ? (
        <div className="flex flex-1 flex-col justify-between p-4 space-y-3.5">
          {/* 2v2 배드민턴 코트 배치 (선수 탭-투-스왑 지원) */}
          <div className="rounded-2xl border-2 border-teal-200 bg-court-soft/80 p-3 space-y-2.5">
            {/* A팀 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-black text-teal-950">A팀</span>
                <span className="text-xs font-extrabold text-court-strong tabular-nums">
                  합산 {formatSkillScore(balance.teamAScore)} · 평균{' '}
                  {formatSkillScore(balance.teamAAvg)}
                </span>
              </div>
              <div className="grid grid-cols-1 @[440px]:grid-cols-2 gap-2">
                {([0, 1] as const).map((slotIndex) => (
                  <PlayerSlotButton
                    key={`a-${slotIndex}`}
                    member={memberMap.get(liveMatch.teamA[slotIndex])}
                    slot={{
                      source: 'court',
                      courtId: court.id,
                      team: 'teamA',
                      slotIndex,
                      memberId: liveMatch.teamA[slotIndex],
                    }}
                    selectedSlot={selectedSlot}
                    showGrade={showGrade}
                    onSelectSlot={onSelectSlot}
                  />
                ))}
              </div>
            </div>

            {/* 네트 디바이더 */}
            <div className="relative flex items-center py-0.5">
              <div className="flex-1 border-t-2 border-dashed border-teal-400" />
              <span className="mx-3 rounded-full bg-arena-ink px-2.5 py-0.5 text-[11px] font-black tracking-wider text-volt">
                VS
              </span>
              <div className="flex-1 border-t-2 border-dashed border-teal-400" />
            </div>

            {/* B팀 */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-black text-teal-950">B팀</span>
                <span className="text-xs font-extrabold text-court-strong tabular-nums">
                  합산 {formatSkillScore(balance.teamBScore)} · 평균{' '}
                  {formatSkillScore(balance.teamBAvg)}
                </span>
              </div>
              <div className="grid grid-cols-1 @[440px]:grid-cols-2 gap-2">
                {([0, 1] as const).map((slotIndex) => (
                  <PlayerSlotButton
                    key={`b-${slotIndex}`}
                    member={memberMap.get(liveMatch.teamB[slotIndex])}
                    slot={{
                      source: 'court',
                      courtId: court.id,
                      team: 'teamB',
                      slotIndex,
                      memberId: liveMatch.teamB[slotIndex],
                    }}
                    selectedSlot={selectedSlot}
                    showGrade={showGrade}
                    onSelectSlot={onSelectSlot}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* 선택 점수 입력 패널 */}
          {showScoreInputs && (
            <div className="rounded-xl border-2 border-arena-ink bg-slate-50 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-arena-ink">
                  최종 점수 입력 (선택 · 기본 {defaultTargetScore}점)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setScoringMatchId(null);
                    setScoreA('');
                    setScoreB('');
                  }}
                  className="text-xs font-bold text-slate-500 hover:text-arena-ink"
                >
                  숨기기
                </button>
              </div>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={99}
                  placeholder="A팀 점수"
                  value={scoreA}
                  onChange={(event) => setScoreA(event.target.value)}
                  aria-label="A팀 점수"
                  className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-center text-lg font-black text-arena-ink tabular-nums focus:border-court focus:outline-none"
                />
                <span className="text-lg font-black text-slate-500">:</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={99}
                  placeholder="B팀 점수"
                  value={scoreB}
                  onChange={(event) => setScoreB(event.target.value)}
                  aria-label="B팀 점수"
                  className="min-h-[46px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-center text-lg font-black text-arena-ink tabular-nums focus:border-court focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* 한 손 조작 액션 바 (카드 폭 310px 미만에서는 자동 2단 전환으로 줄바꿈 방지) */}
          <div className="flex flex-col gap-2 @[310px]:flex-row @[310px]:items-center">
            <button
              type="button"
              onClick={handleComplete}
              className="flex min-h-[52px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-arena-ink px-4 text-sm font-black text-white shadow-sm transition-transform hover:bg-arena-panel active:scale-[0.98]"
            >
              <Check className="h-5 w-5 shrink-0 text-volt stroke-[3]" />
              경기 완료
            </button>

            <div className="grid grid-cols-2 gap-2 @[310px]:flex @[310px]:shrink-0">
              <button
                type="button"
                onClick={() => setScoringMatchId(showScoreInputs ? null : liveMatch.id)}
                aria-pressed={showScoreInputs}
                title="점수 함께 기록"
                className={cn(
                  'flex min-h-[52px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border-2 px-3 text-xs font-black transition-all active:scale-[0.97]',
                  showScoreInputs
                    ? 'border-arena-ink bg-arena-ink text-volt'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100',
                )}
              >
                <Hash className="h-4 w-4 shrink-0" />
                점수
              </button>

              <button
                type="button"
                onClick={() => onCancelMatch(court.id)}
                className="flex min-h-[52px] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border-2 border-rose-200 bg-rose-50 px-3 text-xs sm:text-sm font-black text-rose-800 hover:bg-rose-100 active:scale-[0.97]"
              >
                <X className="h-4 w-4 shrink-0" />
                취소
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between p-4 space-y-3.5">
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-teal-200 bg-court-soft text-court shadow-2xs">
              <Play className="h-5 w-5 fill-current" />
            </div>
            <p className="mt-2.5 text-sm font-extrabold text-arena-ink">
              {hasQueuedMatch
                ? '다음 예정 경기를 바로 투입할 수 있습니다'
                : waitingTotalCount >= 4
                  ? '새 경기를 바로 시작할 수 있습니다'
                  : `현재 대기 ${waitingTotalCount}명 (최소 4명 필요)`}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-slate-500">
              {hasQueuedMatch
                ? '아래 버튼 한 번으로 예정 1순위 경기가 시작됩니다'
                : '종목을 지정하려면 상단 매치 생성 버튼을 눌러 주세요'}
            </p>
          </div>

          <div className="space-y-2">
            {hasQueuedMatch && (
              <button
                type="button"
                onClick={() => onDeployNextQueue(court.id)}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-arena-ink px-4 text-sm font-black text-volt shadow-sm transition-all hover:bg-arena-panel active:scale-[0.98]"
              >
                <ArrowDownToLine className="h-5 w-5" />
                다음 예정 경기 바로 투입
              </button>
            )}

            <button
              type="button"
              aria-disabled={waitingTotalCount < 4}
              onClick={() => onAutoMatch(court.id, 'AUTO')}
              className={cn(
                'flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-black transition-all active:scale-[0.98]',
                waitingTotalCount >= 4
                  ? 'bg-court text-white shadow-sm hover:bg-court-strong'
                  : 'border-2 border-dashed border-slate-300 bg-slate-100/80 text-slate-500 opacity-75 hover:bg-slate-100',
              )}
            >
              <Sparkles className="h-5 w-5" />
              {waitingTotalCount >= 4 ? '이 코트에 자동 매칭' : `대기 인원 부족 (${waitingTotalCount}/4명)`}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
