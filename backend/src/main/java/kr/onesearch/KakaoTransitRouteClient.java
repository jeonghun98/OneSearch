package kr.onesearch;

import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.concurrent.TimeoutException;
import org.reactivestreams.Subscription;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.MediaType;
import org.springframework.web.reactive.function.client.ClientResponse;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.BaseSubscriber;
import reactor.core.publisher.Mono;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

final class KakaoTransitRouteClient implements TransitRouteClient {
    private final WebClient web;
    private final ObjectMapper json;
    private final Duration timeout;

    KakaoTransitRouteClient(WebClient web, ObjectMapper json, Duration timeout) {
        this.web = web;
        this.json = json;
        this.timeout = timeout;
    }

    @Override
    public String provider() {
        return "KAKAO";
    }

    @Override
    public Lookup find(Place origin, Place destination) {
        return web.get().uri(uri -> uri.path("/v2/routing/publictraffic")
                        .queryParam("start_x", origin.lng()).queryParam("start_y", origin.lat())
                        .queryParam("end_x", destination.lng()).queryParam("end_y", destination.lat()).build())
                .accept(MediaType.APPLICATION_JSON)
                .exchangeToMono(this::readResponse)
                .timeout(timeout)
                .onErrorResume(Exception.class, error -> Mono.just(Lookup.failed(transportStatus(error))))
                .block();
    }

    private Mono<Lookup> readResponse(ClientResponse response) {
        return switch (response.statusCode().value()) {
            case 200 -> body(response).map(KakaoRouteMapper::lookup);
            case 400 -> body(response).map(node -> Lookup.failed(kakaoError(node)));
            case 408, 504 -> headerFailure(response, Status.UPSTREAM_TIMEOUT);
            case 429 -> headerFailure(response, Status.RATE_LIMITED);
            default -> headerFailure(response, Status.UPSTREAM_ERROR);
        };
    }

    private static Mono<Lookup> headerFailure(ClientResponse response, Status status) {
        // The status is conclusive. Cancel the unread body before exchangeToMono
        // drains it, so a stalled error body cannot overwrite a known 429/401/etc.
        response.bodyToFlux(DataBuffer.class).subscribe(new BaseSubscriber<>() {
            @Override protected void hookOnSubscribe(Subscription subscription) { cancel(); }
        });
        return Mono.just(Lookup.failed(status));
    }

    private Mono<JsonNode> body(ClientResponse response) {
        return response.bodyToMono(byte[].class).map(json::readTree)
                .switchIfEmpty(Mono.error(() -> new IllegalStateException("Empty Kakao response")));
    }

    private static Status kakaoError(JsonNode node) {
        var code = node.path("code");
        if (!code.isIntegralNumber() || !code.canConvertToInt()) return Status.UPSTREAM_ERROR;
        return switch (code.intValue()) {
            case -10, -11 -> Status.RATE_LIMITED;
            case -603 -> Status.UPSTREAM_TIMEOUT;
            default -> Status.UPSTREAM_ERROR;
        };
    }

    private static Status transportStatus(Throwable cause) {
        for (var error = cause; error != null; error = error.getCause()) {
            if (error instanceof TimeoutException || error instanceof HttpTimeoutException) return Status.UPSTREAM_TIMEOUT;
        }
        return Status.UPSTREAM_ERROR;
    }
}
