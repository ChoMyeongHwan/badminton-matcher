import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  createCourtsByCount,
  createInitialCourts,
  createInitialMatches,
  createInitialMembers,
  createSampleMembers16,
  DEFAULT_CLUB_SETTINGS,
  MAX_COURT_COUNT,
  MIN_COURT_COUNT,
} from '@/constants/mockData';
import {
  formatSkillScore,
  getDefaultSkillScore,
  MATCH_TYPE_META,
  normalizeSkillScore,
  SKILL_GRADE_ORDER,
} from '@/constants/matchTypes';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import {
  determineMatchType,
  evaluateTeamBalance,
  generateBalancedMatch,
  sortWaitingMembers,
} from '@/utils/matchingEngine';
import { applyBulkAttendanceUpdate } from '@/utils/memberAttendance';
import {
  applyUndoCompletedMatch,
  validateUndoCompletedMatch,
} from '@/utils/courtMatchUndo';
import type { CompletedMatchUndoSnapshot } from '@/utils/courtMatchUndo';
import {
  deriveWinnerFromScore,
  removeMatchRecordAndSyncMembers,
  updateMatchScoreInRecords,
} from '@/utils/matchRecordOps';
import type {
  ClubBackupPayload,
  ClubSettings,
  Court,
  Gender,
  MatchRecord,
  MatchScore,
  MatchType,
  MatchWinner,
  Member,
  MemberFormInput,
  QueuedMatch,
  RepeatAvoidanceStrength,
  RequestedMatchType,
  SkillGrade,
  SwapSlot,
  TeamPair,
} from '@/types';

export interface ActionResult {
  ok: boolean;
  message: string;
  /** 토스트 배너에 함께 표시할 선택 액션 (예: 경기 완료 되돌리기) */
  action?: {
    label: string;
    onClick: () => void;
  };
  /** 경기 완료 직후 되돌리기 가능 표시 (UI 레이어에서 Undo 핸들러 연결용) */
  canUndoComplete?: boolean;
}

export interface QuickAttendanceInput {
  matchedMemberIds: string[];
  newMembers?: MemberFormInput[];
  markUnmatchedAbsent?: boolean;
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function isSkillGrade(value: unknown): value is SkillGrade {
  return typeof value === 'string' && (SKILL_GRADE_ORDER as readonly string[]).includes(value);
}

function isGender(value: unknown): value is Gender {
  return value === 'M' || value === 'F';
}

function clampCourtCount(count: number): number {
  return Math.max(MIN_COURT_COUNT, Math.min(MAX_COURT_COUNT, Math.floor(count)));
}

function isRepeatStrength(value: unknown): value is RepeatAvoidanceStrength {
  return value === 'off' || value === 'normal' || value === 'strong';
}

function getRecentHistoryLimit(strength: RepeatAvoidanceStrength): number {
  if (strength === 'off') return 0;
  if (strength === 'normal') return 6;
  return 20;
}

function migrateSettings(parsed: unknown): ClubSettings {
  if (typeof parsed !== 'object' || parsed === null) {
    return DEFAULT_CLUB_SETTINGS;
  }
  const raw = parsed as Partial<ClubSettings>;
  const repeatAvoidanceStrength: RepeatAvoidanceStrength = isRepeatStrength(
    raw.repeatAvoidanceStrength,
  )
    ? raw.repeatAvoidanceStrength
    : raw.avoidRecentPartners === false
      ? 'off'
      : 'normal';
  const maxAllowedScoreDiff =
    typeof raw.maxAllowedScoreDiff === 'number' && Number.isFinite(raw.maxAllowedScoreDiff)
      ? Math.max(0.5, Math.min(5.0, Math.round(raw.maxAllowedScoreDiff * 2) / 2))
      : DEFAULT_CLUB_SETTINGS.maxAllowedScoreDiff;

  return {
    ...DEFAULT_CLUB_SETTINGS,
    ...raw,
    courtCount:
      typeof raw.courtCount === 'number' && Number.isFinite(raw.courtCount)
        ? clampCourtCount(raw.courtCount)
        : DEFAULT_CLUB_SETTINGS.courtCount,
    repeatAvoidanceStrength,
    avoidRecentPartners: repeatAvoidanceStrength !== 'off',
    maxAllowedScoreDiff,
  };
}

/**
 * 구버전 스키마(v1: A=5..E=1, isPresent, gamesPlayedToday)에서도
 * 안전하게 최신 8단계 급수 Member 구조로 마이그레이션합니다.
 */
function migrateMembers(parsed: unknown, legacyV1ScoreShift = false): Member[] {
  if (!Array.isArray(parsed)) {
    return createInitialMembers();
  }

  const now = Date.now();
  return parsed
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((raw, index) => {
      const grade: SkillGrade = isSkillGrade(raw.grade) ? raw.grade : 'C';
      const gender: Gender = isGender(raw.gender) ? raw.gender : 'M';
      const rawScore =
        typeof raw.skillScore === 'number' && Number.isFinite(raw.skillScore)
          ? legacyV1ScoreShift
            ? raw.skillScore + 2
            : raw.skillScore
          : getDefaultSkillScore(grade);
      const isAttending =
        typeof raw.isAttending === 'boolean'
          ? raw.isAttending
          : typeof raw.isPresent === 'boolean'
            ? raw.isPresent
            : false;
      const gamesPlayed =
        typeof raw.gamesPlayed === 'number' && Number.isFinite(raw.gamesPlayed)
          ? Math.max(0, Math.floor(raw.gamesPlayed))
          : typeof raw.gamesPlayedToday === 'number' && Number.isFinite(raw.gamesPlayedToday)
            ? Math.max(0, Math.floor(raw.gamesPlayedToday))
            : 0;

      return {
        id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : createId('m'),
        name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : `회원 ${index + 1}`,
        gender,
        grade,
        skillScore: normalizeSkillScore(rawScore),
        isAttending,
        isResting: Boolean(raw.isResting),
        gamesPlayed,
        lastPlayedAt:
          typeof raw.lastPlayedAt === 'number' && Number.isFinite(raw.lastPlayedAt)
            ? raw.lastPlayedAt
            : null,
        memo: typeof raw.memo === 'string' && raw.memo.trim() ? raw.memo.trim() : undefined,
        createdAt:
          typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
            ? raw.createdAt
            : now - index * 1000,
      };
    });
}

function replacePairSlot(pair: TeamPair, slotIndex: 0 | 1, nextMemberId: string): TeamPair {
  return slotIndex === 0 ? [nextMemberId, pair[1]] : [pair[0], nextMemberId];
}

function recalcMatchMetrics(
  teamA: TeamPair,
  teamB: TeamPair,
  memberMap: Map<string, Member>,
  fallbackType: MatchType,
  maxAllowedScoreDiff = 1.5,
) {
  const teamAMembers = teamA
    .map((id) => memberMap.get(id))
    .filter((m): m is Member => m !== undefined);
  const teamBMembers = teamB
    .map((id) => memberMap.get(id))
    .filter((m): m is Member => m !== undefined);

  const balance = evaluateTeamBalance(teamAMembers, teamBMembers, maxAllowedScoreDiff);
  const allMembers = [...teamAMembers, ...teamBMembers];
  const matchType = allMembers.length === 4 ? determineMatchType(allMembers) : fallbackType;

  return {
    matchType,
    scoreDiff: balance.scoreDiff,
    balanceLabel: balance.balanceLabel,
  };
}

/**
 * 모임 전체 상태를 localStorage에 자동 저장하고 도메인 액션을 제공하는 중앙 스토어 훅
 */
export function useClubStore() {
  const [settings, setSettings] = useLocalStorage<ClubSettings>(
    STORAGE_KEYS.SETTINGS,
    () => DEFAULT_CLUB_SETTINGS,
    { migrate: migrateSettings },
  );
  const [members, setMembers] = useLocalStorage<Member[]>(
    STORAGE_KEYS.MEMBERS,
    () => createInitialMembers(),
    { migrate: (parsed) => migrateMembers(parsed, false) },
  );
  const [courts, setCourts] = useLocalStorage<Court[]>(STORAGE_KEYS.COURTS, () =>
    createInitialCourts(),
  );
  const [queuedMatches, setQueuedMatches] = useLocalStorage<QueuedMatch[]>(
    STORAGE_KEYS.QUEUED_MATCHES,
    () => [],
  );
  const [matches, setMatches] = useLocalStorage<MatchRecord[]>(STORAGE_KEYS.MATCHES, () =>
    createInitialMatches(),
  );
  const lastCompletedUndoRef = useRef<CompletedMatchUndoSnapshot | null>(null);
  const latestStateRef = useRef({
    courts,
    members,
    matches,
    queuedMemberIds: new Set<string>(),
  });

  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    for (const member of members) {
      map.set(member.id, member);
    }
    return map;
  }, [members]);

  const playingMemberIds = useMemo(() => {
    const ids = new Set<string>();
    for (const court of courts) {
      if (court.status === 'playing' && court.currentMatch) {
        for (const id of court.currentMatch.teamA) {
          ids.add(id);
        }
        for (const id of court.currentMatch.teamB) {
          ids.add(id);
        }
      }
    }
    return ids;
  }, [courts]);

  const queuedMemberIds = useMemo(() => {
    const ids = new Set<string>();
    for (const match of queuedMatches) {
      for (const id of match.teamA) {
        ids.add(id);
      }
      for (const id of match.teamB) {
        ids.add(id);
      }
    }
    return ids;
  }, [queuedMatches]);

  useEffect(() => {
    latestStateRef.current = {
      courts,
      members,
      matches,
      queuedMemberIds,
    };
  }, [courts, matches, members, queuedMemberIds]);

  const busyMemberIds = useMemo(() => {
    const ids = new Set<string>(playingMemberIds);
    for (const id of queuedMemberIds) {
      ids.add(id);
    }
    return ids;
  }, [playingMemberIds, queuedMemberIds]);

  const attendingMembers = useMemo(
    () => members.filter((member) => member.isAttending),
    [members],
  );

  const waitingMembers = useMemo(() => {
    const eligible = members.filter(
      (member) => member.isAttending && !member.isResting && !busyMemberIds.has(member.id),
    );
    return sortWaitingMembers(eligible);
  }, [busyMemberIds, members]);

  const restingMembers = useMemo(
    () =>
      members.filter(
        (member) => member.isAttending && member.isResting && !busyMemberIds.has(member.id),
      ),
    [busyMemberIds, members],
  );

  const activeCourtCount = useMemo(
    () => courts.filter((court) => court.status === 'playing').length,
    [courts],
  );

  const idleCourtCount = courts.length - activeCourtCount;

  const matchTypeCounts = useMemo<Record<MatchType, number>>(() => {
    const counts: Record<MatchType, number> = { MD: 0, WD: 0, XD: 0 };
    for (const record of matches) {
      counts[record.matchType] += 1;
    }
    return counts;
  }, [matches]);

  const addMember = useCallback(
    (input: MemberFormInput): ActionResult => {
      const trimmedName = input.name.trim();
      if (!trimmedName) {
        return { ok: false, message: '회원 이름을 입력해 주세요.' };
      }

      const shouldAttend = input.isAttending ?? false;
      const newMember: Member = {
        id: createId('m'),
        name: trimmedName,
        gender: input.gender,
        grade: input.grade,
        skillScore: normalizeSkillScore(input.skillScore),
        isAttending: shouldAttend,
        isResting: false,
        gamesPlayed: 0,
        lastPlayedAt: null,
        memo: input.memo?.trim() || undefined,
        createdAt: Date.now(),
      };

      setMembers((prev) => [newMember, ...prev]);
      return {
        ok: true,
        message: shouldAttend
          ? `${trimmedName} 회원을 등록하고 출석 처리했습니다.`
          : `${trimmedName} 회원을 명단에 등록했습니다. (미출석)`,
      };
    },
    [setMembers],
  );

  const updateMember = useCallback(
    (memberId: string, input: MemberFormInput): ActionResult => {
      const trimmedName = input.name.trim();
      if (!trimmedName) {
        return { ok: false, message: '회원 이름을 입력해 주세요.' };
      }

      setMembers((prev) =>
        prev.map((member) =>
          member.id === memberId
            ? {
                ...member,
                name: trimmedName,
                gender: input.gender,
                grade: input.grade,
                skillScore: normalizeSkillScore(input.skillScore),
                memo: input.memo?.trim() || undefined,
              }
            : member,
        ),
      );
      return { ok: true, message: `${trimmedName} 회원 정보를 수정했습니다.` };
    },
    [setMembers],
  );

  const deleteMember = useCallback(
    (memberId: string): ActionResult => {
      if (playingMemberIds.has(memberId)) {
        return {
          ok: false,
          message: '현재 코트에서 경기 중인 회원은 삭제할 수 없습니다.',
        };
      }
      if (queuedMemberIds.has(memberId)) {
        return {
          ok: false,
          message: '다음 예정 경기에 배정된 회원은 먼저 예정 경기를 취소한 뒤 삭제해 주세요.',
        };
      }

      const target = memberMap.get(memberId);
      if (lastCompletedUndoRef.current?.participantSnapshots[memberId]) {
        lastCompletedUndoRef.current = null;
      }
      setMembers((prev) => prev.filter((member) => member.id !== memberId));
      return {
        ok: true,
        message: target ? `${target.name} 회원을 삭제했습니다.` : '회원을 삭제했습니다.',
      };
    },
    [memberMap, playingMemberIds, queuedMemberIds, setMembers],
  );

  const toggleAttendance = useCallback(
    (memberId: string): ActionResult => {
      const target = memberMap.get(memberId);
      if (!target) {
        return { ok: false, message: '회원을 찾을 수 없습니다.' };
      }
      if (target.isAttending && playingMemberIds.has(memberId)) {
        return {
          ok: false,
          message: `${target.name} 회원은 현재 경기 중이라 출석을 해제할 수 없습니다.`,
        };
      }
      if (target.isAttending && queuedMemberIds.has(memberId)) {
        return {
          ok: false,
          message: `${target.name} 회원은 다음 예정 경기에 배정되어 있어 출석을 해제할 수 없습니다.`,
        };
      }

      const nextAttending = !target.isAttending;
      setMembers((prev) =>
        prev.map((member) =>
          member.id === memberId
            ? { ...member, isAttending: nextAttending, isResting: false }
            : member,
        ),
      );

      return {
        ok: true,
        message: nextAttending ? `${target.name} 출석 체크` : `${target.name} 미출석 전환`,
      };
    },
    [memberMap, playingMemberIds, queuedMemberIds, setMembers],
  );

  const applyQuickAttendance = useCallback(
    ({
      matchedMemberIds,
      newMembers = [],
      markUnmatchedAbsent = false,
    }: QuickAttendanceInput): ActionResult => {
      const matchedSet = new Set(matchedMemberIds);
      const validNewMembers = newMembers.filter((item) => item.name.trim().length > 0);

      if (matchedSet.size === 0 && validNewMembers.length === 0) {
        return { ok: false, message: '적용할 출석 대상이 없습니다.' };
      }

      const now = Date.now();
      const createdMembers: Member[] = validNewMembers.map((input, index) => ({
        id: createId('m'),
        name: input.name.trim(),
        gender: input.gender,
        grade: input.grade,
        skillScore: normalizeSkillScore(input.skillScore),
        isAttending: true,
        isResting: false,
        gamesPlayed: 0,
        lastPlayedAt: null,
        memo: input.memo?.trim() || undefined,
        createdAt: now + index,
      }));

      setMembers((prev) => {
        const updatedExisting = prev.map((member) => {
          if (matchedSet.has(member.id)) {
            return { ...member, isAttending: true, isResting: false };
          }
          if (markUnmatchedAbsent && !busyMemberIds.has(member.id)) {
            return { ...member, isAttending: false, isResting: false };
          }
          return member;
        });

        return [...createdMembers, ...updatedExisting];
      });

      const parts: string[] = [];
      if (matchedSet.size > 0) {
        parts.push(`등록 회원 ${matchedSet.size}명 출석`);
      }
      if (createdMembers.length > 0) {
        parts.push(`신규 ${createdMembers.length}명 등록·출석`);
      }
      return {
        ok: true,
        message: `빠른 출석 완료: ${parts.join(', ')}`,
      };
    },
    [busyMemberIds, setMembers],
  );

  const toggleResting = useCallback(
    (memberId: string): ActionResult => {
      const target = memberMap.get(memberId);
      if (!target || !target.isAttending) {
        return { ok: false, message: '출석 중인 회원만 휴식 상태를 변경할 수 있습니다.' };
      }
      if (playingMemberIds.has(memberId)) {
        return { ok: false, message: '경기 중인 회원은 휴식 처리할 수 없습니다.' };
      }
      if (queuedMemberIds.has(memberId)) {
        return { ok: false, message: '다음 예정 경기에 배정된 회원은 먼저 교체하거나 취소해 주세요.' };
      }

      const nextResting = !target.isResting;
      setMembers((prev) =>
        prev.map((member) =>
          member.id === memberId ? { ...member, isResting: nextResting } : member,
        ),
      );
      return {
        ok: true,
        message: nextResting
          ? `${target.name} 잠시 휴식 전환 (자동 매칭 제외)`
          : `${target.name} 대기열 복귀`,
      };
    },
    [memberMap, playingMemberIds, queuedMemberIds, setMembers],
  );

  const setMembersAttendance = useCallback(
    (memberIds: readonly string[], attending: boolean, scopeLabel = '선택 대상'): ActionResult => {
      if (memberIds.length === 0) {
        return { ok: false, message: '적용할 대상 회원이 없습니다.' };
      }

      const targetSet = new Set(memberIds);
      const { changedCount, skippedBusyCount } = applyBulkAttendanceUpdate(
        members,
        targetSet,
        attending,
        busyMemberIds,
      );

      setMembers(
        (prev) => applyBulkAttendanceUpdate(prev, targetSet, attending, busyMemberIds).nextMembers,
      );

      if (attending) {
        if (changedCount === 0) {
          return { ok: true, message: `${scopeLabel} ${targetSet.size}명이 이미 출석 상태입니다.` };
        }
        return {
          ok: true,
          message: `${scopeLabel} ${changedCount}명을 출석 처리했습니다.`,
        };
      }

      if (changedCount === 0 && skippedBusyCount > 0) {
        return {
          ok: false,
          message: `경기·예정 배정 중인 ${skippedBusyCount}명은 출석을 해제할 수 없습니다.`,
        };
      }
      if (changedCount === 0) {
        return { ok: true, message: `${scopeLabel}에 출석 해제할 회원이 없습니다.` };
      }
      if (skippedBusyCount > 0) {
        return {
          ok: true,
          message: `${scopeLabel} ${changedCount}명 출석 해제 (경기·예정 ${skippedBusyCount}명 제외)`,
        };
      }
      return {
        ok: true,
        message: `${scopeLabel} ${changedCount}명의 출석을 해제했습니다.`,
      };
    },
    [busyMemberIds, members, setMembers],
  );

  const setAllAttendance = useCallback(
    (attending: boolean): ActionResult => {
      return setMembersAttendance(
        members.map((member) => member.id),
        attending,
        '전체 회원',
      );
    },
    [members, setMembersAttendance],
  );

  /**
   * 매치 생성:
   * - 빈 코트가 있으면 가장 앞 번호 빈 코트에 즉시 배정
   * - 모든 코트가 사용 중이면 '다음 대기 경기' 목록에 추가
   */
  const createMatch = useCallback(
    (requestedType: RequestedMatchType = 'AUTO'): ActionResult => {
      const result = generateBalancedMatch(waitingMembers, requestedType, matches, {
        strategy: settings.matchingStrategy,
        avoidRecentEncounters: settings.repeatAvoidanceStrength !== 'off',
        recentHistoryLimit: getRecentHistoryLimit(settings.repeatAvoidanceStrength),
        maxAllowedScoreDiff: settings.maxAllowedScoreDiff,
      });

      if (!result.ok) {
        return { ok: false, message: result.reason };
      }

      const { match } = result;
      const teamA: TeamPair = [match.teamA[0].id, match.teamA[1].id];
      const teamB: TeamPair = [match.teamB[0].id, match.teamB[1].id];
      const typeLabel = MATCH_TYPE_META[match.matchType].label;

      const firstIdleCourt = courts.find((court) => court.status === 'idle');
      const now = Date.now();

      if (firstIdleCourt) {
        setCourts((prev) =>
          prev.map((court) =>
            court.id === firstIdleCourt.id
              ? {
                  ...court,
                  status: 'playing',
                  currentMatch: {
                    id: createId('live'),
                    matchType: match.matchType,
                    teamA,
                    teamB,
                    scoreDiff: match.scoreDiff,
                    balanceLabel: match.balanceLabel,
                    startedAt: now,
                  },
                }
              : court,
          ),
        );

        return {
          ok: true,
          message: `${firstIdleCourt.label}에 ${typeLabel} 바로 배정 (${match.balanceLabel} · 차이 ${formatSkillScore(match.scoreDiff)})`,
        };
      }

      const nextQueued: QueuedMatch = {
        id: createId('queue'),
        matchType: match.matchType,
        teamA,
        teamB,
        scoreDiff: match.scoreDiff,
        balanceLabel: match.balanceLabel,
        createdAt: now,
      };
      setQueuedMatches((prev) => [...prev, nextQueued]);

      return {
        ok: true,
        message: `다음 예정 경기(${queuedMatches.length + 1}번)에 ${typeLabel} 추가 (${match.balanceLabel} · 차이 ${formatSkillScore(match.scoreDiff)})`,
      };
    },
    [
      courts,
      matches,
      queuedMatches.length,
      setCourts,
      setQueuedMatches,
      settings.matchingStrategy,
      settings.maxAllowedScoreDiff,
      settings.repeatAvoidanceStrength,
      waitingMembers,
    ],
  );

  /** 특정 빈 코트에 바로 매치 생성 */
  const autoMatchCourt = useCallback(
    (courtId: string, requestedType: RequestedMatchType = 'AUTO'): ActionResult => {
      const targetCourt = courts.find((court) => court.id === courtId);
      if (!targetCourt) {
        return { ok: false, message: '코트를 찾을 수 없습니다.' };
      }
      if (targetCourt.status === 'playing') {
        return { ok: false, message: `${targetCourt.label}은 이미 경기 중입니다.` };
      }

      const result = generateBalancedMatch(waitingMembers, requestedType, matches, {
        strategy: settings.matchingStrategy,
        avoidRecentEncounters: settings.repeatAvoidanceStrength !== 'off',
        recentHistoryLimit: getRecentHistoryLimit(settings.repeatAvoidanceStrength),
        maxAllowedScoreDiff: settings.maxAllowedScoreDiff,
      });

      if (!result.ok) {
        return { ok: false, message: result.reason };
      }

      const { match } = result;
      setCourts((prev) =>
        prev.map((court) =>
          court.id === courtId
            ? {
                ...court,
                status: 'playing',
                currentMatch: {
                  id: createId('live'),
                  matchType: match.matchType,
                  teamA: [match.teamA[0].id, match.teamA[1].id],
                  teamB: [match.teamB[0].id, match.teamB[1].id],
                  scoreDiff: match.scoreDiff,
                  balanceLabel: match.balanceLabel,
                  startedAt: Date.now(),
                },
              }
            : court,
        ),
      );

      return {
        ok: true,
        message: `${targetCourt.label} ${MATCH_TYPE_META[match.matchType].label} 배정 완료 (${match.balanceLabel} · 차이 ${formatSkillScore(match.scoreDiff)})`,
      };
    },
    [
      courts,
      matches,
      setCourts,
      settings.matchingStrategy,
      settings.maxAllowedScoreDiff,
      settings.repeatAvoidanceStrength,
      waitingMembers,
    ],
  );

  /** 다음 대기 경기를 빈 코트로 1탭 투입 */
  const deployQueuedMatch = useCallback(
    (queueMatchId: string, preferredCourtId?: string): ActionResult => {
      const queued = queuedMatches.find((item) => item.id === queueMatchId);
      if (!queued) {
        return { ok: false, message: '대기 경기를 찾을 수 없습니다.' };
      }

      const targetCourt = preferredCourtId
        ? courts.find((court) => court.id === preferredCourtId && court.status === 'idle')
        : courts.find((court) => court.status === 'idle');

      if (!targetCourt) {
        return {
          ok: false,
          message: '비어 있는 코트가 없습니다. 진행 중인 경기를 먼저 완료해 주세요.',
        };
      }

      const metrics = recalcMatchMetrics(
        queued.teamA,
        queued.teamB,
        memberMap,
        queued.matchType,
        settings.maxAllowedScoreDiff,
      );

      setCourts((prev) =>
        prev.map((court) =>
          court.id === targetCourt.id
            ? {
                ...court,
                status: 'playing',
                currentMatch: {
                  id: createId('live'),
                  matchType: metrics.matchType,
                  teamA: queued.teamA,
                  teamB: queued.teamB,
                  scoreDiff: metrics.scoreDiff,
                  balanceLabel: metrics.balanceLabel,
                  startedAt: Date.now(),
                },
              }
            : court,
        ),
      );
      setQueuedMatches((prev) => prev.filter((item) => item.id !== queueMatchId));

      return {
        ok: true,
        message: `${targetCourt.label}에 ${MATCH_TYPE_META[metrics.matchType].label} 예정 경기를 투입했습니다.`,
      };
    },
    [courts, memberMap, queuedMatches, setCourts, setQueuedMatches, settings.maxAllowedScoreDiff],
  );

  const cancelQueuedMatch = useCallback(
    (queueMatchId: string): ActionResult => {
      const queued = queuedMatches.find((item) => item.id === queueMatchId);
      if (!queued) {
        return { ok: false, message: '취소할 예정 경기를 찾을 수 없습니다.' };
      }
      setQueuedMatches((prev) => prev.filter((item) => item.id !== queueMatchId));
      return {
        ok: true,
        message: `${MATCH_TYPE_META[queued.matchType].label} 예정 경기를 취소하고 선수들을 대기 목록으로 복귀시켰습니다.`,
      };
    },
    [queuedMatches, setQueuedMatches],
  );

  /**
   * 탭-투-스왑(Tap-to-Swap):
   * 코트 경기 · 다음 대기 경기 · 대기 선수 목록 간 어떤 2명의 선수라도 즉시 맞바꾸고
   * 팀 밸런스 점수와 종목을 실시간 재계산합니다.
   */
  const swapPlayers = useCallback(
    (slotA: SwapSlot, slotB: SwapSlot): ActionResult => {
      if (slotA.memberId === slotB.memberId) {
        return { ok: false, message: '같은 선수는 교체할 수 없습니다.' };
      }
      if (slotA.source === 'waiting' && slotB.source === 'waiting') {
        return { ok: false, message: '경기 배정 선수와 대기 선수를 선택해 교체해 주세요.' };
      }

      const memberA = memberMap.get(slotA.memberId);
      const memberB = memberMap.get(slotB.memberId);
      if (!memberA || !memberB) {
        return { ok: false, message: '교체할 선수 정보를 찾을 수 없습니다.' };
      }

      const touchedCourtIds = new Set<string>();
      const touchedQueueIds = new Set<string>();

      const nextCourts: Court[] = courts.map((court) => ({
        ...court,
        currentMatch: court.currentMatch
          ? {
              ...court.currentMatch,
              teamA: [...court.currentMatch.teamA] as TeamPair,
              teamB: [...court.currentMatch.teamB] as TeamPair,
            }
          : null,
      }));

      const nextQueued: QueuedMatch[] = queuedMatches.map((item) => ({
        ...item,
        teamA: [...item.teamA] as TeamPair,
        teamB: [...item.teamB] as TeamPair,
      }));

      const applySlotReplacement = (slot: SwapSlot, incomingMemberId: string) => {
        if (slot.source === 'court') {
          const target = nextCourts.find((c) => c.id === slot.courtId);
          if (target?.currentMatch) {
            target.currentMatch[slot.team] = replacePairSlot(
              target.currentMatch[slot.team],
              slot.slotIndex,
              incomingMemberId,
            );
            touchedCourtIds.add(target.id);
          }
        } else if (slot.source === 'queue') {
          const target = nextQueued.find((q) => q.id === slot.queueMatchId);
          if (target) {
            target[slot.team] = replacePairSlot(target[slot.team], slot.slotIndex, incomingMemberId);
            touchedQueueIds.add(target.id);
          }
        }
      };

      applySlotReplacement(slotA, slotB.memberId);
      applySlotReplacement(slotB, slotA.memberId);

      let summaryLabel = '';

      for (const court of nextCourts) {
        if (touchedCourtIds.has(court.id) && court.currentMatch) {
          const metrics = recalcMatchMetrics(
            court.currentMatch.teamA,
            court.currentMatch.teamB,
            memberMap,
            court.currentMatch.matchType,
            settings.maxAllowedScoreDiff,
          );
          court.currentMatch = {
            ...court.currentMatch,
            matchType: metrics.matchType,
            scoreDiff: metrics.scoreDiff,
            balanceLabel: metrics.balanceLabel,
          };
          summaryLabel = `${metrics.balanceLabel} · 차이 ${formatSkillScore(metrics.scoreDiff)}`;
        }
      }

      for (const queued of nextQueued) {
        if (touchedQueueIds.has(queued.id)) {
          const metrics = recalcMatchMetrics(
            queued.teamA,
            queued.teamB,
            memberMap,
            queued.matchType,
            settings.maxAllowedScoreDiff,
          );
          queued.matchType = metrics.matchType;
          queued.scoreDiff = metrics.scoreDiff;
          queued.balanceLabel = metrics.balanceLabel;
          if (!summaryLabel) {
            summaryLabel = `${metrics.balanceLabel} · 차이 ${formatSkillScore(metrics.scoreDiff)}`;
          }
        }
      }

      if (touchedCourtIds.size > 0) {
        setCourts(nextCourts);
      }
      if (touchedQueueIds.size > 0) {
        setQueuedMatches(nextQueued);
      }

      // 혹시 휴식 중이던 선수가 교체 투입됐다면 휴식 해제
      if (memberA.isResting || memberB.isResting) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === memberA.id || m.id === memberB.id ? { ...m, isResting: false } : m,
          ),
        );
      }

      return {
        ok: true,
        message: `${memberA.name} ↔ ${memberB.name} 교체 완료${summaryLabel ? ` (${summaryLabel})` : ''}`,
      };
    },
    [
      courts,
      memberMap,
      queuedMatches,
      setCourts,
      setMembers,
      setQueuedMatches,
      settings.maxAllowedScoreDiff,
    ],
  );

  const completeCourtMatch = useCallback(
    (courtId: string, score?: MatchScore): ActionResult => {
      const targetCourt = courts.find((court) => court.id === courtId);
      if (!targetCourt || !targetCourt.currentMatch) {
        return { ok: false, message: '완료할 경기가 없습니다.' };
      }

      const liveMatch = targetCourt.currentMatch;
      const endedAt = Date.now();
      const durationMinutes = Math.max(1, Math.round((endedAt - liveMatch.startedAt) / 60000));

      const autoWinner: MatchWinner | undefined =
        score && score.teamA !== score.teamB
          ? score.teamA > score.teamB
            ? 'A'
            : 'B'
          : undefined;

      const resolveName = (id: string) => memberMap.get(id)?.name ?? '알 수 없음';
      const newRecord: MatchRecord = {
        id: createId('rec'),
        courtNumber: targetCourt.number,
        courtLabel: targetCourt.label,
        matchType: liveMatch.matchType,
        teamA: liveMatch.teamA,
        teamB: liveMatch.teamB,
        teamANames: [resolveName(liveMatch.teamA[0]), resolveName(liveMatch.teamA[1])],
        teamBNames: [resolveName(liveMatch.teamB[0]), resolveName(liveMatch.teamB[1])],
        score,
        winner: autoWinner,
        startedAt: liveMatch.startedAt,
        endedAt,
        durationMinutes,
      };

      const participantIds = new Set<string>([...liveMatch.teamA, ...liveMatch.teamB]);
      const participantSnapshots: CompletedMatchUndoSnapshot['participantSnapshots'] = {};
      for (const id of participantIds) {
        const existing = memberMap.get(id);
        if (existing) {
          participantSnapshots[id] = {
            gamesPlayed: existing.gamesPlayed,
            lastPlayedAt: existing.lastPlayedAt,
            isAttending: existing.isAttending,
            isResting: existing.isResting,
          };
        }
      }

      lastCompletedUndoRef.current = {
        courtId: targetCourt.id,
        courtLabel: targetCourt.label,
        previousMatch: {
          ...liveMatch,
          teamA: [...liveMatch.teamA] as TeamPair,
          teamB: [...liveMatch.teamB] as TeamPair,
        },
        createdRecordId: newRecord.id,
        participantSnapshots,
      };

      setMatches((prev) => [newRecord, ...prev]);
      setMembers((prev) =>
        prev.map((member) =>
          participantIds.has(member.id)
            ? {
                ...member,
                gamesPlayed: member.gamesPlayed + 1,
                lastPlayedAt: endedAt,
              }
            : member,
        ),
      );
      setCourts((prev) =>
        prev.map((court) =>
          court.id === courtId ? { ...court, status: 'idle', currentMatch: null } : court,
        ),
      );

      return {
        ok: true,
        canUndoComplete: true,
        message: `${targetCourt.label} ${MATCH_TYPE_META[liveMatch.matchType].label} 경기 완료 — 기록 저장 및 대기열 복귀`,
      };
    },
    [courts, memberMap, setCourts, setMatches, setMembers],
  );

  const undoLastCompletedMatch = useCallback((): ActionResult => {
    const snapshot = lastCompletedUndoRef.current;
    const latest = latestStateRef.current;
    const validation = validateUndoCompletedMatch(snapshot, latest.courts, latest.queuedMemberIds);
    if (!validation.ok || !snapshot) {
      return { ok: false, message: validation.reason ?? '경기 완료를 되돌릴 수 없습니다.' };
    }

    const { nextCourts, nextMembers, nextMatches } = applyUndoCompletedMatch(
      snapshot,
      latest.courts,
      latest.members,
      latest.matches,
    );

    setCourts(nextCourts);
    setMembers(nextMembers);
    setMatches(nextMatches);
    lastCompletedUndoRef.current = null;

    return {
      ok: true,
      message: `${snapshot.courtLabel} 경기 완료를 되돌렸습니다.`,
    };
  }, [setCourts, setMatches, setMembers]);

  const cancelCourtMatch = useCallback(
    (courtId: string): ActionResult => {
      const targetCourt = courts.find((court) => court.id === courtId);
      if (!targetCourt || !targetCourt.currentMatch) {
        return { ok: false, message: '취소할 경기가 없습니다.' };
      }

      setCourts((prev) =>
        prev.map((court) =>
          court.id === courtId ? { ...court, status: 'idle', currentMatch: null } : court,
        ),
      );

      return {
        ok: true,
        message: `${targetCourt.label} 경기 취소 (경기 수 증가 없이 대기열 복귀)`,
      };
    },
    [courts, setCourts],
  );

  const updateMatchWinner = useCallback(
    (matchId: string, winner: MatchWinner | undefined): ActionResult => {
      setMatches((prev) =>
        prev.map((record) => (record.id === matchId ? { ...record, winner } : record)),
      );
      if (winner === 'A') {
        return { ok: true, message: 'A팀 승리로 기록했습니다.' };
      }
      if (winner === 'B') {
        return { ok: true, message: 'B팀 승리로 기록했습니다.' };
      }
      return { ok: true, message: '승패 기록을 해제했습니다.' };
    },
    [setMatches],
  );

  const updateMatchScore = useCallback(
    (matchId: string, score: MatchScore | undefined): ActionResult => {
      setMatches((prev) => updateMatchScoreInRecords(matchId, score, prev));
      if (!score) {
        return { ok: true, message: '경기 점수를 삭제했습니다.' };
      }
      const winner = deriveWinnerFromScore(score);
      const winnerLabel = winner === 'A' ? ' · A승' : winner === 'B' ? ' · B승' : ' · 동점';
      return {
        ok: true,
        message: `경기 점수를 ${Math.floor(score.teamA)}:${Math.floor(score.teamB)}${winnerLabel}으로 저장했습니다.`,
      };
    },
    [setMatches],
  );

  const deleteMatchRecord = useCallback(
    (matchId: string): ActionResult => {
      const latest = latestStateRef.current;
      const sync = removeMatchRecordAndSyncMembers(matchId, latest.matches, latest.members);
      if (!sync.deletedRecord) {
        return { ok: false, message: '삭제할 경기 기록을 찾을 수 없습니다.' };
      }
      if (lastCompletedUndoRef.current?.createdRecordId === matchId) {
        lastCompletedUndoRef.current = null;
      }
      setMatches(sync.nextMatches);
      setMembers(sync.nextMembers);
      return {
        ok: true,
        message:
          sync.affectedMemberCount > 0
            ? `경기 기록을 삭제하고 참여자 ${sync.affectedMemberCount}명의 경기 수를 차감했습니다.`
            : '선택한 경기 기록을 삭제했습니다.',
      };
    },
    [setMatches, setMembers],
  );

  const updateSettings = useCallback(
    (partial: Partial<ClubSettings>): ActionResult => {
      const nextCourtCount =
        partial.courtCount !== undefined ? clampCourtCount(partial.courtCount) : settings.courtCount;

      if (nextCourtCount < courts.length) {
        const hasPlayingOverflow = courts
          .slice(nextCourtCount)
          .some((court) => court.status === 'playing');
        if (hasPlayingOverflow) {
          return {
            ok: false,
            message: `${nextCourtCount + 1}번 이상 코트에서 진행 중인 경기를 먼저 완료하거나 취소해 주세요.`,
          };
        }
      }

      setSettings((prev) => {
        const nextStrength: RepeatAvoidanceStrength =
          partial.repeatAvoidanceStrength ??
          (partial.avoidRecentPartners !== undefined
            ? partial.avoidRecentPartners
              ? prev.repeatAvoidanceStrength === 'off'
                ? 'normal'
                : prev.repeatAvoidanceStrength
              : 'off'
            : prev.repeatAvoidanceStrength);

        return {
          ...prev,
          ...partial,
          courtCount: nextCourtCount,
          repeatAvoidanceStrength: nextStrength,
          avoidRecentPartners: nextStrength !== 'off',
        };
      });

      if (nextCourtCount !== courts.length) {
        setCourts((prev) => {
          if (nextCourtCount > prev.length) {
            const added = Array.from({ length: nextCourtCount - prev.length }, (_, idx) => {
              const number = prev.length + idx + 1;
              return {
                id: `court-${number}`,
                number,
                label: `${number}번 코트`,
                status: 'idle' as const,
                currentMatch: null,
              };
            });
            return [...prev, ...added];
          }
          return prev.slice(0, nextCourtCount);
        });
      }

      return { ok: true, message: '모임 설정을 저장했습니다.' };
    },
    [courts, setCourts, setSettings, settings.courtCount],
  );

  /**
   * 오늘 모임 종료 (새 모임 시작):
   * 등록된 회원 명단은 그대로 유지하고 오늘의 출석, 휴식, 게임 수, 코트, 대기 경기, 경기 기록만 초기화합니다.
   */
  const endTodaySession = useCallback((): ActionResult => {
    lastCompletedUndoRef.current = null;
    setCourts((prev) =>
      prev.map((court) => ({
        ...court,
        status: 'idle',
        currentMatch: null,
      })),
    );
    setQueuedMatches([]);
    setMembers((prev) =>
      prev.map((member) => ({
        ...member,
        isAttending: false,
        isResting: false,
        gamesPlayed: 0,
        lastPlayedAt: null,
      })),
    );
    setMatches([]);
    return {
      ok: true,
      message: '오늘 모임을 종료하고 새 모임 시작 상태로 초기화했습니다. (회원 명단 유지)',
    };
  }, [setCourts, setMatches, setMembers, setQueuedMatches]);

  /** 테스트용 샘플 회원 16명(남 10, 여 6, S-G 8단계 급수 골고루)을 한 번에 세팅 */
  const loadSampleMembers16 = useCallback((): ActionResult => {
    lastCompletedUndoRef.current = null;
    const now = Date.now();
    const freshMembers = createSampleMembers16(now).map((member) => ({
      ...member,
      gamesPlayed: 0,
      lastPlayedAt: null,
      isResting: false,
    }));
    setMembers(freshMembers);
    setCourts((prev) =>
      prev.map((court) => ({
        ...court,
        status: 'idle',
        currentMatch: null,
      })),
    );
    setQueuedMatches([]);
    setMatches([]);
    const attendingCount = freshMembers.filter((m) => m.isAttending).length;
    const absentCount = freshMembers.length - attendingCount;
    return {
      ok: true,
      message: `샘플 회원 ${freshMembers.length}명(남 10 / 여 6 · ${attendingCount}명 출석 · ${absentCount}명 미출석)을 불러왔습니다.`,
    };
  }, [setCourts, setMatches, setMembers, setQueuedMatches]);

  /** 모든 회원·코트·대기 경기·경기 기록·설정을 완전히 초기화 */
  const resetAllData = useCallback((): ActionResult => {
    lastCompletedUndoRef.current = null;
    setSettings(DEFAULT_CLUB_SETTINGS);
    setMembers([]);
    setCourts(createCourtsByCount(DEFAULT_CLUB_SETTINGS.courtCount));
    setQueuedMatches([]);
    setMatches([]);
    return {
      ok: true,
      message: '모든 회원 명단, 코트, 예정 경기, 경기 기록 및 설정을 완전히 초기화했습니다.',
    };
  }, [setCourts, setMatches, setMembers, setQueuedMatches, setSettings]);

  const exportBackupJson = useCallback((): string => {
    const payload: ClubBackupPayload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      settings,
      members,
      courts,
      queuedMatches,
      matches,
    };
    return JSON.stringify(payload, null, 2);
  }, [courts, matches, members, queuedMatches, settings]);

  const importBackupJson = useCallback(
    (rawJson: string): ActionResult => {
      try {
        const parsed = JSON.parse(rawJson) as Partial<ClubBackupPayload>;
        if (
          (parsed.version !== 1 && parsed.version !== 2) ||
          !parsed.settings ||
          !Array.isArray(parsed.members) ||
          !Array.isArray(parsed.courts) ||
          !Array.isArray(parsed.matches)
        ) {
          return {
            ok: false,
            message: '올바른 백업 파일 형식이 아닙니다.',
          };
        }

        const safeCourtCount = clampCourtCount(parsed.settings.courtCount || 2);
        lastCompletedUndoRef.current = null;
        setSettings(
          migrateSettings({
            ...parsed.settings,
            courtCount: safeCourtCount,
          }),
        );
        setMembers(migrateMembers(parsed.members, parsed.version === 1));
        setCourts(
          parsed.courts.length > 0
            ? parsed.courts.slice(0, MAX_COURT_COUNT)
            : createCourtsByCount(safeCourtCount),
        );
        setQueuedMatches(Array.isArray(parsed.queuedMatches) ? parsed.queuedMatches : []);
        setMatches(parsed.matches);

        return { ok: true, message: '백업 데이터를 성공적으로 복원했습니다.' };
      } catch {
        return {
          ok: false,
          message: 'JSON 파일을 읽을 수 없습니다. 파일 내용을 확인해 주세요.',
        };
      }
    },
    [setCourts, setMatches, setMembers, setQueuedMatches, setSettings],
  );

  return {
    // State
    settings,
    members,
    courts,
    queuedMatches,
    matches,

    // Derived
    memberMap,
    playingMemberIds,
    queuedMemberIds,
    attendingMembers,
    waitingMembers,
    restingMembers,
    activeCourtCount,
    idleCourtCount,
    matchTypeCounts,

    // Actions
    addMember,
    updateMember,
    deleteMember,
    toggleAttendance,
    applyQuickAttendance,
    toggleResting,
    setMembersAttendance,
    setAllAttendance,
    createMatch,
    autoMatchCourt,
    deployQueuedMatch,
    cancelQueuedMatch,
    swapPlayers,
    completeCourtMatch,
    undoLastCompletedMatch,
    cancelCourtMatch,
    updateMatchWinner,
    updateMatchScore,
    deleteMatchRecord,
    updateSettings,
    endTodaySession,
    loadSampleMembers16,
    resetAllData,
    exportBackupJson,
    importBackupJson,
  };
}

export type ClubStore = ReturnType<typeof useClubStore>;
