package kr.onesearch;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.annotation.DirtiesContext;
import tools.jackson.databind.ObjectMapper;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "onesearch.transit.provider=kakao", "onesearch.experiment.enabled=true", "onesearch.experiment.budget=2",
        "onesearch.experiment.per-minute=1200", "onesearch.kakao.timeout=1s", "KAKAO_REST_API_KEY=synthetic"
})
@Import(KakaoComparisonApiTest.StubConfiguration.class)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class ChamberExperimentApiTest {
    @LocalServerPort int port;
    @Autowired ObjectMapper json;
    @Autowired KakaoComparisonApiTest.Stub stub;
    private final HttpClient http = HttpClient.newHttpClient();

    private HttpResponse<String> post() throws Exception {
        var body = new ComparisonRequest(new Place("o","O",127.,36.), List.of(
                new Place("a","A",127.,37.),new Place("b","B",127.,38.),new Place("c","C",127.,39.)));
        return http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/route-comparisons"))
                .header("X-OneSearch-Experiment", "1").header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body))).build(), HttpResponse.BodyHandlers.ofString());
    }

    @ParameterizedTest @ValueSource(ints = {429, 401, 403})
    void terminalRejectionStopsMidBatchAndAnySubsequentSend(int status) throws Exception {
        stub.reply(status, "{}");
        var response = post();
        assertThat(response.statusCode()).isEqualTo(200);
        var headers = response.headers();
        assertThat(headers.firstValue("X-Experiment-External-Starts")).contains("1");
        assertThat(headers.firstValue("X-Experiment-Local-Rejections")).contains("0");
        assertThat(headers.firstValue("X-Experiment-Upstream-Limits")).contains(status == 429 ? "1" : "0");
        assertThat(headers.firstValue("X-Experiment-Auth-Failures")).contains(status == 429 ? "0" : "1");
        assertThat(headers.firstValue("X-Experiment-Skipped")).contains("2");
        assertThat(json.readTree(response.body()).path("results").size()).isEqualTo(1);
        assertThat(post().headers().firstValue("X-Experiment-External-Starts")).contains("0");
        assertThat(stub.seen).hasSize(1);
    }

    @Test void timeoutAndLocalBudgetRejectionCountOnlyActualStarts() throws Exception {
        stub.replies.add(new KakaoComparisonApiTest.Reply(200, "{\"status\":\"NO_RESULTS\"}", true));
        stub.reply(200, "{\"status\":\"NO_RESULTS\"}");
        var response = post();
        var results = json.readValue(response.body(), ComparisonController.Comparison.class).results();
        assertThat(results).extracting(ComparisonController.Result::status)
                .containsExactly(Status.UPSTREAM_TIMEOUT, Status.NO_ROUTE, Status.RATE_LIMITED);
        assertThat(response.headers().firstValue("X-Experiment-External-Starts")).contains("2");
        assertThat(response.headers().firstValue("X-Experiment-Local-Rejections")).contains("1");
        assertThat(response.headers().firstValue("X-Experiment-Upstream-Limits")).contains("0");
        assertThat(stub.seen).hasSize(2);
    }

    @Test void searchSharesConcurrencyAndMinuteAllowanceWithRoutes() throws Exception {
        // Exercise the same production client and loopback provider, with no experiment gate.
        var config = new KakaoTransitConfiguration();
        var web = config.kakaoWebClient(URI.create("http://127.0.0.1:" + stub.server.getAddress().getPort()),
                "synthetic", Duration.ofSeconds(2));
        var budget = new KakaoBudget(1, 2, System::nanoTime);
        var client = new KakaoTransitRouteClient(web, json, Duration.ofSeconds(2), budget, null);
        var o = new Place("a","A",127.,37.);
        var d = new Place("b","B",127.,38.);
        stub.replies.add(new KakaoComparisonApiTest.Reply(200, "{\"documents\":[]}", true));
        var searching = java.util.concurrent.CompletableFuture.runAsync(() -> client.search("place", "keyword"));
        long deadline = System.nanoTime() + Duration.ofSeconds(2).toNanos();
        while (stub.seen.isEmpty() && System.nanoTime() < deadline) Thread.sleep(5);
        assertThat(stub.seen).hasSize(1);
        assertThat(client.find(o,d).status()).isEqualTo(Status.RATE_LIMITED);
        org.assertj.core.api.Assertions.assertThatThrownBy(searching::join).hasCauseInstanceOf(SearchFailure.class);
        stub.reply(200, "{\"status\":\"NO_RESULTS\"}");
        assertThat(client.find(o,d).status()).isEqualTo(Status.NO_ROUTE);
        assertThat(client.find(o,d).status()).isEqualTo(Status.RATE_LIMITED);
        assertThat(stub.seen).hasSize(2);
    }
}
