package com.swiftdispatch.notification.service.email;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import org.springframework.stereotype.Service;

@Service
public class MailCaptureService {

    private final List<CapturedEmailDto> capturedEmails = new CopyOnWriteArrayList<>();
    private static final int MAX_HISTORY = 100;

    public void capture(String messageId, String recipient, String subject, String htmlContent, String textContent, String templateType) {
        if (capturedEmails.size() >= MAX_HISTORY) {
            capturedEmails.remove(0);
        }
        capturedEmails.add(new CapturedEmailDto(
                messageId,
                recipient,
                subject,
                htmlContent,
                textContent,
                templateType,
                LocalDateTime.now()
        ));
    }

    public List<CapturedEmailDto> getCapturedEmails() {
        return Collections.unmodifiableList(new ArrayList<>(capturedEmails));
    }

    public List<CapturedEmailDto> getEmailsForRecipient(String recipient) {
        if (recipient == null) return Collections.emptyList();
        String normalized = recipient.trim().toLowerCase();
        return capturedEmails.stream()
                .filter(e -> e.getRecipient() != null && e.getRecipient().trim().toLowerCase().equals(normalized))
                .toList();
    }

    public void clear() {
        capturedEmails.clear();
    }
}
