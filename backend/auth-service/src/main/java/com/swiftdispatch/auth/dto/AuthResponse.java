package com.swiftdispatch.auth.dto;

public class AuthResponse {

	private String message;
	private String token;
	private String type = "Bearer";
	private UserResponse user;

	public AuthResponse() {
	}

	public AuthResponse(String message, String token, UserResponse user) {
		this.message = message;
		this.token = token;
		this.type = "Bearer";
		this.user = user;
	}

	public String getMessage() {
		return message;
	}

	public void setMessage(String message) {
		this.message = message;
	}

	public String getToken() {
		return token;
	}

	public void setToken(String token) {
		this.token = token;
	}

	public String getType() {
		return type;
	}

	public void setType(String type) {
		this.type = type;
	}

	public UserResponse getUser() {
		return user;
	}

	public void setUser(UserResponse user) {
		this.user = user;
	}
}
