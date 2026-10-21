package com.swiftdispatch.notification.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class CreateNotificationRequest {

    @NotNull(message = "User ID is required")
    private Long userId;

    @NotBlank(message = "Title is required")
    @Size(max = 150, message = "Title must not exceed 150 characters")
    private String title;

    @NotBlank(message = "Message is required")
    @Size(max = 500, message = "Message must not exceed 500 characters")
    private String message;

    private String type = "system";

    private String trackingNumber;

    public CreateNotificationRequest() {
    }

    public CreateNotificationRequest(Long userId, String title, String message, String type, String trackingNumber) {
        this.userId = userId;
        this.title = title;
        this.message = message;
        this.type = (type != null && !type.trim().isEmpty()) ? type.trim().toLowerCase() : "system";
        this.trackingNumber = trackingNumber;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = (type != null && !type.trim().isEmpty()) ? type.trim().toLowerCase() : "system";
    }

    public String getTrackingNumber() {
        return trackingNumber;
    }

    public void setTrackingNumber(String trackingNumber) {
        this.trackingNumber = trackingNumber;
    }
}
