import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpDown,
  BarChart3,
  Check,
  Clock,
  Copy,
  Eye,
  Hash,
  History,
  LogOut,
  Trash2,
  Trophy,
} from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { GradeBadge } from '@/components/ui/GradeBadge';
import { MatchTypeBadge } from '@/components/ui/MatchTypeBadge';
import { GENDER_META, MATCH_TYPE_META, MATCH_TYPE_ORDER } from '@/constants/matchTypes';
import type { ActionResult, ClubStore } from '@/hooks/useClubStore';
import { cn } from '@/lib/cn';
import { formatTimeHHMM } from '@/lib/date';
import { buildMemberDailyStats, formatKakaoShareSummary } from '@/utils/kakaoSummary';
import { isWinnerScoreMismatch } from '@/utils/matchRecordOps';
import type { MatchRecord, MatchType, MatchWinner } from '@/types';

type HistoryFilter = 'ALL' | MatchType;

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 비-HTTPS LAN 접속 등에서는 textarea 폴백으로 복사 시도
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export interface HistoryPageProps {
  store: ClubStore;
  onNotify: (result: ActionResult) => void;
}

export function HistoryPage({ store, onNotify }: HistoryPageProps) {
  const [filter, setFilter] = useState<HistoryFilter>('ALL');
  const [sortAsc, setSortAsc] = useState(false);
  const [justCopied, setJustCopied] = useState(false);
  const [showSharePreview, setShowSharePreview] = useState(false);
  const [isEndSessionModalOpen, setIsEndSessionModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MatchRecord | null>(null);

  // 인라인 점수 수정 상태
  const [editingScoreMatchId, setEditingScoreMatchId] = useState<string | null>(null);
  const [draftScoreA, setDraftScoreA] = useState('');
  const [draftScoreB, setDraftScoreB] = useState('');

  const filteredMatches = useMemo(() => {
    const base =
      filter === 'ALL'
        ? store.matches
        : store.matches.filter((record) => record.matchType === filter);
    return [...base].sort((a, b) => b.endedAt - a.endedAt);
  }, [filter, store.matches]);

  const memberStats = useMemo(() => {
    const stats = buildMemberDailyStats(store.members, store.matches);
    return sortAsc ? [...stats].reverse() : stats;
  }, [sortAsc, store.matches, store.members]);

  const gameSpread = useMemo(() => {
    if (memberStats.length === 0) {
      return { max: 0, min: 0, diff: 0, avg: 0 };
    }
    const counts = memberStats.map((item) => item.gamesPlayed);
    const max = Math.max(...counts);
    const min = Math.min(...counts);
    const avg = Math.round((counts.reduce((sum, n) => sum + n, 0) / counts.length) * 10) / 10;
    return { max, min, diff: max - min, avg };
  }, [memberStats]);

  const kakaoSummaryText = useMemo(
    () =>
      formatKakaoShareSummary({
        clubName: store.settings.clubName,
        members: store.members,
        matches: store.matches,
      }),
    [store.matches, store.members, store.settings.clubName],
  );

  const handleCopyKakaoSummary = async () => {
    const copied = await copyTextToClipboard(kakaoSummaryText);
    if (copied) {
      setJustCopied(true);
      window.setTimeout(() => setJustCopied(false), 2200);
      onNotify({ ok: true, message: '카카오톡 공유용 모임 요약을 클립보드에 복사했습니다.' });
    } else {
      setShowSharePreview(true);
      onNotify({
        ok: false,
        message: '자동 복사가 제한되어 아래 미리보기 박스를 열었습니다. 직접 복사해 주세요.',
      });
    }
  };

  const handleToggleWinner = (
    matchId: string,
    currentWinner: MatchWinner | undefined,
    target: MatchWinner,
  ) => {
    const nextWinner = currentWinner === target ? undefined : target;
    onNotify(store.updateMatchWinner(matchId, nextWinner));
  };

  const handleOpenScoreEditor = (record: MatchRecord) => {
    if (editingScoreMatchId === record.id) {
      setEditingScoreMatchId(null);
      return;
    }
    setEditingScoreMatchId(record.id);
    setDraftScoreA(record.score ? String(record.score.teamA) : '');
    setDraftScoreB(record.score ? String(record.score.teamB) : '');
  };

  const handleSaveScore = (matchId: string) => {
    const trimmedA = draftScoreA.trim();
    const trimmedB = draftScoreB.trim();
    if (trimmedA === '' && trimmedB === '') {
      onNotify(store.updateMatchScore(matchId, undefined));
      setEditingScoreMatchId(null);
      return;
    }
    const parsedA = Number(trimmedA);
    const parsedB = Number(trimmedB);
    if (
      trimmedA === '' ||
      trimmedB === '' ||
      !Number.isFinite(parsedA) ||
      !Number.isFinite(parsedB) ||
      parsedA < 0 ||
      parsedB < 0
    ) {
      onNotify({ ok: false, message: 'A팀과 B팀 점수를 0 이상의 숫자로 모두 입력해 주세요.' });
      return;
    }
    onNotify(
      store.updateMatchScore(matchId, {
        teamA: Math.floor(parsedA),
        teamB: Math.floor(parsedB),
      }),
    );
    setEditingScoreMatchId(null);
  };

  const handleFlipScore = (record: MatchRecord) => {
    if (!record.score) {
      return;
    }
    onNotify(
      store.updateMatchScore(record.id, {
        teamA: record.score.teamB,
        teamB: record.score.teamA,
      }),
    );
  };

  const handleConfirmDeleteRecord = () => {
    if (!deleteTarget) {
      return;
    }
    if (editingScoreMatchId === deleteTarget.id) {
      setEditingScoreMatchId(null);
    }
    onNotify(store.deleteMatchRecord(deleteTarget.id));
    setDeleteTarget(null);
  };

  const handleConfirmEndSession = () => {
    onNotify(store.endTodaySession());
    setIsEndSessionModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* 상단 모임 마무리 액션 바: [카톡 공유용 복사] + [오늘 모임 종료(새 모임 시작)] */}
      <section className="rounded-2xl border-2 border-arena-line bg-arena-ink p-4 text-white shadow-md space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-black tracking-tight text-white">
              오늘 모임 정산 및 공유
            </h3>
            <p className="mt-0.5 text-xs font-semibold text-teal-300">
              참석 {store.attendingMembers.length}명 · 완료 {store.matches.length}경기 · 평균{' '}
              {gameSpread.avg.toFixed(1)}경기
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyKakaoSummary}
                className="flex min-h-[48px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-volt px-4 text-sm font-black text-arena-ink shadow-sm transition-all hover:bg-volt-strong active:scale-[0.98]"
              >
                {justCopied ? <Check className="h-5 w-5 stroke-[3]" /> : <Copy className="h-4 w-4" />}
                {justCopied ? '복사 완료!' : '카톡 공유용 복사'}
              </button>
              <button
                type="button"
                onClick={() => setShowSharePreview((prev) => !prev)}
                aria-expanded={showSharePreview}
                title="공유 텍스트 미리보기"
                className="flex min-h-[48px] shrink-0 items-center justify-center gap-1 rounded-xl border border-arena-line bg-arena-panel px-3 text-xs font-bold text-slate-200 hover:bg-slate-800"
              >
                <Eye className="h-4 w-4" />
                미리보기
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsEndSessionModalOpen(true)}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-rose-500/80 bg-rose-600/20 px-4 text-xs sm:text-sm font-black text-rose-200 transition-all hover:bg-rose-600 hover:text-white active:scale-[0.98]"
            >
              <LogOut className="h-4 w-4" />
              오늘 모임 종료 (새 모임 시작)
            </button>
          </div>
        </div>

        {/* 카톡 공유 텍스트 미리보기 */}
        {showSharePreview && (
          <div className="rounded-xl border border-arena-line bg-arena-panel p-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-arena-line">
              <span className="text-xs font-black text-volt">카카오톡 공유 텍스트 미리보기</span>
              <button
                type="button"
                onClick={() => setShowSharePreview(false)}
                className="text-xs font-bold text-slate-400 hover:text-white"
              >
                닫기
              </button>
            </div>
            <pre className="mt-2.5 whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-slate-100 select-all">
              {kakaoSummaryText}
            </pre>
          </div>
        )}
      </section>

      {/* 종목별 경기 수 요약 */}
      <section aria-label="종목별 경기 통계" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-bold text-slate-600">전체 경기</span>
            <Trophy className="h-4 w-4 text-court" />
          </div>
          <p className="mt-1.5 text-2xl sm:text-3xl font-black text-arena-ink tabular-nums">
            {store.matches.length}
          </p>
        </div>

        {MATCH_TYPE_ORDER.map((type) => {
          const theme = MATCH_TYPE_META[type];
          const count = store.matchTypeCounts[type];
          return (
            <div
              key={type}
              className={cn(
                'rounded-2xl border-2 border-t-4 border-slate-200 bg-white p-4 shadow-xs',
                theme.borderTopClass,
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <MatchTypeBadge type={type} variant="soft" size="sm" showDot />
              </div>
              <p className="mt-2 text-2xl sm:text-3xl font-black text-arena-ink tabular-nums">
                {count}
                <span className="ml-1 text-xs font-bold text-slate-500">경기</span>
              </p>
            </div>
          );
        })}
      </section>

      {/* 회원별 오늘 총 경기 수 통계 (모바일 컴팩트 카드 리스트 / 태블릿·데스크톱 테이블) */}
      <section
        aria-label="회원별 경기 수 통계"
        className="rounded-2xl border-2 border-slate-200 bg-white shadow-xs overflow-hidden"
      >
        <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <BarChart3 className="h-5 w-5 text-court" />
              <h3 className="text-base font-black text-arena-ink">
                회원별 오늘 총 경기 수 ({memberStats.length}명)
              </h3>
              {memberStats.length > 0 && (
                <span
                  className={cn(
                    'rounded-lg px-2 py-0.5 text-xs font-black tabular-nums',
                    gameSpread.diff <= 1
                      ? 'bg-court-soft text-court-strong'
                      : 'bg-amber-100 text-amber-950',
                  )}
                >
                  편차 {gameSpread.diff}경기 ({gameSpread.min}-{gameSpread.max}경기)
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-slate-600 tabular-nums">
              평균 {gameSpread.avg.toFixed(1)}경기 · 경기 수 편차를 한눈에 확인해 공정한 로테이션을 유지하세요.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSortAsc((prev) => !prev)}
            className="inline-flex min-h-[42px] shrink-0 self-start items-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3 text-xs font-black text-slate-800 hover:bg-slate-100 sm:self-auto"
          >
            <ArrowUpDown className="h-4 w-4 text-slate-600" />
            {sortAsc ? '적은 순 보기' : '많은 순 보기'}
          </button>
        </div>

        {memberStats.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm font-bold text-slate-500">
            오늘 출석하거나 경기를 진행한 회원이 아직 없습니다.
          </div>
        ) : (
          <>
            {/* 모바일(375px) 전용 가로 잘림 없는 컴팩트 카드 리스트 */}
            <ul aria-label="모바일 회원별 경기 수 목록" className="divide-y divide-slate-100 sm:hidden">
              {memberStats.map((item) => {
                const genderMeta = GENDER_META[item.member.gender];
                const ratio =
                  gameSpread.max > 0 ? Math.round((item.gamesPlayed / gameSpread.max) * 100) : 0;
                const isLagging = gameSpread.diff >= 2 && item.gamesPlayed === gameSpread.min;

                return (
                  <li
                    key={item.member.id}
                    className={cn('px-4 py-3 space-y-2', isLagging && 'bg-amber-50/55')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span className="text-sm font-black text-arena-ink">
                          {item.member.name}
                        </span>
                        <span
                          className={cn(
                            'rounded border px-1.5 py-0.5 text-[10px] font-black',
                            genderMeta.badgeClass,
                          )}
                        >
                          {genderMeta.short}
                        </span>
                        <GradeBadge grade={item.member.grade} size="sm" />
                        {isLagging && (
                          <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-black text-amber-950">
                            부족
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-baseline gap-2 tabular-nums">
                        <span className="text-sm font-black text-arena-ink">
                          {item.gamesPlayed}경기
                        </span>
                        {item.wins > 0 || item.losses > 0 ? (
                          <span className="text-xs font-extrabold">
                            <span className="text-court-strong">{item.wins}승</span>
                            <span className="mx-0.5 text-slate-400">/</span>
                            <span className="text-rose-700">{item.losses}패</span>
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-slate-400">-</span>
                        )}
                      </div>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          isLagging ? 'bg-amber-500' : 'bg-court',
                        )}
                        style={{ width: `${Math.max(ratio, item.gamesPlayed > 0 ? 8 : 0)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* 태블릿·데스크톱 전용 4열 테이블 */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-black tracking-wider text-slate-500">
                    <th className="px-4 py-2.5">회원</th>
                    <th className="px-3 py-2.5 w-[42%]">경기 수 분포</th>
                    <th className="px-3 py-2.5 text-right">오늘 경기</th>
                    <th className="px-4 py-2.5 text-right">승 / 패</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {memberStats.map((item) => {
                    const genderMeta = GENDER_META[item.member.gender];
                    const ratio =
                      gameSpread.max > 0 ? Math.round((item.gamesPlayed / gameSpread.max) * 100) : 0;
                    const isLagging = gameSpread.diff >= 2 && item.gamesPlayed === gameSpread.min;

                    return (
                      <tr
                        key={item.member.id}
                        className={cn(
                          'transition-colors hover:bg-slate-50',
                          isLagging && 'bg-amber-50/50',
                        )}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-black text-arena-ink">
                              {item.member.name}
                            </span>
                            <span
                              className={cn(
                                'rounded border px-1.5 py-0.5 text-[10px] font-black',
                                genderMeta.badgeClass,
                              )}
                            >
                              {genderMeta.short}
                            </span>
                            <GradeBadge grade={item.member.grade} size="sm" />
                            {isLagging && (
                              <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-black text-amber-950">
                                부족
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 border border-slate-200">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                isLagging ? 'bg-amber-500' : 'bg-court',
                              )}
                              style={{ width: `${Math.max(ratio, item.gamesPlayed > 0 ? 8 : 0)}%` }}
                            />
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <span className="text-sm font-black text-arena-ink tabular-nums">
                            {item.gamesPlayed}경기
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {item.wins > 0 || item.losses > 0 ? (
                            <span className="inline-flex items-center gap-1 text-xs font-extrabold tabular-nums">
                              <span className="text-court-strong">{item.wins}승</span>
                              <span className="text-slate-400">/</span>
                              <span className="text-rose-700">{item.losses}패</span>
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-slate-400">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* 종목 필터 + 완료 경기 리스트 (최신순, 승패·점수 일치 관리) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('ALL')}
              className={cn(
                'min-h-[42px] rounded-xl border-2 px-3.5 text-xs sm:text-sm font-black transition-all',
                filter === 'ALL'
                  ? 'border-arena-ink bg-arena-ink text-volt'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
              )}
            >
              전체 ({store.matches.length})
            </button>

            {MATCH_TYPE_ORDER.map((type) => {
              const theme = MATCH_TYPE_META[type];
              const isActive = filter === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFilter(type)}
                  className={cn(
                    'min-h-[42px] rounded-xl border-2 px-3.5 text-xs sm:text-sm font-black transition-all',
                    isActive ? theme.solidClass : cn(theme.softClass, 'hover:brightness-95'),
                  )}
                >
                  {theme.label} ({store.matchTypeCounts[type]})
                </button>
              );
            })}
          </div>

          <span className="text-xs font-bold text-slate-500">최신순 · 승패·점수 선택 기록</span>
        </div>

        {filteredMatches.length === 0 ? (
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title="기록된 경기가 없습니다"
            description="코트 매칭 탭에서 경기를 완료하면 종목과 대진이 이곳에 최신순으로 쌓입니다."
          />
        ) : (
          <div className="space-y-3">
            {filteredMatches.map((record) => {
              const theme = MATCH_TYPE_META[record.matchType];
              const score = record.score;
              // record.winner를 단일 진실 공급원으로 사용 (해제 시 통계·화면 100% 일치)
              const teamAWon = record.winner === 'A';
              const teamBWon = record.winner === 'B';
              const hasScoreWinnerMismatch = isWinnerScoreMismatch(score, record.winner);
              const isEditingScore = editingScoreMatchId === record.id;

              return (
                <article
                  key={record.id}
                  className={cn(
                    'rounded-2xl border-2 border-l-4 border-slate-200 bg-white p-4 shadow-2xs space-y-3',
                    record.matchType === 'MD' && 'border-l-blue-600',
                    record.matchType === 'WD' && 'border-l-rose-600',
                    record.matchType === 'XD' && 'border-l-violet-600',
                  )}
                >
                  {/* 메타 행 */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      <MatchTypeBadge type={record.matchType} variant="solid" size="sm" />
                      <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-extrabold text-slate-800">
                        {record.courtLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 tabular-nums">
                        <Clock className="h-3.5 w-3.5" />
                        {formatTimeHHMM(record.startedAt)} - {formatTimeHHMM(record.endedAt)} (
                        {record.durationMinutes}분)
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(record)}
                      aria-label={`${theme.label} 경기 기록 삭제`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* 팀 대진 및 스코어 */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                    <div
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 transition-colors',
                        teamAWon
                          ? 'border-court bg-court-soft'
                          : 'border-slate-200 bg-slate-50',
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-black text-slate-500">A팀</span>
                          {teamAWon && (
                            <span className="rounded bg-court px-1.5 py-0.5 text-[10px] font-black text-white">
                              A승
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-base font-black text-arena-ink">
                          {record.teamANames[0]} · {record.teamANames[1]}
                        </p>
                      </div>
                      {score && (
                        <span
                          className={cn(
                            'text-2xl font-black tabular-nums',
                            teamAWon ? 'text-court-strong' : 'text-slate-700',
                          )}
                        >
                          {score.teamA}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-center">
                      <span className="rounded-full bg-arena-ink px-2.5 py-0.5 text-[11px] font-black text-volt">
                        VS
                      </span>
                    </div>

                    <div
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 transition-colors',
                        teamBWon
                          ? 'border-court bg-court-soft'
                          : 'border-slate-200 bg-slate-50',
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-black text-slate-500">B팀</span>
                          {teamBWon && (
                            <span className="rounded bg-court px-1.5 py-0.5 text-[10px] font-black text-white">
                              B승
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-base font-black text-arena-ink">
                          {record.teamBNames[0]} · {record.teamBNames[1]}
                        </p>
                      </div>
                      {score && (
                        <span
                          className={cn(
                            'text-2xl font-black tabular-nums',
                            teamBWon ? 'text-court-strong' : 'text-slate-700',
                          )}
                        >
                          {score.teamB}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 점수-승패 불일치 경고 + 원클릭 뒤집기 */}
                  {hasScoreWinnerMismatch && score && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                        점수({score.teamA}:{score.teamB})와 선택된 승패({record.winner}승)가 다릅니다.
                      </span>
                      <button
                        type="button"
                        onClick={() => handleFlipScore(record)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-400 bg-white px-2.5 text-xs font-black text-amber-950 hover:bg-amber-100"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        점수 뒤집기 ({score.teamB}:{score.teamA})
                      </button>
                    </div>
                  )}

                  {/* 인라인 점수 입력/수정 패널 */}
                  {isEditingScore && (
                    <div className="rounded-xl border-2 border-arena-ink bg-slate-50 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-arena-ink">
                          점수 수정 (저장 시 승패 자동 반영)
                        </span>
                        {score && (
                          <button
                            type="button"
                            onClick={() => {
                              onNotify(store.updateMatchScore(record.id, undefined));
                              setEditingScoreMatchId(null);
                            }}
                            className="text-xs font-bold text-rose-700 hover:underline"
                          >
                            점수 삭제
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={99}
                          placeholder="A팀 점수"
                          aria-label="A팀 점수 수정"
                          value={draftScoreA}
                          onChange={(event) => setDraftScoreA(event.target.value)}
                          className="min-h-[44px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-center text-base font-black text-arena-ink tabular-nums focus:border-court focus:outline-none"
                        />
                        <span className="text-base font-black text-slate-500">:</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={99}
                          placeholder="B팀 점수"
                          aria-label="B팀 점수 수정"
                          value={draftScoreB}
                          onChange={(event) => setDraftScoreB(event.target.value)}
                          className="min-h-[44px] w-full rounded-xl border-2 border-slate-300 bg-white px-3 text-center text-base font-black text-arena-ink tabular-nums focus:border-court focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingScoreMatchId(null)}
                          className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          취소
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveScore(record.id)}
                          className="min-h-[38px] rounded-lg bg-court px-4 text-xs font-black text-white hover:bg-court-strong"
                        >
                          점수 저장
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 선택적 승패 기록 버튼 (A승 / B승) + 점수 수정 */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenScoreEditor(record)}
                      aria-expanded={isEditingScore}
                      className={cn(
                        'inline-flex min-h-[40px] items-center gap-1 rounded-xl border-2 px-3 text-xs font-black transition-colors',
                        isEditingScore
                          ? 'border-arena-ink bg-arena-ink text-volt'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
                      )}
                    >
                      <Hash className="h-3.5 w-3.5" />
                      {score ? '점수 수정' : '점수 입력'}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleWinner(record.id, record.winner, 'A')}
                        aria-pressed={teamAWon}
                        className={cn(
                          'flex min-h-[42px] min-w-[74px] items-center justify-center gap-1 rounded-xl border-2 px-3 text-xs font-black transition-all active:scale-[0.97]',
                          teamAWon
                            ? 'border-court-strong bg-court text-white shadow-xs'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100',
                        )}
                      >
                        {teamAWon && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        A승
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleWinner(record.id, record.winner, 'B')}
                        aria-pressed={teamBWon}
                        className={cn(
                          'flex min-h-[42px] min-w-[74px] items-center justify-center gap-1 rounded-xl border-2 px-3 text-xs font-black transition-all active:scale-[0.97]',
                          teamBWon
                            ? 'border-court-strong bg-court text-white shadow-xs'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100',
                        )}
                      >
                        {teamBWon && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        B승
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 경기 기록 삭제 확인 모달 (참여자 경기 수 동시 차감 안내) */}
      <ConfirmModal
        open={deleteTarget !== null}
        title="이 경기 기록을 삭제할까요?"
        description={
          deleteTarget
            ? `${deleteTarget.courtLabel} ${MATCH_TYPE_META[deleteTarget.matchType].label} (${deleteTarget.teamANames.join('·')} vs ${deleteTarget.teamBNames.join('·')}) 기록을 삭제합니다.\n참여한 선수 4명의 오늘 경기 수도 1경기씩 함께 차감됩니다.`
            : ''
        }
        confirmLabel="기록 삭제"
        tone="danger"
        onConfirm={handleConfirmDeleteRecord}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* 오늘 모임 종료 (새 모임 시작) 확인 모달 */}
      <ConfirmModal
        open={isEndSessionModalOpen}
        title="오늘 모임을 종료하고 새 모임을 시작할까요?"
        description={
          '등록된 회원 명단은 그대로 유지됩니다.\n오늘의 출석 상태(전원 미출석), 경기 수, 진행 중인 코트, 다음 예정 경기, 경기 기록만 깔끔하게 초기화됩니다.'
        }
        confirmLabel="오늘 모임 종료"
        tone="warning"
        onConfirm={handleConfirmEndSession}
        onCancel={() => setIsEndSessionModalOpen(false)}
      />
    </div>
  );
}
