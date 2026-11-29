package com.swiftdispatch.auth.dto;

public class GenericMessageResponse {

    private String message;
    private boolean success = true;

    public GenericMessageResponse() {
    }

    public GenericMessageResponse(String message) {
        this.message = message;
        this.success = true;
    }

    public GenericMessageResponse(String message, boolean success) {
        this.message = message;
        this.success = success;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public boolean isSuccess() {
        return success;
    }

    public void setSuccess(boolean success) {
        this.success = success;
    }
}
