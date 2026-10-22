package com.swiftdispatch.shipment.service;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;

import com.swiftdispatch.shipment.dto.AssignCourierRequest;
import com.swiftdispatch.shipment.dto.CreateShipmentRequest;
import com.swiftdispatch.shipment.dto.PricingQuoteRequest;
import com.swiftdispatch.shipment.dto.PricingQuoteResponse;
import com.swiftdispatch.shipment.dto.ShipmentAssignmentResponse;
import com.swiftdispatch.shipment.dto.ShipmentResponse;
import com.swiftdispatch.shipment.dto.UpdateShipmentStatusRequest;
import com.swiftdispatch.shipment.entity.Shipment;
import com.swiftdispatch.shipment.exception.AccessDeniedException;
import com.swiftdispatch.shipment.exception.InvalidShipmentDateException;
import com.swiftdispatch.shipment.exception.InvalidStatusTransitionException;
import com.swiftdispatch.shipment.exception.ShipmentNotFoundException;
import com.swiftdispatch.shipment.repository.ShipmentRepository;
import com.swiftdispatch.shipment.security.AuthenticatedUser;
import com.swiftdispatch.shipment.service.pricing.PricingService;

@Service
public class ShipmentService {

    public static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Kolkata");

    private final ShipmentRepository repository;
    private final PricingService pricingService;
    private final SecureRandom random = new SecureRandom();

    public ShipmentService(ShipmentRepository repository, PricingService pricingService) {
        this.repository = repository;
        this.pricingService = pricingService;
    }

    public PricingQuoteResponse calculateQuote(PricingQuoteRequest request) {
        return pricingService.calculateQuote(
                request.getPickupAddress(),
                request.getDeliveryAddress(),
                request.getWeight(),
                request.getSpeed()
        );
    }

    public String validateAndNormalizePickupDate(String pickupDate) {
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        if (pickupDate == null || pickupDate.trim().isEmpty()) {
            return today.toString();
        }

        String trimmed = pickupDate.trim();
        LocalDate parsed;
        try {
            parsed = LocalDate.parse(trimmed, DateTimeFormatter.ISO_LOCAL_DATE);
        } catch (DateTimeParseException e) {
            throw new InvalidShipmentDateException("Invalid pickup date format. Expected YYYY-MM-DD: " + pickupDate);
        }

        if (parsed.isBefore(today)) {
            throw new InvalidShipmentDateException("Pickup date cannot be in the past. Requested: " + pickupDate + ", Current business date: " + today);
        }

        return parsed.toString();
    }

    public ShipmentResponse createShipment(CreateShipmentRequest request, AuthenticatedUser user) {
        Shipment shipment = new Shipment();

        // Safe tracking number matching frontend convention SD-xxxxx
        String trackingNumber = "SD-" + (10000 + random.nextInt(90000));
        while (repository.findByTrackingNumber(trackingNumber).isPresent()) {
            trackingNumber = "SD-" + (10000 + random.nextInt(90000));
        }

        // Validate requested pickup date against business timezone
        String validatedPickupDate = validateAndNormalizePickupDate(request.getPickupDate());

        // Calculate authoritative server-side road route distance & fare
        PricingQuoteResponse quote = pricingService.calculateQuote(
                request.getPickupAddress(),
                request.getDeliveryAddress(),
                request.getWeight(),
                request.getSpeed()
        );

        shipment.setTrackingNumber(trackingNumber);
        shipment.setCustomerId(user.getUserId());
        shipment.setSenderName(request.getSenderName().trim());
        shipment.setSenderPhone(request.getSenderPhone());
        shipment.setPickupAddress(request.getPickupAddress().trim());
        shipment.setReceiverName(request.getReceiverName().trim());
        shipment.setReceiverPhone(request.getReceiverPhone());
        shipment.setDeliveryAddress(request.getDeliveryAddress().trim());
        shipment.setPackageDescription(request.getPackageDescription());
        shipment.setWeight(request.getWeight());
        shipment.setSpeed(request.getSpeed());
        shipment.setPickupDate(validatedPickupDate);

        // Stamp authoritative route distance, price, breakdown and coordinates
        shipment.setRouteDistanceKm(quote.getRouteDistanceKm());
        shipment.setFinalPrice(quote.getFinalPrice());
        shipment.setPricingVersion(quote.getPricingVersion());
        shipment.setFareBreakdown(pricingService.serializeFareBreakdown(quote.getFareBreakdown()));
        shipment.setPickupLatitude(quote.getPickupLatitude());
        shipment.setPickupLongitude(quote.getPickupLongitude());
        shipment.setDeliveryLatitude(quote.getDeliveryLatitude());
        shipment.setDeliveryLongitude(quote.getDeliveryLongitude());

        String initialStatus = "Processing";
        shipment.setStatus(initialStatus);
        shipment.setProgress(10);

        String eta = calculateEta(request.getSpeed());
        shipment.setEta(eta);

        LocalDateTime now = LocalDateTime.now();
        shipment.setCreatedAt(now);
        shipment.setUpdatedAt(now);

        Shipment saved = repository.save(shipment);
        return ShipmentResponse.fromEntity(saved);
    }

    // Preserved for legacy method signature if needed
    public Shipment createShipment(Shipment shipment) {
        if (shipment.getTrackingNumber() == null || shipment.getTrackingNumber().trim().isEmpty()) {
            shipment.setTrackingNumber("SD-" + (10000 + random.nextInt(90000)));
        }
        if (shipment.getStatus() == null) {
            shipment.setStatus("Processing");
        }
        if (shipment.getCreatedAt() == null) {
            shipment.setCreatedAt(LocalDateTime.now());
        }
        shipment.setUpdatedAt(LocalDateTime.now());
        return repository.save(shipment);
    }

    public List<ShipmentResponse> getShipments(AuthenticatedUser user) {
        List<Shipment> shipments;
        if (user.isAdmin()) {
            shipments = repository.findAll();
        } else if (user.isCourier()) {
            shipments = repository.findByAssignedCourierIdOrderByCreatedAtDesc(user.getUserId());
        } else {
            shipments = repository.findByCustomerIdOrderByCreatedAtDesc(user.getUserId());
        }
        return shipments.stream()
                .map(ShipmentResponse::fromEntity)
                .collect(Collectors.toList());
    }

    public List<Shipment> getAllShipments() {
        return repository.findAll();
    }

    public ShipmentResponse getShipmentById(Long id, AuthenticatedUser user) {
        Shipment shipment = repository.findById(id)
                .orElseThrow(() -> new ShipmentNotFoundException("Shipment not found with ID: " + id));

        validateOwnershipOrAdmin(shipment, user);
        return ShipmentResponse.fromEntity(shipment);
    }

    public ShipmentResponse getShipmentByTrackingNumber(String trackingNumber, AuthenticatedUser user) {
        Shipment shipment = repository.findByTrackingNumber(trackingNumber)
                .orElseThrow(() -> new ShipmentNotFoundException("Shipment not found with tracking number: " + trackingNumber));

        validateOwnershipOrAdmin(shipment, user);
        return ShipmentResponse.fromEntity(shipment);
    }

    public ShipmentResponse assignCourier(Long id, AssignCourierRequest request, AuthenticatedUser user) {
        if (!user.isAdmin()) {
            throw new AccessDeniedException("Only dispatchers or administrators can assign couriers");
        }

        Shipment shipment = repository.findById(id)
                .orElseThrow(() -> new ShipmentNotFoundException("Shipment not found with ID: " + id));

        String currentNorm = normalizeStatus(shipment.getStatus());
        if ("DELIVERED".equals(currentNorm) || "CANCELLED".equals(currentNorm)) {
            throw new InvalidStatusTransitionException("Cannot assign courier to a shipment in terminal state: " + toDisplayStatus(currentNorm));
        }

        if (request == null || request.getCourierId() == null) {
            shipment.setAssignedCourierId(null);
            shipment.setAssignedCourierName(null);
            shipment.setAssignedAt(null);
        } else {
            shipment.setAssignedCourierId(request.getCourierId());
            shipment.setAssignedCourierName(request.getCourierName() != null ? request.getCourierName().trim() : null);
            shipment.setAssignedAt(LocalDateTime.now());
        }

        shipment.setUpdatedAt(LocalDateTime.now());
        Shipment saved = repository.save(shipment);
        return ShipmentResponse.fromEntity(saved);
    }

    public ShipmentResponse assignCourierByTrackingNumber(String trackingNumber, AssignCourierRequest request, AuthenticatedUser user) {
        if (!user.isAdmin()) {
            throw new AccessDeniedException("Only dispatchers or administrators can assign couriers");
        }

        Shipment shipment = repository.findByTrackingNumber(trackingNumber)
                .orElseThrow(() -> new ShipmentNotFoundException("Shipment not found with tracking number: " + trackingNumber));

        String currentNorm = normalizeStatus(shipment.getStatus());
        if ("DELIVERED".equals(currentNorm) || "CANCELLED".equals(currentNorm)) {
            throw new InvalidStatusTransitionException("Cannot assign courier to a shipment in terminal state: " + toDisplayStatus(currentNorm));
        }

        if (request == null || request.getCourierId() == null) {
            shipment.setAssignedCourierId(null);
            shipment.setAssignedCourierName(null);
            shipment.setAssignedAt(null);
        } else {
            shipment.setAssignedCourierId(request.getCourierId());
            shipment.setAssignedCourierName(request.getCourierName() != null ? request.getCourierName().trim() : null);
            shipment.setAssignedAt(LocalDateTime.now());
        }

        shipment.setUpdatedAt(LocalDateTime.now());
        Shipment saved = repository.save(shipment);
        return ShipmentResponse.fromEntity(saved);
    }

    public ShipmentAssignmentResponse getAssignmentByTrackingNumber(String trackingNumber) {
        if (trackingNumber == null || trackingNumber.trim().isEmpty()) {
            return ShipmentAssignmentResponse.missing(trackingNumber);
        }

        return repository.findByTrackingNumber(trackingNumber.trim().toUpperCase())
                .or(() -> repository.findByTrackingNumber(trackingNumber.trim()))
                .map(shipment -> {
                    String norm = normalizeStatus(shipment.getStatus());
                    boolean eligible = !"DELIVERED".equals(norm) && !"CANCELLED".equals(norm);
                    return new ShipmentAssignmentResponse(
                            shipment.getTrackingNumber(),
                            shipment.getCustomerId(),
                            shipment.getAssignedCourierId(),
                            shipment.getAssignedCourierName(),
                            shipment.getStatus(),
                            true,
                            eligible
                    );
                })
                .orElseGet(() -> ShipmentAssignmentResponse.missing(trackingNumber));
    }

    public Shipment getByTrackingNumber(String trackingNumber) {
        return repository.findByTrackingNumber(trackingNumber)
                .orElseThrow(() -> new ShipmentNotFoundException("Shipment not found with tracking number: " + trackingNumber));
    }

    public ShipmentResponse updateStatus(Long id, UpdateShipmentStatusRequest request, AuthenticatedUser user) {
        Shipment shipment = repository.findById(id)
                .orElseThrow(() -> new ShipmentNotFoundException("Shipment not found with ID: " + id));

        String currentNorm = normalizeStatus(shipment.getStatus());
        String targetNorm = normalizeStatus(request.getStatus());

        // Authorization rule:
        // A customer may only cancel their own shipment when in PROCESSING status.
        // Operational transitions (IN_TRANSIT, OUT_FOR_DELIVERY, DELIVERED) require COURIER or ADMIN.
        if (!user.isAdmin() && !user.isCourier()) {
            if ("CANCELLED".equals(targetNorm)) {
                if (!shipment.getCustomerId().equals(user.getUserId())) {
                    throw new AccessDeniedException("You can only cancel your own shipments");
                }
                if (!"PROCESSING".equals(currentNorm)) {
                    throw new InvalidStatusTransitionException("Shipments can only be cancelled while in 'Processing' status");
                }
            } else {
                throw new AccessDeniedException("Only dispatchers, couriers, or administrators can update operational shipment status");
            }
        }

        if (!isTransitionAllowed(currentNorm, targetNorm)) {
            throw new InvalidStatusTransitionException(
                    "Invalid status transition from '" + toDisplayStatus(currentNorm) +
                    "' to '" + toDisplayStatus(targetNorm) + "'. Permitted transitions: " +
                    getAllowedTransitionsDescription(currentNorm)
            );
        }

        String newDisplayStatus = toDisplayStatus(targetNorm);
        shipment.setStatus(newDisplayStatus);
        shipment.setProgress(calculateProgressForStatus(targetNorm));
        shipment.setUpdatedAt(LocalDateTime.now());

        Shipment updated = repository.save(shipment);
        return ShipmentResponse.fromEntity(updated);
    }

    private void validateOwnershipOrAdmin(Shipment shipment, AuthenticatedUser user) {
        if (!user.isAdmin()) {
            boolean isOwner = shipment.getCustomerId() != null && shipment.getCustomerId().equals(user.getUserId());
            boolean isAssignedCourier = user.isCourier() && shipment.getAssignedCourierId() != null && shipment.getAssignedCourierId().equals(user.getUserId());
            if (!isOwner && !isAssignedCourier) {
                throw new AccessDeniedException("You do not have permission to view private details of this shipment");
            }
        }
    }

    public static boolean isTransitionAllowed(String currentNorm, String targetNorm) {
        if (currentNorm.equals(targetNorm)) {
            return true;
        }
        return switch (currentNorm) {
            case "PROCESSING" -> "IN_TRANSIT".equals(targetNorm) || "CANCELLED".equals(targetNorm);
            case "IN_TRANSIT" -> "OUT_FOR_DELIVERY".equals(targetNorm) || "CANCELLED".equals(targetNorm);
            case "OUT_FOR_DELIVERY" -> "DELIVERED".equals(targetNorm) || "IN_TRANSIT".equals(targetNorm);
            default -> false; // DELIVERED and CANCELLED cannot transition
        };
    }

    public static String normalizeStatus(String status) {
        if (status == null || status.trim().isEmpty()) return "PROCESSING";
        String s = status.trim().replace(" ", "_").toUpperCase();
        return switch (s) {
            case "BOOKED", "PROCESSING" -> "PROCESSING";
            case "IN_TRANSIT", "INTRANSIT" -> "IN_TRANSIT";
            case "OUT_FOR_DELIVERY", "OUT_FOR_DELIV" -> "OUT_FOR_DELIVERY";
            case "DELIVERED" -> "DELIVERED";
            case "CANCELLED", "CANCELED" -> "CANCELLED";
            default -> s;
        };
    }

    public static String toDisplayStatus(String normalizedStatus) {
        return switch (normalizedStatus) {
            case "PROCESSING" -> "Processing";
            case "IN_TRANSIT" -> "In Transit";
            case "OUT_FOR_DELIVERY" -> "Out for Delivery";
            case "DELIVERED" -> "Delivered";
            case "CANCELLED" -> "Cancelled";
            default -> normalizedStatus;
        };
    }

    private String getAllowedTransitionsDescription(String currentNorm) {
        return switch (currentNorm) {
            case "PROCESSING" -> "'In Transit', 'Cancelled'";
            case "IN_TRANSIT" -> "'Out for Delivery', 'Cancelled'";
            case "OUT_FOR_DELIVERY" -> "'Delivered', 'In Transit'";
            case "DELIVERED" -> "None (Terminal state)";
            case "CANCELLED" -> "None (Terminal state)";
            default -> "None";
        };
    }

    private int calculateProgressForStatus(String normalizedStatus) {
        return switch (normalizedStatus) {
            case "PROCESSING" -> 10;
            case "IN_TRANSIT" -> 60;
            case "OUT_FOR_DELIVERY" -> 90;
            case "DELIVERED" -> 100;
            case "CANCELLED" -> 0;
            default -> 10;
        };
    }

    private String calculateEta(String speed) {
        if (speed == null) return "In 3 days, 11:00 AM";
        return switch (speed.toLowerCase().trim()) {
            case "priority" -> "Today, 8:00 PM";
            case "express" -> "Tomorrow, 2:30 PM";
            default -> "In 3 days, 11:00 AM";
        };
    }
}
