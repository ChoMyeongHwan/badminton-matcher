import type { Member } from '@/types';

export interface AmbiguousNameGroup {
  queryName: string;
  candidates: Member[];
}

export interface QuickAttendanceClassification {
  /** 유일하게 일치하는 기존 등록 회원 (자동 출석 대상) */
  matchedMembers: Member[];
  /** 동일한 이름이 2명 이상 등록된 동명이인 그룹 (개별 선택 필요) */
  ambiguousGroups: AmbiguousNameGroup[];
  /** 기존 명단에 없는 신규 이름 목록 */
  unregisteredNames: string[];
}

export interface BulkAttendanceUpdateResult {
  nextMembers: Member[];
  changedCount: number;
  skippedBusyCount: number;
}

/**
 * 구글 스프레드시트 열/행 복사 또는 쉼표·줄바꿈 구분 명단을 중복 없는 이름 배열로 파싱합니다.
 */
export function parsePastedNames(raw: string): string[] {
  const tokens = raw.split(/[\r\n,\t;]+/);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const token of tokens) {
    const cleaned = token
      .trim()
      .replace(/^\d+[.)]\s*/, '')
      .replace(/^[-*•]\s*/, '')
      .trim();
    if (!cleaned) {
      continue;
    }
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }

  return result;
}

/**
 * 붙여넣은 이름 목록을 유일 매칭 / 동명이인 확인 필요 / 미등록 신규 이름으로 분류합니다.
 */
export function classifyQuickAttendanceNames(
  members: readonly Member[],
  parsedNames: readonly string[],
): QuickAttendanceClassification {
  const byName = new Map<string, Member[]>();
  for (const member of members) {
    const key = member.name.trim().toLowerCase();
    const existing = byName.get(key) ?? [];
    existing.push(member);
    byName.set(key, existing);
  }

  const matchedMembers: Member[] = [];
  const matchedIds = new Set<string>();
  const ambiguousGroups: AmbiguousNameGroup[] = [];
  const unregisteredNames: string[] = [];

  for (const name of parsedNames) {
    const candidates = byName.get(name.toLowerCase());
    if (!candidates || candidates.length === 0) {
      unregisteredNames.push(name);
      continue;
    }

    if (candidates.length === 1) {
      const only = candidates[0];
      if (!matchedIds.has(only.id)) {
        matchedIds.add(only.id);
        matchedMembers.push(only);
      }
    } else {
      ambiguousGroups.push({
        queryName: name,
        candidates,
      });
    }
  }

  return { matchedMembers, ambiguousGroups, unregisteredNames };
}

/**
 * 지정된 회원 ID 집합(전체 또는 현재 필터 결과)에 대해 일괄 출석·해제를 적용합니다.
 * 경기 중이거나 다음 예정 경기에 배정된 회원은 출석 해제에서 안전하게 보호합니다.
 */
export function applyBulkAttendanceUpdate(
  members: readonly Member[],
  targetIds: ReadonlySet<string>,
  attending: boolean,
  busyMemberIds: ReadonlySet<string>,
): BulkAttendanceUpdateResult {
  let changedCount = 0;
  let skippedBusyCount = 0;

  const nextMembers = members.map((member) => {
    if (!targetIds.has(member.id)) {
      return member;
    }
    if (!attending && busyMemberIds.has(member.id)) {
      if (member.isAttending) {
        skippedBusyCount += 1;
      }
      return member;
    }
    if (member.isAttending === attending && !member.isResting) {
      return member;
    }
    if (member.isAttending !== attending) {
      changedCount += 1;
    }
    return {
      ...member,
      isAttending: attending,
      isResting: false,
    };
  });

  return { nextMembers, changedCount, skippedBusyCount };
}
