package com.swiftdispatch.auth.service;

import java.util.HashMap;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

@Component
public class EmailNotificationClient {

    private static final Logger log = LoggerFactory.getLogger(EmailNotificationClient.class);

    private final RestTemplate restTemplate;

    @Value("${app.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    @Value("${notification.service.url:http://localhost:8084/notifications/email/send}")
    private String notificationServiceUrl;

    @Value("${internal.secret:}")
    private String internalSecret;

    @org.springframework.beans.factory.annotation.Autowired
    public EmailNotificationClient() {
        this.restTemplate = new RestTemplate();
    }

    public EmailNotificationClient(RestTemplate restTemplate, String frontendUrl, String notificationServiceUrl, String internalSecret) {
        this.restTemplate = restTemplate;
        this.frontendUrl = frontendUrl;
        this.notificationServiceUrl = notificationServiceUrl;
        this.internalSecret = internalSecret;
    }

    public void sendVerificationEmail(String recipientEmail, String name, String rawToken) {
        String verificationUrl = frontendUrl + "/verify-email?token=" + rawToken;
        String subject = "Verify your SwiftDispatch account";

        String htmlContent = buildVerificationHtml(name, verificationUrl);
        String textContent = "Hello " + name + ",\n\n"
                + "Thank you for creating an account with SwiftDispatch. Please verify your email by visiting the following link:\n"
                + verificationUrl + "\n\n"
                + "This verification link will expire in 24 hours.\n\n"
                + "SwiftDispatch Logistics Team";

        dispatchEmail(recipientEmail, subject, htmlContent, textContent, "EMAIL_VERIFICATION");
    }

    public void sendPasswordResetEmail(String recipientEmail, String name, String rawToken) {
        String resetUrl = frontendUrl + "/reset-password?token=" + rawToken;
        String subject = "Reset your SwiftDispatch password";

        String htmlContent = buildPasswordResetHtml(name, resetUrl);
        String textContent = "Hello " + name + ",\n\n"
                + "We received a request to reset your password. Use the link below to set a new password:\n"
                + resetUrl + "\n\n"
                + "This link will expire in 15 minutes. If you did not request this, you can safely ignore this email.\n\n"
                + "SwiftDispatch Logistics Security";

        dispatchEmail(recipientEmail, subject, htmlContent, textContent, "PASSWORD_RESET");
    }

    private void dispatchEmail(String recipientEmail, String subject, String htmlContent, String textContent, String templateType) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("X-Internal-Secret", internalSecret);

            Map<String, String> body = new HashMap<>();
            body.put("to", recipientEmail);
            body.put("subject", subject);
            body.put("htmlContent", htmlContent);
            body.put("textContent", textContent);
            body.put("templateType", templateType);

            HttpEntity<Map<String, String>> entity = new HttpEntity<>(body, headers);

            ResponseEntity<String> response = restTemplate.postForEntity(notificationServiceUrl, entity, String.class);

            if (response.getStatusCode().is2xxSuccessful()) {
                log.info("Dispatched {} email notification to {}", templateType, maskEmail(recipientEmail));
            } else {
                log.warn("Notification service responded with non-2xx status for {}: {}", templateType, response.getStatusCode());
            }
        } catch (Exception e) {
            // Never print token or sensitive data into log
            log.error("Failed to dispatch {} email to {}: {}", templateType, maskEmail(recipientEmail), e.getMessage());
            // Safe handling: do not crash caller if notification service encounters transient delivery issues
        }
    }

    private String buildVerificationHtml(String name, String verificationUrl) {
        return "<!DOCTYPE html><html><head><meta charset='UTF-8'></head>"
                + "<body style='font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,sans-serif;background-color:#020617;color:#f8fafc;margin:0;padding:40px 20px;'>"
                + "<div style='max-width:560px;margin:0 auto;background-color:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:32px;'>"
                + "<div style='margin-bottom:24px;'><span style='font-size:22px;font-weight:700;color:#ffffff;'>Swift<span style='color:#3b82f6;'>Dispatch</span></span></div>"
                + "<h1 style='font-size:20px;font-weight:600;margin-top:0;color:#ffffff;'>Verify your email address</h1>"
                + "<p style='color:#94a3b8;font-size:14px;line-height:22px;'>Hello " + name + ",</p>"
                + "<p style='color:#94a3b8;font-size:14px;line-height:22px;'>Thank you for registering with SwiftDispatch. To complete your setup and enable shipment bookings, please confirm your email address below.</p>"
                + "<div style='margin:28px 0;'>"
                + "<a href='" + verificationUrl + "' style='display:inline-block;background-color:#2563eb;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:10px;'>Verify Email Address</a>"
                + "</div>"
                + "<p style='color:#64748b;font-size:12px;line-height:18px;'>Or paste this link into your browser:<br><a href='" + verificationUrl + "' style='color:#3b82f6;word-break:break-all;'>" + verificationUrl + "</a></p>"
                + "<hr style='border:0;border-top:1px solid #1e293b;margin:24px 0;'/>"
                + "<p style='color:#475569;font-size:11px;margin-bottom:0;'>This link will expire in 24 hours. If you did not create this account, no action is needed.</p>"
                + "</div></body></html>";
    }

    private String buildPasswordResetHtml(String name, String resetUrl) {
        return "<!DOCTYPE html><html><head><meta charset='UTF-8'></head>"
                + "<body style='font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",Roboto,sans-serif;background-color:#020617;color:#f8fafc;margin:0;padding:40px 20px;'>"
                + "<div style='max-width:560px;margin:0 auto;background-color:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:32px;'>"
                + "<div style='margin-bottom:24px;'><span style='font-size:22px;font-weight:700;color:#ffffff;'>Swift<span style='color:#3b82f6;'>Dispatch</span></span></div>"
                + "<h1 style='font-size:20px;font-weight:600;margin-top:0;color:#ffffff;'>Password Reset Request</h1>"
                + "<p style='color:#94a3b8;font-size:14px;line-height:22px;'>Hello " + name + ",</p>"
                + "<p style='color:#94a3b8;font-size:14px;line-height:22px;'>We received a request to reset your password for your SwiftDispatch account. Click the button below to choose a new password.</p>"
                + "<div style='margin:28px 0;'>"
                + "<a href='" + resetUrl + "' style='display:inline-block;background-color:#2563eb;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:10px;'>Reset Password</a>"
                + "</div>"
                + "<p style='color:#64748b;font-size:12px;line-height:18px;'>Or paste this link into your browser:<br><a href='" + resetUrl + "' style='color:#3b82f6;word-break:break-all;'>" + resetUrl + "</a></p>"
                + "<hr style='border:0;border-top:1px solid #1e293b;margin:24px 0;'/>"
                + "<p style='color:#ef4444;font-size:12px;line-height:18px;margin-bottom:8px;'><strong>Security Notice:</strong> This link is valid for 15 minutes only and can be used only once.</p>"
                + "<p style='color:#475569;font-size:11px;margin-bottom:0;'>If you did not request a password reset, please ignore this email or contact support if you suspect unauthorized activity.</p>"
                + "</div></body></html>";
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        int at = email.indexOf('@');
        if (at <= 2) return "*@" + email.substring(at + 1);
        return email.substring(0, 2) + "***@" + email.substring(at + 1);
    }
}
