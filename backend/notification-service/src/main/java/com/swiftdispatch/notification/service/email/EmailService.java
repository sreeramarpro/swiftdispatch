package com.swiftdispatch.notification.service.email;

import java.util.List;

import org.springframework.stereotype.Service;

import com.swiftdispatch.notification.dto.SendEmailRequest;
import com.swiftdispatch.notification.dto.SendEmailResponse;

@Service
public class EmailService {

    private final EmailProvider emailProvider;
    private final MailCaptureService mailCaptureService;

    public EmailService(EmailProvider emailProvider, MailCaptureService mailCaptureService) {
        this.emailProvider = emailProvider;
        this.mailCaptureService = mailCaptureService;
    }

    public SendEmailResponse sendEmail(SendEmailRequest request) {
        EmailMessage message = new EmailMessage(
                request.getTo(),
                request.getSubject(),
                request.getHtmlContent(),
                request.getTextContent(),
                request.getTemplateType()
        );

        return emailProvider.sendEmail(message);
    }

    public List<CapturedEmailDto> getCapturedEmails() {
        return mailCaptureService.getCapturedEmails();
    }

    public List<CapturedEmailDto> getCapturedEmailsForRecipient(String recipient) {
        return mailCaptureService.getEmailsForRecipient(recipient);
    }

    public void clearCapturedEmails() {
        mailCaptureService.clear();
    }
}
