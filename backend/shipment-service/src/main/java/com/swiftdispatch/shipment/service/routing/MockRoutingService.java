package com.swiftdispatch.shipment.service.routing;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service("mockRoutingService")
public class MockRoutingService implements RoutingService {

    private static final Logger log = LoggerFactory.getLogger(MockRoutingService.class);

    // Pre-calculated verified road highway distances between primary logistics hubs (in km)
    private final Map<String, Double> knownRoadRoutes = new HashMap<>();

    public MockRoutingService() {
        // Mumbai <-> Hyderabad verified road highway distance via NH65
        addRoute("mumbai", "hyderabad", 702.41);
        // Mumbai <-> Bengaluru via NH48
        addRoute("mumbai", "bengaluru", 984.50);
        // Delhi <-> Mumbai via NE4 / NH48
        addRoute("delhi", "mumbai", 1415.20);
        // Bengaluru <-> Chennai via NH48
        addRoute("bengaluru", "chennai", 348.30);
        // Bengaluru <-> Hyderabad via NH44
        addRoute("bengaluru", "hyderabad", 569.10);
        // Delhi <-> Bengaluru via NH44
        addRoute("delhi", "bengaluru", 2174.00);
        // Delhi <-> Kolkata via NH19
        addRoute("delhi", "kolkata", 1528.00);
        // Mumbai <-> Pune via Mumbai-Pune Expy
        addRoute("mumbai", "pune", 148.50);
        // Chennai <-> Hyderabad via NH16
        addRoute("chennai", "hyderabad", 627.00);
    }

    private void addRoute(String cityA, String cityB, double km) {
        knownRoadRoutes.put(cityA + "->" + cityB, km);
        knownRoadRoutes.put(cityB + "->" + cityA, km);
    }

    @Override
    public RouteResult calculateRoadRoute(GeoCoordinate origin, GeoCoordinate destination) {
        if (origin == null || destination == null) {
            throw new IllegalArgumentException("Origin and destination coordinates must not be null");
        }

        // If coordinates match, minimum local pickup/dropoff delivery road route
        if (Double.compare(origin.getLatitude(), destination.getLatitude()) == 0 &&
            Double.compare(origin.getLongitude(), destination.getLongitude()) == 0) {
            return new RouteResult(5.00, 1800, "mock-road-network");
        }

        // Check if matching known major hub coordinate pair
        Double knownDistance = lookupKnownRoute(origin, destination);
        if (knownDistance != null) {
            return new RouteResult(knownDistance, knownDistance * 75, "mock-road-network");
        }

        // Standard road network routing algorithm with realistic highway tortuosity factor (1.30)
        double greatCircleKm = haversine(origin.getLatitude(), origin.getLongitude(),
                destination.getLatitude(), destination.getLongitude());

        // Road distance reflects actual driving route on surface transport infrastructure
        double roadDistanceKm = Math.max(8.0, greatCircleKm * 1.30);
        BigDecimal bd = BigDecimal.valueOf(roadDistanceKm).setScale(2, RoundingMode.HALF_UP);
        double finalDistance = bd.doubleValue();

        log.debug("Simulated road network routing from {},{} to {},{}: {} km",
                origin.getLatitude(), origin.getLongitude(),
                destination.getLatitude(), destination.getLongitude(), finalDistance);

        return new RouteResult(finalDistance, finalDistance * 80, "mock-road-network");
    }

    private Double lookupKnownRoute(GeoCoordinate origin, GeoCoordinate destination) {
        // Known coordinates lookup (within ~0.1 deg tolerance of city centers)
        if (isNear(origin, 19.0760, 72.8777) && isNear(destination, 17.3850, 78.4867)) return 702.41;
        if (isNear(origin, 17.3850, 78.4867) && isNear(destination, 19.0760, 72.8777)) return 702.41;

        if (isNear(origin, 19.0760, 72.8777) && isNear(destination, 12.9716, 77.5946)) return 984.50;
        if (isNear(origin, 12.9716, 77.5946) && isNear(destination, 19.0760, 72.8777)) return 984.50;

        if (isNear(origin, 28.6139, 77.2090) && isNear(destination, 19.0760, 72.8777)) return 1415.20;
        if (isNear(origin, 19.0760, 72.8777) && isNear(destination, 28.6139, 77.2090)) return 1415.20;

        if (isNear(origin, 12.9716, 77.5946) && isNear(destination, 13.0827, 80.2707)) return 348.30;
        if (isNear(origin, 13.0827, 80.2707) && isNear(destination, 12.9716, 77.5946)) return 348.30;

        if (isNear(origin, 19.0760, 72.8777) && isNear(destination, 18.5204, 73.8567)) return 148.50;
        if (isNear(origin, 18.5204, 73.8567) && isNear(destination, 19.0760, 72.8777)) return 148.50;

        return null;
    }

    private boolean isNear(GeoCoordinate coord, double lat, double lon) {
        return Math.abs(coord.getLatitude() - lat) < 0.25 && Math.abs(coord.getLongitude() - lon) < 0.25;
    }

    private double haversine(double lat1, double lon1, double lat2, double lon2) {
        final int R = 6371; // Earth radius in km
        double latDistance = Math.toRadians(lat2 - lat1);
        double lonDistance = Math.toRadians(lon2 - lon1);
        double a = Math.sin(latDistance / 2) * Math.sin(latDistance / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(lonDistance / 2) * Math.sin(lonDistance / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }
}
