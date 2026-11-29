package com.swiftdispatch.notification.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.swiftdispatch.notification.dto.SendEmailRequest;
import com.swiftdispatch.notification.dto.SendEmailResponse;
import com.swiftdispatch.notification.exception.EmailDeliveryException;
import com.swiftdispatch.notification.service.email.EmailProvider;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@ActiveProfiles("test")
class EmailControllerTest {

    private static final String INTERNAL_SECRET = "mock-test-internal-service-secret";

    @Autowired
    private WebApplicationContext context;

    @MockitoBean
    private EmailProvider emailProvider;

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    @DisplayName("Should reject email send request when X-Internal-Secret is missing")
    void shouldRejectEmailSendWithoutSecret() throws Exception {
        SendEmailRequest request = new SendEmailRequest(
                "user@example.com",
                "Verify your account",
                "<p>Click to verify</p>",
                "Click to verify",
                "EMAIL_VERIFICATION"
        );

        mockMvc.perform(post("/notifications/email/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Should successfully send email when valid internal secret is supplied")
    void shouldSendEmailSuccessfullyWithInternalSecret() throws Exception {
        SendEmailRequest request = new SendEmailRequest(
                "test@swiftdispatch.com",
                "Verify your account",
                "<p>Click here to verify</p>",
                "Click here to verify",
                "EMAIL_VERIFICATION"
        );

        when(emailProvider.sendEmail(any())).thenReturn(
                SendEmailResponse.success("msg-123", "test@swiftdispatch.com", "smtp")
        );

        mockMvc.perform(post("/notifications/email/send")
                        .header("X-Internal-Secret", INTERNAL_SECRET)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.messageId").value("msg-123"))
                .andExpect(jsonPath("$.recipient").value("test@swiftdispatch.com"))
                .andExpect(jsonPath("$.provider").value("smtp"));
    }

    @Test
    @DisplayName("Should return 502 Bad Gateway when email provider delivery fails")
    void shouldHandleProviderDeliveryFailureGracefully() throws Exception {
        SendEmailRequest request = new SendEmailRequest(
                "fail@swiftdispatch.com",
                "Password Reset",
                "<p>Reset link</p>",
                "Reset link",
                "PASSWORD_RESET"
        );

        when(emailProvider.sendEmail(any())).thenThrow(
                new EmailDeliveryException("SMTP connection timed out")
        );

        mockMvc.perform(post("/notifications/email/send")
                        .header("X-Internal-Secret", INTERNAL_SECRET)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.status").value(502))
                .andExpect(jsonPath("$.message").value("SMTP connection timed out"));
    }

    @Test
    @DisplayName("Should allow test harness to query and clear captured emails")
    void shouldInspectAndClearCapturedEmails() throws Exception {
        mockMvc.perform(get("/notifications/test/captured-emails"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());

        mockMvc.perform(delete("/notifications/test/captured-emails"))
                .andExpect(status().isNoContent());
    }
}
