import type { MatchRecord, MatchScore, MatchWinner, Member } from '@/types';

export interface DeleteMatchSyncResult {
  deletedRecord: MatchRecord | null;
  nextMatches: MatchRecord[];
  nextMembers: Member[];
  affectedMemberCount: number;
}

/**
 * 스코어에서 승자(A/B)를 계산합니다. 동점이거나 스코어가 없으면 undefined를 반환합니다.
 */
export function deriveWinnerFromScore(score: MatchScore | undefined): MatchWinner | undefined {
  if (!score || score.teamA === score.teamB) {
    return undefined;
  }
  return score.teamA > score.teamB ? 'A' : 'B';
}

/**
 * 기록된 스코어와 선택된 승패(winner)가 서로 모순되는지 판별합니다.
 * 예: 점수는 25:21인데 B승이 선택된 경우 true.
 */
export function isWinnerScoreMismatch(
  score: MatchScore | undefined,
  winner: MatchWinner | undefined,
): boolean {
  if (!score || !winner) {
    return false;
  }
  const scoreWinner = deriveWinnerFromScore(score);
  return scoreWinner !== undefined && scoreWinner !== winner;
}

/**
 * 경기 기록을 삭제하고 참여 선수 4명의 gamesPlayed(-1, 최소 0)와
 * 남은 경기 기록 기반 lastPlayedAt을 함께 재계산해 데이터 정합성을 유지합니다.
 */
export function removeMatchRecordAndSyncMembers(
  matchId: string,
  matches: readonly MatchRecord[],
  members: readonly Member[],
): DeleteMatchSyncResult {
  const deletedRecord = matches.find((record) => record.id === matchId) ?? null;
  if (!deletedRecord) {
    return {
      deletedRecord: null,
      nextMatches: [...matches],
      nextMembers: [...members],
      affectedMemberCount: 0,
    };
  }

  const nextMatches = matches.filter((record) => record.id !== matchId);
  const participantIds = new Set<string>([...deletedRecord.teamA, ...deletedRecord.teamB]);

  // 남은 완료 기록에서 참여자별 가장 최근 endedAt 재계산
  const latestEndedByMember = new Map<string, number>();
  for (const record of nextMatches) {
    for (const id of [...record.teamA, ...record.teamB]) {
      if (!participantIds.has(id)) {
        continue;
      }
      const prev = latestEndedByMember.get(id);
      if (prev === undefined || record.endedAt > prev) {
        latestEndedByMember.set(id, record.endedAt);
      }
    }
  }

  let affectedMemberCount = 0;
  const nextMembers = members.map((member) => {
    if (!participantIds.has(member.id)) {
      return member;
    }
    affectedMemberCount += 1;
    const nextGamesPlayed = Math.max(0, member.gamesPlayed - 1);
    const recalculatedLastPlayedAt =
      nextGamesPlayed === 0 ? null : (latestEndedByMember.get(member.id) ?? null);
    return {
      ...member,
      gamesPlayed: nextGamesPlayed,
      lastPlayedAt: recalculatedLastPlayedAt,
    };
  });

  return {
    deletedRecord,
    nextMatches,
    nextMembers,
    affectedMemberCount,
  };
}

/**
 * 경기 기록의 점수를 수정(또는 삭제)하고 승자(winner)를 새 점수 기준으로 동기화합니다.
 */
export function updateMatchScoreInRecords(
  matchId: string,
  nextScore: MatchScore | undefined,
  matches: readonly MatchRecord[],
): MatchRecord[] {
  return matches.map((record) => {
    if (record.id !== matchId) {
      return record;
    }
    if (!nextScore) {
      return {
        ...record,
        score: undefined,
      };
    }
    const normalizedScore: MatchScore = {
      teamA: Math.max(0, Math.floor(nextScore.teamA)),
      teamB: Math.max(0, Math.floor(nextScore.teamB)),
    };
    return {
      ...record,
      score: normalizedScore,
      winner: deriveWinnerFromScore(normalizedScore),
    };
  });
}
