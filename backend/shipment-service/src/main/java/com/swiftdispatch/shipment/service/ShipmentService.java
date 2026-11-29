package com.swiftdispatch.shipment.service;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.swiftdispatch.shipment.entity.Shipment;
import com.swiftdispatch.shipment.repository.ShipmentRepository;

@Service
public class ShipmentService {

    private static final Logger log = LoggerFactory.getLogger(ShipmentService.class);

    private final ShipmentRepository repository;
    private final CityPricingService cityPricingService;
    private final RestClient restClient;

    public ShipmentService(
            ShipmentRepository repository,
            CityPricingService cityPricingService) {

        this.repository = repository;
        this.cityPricingService = cityPricingService;
        this.restClient = RestClient.builder().build();
    }

    public Shipment createShipment(Shipment shipment) {
        String trackingNumber = "SD" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        shipment.setTrackingNumber(trackingNumber);
        shipment.setStatus("BOOKED");
        shipment.setCreatedAt(LocalDateTime.now());

        // Normalize city names
        String srcCity = resolveCity(shipment.getSourceCity(), shipment.getPickupAddress());
        String destCity = resolveCity(shipment.getDestinationCity(), shipment.getDeliveryAddress());
        shipment.setSourceCity(srcCity);
        shipment.setDestinationCity(destCity);

        // Calculate road distance and authoritative pricing
        double distance = cityPricingService.calculateDistanceKm(srcCity, destCity);
        shipment.setDistanceKm(distance);

        double calculatedPrice = cityPricingService.calculatePrice(distance, shipment.getWeight());
        shipment.setPrice(calculatedPrice);

        Shipment saved = repository.save(shipment);

        // Immediately create initial tracking event in tracking-service
        initializeTrackingEvent(saved);

        return saved;
    }

    private String resolveCity(String explicitCity, String fullAddress) {
        if (explicitCity != null && !explicitCity.trim().isEmpty()) {
            return explicitCity.trim();
        }
        if (fullAddress != null && !fullAddress.trim().isEmpty()) {
            // If address is comma-separated, take the last part or whole string
            String[] parts = fullAddress.split(",");
            String candidate = parts[parts.length - 1].trim();
            if (!candidate.isEmpty()) {
                return candidate;
            }
            return fullAddress.trim();
        }
        return "Mumbai";
    }

    private void initializeTrackingEvent(Shipment shipment) {
        try {
            double[] coords = cityPricingService.getCoordinates(shipment.getSourceCity());
            Double lat = coords != null ? coords[0] : null;
            Double lng = coords != null ? coords[1] : null;

            Map<String, Object> event = new HashMap<>();
            event.put("trackingNumber", shipment.getTrackingNumber());
            event.put("status", "BOOKED");
            event.put("location", shipment.getSourceCity() != null ? shipment.getSourceCity() : shipment.getPickupAddress());
            if (lat != null) event.put("latitude", lat);
            if (lng != null) event.put("longitude", lng);

            restClient.post()
                    .uri("http://localhost:8083/tracking/update")
                    .body(event)
                    .retrieve()
                    .toBodilessEntity();

            log.info("Initialized tracking event for shipment {}", shipment.getTrackingNumber());
        } catch (Exception e) {
            log.warn("Could not post initial tracking event to tracking-service: {}", e.getMessage());
        }
    }

    public Map<String, Object> calculateQuote(String source, String destination, Double weight) {
        double distance = cityPricingService.calculateDistanceKm(source, destination);
        double price = cityPricingService.calculatePrice(distance, weight);

        Map<String, Object> quote = new HashMap<>();
        quote.put("sourceCity", source);
        quote.put("destinationCity", destination);
        quote.put("distanceKm", distance);
        quote.put("price", price);
        quote.put("weightKg", weight != null ? weight : 1.0);
        return quote;
    }

    public List<Shipment> getAllShipments() {
        return repository.findAll();
    }

    public List<Shipment> getShipmentsForAgent(String agentEmail) {
        return repository.findByAssignedAgentEmail(agentEmail);
    }

    public Shipment assignAgent(String trackingNumber, String agentEmail, String agentName, Long agentId) {
        Shipment existing = getByTrackingNumber(trackingNumber);
        existing.setAssignedAgentEmail(agentEmail);
        existing.setAssignedAgentName(agentName);
        existing.setAssignedAgentId(agentId);

        // If newly assigned, update status to IN_TRANSIT
        if ("BOOKED".equalsIgnoreCase(existing.getStatus())) {
            existing.setStatus("IN_TRANSIT");
        }

        Shipment saved = repository.save(existing);

        // Notify tracking-service of courier assignment
        try {
            Map<String, Object> event = new HashMap<>();
            event.put("trackingNumber", trackingNumber);
            event.put("status", "IN_TRANSIT");
            event.put("location", "Assigned to " + (agentName != null ? agentName : "Agent"));

            restClient.post()
                    .uri("http://localhost:8083/tracking/update")
                    .body(event)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception e) {
            log.warn("Could not post assignment tracking update: {}", e.getMessage());
        }

        return saved;
    }

    public Shipment getByTrackingNumber(String trackingNumber) {
        return repository.findByTrackingNumber(trackingNumber)
                .orElseThrow(() -> new RuntimeException("Shipment not found with tracking number: " + trackingNumber));
    }

    public Shipment getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Shipment not found with id: " + id));
    }

    public Shipment updateShipment(String trackingNumber, Shipment updatedData) {
        Shipment existing = getByTrackingNumber(trackingNumber);
        applyUpdates(existing, updatedData);
        return repository.save(existing);
    }

    public Shipment updateShipmentById(Long id, Shipment updatedData) {
        Shipment existing = getById(id);
        applyUpdates(existing, updatedData);
        return repository.save(existing);
    }

    public void deleteShipment(String trackingNumber) {
        Shipment existing = getByTrackingNumber(trackingNumber);
        repository.delete(existing);
    }

    public void deleteShipmentById(Long id) {
        Shipment existing = getById(id);
        repository.delete(existing);
    }

    private void applyUpdates(Shipment existing, Shipment updatedData) {
        if (updatedData.getStatus() != null) {
            existing.setStatus(updatedData.getStatus());
        }
        if (updatedData.getDeliveryAddress() != null) {
            existing.setDeliveryAddress(updatedData.getDeliveryAddress());
        }
        if (updatedData.getPickupAddress() != null) {
            existing.setPickupAddress(updatedData.getPickupAddress());
        }
        if (updatedData.getSourceCity() != null) {
            existing.setSourceCity(updatedData.getSourceCity());
        }
        if (updatedData.getDestinationCity() != null) {
            existing.setDestinationCity(updatedData.getDestinationCity());
        }
        if (updatedData.getReceiverName() != null) {
            existing.setReceiverName(updatedData.getReceiverName());
        }
        if (updatedData.getReceiverPhone() != null) {
            existing.setReceiverPhone(updatedData.getReceiverPhone());
        }
        if (updatedData.getSenderName() != null) {
            existing.setSenderName(updatedData.getSenderName());
        }
        if (updatedData.getSenderPhone() != null) {
            existing.setSenderPhone(updatedData.getSenderPhone());
        }
        if (updatedData.getPackageDescription() != null) {
            existing.setPackageDescription(updatedData.getPackageDescription());
        }
        if (updatedData.getWeight() != null) {
            existing.setWeight(updatedData.getWeight());
        }
        if (updatedData.getPrice() != null) {
            existing.setPrice(updatedData.getPrice());
        }
        if (updatedData.getAssignedAgentEmail() != null) {
            existing.setAssignedAgentEmail(updatedData.getAssignedAgentEmail());
        }
        if (updatedData.getAssignedAgentName() != null) {
            existing.setAssignedAgentName(updatedData.getAssignedAgentName());
        }
    }
}
