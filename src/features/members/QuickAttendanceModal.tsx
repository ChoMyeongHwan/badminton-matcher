import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  GENDER_META,
  getDefaultSkillScore,
  SKILL_GRADE_META,
  SKILL_GRADE_ORDER,
} from '@/constants/matchTypes';
import type { QuickAttendanceInput } from '@/hooks/useClubStore';
import { cn } from '@/lib/cn';
import type { Gender, Member, MemberFormInput, SkillGrade } from '@/types';

interface UnregisteredDraft {
  include: boolean;
  gender: Gender;
  grade: SkillGrade;
}

const DEFAULT_DRAFT: UnregisteredDraft = {
  include: true,
  gender: 'M',
  grade: 'C',
};

/**
 * 구글 스프레드시트 열/행 복사 또는 쉼표 구분 명단을 이름 배열로 파싱합니다.
 */
function parsePastedNames(raw: string): string[] {
  const tokens = raw.split(/[\r\n,\t;]+/);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const token of tokens) {
    const cleaned = token
      .trim()
      .replace(/^\d+[.)]\s*/, '')
      .replace(/^[-*•]\s*/, '')
      .trim();
    if (!cleaned) {
      continue;
    }
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }

  return result;
}

export interface QuickAttendanceModalProps {
  members: Member[];
  onClose: () => void;
  onApply: (input: QuickAttendanceInput) => void;
  onOpenDetailRegister: (name: string) => void;
}

export function QuickAttendanceModal({
  members,
  onClose,
  onApply,
  onOpenDetailRegister,
}: QuickAttendanceModalProps) {
  const [rawText, setRawText] = useState('');
  const [markUnmatchedAbsent, setMarkUnmatchedAbsent] = useState(false);
  const [draftMap, setDraftMap] = useState<Record<string, UnregisteredDraft>>({});

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const parsedNames = useMemo(() => parsePastedNames(rawText), [rawText]);

  const { matchedMembers, unregisteredNames } = useMemo(() => {
    const byName = new Map<string, Member[]>();
    for (const member of members) {
      const key = member.name.trim().toLowerCase();
      const existing = byName.get(key) ?? [];
      existing.push(member);
      byName.set(key, existing);
    }

    const matched: Member[] = [];
    const matchedIds = new Set<string>();
    const unregistered: string[] = [];

    for (const name of parsedNames) {
      const candidates = byName.get(name.toLowerCase());
      if (candidates && candidates.length > 0) {
        for (const candidate of candidates) {
          if (!matchedIds.has(candidate.id)) {
            matchedIds.add(candidate.id);
            matched.push(candidate);
          }
        }
      } else {
        unregistered.push(name);
      }
    }

    return { matchedMembers: matched, unregisteredNames: unregistered };
  }, [members, parsedNames]);

  const getDraft = (name: string): UnregisteredDraft => draftMap[name] ?? DEFAULT_DRAFT;

  const updateDraft = (name: string, partial: Partial<UnregisteredDraft>) => {
    setDraftMap((prev) => ({
      ...prev,
      [name]: {
        ...(prev[name] ?? DEFAULT_DRAFT),
        ...partial,
      },
    }));
  };

  const selectedNewMembers: MemberFormInput[] = useMemo(() => {
    return unregisteredNames
      .filter((name) => (draftMap[name] ?? DEFAULT_DRAFT).include)
      .map((name) => {
        const draft = draftMap[name] ?? DEFAULT_DRAFT;
        return {
          name,
          gender: draft.gender,
          grade: draft.grade,
          skillScore: getDefaultSkillScore(draft.grade),
        };
      });
  }, [draftMap, unregisteredNames]);

  const canApplyAny = matchedMembers.length > 0 || selectedNewMembers.length > 0;

  const handleApplyMatchedOnly = () => {
    if (matchedMembers.length === 0) {
      return;
    }
    onApply({
      matchedMemberIds: matchedMembers.map((member) => member.id),
      markUnmatchedAbsent,
    });
    if (unregisteredNames.length === 0) {
      onClose();
    } else {
      // 등록 회원은 처리 완료했으므로 미등록 이름만 남겨 바로 신규 등록할 수 있게 유지
      setRawText(unregisteredNames.join('\n'));
      setMarkUnmatchedAbsent(false);
    }
  };

  const handleApplyAll = () => {
    if (!canApplyAny) {
      return;
    }
    onApply({
      matchedMemberIds: matchedMembers.map((member) => member.id),
      newMembers: selectedNewMembers,
      markUnmatchedAbsent,
    });
    onClose();
  };

  const primaryButtonLabel = (() => {
    if (matchedMembers.length > 0 && selectedNewMembers.length > 0) {
      return `등록 ${matchedMembers.length}명 출석 + 신규 ${selectedNewMembers.length}명 등록`;
    }
    if (matchedMembers.length > 0) {
      return `등록 회원 ${matchedMembers.length}명 출석 체크`;
    }
    if (selectedNewMembers.length > 0) {
      return `신규 ${selectedNewMembers.length}명 등록 및 출석`;
    }
    return '참석자 이름을 붙여넣어 주세요';
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-attendance-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-emerald-400">
              <ClipboardPaste className="h-5 w-5" />
            </div>
            <div>
              <h3 id="quick-attendance-title" className="text-lg font-black text-slate-950">
                빠른 출석 체크
              </h3>
              <p className="text-xs font-semibold text-slate-600">
                구글 스프레드시트·카톡 참석자 명단(줄바꿈/쉼표)을 붙여넣으세요.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 스크롤 본문 */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 sm:px-6">
          {/* 텍스트 붙여넣기 영역 */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="quick-attendance-input" className="text-xs font-black text-slate-700">
                참석자 이름 목록 (줄바꿈 또는 쉼표 구분)
              </label>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-slate-500 tabular-nums">
                  인식됨 {parsedNames.length}명
                </span>
                {rawText.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRawText('')}
                    className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200"
                  >
                    지우기
                  </button>
                )}
              </div>
            </div>
            <textarea
              id="quick-attendance-input"
              rows={4}
              autoFocus
              value={rawText}
              onChange={(event) => setRawText(event.target.value)}
              placeholder={'예시:\n김민수\n박지훈, 윤서연\n홍길동 (미등록 이름은 아래에서 바로 신규 등록 가능)'}
              className="mt-1.5 w-full rounded-2xl border-2 border-slate-300 bg-slate-50 p-3.5 text-sm font-bold text-slate-950 placeholder:font-medium placeholder:text-slate-400 focus:border-slate-950 focus:bg-white focus:outline-none"
            />
          </div>

          {/* 1. 등록된 회원 자동 매칭 결과 */}
          {parsedNames.length > 0 && (
            <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-black text-emerald-950">
                  <UserCheck className="h-4 w-4 text-emerald-700" />
                  등록된 회원 ({matchedMembers.length}명)
                </span>
                {matchedMembers.length > 0 && (
                  <span className="text-xs font-bold text-emerald-800">자동 출석 처리</span>
                )}
              </div>

              {matchedMembers.length === 0 ? (
                <p className="text-xs font-semibold text-slate-600">
                  일치하는 기존 등록 회원이 없습니다.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {matchedMembers.map((member) => (
                    <span
                      key={member.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-extrabold text-slate-900"
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" />
                      {member.name}
                      <span className="text-[11px] font-bold text-slate-500">
                        {GENDER_META[member.gender].short}·{SKILL_GRADE_META[member.grade].label}
                      </span>
                      {member.isAttending && (
                        <span className="rounded bg-slate-100 px-1 py-0.5 text-[10px] font-bold text-slate-500">
                          출석중
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              )}

              {/* 선택 옵션: 명단에 없는 기존 출석자 미출석 처리 */}
              {matchedMembers.length > 0 && (
                <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={markUnmatchedAbsent}
                    onChange={(event) => setMarkUnmatchedAbsent(event.target.checked)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  <span>붙여넣은 목록에 없는 기존 출석자는 미출석 처리 (경기 중 제외)</span>
                </label>
              )}
            </div>
          )}

          {/* 2. 미등록 이름 신규 등록 안내 */}
          {unregisteredNames.length > 0 && (
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-sm font-black text-amber-950">
                  <UserPlus className="h-4 w-4 text-amber-700" />
                  미등록 이름 ({unregisteredNames.length}명)
                </span>
                <span className="text-xs font-bold text-amber-900">
                  성별·급수 선택 후 함께 신규 등록하거나 상세 폼으로 등록하세요
                </span>
              </div>

              <div className="space-y-2">
                {unregisteredNames.map((name) => {
                  const draft = getDraft(name);
                  return (
                    <div
                      key={name}
                      className={cn(
                        'flex flex-col gap-2.5 rounded-xl border-2 bg-white p-3 transition-opacity sm:flex-row sm:items-center sm:justify-between',
                        draft.include ? 'border-amber-300' : 'border-slate-200 opacity-60',
                      )}
                    >
                      <label className="flex cursor-pointer items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={draft.include}
                          onChange={(event) =>
                            updateDraft(name, { include: event.target.checked })
                          }
                          className="h-5 w-5 shrink-0 accent-emerald-600"
                        />
                        <span className="truncate text-sm font-black text-slate-950">{name}</span>
                      </label>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {/* 성별 빠른 선택 */}
                        <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5">
                          {(['M', 'F'] as const).map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => updateDraft(name, { gender: option, include: true })}
                              className={cn(
                                'min-h-[34px] min-w-[36px] rounded-md px-2 text-xs font-black transition-colors',
                                draft.gender === option
                                  ? option === 'M'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-rose-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900',
                              )}
                            >
                              {GENDER_META[option].short}
                            </button>
                          ))}
                        </div>

                        {/* 급수 빠른 선택 (S-G 8단계) */}
                        <div className="grid grid-cols-4 gap-0.5 rounded-lg border border-slate-300 bg-slate-100 p-0.5 sm:inline-flex">
                          {SKILL_GRADE_ORDER.map((gradeOption) => (
                            <button
                              key={gradeOption}
                              type="button"
                              title={SKILL_GRADE_META[gradeOption].fullLabel}
                              onClick={() =>
                                updateDraft(name, { grade: gradeOption, include: true })
                              }
                              className={cn(
                                'min-h-[34px] min-w-[30px] rounded-md px-1.5 text-xs font-black transition-colors',
                                draft.grade === gradeOption
                                  ? 'bg-slate-950 text-emerald-300'
                                  : 'text-slate-600 hover:text-slate-900',
                              )}
                            >
                              {gradeOption}
                            </button>
                          ))}
                        </div>

                        {/* 0.5 실력 점수나 메모까지 입력하고 싶을 때 상세 폼 바로 열기 */}
                        <button
                          type="button"
                          onClick={() => onOpenDetailRegister(name)}
                          title="상세 폼으로 등록"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          상세
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 하단 액션 바 */}
        <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          {matchedMembers.length > 0 && unregisteredNames.length > 0 && (
            <button
              type="button"
              onClick={handleApplyMatchedOnly}
              className="min-h-[48px] rounded-xl border-2 border-slate-900 bg-white px-4 text-xs sm:text-sm font-black text-slate-950 hover:bg-slate-100"
            >
              등록 {matchedMembers.length}명만 먼저 출석
            </button>
          )}
          <button
            type="button"
            disabled={!canApplyAny}
            onClick={handleApplyAll}
            className={cn(
              'flex min-h-[50px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-black shadow-sm transition-all active:scale-[0.98]',
              canApplyAny
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'cursor-not-allowed bg-slate-200 text-slate-500',
            )}
          >
            <Check className="h-5 w-5" />
            {primaryButtonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
