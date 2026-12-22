import { ArrowUpRight, X } from 'lucide-react';
import { MatchTypeBadge } from '@/components/ui/MatchTypeBadge';
import { BALANCE_LABEL_META, formatSkillScore } from '@/constants/matchTypes';
import { PlayerSlotButton } from '@/features/courts/CourtCard';
import { cn } from '@/lib/cn';
import { evaluateTeamBalance } from '@/utils/matchingEngine';
import type { Member, QueuedMatch, SwapSlot } from '@/types';

export interface QueuedMatchCardProps {
  queuedMatch: QueuedMatch;
  queueOrder: number;
  memberMap: Map<string, Member>;
  showGrade: boolean;
  maxAllowedScoreDiff: number;
  selectedSlot: SwapSlot | null;
  nextIdleCourtLabel: string | null;
  onSelectSlot: (slot: SwapSlot) => void;
  onDeploy: (queueMatchId: string) => void;
  onCancel: (queueMatchId: string) => void;
}

export function QueuedMatchCard({
  queuedMatch,
  queueOrder,
  memberMap,
  showGrade,
  maxAllowedScoreDiff,
  selectedSlot,
  nextIdleCourtLabel,
  onSelectSlot,
  onDeploy,
  onCancel,
}: QueuedMatchCardProps) {
  const teamAMembers = queuedMatch.teamA
    .map((id) => memberMap.get(id))
    .filter((member): member is Member => member !== undefined);
  const teamBMembers = queuedMatch.teamB
    .map((id) => memberMap.get(id))
    .filter((member): member is Member => member !== undefined);
  const balance = evaluateTeamBalance(teamAMembers, teamBMembers, maxAllowedScoreDiff);

  const canDeploy = nextIdleCourtLabel !== null;

  return (
    <article
      className={cn(
        '@container rounded-2xl border-2 border-l-4 border-slate-300 bg-white p-4 shadow-xs space-y-3',
        queuedMatch.matchType === 'MD' && 'border-l-blue-600',
        queuedMatch.matchType === 'WD' && 'border-l-rose-600',
        queuedMatch.matchType === 'XD' && 'border-l-violet-600',
      )}
    >
      {/* 헤더: 예정 순서 + 종목 + 실시간 밸런스 */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 items-center rounded-lg bg-arena-ink px-2.5 text-xs font-black text-volt tabular-nums">
            예정 {queueOrder}
          </span>
          <MatchTypeBadge type={queuedMatch.matchType} variant="solid" size="sm" />
        </div>

        <span
          className={cn(
            'inline-flex items-center rounded-lg border px-2 py-0.5 text-xs font-extrabold tabular-nums',
            BALANCE_LABEL_META[balance.balanceLabel].badgeClass,
          )}
        >
          {balance.balanceLabel} · 차이 {formatSkillScore(balance.scoreDiff)}
        </span>
      </div>

      {/* A팀 vs B팀 (카드 자체 폭 기준 @container 반응형 전환) */}
      <div className="grid grid-cols-1 gap-2.5 @[680px]:grid-cols-[1fr_auto_1fr] @[680px]:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-black text-slate-700">A팀</span>
            <span className="text-xs font-extrabold text-slate-700 tabular-nums">
              합산 {formatSkillScore(balance.teamAScore)} · 평균{' '}
              {formatSkillScore(balance.teamAAvg)}
            </span>
          </div>
          <div className="grid grid-cols-1 @[440px]:grid-cols-2 @[680px]:grid-cols-1 @[920px]:grid-cols-2 gap-2">
            {([0, 1] as const).map((slotIndex) => (
              <PlayerSlotButton
                key={`qa-${slotIndex}`}
                member={memberMap.get(queuedMatch.teamA[slotIndex])}
                slot={{
                  source: 'queue',
                  queueMatchId: queuedMatch.id,
                  team: 'teamA',
                  slotIndex,
                  memberId: queuedMatch.teamA[slotIndex],
                }}
                selectedSlot={selectedSlot}
                showGrade={showGrade}
                onSelectSlot={onSelectSlot}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center">
          <span className="rounded-full bg-arena-ink px-2.5 py-0.5 text-[11px] font-black text-volt">
            VS
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-black text-slate-700">B팀</span>
            <span className="text-xs font-extrabold text-slate-700 tabular-nums">
              합산 {formatSkillScore(balance.teamBScore)} · 평균{' '}
              {formatSkillScore(balance.teamBAvg)}
            </span>
          </div>
          <div className="grid grid-cols-1 @[440px]:grid-cols-2 @[680px]:grid-cols-1 @[920px]:grid-cols-2 gap-2">
            {([0, 1] as const).map((slotIndex) => (
              <PlayerSlotButton
                key={`qb-${slotIndex}`}
                member={memberMap.get(queuedMatch.teamB[slotIndex])}
                slot={{
                  source: 'queue',
                  queueMatchId: queuedMatch.id,
                  team: 'teamB',
                  slotIndex,
                  memberId: queuedMatch.teamB[slotIndex],
                }}
                selectedSlot={selectedSlot}
                showGrade={showGrade}
                onSelectSlot={onSelectSlot}
              />
            ))}
          </div>
        </div>
      </div>

      {/* 액션 버튼: [코트 투입] + [취소] */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          aria-disabled={!canDeploy}
          onClick={() => onDeploy(queuedMatch.id)}
          className={cn(
            'flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-black transition-all active:scale-[0.98]',
            canDeploy
              ? 'bg-court text-white shadow-xs hover:bg-court-strong'
              : 'border-2 border-dashed border-slate-300 bg-slate-100/80 text-slate-500 opacity-75 hover:bg-slate-100',
          )}
        >
          <ArrowUpRight className="h-5 w-5" />
          {canDeploy ? `${nextIdleCourtLabel} 투입` : '코트 투입 (빈 코트 대기)'}
        </button>

        <button
          type="button"
          onClick={() => onCancel(queuedMatch.id)}
          className="flex min-h-[48px] shrink-0 items-center justify-center gap-1 rounded-xl border-2 border-rose-200 bg-rose-50 px-3.5 text-xs sm:text-sm font-black text-rose-800 hover:bg-rose-100 active:scale-[0.97]"
        >
          <X className="h-4 w-4" />
          취소
        </button>
      </div>
    </article>
  );
}
