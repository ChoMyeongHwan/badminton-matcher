import type {
  BalanceLabel,
  GeneratedMatch,
  MatchGenerationResult,
  MatchingStrategy,
  MatchRecord,
  MatchType,
  Member,
  RequestedMatchType,
} from '@/types';

export interface MatchEngineOptions {
  /** 동률 시 무작위성을 주입할 난수 생성기 (테스트용 결정론 주입 가능, 기본 Math.random) */
  rng?: () => number;
  /** 최근 파트너/상대 중복 횟수 집계에 참조할 최근 경기 수 (기본 20) */
  recentHistoryLimit?: number;
  /** AUTO 종목 선택 시 모임 운영 전략 가중치 (기본 'balanced') */
  strategy?: MatchingStrategy;
  /** 직전 파트너/상대 중복 회피 적용 여부 (기본 true) */
  avoidRecentEncounters?: boolean;
  /** 팀 합산 점수 차이 허용치 (초과 시 '차이큼', 기본 1.5) */
  maxAllowedScoreDiff?: number;
}

interface EncounterCounts {
  partnerCounts: Map<string, number>;
  opponentCounts: Map<string, number>;
}

const DEFAULT_RECENT_HISTORY_LIMIT = 20;

const TARGET_MALE_RATIO: Record<MatchType, number> = {
  MD: 1.0,
  XD: 0.5,
  WD: 0.0,
};

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

function makePairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

/**
 * 4명의 성별 구성을 기반으로 종목(남복/여복/혼복)을 판별합니다.
 * 탭-투-스왑으로 선수가 교체되었을 때 종목 자동 재계산에도 사용됩니다.
 */
export function determineMatchType(players: readonly Member[]): MatchType {
  if (players.length === 0) {
    return 'XD';
  }
  const maleCount = players.filter((player) => player.gender === 'M').length;
  if (maleCount === players.length) {
    return 'MD';
  }
  if (maleCount === 0) {
    return 'WD';
  }
  return 'XD';
}

export interface TeamBalanceEvaluation {
  teamAScore: number;
  teamBScore: number;
  teamAAvg: number;
  teamBAvg: number;
  scoreDiff: number;
  balanceLabel: BalanceLabel;
}

/**
 * 팀A / 팀B의 합산 점수·평균 점수·점수 차·밸런스 라벨을 실시간 계산합니다.
 */
export function evaluateTeamBalance(
  teamA: readonly Member[],
  teamB: readonly Member[],
  maxAllowedScoreDiff = 1.5,
): TeamBalanceEvaluation {
  const teamAScore = roundToTenth(teamA.reduce((sum, player) => sum + player.skillScore, 0));
  const teamBScore = roundToTenth(teamB.reduce((sum, player) => sum + player.skillScore, 0));
  const teamAAvg = teamA.length > 0 ? roundToTenth(teamAScore / teamA.length) : 0;
  const teamBAvg = teamB.length > 0 ? roundToTenth(teamBScore / teamB.length) : 0;
  const scoreDiff = roundToTenth(Math.abs(teamAScore - teamBScore));

  return {
    teamAScore,
    teamBScore,
    teamAAvg,
    teamBAvg,
    scoreDiff,
    balanceLabel: classifyBalanceLabel(scoreDiff, maxAllowedScoreDiff),
  };
}

/**
 * 팀 합산 점수 차이에 따른 밸런스 라벨 판정
 * - 0.5 이하: '최적'
 * - 허용치(기본 1.5) 이하: '무난'
 * - 허용치 초과: '차이큼'
 */
export function classifyBalanceLabel(
  scoreDiff: number,
  maxAllowedScoreDiff = 1.5,
): BalanceLabel {
  const normalized = roundToTenth(Math.abs(scoreDiff));
  const tolerance = Math.max(0.5, roundToTenth(maxAllowedScoreDiff));
  if (normalized <= 0.5) {
    return '최적';
  }
  if (normalized <= tolerance) {
    return '무난';
  }
  return '차이큼';
}

/**
 * UI 대기열 표시용 결정론적 정렬
 * 1순위: gamesPlayed 오름차순
 * 2순위: lastPlayedAt 오래된 순 (미출전 null 최우선)
 * 3순위: createdAt 오름차순
 */
export function sortWaitingMembers(members: readonly Member[]): Member[] {
  return [...members].sort((a, b) => {
    if (a.gamesPlayed !== b.gamesPlayed) {
      return a.gamesPlayed - b.gamesPlayed;
    }
    if (a.lastPlayedAt === null && b.lastPlayedAt !== null) {
      return -1;
    }
    if (a.lastPlayedAt !== null && b.lastPlayedAt === null) {
      return 1;
    }
    if (a.lastPlayedAt !== null && b.lastPlayedAt !== null && a.lastPlayedAt !== b.lastPlayedAt) {
      return a.lastPlayedAt - b.lastPlayedAt;
    }
    return a.createdAt - b.createdAt;
  });
}

/**
 * 선수 선정 우선순위 정렬 (동률 시 약간의 랜덤성 부여)
 * - 1순위: gamesPlayed가 가장 적은 선수
 * - 2순위: lastPlayedAt이 가장 오래된 선수 (아직 안 뛴 null 선수 최우선)
 * - 동률 시 rng() 기반 무작위 타이브레이크
 */
export function rankWaitingPlayers(
  members: readonly Member[],
  rng: () => number = Math.random,
): Member[] {
  const decorated = members.map((member) => ({
    member,
    tieBreaker: rng(),
  }));

  decorated.sort((a, b) => {
    if (a.member.gamesPlayed !== b.member.gamesPlayed) {
      return a.member.gamesPlayed - b.member.gamesPlayed;
    }
    if (a.member.lastPlayedAt === null && b.member.lastPlayedAt !== null) {
      return -1;
    }
    if (a.member.lastPlayedAt !== null && b.member.lastPlayedAt === null) {
      return 1;
    }
    if (
      a.member.lastPlayedAt !== null &&
      b.member.lastPlayedAt !== null &&
      a.member.lastPlayedAt !== b.member.lastPlayedAt
    ) {
      return a.member.lastPlayedAt - b.member.lastPlayedAt;
    }
    return a.tieBreaker - b.tieBreaker;
  });

  return decorated.map((item) => item.member);
}

/**
 * 최근 경기 이력에서 선수 쌍별 같은 파트너 / 같은 상대 횟수를 집계합니다.
 */
function buildEncounterCounts(
  matchHistory: readonly MatchRecord[],
  recentHistoryLimit: number,
): EncounterCounts {
  const partnerCounts = new Map<string, number>();
  const opponentCounts = new Map<string, number>();

  const windowSize = Math.min(matchHistory.length, Math.max(0, recentHistoryLimit));

  for (let index = 0; index < windowSize; index += 1) {
    const record = matchHistory[index];
    const [a0, a1] = record.teamA;
    const [b0, b1] = record.teamB;

    const partnerKeyA = makePairKey(a0, a1);
    const partnerKeyB = makePairKey(b0, b1);
    partnerCounts.set(partnerKeyA, (partnerCounts.get(partnerKeyA) ?? 0) + 1);
    partnerCounts.set(partnerKeyB, (partnerCounts.get(partnerKeyB) ?? 0) + 1);

    const crossPairs: Array<[string, string]> = [
      [a0, b0],
      [a0, b1],
      [a1, b0],
      [a1, b1],
    ];
    for (const [p1, p2] of crossPairs) {
      const opponentKey = makePairKey(p1, p2);
      opponentCounts.set(opponentKey, (opponentCounts.get(opponentKey) ?? 0) + 1);
    }
  }

  return { partnerCounts, opponentCounts };
}

function selectFourForMatchType(
  rankedMales: readonly Member[],
  rankedFemales: readonly Member[],
  matchType: MatchType,
): { ok: true; players: [Member, Member, Member, Member] } | { ok: false; reason: string } {
  if (matchType === 'MD') {
    if (rankedMales.length < 4) {
      const shortage = 4 - rankedMales.length;
      return {
        ok: false,
        reason: `남복 생성에 남자 대기 인원이 ${shortage}명 부족합니다.`,
      };
    }
    return {
      ok: true,
      players: [rankedMales[0], rankedMales[1], rankedMales[2], rankedMales[3]],
    };
  }

  if (matchType === 'WD') {
    if (rankedFemales.length < 4) {
      const shortage = 4 - rankedFemales.length;
      return {
        ok: false,
        reason: `여복 생성에 여자 대기 인원이 ${shortage}명 부족합니다.`,
      };
    }
    return {
      ok: true,
      players: [rankedFemales[0], rankedFemales[1], rankedFemales[2], rankedFemales[3]],
    };
  }

  // XD: 반드시 남자 2명 + 여자 2명
  const maleShortage = Math.max(0, 2 - rankedMales.length);
  const femaleShortage = Math.max(0, 2 - rankedFemales.length);
  if (maleShortage > 0 && femaleShortage > 0) {
    return {
      ok: false,
      reason: `혼복 생성에 남자 대기 인원 ${maleShortage}명, 여자 대기 인원 ${femaleShortage}명이 부족합니다.`,
    };
  }
  if (maleShortage > 0) {
    return {
      ok: false,
      reason: `혼복 생성에 남자 대기 인원이 ${maleShortage}명 부족합니다.`,
    };
  }
  if (femaleShortage > 0) {
    return {
      ok: false,
      reason: `혼복 생성에 여자 대기 인원이 ${femaleShortage}명 부족합니다.`,
    };
  }

  return {
    ok: true,
    players: [rankedMales[0], rankedMales[1], rankedFemales[0], rankedFemales[1]],
  };
}

/**
 * AUTO 모드에서 대기 중인 남녀 비율과 우선순위(게임 수), 최근 종목 분포를 종합해 가장 자연스러운 종목을 선택합니다.
 */
function resolveAutoMatchType(
  rankedMales: readonly Member[],
  rankedFemales: readonly Member[],
  matchHistory: readonly MatchRecord[],
  strategy: MatchingStrategy,
): { ok: true; matchType: MatchType } | { ok: false; reason: string } {
  const totalCount = rankedMales.length + rankedFemales.length;

  const feasibleTypes: MatchType[] = [];
  if (rankedMales.length >= 4) {
    feasibleTypes.push('MD');
  }
  if (rankedFemales.length >= 4) {
    feasibleTypes.push('WD');
  }
  if (rankedMales.length >= 2 && rankedFemales.length >= 2) {
    feasibleTypes.push('XD');
  }

  if (feasibleTypes.length === 0) {
    if (totalCount < 4) {
      const shortage = 4 - totalCount;
      return {
        ok: false,
        reason: `경기 생성에 대기 인원이 ${shortage}명 부족합니다. (최소 4명 필요)`,
      };
    }
    if (rankedMales.length === 3 && rankedFemales.length === 1) {
      return {
        ok: false,
        reason:
          '현재 대기 인원(남 3명 / 여 1명)으로는 남복(남 1명 부족)이나 혼복(여 1명 부족)을 구성할 수 없습니다.',
      };
    }
    return {
      ok: false,
      reason:
        '현재 대기 인원(남 1명 / 여 3명)으로는 여복(여 1명 부족)이나 혼복(남 1명 부족)을 구성할 수 없습니다.',
    };
  }

  if (feasibleTypes.length === 1) {
    return { ok: true, matchType: feasibleTypes[0] };
  }

  const maleRatio = rankedMales.length / totalCount;
  const recentWindow = matchHistory.slice(0, 4);

  let bestType = feasibleTypes[0];
  let bestCost = Number.POSITIVE_INFINITY;

  for (const candidateType of feasibleTypes) {
    const selection = selectFourForMatchType(rankedMales, rankedFemales, candidateType);
    if (!selection.ok) {
      continue;
    }

    const avgGamesPlayed =
      selection.players.reduce((sum, player) => sum + player.gamesPlayed, 0) / 4;
    const ratioDistance = Math.abs(TARGET_MALE_RATIO[candidateType] - maleRatio);
    const recentSameTypeCount = recentWindow.filter(
      (record) => record.matchType === candidateType,
    ).length;

    let cost: number;
    if (strategy === 'same-gender-first') {
      const mixedPenalty = candidateType === 'XD' ? 4.5 : 0;
      cost = avgGamesPlayed * 6 + ratioDistance * 4 + mixedPenalty + recentSameTypeCount * 0.4;
    } else if (strategy === 'fairness-first') {
      cost = avgGamesPlayed * 18 + ratioDistance * 2 + recentSameTypeCount * 0.3;
    } else {
      // balanced: 게임 수 공정성 + 남녀 대기 비율 자연스러움 + 최근 종목 다양성
      cost = avgGamesPlayed * 10 + ratioDistance * 6 + recentSameTypeCount * 0.4;
    }

    if (cost < bestCost) {
      bestCost = cost;
      bestType = candidateType;
    }
  }

  return { ok: true, matchType: bestType };
}

/**
 * 선정된 4명으로 가능한 팀 조합 중:
 * 1. |TeamA 합산점수 - TeamB 합산점수| 최소 (XD는 반드시 남+여 vs 남+여)
 * 2. 점수 차이 동률 시 최근 경기에서 같은 파트너였거나 같은 상대였던 횟수 최소
 * 기준 최적 조합을 반환합니다.
 */
function optimizeTeamAssignment(
  players: [Member, Member, Member, Member],
  matchType: MatchType,
  encounters: EncounterCounts,
  avoidRecentEncounters: boolean,
  maxAllowedScoreDiff: number,
  rng: () => number,
): GeneratedMatch {
  let partitions: Array<[[Member, Member], [Member, Member]]>;

  if (matchType === 'XD') {
    const males = players.filter((player) => player.gender === 'M');
    const females = players.filter((player) => player.gender === 'F');
    // XD는 반드시 남+여 vs 남+여 조합만 후보로 구성
    partitions = [
      [
        [males[0], females[0]],
        [males[1], females[1]],
      ],
      [
        [males[0], females[1]],
        [males[1], females[0]],
      ],
    ];
  } else {
    const [p0, p1, p2, p3] = players;
    partitions = [
      [
        [p0, p1],
        [p2, p3],
      ],
      [
        [p0, p2],
        [p1, p3],
      ],
      [
        [p0, p3],
        [p1, p2],
      ],
    ];
  }

  const evaluated = partitions.map(([teamA, teamB]) => {
    const teamAScore = roundToTenth(teamA[0].skillScore + teamA[1].skillScore);
    const teamBScore = roundToTenth(teamB[0].skillScore + teamB[1].skillScore);
    const scoreDiff = roundToTenth(Math.abs(teamAScore - teamBScore));

    const partnerRepeats =
      (encounters.partnerCounts.get(makePairKey(teamA[0].id, teamA[1].id)) ?? 0) +
      (encounters.partnerCounts.get(makePairKey(teamB[0].id, teamB[1].id)) ?? 0);

    const opponentRepeats =
      (encounters.opponentCounts.get(makePairKey(teamA[0].id, teamB[0].id)) ?? 0) +
      (encounters.opponentCounts.get(makePairKey(teamA[0].id, teamB[1].id)) ?? 0) +
      (encounters.opponentCounts.get(makePairKey(teamA[1].id, teamB[0].id)) ?? 0) +
      (encounters.opponentCounts.get(makePairKey(teamA[1].id, teamB[1].id)) ?? 0);

    const repeatEncounterCount = partnerRepeats + opponentRepeats;

    return {
      teamA,
      teamB,
      teamAScore,
      teamBScore,
      scoreDiff,
      partnerRepeats,
      repeatEncounterCount,
      tieBreaker: rng(),
    };
  });

  evaluated.sort((a, b) => {
    // 1순위: 팀 합산 점수 차이 최소화
    if (a.scoreDiff !== b.scoreDiff) {
      return a.scoreDiff - b.scoreDiff;
    }
    // 2순위: 최근 경기에서 같은 파트너였거나 상대였던 횟수 최소화
    if (avoidRecentEncounters && a.repeatEncounterCount !== b.repeatEncounterCount) {
      return a.repeatEncounterCount - b.repeatEncounterCount;
    }
    // 3순위: 동일 총 조우 횟수라면 같은 파트너 반복을 우선 회피
    if (avoidRecentEncounters && a.partnerRepeats !== b.partnerRepeats) {
      return a.partnerRepeats - b.partnerRepeats;
    }
    // 4순위: 완전 동률 시 랜덤 타이브레이크
    return a.tieBreaker - b.tieBreaker;
  });

  const winner = evaluated[0];
  return {
    teamA: winner.teamA,
    teamB: winner.teamB,
    matchType,
    teamAScore: winner.teamAScore,
    teamBScore: winner.teamBScore,
    scoreDiff: winner.scoreDiff,
    balanceLabel: classifyBalanceLabel(winner.scoreDiff, maxAllowedScoreDiff),
    repeatEncounterCount: winner.repeatEncounterCount,
  };
}

/**
 * 핵심 밸런스 매칭 엔진 (UI 독립 순수 함수)
 *
 * @param waitingMembers 출석 중이며 경기 중·휴식 중이 아닌 대기 선수 목록
 * @param requestedType 요청 경기 유형 ('MD' | 'WD' | 'XD' | 'AUTO')
 * @param matchHistory 이전 경기 이력 목록 (최신 경기가 앞쪽에 위치)
 * @param options 난수 생성기, 최근 이력 범위, 매칭 전략 옵션
 */
export function generateBalancedMatch(
  waitingMembers: readonly Member[],
  requestedType: RequestedMatchType = 'AUTO',
  matchHistory: readonly MatchRecord[] = [],
  options: MatchEngineOptions = {},
): MatchGenerationResult {
  const rng = options.rng ?? Math.random;
  const recentHistoryLimit = options.recentHistoryLimit ?? DEFAULT_RECENT_HISTORY_LIMIT;
  const strategy = options.strategy ?? 'balanced';
  const avoidRecentEncounters = options.avoidRecentEncounters ?? true;
  const maxAllowedScoreDiff = options.maxAllowedScoreDiff ?? 1.5;

  // 출석 중이며 휴식 중이 아닌 선수만 안전하게 추출
  const eligibleMembers = waitingMembers.filter(
    (member) => member.isAttending && !member.isResting,
  );

  const rankedAll = rankWaitingPlayers(eligibleMembers, rng);
  const rankedMales = rankedAll.filter((member) => member.gender === 'M');
  const rankedFemales = rankedAll.filter((member) => member.gender === 'F');

  let resolvedType: MatchType;
  if (requestedType === 'AUTO') {
    const autoResult = resolveAutoMatchType(rankedMales, rankedFemales, matchHistory, strategy);
    if (!autoResult.ok) {
      return autoResult;
    }
    resolvedType = autoResult.matchType;
  } else {
    resolvedType = requestedType;
  }

  const selection = selectFourForMatchType(rankedMales, rankedFemales, resolvedType);
  if (!selection.ok) {
    return selection;
  }

  const encounters = buildEncounterCounts(matchHistory, recentHistoryLimit);
  const generatedMatch = optimizeTeamAssignment(
    selection.players,
    resolvedType,
    encounters,
    avoidRecentEncounters,
    maxAllowedScoreDiff,
    rng,
  );

  return {
    ok: true,
    match: generatedMatch,
  };
}
