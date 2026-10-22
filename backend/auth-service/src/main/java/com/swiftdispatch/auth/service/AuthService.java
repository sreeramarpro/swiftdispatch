package com.swiftdispatch.auth.service;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.swiftdispatch.auth.dto.AuthResponse;
import com.swiftdispatch.auth.dto.RegisterRequest;
import com.swiftdispatch.auth.dto.UserResponse;
import com.swiftdispatch.auth.entity.User;
import com.swiftdispatch.auth.exception.EmailAlreadyExistsException;
import com.swiftdispatch.auth.exception.InvalidCredentialsException;
import com.swiftdispatch.auth.repository.UserRepository;
import com.swiftdispatch.auth.security.JwtUtil;

@Service
public class AuthService {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final JwtUtil jwtUtil;

	public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtil jwtUtil) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.jwtUtil = jwtUtil;
	}

	public UserResponse register(RegisterRequest request) {
		return register(request, null);
	}

	public UserResponse register(RegisterRequest request, String authHeader) {
		String normalizedEmail = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : "";
		if (userRepository.findByEmail(normalizedEmail).isPresent()) {
			throw new EmailAlreadyExistsException("Email already registered: " + request.getEmail());
		}

		String targetRole = (request.getRole() != null && !request.getRole().trim().isEmpty())
				? request.getRole().trim().toUpperCase()
				: "CUSTOMER";

		// Privilege escalation protection: Only active, verified administrators can assign privileged roles
		if (!"CUSTOMER".equals(targetRole)) {
			validatePrivilegedRoleAssignment(authHeader, targetRole);
		}

		User user = new User();
		user.setName(request.getName().trim());
		user.setEmail(normalizedEmail);
		user.setPassword(passwordEncoder.encode(request.getPassword()));
		user.setPhone(request.getPhone());
		user.setRole(targetRole);

		User saved = userRepository.save(user);

		return new UserResponse(
				saved.getId(),
				saved.getName(),
				saved.getEmail(),
				saved.getPhone(),
				saved.getRole()
		);
	}

	private void validatePrivilegedRoleAssignment(String authHeader, String targetRole) {
		if (authHeader == null || !authHeader.startsWith("Bearer ")) {
			throw new AccessDeniedException(
					"Self-assignment of privileged role '" + targetRole
							+ "' is prohibited. Public registration is restricted to CUSTOMER accounts.");
		}

		String token = authHeader.substring(7).trim();
		if (!jwtUtil.validateToken(token)) {
			throw new AccessDeniedException(
					"Invalid, expired, or malformed authentication token provided for privileged role assignment.");
		}

		String tokenRole = jwtUtil.extractRole(token);
		if (!"ADMIN".equalsIgnoreCase(tokenRole) && !"ROLE_ADMIN".equalsIgnoreCase(tokenRole)) {
			throw new AccessDeniedException(
					"Caller token lacks administrative privileges. Required role: ADMIN.");
		}

		String callerEmail = jwtUtil.extractEmail(token);
		if (callerEmail == null || callerEmail.trim().isEmpty()) {
			throw new AccessDeniedException(
					"Caller identity could not be verified from token claims.");
		}

		// Current-account verification: Ensure caller account exists in the database and currently holds active ADMIN status
		User caller = userRepository.findByEmail(callerEmail.trim().toLowerCase())
				.orElseThrow(() -> new AccessDeniedException(
						"Administrator account '" + callerEmail + "' no longer exists in the system."));

		if (!"ADMIN".equalsIgnoreCase(caller.getRole()) && !"ROLE_ADMIN".equalsIgnoreCase(caller.getRole())) {
			throw new AccessDeniedException(
					"Administrator account '" + callerEmail + "' has been demoted or deactivated.");
		}
	}

	// Preserved for legacy compatibility if called with raw User entity
	public String register(User user) {
		if (userRepository.findByEmail(user.getEmail()).isPresent()) {
			throw new EmailAlreadyExistsException("Email already registered: " + user.getEmail());
		}
		user.setPassword(passwordEncoder.encode(user.getPassword()));
		userRepository.save(user);
		return "Registration successful";
	}

	public AuthResponse login(String email, String password) {
		User user = userRepository.findByEmail(email != null ? email.trim().toLowerCase() : "")
				.orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

		if (!passwordEncoder.matches(password, user.getPassword())) {
			throw new InvalidCredentialsException("Invalid email or password");
		}

		String token = jwtUtil.generateToken(user.getId(), user.getEmail(), user.getRole());
		UserResponse userResponse = new UserResponse(
				user.getId(),
				user.getName(),
				user.getEmail(),
				user.getPhone(),
				user.getRole()
		);

		return new AuthResponse("Login successful", token, userResponse);
	}
}
