package com.swiftdispatch.tracking.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.swiftdispatch.tracking.dto.PublicTrackingResponse;
import com.swiftdispatch.tracking.dto.TrackingEventResponse;
import com.swiftdispatch.tracking.dto.UpdateTrackingRequest;
import com.swiftdispatch.tracking.security.AuthenticatedUser;
import com.swiftdispatch.tracking.security.UserContext;
import com.swiftdispatch.tracking.service.TrackingService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/tracking")
public class TrackingController {

    private final TrackingService service;

    public TrackingController(TrackingService service) {
        this.service = service;
    }

    @PostMapping("/update")
    public ResponseEntity<TrackingEventResponse> updateLocation(
            @Valid @RequestBody UpdateTrackingRequest request) {

        AuthenticatedUser user = UserContext.requireCurrentUser();
        TrackingEventResponse response = service.updateLocation(request, user);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/{trackingNumber}")
    public ResponseEntity<PublicTrackingResponse> getPublicTracking(
            @PathVariable String trackingNumber) {

        return ResponseEntity.ok(service.getPublicTrackingSummary(trackingNumber));
    }
}
