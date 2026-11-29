package com.swiftdispatch.auth.service;

import java.util.List;
import java.util.Optional;

import jakarta.annotation.PostConstruct;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.swiftdispatch.auth.entity.User;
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

	@PostConstruct
	public void initDefaultUsers() {
		// Ensure standard default accounts exist with predictable credentials
		seedUserIfNotExists("admin@swiftdispatch.com", "AdminPass123!", "System Admin", "+91 99999 11111", "ADMIN");
		seedUserIfNotExists("agent@swiftdispatch.com", "AgentPass123!", "Express Agent", "+91 99999 22222", "AGENT");
		seedUserIfNotExists("user@swiftdispatch.com", "UserPass123!", "Regular User", "+91 99999 33333", "USER");

		// Also update or seed test@example.com as ADMIN for convenience
		Optional<User> testUser = userRepository.findByEmail("test@example.com");
		if (testUser.isPresent()) {
			User u = testUser.get();
			if (!"ADMIN".equals(u.getRole())) {
				u.setRole("ADMIN");
				userRepository.save(u);
			}
		} else {
			seedUserIfNotExists("test@example.com", "Password123!", "Operator Admin", "+91 99999 00000", "ADMIN");
		}
	}

	private void seedUserIfNotExists(String email, String rawPassword, String name, String phone, String role) {
		if (userRepository.findByEmail(email).isEmpty()) {
			User user = new User();
			user.setEmail(email);
			user.setPassword(passwordEncoder.encode(rawPassword));
			user.setName(name);
			user.setPhone(phone);
			user.setRole(role);
			userRepository.save(user);
		}
	}

	public String register(User user) {
		if (userRepository.findByEmail(user.getEmail()).isPresent()) {
			return "Email already registered";
		}

		String rawRole = user.getRole();
		if (rawRole == null || rawRole.trim().isEmpty() || "CUSTOMER".equalsIgnoreCase(rawRole)) {
			user.setRole("USER");
		} else {
			user.setRole(rawRole.trim().toUpperCase());
		}

		String encodedPassword = passwordEncoder.encode(user.getPassword());
		user.setPassword(encodedPassword);

		userRepository.save(user);
		return "Registration successful";
	}

	public String login(String email, String password) {
		User user = userRepository.findByEmail(email)
				.orElseThrow(() -> new RuntimeException("Invalid email or password"));

		boolean passwordMatches = passwordEncoder.matches(password, user.getPassword());
		if (!passwordMatches) {
			throw new RuntimeException("Invalid email or password");
		}

		return jwtUtil.generateToken(user);
	}

	public List<User> getUsers(String role) {
		List<User> all = userRepository.findAll();
		// Strip passwords before returning
		all.forEach(u -> u.setPassword(null));
		if (role != null && !role.trim().isEmpty()) {
			String filterRole = role.trim().toUpperCase();
			return all.stream().filter(u -> filterRole.equalsIgnoreCase(u.getRole())).toList();
		}
		return all;
	}
}
