# 드롭인 (DropIn) — 배드민턴 모임 코트 매칭

회원가입이나 로그인 없이, 배드민턴 모임 운영진이 체육관 현장에서 한 손으로 바로 열어 쓰는 **단일 모임용 모바일 우선 코트 매칭 대시보드**입니다.

- **라이브 서비스 (GitHub Pages)**: https://chomyeonghwan.github.io/badminton-matcher/

## 주요 특징

- **즉시 사용 가능한 로컬 저장 + 명단 파일 인계**: 로그인·서버 없이 `useLocalStorage` 커스텀 훅으로 기기에 자동 저장되며, `.json` 명단 파일 저장/불러오기로 다른 운영진에게 그대로 인계할 수 있습니다.
- **모바일 우선 반응형 & PWA 홈 화면 추가 지원**:
  - 모바일: 상단 컴팩트 스코어보드 + 하단 고정 내비게이션 바(4개 탭: 코트 매칭, 출석/회원, 경기 기록, 설정)
  - 데스크톱/태블릿: 실시간 현황판이 포함된 좌측 사이드바 내비게이션
  - `manifest.json` 및 PNG 앱 아이콘(180x180 / 192x192 / 512x512) 지원으로 모바일 홈 화면에 앱처럼 추가 가능
- **비개발자용 1분 사용 설명서 내장**: 모든 탭 우측 상단의 `?`(데스크톱 `? 사용법`) 버튼에서 5단계 현장 사용법, 홈 화면 추가 안내, 자주 묻는 질문(FAQ)을 언제든 확인할 수 있습니다.
- **종목별 배지 색상 구분**:
  - **남복**(MD): 블루 (`blue-600`)
  - **여복**(WD): 핑크/로즈 (`rose-600`)
  - **혼복**(XD): 퍼플/바이올렛 (`violet-600`)
- **8단계 급수(`S`-`G`) & 0.5 단위 실력 점수 밸런스 매칭**:
  - `S(선출)=8.5`, `A=7.0`, `B=6.0`, `C=5.0`, `D=4.0`, `E(초심)=3.0`, `F(왕초심)=2.0`, `G(입문)=1.0` 기본 배분 및 `0.5`-`9.5`점 범위 0.5 단위 미세조정 지원
  - 순수 로직 모듈(`src/utils/matchingEngine.ts`)로 경기 수·대기 시간 우선순위, 동률 랜덤성, 남녀 비율 기반 `AUTO` 종목 선택, 팀 합산 점수차 최소화(`XD` 남+여 필수), 최근 파트너/상대 중복 회피를 처리
- **체육관 현장 원터치 기능**:
  - **빠른 출석 체크**: 카톡·구글 스프레드시트 참석자 목록 붙여넣기 자동 출석 및 미등록 신규 등록
  - **다음 예정 경기(Queue)**: 전 코트 사용 중일 때 다음 경기 미리 편성 및 1탭 `코트 투입`
  - **탭-투-스왑**: 코트·예정 경기·대기 선수 간 선수 이름 2번 탭으로 즉시 자리 교체 및 밸런스 실시간 재계산
  - **경기 기록 & 카톡 공유**: `A승`/`B승` 선택 기록, 회원별 경기 수 편차 통계 테이블, 카톡 공유용 요약 원클릭 복사, 회원 명단 유지형 `오늘 모임 종료`

## 기술 스택

- **Core**: Vite 6, React 19, TypeScript 5
- **Styling & Icons**: Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`
- **Testing & Quality**: Vitest 3, ESLint 9 (Flat Config), Prettier, Husky, Commitlint (Conventional Commits)
- **CI / CD**: GitHub Actions CI ([ci.yml](.github/workflows/ci.yml)) & GitHub Pages 자동 배포 ([deploy.yml](.github/workflows/deploy.yml))

## 프로젝트 구조

```text
badminton-matcher/
├── .github/
│   ├── ISSUE_TEMPLATE/         # 버그 제보 / 기능 제안 이슈 템플릿
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
│       ├── ci.yml              # 타입체크 · 테스트 · 린트 · 빌드 자동 검증
│       └── deploy.yml          # main 푸시 시 GitHub Pages 자동 배포
├── .husky/commit-msg           # Commitlint 자동 검증 훅
├── docs/COMMIT_CONVENTION.md   # 커밋 메시지 컨벤션 상세 가이드
├── public/                     # manifest.json, favicon.svg, PWA PNG 아이콘
└── src/
    ├── components/
    │   ├── guide/              # 비개발자용 1분 사용 설명서 모달
    │   ├── layout/             # AppShell, SidebarNav, BottomNav
    │   └── ui/                 # BrandLogo, MatchTypeBadge, GradeBadge, ConfirmModal 등
    ├── constants/              # 8단계 급수·종목 테마, 탭 정의, storageKeys, 샘플 16명
    ├── features/
    │   ├── courts/             # 코트 매칭, 실시간 MM:SS 타이머, 예정 경기, 탭-투-스왑, 대기 선수
    │   ├── members/            # 출석 체크, 다중 필터, 회원 등록(0.5 점수), 빠른 출석 붙여넣기
    │   ├── history/            # 최신순 경기 기록, A승/B승, 경기 수 편차 테이블, 카톡 공유 복사
    │   └── settings/           # 코트 수(1-6), 중복 방지 강도, 점수차 허용치, 명단 파일 백업/복원
    ├── hooks/
    │   ├── useLocalStorage.ts  # 멀티 탭 동기화 및 마이그레이션 지원 커스텀 훅
    │   └── useClubStore.ts     # 모임 도메인 통합 상태 스토어
    ├── utils/
    │   ├── matchingEngine.ts   # UI 독립 순수 밸런스 매칭 엔진
    │   ├── matchingEngine.test.ts
    │   ├── kakaoSummary.ts     # 회원별 통계 및 카톡 공유 텍스트 포맷터
    │   └── kakaoSummary.test.ts
    └── types/
        └── index.ts            # 핵심 도메인 타입 정의
```

## 시작하기

사전 요구사항: **Node.js 20 LTS 이상**

```bash
# 1. 의존성 설치 (Husky 커밋 훅 자동 활성화)
npm install

# 2. 개발 서버 실행
npm run dev
```

### 주요 스크립트

| 명령어 | 설명 |
| :--- | :--- |
| `npm run dev` | Vite 개발 서버 실행 |
| `npm test` | Vitest 단위 테스트 실행 (`matchingEngine`, `kakaoSummary`) |
| `npm run test:watch` | Vitest 감시 모드 실행 |
| `npm run typecheck` | TypeScript 타입 오류 단독 검사 (`tsc -b`) |
| `npm run lint` | ESLint 정적 분석 실행 |
| `npm run build` | 타입 검사 후 프로덕션 번들 빌드 |
| `npm run format` | Prettier 코드 자동 포맷팅 |

## GitHub Pages 배포 방법

1. GitHub 저장소에서 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 선택합니다.
2. `main` 브랜치로 푸시하면 [deploy.yml](.github/workflows/deploy.yml)이 자동 실행되어 `https://<본인계정>.github.io/badminton-matcher/` 주소로 배포됩니다.

## 커밋 메시지 규칙

이 저장소는 **Conventional Commits** 규칙을 따릅니다. 자세한 타입·스코프 목록과 예시는 [COMMIT_CONVENTION.md](docs/COMMIT_CONVENTION.md) 문서를 참고하세요.

```text
<type>(<scope>): <subject>

예시:
feat(court): 다음 예정 경기 큐 및 탭-투-스왑 기능 추가
fix(storage): 구버전 localStorage 회원 데이터 마이그레이션 보완
style(ui): 체육관 가독성을 위한 코트 카드 대비 강화
```

## 확장 로드맵

- [ ] Supabase / Firebase 연동 옵션 (여러 운영진 휴대폰 간 실시간 동시 동기화)
- [ ] 누적 출석·승률·파트너 케미 시즌 통계 리포트
- [ ] 코트별 경기 종료 알림 사운드/진동 타이머
