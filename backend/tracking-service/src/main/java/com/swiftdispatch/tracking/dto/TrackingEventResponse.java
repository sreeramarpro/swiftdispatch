package com.swiftdispatch.tracking.dto;

import java.time.LocalDateTime;

import com.swiftdispatch.tracking.entity.TrackingEvent;

public class TrackingEventResponse {

    private Long id;
    private String trackingNumber;
    private Double latitude;
    private Double longitude;
    private String location;
    private String status;
    private LocalDateTime timestamp;

    public TrackingEventResponse() {
    }

    public static TrackingEventResponse fromEntity(TrackingEvent event) {
        TrackingEventResponse response = new TrackingEventResponse();
        response.setId(event.getId());
        response.setTrackingNumber(event.getTrackingNumber());
        response.setLatitude(event.getLatitude());
        response.setLongitude(event.getLongitude());
        response.setLocation(event.getLocation());
        response.setStatus(event.getStatus());
        response.setTimestamp(event.getTimestamp());
        return response;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getTrackingNumber() {
        return trackingNumber;
    }

    public void setTrackingNumber(String trackingNumber) {
        this.trackingNumber = trackingNumber;
    }

    public Double getLatitude() {
        return latitude;
    }

    public void setLatitude(Double latitude) {
        this.latitude = latitude;
    }

    public Double getLongitude() {
        return longitude;
    }

    public void setLongitude(Double longitude) {
        this.longitude = longitude;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public LocalDateTime getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(LocalDateTime timestamp) {
        this.timestamp = timestamp;
    }
}
