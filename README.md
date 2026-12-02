# OneSearch

장소명·주소를 검색하고 출발지 한 곳과 후보 목적지 2~5곳을 선택해 대중교통 소요 시간, 환승 횟수, 도보 시간을 비교합니다. Mock이 합성한 경로를 사용하므로 API 키와 데이터베이스 없이 실행할 수 있습니다.

## 설치와 실행

JDK 17과 Node.js 22.12 이상, npm이 필요합니다. 검증에는 Node.js 24를 사용했습니다. Maven은 저장소의 Wrapper가 준비합니다. 첫 의존성 설치에는 Maven Central과 npm 레지스트리에 연결할 수 있어야 합니다.

1. 첫 번째 터미널에서 백엔드를 실행합니다.

   ```sh
   cd backend
   ./mvnw spring-boot:run
   ```

2. 저장소 루트에서 두 번째 터미널을 열고 프론트엔드를 실행합니다.

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

3. 브라우저에서 [로컬 OneSearch](http://localhost:5173)를 엽니다. Vite가 출력한 포트가 다르면 해당 주소를 사용하세요. 개발 서버가 `/api` 요청을 `127.0.0.1:8080`의 백엔드로 전달합니다.

## 경로 제공자 설정

평소에는 설정 없이 실행하면 됩니다. 백엔드의 `ONESEARCH_TRANSIT_PROVIDER` 기본값은 `mock`입니다. 기본 검증은 카카오 클라이언트를 검증용 HTTP 서버에 연결해 요청 형식과 응답 처리를 확인합니다. 아래 검증 명령에 실제 키는 필요하지 않습니다.

| 서버 환경 변수 | 용도 |
|---|---|
| `ONESEARCH_TRANSIT_PROVIDER` | `mock` 또는 `kakao` 선택 |
| `KAKAO_REST_API_KEY` | `kakao`로 실행할 때만 필요한 서버용 REST 키 |
| `ONESEARCH_KAKAO_TIMEOUT` | 목적지 한 곳에 대한 카카오 요청 제한 시간. 기본값 `3s` |

기본 모드에서는 샘플 장소로 검색과 비교를 연습할 수 있습니다. 카카오 모드에서는 백엔드가 선택한 검색 종류로 조회하고, 선택된 장소의 경위도를 경로 비교에 사용합니다. 실제 키와 호출 권한을 준비한 환경에서만 카카오 모드를 선택하세요.

호출 제어는 Spring 설정 `onesearch.kakao.comparison-parallelism`(한 비교의 병렬 목적지 수, 기본 3), `onesearch.kakao.max-concurrent`(프로세스 동시 호출, 기본 3), `onesearch.kakao.calls-per-minute`(최근 60초의 발신 수, 기본 60)로 조정합니다. 예를 들어 백엔드를 `ONESEARCH_KAKAO_MAX_CONCURRENT=2`, `ONESEARCH_KAKAO_CALLS_PER_MINUTE=3`으로 실행하면 장소 검색과 경로 조회를 합쳐 동시에 2회, 최근 60초 동안 3회까지 발신합니다.

## 카카오 배경지도 켜기

1. 카카오디벨로퍼스에서 앱의 카카오맵 사용 설정을 켭니다. **앱 설정 → 앱 → 플랫폼 키**에서 JavaScript 키를 선택하고, JavaScript SDK 도메인에 브라우저가 열 주소를 등록합니다. 개발 서버가 기본 포트라면 `http://localhost:5173`입니다. `127.0.0.1`이나 다른 포트로 열 때는 그 주소도 등록하세요. [카카오 지도 Web API 가이드](https://apis.map.kakao.com/web/guide/)
2. Git에서 제외되는 `frontend/.env.local`에 `VITE_KAKAO_MAP_JS_KEY`를 설정합니다. 이 값은 Vite가 브라우저에 전달합니다. 장소 검색·경로 조회용 REST 키는 백엔드에서만 관리합니다.
3. 개발 서버를 다시 시작합니다. 프로덕션 번들은 키를 설정한 뒤 다시 빌드합니다. 출발지와 목적지를 고른 뒤 배경지도의 마커를 확인하고, 비교 결과에서 마커를 눌러 해당 목적지를 선택하세요.

기본 Mock 모드는 지도 키 없이 사용할 수 있습니다. 키가 없거나 SDK를 불러올 수 없으면 기존 좌표 위치도에서 같은 장소와 비교 결과를 확인할 수 있습니다.

## 화면에서 재현하기

아래 예시는 모두 기본 Mock 모드에서 서울역 출발입니다. 처음 열면 정상 비교의 세 목적지가 선택되어 있습니다.

| 시나리오 | 후보 목적지 | 확인할 결과 |
|---|---|---|
| 장소명 검색 | 출발지에서 장소명으로 `용산` 검색 | 용산역을 선택해 새 출발지로 비교할 수 있습니다. |
| 역과 일반 장소 비교 | 목적지 한 칸에서 `코엑스`를 검색하고 결과를 선택한 뒤 다른 역과 비교 | 선택한 코엑스 좌표로 계산한 샘플 경로가 표시됩니다. |
| 동명 장소 구분 | `샘플카페`를 검색하고 주소를 보고 한 지점 선택 | 이름을 다시 편집하면 선택이 풀립니다. 비교하려면 새 결과를 선택하세요. |
| 주소 검색 | 후보 목적지에서 주소로 `경인로` 검색 | 신도림역을 선택해 목적지에 추가할 수 있습니다. |
| 정상 비교 | 홍대입구역, 여의도역, 강남역 | 시간순 첫 카드는 홍대입구역, 환승순 첫 카드는 여의도역입니다. 카드를 열어 승하차 지점을 확인하고 정렬을 바꾸면 같은 상세가 열려 있습니다. |
| 입력 오류 | ‘목적지 추가’ 후 새 칸을 비운 채 비교 | 누락된 선택을 안내합니다. 중복 장소는 선택지에서 비활성화됩니다. |

Mock의 부분 실패는 [비교 요청 예시](docs/onesearch.md#비교-요청)를 사용해 API에서 재현할 수 있습니다.

## 서울시·카카오 비교 도구

키 없이 비교 도구를 검증하려면 아래의 `./scripts/verify.sh`를 사용합니다. 루프백 서버에 보낸 동일한 좌표와 두 제공자의 합성 응답으로 측정 항목을 확인합니다.

실제 비교에는 카카오맵 사용 권한이 있는 REST 키와 공공데이터포털에서 [서울특별시_대중교통환승경로 조회 서비스](https://www.data.go.kr/data/15000414/openapi.do)의 활용 승인을 받은 인증키가 필요합니다. 백엔드 환경 변수 또는 Git에서 제외되는 `backend/.env`에 각각 `KAKAO_REST_API_KEY`, `SEOUL_TRANSIT_API_KEY`로 지정합니다. 서울시 키는 일반 인증키의 **Decoding 값**을 사용합니다. CLI가 요청에 넣을 때 URL 인코딩합니다.

두 키와 권한, 서울시 HTTPS 연결이 준비되면 저장소 루트에서 전체 검증으로 JAR을 만든 뒤 아래 명령을 실행합니다. 카카오 소량 실측과 같은 WGS84 좌표이며 출발지는 장소명으로 검색한 서울역입니다. 함수 호출 한 줄마다 카카오와 서울시에 실제 요청을 한 번씩 보냅니다.

```sh
compare_from_seoul() {
  ONESEARCH_TRANSIT_PROVIDER=kakao java -jar backend/target/onesearch-0.1.0.jar \
    '--spring.config.import=optional:file:./backend/.env[.properties]' \
    --spring.main.web-application-type=none --onesearch.study.enabled=true \
    --onesearch.study.start-x=126.97070335253385 --onesearch.study.start-y=37.55406888733184 \
    --onesearch.study.end-x="$1" --onesearch.study.end-y="$2"
}
compare_from_seoul 126.923778562273 37.5568707448873  # 홍대입구역 2호선
compare_from_seoul 126.924397990207 37.5217753947299  # 여의도역 5호선
```

터미널의 `ONESEARCH_STUDY` 한 줄에 각 제공자의 상태·지연과 후보별 시간·환승·도보·상세 구간 제공 여부가 나옵니다. 서울시 `timeRaw`는 단위가 확인되지 않은 수치입니다. 카카오 `durationSeconds`와 크기를 직접 비교하지 마세요. 일반 웹 실행에서는 이 진단이 꺼져 있습니다.

## 검증

프론트엔드에서 `npm ci`를 마친 뒤 저장소 루트에서 실행합니다.

```sh
./scripts/verify.sh
```

백엔드 Maven 검증과 프론트엔드 린트, 비대화형 테스트, 타입 검사 및 프로덕션 빌드를 차례로 실행합니다. 실패한 단계에서 종료합니다. 백엔드 HTTP 통합 테스트는 임시 로컬 포트를 사용합니다.

[화면 흐름과 API 계약](docs/onesearch.md) · [프로젝트 작업 규칙](AGENTS.md)
