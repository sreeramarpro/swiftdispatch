package com.swiftdispatch.shipment.service.routing;

public class RouteResult {

    private final double distanceKm;
    private final double durationSeconds;
    private final String provider;

    public RouteResult(double distanceKm, double durationSeconds, String provider) {
        this.distanceKm = distanceKm;
        this.durationSeconds = durationSeconds;
        this.provider = provider;
    }

    public double getDistanceKm() {
        return distanceKm;
    }

    public double getDurationSeconds() {
        return durationSeconds;
    }

    public String getProvider() {
        return provider;
    }
}
