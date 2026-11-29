package com.swiftdispatch.shipment.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.swiftdispatch.shipment.entity.Shipment;
import com.swiftdispatch.shipment.service.ShipmentService;

@RestController
@RequestMapping("/shipments")
public class ShipmentController {

    private final ShipmentService service;

    public ShipmentController(
            ShipmentService service) {

        this.service = service;
    }

    @PostMapping
    public ResponseEntity<Shipment> createShipment(
            @RequestBody Shipment shipment) {

        return ResponseEntity.ok(
                service.createShipment(shipment)
        );
    }

    @GetMapping
    public ResponseEntity<List<Shipment>> getAllShipments() {
        return ResponseEntity.ok(
                service.getAllShipments()
        );
    }

    @GetMapping("/quote")
    public ResponseEntity<Map<String, Object>> getQuote(
            @RequestParam(required = false, defaultValue = "Mumbai") String source,
            @RequestParam(required = false, defaultValue = "Hyderabad") String destination,
            @RequestParam(required = false, defaultValue = "1.0") Double weight) {

        return ResponseEntity.ok(
                service.calculateQuote(source, destination, weight)
        );
    }

    @PostMapping("/quote")
    public ResponseEntity<Map<String, Object>> getQuotePost(
            @RequestBody Map<String, Object> payload) {

        String source = (String) payload.getOrDefault("sourceCity", payload.get("pickupAddress"));
        String destination = (String) payload.getOrDefault("destinationCity", payload.get("deliveryAddress"));
        Object wObj = payload.get("weight");
        Double weight = 1.0;
        if (wObj instanceof Number) {
            weight = ((Number) wObj).doubleValue();
        }

        return ResponseEntity.ok(
                service.calculateQuote(source != null ? source : "Mumbai", destination != null ? destination : "Delhi", weight)
        );
    }

    @GetMapping("/agent/{agentEmail}")
    public ResponseEntity<List<Shipment>> getShipmentsForAgent(
            @PathVariable String agentEmail) {

        return ResponseEntity.ok(
                service.getShipmentsForAgent(agentEmail)
        );
    }

    @PutMapping("/{trackingNumber}/assign")
    public ResponseEntity<Shipment> assignAgent(
            @PathVariable String trackingNumber,
            @RequestBody Map<String, Object> assignment) {

        String agentEmail = (String) assignment.get("agentEmail");
        String agentName = (String) assignment.get("agentName");
        Object idObj = assignment.get("agentId");
        Long agentId = null;
        if (idObj instanceof Number) {
            agentId = ((Number) idObj).longValue();
        }

        return ResponseEntity.ok(
                service.assignAgent(trackingNumber, agentEmail, agentName, agentId)
        );
    }

    @GetMapping("/{trackingNumber}")
    public ResponseEntity<Shipment> getShipment(
            @PathVariable String trackingNumber) {

        return ResponseEntity.ok(
                service.getByTrackingNumber(
                        trackingNumber
                )
        );
    }

    @GetMapping("/id/{id}")
    public ResponseEntity<Shipment> getShipmentById(
            @PathVariable Long id) {

        return ResponseEntity.ok(
                service.getById(id)
        );
    }

    @PutMapping("/{trackingNumber}")
    public ResponseEntity<Shipment> updateShipment(
            @PathVariable String trackingNumber,
            @RequestBody Shipment shipment) {

        return ResponseEntity.ok(
                service.updateShipment(trackingNumber, shipment)
        );
    }

    @PutMapping("/id/{id}")
    public ResponseEntity<Shipment> updateShipmentById(
            @PathVariable Long id,
            @RequestBody Shipment shipment) {

        return ResponseEntity.ok(
                service.updateShipmentById(id, shipment)
        );
    }

    @DeleteMapping("/{trackingNumber}")
    public ResponseEntity<Map<String, String>> deleteShipment(
            @PathVariable String trackingNumber) {

        service.deleteShipment(trackingNumber);
        return ResponseEntity.ok(
                Map.of("message", "Shipment " + trackingNumber + " deleted successfully")
        );
    }

    @DeleteMapping("/id/{id}")
    public ResponseEntity<Map<String, String>> deleteShipmentById(
            @PathVariable Long id) {

        service.deleteShipmentById(id);
        return ResponseEntity.ok(
                Map.of("message", "Shipment ID " + id + " deleted successfully")
        );
    }
}
