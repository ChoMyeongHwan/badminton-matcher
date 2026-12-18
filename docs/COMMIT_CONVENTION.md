# 커밋 메시지 컨벤션

이 프로젝트는 1인 사이드 프로젝트에서도 일관된 히스토리와 자동 변경 이력(CHANGELOG) 관리를 유지하기 위해 **Conventional Commits** 규칙을 따릅니다.

## 기본 형식

```text
<type>(<scope>): <subject>

[optional body]

[optional footer]
```

- `scope`는 선택 사항이지만, 기능 단위 추적을 위해 권장합니다.
- `subject`는 최대 72자 이내로 작성하며, 끝에 마침표(`.`)를 붙이지 않습니다.
- 한글과 영문 모두 허용하며, 무엇을 왜 바꿨는지 한눈에 드러나게 작성합니다.

## Type 목록

| Type | 설명 | 예시 |
| :--- | :--- | :--- |
| `feat` | 새로운 기능 추가 | `feat(matcher): 연속 파트너 중복 방지 가중치 적용` |
| `fix` | 버그 수정 | `fix(storage): 손상된 JSON 로드 시 크래시 방지` |
| `style` | UI/스타일 수정, 포맷팅 | `style(ui): 체육관 가독성 향상을 위한 배지 대비 강화` |
| `refactor` | 동작 변경 없는 코드 구조 개선 | `refactor(court): 코트 상태 전이 로직 커스텀 훅 분리` |
| `perf` | 성능 개선 | `perf(history): 경기 기록 필터링 메모이제이션 적용` |
| `test` | 테스트 추가 및 수정 | `test(matcher): 혼복 우선 배정 단위 테스트 추가` |
| `docs` | 문서 추가 및 수정 | `docs(docs): README 실행 가이드 업데이트` |
| `build` | 빌드 시스템 및 패키지 의존성 변경 | `build(deps): lucide-react 마이너 버전 업그레이드` |
| `ci` | GitHub Actions 등 CI 워크플로우 수정 | `ci(config): 타입체크 및 빌드 자동화 워크플로우 추가` |
| `chore` | 설정 파일, 린트 등 기타 작업 | `chore(config): 프로젝트 초기 구성 및 커밋 린트 설정` |
| `revert` | 이전 커밋 되돌리기 | `revert: feat(court): 실험적 타이머 기능 제거` |

## 권장 Scope 목록

| Scope | 대상 영역 |
| :--- | :--- |
| `court` | 코트 매칭 대시보드, 대기열, 코트 카드 |
| `member` | 출석 체크, 회원 등록/수정/삭제 |
| `history` | 경기 기록 조회, 필터, 통계 |
| `settings` | 모임 설정, 코트 수, 백업/복원 |
| `matcher` | 자동 매칭 알고리즘 (`src/lib/matchingEngine.ts`) |
| `storage` | `useLocalStorage` 및 스토어 상태 관리 |
| `layout` | AppShell, 사이드바, 모바일 하단 내비게이션 |
| `ui` | 공용 UI 컴포넌트(배지, 카드, 모달 등) |
| `types` | 도메인 타입 정의 (`src/types/index.ts`) |
| `config` | Vite, TypeScript, ESLint, Prettier, Git 설정 |
| `deps` | `package.json` 패키지 의존성 |
| `docs` | README 및 프로젝트 문서 |

## 자동 검증 설정

- `.gitmessage` 템플릿이 로컬 Git 설정(`commit.template`)에 연결되어 있어 `git commit` 실행 시 가이드가 표시됩니다.
- `npm install` 실행 시 Husky와 Commitlint가 자동으로 활성화되어 규칙에 맞지 않는 커밋 메시지를 사전에 차단합니다.
