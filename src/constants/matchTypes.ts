import type { BalanceLabel, Gender, MatchType, SkillGrade } from '@/types';

export interface MatchTypeTheme {
  type: MatchType;
  label: string;
  shortLabel: string;
  description: string;
  /** 고대비 솔리드 배지 (코트 카드 헤더, 필터 활성 상태) */
  solidClass: string;
  /** 고대비 소프트 배지 (목록, 통계, 범례) */
  softClass: string;
  /** 강조 좌측 바/도트 색상 */
  accentDotClass: string;
  /** 코트 상단 테두리 강조색 */
  borderTopClass: string;
}

/**
 * 종목별 배지 색상 시스템
 * - 남복(MD): 블루 (Blue)
 * - 여복(WD): 핑크/로즈 (Rose)
 * - 혼복(XD): 퍼플/바이올렛 (Violet)
 */
export const MATCH_TYPE_META: Record<MatchType, MatchTypeTheme> = {
  MD: {
    type: 'MD',
    label: '남복',
    shortLabel: '남',
    description: '남자 복식 (남 4명)',
    solidClass: 'bg-blue-600 text-white border-blue-700',
    softClass: 'bg-blue-100 text-blue-900 border-blue-300',
    accentDotClass: 'bg-blue-600',
    borderTopClass: 'border-t-blue-600',
  },
  WD: {
    type: 'WD',
    label: '여복',
    shortLabel: '여',
    description: '여자 복식 (여 4명)',
    solidClass: 'bg-rose-600 text-white border-rose-700',
    softClass: 'bg-rose-100 text-rose-900 border-rose-300',
    accentDotClass: 'bg-rose-600',
    borderTopClass: 'border-t-rose-600',
  },
  XD: {
    type: 'XD',
    label: '혼복',
    shortLabel: '혼',
    description: '혼합 복식 (남 2명 + 여 2명)',
    solidClass: 'bg-violet-600 text-white border-violet-700',
    softClass: 'bg-violet-100 text-violet-900 border-violet-300',
    accentDotClass: 'bg-violet-600',
    borderTopClass: 'border-t-violet-600',
  },
};

export const MATCH_TYPE_ORDER: readonly MatchType[] = ['MD', 'WD', 'XD'] as const;

export const SKILL_SCORE_MIN = 0.5;
export const SKILL_SCORE_MAX = 9.5;
export const SKILL_SCORE_STEP = 0.5;

export interface SkillGradeMeta {
  /** 화면 배지용 간결 라벨 */
  label: string;
  /** 폼/툴팁용 상세 설명 */
  fullLabel: string;
  /** 기본 실력 점수 (0.5 단위 미세조정 기준값) */
  score: number;
  badgeClass: string;
}

/**
 * 8단계 급수 및 실력 점수 배분
 * - G(입문)=1.0, F(왕초심)=2.0, E(초심)=3.0, D=4.0, C=5.0, B=6.0, A=7.0
 * - S(선수 출신)=8.5 (일반 동호인 A조와 선출 간 체감 실력 격차를 반영해 +1.5 부여)
 */
export const SKILL_GRADE_META: Record<SkillGrade, SkillGradeMeta> = {
  S: {
    label: 'S(선출)',
    fullLabel: 'S · 선수 출신',
    score: 8.5,
    badgeClass: 'bg-arena-ink text-volt border-arena-ink',
  },
  A: {
    label: 'A조',
    fullLabel: 'A조',
    score: 7.0,
    badgeClass: 'bg-arena-panel text-teal-300 border-arena-line',
  },
  B: {
    label: 'B조',
    fullLabel: 'B조',
    score: 6.0,
    badgeClass: 'bg-court text-white border-court-strong',
  },
  C: {
    label: 'C조',
    fullLabel: 'C조',
    score: 5.0,
    badgeClass: 'bg-court-soft text-court-strong border-teal-300',
  },
  D: {
    label: 'D조',
    fullLabel: 'D조',
    score: 4.0,
    badgeClass: 'bg-slate-200/90 text-arena-ink border-slate-300',
  },
  E: {
    label: 'E(초심)',
    fullLabel: 'E · 초심',
    score: 3.0,
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  F: {
    label: 'F(왕초심)',
    fullLabel: 'F · 왕초심',
    score: 2.0,
    badgeClass: 'bg-slate-50 text-slate-600 border-slate-200',
  },
  G: {
    label: 'G(입문)',
    fullLabel: 'G · 입문',
    score: 1.0,
    badgeClass: 'bg-white text-slate-500 border-slate-300 border-dashed',
  },
};

export const SKILL_GRADE_ORDER: readonly SkillGrade[] = [
  'S',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
] as const;

export function getDefaultSkillScore(grade: SkillGrade): number {
  return SKILL_GRADE_META[grade].score;
}

export function normalizeSkillScore(score: number): number {
  const clamped = Math.max(SKILL_SCORE_MIN, Math.min(SKILL_SCORE_MAX, score));
  return Math.round(clamped * 2) / 2;
}

export function formatSkillScore(score: number): string {
  return Number.isInteger(score) ? `${score.toFixed(1)}` : `${score}`;
}

export const BALANCE_LABEL_META: Record<BalanceLabel, { badgeClass: string }> = {
  최적: {
    badgeClass: 'bg-court-soft text-court-strong border-teal-300',
  },
  무난: {
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
  },
  차이큼: {
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
  },
};

export const GENDER_META: Record<Gender, { label: string; short: string; badgeClass: string }> = {
  M: {
    label: '남성',
    short: '남',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  F: {
    label: '여성',
    short: '여',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};
