package com.swiftdispatch.notification.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.swiftdispatch.notification.dto.SendEmailRequest;
import com.swiftdispatch.notification.dto.SendEmailResponse;
import com.swiftdispatch.notification.service.email.CapturedEmailDto;
import com.swiftdispatch.notification.service.email.EmailService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/notifications")
public class EmailController {

    private final EmailService emailService;

    public EmailController(EmailService emailService) {
        this.emailService = emailService;
    }

    @PostMapping("/email/send")
    public ResponseEntity<SendEmailResponse> sendEmail(@Valid @RequestBody SendEmailRequest request) {
        SendEmailResponse response = emailService.sendEmail(request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/test/captured-emails")
    public ResponseEntity<List<CapturedEmailDto>> getCapturedEmails(
            @RequestParam(value = "recipient", required = false) String recipient) {
        if (recipient != null && !recipient.isBlank()) {
            return ResponseEntity.ok(emailService.getCapturedEmailsForRecipient(recipient));
        }
        return ResponseEntity.ok(emailService.getCapturedEmails());
    }

    @DeleteMapping("/test/captured-emails")
    public ResponseEntity<Void> clearCapturedEmails() {
        emailService.clearCapturedEmails();
        return ResponseEntity.noContent().build();
    }
}
