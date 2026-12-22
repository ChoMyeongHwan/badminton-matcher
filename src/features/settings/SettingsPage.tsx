import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FocusEvent, FormEvent } from 'react';
import {
  Check,
  Download,
  LogOut,
  Minus,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { BALANCE_LABEL_META, formatSkillScore } from '@/constants/matchTypes';
import { MAX_COURT_COUNT, MIN_COURT_COUNT } from '@/constants/mockData';
import type { ActionResult, ClubStore } from '@/hooks/useClubStore';
import { cn } from '@/lib/cn';
import type { MatchingStrategy, RepeatAvoidanceStrength } from '@/types';

const STRATEGY_OPTIONS: readonly {
  id: MatchingStrategy;
  title: string;
  description: string;
}[] = [
  {
    id: 'balanced',
    title: '균형 매칭 (추천)',
    description: '경기 수 공정성, 실력 점수 밸런스, 자연스러운 복식 구성을 종합적으로 맞춥니다.',
  },
  {
    id: 'fairness-first',
    title: '대기 순번 최우선',
    description: '성별이나 급수보다 대기열 1-4번 인원을 가장 먼저 코트에 올립니다.',
  },
  {
    id: 'same-gender-first',
    title: '남복/여복 우선',
    description: '가능하면 남복·여복을 먼저 편성하고, 인원이 부족할 때 혼복을 구성합니다.',
  },
] as const;

const REPEAT_STRENGTH_OPTIONS: readonly {
  id: RepeatAvoidanceStrength;
  label: string;
  sublabel: string;
}[] = [
  { id: 'off', label: '끄기', sublabel: '점수차만 고려' },
  { id: 'normal', label: '보통 (추천)', sublabel: '최근 6경기 회피' },
  { id: 'strong', label: '강함', sublabel: '최근 20경기 회피' },
] as const;

const TOLERANCE_PRESETS: readonly { value: number; label: string }[] = [
  { value: 0.5, label: '0.5점 (엄격)' },
  { value: 1.0, label: '1.0점' },
  { value: 1.5, label: '1.5점 (추천)' },
  { value: 2.0, label: '2.0점 (여유)' },
  { value: 3.0, label: '3.0점' },
] as const;

const SCORE_PRESETS = [21, 25, 30] as const;
const COURT_PRESETS = [1, 2, 3, 4, 5, 6] as const;

type PendingConfirmType = 'sample16' | 'endSession' | 'resetAll' | null;

export interface SettingsPageProps {
  store: ClubStore;
  onNotify: (result: ActionResult) => void;
}

export function SettingsPage({ store, onNotify }: SettingsPageProps) {
  const [clubNameDraft, setClubNameDraft] = useState(store.settings.clubName);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmType>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const clubNameFormRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    setClubNameDraft(store.settings.clubName);
  }, [store.settings.clubName]);

  const trimmedClubName = clubNameDraft.trim();
  const isClubNameDirty = trimmedClubName !== store.settings.clubName;
  const isClubNameEmpty = trimmedClubName.length === 0;

  const highestPlayingCourtNumber = useMemo(
    () =>
      store.courts.reduce(
        (maxNum, court) => (court.status === 'playing' ? Math.max(maxNum, court.number) : maxNum),
        0,
      ),
    [store.courts],
  );

  const commitClubName = () => {
    const trimmed = clubNameDraft.trim();
    if (!trimmed) {
      setClubNameDraft(store.settings.clubName);
      onNotify({ ok: false, message: '모임 이름은 비워둘 수 없어 기존 이름으로 유지했습니다.' });
      return;
    }
    if (trimmed === store.settings.clubName) {
      return;
    }
    onNotify(store.updateSettings({ clubName: trimmed }));
  };

  const handleSaveClubName = (event: FormEvent) => {
    event.preventDefault();
    commitClubName();
  };

  const handleClubNameBlur = (event: FocusEvent<HTMLInputElement>) => {
    // 폼 내부의 [저장] 버튼 클릭으로 포커스가 이동할 때는 onSubmit에서 1회만 저장
    if (event.relatedTarget && clubNameFormRef.current?.contains(event.relatedTarget as Node)) {
      return;
    }
    if (clubNameDraft.trim() !== store.settings.clubName) {
      commitClubName();
    }
  };

  const handleCourtCountChange = (delta: number) => {
    const next = Math.max(
      MIN_COURT_COUNT,
      Math.min(MAX_COURT_COUNT, store.settings.courtCount + delta),
    );
    if (next === store.settings.courtCount) {
      return;
    }
    onNotify(store.updateSettings({ courtCount: next }));
  };

  const handleExportJson = () => {
    const json = store.exportBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const today = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dropin-backup-${today}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify({ ok: true, message: '모임 명단 백업 파일을 저장했습니다.' });
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      const result = store.importBackupJson(text);
      onNotify(result);
    } catch {
      onNotify({ ok: false, message: '백업 파일을 읽는 중 오류가 발생했습니다.' });
    } finally {
      event.target.value = '';
    }
  };

  const handleConfirmAction = () => {
    if (pendingConfirm === 'sample16') {
      onNotify(store.loadSampleMembers16());
    } else if (pendingConfirm === 'endSession') {
      onNotify(store.endTodaySession());
    } else if (pendingConfirm === 'resetAll') {
      onNotify(store.resetAllData());
    }
    setPendingConfirm(null);
  };

  const confirmDialogConfig = (() => {
    if (pendingConfirm === 'sample16') {
      return {
        title: '테스트용 샘플 회원 16명을 넣을까요?',
        description:
          '남성 10명·여성 6명(S-G 8개 급수 및 0.5 단위 실력 점수 골고루 분포)으로 회원 명단을 채웁니다.\n진행 중인 코트와 경기 기록은 깔끔하게 초기화됩니다.',
        confirmLabel: '샘플 16명 넣기',
        tone: 'emerald' as const,
      };
    }
    if (pendingConfirm === 'endSession') {
      return {
        title: '오늘 모임을 종료하고 새 모임을 시작할까요?',
        description:
          '등록된 회원 명단은 그대로 유지됩니다.\n오늘의 출석 상태(전원 미출석), 경기 수, 진행 중인 코트, 다음 예정 경기, 경기 기록만 깔끔하게 초기화됩니다.',
        confirmLabel: '오늘 모임 종료',
        tone: 'warning' as const,
      };
    }
    return {
      title: '전체 데이터를 초기화할까요?',
      description:
        '등록된 모든 회원 명단, 진행 중인 코트, 완료된 경기 기록, 모임 설정이 완전히 삭제되고 처음 상태로 돌아갑니다.\n필요하다면 먼저 명단 파일 저장으로 백업해 주세요.',
      confirmLabel: '전체 초기화 실행',
      tone: 'danger' as const,
    };
  })();

  const tolerance = store.settings.maxAllowedScoreDiff;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* 1. 모임 및 코트 설정 */}
      <section className="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <SlidersHorizontal className="h-5 w-5 text-court" />
          <h3 className="text-base font-black text-arena-ink">모임 및 코트 설정</h3>
        </div>

        {/* 모임 이름 (포커스 해제 시 자동 저장 + 미저장 상태 표시) */}
        <form ref={clubNameFormRef} onSubmit={handleSaveClubName} className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="club-name-input" className="block text-xs font-black text-slate-700">
              모임 이름
            </label>
            {isClubNameEmpty ? (
              <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-black text-rose-800">
                이름을 입력해 주세요
              </span>
            ) : isClubNameDirty ? (
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-900">
                저장되지 않은 변경 · 포커스 해제 시 자동 저장
              </span>
            ) : (
              <span className="rounded-md bg-court-soft px-2 py-0.5 text-[11px] font-bold text-court-strong">
                저장됨
              </span>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="club-name-input"
              type="text"
              maxLength={32}
              value={clubNameDraft}
              onChange={(event) => setClubNameDraft(event.target.value)}
              onBlur={handleClubNameBlur}
              className={cn(
                'min-h-[48px] flex-1 rounded-xl border-2 bg-white px-4 text-sm font-bold text-arena-ink focus:outline-none',
                isClubNameDirty
                  ? 'border-amber-400 focus:border-court'
                  : 'border-slate-300 focus:border-court',
              )}
            />
            <button
              type="submit"
              disabled={!isClubNameDirty || isClubNameEmpty}
              className={cn(
                'flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-5 text-sm font-black transition-all active:scale-[0.98]',
                isClubNameDirty && !isClubNameEmpty
                  ? 'bg-court text-white shadow-xs hover:bg-court-strong'
                  : 'cursor-not-allowed bg-slate-200 text-slate-500',
              )}
            >
              <Check className="h-4 w-4" />
              저장
            </button>
          </div>
        </form>

        {/* 운영 코트 수 (1-6개, 기본 2코트) */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-black text-arena-ink">운영 코트 수 (1-6코트 · 기본 2코트)</p>
              <p className="text-xs font-semibold text-slate-600">
                실제 체육관 대관 코트 수에 맞춰 1개부터 6개까지 바로 조절합니다.
              </p>
              {highestPlayingCourtNumber > 0 && (
                <p className="mt-1 text-[11px] font-extrabold text-amber-800">
                  현재 {highestPlayingCourtNumber}번 코트에서 경기 중이라 {highestPlayingCourtNumber}코트 미만으로 줄일 수 없습니다.
                </p>
              )}
            </div>
            <div className="flex items-center gap-3 self-end sm:self-auto">
              <button
                type="button"
                disabled={store.settings.courtCount <= MIN_COURT_COUNT}
                aria-disabled={
                  store.settings.courtCount <= Math.max(MIN_COURT_COUNT, highestPlayingCourtNumber)
                }
                onClick={() => handleCourtCountChange(-1)}
                aria-label="코트 수 감소"
                className={cn(
                  'flex h-12 w-12 items-center justify-center rounded-xl border-2 font-black transition-all',
                  store.settings.courtCount <= MIN_COURT_COUNT
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                    : store.settings.courtCount <= highestPlayingCourtNumber
                      ? 'border-dashed border-slate-300 bg-slate-100/80 text-slate-400 opacity-75 hover:bg-slate-100'
                      : 'border-slate-300 bg-white text-arena-ink hover:bg-slate-100 active:scale-[0.96]',
                )}
              >
                <Minus className="h-5 w-5" />
              </button>
              <span className="w-12 text-center text-2xl font-black text-arena-ink tabular-nums">
                {store.settings.courtCount}
              </span>
              <button
                type="button"
                disabled={store.settings.courtCount >= MAX_COURT_COUNT}
                onClick={() => handleCourtCountChange(1)}
                aria-label="코트 수 증가"
                className={cn(
                  'flex h-12 w-12 items-center justify-center rounded-xl border-2 font-black transition-all',
                  store.settings.courtCount >= MAX_COURT_COUNT
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                    : 'border-slate-300 bg-white text-arena-ink hover:bg-slate-100 active:scale-[0.96]',
                )}
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-2">
            {COURT_PRESETS.map((count) => {
              const isActive = store.settings.courtCount === count;
              const isBlockedByPlaying = count < highestPlayingCourtNumber;
              return (
                <button
                  key={count}
                  type="button"
                  aria-disabled={isBlockedByPlaying}
                  title={
                    isBlockedByPlaying
                      ? `${count + 1}번 이상 코트가 경기 중이라 축소할 수 없습니다`
                      : `${count}개 코트로 설정`
                  }
                  onClick={() => onNotify(store.updateSettings({ courtCount: count }))}
                  className={cn(
                    'flex min-h-[48px] flex-col items-center justify-center rounded-xl border-2 text-sm font-black tabular-nums transition-all active:scale-[0.97]',
                    isActive
                      ? 'border-arena-ink bg-arena-ink text-volt'
                      : isBlockedByPlaying
                        ? 'border-dashed border-slate-300 bg-slate-100/80 text-slate-400 opacity-75 hover:bg-slate-100'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100',
                  )}
                >
                  <span>{count}</span>
                  {isBlockedByPlaying && (
                    <span className="text-[9px] font-extrabold leading-none text-slate-400">
                      경기 중
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 기본 목표 점수 */}
        <div className="space-y-2">
          <span className="block text-xs font-black text-slate-700">기본 목표 점수</span>
          <div className="grid grid-cols-3 gap-2">
            {SCORE_PRESETS.map((score) => {
              const isActive = store.settings.defaultTargetScore === score;
              return (
                <button
                  key={score}
                  type="button"
                  onClick={() => onNotify(store.updateSettings({ defaultTargetScore: score }))}
                  className={cn(
                    'min-h-[48px] rounded-xl border-2 text-sm font-black transition-all',
                    isActive
                      ? 'border-arena-ink bg-arena-ink text-volt'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
                  )}
                >
                  {score}점
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. 기본 매칭 옵션 */}
      <section className="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-5">
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-base font-black text-arena-ink">기본 매칭 옵션</h3>
          <p className="mt-0.5 text-xs font-semibold text-slate-600">
            같은 사람 중복 방지 강도와 팀 급수 차이 허용 기준을 모임 분위기에 맞게 조정합니다.
          </p>
        </div>

        {/* 같은 사람 중복 방지 강도 */}
        <div className="space-y-2">
          <div>
            <span className="block text-xs font-black text-slate-700">
              같은 사람 중복 방지 강도
            </span>
            <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
              최근 경기에서 같은 편·상대였던 조합이 반복되지 않게 조절합니다.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {REPEAT_STRENGTH_OPTIONS.map((option) => {
              const isSelected = store.settings.repeatAvoidanceStrength === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() =>
                    onNotify(store.updateSettings({ repeatAvoidanceStrength: option.id }))
                  }
                  className={cn(
                    'flex min-h-[60px] flex-col items-center justify-center rounded-xl border-2 px-2 py-2 text-center transition-all active:scale-[0.97]',
                    isSelected
                      ? 'border-court bg-court-soft text-arena-ink shadow-2xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                  )}
                >
                  <span className="text-xs sm:text-sm font-black">{option.label}</span>
                  <span className="mt-0.5 text-[11px] font-semibold text-slate-500">
                    {option.sublabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 급수(점수) 차이 허용치 */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div>
            <p className="text-sm font-black text-arena-ink">급수(점수) 차이 허용치</p>
            <p className="mt-0.5 text-xs font-semibold text-slate-600">
              양 팀 합산 실력 점수 차이가 허용치를 넘으면 코트 카드에{' '}
              <span className="font-black text-amber-800">차이큼</span> 배지로 표시됩니다.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {TOLERANCE_PRESETS.map((preset) => {
              const isSelected = tolerance === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() =>
                    onNotify(store.updateSettings({ maxAllowedScoreDiff: preset.value }))
                  }
                  className={cn(
                    'min-h-[44px] rounded-xl border-2 px-3.5 text-xs sm:text-sm font-black tabular-nums transition-all active:scale-[0.97]',
                    isSelected
                      ? 'border-arena-ink bg-arena-ink text-volt'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100',
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-extrabold tabular-nums">
            <span
              className={cn(
                'rounded-lg border px-2.5 py-1',
                BALANCE_LABEL_META['최적'].badgeClass,
              )}
            >
              최적: 차이 0.5점 이하
            </span>
            {tolerance > 0.5 && (
              <span
                className={cn(
                  'rounded-lg border px-2.5 py-1',
                  BALANCE_LABEL_META['무난'].badgeClass,
                )}
              >
                무난: 차이 {formatSkillScore(tolerance)}점 이하
              </span>
            )}
            <span
              className={cn(
                'rounded-lg border px-2.5 py-1',
                BALANCE_LABEL_META['차이큼'].badgeClass,
              )}
            >
              차이큼: 차이 {formatSkillScore(tolerance)}점 초과
            </span>
          </div>
        </div>

        {/* 자동 매칭 방식 */}
        <div className="space-y-2">
          <span className="block text-xs font-black text-slate-700">자동 매칭 방식</span>
          <div className="space-y-2">
            {STRATEGY_OPTIONS.map((option) => {
              const isSelected = store.settings.matchingStrategy === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onNotify(store.updateSettings({ matchingStrategy: option.id }))}
                  className={cn(
                    'flex w-full min-h-[58px] items-start justify-between gap-3 rounded-2xl border-2 p-3.5 text-left transition-all',
                    isSelected
                      ? 'border-court bg-court-soft/80'
                      : 'border-slate-200 bg-white hover:bg-slate-50',
                  )}
                >
                  <div>
                    <p className="text-sm font-black text-arena-ink">{option.title}</p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-600">
                      {option.description}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2',
                      isSelected
                        ? 'border-court bg-court text-white'
                        : 'border-slate-300 bg-white',
                    )}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 코트 카드 급수 배지 표시 토글 */}
        <button
          type="button"
          role="switch"
          aria-checked={store.settings.showGradeOnCourt}
          onClick={() =>
            onNotify(
              store.updateSettings({
                showGradeOnCourt: !store.settings.showGradeOnCourt,
              }),
            )
          }
          className="flex w-full min-h-[56px] items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left hover:bg-slate-100"
        >
          <div>
            <p className="text-sm font-black text-arena-ink">코트 카드에 급수 배지 표시</p>
            <p className="text-xs font-semibold text-slate-600">
              진행 중인 코트 화면에서 선수 이름 옆에 S-G 급수를 함께 표시합니다.
            </p>
          </div>
          <span
            className={cn(
              'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors',
              store.settings.showGradeOnCourt ? 'bg-court' : 'bg-slate-300',
            )}
          >
            <span
              className={cn(
                'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                store.settings.showGradeOnCourt ? 'translate-x-6' : 'translate-x-1',
              )}
            />
          </span>
        </button>
      </section>

      {/* 3. 운영진 인계용 명단 파일 백업 및 복원 */}
      <section className="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-black text-arena-ink">명단 파일 백업 및 복원</h3>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-700 tabular-nums">
              회원 {store.members.length}명 · 코트 {store.courts.length}개 · 기록{' '}
              {store.matches.length}건
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold text-slate-600">
            다른 운영진에게 회원 명단과 설정을 그대로 넘기거나 휴대폰을 바꿀 때 백업 파일을 카톡으로 전달해 바로 불러올 수 있습니다.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-arena-ink px-4 text-sm font-black text-white shadow-xs hover:bg-arena-panel active:scale-[0.98]"
          >
            <Download className="h-4 w-4 text-volt" />
            명단 파일 저장 (.json)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 border-arena-ink bg-white px-4 text-sm font-black text-arena-ink hover:bg-slate-100 active:scale-[0.98]"
          >
            <Upload className="h-4 w-4" />
            명단 파일 불러오기
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </section>

      {/* 4. 테스트 샘플 & 초기화 */}
      <section className="rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-base font-black text-arena-ink">테스트 데이터 및 초기화</h3>
        </div>

        <div className="rounded-2xl border-2 border-teal-200 bg-court-soft/80 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-black text-arena-ink">테스트용 샘플 회원 16명 넣기</p>
            <p className="mt-0.5 text-xs font-semibold text-slate-700">
              남성 10명 · 여성 6명, S-G 8개 급수와 0.5 단위 실력 점수가 골고루 분포된 샘플 명단을 한 번에 세팅합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPendingConfirm('sample16')}
            className="flex min-h-[50px] shrink-0 items-center justify-center gap-2 rounded-xl bg-court px-4 text-sm font-black text-white shadow-xs hover:bg-court-strong active:scale-[0.98]"
          >
            <Users className="h-4 w-4" />
            샘플 16명 넣기
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setPendingConfirm('endSession')}
            className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 px-4 text-sm font-black text-amber-950 hover:bg-amber-100 active:scale-[0.98]"
          >
            <LogOut className="h-4 w-4" />
            오늘 모임 종료 (명단 유지)
          </button>

          <button
            type="button"
            onClick={() => setPendingConfirm('resetAll')}
            className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border-2 border-rose-600 bg-rose-600 px-4 text-sm font-black text-white shadow-xs hover:bg-rose-700 active:scale-[0.98]"
          >
            <Trash2 className="h-4 w-4" />
            전체 데이터 초기화
          </button>
        </div>
      </section>

      {/* 앱 안내 */}
      <section className="flex items-start gap-3 rounded-2xl border border-arena-line bg-arena-ink p-4 text-slate-200">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-volt" />
        <div className="text-xs leading-relaxed">
          <p className="font-black text-white">드롭인 (DropIn) · 단일 모임 운영진 전용</p>
          <p className="mt-1 text-slate-300">
            모든 데이터는 외부 서버로 전송되지 않고 지금 사용하는 휴대폰에 자동 저장됩니다. 모바일 브라우저 메뉴에서 &apos;홈 화면에 추가&apos;하면 전용 앱처럼 전체 화면으로 쓸 수 있습니다.
          </p>
        </div>
      </section>

      {/* 확인 창 모달 */}
      <ConfirmModal
        open={pendingConfirm !== null}
        title={confirmDialogConfig.title}
        description={confirmDialogConfig.description}
        confirmLabel={confirmDialogConfig.confirmLabel}
        tone={confirmDialogConfig.tone}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
