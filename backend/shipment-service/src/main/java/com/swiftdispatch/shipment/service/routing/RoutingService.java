package com.swiftdispatch.shipment.service.routing;

public interface RoutingService {

    /**
     * Calculates the road-route distance between origin and destination coordinates.
     * Must never substitute straight-line (Euclidean / Haversine) distance.
     *
     * @param origin origin coordinates (latitude, longitude)
     * @param destination destination coordinates (latitude, longitude)
     * @return RouteResult with road-route distance in kilometers rounded to 2 decimal places
     */
    RouteResult calculateRoadRoute(GeoCoordinate origin, GeoCoordinate destination);
}
