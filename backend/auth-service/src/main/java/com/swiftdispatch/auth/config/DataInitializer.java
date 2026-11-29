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

    @Value("${BOOTSTRAP_ADMIN_RESET:${app.bootstrap-admin.force-reset:false}}")
    private boolean forceResetAdmin;

    public DataInitializer(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // Package-private setter for isolated unit test scenarios
    void setBootstrapConfig(String email, String password, boolean forceReset) {
        this.bootstrapAdminEmail = email;
        this.bootstrapAdminPassword = password;
        this.forceResetAdmin = forceReset;
    }

    void setBootstrapConfig(String email, String password) {
        setBootstrapConfig(email, password, false);
    }

    @Override
    public void run(String... args) {
        String normalizedEmail = (bootstrapAdminEmail != null && !bootstrapAdminEmail.trim().isEmpty())
                ? bootstrapAdminEmail.trim().toLowerCase()
                : "admin@swiftdispatch.com";

        // If an administrator already exists in the database
        if (userRepository.existsByRole("ADMIN") || userRepository.existsByRole("ROLE_ADMIN")) {
            // If the operator explicitly requested a recovery reset with a valid non-empty password
            if (forceResetAdmin && bootstrapAdminPassword != null && !bootstrapAdminPassword.trim().isEmpty()) {
                var adminOpt = userRepository.findByEmail(normalizedEmail);
                if (adminOpt.isPresent()) {
                    User admin = adminOpt.get();
                    admin.setPassword(passwordEncoder.encode(bootstrapAdminPassword.trim()));
                    admin.setRole("ADMIN");
                    admin.setEmailVerified(true);
                    userRepository.save(admin);
                    log.info("Administrative account password securely updated for: {}", normalizedEmail);
                    return;
                }
            }
            log.debug("Administrative account(s) already exist; skipping bootstrap provisioning.");
            return;
        }

        // Only provision if a non-blank password is explicitly supplied via environment/configuration
        if (bootstrapAdminPassword == null || bootstrapAdminPassword.trim().isEmpty()) {
            log.info("No administrative accounts detected. Configure BOOTSTRAP_ADMIN_PASSWORD to initialize a system administrator.");
            return;
        }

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
        admin.setEmailVerified(true);
        userRepository.save(admin);

        log.info("Securely initialized bootstrap administrator account: {}", normalizedEmail);
    }
}
