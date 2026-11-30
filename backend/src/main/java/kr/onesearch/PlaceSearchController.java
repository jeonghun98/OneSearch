package kr.onesearch;

import java.util.List;
import java.util.Map;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
class PlaceSearchController {
    private final PlaceSearch search;

    PlaceSearchController(PlaceSearch search) { this.search = search; }

    record Matches(String provider, List<FoundPlace> places) {}

    @GetMapping("/api/places/search")
    ResponseEntity<?> search(@RequestParam String query, @RequestParam(defaultValue="keyword") String type) {
        String term = query.strip();
        if (term.isBlank() || term.length() > 100 || !(type.equals("keyword") || type.equals("address")))
            return ResponseEntity.badRequest().body(Map.of("message", "검색어와 검색 유형을 확인해 주세요."));
        try {
            return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                    .body(new Matches(search.provider(), search.search(term, type)));
        } catch (SearchFailure failure) {
            int code = switch (failure.status) {
                case RATE_LIMITED -> 429;
                case UPSTREAM_TIMEOUT -> 504;
                default -> 502;
            };
            return ResponseEntity.status(code).cacheControl(CacheControl.noStore()).body(Map.of("status", failure.status));
        }
    }
}
