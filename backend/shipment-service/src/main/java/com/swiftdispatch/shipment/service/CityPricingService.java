package com.swiftdispatch.shipment.service;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Service;

@Service
public class CityPricingService {

    private static final Map<String, double[]> CITY_COORDINATES = new HashMap<>();

    static {
        CITY_COORDINATES.put("mumbai", new double[]{19.0760, 72.8777});
        CITY_COORDINATES.put("delhi", new double[]{28.6139, 77.2090});
        CITY_COORDINATES.put("new delhi", new double[]{28.6139, 77.2090});
        CITY_COORDINATES.put("bangalore", new double[]{12.9716, 77.5946});
        CITY_COORDINATES.put("bengaluru", new double[]{12.9716, 77.5946});
        CITY_COORDINATES.put("hyderabad", new double[]{17.3850, 78.4867});
        CITY_COORDINATES.put("chennai", new double[]{13.0827, 80.2707});
        CITY_COORDINATES.put("kolkata", new double[]{22.5726, 88.3639});
        CITY_COORDINATES.put("pune", new double[]{18.5204, 73.8567});
        CITY_COORDINATES.put("ahmedabad", new double[]{23.0225, 72.5714});
        CITY_COORDINATES.put("jaipur", new double[]{26.9124, 75.7873});
        CITY_COORDINATES.put("kochi", new double[]{9.9312, 76.2673});
        CITY_COORDINATES.put("chandigarh", new double[]{30.7333, 76.7794});
        CITY_COORDINATES.put("lucknow", new double[]{26.8467, 80.9462});
        CITY_COORDINATES.put("surat", new double[]{21.1702, 72.8311});
        CITY_COORDINATES.put("bhopal", new double[]{23.2599, 77.4126});
        CITY_COORDINATES.put("patna", new double[]{25.5941, 85.1376});
        CITY_COORDINATES.put("indore", new double[]{22.7196, 75.8577});
        CITY_COORDINATES.put("nagpur", new double[]{21.1458, 79.0882});
        CITY_COORDINATES.put("visakhapatnam", new double[]{17.6868, 83.2185});
        CITY_COORDINATES.put("vizag", new double[]{17.6868, 83.2185});
        CITY_COORDINATES.put("coimbatore", new double[]{11.0168, 76.9558});
        CITY_COORDINATES.put("vadodara", new double[]{22.3072, 73.1812});
        CITY_COORDINATES.put("goa", new double[]{15.2993, 74.1240});
        CITY_COORDINATES.put("varanasi", new double[]{25.3176, 82.9739});
    }

    public double[] getCoordinates(String city) {
        if (city == null) return null;
        String key = city.trim().toLowerCase(Locale.ROOT);
        return CITY_COORDINATES.get(key);
    }

    public double calculateDistanceKm(String source, String destination) {
        if (source == null || destination == null) {
            return 250.0;
        }

        String s = source.trim().toLowerCase(Locale.ROOT);
        String d = destination.trim().toLowerCase(Locale.ROOT);

        if (s.equals(d)) {
            return 25.0; // Local intracity delivery
        }

        double[] coord1 = CITY_COORDINATES.get(s);
        double[] coord2 = CITY_COORDINATES.get(d);

        if (coord1 != null && coord2 != null) {
            double rawDistance = haversine(coord1[0], coord1[1], coord2[0], coord2[1]);
            // Road curvature factor ~1.25x
            return Math.round(rawDistance * 1.25 * 10.0) / 10.0;
        }

        // Deterministic fallback based on city names hash
        int hash = Math.abs((s + ":" + d).hashCode());
        double pseudoDistance = 180.0 + (hash % 850);
        return Math.round(pseudoDistance * 10.0) / 10.0;
    }

    public double calculatePrice(double distanceKm, Double weightKg) {
        double w = (weightKg != null && weightKg > 0) ? weightKg : 1.0;

        if (distanceKm <= 35.0) {
            // Local base rate
            return Math.round(120.0 + (w * 20.0));
        }

        // Distance progressive rate: Base ₹150 + ₹4.5/km + ₹25/kg
        double price = 150.0 + (distanceKm * 4.5) + (w * 25.0);
        return Math.round(price);
    }

    private double haversine(double lat1, double lon1, double lat2, double lon2) {
        final double R = 6371.0; // Earth radius in km
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);

        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) *
                Math.sin(dLon / 2) * Math.sin(dLon / 2);

        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }
}
