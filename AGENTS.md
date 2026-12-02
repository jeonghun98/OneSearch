# OneSearch 작업 규칙

- `frontend/`는 React·TypeScript·Vite, `backend/`는 Java 17·Spring Boot 4.2.0·Maven Wrapper를 사용한다.
- 기본 제공자는 Mock이다. 카카오 클라이언트는 로컬 HTTP 서버와 합성 응답으로 검증한다. 실제 키, 환경 파일, 의존성, 빌드 결과물은 커밋하지 않는다.
- 카카오 REST 키는 백엔드에서만 읽는다. 카카오 경로 응답을 캐시·저장하거나 원문을 로그에 남기지 않는다.
- 입력·실패·정렬·상세 동작을 바꾸면 [화면 흐름과 API 계약](docs/onesearch.md)과 관련 테스트를 함께 갱신한다.
- [README](README.md)의 설치·실행법과 샘플로 확인한다. 프론트에서 `npm ci` 후 루트에서 `./scripts/verify.sh`를 실행한다.

## 단계 구현

OneSearch의 단계 구현을 요청받으면 실제 planner, developer, qa 서브에이전트를 생성하고 [단계별 작업 절차](docs/agent-workflow.md)를 따른다. “다음 단계 진행해줘”도 이 요청이다. [진행 상태와 다음 단계](docs/onesearch.md)를 기준으로 시작한다.
