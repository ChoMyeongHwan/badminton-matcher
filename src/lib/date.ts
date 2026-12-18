/**
 * 체육관 현장에서 빠르게 인지할 수 있는 간결한 한국어 시간 포맷 유틸리티
 */

export function formatTimeHHMM(timestamp: number): string {
  const date = new Date(timestamp);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatElapsedMinutes(startedAt: number, now = Date.now()): string {
  const diffMinutes = Math.max(0, Math.floor((now - startedAt) / 60000));
  if (diffMinutes === 0) {
    return '방금 시작';
  }
  return `${diffMinutes}분 경과`;
}

/** 실시간 코트 경과 타이머 (MM:SS 또는 H:MM:SS) */
export function formatElapsedTimer(startedAt: number, now = Date.now()): string {
  const totalSeconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatWaitDuration(lastPlayedAt: number | null, now = Date.now()): string {
  if (lastPlayedAt === null) {
    return '첫 경기 대기';
  }
  const diffMinutes = Math.max(0, Math.floor((now - lastPlayedAt) / 60000));
  if (diffMinutes < 1) {
    return '방금 종료';
  }
  return `${diffMinutes}분 대기`;
}

export function formatTodayKoreanDate(date = new Date()): string {
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(date);
}
