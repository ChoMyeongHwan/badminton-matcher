import { formatTodayKoreanDate } from '@/lib/date';
import type { MatchRecord, Member, SkillGrade } from '@/types';

const KAKAO_GRADE_TAG: Record<SkillGrade, string> = {
  S: 'S·선출',
  A: 'A',
  B: 'B',
  C: 'C',
  D: 'D',
  E: 'E·초심',
  F: 'F·왕초심',
  G: 'G·입문',
};

export interface MemberDailyStat {
  member: Member;
  gamesPlayed: number;
  wins: number;
  losses: number;
}

/**
 * 오늘 참석했거나 경기를 뛴 회원별 경기 수·승패 통계를 계산합니다.
 * 편차가 한눈에 보이도록 경기 수 내림차순(동률 시 승수·이름순)으로 정렬합니다.
 */
export function buildMemberDailyStats(
  members: readonly Member[],
  matches: readonly MatchRecord[],
): MemberDailyStat[] {
  const winCounts = new Map<string, number>();
  const lossCounts = new Map<string, number>();

  for (const record of matches) {
    if (record.winner === 'A') {
      for (const id of record.teamA) {
        winCounts.set(id, (winCounts.get(id) ?? 0) + 1);
      }
      for (const id of record.teamB) {
        lossCounts.set(id, (lossCounts.get(id) ?? 0) + 1);
      }
    } else if (record.winner === 'B') {
      for (const id of record.teamB) {
        winCounts.set(id, (winCounts.get(id) ?? 0) + 1);
      }
      for (const id of record.teamA) {
        lossCounts.set(id, (lossCounts.get(id) ?? 0) + 1);
      }
    }
  }

  return members
    .filter((member) => member.isAttending || member.gamesPlayed > 0)
    .map((member) => ({
      member,
      gamesPlayed: member.gamesPlayed,
      wins: winCounts.get(member.id) ?? 0,
      losses: lossCounts.get(member.id) ?? 0,
    }))
    .sort((a, b) => {
      if (a.gamesPlayed !== b.gamesPlayed) {
        return b.gamesPlayed - a.gamesPlayed;
      }
      if (a.wins !== b.wins) {
        return b.wins - a.wins;
      }
      return a.member.name.localeCompare(b.member.name, 'ko-KR');
    });
}

/**
 * 카카오톡 모임방 공유용 깔끔한 텍스트 요약을 생성합니다.
 */
export function formatKakaoShareSummary(params: {
  clubName: string;
  members: readonly Member[];
  matches: readonly MatchRecord[];
  date?: Date;
}): string {
  const { clubName, members, matches, date = new Date() } = params;
  const stats = buildMemberDailyStats(members, matches);
  const attendingMembers = members.filter((m) => m.isAttending);
  const participantMembers =
    attendingMembers.length > 0 ? attendingMembers : stats.map((s) => s.member);
  const maleCount = participantMembers.filter((m) => m.gender === 'M').length;
  const femaleCount = participantMembers.filter((m) => m.gender === 'F').length;

  const mdCount = matches.filter((m) => m.matchType === 'MD').length;
  const wdCount = matches.filter((m) => m.matchType === 'WD').length;
  const xdCount = matches.filter((m) => m.matchType === 'XD').length;

  const lines: string[] = [
    `🏸 [${clubName}] ${formatTodayKoreanDate(date)} 모임 요약`,
    '',
    `👥 참석 인원: 총 ${participantMembers.length}명 (남 ${maleCount} / 여 ${femaleCount})`,
    `🎾 총 경기 수: ${matches.length}경기 (남복 ${mdCount} · 여복 ${wdCount} · 혼복 ${xdCount})`,
    '',
    '📊 회원별 경기 수',
  ];

  if (stats.length === 0) {
    lines.push('- 기록된 참석 회원이 없습니다.');
  } else {
    for (const item of stats) {
      const gradeTag = KAKAO_GRADE_TAG[item.member.grade];
      const winLossText =
        item.wins > 0 || item.losses > 0 ? ` (${item.wins}승 ${item.losses}패)` : '';
      lines.push(`- ${item.member.name} [${gradeTag}]: ${item.gamesPlayed}경기${winLossText}`);
    }
  }

  return lines.join('\n');
}
