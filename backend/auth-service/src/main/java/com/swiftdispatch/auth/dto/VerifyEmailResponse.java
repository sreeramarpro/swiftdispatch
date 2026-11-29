package com.swiftdispatch.auth.dto;

public class VerifyEmailResponse extends GenericMessageResponse {

    private String token;
    private UserResponse user;

    public VerifyEmailResponse() {
        super();
    }

    public VerifyEmailResponse(String message) {
        super(message);
    }

    public VerifyEmailResponse(String message, boolean success) {
        super(message, success);
    }

    public VerifyEmailResponse(String message, boolean success, String token, UserResponse user) {
        super(message, success);
        this.token = token;
        this.user = user;
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public UserResponse getUser() {
        return user;
    }

    public void setUser(UserResponse user) {
        this.user = user;
    }
}
