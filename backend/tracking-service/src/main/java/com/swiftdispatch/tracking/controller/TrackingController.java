package com.swiftdispatch.tracking.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.swiftdispatch.tracking.entity.TrackingEvent;
import com.swiftdispatch.tracking.service.TrackingService;

@RestController
@RequestMapping("/tracking")
@CrossOrigin
public class TrackingController {

    private final TrackingService service;

    public TrackingController(
            TrackingService service) {

        this.service = service;
    }

    @PostMapping("/update")
    public ResponseEntity<TrackingEvent> updateLocation(
            @RequestBody TrackingEvent event) {

        return ResponseEntity.ok(
                service.updateLocation(event)
        );
    }

    @GetMapping("/{trackingNumber}")
    public ResponseEntity<List<TrackingEvent>>
    getTrackingHistory(
            @PathVariable String trackingNumber) {

        return ResponseEntity.ok(
                service.getTrackingHistory(
                        trackingNumber
                )
        );
    }
}