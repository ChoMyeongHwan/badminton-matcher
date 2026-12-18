import { describe, expect, it } from 'vitest';
import { getDefaultSkillScore } from '@/constants/matchTypes';
import type { MatchRecord, Member } from '@/types';
import { buildMemberDailyStats, formatKakaoShareSummary } from '@/utils/kakaoSummary';

function makeMember(
  id: string,
  name: string,
  gender: 'M' | 'F',
  grade: Member['grade'],
  gamesPlayed: number,
  isAttending = true,
): Member {
  return {
    id,
    name,
    gender,
    grade,
    skillScore: getDefaultSkillScore(grade),
    isAttending,
    isResting: false,
    gamesPlayed,
    lastPlayedAt: gamesPlayed > 0 ? 1000 : null,
    createdAt: 100,
  };
}

describe('kakaoSummary - 회원별 통계 및 카톡 공유 요약', () => {
  it('회원별 게임 수 내림차순 및 승패 집계를 정확하게 계산한다', () => {
    const members: Member[] = [
      makeMember('m1', '김민수', 'M', 'S', 2),
      makeMember('m2', '박지훈', 'M', 'A', 3),
      makeMember('f1', '윤서연', 'F', 'B', 1),
      makeMember('f2', '임채원', 'F', 'F', 0, false),
    ];

    const matches: MatchRecord[] = [
      {
        id: 'r1',
        courtNumber: 1,
        courtLabel: '1번 코트',
        matchType: 'MD',
        teamA: ['m1', 'm2'],
        teamB: ['m3', 'm4'],
        teamANames: ['김민수', '박지훈'],
        teamBNames: ['기타1', '기타2'],
        winner: 'A',
        startedAt: 1000,
        endedAt: 2000,
        durationMinutes: 15,
      },
      {
        id: 'r2',
        courtNumber: 1,
        courtLabel: '1번 코트',
        matchType: 'XD',
        teamA: ['m2', 'f1'],
        teamB: ['m1', 'f3'],
        teamANames: ['박지훈', '윤서연'],
        teamBNames: ['김민수', '기타3'],
        winner: 'B',
        startedAt: 3000,
        endedAt: 4000,
        durationMinutes: 12,
      },
    ];

    const stats = buildMemberDailyStats(members, matches);
    // 미출석 0경기인 임채원 제외, 게임 수 내림차순: 박지훈(3) -> 김민수(2) -> 윤서연(1)
    expect(stats.map((s) => s.member.name)).toEqual(['박지훈', '김민수', '윤서연']);
    expect(stats[0]).toMatchObject({ gamesPlayed: 3, wins: 1, losses: 1 });
    expect(stats[1]).toMatchObject({ gamesPlayed: 2, wins: 2, losses: 0 });
    expect(stats[2]).toMatchObject({ gamesPlayed: 1, wins: 0, losses: 1 });
  });

  it('카톡 공유용 텍스트에 참석자 수, 종목별 경기 수, 회원별 게임 횟수를 깔끔하게 포함한다', () => {
    const members: Member[] = [
      makeMember('m1', '김민수', 'M', 'S', 2),
      makeMember('f1', '윤서연', 'F', 'A', 1),
    ];
    const matches: MatchRecord[] = [
      {
        id: 'r1',
        courtNumber: 1,
        courtLabel: '1번 코트',
        matchType: 'XD',
        teamA: ['m1', 'f1'],
        teamB: ['m2', 'f2'],
        teamANames: ['김민수', '윤서연'],
        teamBNames: ['박지훈', '한지민'],
        winner: 'A',
        startedAt: 1000,
        endedAt: 2000,
        durationMinutes: 14,
      },
    ];

    const text = formatKakaoShareSummary({
      clubName: '스매시 클럽',
      members,
      matches,
      date: new Date('2026-12-18T12:00:00+09:00'),
    });

    expect(text).toContain('[스매시 클럽]');
    expect(text).toContain('참석 인원: 총 2명 (남 1 / 여 1)');
    expect(text).toContain('총 경기 수: 1경기 (남복 0 · 여복 0 · 혼복 1)');
    expect(text).toContain('김민수 [S·선출]: 2경기 (1승 0패)');
    expect(text).toContain('윤서연 [A]: 1경기 (1승 0패)');
  });
});
