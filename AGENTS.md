# OneSearch 작업 규칙

- `frontend/`는 React·TypeScript·Vite, `backend/`는 Java 17·Spring Boot 4.2.0·Maven Wrapper를 사용한다.
- M1은 Mock 대중교통 비교로 실행한다. 실제 키, 환경 파일, 의존성, 빌드 결과물은 커밋하지 않는다.
- 입력·실패·정렬·상세 동작을 바꾸면 [화면 흐름과 API 계약](docs/onesearch.md)과 관련 테스트를 함께 갱신한다.
- [README](README.md)의 설치·실행법과 샘플로 확인한다. 프론트에서 `npm ci` 후 루트에서 `./scripts/verify.sh`를 실행한다.
