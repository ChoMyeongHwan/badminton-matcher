import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  LayoutGrid,
  Share2,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { MatchTypeBadge } from '@/components/ui/MatchTypeBadge';
import { MATCH_TYPE_ORDER } from '@/constants/matchTypes';
import { cn } from '@/lib/cn';

interface GuideStep {
  step: number;
  title: string;
  subtitle: string;
  bullets: string[];
  icon: typeof ClipboardCheck;
}

const GUIDE_STEPS: readonly GuideStep[] = [
  {
    step: 1,
    title: '출석 체크 & 회원 등록',
    subtitle: '출석/회원 탭에서 오늘 온 분들을 체크하세요',
    icon: ClipboardCheck,
    bullets: [
      '회원 카드 좌측 영역을 한 번 탭하면 위치가 흔들리지 않고(가나다순 고정) 바로 출석 / 미출석이 바뀝니다.',
      '새 회원은 기본 미출석으로 명단에 먼저 등록되며, [오늘 바로 출석 체크]를 켜면 등록과 동시에 출석할 수 있습니다.',
      '검색·성별·급수 필터를 켠 상태에서는 [필터 N명 출석 / 해제]로 해당 조건의 회원만 한 번에 출석 처리할 수 있습니다.',
      '카톡·엑셀 명단을 [빠른 출석 체크]에 붙여넣으면 등록 회원은 자동 출석되고, 동명이인·미등록 이름은 선택 확인 후 안전하게 반영됩니다.',
    ],
  },
  {
    step: 2,
    title: '코트 배정 & 다음 예정 경기',
    subtitle: '코트 매칭 탭에서 버튼 한 번으로 팀을 짜세요',
    icon: LayoutGrid,
    bullets: [
      '[자동 매칭]을 누르면 경기 수가 적고 오래 쉰 회원을 우선으로 실력이 비슷한 팀을 만들어 줍니다.',
      '빈 코트가 있으면 바로 경기가 시작되고, 코트가 모두 차 있으면 [다음 예정 경기] 목록에 미리 예약됩니다.',
      '실수로 [경기 완료]를 눌렀다면 상단 알림의 [되돌리기] 버튼(5초)으로 코트와 경기 수를 즉시 복구할 수 있습니다.',
    ],
  },
  {
    step: 3,
    title: '현장 자리 바꾸기 & 잠시 휴식',
    subtitle: '갑자기 빠지거나 팀을 바꾸고 싶을 때 바로 대응하세요',
    icon: ArrowLeftRight,
    bullets: [
      '코트나 예정 경기에서 바꿀 선수를 탭한 뒤, 다른 경기 선수나 [대기 선수 보기]로 이동해 대기 선수를 탭하면 즉시 교체됩니다.',
      '교체하면 팀 점수 합계와 밸런스(최적 · 무난 · 차이큼)가 실시간으로 다시 계산됩니다.',
      '잠깐 쉬고 싶은 분은 하단 대기 선수 카드 우측의 [휴식] 버튼을 누르면 자동 매칭에서 제외되고, 다시 탭하면 복귀합니다.',
    ],
  },
  {
    step: 4,
    title: '모임 마무리 & 카톡 공유',
    subtitle: '경기 기록 탭에서 오늘 결과를 공유하고 깔끔히 정리하세요',
    icon: Share2,
    bullets: [
      '경기 카드에서 [A승] / [B승] 기록과 [점수 수정]이 가능하며, 경기 기록을 삭제하면 참여자 4명의 오늘 경기 수도 함께 차감됩니다.',
      '[카톡 공유용 복사]를 누르면 참석 인원·총 경기 수·회원별 경기 횟수 요약이 복사되어 모임방에 바로 붙여넣을 수 있습니다.',
      '모임이 끝나면 [오늘 모임 종료]를 누르세요. 회원 명단은 그대로 남고 오늘의 출석과 경기 기록만 초기화됩니다.',
    ],
  },
  {
    step: 5,
    title: '휴대폰 홈 화면에 앱처럼 설치하기',
    subtitle: '앱처럼 전체 화면으로 쓰고 데이터도 더 안전하게 보관하세요',
    icon: Smartphone,
    bullets: [
      '아이폰(Safari): 하단 공유 버튼(네모 위 화살표) → [홈 화면에 추가] → [추가]',
      '안드로이드(Chrome): 우측 상단 점 3개(⋮) → [홈 화면에 추가] 또는 [앱 설치]',
      '홈 화면에 추가해 두면 브라우저 정리 시에도 회원 명단이 훨씬 안전하게 유지됩니다.',
    ],
  },
] as const;

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: '회원가입이 없는데 데이터는 어디에 저장되나요? 사라지지 않나요?',
    answer:
      '입력한 회원 명단과 경기 기록은 외부 서버가 아닌 지금 사용 중인 휴대폰(브라우저)에 자동 저장됩니다. 같은 휴대폰·같은 브라우저로 다시 열면 그대로 유지됩니다. 단, 브라우저 기록(사이트 데이터)을 삭제하거나 다른 휴대폰으로 열면 보이지 않으므로, 가끔 설정 탭에서 [명단 파일 저장]으로 백업해 두시면 안전합니다.',
  },
  {
    question: '다른 운영진(총무) 휴대폰으로 우리 모임 회원 명단을 넘기려면 어떻게 하나요?',
    answer:
      '설정 탭의 [명단 파일 저장]을 눌러 파일을 저장한 뒤, 카카오톡으로 다른 운영진에게 파일을 보내 주세요. 받은 분이 본인 휴대폰에서 설정 탭 → [명단 파일 불러오기]로 그 파일을 선택하면 회원 명단과 코트 설정이 그대로 복사됩니다.',
  },
  {
    question: '실력 점수(0.5 단위 미세조정)는 꼭 만져야 하나요?',
    answer:
      '아니요! 급수(S 선출, A-D, E 초심, F 왕초심, G 입문)만 선택하면 알맞은 기본 점수가 자동으로 들어갑니다. 같은 C조 안에서도 조금 더 잘 치는 분(+0.5)이나 덜 치는 분(-0.5)만 필요할 때 살짝 조절해 주시면 매칭 밸런스가 훨씬 정교해집니다.',
  },
  {
    question: '남복·여복·혼복 버튼을 눌렀는데 경기가 안 만들어져요.',
    answer:
      '현재 코트에서 경기 중이거나 다음 예정 경기에 예약된 인원, 잠시 휴식 중인 인원은 제외하고 남은 대기 선수로만 배정합니다. 남복은 남자 4명, 여복은 여자 4명, 혼복은 남자 2명과 여자 2명이 대기 중이어야 생성됩니다.',
  },
] as const;

export interface UserGuideModalProps {
  open: boolean;
  hasMembers: boolean;
  onClose: () => void;
  onLoadSample?: () => void;
}

export function UserGuideModal({
  open,
  hasMembers,
  onClose,
  onLoadSample,
}: UserGuideModalProps) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-guide-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-arena-ink/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between gap-3 border-b border-arena-line bg-arena-ink px-5 py-4 text-white sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-volt text-arena-ink shadow-xs">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 id="user-guide-title" className="text-lg font-black tracking-tight">
                드롭인 (DropIn) 1분 사용 설명서
              </h2>
              <p className="text-xs font-semibold text-teal-300">
                체육관 현장에서 운영진이 바로 따라 쓰는 핵심 안내
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="사용 설명서 닫기"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-arena-line bg-arena-panel text-slate-200 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 본문 */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 sm:px-6">
          {/* 종목 색상 한눈에 보기 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="text-xs font-black text-slate-800">종목 배지 색상 안내</span>
            <div className="flex items-center gap-1.5">
              {MATCH_TYPE_ORDER.map((type) => (
                <MatchTypeBadge key={type} type={type} variant="solid" size="sm" />
              ))}
            </div>
          </div>

          {/* 5단계 사용 흐름 */}
          <div className="space-y-3">
            {GUIDE_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <section
                  key={item.step}
                  className="rounded-2xl border-2 border-slate-200 bg-white p-4 space-y-2.5"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-arena-ink text-volt">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-court-soft px-2 py-0.5 text-[11px] font-black text-court-strong">
                          STEP {item.step}
                        </span>
                        <h3 className="text-sm sm:text-base font-black text-arena-ink">
                          {item.title}
                        </h3>
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-slate-500">{item.subtitle}</p>
                    </div>
                  </div>
                  <ul className="space-y-1.5 pl-1 text-xs sm:text-sm font-medium leading-relaxed text-slate-700">
                    {item.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2">
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-court"
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>

          {/* 자주 묻는 질문 (FAQ) */}
          <section className="space-y-2.5">
            <h3 className="px-1 text-sm font-black text-arena-ink">자주 묻는 질문</h3>
            <div className="space-y-2">
              {FAQ_ITEMS.map((faq, index) => {
                const isOpen = openFaqIndex === index;
                return (
                  <div
                    key={faq.question}
                    className="overflow-hidden rounded-2xl border-2 border-slate-200 bg-slate-50"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                      aria-expanded={isOpen}
                      className="flex min-h-[50px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs sm:text-sm font-black text-arena-ink hover:bg-slate-100"
                    >
                      <span>Q. {faq.question}</span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 text-slate-500 transition-transform',
                          isOpen && 'rotate-180',
                        )}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-slate-200 bg-white px-4 py-3 text-xs sm:text-sm font-medium leading-relaxed text-slate-700">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* 하단 푸터 */}
        <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          {!hasMembers && onLoadSample ? (
            <button
              type="button"
              onClick={() => {
                onLoadSample();
                onClose();
              }}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 border-court bg-court-soft px-4 text-sm font-black text-court-strong hover:bg-teal-100 active:scale-[0.98]"
            >
              <Users className="h-4 w-4" />
              샘플 16명으로 먼저 체험하기
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500">
              <Sparkles className="h-4 w-4 text-court" />
              오른쪽 위 ? 버튼에서 언제든 다시 열 수 있습니다
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl bg-arena-ink px-6 text-sm font-black text-white hover:bg-arena-panel active:scale-[0.98]"
          >
            확인했어요
          </button>
        </div>
      </div>
    </div>
  );
}
