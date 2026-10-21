package com.swiftdispatch.tracking.security;

import java.security.Principal;

public class StompPrincipal implements Principal {

    private final String name;
    private final Long userId;
    private final String role;

    public StompPrincipal(String name, Long userId, String role) {
        this.name = name;
        this.userId = userId;
        this.role = role != null ? role.toUpperCase() : "CUSTOMER";
    }

    @Override
    public String getName() {
        return name;
    }

    public Long getUserId() {
        return userId;
    }

    public String getRole() {
        return role;
    }

    public boolean isCourier() {
        return "COURIER".equalsIgnoreCase(role) || "ROLE_COURIER".equalsIgnoreCase(role);
    }

    public boolean isAdmin() {
        return "ADMIN".equalsIgnoreCase(role) || "ROLE_ADMIN".equalsIgnoreCase(role);
    }
}
