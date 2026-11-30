package kr.onesearch;

import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnNotWebApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.databind.ObjectMapper;

// This command is separate from the online comparison API. It emits only
// measurements and coverage flags, never route payloads or credentials.
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "onesearch.study.enabled", havingValue = "true")
@ConditionalOnNotWebApplication
class ProviderStudy {
    record Metrics(Integer durationSeconds, String timeRaw, Integer transferCount, Integer walkSeconds,
                   Integer legCount, boolean hasFrom, boolean hasTo, boolean hasLine) {}
    record Observation(Status status, List<Metrics> routes) {
        static Observation failed(Status status) { return new Observation(status, List.of()); }
    }
    record Timed(Status status, long latencyMillis, List<Metrics> routes) {}
    record Report(Timed kakao, Timed seoul) {}

    @Bean
    SeoulStudyClient seoulStudyClient(@Value("${SEOUL_TRANSIT_API_KEY:}") String key) {
        if (key.isBlank()) throw new IllegalStateException("SEOUL_TRANSIT_API_KEY is required for the study");
        return new SeoulStudyClient(URI.create("https://ws.bus.go.kr/api/rest/pathinfo/getPathInfoByBusNSub"),
                key, Duration.ofSeconds(3));
    }

    @Bean
    ApplicationRunner compareProviders(TransitRouteClient kakao, SeoulStudyClient seoul, ObjectMapper json,
            @Value("${onesearch.study.start-x}") double startX, @Value("${onesearch.study.start-y}") double startY,
            @Value("${onesearch.study.end-x}") double endX, @Value("${onesearch.study.end-y}") double endY) {
        if (!"KAKAO".equals(kakao.provider())) throw new IllegalStateException("The study requires the kakao provider");
        var origin = point("start", startX, startY);
        var destination = point("end", endX, endY);
        if (startX == endX && startY == endY) throw new IllegalArgumentException("Choose two different points");
        return args -> {
            var report = compare(kakao, seoul, origin, destination);
            System.out.println("ONESEARCH_STUDY " + json.writeValueAsString(report));
        };
    }

    private static Place point(String id, double lng, double lat) {
        if (!(Math.abs(lng) <= 180 && Math.abs(lat) <= 90)) throw new IllegalArgumentException("Invalid WGS84 coordinate");
        return new Place(id, id, lng, lat);
    }

    static Report compare(TransitRouteClient kakao, SeoulStudyClient seoul, Place origin, Place destination) {
        var first = measure(() -> {
            var result = kakao.find(origin, destination);
            return new Observation(result.status(), result.routes().stream().map(route -> {
                var legs = route.legs();
                return new Metrics(route.durationSeconds(), null, route.transferCount(), route.walkSeconds(),
                        legs.isEmpty() ? null : legs.size(), legs.stream().anyMatch(leg -> leg.from() != null),
                        legs.stream().anyMatch(leg -> leg.to() != null), legs.stream().anyMatch(leg -> leg.lineName() != null));
            }).toList());
        });
        return new Report(first, measure(() -> seoul.find(origin, destination)));
    }

    private static Timed measure(Supplier<Observation> lookup) {
        long start = System.nanoTime();
        Observation result;
        try { result = lookup.get(); }
        catch (RuntimeException e) { result = Observation.failed(Status.UPSTREAM_ERROR); }
        return new Timed(result.status(), Duration.ofNanos(System.nanoTime()-start).toMillis(), result.routes());
    }
}
