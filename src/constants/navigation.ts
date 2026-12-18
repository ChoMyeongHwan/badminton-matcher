import type { NavTabId } from '@/types';

export interface NavItemConfig {
  id: NavTabId;
  label: string;
  shortLabel: string;
  description: string;
}

/** 4개 메인 탭 (모바일 하단 네비게이션 및 데스크톱 사이드바 공용) */
export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'courts',
    label: '코트 매칭',
    shortLabel: '코트 매칭',
    description: '실시간 코트 배정, 다음 예정 경기 및 대기 선수 관리',
  },
  {
    id: 'members',
    label: '출석/회원',
    shortLabel: '출석/회원',
    description: '오늘 출석 체크 및 회원 명단 관리',
  },
  {
    id: 'history',
    label: '경기 기록',
    shortLabel: '경기 기록',
    description: '경기 결과, 회원별 경기 수 통계 및 카톡 공유',
  },
  {
    id: 'settings',
    label: '설정',
    shortLabel: '설정',
    description: '코트 수, 매칭 방식 및 명단 파일 백업',
  },
] as const;
