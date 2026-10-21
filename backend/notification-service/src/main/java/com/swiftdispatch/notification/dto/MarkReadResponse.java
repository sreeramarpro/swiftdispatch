package com.swiftdispatch.notification.dto;

public class MarkReadResponse {

    private Long id;
    private boolean read;
    private int updatedCount;
    private String message;

    public MarkReadResponse() {
    }

    public MarkReadResponse(Long id, boolean read, String message) {
        this.id = id;
        this.read = read;
        this.updatedCount = 1;
        this.message = message;
    }

    public MarkReadResponse(int updatedCount, String message) {
        this.updatedCount = updatedCount;
        this.read = true;
        this.message = message;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public boolean isRead() {
        return read;
    }

    public void setRead(boolean read) {
        this.read = read;
    }

    public int getUpdatedCount() {
        return updatedCount;
    }

    public void setUpdatedCount(int updatedCount) {
        this.updatedCount = updatedCount;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
