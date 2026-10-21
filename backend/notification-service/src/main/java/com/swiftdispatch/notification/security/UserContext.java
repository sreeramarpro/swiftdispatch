package com.swiftdispatch.notification.security;

public final class UserContext {

    private static final ThreadLocal<AuthenticatedUser> CURRENT_USER = new ThreadLocal<>();

    private UserContext() {
    }

    public static void setCurrentUser(AuthenticatedUser user) {
        CURRENT_USER.set(user);
    }

    public static AuthenticatedUser getCurrentUser() {
        return CURRENT_USER.get();
    }

    public static AuthenticatedUser requireCurrentUser() {
        AuthenticatedUser user = CURRENT_USER.get();
        if (user == null) {
            throw new SecurityException("Authentication required: no user context found in current request");
        }
        return user;
    }

    public static void clear() {
        CURRENT_USER.remove();
    }
}
