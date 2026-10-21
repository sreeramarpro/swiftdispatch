package com.swiftdispatch.shipment.security;

public class AuthenticatedUser {

    private final Long userId;
    private final String email;
    private final String role;

    public AuthenticatedUser(Long userId, String email, String role) {
        this.userId = userId;
        this.email = email;
        this.role = (role != null && !role.trim().isEmpty()) ? role.trim().toUpperCase() : "CUSTOMER";
    }

    public Long getUserId() {
        return userId;
    }

    public String getEmail() {
        return email;
    }

    public String getRole() {
        return role;
    }

    public boolean isAdmin() {
        return "ADMIN".equalsIgnoreCase(role) || "ROLE_ADMIN".equalsIgnoreCase(role);
    }

    public boolean isCourier() {
        return "COURIER".equalsIgnoreCase(role) || "ROLE_COURIER".equalsIgnoreCase(role);
    }
}
