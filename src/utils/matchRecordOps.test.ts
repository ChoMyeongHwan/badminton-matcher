import { describe, expect, it } from 'vitest';
import {
  deriveWinnerFromScore,
  isWinnerScoreMismatch,
  removeMatchRecordAndSyncMembers,
  updateMatchScoreInRecords,
} from '@/utils/matchRecordOps';
import type { MatchRecord, Member } from '@/types';

function makeMember(
  id: string,
  name: string,
  gamesPlayed: number,
  lastPlayedAt: number | null,
): Member {
  return {
    id,
    name,
    gender: 'M',
    grade: 'C',
    skillScore: 5,
    isAttending: true,
    isResting: false,
    gamesPlayed,
    lastPlayedAt,
    createdAt: 1000,
  };
}

function makeRecord(overrides: Partial<MatchRecord> & { id: string }): MatchRecord {
  return {
    courtNumber: 1,
    courtLabel: '1번 코트',
    matchType: 'MD',
    teamA: ['m1', 'm2'],
    teamB: ['m3', 'm4'],
    teamANames: ['김민수', '박지훈'],
    teamBNames: ['이도현', '서동현'],
    startedAt: 1000,
    endedAt: 2000,
    durationMinutes: 10,
    ...overrides,
  };
}

describe('matchRecordOps - 경기 기록 삭제 정합성 및 점수·승패 동기화', () => {
  it('유일한 경기 기록 삭제 시 참여자 4명의 gamesPlayed가 0으로, lastPlayedAt이 null로 동기화된다', () => {
    const members: Member[] = [
      makeMember('m1', '김민수', 1, 2000),
      makeMember('m2', '박지훈', 1, 2000),
      makeMember('m3', '이도현', 1, 2000),
      makeMember('m4', '서동현', 1, 2000),
      makeMember('m5', '최준영', 2, 1500),
    ];
    const matches: MatchRecord[] = [makeRecord({ id: 'r1', endedAt: 2000 })];

    const result = removeMatchRecordAndSyncMembers('r1', matches, members);

    expect(result.nextMatches).toHaveLength(0);
    expect(result.affectedMemberCount).toBe(4);
    for (const id of ['m1', 'm2', 'm3', 'm4']) {
      const m = result.nextMembers.find((item) => item.id === id);
      expect(m?.gamesPlayed).toBe(0);
      expect(m?.lastPlayedAt).toBeNull();
    }
    // 비참여자는 변경되지 않아야 함
    const bystander = result.nextMembers.find((item) => item.id === 'm5');
    expect(bystander?.gamesPlayed).toBe(2);
    expect(bystander?.lastPlayedAt).toBe(1500);
  });

  it('최근 경기 삭제 시 이전 완료 경기의 endedAt으로 lastPlayedAt을 복원한다', () => {
    const members: Member[] = [
      makeMember('m1', '김민수', 2, 5000),
      makeMember('m2', '박지훈', 2, 5000),
      makeMember('m3', '이도현', 1, 5000),
      makeMember('m4', '서동현', 1, 5000),
    ];
    const matches: MatchRecord[] = [
      makeRecord({ id: 'r2', teamA: ['m1', 'm2'], teamB: ['m3', 'm4'], endedAt: 5000 }),
      makeRecord({ id: 'r1', teamA: ['m1', 'm2'], teamB: ['m5', 'm6'], endedAt: 3000 }),
    ];

    const result = removeMatchRecordAndSyncMembers('r2', matches, members);

    expect(result.nextMatches.map((r) => r.id)).toEqual(['r1']);
    expect(result.nextMembers.find((m) => m.id === 'm1')).toMatchObject({
      gamesPlayed: 1,
      lastPlayedAt: 3000,
    });
    expect(result.nextMembers.find((m) => m.id === 'm3')).toMatchObject({
      gamesPlayed: 0,
      lastPlayedAt: null,
    });
  });

  it('점수 수정 시 승자(winner)를 자동으로 동기화하고 모순 여부를 정확히 판별한다', () => {
    const matches: MatchRecord[] = [
      makeRecord({ id: 'r1', score: { teamA: 25, teamB: 21 }, winner: 'A' }),
    ];

    expect(isWinnerScoreMismatch({ teamA: 25, teamB: 21 }, 'A')).toBe(false);
    expect(isWinnerScoreMismatch({ teamA: 25, teamB: 21 }, 'B')).toBe(true);
    expect(isWinnerScoreMismatch({ teamA: 25, teamB: 21 }, undefined)).toBe(false);
    expect(deriveWinnerFromScore({ teamA: 20, teamB: 20 })).toBeUndefined();

    const flipped = updateMatchScoreInRecords('r1', { teamA: 21, teamB: 25 }, matches);
    expect(flipped[0].score).toEqual({ teamA: 21, teamB: 25 });
    expect(flipped[0].winner).toBe('B');

    const cleared = updateMatchScoreInRecords('r1', undefined, flipped);
    expect(cleared[0].score).toBeUndefined();
    expect(cleared[0].winner).toBe('B');
  });
});
