package com.swiftdispatch.notification.service.email;

import java.time.LocalDateTime;

public class CapturedEmailDto {

    private String messageId;
    private String recipient;
    private String subject;
    private String htmlContent;
    private String textContent;
    private String templateType;
    private LocalDateTime capturedAt;

    public CapturedEmailDto() {
    }

    public CapturedEmailDto(String messageId, String recipient, String subject, String htmlContent, String textContent, String templateType, LocalDateTime capturedAt) {
        this.messageId = messageId;
        this.recipient = recipient;
        this.subject = subject;
        this.htmlContent = htmlContent;
        this.textContent = textContent;
        this.templateType = templateType;
        this.capturedAt = capturedAt;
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

    public String getSubject() {
        return subject;
    }

    public void setSubject(String subject) {
        this.subject = subject;
    }

    public String getHtmlContent() {
        return htmlContent;
    }

    public void setHtmlContent(String htmlContent) {
        this.htmlContent = htmlContent;
    }

    public String getTextContent() {
        return textContent;
    }

    public void setTextContent(String textContent) {
        this.textContent = textContent;
    }

    public String getTemplateType() {
        return templateType;
    }

    public void setTemplateType(String templateType) {
        this.templateType = templateType;
    }

    public LocalDateTime getCapturedAt() {
        return capturedAt;
    }

    public void setCapturedAt(LocalDateTime capturedAt) {
        this.capturedAt = capturedAt;
    }
}
