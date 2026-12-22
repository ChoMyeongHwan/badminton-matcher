/**
 * 배드민턴 모임 매칭 앱의 핵심 도메인 타입 정의
 * 단일 모임(운영진 즉시 사용) 기준이며, 추후 멀티 세션/랭킹/통계 확장을 고려해 설계되었습니다.
 */

export type Gender = 'M' | 'F';

/**
 * 한국 배드민턴 동호인 확장 급수 (8단계)
 * S(선수 출신), A, B, C, D, E(초심), F(왕초심), G(입문)
 */
export type SkillGrade = 'S' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

/** 종목 구분: 남복(MD), 여복(WD), 혼복(XD) */
export type MatchType = 'MD' | 'WD' | 'XD';

/** 매칭 요청 유형 (자동 선택 포함) */
export type RequestedMatchType = MatchType | 'AUTO';

/** 팀 밸런스 등급 라벨 */
export type BalanceLabel = '최적' | '무난' | '차이큼';

/** 주요 내비게이션 탭 식별자 */
export type NavTabId = 'courts' | 'members' | 'history' | 'settings';

/** 2인 복식 팀 (회원 ID 튜플) */
export type TeamPair = [string, string];

/** 회원 도메인 모델 */
export interface Member {
  id: string;
  name: string;
  gender: Gender;
  grade: SkillGrade;
  /** 실력 점수 (기본값 S=8.5, A=7, B=6, C=5, D=4, E=3, F=2, G=1이며 0.5 단위 미세조정 가능) */
  skillScore: number;
  /** 오늘 모임 출석 여부 */
  isAttending: boolean;
  /** 출석 중 잠시 휴식(매칭 제외) 여부 */
  isResting: boolean;
  /** 오늘 진행한 게임 수 */
  gamesPlayed: number;
  /** 마지막 경기 종료 시각 (epoch ms) */
  lastPlayedAt: number | null;
  /** 선택 메모 (예: 게스트, 신규 등) */
  memo?: string;
  createdAt: number;
}

/** 회원 등록/수정 폼 입력값 */
export interface MemberFormInput {
  name: string;
  gender: Gender;
  grade: SkillGrade;
  skillScore: number;
  memo?: string;
  /** 신규 등록 시 오늘 바로 출석 처리할지 여부 (기본값 false) */
  isAttending?: boolean;
}

/** 경기 스코어 (선택 입력) */
export interface MatchScore {
  teamA: number;
  teamB: number;
}

/** 코트 현재 상태 */
export type CourtStatus = 'idle' | 'playing';

/** 코트에서 현재 진행 중인 경기 */
export interface CourtMatch {
  id: string;
  matchType: MatchType;
  teamA: TeamPair;
  teamB: TeamPair;
  scoreDiff?: number;
  balanceLabel?: BalanceLabel;
  startedAt: number;
}

/** 코트가 모두 사용 중일 때 대기열에 쌓이는 '다음 대기 경기' */
export interface QueuedMatch {
  id: string;
  matchType: MatchType;
  teamA: TeamPair;
  teamB: TeamPair;
  scoreDiff: number;
  balanceLabel: BalanceLabel;
  createdAt: number;
}

/** 탭-투-스왑(Tap-to-Swap) 대상 슬롯 식별자 */
export type SwapSlot =
  | {
      source: 'court';
      courtId: string;
      team: 'teamA' | 'teamB';
      slotIndex: 0 | 1;
      memberId: string;
    }
  | {
      source: 'queue';
      queueMatchId: string;
      team: 'teamA' | 'teamB';
      slotIndex: 0 | 1;
      memberId: string;
    }
  | {
      source: 'waiting';
      memberId: string;
    };

/** 코트 도메인 모델 */
export interface Court {
  id: string;
  number: number;
  label: string;
  status: CourtStatus;
  currentMatch: CourtMatch | null;
}

/** 경기 승자 (선택 기록) */
export type MatchWinner = 'A' | 'B';

/** 완료된 경기 기록 */
export interface MatchRecord {
  id: string;
  courtNumber: number;
  courtLabel: string;
  matchType: MatchType;
  teamA: TeamPair;
  teamB: TeamPair;
  /** 회원 정보가 추후 변경/삭제되어도 기록 가독성을 유지하기 위한 이름 스냅샷 */
  teamANames: [string, string];
  teamBNames: [string, string];
  score?: MatchScore;
  /** 선택적 승패 기록 ('A' = A승, 'B' = B승) */
  winner?: MatchWinner;
  startedAt: number;
  endedAt: number;
  durationMinutes: number;
}

/** 자동 매칭 전략 */
export type MatchingStrategy = 'balanced' | 'fairness-first' | 'same-gender-first';

/** 연속 출전 및 파트너/상대 중복 방지 강도 */
export type RepeatAvoidanceStrength = 'off' | 'normal' | 'strong';

/** 모임 운영 설정 */
export interface ClubSettings {
  clubName: string;
  /** 운영 코트 수 (1-6, 기본 2코트) */
  courtCount: number;
  /** 기본 경기 목표 점수 (예: 25점) */
  defaultTargetScore: number;
  /** 자동 매칭 우선 전략 */
  matchingStrategy: MatchingStrategy;
  /** 직전 파트너 중복 배정 회피 (하위 호환용, repeatAvoidanceStrength와 동기화) */
  avoidRecentPartners: boolean;
  /** 연속 출전/중복 조우 방지 강도 ('off' | 'normal' | 'strong') */
  repeatAvoidanceStrength: RepeatAvoidanceStrength;
  /** 팀 합산 급수(점수) 차이 허용치 (초과 시 '차이큼' 경고 표시, 기본 1.5점) */
  maxAllowedScoreDiff: number;
  /** 코트 카드에 급수 배지 표시 여부 */
  showGradeOnCourt: boolean;
}

/** JSON 내보내기/가져오기 백업 페이로드 */
export interface ClubBackupPayload {
  version: 1 | 2;
  exportedAt: string;
  settings: ClubSettings;
  members: Member[];
  courts: Court[];
  queuedMatches?: QueuedMatch[];
  matches: MatchRecord[];
}

/** 순수 매칭 엔진이 생성한 매치 결과 객체 */
export interface GeneratedMatch {
  teamA: [Member, Member];
  teamB: [Member, Member];
  matchType: MatchType;
  teamAScore: number;
  teamBScore: number;
  scoreDiff: number;
  balanceLabel: BalanceLabel;
  repeatEncounterCount: number;
}

/** 순수 매칭 엔진 반환값 */
export type MatchGenerationResult =
  | {
      ok: true;
      match: GeneratedMatch;
    }
  | {
      ok: false;
      reason: string;
    };
