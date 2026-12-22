import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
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
import { classifyQuickAttendanceNames, parsePastedNames } from '@/utils/memberAttendance';
import type { Gender, Member, MemberFormInput, SkillGrade } from '@/types';

interface UnregisteredDraft {
  include: boolean;
  gender: Gender;
  grade: SkillGrade;
}

/**
 * 시트 헤더·오타가 실수로 일괄 등록되지 않도록 미등록 이름은 기본 체크 OFF로 시작합니다.
 */
const DEFAULT_DRAFT: UnregisteredDraft = {
  include: false,
  gender: 'M',
  grade: 'C',
};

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
  const [selectedAmbiguousIds, setSelectedAmbiguousIds] = useState<Record<string, boolean>>({});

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

  const { matchedMembers, ambiguousGroups, unregisteredNames } = useMemo(
    () => classifyQuickAttendanceNames(members, parsedNames),
    [members, parsedNames],
  );

  const selectedAmbiguousMembers = useMemo(() => {
    const picked: Member[] = [];
    for (const group of ambiguousGroups) {
      for (const candidate of group.candidates) {
        if (selectedAmbiguousIds[candidate.id]) {
          picked.push(candidate);
        }
      }
    }
    return picked;
  }, [ambiguousGroups, selectedAmbiguousIds]);

  const totalMatchedIds = useMemo(
    () => [
      ...matchedMembers.map((member) => member.id),
      ...selectedAmbiguousMembers.map((member) => member.id),
    ],
    [matchedMembers, selectedAmbiguousMembers],
  );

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

  const toggleAllUnregistered = (include: boolean) => {
    setDraftMap((prev) => {
      const next = { ...prev };
      for (const name of unregisteredNames) {
        next[name] = {
          ...(next[name] ?? DEFAULT_DRAFT),
          include,
        };
      }
      return next;
    });
  };

  const toggleAmbiguousMember = (memberId: string) => {
    setSelectedAmbiguousIds((prev) => ({
      ...prev,
      [memberId]: !prev[memberId],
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
          isAttending: true,
        };
      });
  }, [draftMap, unregisteredNames]);

  const allUnregisteredSelected =
    unregisteredNames.length > 0 && selectedNewMembers.length === unregisteredNames.length;

  const canApplyAny = totalMatchedIds.length > 0 || selectedNewMembers.length > 0;

  const handleApplyMatchedOnly = () => {
    if (totalMatchedIds.length === 0) {
      return;
    }
    onApply({
      matchedMemberIds: totalMatchedIds,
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
      matchedMemberIds: totalMatchedIds,
      newMembers: selectedNewMembers,
      markUnmatchedAbsent,
    });
    onClose();
  };

  const primaryButtonLabel = (() => {
    if (totalMatchedIds.length > 0 && selectedNewMembers.length > 0) {
      return `등록 ${totalMatchedIds.length}명 출석 + 신규 ${selectedNewMembers.length}명 등록`;
    }
    if (totalMatchedIds.length > 0) {
      return `등록 회원 ${totalMatchedIds.length}명 출석 체크`;
    }
    if (selectedNewMembers.length > 0) {
      return `신규 ${selectedNewMembers.length}명 등록 및 출석`;
    }
    if (ambiguousGroups.length > 0 || unregisteredNames.length > 0) {
      return '아래에서 출석·등록할 대상을 체크해 주세요';
    }
    return '참석자 이름을 붙여넣어 주세요';
  })();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-attendance-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-arena-ink/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-arena-ink text-volt">
              <ClipboardPaste className="h-5 w-5" />
            </div>
            <div>
              <h3 id="quick-attendance-title" className="text-lg font-black text-arena-ink">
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
              placeholder={'예시:\n김민수\n박지훈, 윤서연\n홍길동 (미등록 이름은 아래에서 선택 후 신규 등록)'}
              className="mt-1.5 w-full rounded-2xl border-2 border-slate-300 bg-slate-50 p-3.5 text-sm font-bold text-arena-ink placeholder:font-medium placeholder:text-slate-400 focus:border-court focus:bg-white focus:outline-none"
            />
          </div>

          {/* 1. 등록된 회원 자동 매칭 결과 */}
          {parsedNames.length > 0 && (
            <div className="rounded-2xl border-2 border-teal-200 bg-court-soft/80 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-black text-teal-950">
                  <UserCheck className="h-4 w-4 text-court" />
                  등록된 회원 ({matchedMembers.length}명)
                </span>
                {matchedMembers.length > 0 && (
                  <span className="text-xs font-bold text-court-strong">자동 출석 처리</span>
                )}
              </div>

              {matchedMembers.length === 0 ? (
                <p className="text-xs font-semibold text-slate-600">
                  단독 일치하는 기존 등록 회원이 없습니다.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {matchedMembers.map((member) => (
                    <span
                      key={member.id}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-white px-2.5 py-1.5 text-xs font-extrabold text-arena-ink"
                    >
                      <Check className="h-3.5 w-3.5 text-court stroke-[3]" />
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
              {totalMatchedIds.length > 0 && (
                <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={markUnmatchedAbsent}
                    onChange={(event) => setMarkUnmatchedAbsent(event.target.checked)}
                    className="h-4 w-4 accent-teal-600"
                  />
                  <span>붙여넣은 목록에 없는 기존 출석자는 미출석 처리 (경기 중 제외)</span>
                </label>
              )}
            </div>
          )}

          {/* 1-2. 동명이인 개별 선택 */}
          {ambiguousGroups.length > 0 && (
            <div className="rounded-2xl border-2 border-orange-300 bg-orange-50/80 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-sm font-black text-orange-950">
                  <AlertTriangle className="h-4 w-4 text-orange-600" />
                  동명이인 확인 필요 ({ambiguousGroups.length}건)
                </span>
                <span className="text-xs font-bold text-orange-900">
                  오늘 참석한 분을 직접 선택해 주세요
                </span>
              </div>

              <div className="space-y-2">
                {ambiguousGroups.map((group) => (
                  <div
                    key={group.queryName}
                    className="rounded-xl border border-orange-200 bg-white p-3 space-y-2"
                  >
                    <p className="text-xs font-black text-arena-ink">
                      &lsquo;{group.queryName}&rsquo; 동명이인 {group.candidates.length}명
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {group.candidates.map((candidate) => {
                        const checked = Boolean(selectedAmbiguousIds[candidate.id]);
                        return (
                          <label
                            key={candidate.id}
                            className={cn(
                              'inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition-colors',
                              checked
                                ? 'border-court bg-court-soft text-arena-ink'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAmbiguousMember(candidate.id)}
                              className="h-4 w-4 accent-teal-600"
                            />
                            <span>{candidate.name}</span>
                            <span className="text-[11px] font-bold text-slate-500">
                              {GENDER_META[candidate.gender].short}·
                              {SKILL_GRADE_META[candidate.grade].label}
                              {candidate.memo ? `·${candidate.memo}` : ''}
                            </span>
                            {candidate.isAttending && (
                              <span className="rounded bg-slate-200 px-1 py-0.5 text-[10px] font-bold text-slate-600">
                                출석중
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. 미등록 이름 신규 등록 안내 (기본 체크 OFF — 안전한 선택 등록) */}
          {unregisteredNames.length > 0 && (
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-black text-amber-950">
                    <UserPlus className="h-4 w-4 text-amber-700" />
                    미등록 이름 ({unregisteredNames.length}명 · 선택 {selectedNewMembers.length}명)
                  </span>
                  <p className="mt-0.5 text-xs font-bold text-amber-900">
                    신규 등록할 이름만 체크하고 성별·급수를 확인해 주세요. (오타·제목 행 방지)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAllUnregistered(!allUnregisteredSelected)}
                  className="min-h-[34px] shrink-0 rounded-lg border border-amber-400 bg-white px-2.5 text-xs font-black text-amber-950 hover:bg-amber-100"
                >
                  {allUnregisteredSelected ? '전체 해제' : '전체 선택'}
                </button>
              </div>

              <div className="space-y-2">
                {unregisteredNames.map((name) => {
                  const draft = getDraft(name);
                  return (
                    <div
                      key={name}
                      className={cn(
                        'flex flex-col gap-2.5 rounded-xl border-2 bg-white p-3 transition-opacity sm:flex-row sm:items-center sm:justify-between',
                        draft.include ? 'border-court shadow-2xs' : 'border-slate-200 opacity-75',
                      )}
                    >
                      <label className="flex cursor-pointer items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={draft.include}
                          onChange={(event) =>
                            updateDraft(name, { include: event.target.checked })
                          }
                          className="h-5 w-5 shrink-0 accent-teal-600"
                        />
                        <span className="truncate text-sm font-black text-arena-ink">{name}</span>
                        {!draft.include && (
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                            미선택
                          </span>
                        )}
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
                                  ? 'bg-arena-ink text-volt'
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
          {totalMatchedIds.length > 0 && selectedNewMembers.length > 0 && (
            <button
              type="button"
              onClick={handleApplyMatchedOnly}
              className="min-h-[48px] rounded-xl border-2 border-arena-ink bg-white px-4 text-xs sm:text-sm font-black text-arena-ink hover:bg-slate-100"
            >
              등록 {totalMatchedIds.length}명만 먼저 출석
            </button>
          )}
          <button
            type="button"
            disabled={!canApplyAny}
            onClick={handleApplyAll}
            className={cn(
              'flex min-h-[50px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-black shadow-sm transition-all active:scale-[0.98]',
              canApplyAny
                ? 'bg-court text-white hover:bg-court-strong'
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
