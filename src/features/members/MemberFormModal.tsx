import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Check, Minus, Plus, RotateCcw, X } from 'lucide-react';
import {
  formatSkillScore,
  GENDER_META,
  getDefaultSkillScore,
  normalizeSkillScore,
  SKILL_GRADE_META,
  SKILL_GRADE_ORDER,
  SKILL_SCORE_MAX,
  SKILL_SCORE_MIN,
  SKILL_SCORE_STEP,
} from '@/constants/matchTypes';
import { cn } from '@/lib/cn';
import type { Gender, Member, MemberFormInput, SkillGrade } from '@/types';

export interface MemberFormModalProps {
  editingMember: Member | null;
  initialName?: string;
  onClose: () => void;
  onSubmit: (input: MemberFormInput) => void;
}

export function MemberFormModal({
  editingMember,
  initialName = '',
  onClose,
  onSubmit,
}: MemberFormModalProps) {
  const initialGrade: SkillGrade = editingMember?.grade ?? 'C';
  const [name, setName] = useState(editingMember?.name ?? initialName);
  const [gender, setGender] = useState<Gender>(editingMember?.gender ?? 'M');
  const [grade, setGrade] = useState<SkillGrade>(initialGrade);
  const [skillScore, setSkillScore] = useState<number>(
    editingMember?.skillScore ?? getDefaultSkillScore(initialGrade),
  );
  const [memo, setMemo] = useState(editingMember?.memo ?? '');

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const gradeDefaultScore = getDefaultSkillScore(grade);
  const scoreDiff = Math.round((skillScore - gradeDefaultScore) * 10) / 10;

  const handleSelectGrade = (nextGrade: SkillGrade) => {
    setGrade(nextGrade);
    setSkillScore(getDefaultSkillScore(nextGrade));
  };

  const handleAdjustScore = (delta: number) => {
    setSkillScore((prev) => normalizeSkillScore(prev + delta));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }
    onSubmit({
      name: name.trim(),
      gender,
      grade,
      skillScore: normalizeSkillScore(skillScore),
      memo: memo.trim() || undefined,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6"
      >
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <h3 id="member-modal-title" className="text-lg font-black text-slate-950">
            {editingMember ? '회원 정보 수정' : '새 회원 등록'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* 이름 */}
          <div>
            <label htmlFor="member-name" className="block text-xs font-black text-slate-700">
              이름 *
            </label>
            <input
              id="member-name"
              type="text"
              required
              autoFocus
              maxLength={20}
              placeholder="예: 홍길동"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-base font-bold text-slate-950 placeholder:text-slate-400 focus:border-slate-950 focus:outline-none"
            />
          </div>

          {/* 성별 */}
          <div>
            <span className="block text-xs font-black text-slate-700">성별</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              {(['M', 'F'] as const).map((option) => {
                const isSelected = gender === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setGender(option)}
                    className={cn(
                      'flex min-h-[48px] items-center justify-center rounded-xl border-2 text-sm font-black transition-all active:scale-[0.98]',
                      isSelected
                        ? option === 'M'
                          ? 'border-blue-700 bg-blue-600 text-white shadow-xs'
                          : 'border-rose-700 bg-rose-600 text-white shadow-xs'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
                    )}
                  >
                    {GENDER_META[option].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 급수 (8단계: S-G) */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-700">급수 (8단계)</span>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                S=8.5 · A=7 · B=6 · C=5 · D=4 · E=3 · F=2 · G=1
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-2">
              {SKILL_GRADE_ORDER.map((option) => {
                const isSelected = grade === option;
                const meta = SKILL_GRADE_META[option];
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleSelectGrade(option)}
                    className={cn(
                      'flex min-h-[52px] flex-col items-center justify-center rounded-xl border-2 px-1 py-1.5 text-xs font-black transition-all active:scale-[0.97]',
                      isSelected
                        ? 'border-slate-950 bg-slate-950 text-emerald-300 shadow-xs'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
                    )}
                  >
                    <span className="leading-tight">{meta.label}</span>
                    <span
                      className={cn(
                        'mt-0.5 text-[10px] font-bold tabular-nums',
                        isSelected ? 'text-slate-300' : 'text-slate-500',
                      )}
                    >
                      {formatSkillScore(meta.score)}점
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 실력 점수 0.5 단위 미세조정 */}
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-black text-slate-800">
                  실력 점수 (0.5 단위 미세조정)
                </span>
                <p className="text-[11px] font-semibold text-slate-500">
                  팀 밸런스 매칭에 직접 반영됩니다. ({SKILL_SCORE_MIN}-{SKILL_SCORE_MAX}점)
                </p>
              </div>
              {scoreDiff !== 0 && (
                <button
                  type="button"
                  onClick={() => setSkillScore(gradeDefaultScore)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  기본값
                </button>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={skillScore <= SKILL_SCORE_MIN}
                onClick={() => handleAdjustScore(-SKILL_SCORE_STEP)}
                aria-label="실력 점수 0.5 감소"
                className={cn(
                  'flex min-h-[48px] min-w-[74px] items-center justify-center gap-1 rounded-xl border-2 text-sm font-black transition-all active:scale-[0.96]',
                  skillScore <= SKILL_SCORE_MIN
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                    : 'border-slate-300 bg-white text-slate-950 hover:bg-slate-100',
                )}
              >
                <Minus className="h-4 w-4" />
                0.5
              </button>

              <div className="text-center">
                <div className="text-2xl font-black text-slate-950 tabular-nums">
                  {formatSkillScore(skillScore)}
                  <span className="ml-0.5 text-sm font-bold text-slate-500">점</span>
                </div>
                <div className="text-[11px] font-extrabold tabular-nums">
                  {scoreDiff === 0 ? (
                    <span className="text-slate-500">{SKILL_GRADE_META[grade].label} 기본값</span>
                  ) : scoreDiff > 0 ? (
                    <span className="text-emerald-700">
                      {SKILL_GRADE_META[grade].label} 기준 +{scoreDiff}
                    </span>
                  ) : (
                    <span className="text-amber-700">
                      {SKILL_GRADE_META[grade].label} 기준 {scoreDiff}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={skillScore >= SKILL_SCORE_MAX}
                onClick={() => handleAdjustScore(SKILL_SCORE_STEP)}
                aria-label="실력 점수 0.5 증가"
                className={cn(
                  'flex min-h-[48px] min-w-[74px] items-center justify-center gap-1 rounded-xl border-2 text-sm font-black transition-all active:scale-[0.96]',
                  skillScore >= SKILL_SCORE_MAX
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                    : 'border-slate-300 bg-white text-slate-950 hover:bg-slate-100',
                )}
              >
                <Plus className="h-4 w-4" />
                0.5
              </button>
            </div>
          </div>

          {/* 메모 */}
          <div>
            <label htmlFor="member-memo" className="block text-xs font-black text-slate-700">
              메모 (선택)
            </label>
            <input
              id="member-memo"
              type="text"
              maxLength={24}
              placeholder="예: 게스트, 신규, 레슨생"
              value={memo}
              onChange={(event) => setMemo(event.target.value)}
              className="mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-sm font-bold text-slate-950 placeholder:text-slate-400 focus:border-slate-950 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[52px] rounded-xl border-2 border-slate-300 bg-white text-sm font-extrabold text-slate-700 hover:bg-slate-100"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className={cn(
                'flex min-h-[52px] items-center justify-center gap-2 rounded-xl text-sm font-black shadow-sm transition-all',
                name.trim()
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700 active:scale-[0.98]'
                  : 'cursor-not-allowed bg-slate-200 text-slate-500',
              )}
            >
              <Check className="h-5 w-5" />
              {editingMember ? '수정 저장' : '등록 및 출석'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
