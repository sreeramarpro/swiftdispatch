package com.swiftdispatch.shipment.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class InternalAuthInterceptor implements HandlerInterceptor {

    @Value("${internal.secret:swiftdispatch-internal-secret-2026}")
    private String expectedSecret;

    public InternalAuthInterceptor() {
    }

    public InternalAuthInterceptor(String expectedSecret) {
        this.expectedSecret = expectedSecret;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        String secretHeader = request.getHeader("X-Internal-Secret");
        if (expectedSecret != null && !expectedSecret.trim().isEmpty()) {
            if (secretHeader == null || !expectedSecret.equals(secretHeader.trim())) {
                response.setStatus(HttpStatus.FORBIDDEN.value());
                response.setContentType("application/json");
                response.getWriter().write("{\"status\":403,\"error\":\"Forbidden\",\"message\":\"Invalid or missing internal service secret\"}");
                return false;
            }
        }
        return true;
    }
}
