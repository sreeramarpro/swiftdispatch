package com.swiftdispatch.tracking.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import com.swiftdispatch.tracking.client.ShipmentAssignment;
import com.swiftdispatch.tracking.client.ShipmentAssignmentValidator;
import com.swiftdispatch.tracking.dto.PublicTrackingEventMessage;
import com.swiftdispatch.tracking.dto.PublicTrackingResponse;
import com.swiftdispatch.tracking.dto.TrackingEventResponse;
import com.swiftdispatch.tracking.dto.UpdateTrackingRequest;
import com.swiftdispatch.tracking.entity.TrackingEvent;
import com.swiftdispatch.tracking.exception.AccessDeniedException;
import com.swiftdispatch.tracking.exception.InvalidStatusTransitionException;
import com.swiftdispatch.tracking.exception.ShipmentNotFoundException;
import com.swiftdispatch.tracking.repository.TrackingRepository;
import com.swiftdispatch.tracking.security.AuthenticatedUser;

@Service
public class TrackingService {

    private final TrackingRepository repository;
    private final SimpMessagingTemplate messagingTemplate;
    private final ShipmentAssignmentValidator assignmentValidator;

    public TrackingService(TrackingRepository repository) {
        this(repository, null, null);
    }

    public TrackingService(TrackingRepository repository, SimpMessagingTemplate messagingTemplate) {
        this(repository, messagingTemplate, null);
    }

    @Autowired
    public TrackingService(
            TrackingRepository repository,
            @Autowired(required = false) SimpMessagingTemplate messagingTemplate,
            @Autowired(required = false) ShipmentAssignmentValidator assignmentValidator) {
        this.repository = repository;
        this.messagingTemplate = messagingTemplate;
        this.assignmentValidator = assignmentValidator;
    }

    public TrackingEventResponse updateLocation(UpdateTrackingRequest request, AuthenticatedUser user) {
        if (user == null || (!user.isCourier() && !user.isAdmin())) {
            throw new AccessDeniedException("Only couriers or dispatchers can submit tracking event updates");
        }

        if (request.getTrackingNumber() == null || request.getTrackingNumber().trim().isEmpty()) {
            throw new ShipmentNotFoundException("Tracking number must be provided");
        }

        String trackingNumber = request.getTrackingNumber().trim().toUpperCase();

        if (assignmentValidator != null) {
            ShipmentAssignment assignment = assignmentValidator.getAssignment(trackingNumber);
            if (assignment == null || !assignment.exists()) {
                throw new ShipmentNotFoundException("Shipment not found with tracking number: " + trackingNumber);
            }

            if (!assignment.eligible()) {
                throw new InvalidStatusTransitionException("Cannot submit tracking updates for delivered or cancelled shipment: " + trackingNumber);
            }

            if (user.isCourier()) {
                if (assignment.assignedCourierId() == null) {
                    throw new AccessDeniedException("Shipment is not assigned to any courier");
                }
                if (!assignment.assignedCourierId().equals(user.getUserId())) {
                    throw new AccessDeniedException("Courier is not authorized to submit updates for this shipment");
                }
            }
        }

        TrackingEvent event = new TrackingEvent();
        event.setTrackingNumber(trackingNumber);
        event.setLatitude(request.getLatitude());
        event.setLongitude(request.getLongitude());
        event.setLocation(request.getLocation().trim());
        event.setStatus(request.getStatus().trim());
        event.setTimestamp(LocalDateTime.now());

        TrackingEvent saved = repository.save(event);
        broadcastTrackingEvent(saved);
        return TrackingEventResponse.fromEntity(saved);
    }

    public void broadcastTrackingEvent(TrackingEvent event) {
        if (messagingTemplate != null && event != null && event.getTrackingNumber() != null) {
            PublicTrackingEventMessage message = new PublicTrackingEventMessage(
                    event.getTrackingNumber(),
                    event.getLatitude(),
                    event.getLongitude(),
                    event.getLocation(),
                    event.getStatus(),
                    event.getTimestamp()
            );
            messagingTemplate.convertAndSend("/topic/tracking/" + event.getTrackingNumber(), message);
        }
    }

    public TrackingEvent updateLocation(TrackingEvent event) {
        if (event.getTimestamp() == null) {
            event.setTimestamp(LocalDateTime.now());
        }
        return repository.save(event);
    }

    public PublicTrackingResponse getPublicTrackingSummary(String trackingNumber) {
        String normalizedTracking = trackingNumber != null ? trackingNumber.trim().toUpperCase() : "";
        List<TrackingEvent> events = repository.findByTrackingNumberOrderByTimestampDescIdDesc(normalizedTracking);

        List<TrackingEventResponse> history = events.stream()
                .map(TrackingEventResponse::fromEntity)
                .collect(Collectors.toList());

        String latestStatus = !events.isEmpty() ? events.get(0).getStatus() : "Processing";
        String latestLocation = !events.isEmpty() ? events.get(0).getLocation() : "Origin Distribution Hub";
        Double latestLat = !events.isEmpty() ? events.get(0).getLatitude() : null;
        Double latestLng = !events.isEmpty() ? events.get(0).getLongitude() : null;
        LocalDateTime lastUpdated = !events.isEmpty() ? events.get(0).getTimestamp() : LocalDateTime.now();

        return new PublicTrackingResponse(
                normalizedTracking,
                latestStatus,
                latestLocation,
                latestLat,
                latestLng,
                lastUpdated,
                history
        );
    }

    public List<TrackingEvent> getTrackingHistory(String trackingNumber) {
        return repository.findByTrackingNumberOrderByTimestampDescIdDesc(trackingNumber);
    }
}
