/**
 * localStorage 저장 키 네임스페이스
 * v2: 8단계 급수(S-G) 및 확장 실력 점수(1.0-8.5) 스키마 반영
 */
const STORAGE_PREFIX = 'badminton-matcher:v2';

export const STORAGE_KEYS = {
  SETTINGS: `${STORAGE_PREFIX}:settings`,
  MEMBERS: `${STORAGE_PREFIX}:members`,
  COURTS: `${STORAGE_PREFIX}:courts`,
  QUEUED_MATCHES: `${STORAGE_PREFIX}:queued-matches`,
  MATCHES: `${STORAGE_PREFIX}:matches`,
  ACTIVE_TAB: `${STORAGE_PREFIX}:active-tab`,
  WELCOME_DISMISSED: `${STORAGE_PREFIX}:welcome-dismissed`,
} as const;
