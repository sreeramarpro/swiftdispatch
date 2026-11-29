package com.swiftdispatch.notification.dto;

import java.time.LocalDateTime;

public class SendEmailResponse {

    private boolean success;
    private String messageId;
    private String recipient;
    private String provider;
    private LocalDateTime sentAt;
    private String message;

    public SendEmailResponse() {
    }

    public SendEmailResponse(boolean success, String messageId, String recipient, String provider, LocalDateTime sentAt, String message) {
        this.success = success;
        this.messageId = messageId;
        this.recipient = recipient;
        this.provider = provider;
        this.sentAt = sentAt;
        this.message = message;
    }

    public static SendEmailResponse success(String messageId, String recipient, String provider) {
        return new SendEmailResponse(true, messageId, recipient, provider, LocalDateTime.now(), "Email delivered successfully");
    }

    public static SendEmailResponse failure(String recipient, String provider, String error) {
        return new SendEmailResponse(false, null, recipient, provider, LocalDateTime.now(), error);
    }

    public boolean isSuccess() {
        return success;
    }

    public void setSuccess(boolean success) {
        this.success = success;
    }

    public String getMessageId() {
        return messageId;
    }

    public void setMessageId(String messageId) {
        this.messageId = messageId;
    }

    public String getRecipient() {
        return recipient;
    }

    public void setRecipient(String recipient) {
        this.recipient = recipient;
    }

    public String getProvider() {
        return provider;
    }

    public void setProvider(String provider) {
        this.provider = provider;
    }

    public LocalDateTime getSentAt() {
        return sentAt;
    }

    public void setSentAt(LocalDateTime sentAt) {
        this.sentAt = sentAt;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
