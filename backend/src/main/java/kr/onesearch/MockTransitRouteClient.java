package kr.onesearch;

import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "onesearch.transit.provider", havingValue = "mock", matchIfMissing = true)
class MockTransitRouteClient implements TransitRouteClient {
    public String provider() {
        return "MOCK";
    }

    public Lookup find(Place origin, Place destination) {
        return switch (destination.id()) {
            case "no-route" -> Lookup.failed(Status.NO_ROUTE);
            case "timeout" -> Lookup.failed(Status.UPSTREAM_TIMEOUT);
            case "error" -> Lookup.failed(Status.UPSTREAM_ERROR);
            case "limited" -> Lookup.failed(Status.RATE_LIMITED);
            default -> sampleRoutes(origin, destination);
        };
    }

    private Lookup sampleRoutes(Place origin, Place destination) {
        // Synthetic durations depend on both endpoints. They are not timetable data.
        int travel = 600 + (int) (Math.hypot(origin.lng() - destination.lng(),
                origin.lat() - destination.lat()) * 8000);
        boolean transfer = destination.id().equals("hongdae") || destination.id().equals("gangnam");
        if (destination.id().equals("yeouido")) travel += 480;
        var faster = route(origin.name(), destination.name(), travel, transfer);
        var direct = route(origin.name(), destination.name(), travel + 540, false);
        return new Lookup(Status.OK, List.of(direct, faster));
    }

    private Route route(String origin, String destination, int travel, boolean transfer) {
        var legs = new ArrayList<Leg>();
        String start = origin + " 승차장";
        String end = destination + " 하차장";
        legs.add(new Leg(Mode.WALK, null, origin, start, 160));
        if (transfer) {
            legs.add(new Leg(Mode.SUBWAY, "샘플 지하철", start, "환승센터", travel / 2));
            legs.add(new Leg(Mode.BUS, "샘플 간선버스", "환승센터", end, travel - travel / 2));
        } else {
            legs.add(new Leg(Mode.SUBWAY, "샘플 직통선", start, end, travel));
        }
        legs.add(new Leg(Mode.WALK, null, end, destination, 120));
        return new Route(travel + 280, transfer ? 1 : 0, 280, List.copyOf(legs));
    }
}
