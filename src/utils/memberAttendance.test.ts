import { describe, expect, it } from 'vitest';
import {
  applyBulkAttendanceUpdate,
  classifyQuickAttendanceNames,
  parsePastedNames,
} from '@/utils/memberAttendance';
import type { Member } from '@/types';

function makeMember(overrides: Partial<Member> & { id: string; name: string }): Member {
  return {
    gender: 'M',
    grade: 'C',
    skillScore: 5.0,
    isAttending: false,
    isResting: false,
    gamesPlayed: 0,
    lastPlayedAt: null,
    createdAt: 1000,
    ...overrides,
  };
}

describe('parsePastedNames', () => {
  it('줄바꿈, 쉼표, 탭, 번호 매기기를 정리하고 중복을 제거한다', () => {
    const raw = '1. 김민수\n2) 박지훈, 윤서연\t김민수\n- 홍길동';
    expect(parsePastedNames(raw)).toEqual(['김민수', '박지훈', '윤서연', '홍길동']);
  });
});

describe('classifyQuickAttendanceNames', () => {
  it('유일 일치 회원, 동명이인 그룹, 미등록 이름을 정확히 분리한다', () => {
    const members: Member[] = [
      makeMember({ id: 'm1', name: '김민수', grade: 'A', memo: '90년생' }),
      makeMember({ id: 'm2', name: '김민수', grade: 'D', memo: '98년생' }),
      makeMember({ id: 'm3', name: '윤서연', gender: 'F', grade: 'B' }),
    ];

    const result = classifyQuickAttendanceNames(members, ['김민수', '윤서연', '신규게스트']);

    expect(result.matchedMembers.map((m) => m.id)).toEqual(['m3']);
    expect(result.ambiguousGroups).toHaveLength(1);
    expect(result.ambiguousGroups[0].queryName).toBe('김민수');
    expect(result.ambiguousGroups[0].candidates.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(result.unregisteredNames).toEqual(['신규게스트']);
  });
});

describe('applyBulkAttendanceUpdate', () => {
  it('필터링된 ID 집합만 일괄 출석 처리하고 나머지 회원은 건드리지 않는다', () => {
    const members: Member[] = [
      makeMember({ id: 'm1', name: '김민수', grade: 'B', isAttending: false }),
      makeMember({ id: 'm2', name: '이도현', grade: 'B', isAttending: true }),
      makeMember({ id: 'm3', name: '박지훈', grade: 'A', isAttending: false }),
    ];

    const filteredIds = new Set(['m1', 'm2']);
    const result = applyBulkAttendanceUpdate(members, filteredIds, true, new Set());

    expect(result.changedCount).toBe(1);
    expect(result.skippedBusyCount).toBe(0);
    expect(result.nextMembers.find((m) => m.id === 'm1')?.isAttending).toBe(true);
    expect(result.nextMembers.find((m) => m.id === 'm2')?.isAttending).toBe(true);
    expect(result.nextMembers.find((m) => m.id === 'm3')?.isAttending).toBe(false);
  });

  it('필터 일괄 출석 해제 시 경기·예정 배정 중인 회원은 보호한다', () => {
    const members: Member[] = [
      makeMember({ id: 'm1', name: '김민수', isAttending: true }),
      makeMember({ id: 'm2', name: '이도현', isAttending: true }),
      makeMember({ id: 'm3', name: '박지훈', isAttending: true }),
    ];

    const result = applyBulkAttendanceUpdate(
      members,
      new Set(['m1', 'm2']),
      false,
      new Set(['m1']),
    );

    expect(result.changedCount).toBe(1);
    expect(result.skippedBusyCount).toBe(1);
    expect(result.nextMembers.find((m) => m.id === 'm1')?.isAttending).toBe(true);
    expect(result.nextMembers.find((m) => m.id === 'm2')?.isAttending).toBe(false);
    expect(result.nextMembers.find((m) => m.id === 'm3')?.isAttending).toBe(true);
  });

  it('필터 대상 출석 인원이 모두 경기·예정 배정 중이면 아무도 해제하지 않고 보호 카운트를 반환한다', () => {
    const members: Member[] = [
      makeMember({ id: 'm1', name: '김민수', isAttending: true }),
      makeMember({ id: 'm2', name: '이도현', isAttending: false }),
    ];

    const result = applyBulkAttendanceUpdate(
      members,
      new Set(['m1', 'm2']),
      false,
      new Set(['m1']),
    );

    expect(result.changedCount).toBe(0);
    expect(result.skippedBusyCount).toBe(1);
    expect(result.nextMembers.find((m) => m.id === 'm1')?.isAttending).toBe(true);
  });
});
