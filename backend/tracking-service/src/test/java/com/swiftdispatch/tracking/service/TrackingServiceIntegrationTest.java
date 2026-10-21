package com.swiftdispatch.tracking.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import org.mockito.Mockito;

import com.swiftdispatch.tracking.client.ShipmentAssignment;
import com.swiftdispatch.tracking.client.ShipmentAssignmentValidator;
import com.swiftdispatch.tracking.dto.PublicTrackingResponse;
import com.swiftdispatch.tracking.dto.TrackingEventResponse;
import com.swiftdispatch.tracking.dto.UpdateTrackingRequest;
import com.swiftdispatch.tracking.entity.TrackingEvent;
import com.swiftdispatch.tracking.exception.AccessDeniedException;
import com.swiftdispatch.tracking.repository.TrackingRepository;
import com.swiftdispatch.tracking.security.AuthenticatedUser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class TrackingServiceIntegrationTest {

    @Autowired
    private TrackingService trackingService;

    @Autowired
    private TrackingRepository trackingRepository;

    @MockitoBean
    private ShipmentAssignmentValidator assignmentValidator;

    private AuthenticatedUser courier;
    private AuthenticatedUser customer;

    @BeforeEach
    void setUp() {
        trackingRepository.deleteAll();
        courier = new AuthenticatedUser(201L, "courier@swiftdispatch.com", "COURIER");
        customer = new AuthenticatedUser(101L, "customer@example.com", "CUSTOMER");

        Mockito.when(assignmentValidator.getAssignment("SD-99887"))
                .thenReturn(new ShipmentAssignment("SD-99887", 101L, 201L, "Courier 201", "In Transit", true, true));
    }

    @Test
    @DisplayName("Scenario 9: Courier submits tracking telemetry update and it persists in database")
    void shouldPersistTrackingUpdateByCourier() {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                "SD-99887",
                19.0760,
                72.8777,
                "Mumbai Highway Junction",
                "In Transit"
        );

        TrackingEventResponse response = trackingService.updateLocation(request, courier);
        assertThat(response.getId()).isNotNull();
        assertThat(response.getTrackingNumber()).isEqualTo("SD-99887");
        assertThat(response.getStatus()).isEqualTo("In Transit");
        assertThat(response.getLocation()).isEqualTo("Mumbai Highway Junction");

        // Verify database persistence
        TrackingEvent persisted = trackingRepository.findById(response.getId()).orElse(null);
        assertThat(persisted).isNotNull();
        assertThat(persisted.getTrackingNumber()).isEqualTo("SD-99887");
        assertThat(persisted.getLatitude()).isEqualTo(19.0760);
        assertThat(persisted.getLongitude()).isEqualTo(72.8777);
    }

    @Test
    @DisplayName("Scenario 9 (Unauthorized): Customer role is prohibited from submitting tracking telemetry")
    void shouldRejectTrackingUpdateByCustomer() {
        UpdateTrackingRequest request = new UpdateTrackingRequest(
                "SD-99887",
                18.5204,
                73.8567,
                "Pune City Center",
                "Out for Delivery"
        );

        assertThatThrownBy(() -> trackingService.updateLocation(request, customer))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Only couriers or dispatchers");
    }

    @Test
    @DisplayName("Scenario 8: Public tracking returns timeline and coordinates without exposing customer PII")
    void shouldReturnPublicTrackingWithoutExposingCustomerPII() {
        // Seed 2 tracking events
        UpdateTrackingRequest ev1 = new UpdateTrackingRequest(
                "SD-99887",
                19.0760,
                72.8777,
                "Origin Facility, Mumbai",
                "Processing"
        );
        UpdateTrackingRequest ev2 = new UpdateTrackingRequest(
                "SD-99887",
                18.5204,
                73.8567,
                "Transit Hub, Pune",
                "In Transit"
        );
        trackingService.updateLocation(ev1, courier);
        trackingService.updateLocation(ev2, courier);

        // Query public tracking summary (no authentication required)
        PublicTrackingResponse publicSummary = trackingService.getPublicTrackingSummary("SD-99887");

        assertThat(publicSummary.getTrackingNumber()).isEqualTo("SD-99887");
        assertThat(publicSummary.getStatus()).isEqualTo("In Transit");
        assertThat(publicSummary.getLocation()).isEqualTo("Transit Hub, Pune");
        assertThat(publicSummary.getLatitude()).isEqualTo(18.5204);
        assertThat(publicSummary.getLongitude()).isEqualTo(73.8567);
        assertThat(publicSummary.getHistory()).hasSize(2);

        // Security check: Verify no customer PII exists on PublicTrackingResponse
        assertThat(publicSummary.getClass().getDeclaredFields())
                .noneMatch(f -> f.getName().toLowerCase().contains("customer") ||
                                f.getName().toLowerCase().contains("phone") ||
                                f.getName().toLowerCase().contains("email") ||
                                f.getName().toLowerCase().contains("address") && !f.getName().contains("Location"));
    }
}
