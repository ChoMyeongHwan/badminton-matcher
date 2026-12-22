import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  PauseCircle,
  PlayCircle,
  Users,
} from 'lucide-react';
import { GradeBadge } from '@/components/ui/GradeBadge';
import { formatSkillScore, GENDER_META } from '@/constants/matchTypes';
import { cn } from '@/lib/cn';
import { formatWaitDuration } from '@/lib/date';
import type { Member } from '@/types';

type QueueSortMode = 'fairness' | 'gender';

export interface WaitingQueuePanelProps {
  waitingMembers: Member[];
  restingMembers: Member[];
  now: number;
  isSwapMode: boolean;
  selectedMemberName: string | null;
  onSelectForSwap: (memberId: string) => void;
  onToggleResting: (memberId: string) => void;
  onGoToMembers: () => void;
}

export function WaitingQueuePanel({
  waitingMembers,
  restingMembers,
  now,
  isSwapMode,
  selectedMemberName,
  onSelectForSwap,
  onToggleResting,
  onGoToMembers,
}: WaitingQueuePanelProps) {
  const [sortMode, setSortMode] = useState<QueueSortMode>('fairness');

  const maleWaiting = waitingMembers.filter((member) => member.gender === 'M').length;
  const femaleWaiting = waitingMembers.filter((member) => member.gender === 'F').length;

  const displayedMembers = useMemo(() => {
    if (sortMode === 'fairness') {
      return waitingMembers;
    }
    return [...waitingMembers].sort((a, b) => {
      if (a.gender !== b.gender) {
        return a.gender === 'M' ? -1 : 1;
      }
      if (a.gamesPlayed !== b.gamesPlayed) {
        return a.gamesPlayed - b.gamesPlayed;
      }
      if (a.lastPlayedAt === null && b.lastPlayedAt !== null) return -1;
      if (a.lastPlayedAt !== null && b.lastPlayedAt === null) return 1;
      if (a.lastPlayedAt !== null && b.lastPlayedAt !== null) {
        return a.lastPlayedAt - b.lastPlayedAt;
      }
      return a.createdAt - b.createdAt;
    });
  }, [sortMode, waitingMembers]);

  return (
    <section
      aria-label="대기 중인 선수 목록"
      className={cn(
        'rounded-2xl border-2 bg-white shadow-sm overflow-hidden transition-colors',
        isSwapMode ? 'border-court ring-2 ring-teal-200' : 'border-slate-200',
      )}
    >
      {/* 헤더 */}
      <div
        className={cn(
          'flex flex-col gap-2.5 border-b px-4 py-3.5 text-white sm:flex-row sm:items-center sm:justify-between bg-arena-ink',
          isSwapMode ? 'border-volt' : 'border-arena-line',
        )}
      >
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Users className="h-5 w-5 text-volt" />
            <h3 className="text-base font-black tracking-tight">
              대기 중인 선수 목록 ({waitingMembers.length}명)
            </h3>
            <div className="flex items-center gap-1 text-xs font-extrabold tabular-nums">
              <span className="rounded-md bg-blue-600 px-2 py-0.5 text-white">
                남 {maleWaiting}
              </span>
              <span className="rounded-md bg-rose-600 px-2 py-0.5 text-white">
                여 {femaleWaiting}
              </span>
            </div>
          </div>
          <p className="text-xs font-semibold text-slate-300">
            {isSwapMode && selectedMemberName
              ? `교체 모드: 아래 선수를 탭하면 [${selectedMemberName}] 선수와 즉시 자리를 바꿉니다.`
              : '우측 [휴식] 버튼을 누르면 잠시 휴식 상태로 전환됩니다. (경기 수 · 대기 시간 순 정렬)'}
          </p>
        </div>

        {/* 정렬 전환 토글 */}
        <div className="inline-flex shrink-0 self-start rounded-xl bg-arena-panel p-1 border border-arena-line sm:self-auto">
          <button
            type="button"
            onClick={() => setSortMode('fairness')}
            className={cn(
              'min-h-[34px] rounded-lg px-2.5 text-xs font-black transition-colors',
              sortMode === 'fairness'
                ? 'bg-volt text-arena-ink'
                : 'text-slate-300 hover:text-white',
            )}
          >
            경기·대기순
          </button>
          <button
            type="button"
            onClick={() => setSortMode('gender')}
            className={cn(
              'min-h-[34px] rounded-lg px-2.5 text-xs font-black transition-colors',
              sortMode === 'gender'
                ? 'bg-volt text-arena-ink'
                : 'text-slate-300 hover:text-white',
            )}
          >
            성별순
          </button>
        </div>
      </div>

      {/* 대기 선수 그리드 */}
      {displayedMembers.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <p className="text-sm font-extrabold text-slate-800">현재 대기 중인 선수가 없습니다</p>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            출석/회원 탭에서 출석을 체크하거나 진행 중인 경기를 완료해 주세요.
          </p>
          <button
            type="button"
            onClick={onGoToMembers}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl border-2 border-arena-ink bg-white px-4 text-xs font-black text-arena-ink hover:bg-slate-100"
          >
            출석/회원 탭으로 이동
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 p-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {displayedMembers.map((member, index) => {
            const isNextBatch = sortMode === 'fairness' && index < 4;
            const genderMeta = GENDER_META[member.gender];

            const playerInfo = (
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black tabular-nums',
                    isNextBatch ? 'bg-court text-white' : 'bg-slate-200 text-slate-700',
                  )}
                >
                  {index + 1}
                </span>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="truncate text-sm sm:text-base font-black text-arena-ink">
                      {member.name}
                    </span>
                    <span
                      className={cn(
                        'rounded-md border px-1.5 py-0.5 text-[10px] font-black',
                        genderMeta.badgeClass,
                      )}
                    >
                      {genderMeta.short}
                    </span>
                    <GradeBadge grade={member.grade} size="sm" />
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-700 tabular-nums">
                      {formatSkillScore(member.skillScore)}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-2 text-xs font-bold text-slate-600 tabular-nums">
                    <span>{member.gamesPlayed}경기</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatWaitDuration(member.lastPlayedAt, now)}
                    </span>
                  </div>
                </div>
              </div>
            );

            // 교체 모드: 카드 전체를 눌러 빠르게 교체
            if (isSwapMode) {
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onSelectForSwap(member.id)}
                  className="flex min-h-[68px] w-full items-center justify-between gap-2.5 rounded-2xl border-2 border-dashed border-court bg-court-soft/60 px-3.5 py-2.5 text-left transition-all hover:bg-court-soft active:scale-[0.98]"
                >
                  {playerInfo}
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-court px-2.5 py-1.5 text-[11px] font-black text-white">
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    교체
                  </span>
                </button>
              );
            }

            // 일반 모드: 스크롤 오터치 방지를 위해 우측 [휴식] 버튼만 인터랙션 허용
            return (
              <article
                key={member.id}
                className={cn(
                  'flex min-h-[68px] w-full items-center justify-between gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 transition-colors',
                  isNextBatch
                    ? 'border-teal-300 bg-court-soft/55'
                    : 'border-slate-200 bg-white',
                )}
              >
                {playerInfo}
                <button
                  type="button"
                  onClick={() => onToggleResting(member.id)}
                  aria-label={`${member.name} 잠시 휴식`}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-bench-border bg-bench-soft px-3 py-1.5 text-xs font-black text-bench shadow-2xs transition-colors hover:border-bench hover:bg-bench hover:text-white active:scale-[0.96]"
                >
                  <PauseCircle className="h-3.5 w-3.5 shrink-0" />
                  휴식
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* 잠시 휴식 중인 선수 목록 (코트 볼트 벤치 존 — 대기열과 시각적 명확 분리) */}
      {restingMembers.length > 0 && (
        <div className="border-t-2 border-bench-line bg-bench-deep px-4 py-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-bench-card text-teal-300 ring-1 ring-bench-line">
                <PauseCircle className="h-3.5 w-3.5" />
              </span>
              <p className="text-xs sm:text-sm font-black text-white">
                잠시 휴식 중 ({restingMembers.length}명)
              </p>
            </div>
            <span className="text-[11px] font-bold text-slate-300">
              선수 칩을 탭하면 대기열로 복귀합니다
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {restingMembers.map((member) => {
              const genderMeta = GENDER_META[member.gender];
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onToggleResting(member.id)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-bench-line bg-bench-card px-3 text-xs font-black text-white shadow-xs transition-all hover:border-volt hover:bg-arena-ink active:scale-[0.97]"
                >
                  <PlayCircle className="h-4 w-4 shrink-0 text-volt" />
                  <span>{member.name}</span>
                  <span
                    className={cn(
                      'rounded border px-1.5 py-0.5 text-[10px] font-black',
                      member.gender === 'M'
                        ? 'border-blue-400/40 bg-blue-500/20 text-blue-200'
                        : 'border-rose-400/40 bg-rose-500/20 text-rose-200',
                    )}
                  >
                    {genderMeta.short}
                  </span>
                  <span className="rounded-md bg-volt px-1.5 py-0.5 text-[11px] font-black text-arena-ink">
                    복귀
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
