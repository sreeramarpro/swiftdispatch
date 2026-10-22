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

    @Value("${BOOTSTRAP_ADMIN_EMAIL:${app.bootstrap-admin.email:admin@swiftdispatch.com}}")
    private String bootstrapAdminEmail;

    @Value("${BOOTSTRAP_ADMIN_PASSWORD:${app.bootstrap-admin.password:}}")
    private String bootstrapAdminPassword;

    public DataInitializer(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // Package-private setter for isolated unit test scenarios
    void setBootstrapConfig(String email, String password) {
        this.bootstrapAdminEmail = email;
        this.bootstrapAdminPassword = password;
    }

    @Override
    public void run(String... args) {
        // If an administrator already exists in the database, never provision or overwrite
        if (userRepository.existsByRole("ADMIN") || userRepository.existsByRole("ROLE_ADMIN")) {
            log.debug("Administrative account(s) already exist; skipping bootstrap provisioning.");
            return;
        }

        // Only provision if a non-blank password is explicitly supplied via environment/configuration
        if (bootstrapAdminPassword == null || bootstrapAdminPassword.trim().isEmpty()) {
            log.info("No administrative accounts detected. Configure BOOTSTRAP_ADMIN_PASSWORD to initialize a system administrator.");
            return;
        }

        String normalizedEmail = (bootstrapAdminEmail != null && !bootstrapAdminEmail.trim().isEmpty())
                ? bootstrapAdminEmail.trim().toLowerCase()
                : "admin@swiftdispatch.com";

        // Preserve existing user data if an account with this email already exists
        if (userRepository.findByEmail(normalizedEmail).isPresent()) {
            log.warn("Account with email '{}' already exists without ADMIN privileges; skipping bootstrap.", normalizedEmail);
            return;
        }

        User admin = new User();
        admin.setName("System Administrator");
        admin.setEmail(normalizedEmail);
        admin.setPassword(passwordEncoder.encode(bootstrapAdminPassword.trim()));
        admin.setPhone("+91 9999999999");
        admin.setRole("ADMIN");
        userRepository.save(admin);

        log.info("Securely initialized bootstrap administrator account: {}", normalizedEmail);
    }
}
