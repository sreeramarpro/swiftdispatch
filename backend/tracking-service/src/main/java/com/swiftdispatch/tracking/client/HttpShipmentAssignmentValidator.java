package com.swiftdispatch.tracking.client;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class HttpShipmentAssignmentValidator implements ShipmentAssignmentValidator {

    private static final Logger log = LoggerFactory.getLogger(HttpShipmentAssignmentValidator.class);

    private final RestClient restClient;
    private final String internalSecret;

    public HttpShipmentAssignmentValidator(
            @Value("${services.shipment-service.url:http://localhost:8082}") String shipmentServiceUrl,
            @Value("${services.internal-secret:swiftdispatch-internal-secret-2026}") String internalSecret) {
        this.restClient = RestClient.builder().baseUrl(shipmentServiceUrl).build();
        this.internalSecret = internalSecret;
    }

    @Override
    public ShipmentAssignment getAssignment(String trackingNumber) {
        if (trackingNumber == null || trackingNumber.trim().isEmpty()) {
            return ShipmentAssignment.missing(trackingNumber);
        }

        try {
            ShipmentAssignment response = restClient.get()
                    .uri("/shipments/internal/assignment/{trackingNumber}", trackingNumber.trim().toUpperCase())
                    .header("X-Internal-Secret", internalSecret)
                    .retrieve()
                    .body(ShipmentAssignment.class);
            return response != null ? response : ShipmentAssignment.missing(trackingNumber);
        } catch (Exception e) {
            log.warn("Failed to retrieve shipment assignment for tracking number {}: {}", trackingNumber, e.getMessage());
            return ShipmentAssignment.missing(trackingNumber);
        }
    }
}
