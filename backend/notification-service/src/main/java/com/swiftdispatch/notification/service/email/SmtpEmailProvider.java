package com.swiftdispatch.notification.service.email;

import java.io.UnsupportedEncodingException;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

import com.swiftdispatch.notification.dto.SendEmailResponse;
import com.swiftdispatch.notification.exception.EmailDeliveryException;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;

@Component
public class SmtpEmailProvider implements EmailProvider {

    private static final Logger log = LoggerFactory.getLogger(SmtpEmailProvider.class);

    private final JavaMailSender javaMailSender;
    private final MailCaptureService mailCaptureService;

    @Value("${app.mail.from:no-reply@swiftdispatch.com}")
    private String fromAddress;

    @Value("${app.mail.sender-name:SwiftDispatch Support}")
    private String senderName;

    @Value("${app.mail.enabled:true}")
    private boolean mailEnabled;

    public SmtpEmailProvider(JavaMailSender javaMailSender, MailCaptureService mailCaptureService) {
        this.javaMailSender = javaMailSender;
        this.mailCaptureService = mailCaptureService;
    }

    @Override
    public SendEmailResponse sendEmail(EmailMessage message) throws EmailDeliveryException {
        if (!mailEnabled) {
            log.warn("Email delivery is disabled via app.mail.enabled=false. Suppressing delivery to: {}", maskEmail(message.to()));
            return SendEmailResponse.failure(message.to(), getProviderName(), "Email delivery is disabled");
        }

        String messageId = UUID.randomUUID().toString();

        try {
            MimeMessage mimeMessage = javaMailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");

            try {
                helper.setFrom(new InternetAddress(fromAddress, senderName));
            } catch (UnsupportedEncodingException e) {
                helper.setFrom(fromAddress);
            }

            helper.setTo(message.to());
            helper.setSubject(message.subject());

            String textPart = message.textContent() != null && !message.textContent().isBlank()
                    ? message.textContent()
                    : "Please view this message in an HTML-compatible email client.";

            helper.setText(textPart, message.htmlContent());

            // Real SMTP network delivery
            javaMailSender.send(mimeMessage);

            // Record in test/dev capture buffer
            mailCaptureService.capture(
                    messageId,
                    message.to(),
                    message.subject(),
                    message.htmlContent(),
                    message.textContent(),
                    message.templateType()
            );

            log.info("Successfully dispatched email [type={}] via SMTP to recipient: {}",
                    message.templateType(), maskEmail(message.to()));

            return SendEmailResponse.success(messageId, message.to(), getProviderName());

        } catch (MailException | MessagingException e) {
            // Securely log error message without exposing any sensitive tokens or secrets
            log.error("Failed to deliver email via SMTP provider to {}: {}", maskEmail(message.to()), e.getMessage());
            throw new EmailDeliveryException("SMTP email delivery failed: " + e.getMessage(), e);
        }
    }

    @Override
    public String getProviderName() {
        return "smtp";
    }

    @Override
    public boolean isAvailable() {
        return mailEnabled && javaMailSender != null;
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        int at = email.indexOf('@');
        if (at <= 2) return "*@" + email.substring(at + 1);
        return email.substring(0, 2) + "***@" + email.substring(at + 1);
    }
}
