package com.swiftdispatch.auth.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.swiftdispatch.auth.entity.User;
import com.swiftdispatch.auth.repository.UserRepository;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.default-admin.email:admin@swiftdispatch.com}")
    private String defaultAdminEmail;

    @Value("${app.default-admin.password:AdminPassword123!}")
    private String defaultAdminPassword;

    public DataInitializer(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        String normalizedEmail = defaultAdminEmail.toLowerCase().trim();
        if (userRepository.findByEmail(normalizedEmail).isEmpty()) {
            User admin = new User();
            admin.setName("System Administrator");
            admin.setEmail(normalizedEmail);
            admin.setPassword(passwordEncoder.encode(defaultAdminPassword));
            admin.setPhone("+91 9999999999");
            admin.setRole("ADMIN");
            userRepository.save(admin);
            log.info("Initialized default system administrator account: {}", normalizedEmail);
        }
    }
}
