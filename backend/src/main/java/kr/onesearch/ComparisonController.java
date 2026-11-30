package kr.onesearch;

import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.*;

@RestController
class ComparisonController {
    private final TransitRouteClient client;

    private final int parallel;

    ComparisonController(TransitRouteClient client,
            @Value("${onesearch.kakao.comparison-parallelism:3}") int parallel) {
        if (parallel < 1 || parallel > 5) throw new IllegalArgumentException("Comparison parallelism must be 1..5");
        this.parallel = parallel;
        this.client = client;
    }

    record Result(String destinationId, Status status, String provider, Integer durationSeconds,
                  Integer transferCount, Integer walkSeconds, List<Leg> legs) {}
    record Comparison(List<Result> results) {}

    @PostMapping("/api/route-comparisons")
    ResponseEntity<Comparison> compare(@RequestBody ComparisonRequest request) {
        request.validate();
        var results = Flux.fromIterable(request.destinations())
                .flatMapSequential(destination -> Mono.fromCallable(
                                () -> compareOne(request.origin(), destination))
                        .subscribeOn(Schedulers.boundedElastic()), parallel)
                .collectList().block();
        var comparison = new Comparison(results);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(comparison);
    }

    private Result compareOne(Place origin, Place destination) {
        var lookup = client.find(origin, destination);
        var best = lookup.routes().stream().min(Route.FASTEST);
        if (lookup.status() == Status.OK && best.isPresent()) {
            var route = best.get();
            return new Result(destination.id(), Status.OK, client.provider(), route.durationSeconds(),
                    route.transferCount(), route.walkSeconds(), route.legs());
        }
        var status = lookup.status() == Status.OK ? Status.NO_ROUTE : lookup.status();
        return new Result(destination.id(), status, client.provider(), null, null, null, List.of());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String, String> invalid(IllegalArgumentException error) {
        return Map.of("message", error.getMessage());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String, String> malformed() {
        return Map.of("message", "요청 형식을 확인해 주세요.");
    }
}
