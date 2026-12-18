import type { ClubSettings, Court, MatchRecord, Member } from '@/types';

export const MIN_COURT_COUNT = 1;
export const MAX_COURT_COUNT = 6;

export const DEFAULT_CLUB_SETTINGS: ClubSettings = {
  clubName: '우리 배드민턴 모임',
  courtCount: 2,
  defaultTargetScore: 25,
  matchingStrategy: 'balanced',
  avoidRecentPartners: true,
  repeatAvoidanceStrength: 'normal',
  maxAllowedScoreDiff: 1.5,
  showGradeOnCourt: true,
};

export function createCourtsByCount(count: number): Court[] {
  const safeCount = Math.max(MIN_COURT_COUNT, Math.min(MAX_COURT_COUNT, Math.floor(count)));
  return Array.from({ length: safeCount }, (_, index) => {
    const number = index + 1;
    return {
      id: `court-${number}`,
      number,
      label: `${number}번 코트`,
      status: 'idle',
      currentMatch: null,
    };
  });
}

/**
 * 테스트용 샘플 회원 16명 (남 10명, 여 6명, S-G 8개 급수 골고루 분포 + 0.5 단위 미세조정 포함)
 */
export function createSampleMembers16(now = Date.now()): Member[] {
  const minute = 60 * 1000;
  return [
    // 남성 10명 (S 1, A 1, B 2, C 2, D 1, E 1, F 1, G 1)
    {
      id: 'm-1',
      name: '김민수',
      gender: 'M',
      grade: 'S',
      skillScore: 8.5,
      isAttending: true,
      isResting: false,
      gamesPlayed: 1,
      lastPlayedAt: now - 18 * minute,
      memo: '선출',
      createdAt: now - 100 * minute,
    },
    {
      id: 'm-2',
      name: '박지훈',
      gender: 'M',
      grade: 'A',
      skillScore: 7.0,
      isAttending: true,
      isResting: false,
      gamesPlayed: 1,
      lastPlayedAt: now - 18 * minute,
      createdAt: now - 99 * minute,
    },
    {
      id: 'm-3',
      name: '이도현',
      gender: 'M',
      grade: 'B',
      skillScore: 6.5,
      isAttending: true,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      createdAt: now - 98 * minute,
    },
    {
      id: 'm-4',
      name: '서동현',
      gender: 'M',
      grade: 'B',
      skillScore: 6.0,
      isAttending: true,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      createdAt: now - 97 * minute,
    },
    {
      id: 'm-5',
      name: '최준영',
      gender: 'M',
      grade: 'C',
      skillScore: 5.0,
      isAttending: true,
      isResting: false,
      gamesPlayed: 1,
      lastPlayedAt: now - 12 * minute,
      createdAt: now - 96 * minute,
    },
    {
      id: 'm-6',
      name: '정우성',
      gender: 'M',
      grade: 'C',
      skillScore: 4.5,
      isAttending: true,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      createdAt: now - 95 * minute,
    },
    {
      id: 'm-7',
      name: '한승우',
      gender: 'M',
      grade: 'D',
      skillScore: 4.0,
      isAttending: true,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      createdAt: now - 94 * minute,
    },
    {
      id: 'm-8',
      name: '강태양',
      gender: 'M',
      grade: 'E',
      skillScore: 3.0,
      isAttending: true,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      createdAt: now - 93 * minute,
    },
    {
      id: 'm-9',
      name: '윤재현',
      gender: 'M',
      grade: 'F',
      skillScore: 2.0,
      isAttending: false,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      createdAt: now - 92 * minute,
    },
    {
      id: 'm-10',
      name: '조민재',
      gender: 'M',
      grade: 'G',
      skillScore: 1.0,
      isAttending: false,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      memo: '신규',
      createdAt: now - 91 * minute,
    },
    // 여성 6명 (A 1, B 1, C 1, D 1, E 1, F 1)
    {
      id: 'm-11',
      name: '윤서연',
      gender: 'F',
      grade: 'A',
      skillScore: 7.0,
      isAttending: true,
      isResting: false,
      gamesPlayed: 1,
      lastPlayedAt: now - 15 * minute,
      createdAt: now - 90 * minute,
    },
    {
      id: 'm-12',
      name: '한지민',
      gender: 'F',
      grade: 'B',
      skillScore: 6.0,
      isAttending: true,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      createdAt: now - 89 * minute,
    },
    {
      id: 'm-13',
      name: '송하늘',
      gender: 'F',
      grade: 'C',
      skillScore: 5.5,
      isAttending: true,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      createdAt: now - 88 * minute,
    },
    {
      id: 'm-14',
      name: '오수빈',
      gender: 'F',
      grade: 'D',
      skillScore: 4.0,
      isAttending: true,
      isResting: false,
      gamesPlayed: 1,
      lastPlayedAt: now - 10 * minute,
      createdAt: now - 87 * minute,
    },
    {
      id: 'm-15',
      name: '장예진',
      gender: 'F',
      grade: 'E',
      skillScore: 3.0,
      isAttending: true,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      createdAt: now - 86 * minute,
    },
    {
      id: 'm-16',
      name: '임채원',
      gender: 'F',
      grade: 'F',
      skillScore: 2.0,
      isAttending: false,
      isResting: false,
      gamesPlayed: 0,
      lastPlayedAt: null,
      memo: '게스트',
      createdAt: now - 85 * minute,
    },
  ];
}

/**
 * 첫 방문 시 빈 모임으로 깔끔하게 시작합니다.
 * 체험이 필요하면 상단 안내 배너나 설정 탭의 '샘플 16명 넣기'로 즉시 채울 수 있습니다.
 */
export function createInitialMembers(): Member[] {
  return [];
}

export function createInitialCourts(): Court[] {
  return createCourtsByCount(DEFAULT_CLUB_SETTINGS.courtCount);
}

export function createInitialMatches(): MatchRecord[] {
  return [];
}
