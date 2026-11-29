package com.swiftdispatch.notification.service.email;

public record EmailMessage(
        String to,
        String subject,
        String htmlContent,
        String textContent,
        String templateType
) {}
