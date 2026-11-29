package com.swiftdispatch.tracking.service;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.swiftdispatch.tracking.entity.TrackingEvent;
import com.swiftdispatch.tracking.repository.TrackingRepository;

@Service
public class TrackingService {

    private static final Logger log = LoggerFactory.getLogger(TrackingService.class);

    private static final Map<String, double[]> KNOWN_COORDS = new HashMap<>();
    static {
        KNOWN_COORDS.put("mumbai", new double[]{19.0760, 72.8777});
        KNOWN_COORDS.put("delhi", new double[]{28.6139, 77.2090});
        KNOWN_COORDS.put("bangalore", new double[]{12.9716, 77.5946});
        KNOWN_COORDS.put("bengaluru", new double[]{12.9716, 77.5946});
        KNOWN_COORDS.put("hyderabad", new double[]{17.3850, 78.4867});
        KNOWN_COORDS.put("chennai", new double[]{13.0827, 80.2707});
        KNOWN_COORDS.put("kolkata", new double[]{22.5726, 88.3639});
        KNOWN_COORDS.put("pune", new double[]{18.5204, 73.8567});
        KNOWN_COORDS.put("ahmedabad", new double[]{23.0225, 72.5714});
        KNOWN_COORDS.put("jaipur", new double[]{26.9124, 75.7873});
        KNOWN_COORDS.put("kochi", new double[]{9.9312, 76.2673});
    }

    private final TrackingRepository repository;
    private final RestClient restClient;

    public TrackingService(
            TrackingRepository repository) {

        this.repository = repository;
        this.restClient = RestClient.builder().build();
    }

    public TrackingEvent updateLocation(
            TrackingEvent event) {

        if (event.getTimestamp() == null) {
            event.setTimestamp(LocalDateTime.now());
        }

        // Auto populate coordinates if location is known city and coords are missing
        if ((event.getLatitude() == null || event.getLongitude() == null) && event.getLocation() != null) {
            String locLower = event.getLocation().trim().toLowerCase(Locale.ROOT);
            for (Map.Entry<String, double[]> entry : KNOWN_COORDS.entrySet()) {
                if (locLower.contains(entry.getKey())) {
                    event.setLatitude(entry.getValue()[0]);
                    event.setLongitude(entry.getValue()[1]);
                    break;
                }
            }
        }

        return repository.save(event);
    }

    public List<TrackingEvent> getTrackingHistory(
            String trackingNumber) {

        List<TrackingEvent> events = repository
                .findByTrackingNumberOrderByTimestampDesc(
                        trackingNumber
                );

        if (!events.isEmpty()) {
            return events;
        }

        // Fallback: if no events recorded yet, query shipment-service and auto-seed initial event
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> shipment = restClient.get()
                    .uri("http://localhost:8082/shipments/{trackingNumber}", trackingNumber)
                    .retrieve()
                    .body(Map.class);

            if (shipment != null) {
                TrackingEvent initial = new TrackingEvent();
                initial.setTrackingNumber(trackingNumber);
                String status = (String) shipment.getOrDefault("status", "BOOKED");
                initial.setStatus(status);

                String city = (String) shipment.get("sourceCity");
                if (city == null || city.isEmpty()) {
                    city = (String) shipment.get("pickupAddress");
                }
                initial.setLocation(city != null ? city : "Origin Distribution Facility");
                initial.setTimestamp(LocalDateTime.now());

                if (city != null) {
                    double[] coords = KNOWN_COORDS.get(city.trim().toLowerCase(Locale.ROOT));
                    if (coords != null) {
                        initial.setLatitude(coords[0]);
                        initial.setLongitude(coords[1]);
                    }
                }

                repository.save(initial);
                log.info("Auto-seeded initial tracking event for shipment {}", trackingNumber);
                return List.of(initial);
            }
        } catch (Exception e) {
            log.debug("No shipment found in shipment-service for {}: {}", trackingNumber, e.getMessage());
        }

        return events;
    }
}
