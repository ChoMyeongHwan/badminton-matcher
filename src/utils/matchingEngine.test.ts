import { describe, expect, it } from 'vitest';
import { getDefaultSkillScore } from '@/constants/matchTypes';
import type { Gender, MatchRecord, Member, SkillGrade } from '@/types';
import {
  classifyBalanceLabel,
  determineMatchType,
  evaluateTeamBalance,
  generateBalancedMatch,
  rankWaitingPlayers,
} from '@/utils/matchingEngine';

function createMember(
  id: string,
  gender: Gender,
  grade: SkillGrade,
  overrides: Partial<Member> = {},
): Member {
  return {
    id,
    name: `선수-${id}`,
    gender,
    grade,
    skillScore: overrides.skillScore ?? getDefaultSkillScore(grade),
    isAttending: true,
    isResting: false,
    gamesPlayed: 0,
    lastPlayedAt: null,
    createdAt: 1000,
    ...overrides,
  };
}

function createRecord(
  id: string,
  matchType: 'MD' | 'WD' | 'XD',
  teamA: [string, string],
  teamB: [string, string],
): MatchRecord {
  return {
    id,
    courtNumber: 1,
    courtLabel: '1번 코트',
    matchType,
    teamA,
    teamB,
    teamANames: [teamA[0], teamA[1]],
    teamBNames: [teamB[0], teamB[1]],
    startedAt: 1000,
    endedAt: 2000,
    durationMinutes: 15,
  };
}

/** 결정론적 시드 난수 생성기 (선형 합동 생성기) */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('matchingEngine - 8단계 급수 및 밸런스 라벨', () => {
  it('S(8.5)부터 G(1.0)까지 8개 급수 기본 점수가 실력 순서대로 배분되어 있다', () => {
    expect(getDefaultSkillScore('S')).toBe(8.5);
    expect(getDefaultSkillScore('A')).toBe(7.0);
    expect(getDefaultSkillScore('B')).toBe(6.0);
    expect(getDefaultSkillScore('C')).toBe(5.0);
    expect(getDefaultSkillScore('D')).toBe(4.0);
    expect(getDefaultSkillScore('E')).toBe(3.0);
    expect(getDefaultSkillScore('F')).toBe(2.0);
    expect(getDefaultSkillScore('G')).toBe(1.0);
  });

  it('점수 차이에 따라 밸런스 라벨(최적/무난/차이큼)을 정확히 분류한다', () => {
    expect(classifyBalanceLabel(0)).toBe('최적');
    expect(classifyBalanceLabel(0.5)).toBe('최적');
    expect(classifyBalanceLabel(1.0)).toBe('무난');
    expect(classifyBalanceLabel(1.5)).toBe('무난');
    expect(classifyBalanceLabel(2.0)).toBe('차이큼');
    expect(classifyBalanceLabel(4.5)).toBe('차이큼');
    // 사용자 설정 급수 차이 허용치(예: 1.0점, 2.0점) 반영 확인
    expect(classifyBalanceLabel(1.5, 1.0)).toBe('차이큼');
    expect(classifyBalanceLabel(2.0, 2.0)).toBe('무난');
  });

  it('팀 합산·평균 점수 및 선수 교체 후 종목 재판별을 정확히 계산한다', () => {
    const teamA = [createMember('s1', 'M', 'S'), createMember('b1', 'M', 'B')]; // 8.5 + 6.0 = 14.5 (avg 7.3)
    const teamB = [createMember('a1', 'M', 'A'), createMember('b2', 'M', 'B', { skillScore: 6.5 })]; // 7.0 + 6.5 = 13.5 (avg 6.8)

    const balance = evaluateTeamBalance(teamA, teamB);
    expect(balance.teamAScore).toBe(14.5);
    expect(balance.teamBScore).toBe(13.5);
    expect(balance.teamAAvg).toBe(7.3);
    expect(balance.teamBAvg).toBe(6.8);
    expect(balance.scoreDiff).toBe(1.0);
    expect(balance.balanceLabel).toBe('무난');

    expect(determineMatchType([...teamA, ...teamB])).toBe('MD');
    expect(determineMatchType([createMember('f1', 'F', 'A'), createMember('f2', 'F', 'B')])).toBe(
      'WD',
    );
    expect(determineMatchType([teamA[0], createMember('f1', 'F', 'A')])).toBe('XD');
  });
});

describe('matchingEngine - 선수 선정 우선순위', () => {
  it('1순위 gamesPlayed가 적고, 2순위 미출전(null) 및 오래 쉰 선수를 우선 선정한다', () => {
    const waiting: Member[] = [
      createMember('m1', 'M', 'C', { gamesPlayed: 2, lastPlayedAt: 100 }),
      createMember('m2', 'M', 'C', { gamesPlayed: 1, lastPlayedAt: 500 }),
      createMember('m3', 'M', 'C', { gamesPlayed: 1, lastPlayedAt: 200 }),
      createMember('m4', 'M', 'C', { gamesPlayed: 1, lastPlayedAt: null }),
      createMember('m5', 'M', 'C', { gamesPlayed: 0, lastPlayedAt: null }),
      createMember('m6', 'M', 'C', { gamesPlayed: 0, lastPlayedAt: 900 }),
    ];

    const result = generateBalancedMatch(waiting, 'MD', [], { rng: createSeededRng(42) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const selectedIds = new Set([
      result.match.teamA[0].id,
      result.match.teamA[1].id,
      result.match.teamB[0].id,
      result.match.teamB[1].id,
    ]);

    // gamesPlayed=0인 m5, m6과 gamesPlayed=1 중 미출전 m4, 가장 오래 쉰 m3이 선정되어야 함
    expect(selectedIds).toEqual(new Set(['m5', 'm6', 'm4', 'm3']));
  });

  it('출석하지 않았거나 휴식 중인 선수는 대기 목록에 섞여 있어도 제외한다', () => {
    const waiting: Member[] = [
      createMember('m1', 'M', 'B', { isAttending: false }),
      createMember('m2', 'M', 'B', { isResting: true }),
      createMember('m3', 'M', 'B'),
      createMember('m4', 'M', 'B'),
      createMember('m5', 'M', 'B'),
    ];

    const result = generateBalancedMatch(waiting, 'MD', [], { rng: createSeededRng(1) });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('남복 생성에 남자 대기 인원이 1명 부족합니다.');
  });

  it('gamesPlayed와 lastPlayedAt이 모두 동률이면 랜덤성에 따라 다양한 선수 조합이 선정된다', () => {
    const waiting: Member[] = [
      createMember('m1', 'M', 'C'),
      createMember('m2', 'M', 'C'),
      createMember('m3', 'M', 'C'),
      createMember('m4', 'M', 'C'),
      createMember('m5', 'M', 'C'),
      createMember('m6', 'M', 'C'),
    ];

    const seenTopSets = new Set<string>();
    for (let seed = 1; seed <= 25; seed += 1) {
      const ranked = rankWaitingPlayers(waiting, createSeededRng(seed));
      const top4Key = ranked
        .slice(0, 4)
        .map((player) => player.id)
        .sort()
        .join(',');
      seenTopSets.add(top4Key);
    }

    expect(seenTopSets.size).toBeGreaterThan(1);
  });
});

describe('matchingEngine - 종목 처리 및 부족 인원 사유', () => {
  it('여복(WD) 생성 시 여자 대기 인원이 부족하면 명확한 부족 사유 메시지를 반환한다', () => {
    const waiting: Member[] = [
      createMember('f1', 'F', 'B'),
      createMember('f2', 'F', 'C'),
      createMember('m1', 'M', 'A'),
      createMember('m2', 'M', 'B'),
    ];

    const result = generateBalancedMatch(waiting, 'WD', []);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('여복 생성에 여자 대기 인원이 2명 부족합니다.');
  });

  it('혼복(XD) 생성 시 남녀 인원 부족 상황을 각각 정확하게 안내한다', () => {
    const lackFemale = generateBalancedMatch(
      [createMember('m1', 'M', 'B'), createMember('m2', 'M', 'C'), createMember('f1', 'F', 'C')],
      'XD',
      [],
    );
    expect(lackFemale.ok).toBe(false);
    if (!lackFemale.ok) {
      expect(lackFemale.reason).toBe('혼복 생성에 여자 대기 인원이 1명 부족합니다.');
    }

    const lackBoth = generateBalancedMatch([createMember('m1', 'M', 'B')], 'XD', []);
    expect(lackBoth.ok).toBe(false);
    if (!lackBoth.ok) {
      expect(lackBoth.reason).toBe('혼복 생성에 남자 대기 인원 1명, 여자 대기 인원 2명이 부족합니다.');
    }
  });

  it('AUTO 모드: 남녀 비율이 균형적(남4 여4)이면 혼복(XD)을 자연스럽게 선택한다', () => {
    const waiting: Member[] = [
      createMember('m1', 'M', 'B'),
      createMember('m2', 'M', 'C'),
      createMember('m3', 'M', 'C'),
      createMember('m4', 'M', 'D'),
      createMember('f1', 'F', 'B'),
      createMember('f2', 'F', 'C'),
      createMember('f3', 'F', 'C'),
      createMember('f4', 'F', 'D'),
    ];

    const result = generateBalancedMatch(waiting, 'AUTO', [], { rng: createSeededRng(10) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.match.matchType).toBe('XD');
  });

  it('AUTO 모드: 남자 대기 비율이 크게 높으면(남8 여2, 게임 수 동일) 남복(MD)을 선택한다', () => {
    const waiting: Member[] = [
      ...Array.from({ length: 8 }, (_, idx) => createMember(`m${idx + 1}`, 'M', 'C')),
      createMember('f1', 'F', 'C'),
      createMember('f2', 'F', 'C'),
    ];

    const result = generateBalancedMatch(waiting, 'AUTO', [], { rng: createSeededRng(7) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.match.matchType).toBe('MD');
  });

  it('AUTO 모드: 여자 대기 비율이 크게 높으면(남2 여8, 게임 수 동일) 여복(WD)을 선택한다', () => {
    const waiting: Member[] = [
      createMember('m1', 'M', 'C'),
      createMember('m2', 'M', 'C'),
      ...Array.from({ length: 8 }, (_, idx) => createMember(`f${idx + 1}`, 'F', 'C')),
    ];

    const result = generateBalancedMatch(waiting, 'AUTO', [], { rng: createSeededRng(7) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.match.matchType).toBe('WD');
  });

  it('AUTO 모드: 3남 1여처럼 어느 종목도 성립할 수 없으면 명확한 사유를 반환한다', () => {
    const waiting: Member[] = [
      createMember('m1', 'M', 'B'),
      createMember('m2', 'M', 'C'),
      createMember('m3', 'M', 'D'),
      createMember('f1', 'F', 'C'),
    ];

    const result = generateBalancedMatch(waiting, 'AUTO', []);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toContain('남 3명 / 여 1명');
  });
});

describe('matchingEngine - 팀 밸런스 최적화 및 최근 중복 회피', () => {
  it('가능한 팀 조합 중 |TeamA 합산점수 - TeamB 합산점수|가 최소인 조합을 선택한다', () => {
    // S(8.5), A(7.0), D(4.0), E(3.0)
    // 최적: (S 8.5 + E 3.0 = 11.5) vs (A 7.0 + D 4.0 = 11.0) => diff 0.5 ('최적')
    const waiting: Member[] = [
      createMember('s1', 'M', 'S'),
      createMember('a1', 'M', 'A'),
      createMember('d1', 'M', 'D'),
      createMember('e1', 'M', 'E'),
    ];

    const result = generateBalancedMatch(waiting, 'MD', [], { rng: createSeededRng(3) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.match.scoreDiff).toBe(0.5);
    expect(result.match.balanceLabel).toBe('최적');

    const pairA = [result.match.teamA[0].id, result.match.teamA[1].id].sort();
    const pairB = [result.match.teamB[0].id, result.match.teamB[1].id].sort();
    const teams = [pairA, pairB].sort((x, y) => x[0].localeCompare(y[0]));
    expect(teams).toEqual([
      ['a1', 'd1'],
      ['e1', 's1'],
    ]);
  });

  it('혼복(XD)은 점수 차이가 더 작은 남남 vs 여여 조합이 있어도 반드시 남+여 vs 남+여만 선택한다', () => {
    // 남: S(8.5), G(1.0) => 합 9.5 / 여: C(5.0), C(4.5) => 합 9.5 (남남 vs 여여면 diff=0이지만 금지!)
    // 유효한 남+여 조합:
    // 1) (8.5 + 4.5 = 13.0) vs (1.0 + 5.0 = 6.0) => diff 7.0
    // 2) (8.5 + 5.0 = 13.5) vs (1.0 + 4.5 = 5.5) => diff 8.0
    const waiting: Member[] = [
      createMember('mHigh', 'M', 'S', { skillScore: 8.5 }),
      createMember('mLow', 'M', 'G', { skillScore: 1.0 }),
      createMember('fMid1', 'F', 'C', { skillScore: 5.0 }),
      createMember('fMid2', 'F', 'C', { skillScore: 4.5 }),
    ];

    const result = generateBalancedMatch(waiting, 'XD', [], { rng: createSeededRng(5) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.match.matchType).toBe('XD');
    // 양 팀 모두 남자 1명 + 여자 1명이어야 함
    const teamAGenders = result.match.teamA.map((p) => p.gender).sort();
    const teamBGenders = result.match.teamB.map((p) => p.gender).sort();
    expect(teamAGenders).toEqual(['F', 'M']);
    expect(teamBGenders).toEqual(['F', 'M']);

    // 남+여 조합 중 더 적은 차이(7.0)를 선택하고 '차이큼' 라벨 부여
    expect(result.match.scoreDiff).toBe(7.0);
    expect(result.match.balanceLabel).toBe('차이큼');
  });

  it('점수 차이가 동일한 조합이 여러 개일 때 최근 같은 파트너였던 조합을 피한다', () => {
    // 4명 모두 5.0점 => 3가지 조합 모두 scoreDiff = 0.0
    const waiting: Member[] = [
      createMember('p1', 'M', 'C', { skillScore: 5.0 }),
      createMember('p2', 'M', 'C', { skillScore: 5.0 }),
      createMember('p3', 'M', 'C', { skillScore: 5.0 }),
      createMember('p4', 'M', 'C', { skillScore: 5.0 }),
    ];

    // 직전 경기에서 (p1, p2) vs (p3, p4)가 붙었음
    const history: MatchRecord[] = [createRecord('h1', 'MD', ['p1', 'p2'], ['p3', 'p4'])];

    for (let seed = 1; seed <= 10; seed += 1) {
      const result = generateBalancedMatch(waiting, 'MD', history, {
        rng: createSeededRng(seed),
      });
      expect(result.ok).toBe(true);
      if (!result.ok) continue;

      const pairA = [result.match.teamA[0].id, result.match.teamA[1].id].sort().join('-');
      const pairB = [result.match.teamB[0].id, result.match.teamB[1].id].sort().join('-');
      // 직전 파트너 조합 (p1-p2 / p3-p4)이 반복되지 않아야 함
      expect(pairA).not.toBe('p1-p2');
      expect(pairB).not.toBe('p1-p2');
    }
  });

  it('점수 차이가 동일할 때 최근 같은 상대였던 횟수가 가장 적은 조합을 선택한다', () => {
    // 4명 모두 5.0점
    const waiting: Member[] = [
      createMember('p1', 'M', 'C', { skillScore: 5.0 }),
      createMember('p2', 'M', 'C', { skillScore: 5.0 }),
      createMember('p3', 'M', 'C', { skillScore: 5.0 }),
      createMember('p4', 'M', 'C', { skillScore: 5.0 }),
    ];

    // p1과 p2는 다른 경기에서 서로 상대로 3번 만났음 => p1과 p2를 파트너로 묶는 조합만 상대 중복이 0회!
    const history: MatchRecord[] = [
      createRecord('h1', 'MD', ['p1', 'x1'], ['p2', 'x2']),
      createRecord('h2', 'MD', ['p1', 'x3'], ['p2', 'x4']),
      createRecord('h3', 'MD', ['p1', 'x5'], ['p2', 'x6']),
    ];

    const result = generateBalancedMatch(waiting, 'MD', history, { rng: createSeededRng(11) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const pairA = [result.match.teamA[0].id, result.match.teamA[1].id].sort().join('-');
    const pairB = [result.match.teamB[0].id, result.match.teamB[1].id].sort().join('-');
    expect([pairA, pairB]).toContain('p1-p2');
    expect(result.match.repeatEncounterCount).toBe(0);
  });
});
