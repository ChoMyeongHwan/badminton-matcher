import { describe, expect, it } from 'vitest';
import {
  applyUndoCompletedMatch,
  validateUndoCompletedMatch,
} from '@/utils/courtMatchUndo';
import type { CompletedMatchUndoSnapshot } from '@/utils/courtMatchUndo';
import type { Court, MatchRecord, Member } from '@/types';

function makeMember(id: string, name: string, gamesPlayed: number, lastPlayedAt: number | null): Member {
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

const sampleSnapshot: CompletedMatchUndoSnapshot = {
  courtId: 'court-1',
  courtLabel: '1번 코트',
  createdRecordId: 'rec-1',
  previousMatch: {
    id: 'live-1',
    matchType: 'MD',
    teamA: ['m1', 'm2'],
    teamB: ['m3', 'm4'],
    scoreDiff: 0.5,
    balanceLabel: '최적',
    startedAt: 100000,
  },
  participantSnapshots: {
    m1: { gamesPlayed: 0, lastPlayedAt: null, isAttending: true, isResting: false },
    m2: { gamesPlayed: 1, lastPlayedAt: 50000, isAttending: true, isResting: false },
    m3: { gamesPlayed: 0, lastPlayedAt: null, isAttending: true, isResting: false },
    m4: { gamesPlayed: 2, lastPlayedAt: 60000, isAttending: true, isResting: false },
  },
};

describe('courtMatchUndo', () => {
  it('빈 코트 상태에서 되돌리기 시 코트·회원 경기 수·경기 기록을 정확히 복원한다', () => {
    const courts: Court[] = [{ id: 'court-1', number: 1, label: '1번 코트', status: 'idle', currentMatch: null }];
    const members: Member[] = [
      makeMember('m1', '김민수', 1, 200000),
      makeMember('m2', '박지훈', 2, 200000),
      makeMember('m3', '이도현', 1, 200000),
      makeMember('m4', '서동현', 3, 200000),
    ];
    const matches: MatchRecord[] = [
      {
        id: 'rec-1',
        courtNumber: 1,
        courtLabel: '1번 코트',
        matchType: 'MD',
        teamA: ['m1', 'm2'],
        teamB: ['m3', 'm4'],
        teamANames: ['김민수', '박지훈'],
        teamBNames: ['이도현', '서동현'],
        startedAt: 100000,
        endedAt: 200000,
        durationMinutes: 2,
      },
    ];

    expect(validateUndoCompletedMatch(sampleSnapshot, courts, new Set())).toEqual({ ok: true });

    const restored = applyUndoCompletedMatch(sampleSnapshot, courts, members, matches);

    expect(restored.nextCourts[0].status).toBe('playing');
    expect(restored.nextCourts[0].currentMatch?.id).toBe('live-1');
    expect(restored.nextMatches).toHaveLength(0);
    expect(restored.nextMembers.find((m) => m.id === 'm1')?.gamesPlayed).toBe(0);
    expect(restored.nextMembers.find((m) => m.id === 'm1')?.lastPlayedAt).toBeNull();
    expect(restored.nextMembers.find((m) => m.id === 'm2')?.gamesPlayed).toBe(1);
    expect(restored.nextMembers.find((m) => m.id === 'm2')?.lastPlayedAt).toBe(50000);
  });

  it('원래 코트에 이미 새 경기가 시작됐으면 되돌리기를 차단한다', () => {
    const courts: Court[] = [
      {
        id: 'court-1',
        number: 1,
        label: '1번 코트',
        status: 'playing',
        currentMatch: {
          id: 'live-2',
          matchType: 'MD',
          teamA: ['m5', 'm6'],
          teamB: ['m7', 'm8'],
          startedAt: 250000,
        },
      },
    ];

    const check = validateUndoCompletedMatch(sampleSnapshot, courts, new Set());
    expect(check.ok).toBe(false);
    expect(check.reason).toContain('이미 새 경기가 시작되어');
  });

  it('참여 선수 중 일부가 예정 경기에 배정됐으면 되돌리기를 차단한다', () => {
    const courts: Court[] = [{ id: 'court-1', number: 1, label: '1번 코트', status: 'idle', currentMatch: null }];
    const check = validateUndoCompletedMatch(sampleSnapshot, courts, new Set(['m3']));
    expect(check.ok).toBe(false);
    expect(check.reason).toContain('다음 예정 경기에 배정되어');
  });
});
