package kr.onesearch;

import java.util.List;

interface PlaceSearch {
    String provider();
    List<FoundPlace> search(String query, String type);
}

record FoundPlace(String id, String name, double lng, double lat, String address) {}

class SearchFailure extends RuntimeException {
    final Status status;
    SearchFailure(Status status) { this.status = status; }
}
