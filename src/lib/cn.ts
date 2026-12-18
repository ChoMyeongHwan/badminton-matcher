/**
 * 가벼운 조건부 클래스 결합 헬퍼
 * 외부 패키지 의존성 없이 Tailwind 클래스 조건 조합을 깔끔하게 처리합니다.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
