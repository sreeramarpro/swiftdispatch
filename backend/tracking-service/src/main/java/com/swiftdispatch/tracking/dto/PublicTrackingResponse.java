package com.swiftdispatch.tracking.dto;

import java.time.LocalDateTime;
import java.util.List;

public class PublicTrackingResponse {

    private String trackingNumber;
    private String status;
    private String location;
    private Double latitude;
    private Double longitude;
    private LocalDateTime lastUpdated;
    private String eta;
    private List<TrackingEventResponse> history;

    public PublicTrackingResponse() {
    }

    public PublicTrackingResponse(String trackingNumber, String status, String location, Double latitude, Double longitude, LocalDateTime lastUpdated, List<TrackingEventResponse> history) {
        this.trackingNumber = trackingNumber;
        this.status = status;
        this.location = location;
        this.latitude = latitude;
        this.longitude = longitude;
        this.lastUpdated = lastUpdated;
        this.history = history;
    }

    public String getTrackingNumber() {
        return trackingNumber;
    }

    public void setTrackingNumber(String trackingNumber) {
        this.trackingNumber = trackingNumber;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getLocation() {
        return location;
    }

    public String getCurrentLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public String getEta() {
        return eta != null ? eta : "In transit schedule pending";
    }

    public void setEta(String eta) {
        this.eta = eta;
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

    public LocalDateTime getLastUpdated() {
        return lastUpdated;
    }

    public void setLastUpdated(LocalDateTime lastUpdated) {
        this.lastUpdated = lastUpdated;
    }

    public List<TrackingEventResponse> getHistory() {
        return history;
    }

    public void setHistory(List<TrackingEventResponse> history) {
        this.history = history;
    }
}
