import { useMemo, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  PauseCircle,
  Pencil,
  PlayCircle,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { EmptyState } from '@/components/ui/EmptyState';
import { GradeBadge } from '@/components/ui/GradeBadge';
import {
  formatSkillScore,
  GENDER_META,
  getDefaultSkillScore,
  SKILL_GRADE_META,
  SKILL_GRADE_ORDER,
} from '@/constants/matchTypes';
import { MemberFormModal } from '@/features/members/MemberFormModal';
import { QuickAttendanceModal } from '@/features/members/QuickAttendanceModal';
import type { ActionResult, ClubStore, QuickAttendanceInput } from '@/hooks/useClubStore';
import { cn } from '@/lib/cn';
import { formatTimeHHMM } from '@/lib/date';
import type { Gender, Member, MemberFormInput, SkillGrade } from '@/types';

type AttendanceFilter = 'all' | 'attending' | 'absent';
type GenderFilter = 'all' | Gender;
type GradeFilter = 'all' | SkillGrade;

const ATTENDANCE_FILTERS: readonly { id: AttendanceFilter; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'attending', label: '출석' },
  { id: 'absent', label: '미출석' },
] as const;

const GENDER_FILTERS: readonly { id: GenderFilter; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'M', label: '남성' },
  { id: 'F', label: '여성' },
] as const;

export interface MembersPageProps {
  store: ClubStore;
  onNotify: (result: ActionResult) => void;
}

export function MembersPage({ store, onNotify }: MembersPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState<AttendanceFilter>('all');
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('all');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [prefillName, setPrefillName] = useState('');
  const [isQuickModalOpen, setIsQuickModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Member | null>(null);

  const attendingTotal = store.attendingMembers.length;
  const attendingMales = store.attendingMembers.filter((member) => member.gender === 'M').length;
  const attendingFemales = store.attendingMembers.filter((member) => member.gender === 'F').length;

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    attendanceFilter !== 'all' ||
    genderFilter !== 'all' ||
    gradeFilter !== 'all';

  const filteredMembers = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    return store.members
      .filter((member) => {
        if (attendanceFilter === 'attending' && !member.isAttending) return false;
        if (attendanceFilter === 'absent' && member.isAttending) return false;
        if (genderFilter !== 'all' && member.gender !== genderFilter) return false;
        if (gradeFilter !== 'all' && member.grade !== gradeFilter) return false;
        if (normalized) {
          const matchesName = member.name.toLowerCase().includes(normalized);
          const matchesMemo = member.memo?.toLowerCase().includes(normalized) ?? false;
          if (!matchesName && !matchesMemo) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // 출석 회원 우선, 이름 가나다순
        if (a.isAttending !== b.isAttending) {
          return a.isAttending ? -1 : 1;
        }
        return a.name.localeCompare(b.name, 'ko-KR');
      });
  }, [attendanceFilter, genderFilter, gradeFilter, searchQuery, store.members]);

  const resetFilters = () => {
    setSearchQuery('');
    setAttendanceFilter('all');
    setGenderFilter('all');
    setGradeFilter('all');
  };

  const handleOpenAdd = (initialName = '') => {
    setEditingMember(null);
    setPrefillName(initialName);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (member: Member) => {
    setEditingMember(member);
    setPrefillName('');
    setIsFormModalOpen(true);
  };

  const handleFormSubmit = (input: MemberFormInput) => {
    const result = editingMember
      ? store.updateMember(editingMember.id, input)
      : store.addMember(input);
    onNotify(result);
    if (result.ok) {
      setIsFormModalOpen(false);
      setEditingMember(null);
      setPrefillName('');
    }
  };

  const handleQuickAttendanceApply = (input: QuickAttendanceInput) => {
    onNotify(store.applyQuickAttendance(input));
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) {
      return;
    }
    onNotify(store.deleteMember(deleteTarget.id));
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      {/* 상단 핵심 출석 요약 배지 + 빠른 출석 체크 / 회원 등록 액션 */}
      <section
        aria-label="오늘 출석 요약"
        className="rounded-2xl border-2 border-slate-900 bg-slate-950 p-4 text-white shadow-md"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            {/* 요구사항: '오늘 출석: 총 N명 (남 N / 여 N)' 요약 배지 */}
            <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
              <span className="text-sm sm:text-base font-black tracking-tight text-white tabular-nums">
                오늘 출석: 총 {attendingTotal}명 (남 {attendingMales} / 여 {attendingFemales})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-slate-300 tabular-nums">
              <span>전체 등록 {store.members.length}명</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300">경기 중 {store.playingMemberIds.size}명</span>
              <span aria-hidden="true">·</span>
              <span className="text-amber-300">대기 중 {store.waitingMembers.length}명</span>
              {store.restingMembers.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-400">휴식 {store.restingMembers.length}명</span>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              onClick={() => setIsQuickModalOpen(true)}
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border-2 border-emerald-400 bg-slate-900 px-4 text-xs sm:text-sm font-black text-emerald-300 shadow-xs transition-all hover:bg-slate-800 active:scale-[0.98]"
            >
              <ClipboardPaste className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              빠른 출석 체크
            </button>
            <button
              type="button"
              onClick={() => handleOpenAdd()}
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-xs sm:text-sm font-black text-slate-950 shadow-sm transition-all hover:bg-emerald-400 active:scale-[0.98]"
            >
              <UserPlus className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
              회원 등록
            </button>
          </div>
        </div>
      </section>

      {/* 검색 + 성별/급수/출석 다중 필터 툴바 */}
      <section className="rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-xs space-y-3">
        {/* 검색창 + 전체 출석/해제 */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="회원 이름 또는 메모 검색..."
              aria-label="회원 이름 검색"
              className="min-h-[48px] w-full rounded-xl border-2 border-slate-300 bg-slate-50 pr-10 pl-11 text-sm font-bold text-slate-950 placeholder:text-slate-400 focus:border-slate-950 focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="검색어 지우기"
                className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
            <button
              type="button"
              onClick={() => onNotify(store.setAllAttendance(true))}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3.5 text-xs font-black text-slate-800 hover:bg-slate-100 active:scale-[0.98]"
            >
              <UserCheck className="h-4 w-4 text-emerald-600" />
              전체 출석
            </button>
            <button
              type="button"
              onClick={() => onNotify(store.setAllAttendance(false))}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3.5 text-xs font-black text-slate-700 hover:bg-slate-100 active:scale-[0.98]"
            >
              <UserX className="h-4 w-4 text-slate-500" />
              출석 해제
            </button>
          </div>
        </div>

        {/* 필터 그룹: 출석 / 성별 / 급수 */}
        <div className="space-y-2.5 pt-1 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-3">
            {/* 출석 상태 필터 */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-black text-slate-500 mr-0.5">출석</span>
              {ATTENDANCE_FILTERS.map((item) => {
                const isActive = attendanceFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAttendanceFilter(item.id)}
                    className={cn(
                      'min-h-[38px] rounded-xl border-2 px-3 text-xs font-black transition-all',
                      isActive
                        ? 'border-emerald-700 bg-emerald-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* 성별 필터 */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-black text-slate-500 mr-0.5">성별</span>
              {GENDER_FILTERS.map((item) => {
                const isActive = genderFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setGenderFilter(item.id)}
                    className={cn(
                      'min-h-[38px] rounded-xl border-2 px-3 text-xs font-black transition-all',
                      isActive
                        ? item.id === 'M'
                          ? 'border-blue-700 bg-blue-600 text-white'
                          : item.id === 'F'
                            ? 'border-rose-700 bg-rose-600 text-white'
                            : 'border-slate-950 bg-slate-950 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 급수 필터 (모바일 가로 스크롤로 높이 절약) */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <span className="shrink-0 text-[11px] font-black text-slate-500 mr-0.5">급수</span>
              <button
                type="button"
                onClick={() => setGradeFilter('all')}
                className={cn(
                  'min-h-[38px] shrink-0 rounded-xl border-2 px-3 text-xs font-black transition-all',
                  gradeFilter === 'all'
                    ? 'border-slate-950 bg-slate-950 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
                )}
              >
                전체
              </button>
              {SKILL_GRADE_ORDER.map((gradeOption) => {
                const isActive = gradeFilter === gradeOption;
                return (
                  <button
                    key={gradeOption}
                    type="button"
                    onClick={() => setGradeFilter(gradeOption)}
                    className={cn(
                      'min-h-[38px] shrink-0 rounded-xl border-2 px-3 text-xs font-black transition-all whitespace-nowrap',
                      isActive
                        ? 'border-slate-950 bg-slate-950 text-emerald-300'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
                    )}
                  >
                    {SKILL_GRADE_META[gradeOption].label}
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[38px] shrink-0 self-start items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-700 hover:bg-slate-100 sm:self-auto"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                필터 초기화 ({filteredMembers.length}/{store.members.length})
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 탭 안내 힌트 */}
      {filteredMembers.length > 0 && (
        <p className="px-1 text-xs font-bold text-slate-600">
          회원 카드를 한 번 탭하면 오늘 출석 상태가 즉시 바뀝니다.
        </p>
      )}

      {/* 회원 목록 (행/카드 전체 탭으로 출석 즉시 토글) */}
      {filteredMembers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title={
            store.members.length === 0
              ? '등록된 회원이 없습니다'
              : '조건에 맞는 회원이 없습니다'
          }
          description={
            store.members.length === 0
              ? '회원을 직접 등록하거나, 설정 탭에서 테스트용 샘플 16명을 불러올 수 있습니다.'
              : '검색어나 성별·급수 필터를 초기화해 보세요.'
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-slate-900 bg-white px-5 text-sm font-black text-slate-950 hover:bg-slate-100"
              >
                <RotateCcw className="h-4 w-4" />
                필터 초기화
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleOpenAdd()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-black text-white hover:bg-emerald-700"
              >
                <UserPlus className="h-5 w-5" />
                새 회원 등록하기
              </button>
            )
          }
        />
      ) : (
        <section aria-label="회원 목록" className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filteredMembers.map((member) => {
            const isPlaying = store.playingMemberIds.has(member.id);
            const isQueued = store.queuedMemberIds.has(member.id);
            const genderMeta = GENDER_META[member.gender];
            const isCustomScore = member.skillScore !== getDefaultSkillScore(member.grade);

            return (
              <div
                key={member.id}
                role="button"
                tabIndex={0}
                aria-pressed={member.isAttending}
                aria-label={`${member.name} 출석 ${member.isAttending ? 'ON' : 'OFF'} 전환`}
                onClick={() => onNotify(store.toggleAttendance(member.id))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onNotify(store.toggleAttendance(member.id));
                  }
                }}
                className={cn(
                  'group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 p-3.5 shadow-2xs transition-all select-none active:scale-[0.99]',
                  member.isAttending
                    ? 'border-emerald-500 bg-emerald-50/35 hover:bg-emerald-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                )}
              >
                {/* 좌측 출석 상태 인디케이터 + 회원 상세 */}
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={cn(
                      'flex min-h-[52px] min-w-[66px] shrink-0 flex-col items-center justify-center rounded-xl border-2 px-2 text-[11px] font-black transition-colors',
                      member.isAttending
                        ? 'border-emerald-700 bg-emerald-600 text-white shadow-xs'
                        : 'border-slate-300 bg-slate-100 text-slate-500',
                    )}
                  >
                    {member.isAttending ? (
                      <>
                        <Check className="h-4 w-4 stroke-[3]" />
                        <span>출석</span>
                      </>
                    ) : (
                      <span>미출석</span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="truncate text-base font-black text-slate-950">
                        {member.name}
                      </span>
                      <span
                        className={cn(
                          'rounded-md border px-1.5 py-0.5 text-[11px] font-black',
                          genderMeta.badgeClass,
                        )}
                      >
                        {genderMeta.short}
                      </span>
                      <GradeBadge grade={member.grade} size="sm" />
                      <span
                        className={cn(
                          'rounded-md border px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums',
                          isCustomScore
                            ? 'border-violet-300 bg-violet-100 text-violet-900'
                            : 'border-slate-200 bg-slate-100 text-slate-700',
                        )}
                      >
                        {formatSkillScore(member.skillScore)}점
                      </span>
                      {member.memo && (
                        <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-bold text-slate-700">
                          {member.memo}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex items-center gap-2 flex-wrap text-xs font-bold tabular-nums">
                      <span className="text-slate-600">오늘 {member.gamesPlayed}경기</span>
                      {member.lastPlayedAt !== null && (
                        <span className="text-slate-500">
                          · 최근 {formatTimeHHMM(member.lastPlayedAt)}
                        </span>
                      )}
                      {isPlaying && (
                        <span className="rounded-md bg-blue-600 px-1.5 py-0.5 text-[11px] font-black text-white">
                          경기 중
                        </span>
                      )}
                      {!isPlaying && isQueued && (
                        <span className="rounded-md bg-violet-600 px-1.5 py-0.5 text-[11px] font-black text-white">
                          예정 경기
                        </span>
                      )}
                      {!isPlaying && !isQueued && member.isAttending && member.isResting && (
                        <span className="rounded-md bg-amber-200 px-1.5 py-0.5 text-[11px] font-black text-amber-950">
                          휴식 중
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 우측 개별 액션 버튼 (카드 탭 이벤트 전파 차단) */}
                <div
                  className="flex shrink-0 items-center gap-1"
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  {member.isAttending && !isPlaying && !isQueued && (
                    <button
                      type="button"
                      onClick={() => onNotify(store.toggleResting(member.id))}
                      aria-label={member.isResting ? `${member.name} 복귀` : `${member.name} 잠시 휴식`}
                      title={member.isResting ? '대기열 복귀' : '잠시 휴식'}
                      className={cn(
                        'flex h-11 w-11 items-center justify-center rounded-xl border transition-colors',
                        member.isResting
                          ? 'border-emerald-300 bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100',
                      )}
                    >
                      {member.isResting ? (
                        <PlayCircle className="h-4 w-4" />
                      ) : (
                        <PauseCircle className="h-4 w-4" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(member)}
                    aria-label={`${member.name} 수정`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-200"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(member)}
                    aria-label={`${member.name} 삭제`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 빠른 출석 체크 모달 */}
      {isQuickModalOpen && (
        <QuickAttendanceModal
          members={store.members}
          onClose={() => setIsQuickModalOpen(false)}
          onApply={handleQuickAttendanceApply}
          onOpenDetailRegister={(name) => handleOpenAdd(name)}
        />
      )}

      {/* 회원 추가/수정 모달 */}
      {isFormModalOpen && (
        <MemberFormModal
          editingMember={editingMember}
          initialName={prefillName}
          onClose={() => {
            setIsFormModalOpen(false);
            setEditingMember(null);
            setPrefillName('');
          }}
          onSubmit={handleFormSubmit}
        />
      )}

      {/* 회원 삭제 확인 창 */}
      <ConfirmModal
        open={deleteTarget !== null}
        title="회원을 삭제할까요?"
        description={
          deleteTarget
            ? `${deleteTarget.name}(${GENDER_META[deleteTarget.gender].short} · ${SKILL_GRADE_META[deleteTarget.grade].label}) 회원을 명단에서 삭제합니다.\n기존 완료된 경기 기록의 이름은 그대로 유지됩니다.`
            : ''
        }
        confirmLabel="회원 삭제"
        tone="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
