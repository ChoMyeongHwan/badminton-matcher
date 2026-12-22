import type { Court, CourtMatch, MatchRecord, Member } from '@/types';

export interface ParticipantStatSnapshot {
  gamesPlayed: number;
  lastPlayedAt: number | null;
  isAttending: boolean;
  isResting: boolean;
}

/**
 * 경기 완료 직후 5초간 '되돌리기(Undo)'를 안전하게 복원하기 위한 스냅샷
 */
export interface CompletedMatchUndoSnapshot {
  courtId: string;
  courtLabel: string;
  previousMatch: CourtMatch;
  createdRecordId: string;
  participantSnapshots: Record<string, ParticipantStatSnapshot>;
}

export interface UndoValidationResult {
  ok: boolean;
  reason?: string;
}

/**
 * 되돌리기 실행 전 코트 상태와 참여 선수 4명의 현재 배정 상태를 검증합니다.
 */
export function validateUndoCompletedMatch(
  snapshot: CompletedMatchUndoSnapshot | null,
  courts: readonly Court[],
  queuedMemberIds: ReadonlySet<string>,
): UndoValidationResult {
  if (!snapshot) {
    return { ok: false, reason: '되돌릴 최근 완료 경기가 없습니다.' };
  }

  const targetCourt = courts.find((court) => court.id === snapshot.courtId);
  if (!targetCourt) {
    return { ok: false, reason: '원래 코트가 삭제되어 되돌릴 수 없습니다.' };
  }
  if (targetCourt.status === 'playing' || targetCourt.currentMatch !== null) {
    return {
      ok: false,
      reason: `${targetCourt.label}에 이미 새 경기가 시작되어 되돌릴 수 없습니다.`,
    };
  }

  const participantIds = [...snapshot.previousMatch.teamA, ...snapshot.previousMatch.teamB];

  for (const court of courts) {
    if (court.status === 'playing' && court.currentMatch) {
      const playingIds = new Set([...court.currentMatch.teamA, ...court.currentMatch.teamB]);
      if (participantIds.some((id) => playingIds.has(id))) {
        return {
          ok: false,
          reason: '참여 선수 중 일부가 이미 다른 코트에서 경기 중이라 되돌릴 수 없습니다.',
        };
      }
    }
  }

  if (participantIds.some((id) => queuedMemberIds.has(id))) {
    return {
      ok: false,
      reason: '참여 선수 중 일부가 이미 다음 예정 경기에 배정되어 되돌릴 수 없습니다.',
    };
  }

  return { ok: true };
}

/**
 * 스냅샷을 기반으로 코트, 회원 경기 수/마지막 경기 시각, 경기 기록을 원래 상태로 되돌립니다.
 */
export function applyUndoCompletedMatch(
  snapshot: CompletedMatchUndoSnapshot,
  courts: readonly Court[],
  members: readonly Member[],
  matches: readonly MatchRecord[],
): { nextCourts: Court[]; nextMembers: Member[]; nextMatches: MatchRecord[] } {
  const nextCourts = courts.map((court) =>
    court.id === snapshot.courtId
      ? {
          ...court,
          status: 'playing' as const,
          currentMatch: { ...snapshot.previousMatch },
        }
      : court,
  );

  const nextMembers = members.map((member) => {
    const prevStat = snapshot.participantSnapshots[member.id];
    if (!prevStat) {
      return member;
    }
    return {
      ...member,
      gamesPlayed: prevStat.gamesPlayed,
      lastPlayedAt: prevStat.lastPlayedAt,
      isAttending: true,
      isResting: false,
    };
  });

  const nextMatches = matches.filter((record) => record.id !== snapshot.createdRecordId);

  return { nextCourts, nextMembers, nextMatches };
}
