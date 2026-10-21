package com.swiftdispatch.tracking.controller;

import java.security.Principal;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import com.swiftdispatch.tracking.dto.PublicTrackingEventMessage;
import com.swiftdispatch.tracking.dto.TrackingEventResponse;
import com.swiftdispatch.tracking.dto.UpdateTrackingRequest;
import com.swiftdispatch.tracking.exception.AccessDeniedException;
import com.swiftdispatch.tracking.security.AuthenticatedUser;
import com.swiftdispatch.tracking.security.StompPrincipal;
import com.swiftdispatch.tracking.service.TrackingService;

import jakarta.validation.Valid;

@Controller
public class TrackingWebSocketController {

    private final TrackingService trackingService;
    private final SimpMessagingTemplate messagingTemplate;

    public TrackingWebSocketController(TrackingService trackingService, SimpMessagingTemplate messagingTemplate) {
        this.trackingService = trackingService;
        this.messagingTemplate = messagingTemplate;
    }

    @MessageMapping("/tracking/update")
    public void handleCourierUpdate(@Valid UpdateTrackingRequest request, Principal principal) {
        if (!(principal instanceof StompPrincipal stompPrincipal)) {
            throw new AccessDeniedException("Authentication required to submit courier tracking updates");
        }

        if (!stompPrincipal.isCourier() && !stompPrincipal.isAdmin()) {
            throw new AccessDeniedException("Only couriers or dispatchers can submit live tracking updates");
        }

        validateCoordinates(request.getLatitude(), request.getLongitude());

        AuthenticatedUser user = new AuthenticatedUser(
                stompPrincipal.getUserId(),
                stompPrincipal.getName(),
                stompPrincipal.getRole()
        );

        trackingService.updateLocation(request, user);
    }

    private void validateCoordinates(Double latitude, Double longitude) {
        if (latitude == null || latitude < -90.0 || latitude > 90.0) {
            throw new IllegalArgumentException("Latitude must be between -90.0 and 90.0");
        }
        if (longitude == null || longitude < -180.0 || longitude > 180.0) {
            throw new IllegalArgumentException("Longitude must be between -180.0 and 180.0");
        }
    }
}
