package com.swiftdispatch.auth.config;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.swiftdispatch.auth.entity.User;
import com.swiftdispatch.auth.repository.UserRepository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DataInitializerTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    private DataInitializer dataInitializer;

    @BeforeEach
    void setUp() {
        dataInitializer = new DataInitializer(userRepository, passwordEncoder);
    }

    @Test
    @DisplayName("Should skip provisioning when bootstrap password is null or empty")
    void shouldSkipProvisioningWhenPasswordIsBlank() {
        dataInitializer.setBootstrapConfig("admin@swiftdispatch.com", "");
        when(userRepository.existsByRole("ADMIN")).thenReturn(false);
        when(userRepository.existsByRole("ROLE_ADMIN")).thenReturn(false);

        dataInitializer.run();

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("Should securely provision administrator when no admin exists and secret password is provided")
    void shouldProvisionAdminWhenNoAdminExistsAndPasswordProvided() {
        String rawPassword = "UnitTestSecretPassword#456";
        String encodedHash = "$2a$10$encodedSecureHashValue";

        dataInitializer.setBootstrapConfig("admin@swiftdispatch.com", rawPassword);
        when(userRepository.existsByRole("ADMIN")).thenReturn(false);
        when(userRepository.existsByRole("ROLE_ADMIN")).thenReturn(false);
        when(userRepository.findByEmail("admin@swiftdispatch.com")).thenReturn(Optional.empty());
        when(passwordEncoder.encode(rawPassword)).thenReturn(encodedHash);

        dataInitializer.run();

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());

        User created = captor.getValue();
        assertThat(created.getEmail()).isEqualTo("admin@swiftdispatch.com");
        assertThat(created.getRole()).isEqualTo("ADMIN");
        assertThat(created.getPassword()).isEqualTo(encodedHash);
        assertThat(created.getName()).isEqualTo("System Administrator");
        // Verify raw password was never stored directly
        assertThat(created.getPassword()).isNotEqualTo(rawPassword);
    }

    @Test
    @DisplayName("Should skip provisioning when an administrator already exists in the database")
    void shouldSkipProvisioningWhenAdminAlreadyExists() {
        dataInitializer.setBootstrapConfig("admin@swiftdispatch.com", "SomeSecret123!");
        when(userRepository.existsByRole("ADMIN")).thenReturn(true);

        dataInitializer.run();

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("Should not overwrite existing account when a non-admin user already has the bootstrap email")
    void shouldNotOverwriteNonAdminUserWithSameEmail() {
        User existingCustomer = new User();
        existingCustomer.setId(10L);
        existingCustomer.setEmail("admin@swiftdispatch.com");
        existingCustomer.setRole("CUSTOMER");

        dataInitializer.setBootstrapConfig("admin@swiftdispatch.com", "SomeSecret123!");
        when(userRepository.existsByRole("ADMIN")).thenReturn(false);
        when(userRepository.existsByRole("ROLE_ADMIN")).thenReturn(false);
        when(userRepository.findByEmail("admin@swiftdispatch.com")).thenReturn(Optional.of(existingCustomer));

        dataInitializer.run();

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("Should not silently recreate deleted administrator if bootstrap password is not provided")
    void shouldNotSilentlyRecreateDeletedAdminWithoutPassword() {
        dataInitializer.setBootstrapConfig("admin@swiftdispatch.com", null);
        when(userRepository.existsByRole("ADMIN")).thenReturn(false);
        when(userRepository.existsByRole("ROLE_ADMIN")).thenReturn(false);

        dataInitializer.run();

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("Should securely update administrator password when admin exists and forceReset is true")
    void shouldResetAdminPasswordWhenForceResetRequested() {
        String newPassword = "NewRotatedPassword#789";
        String encodedHash = "$2a$10$newlyEncodedHashValue";

        User existingAdmin = new User();
        existingAdmin.setId(211L);
        existingAdmin.setEmail("admin@swiftdispatch.com");
        existingAdmin.setRole("ADMIN");
        existingAdmin.setName("System Administrator");
        existingAdmin.setPassword("$2a$10$oldHash");

        dataInitializer.setBootstrapConfig("admin@swiftdispatch.com", newPassword, true);
        when(userRepository.existsByRole("ADMIN")).thenReturn(true);
        when(userRepository.findByEmail("admin@swiftdispatch.com")).thenReturn(Optional.of(existingAdmin));
        when(passwordEncoder.encode(newPassword)).thenReturn(encodedHash);

        dataInitializer.run();

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());

        User updated = captor.getValue();
        assertThat(updated.getId()).isEqualTo(211L);
        assertThat(updated.getEmail()).isEqualTo("admin@swiftdispatch.com");
        assertThat(updated.getPassword()).isEqualTo(encodedHash);
    }
}
