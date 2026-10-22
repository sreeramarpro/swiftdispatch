package com.swiftdispatch.shipment.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.swiftdispatch.shipment.dto.AssignCourierRequest;
import com.swiftdispatch.shipment.dto.CreateShipmentRequest;
import com.swiftdispatch.shipment.dto.PricingQuoteRequest;
import com.swiftdispatch.shipment.dto.PricingQuoteResponse;
import com.swiftdispatch.shipment.dto.ShipmentAssignmentResponse;
import com.swiftdispatch.shipment.dto.ShipmentResponse;
import com.swiftdispatch.shipment.dto.UpdateShipmentStatusRequest;
import com.swiftdispatch.shipment.security.AuthenticatedUser;
import com.swiftdispatch.shipment.security.UserContext;
import com.swiftdispatch.shipment.service.ShipmentService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/shipments")
public class ShipmentController {

    private final ShipmentService service;

    public ShipmentController(ShipmentService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<ShipmentResponse> createShipment(
            @Valid @RequestBody CreateShipmentRequest request) {

        AuthenticatedUser user = UserContext.requireCurrentUser();
        ShipmentResponse created = service.createShipment(request, user);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/quote")
    public ResponseEntity<PricingQuoteResponse> getQuote(
            @Valid @RequestBody PricingQuoteRequest request) {

        return ResponseEntity.ok(service.calculateQuote(request));
    }

    @GetMapping
    public ResponseEntity<List<ShipmentResponse>> getShipments() {
        AuthenticatedUser user = UserContext.requireCurrentUser();
        return ResponseEntity.ok(service.getShipments(user));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ShipmentResponse> getShipmentById(
            @PathVariable Long id) {

        AuthenticatedUser user = UserContext.requireCurrentUser();
        return ResponseEntity.ok(service.getShipmentById(id, user));
    }

    @GetMapping("/by-tracking/{trackingNumber}")
    public ResponseEntity<ShipmentResponse> getShipmentByTrackingNumber(
            @PathVariable String trackingNumber) {

        AuthenticatedUser user = UserContext.requireCurrentUser();
        return ResponseEntity.ok(service.getShipmentByTrackingNumber(trackingNumber, user));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ShipmentResponse> updateShipmentStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateShipmentStatusRequest request) {

        AuthenticatedUser user = UserContext.requireCurrentUser();
        return ResponseEntity.ok(service.updateStatus(id, request, user));
    }

    @PatchMapping("/{id}/assign")
    public ResponseEntity<ShipmentResponse> assignCourier(
            @PathVariable Long id,
            @RequestBody(required = false) AssignCourierRequest request) {

        AuthenticatedUser user = UserContext.requireCurrentUser();
        return ResponseEntity.ok(service.assignCourier(id, request, user));
    }

    @PatchMapping("/by-tracking/{trackingNumber}/assign")
    public ResponseEntity<ShipmentResponse> assignCourierByTrackingNumber(
            @PathVariable String trackingNumber,
            @RequestBody(required = false) AssignCourierRequest request) {

        AuthenticatedUser user = UserContext.requireCurrentUser();
        return ResponseEntity.ok(service.assignCourierByTrackingNumber(trackingNumber, request, user));
    }

    @GetMapping("/internal/assignment/{trackingNumber}")
    public ResponseEntity<ShipmentAssignmentResponse> getAssignmentInternal(
            @PathVariable String trackingNumber) {

        return ResponseEntity.ok(service.getAssignmentByTrackingNumber(trackingNumber));
    }
}
