package kr.onesearch;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import tools.jackson.databind.JsonNode;

final class KakaoRouteMapper {
    private KakaoRouteMapper() {}

    static Lookup lookup(JsonNode body) {
        return switch (body.path("status").asString("")) {
            case "OK" -> routes(body.path("routes"));
            case "NO_RESULTS", "STARTNODES_NULL", "ENDNODES_NULL" -> Lookup.failed(Status.NO_ROUTE);
            default -> Lookup.failed(Status.UPSTREAM_ERROR);
        };
    }

    private static Lookup routes(JsonNode array) {
        if (!array.isArray()) return Lookup.failed(Status.UPSTREAM_ERROR);
        if (array.isEmpty()) return Lookup.failed(Status.NO_ROUTE);
        var usable = new ArrayList<Route>();
        for (var node : array) {
            var route = route(node);
            if (route != null) usable.add(route);
        }
        return usable.isEmpty() ? Lookup.failed(Status.UPSTREAM_ERROR) : new Lookup(Status.OK, usable);
    }

    private static Route route(JsonNode node) {
        var properties = node.path("properties");
        var total = nonnegativeInteger(properties.path("totalTime"));
        if (total == null) return null;
        var transfers = nonnegativeInteger(properties.path("transfers"));
        var steps = node.path("steps");
        if (steps.isMissingNode() || steps.isNull() || steps.isArray() && steps.isEmpty()) {
            return new Route(total, transfers, null, List.of());
        }
        if (!steps.isArray()) return null;
        var legs = new ArrayList<Leg>();
        long walking = 0;
        boolean walkingKnown = true;
        for (var step : steps) {
            var leg = leg(step.path("properties"));
            if (leg == null) return null;
            legs.add(leg);
            if (leg.mode() == Mode.WALK) {
                if (leg.durationSeconds() == null) walkingKnown = false;
                else walking += leg.durationSeconds();
            }
        }
        Integer walk = walkingKnown && walking <= Integer.MAX_VALUE ? (int) walking : null;
        return new Route(total, transfers, walk, legs);
    }

    private static Leg leg(JsonNode step) {
        var mode = switch (step.path("type").asString("")) {
            case "WALKING" -> Mode.WALK;
            case "BUS" -> Mode.BUS;
            case "SUBWAY" -> Mode.SUBWAY;
            default -> null;
        };
        if (mode == null) return null;
        var stops = step.path("stops");
        String from = name(stops.path(0));
        String to = stops.isArray() && stops.size() >= 2 ? name(stops.path(stops.size() - 1)) : null;
        String line = mode == Mode.WALK ? null : lines(step.path("vehicles"));
        return new Leg(mode, line, from, to, nonnegativeInteger(step.path("time")));
    }

    private static String lines(JsonNode vehicles) {
        if (!vehicles.isArray()) return null;
        var names = new LinkedHashSet<String>();
        for (var vehicle : vehicles) {
            var name = name(vehicle);
            if (name != null) names.add(name);
        }
        return names.isEmpty() ? null : String.join(" / ", names);
    }

    private static String name(JsonNode node) {
        var value = node.path("name");
        if (!value.isString() || value.asString().isBlank()) return null;
        return value.asString();
    }

    private static Integer nonnegativeInteger(JsonNode value) {
        if (!value.isIntegralNumber() || !value.canConvertToInt() || value.intValue() < 0) return null;
        return value.intValue();
    }
}
