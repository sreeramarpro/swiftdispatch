package com.swiftdispatch.shipment.dto;

import jakarta.validation.constraints.NotBlank;

public class UpdateShipmentStatusRequest {

    @NotBlank(message = "Status is required")
    private String status;

    private String reason;

    private String location;

    public UpdateShipmentStatusRequest() {
    }

    public UpdateShipmentStatusRequest(String status) {
        this.status = status;
    }

    public UpdateShipmentStatusRequest(String status, String reason, String location) {
        this.status = status;
        this.reason = reason;
        this.location = location;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }
}
