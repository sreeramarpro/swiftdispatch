package com.swiftdispatch.auth.dto;

public class UserResponse {

	private Long id;
	private String name;
	private String email;
	private String phone;
	private String role;
	private boolean emailVerified;

	public UserResponse() {
	}

	public UserResponse(Long id, String name, String email, String phone, String role) {
		this(id, name, email, phone, role, false);
	}

	public UserResponse(Long id, String name, String email, String phone, String role, boolean emailVerified) {
		this.id = id;
		this.name = name;
		this.email = email;
		this.phone = phone;
		this.role = role;
		this.emailVerified = emailVerified;
	}

	public Long getId() {
		return id;
	}

	public void setId(Long id) {
		this.id = id;
	}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public String getEmail() {
		return email;
	}

	public void setEmail(String email) {
		this.email = email;
	}

	public String getPhone() {
		return phone;
	}

	public void setPhone(String phone) {
		this.phone = phone;
	}

	public String getRole() {
		return role;
	}

	public void setRole(String role) {
		this.role = role;
	}

	public boolean isEmailVerified() {
		return emailVerified;
	}

	public void setEmailVerified(boolean emailVerified) {
		this.emailVerified = emailVerified;
	}
}
