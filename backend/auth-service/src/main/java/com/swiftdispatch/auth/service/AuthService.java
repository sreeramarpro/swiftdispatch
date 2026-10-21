package com.swiftdispatch.auth.service;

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
		if (userRepository.findByEmail(request.getEmail()).isPresent()) {
			throw new EmailAlreadyExistsException("Email already registered: " + request.getEmail());
		}

		User user = new User();
		user.setName(request.getName().trim());
		user.setEmail(request.getEmail().trim().toLowerCase());
		user.setPassword(passwordEncoder.encode(request.getPassword()));
		user.setPhone(request.getPhone());
		user.setRole(request.getRole() != null ? request.getRole() : "CUSTOMER");

		User saved = userRepository.save(user);

		return new UserResponse(
				saved.getId(),
				saved.getName(),
				saved.getEmail(),
				saved.getPhone(),
				saved.getRole()
		);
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
