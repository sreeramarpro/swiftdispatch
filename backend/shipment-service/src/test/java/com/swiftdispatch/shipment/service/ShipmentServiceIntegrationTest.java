package com.swiftdispatch.shipment.service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import com.swiftdispatch.shipment.dto.AssignCourierRequest;
import com.swiftdispatch.shipment.dto.CreateShipmentRequest;
import com.swiftdispatch.shipment.dto.PricingQuoteRequest;
import com.swiftdispatch.shipment.dto.PricingQuoteResponse;
import com.swiftdispatch.shipment.dto.ShipmentAssignmentResponse;
import com.swiftdispatch.shipment.dto.ShipmentResponse;
import com.swiftdispatch.shipment.dto.UpdateShipmentStatusRequest;
import com.swiftdispatch.shipment.entity.Shipment;
import com.swiftdispatch.shipment.exception.AccessDeniedException;
import com.swiftdispatch.shipment.exception.InvalidShipmentDateException;
import com.swiftdispatch.shipment.exception.InvalidStatusTransitionException;
import com.swiftdispatch.shipment.repository.ShipmentRepository;
import com.swiftdispatch.shipment.security.AuthenticatedUser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ShipmentServiceIntegrationTest {

    @Autowired
    private ShipmentService shipmentService;

    @Autowired
    private ShipmentRepository shipmentRepository;

    private AuthenticatedUser customer1;
    private AuthenticatedUser customer2;
    private AuthenticatedUser courier;
    private AuthenticatedUser admin;

    @BeforeEach
    void setUp() {
        shipmentRepository.deleteAll();
        customer1 = new AuthenticatedUser(1001L, "cust1@example.com", "CUSTOMER");
        customer2 = new AuthenticatedUser(1002L, "cust2@example.com", "CUSTOMER");
        courier = new AuthenticatedUser(2001L, "courier@example.com", "COURIER");
        admin = new AuthenticatedUser(3001L, "admin@example.com", "ADMIN");
    }

    @Test
    @DisplayName("Email Verification Gate: Unverified customer cannot create shipments")
    void shouldRejectShipmentCreationWhenCustomerEmailUnverified() {
        AuthenticatedUser unverifiedCustomer = new AuthenticatedUser(1003L, "unverified@example.com", "CUSTOMER", false);

        CreateShipmentRequest request = new CreateShipmentRequest(
                "Sender",
                "Indiranagar, Bangalore",
                "Receiver",
                "Whitefield, Bangalore",
                2.5
        );

        assertThatThrownBy(() -> shipmentService.createShipment(request, unverifiedCustomer))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Email verification required");
    }

    @Test
    @DisplayName("Scenarios 4 & 5: Book shipment, verify tracking number generation, and verify persistence in database")
    void shouldBookShipmentAndPersistInDatabase() {
        CreateShipmentRequest request = new CreateShipmentRequest(
                "Alice Sender",
                "Mumbai Central Logistics Hub",
                "Bob Receiver",
                "Bengaluru Delivery Center",
                3.5
        );
        request.setSpeed("express");

        ShipmentResponse created = shipmentService.createShipment(request, customer1);

        assertThat(created.getId()).isNotNull();
        assertThat(created.getTrackingNumber()).matches("^SD-\\d{5}$");
        assertThat(created.getStatus()).isEqualTo("Processing");
        assertThat(created.getProgress()).isEqualTo(10);
        assertThat(created.getSenderName()).isEqualTo("Alice Sender");
        assertThat(created.getPickupAddress()).isEqualTo("Mumbai Central Logistics Hub");

        // Verify database persistence
        Shipment persisted = shipmentRepository.findById(created.getId()).orElse(null);
        assertThat(persisted).isNotNull();
        assertThat(persisted.getTrackingNumber()).isEqualTo(created.getTrackingNumber());
        assertThat(persisted.getCustomerId()).isEqualTo(1001L);
        assertThat(persisted.getWeight()).isEqualTo(3.5);

        // Retrieve through service
        ShipmentResponse retrieved = shipmentService.getShipmentById(created.getId(), customer1);
        assertThat(retrieved.getId()).isEqualTo(created.getId());
        assertThat(retrieved.getTrackingNumber()).isEqualTo(created.getTrackingNumber());
    }

    @Test
    @DisplayName("Scenario 6: Customer 2 cannot access Customer 1's private shipment (Resource-Level Isolation)")
    void shouldPreventUnauthorizedCustomerFromAccessingPrivateShipment() {
        CreateShipmentRequest request = new CreateShipmentRequest(
                "Customer One",
                "Origin Address",
                "Receiver One",
                "Destination Address",
                2.0
        );

        ShipmentResponse created = shipmentService.createShipment(request, customer1);

        // Customer 1 can access
        assertThat(shipmentService.getShipmentById(created.getId(), customer1)).isNotNull();

        // Customer 2 attempting access MUST throw AccessDeniedException
        assertThatThrownBy(() -> shipmentService.getShipmentById(created.getId(), customer2))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("permission to view private details");

        // Customer 2 by tracking number must also be denied
        assertThatThrownBy(() -> shipmentService.getShipmentByTrackingNumber(created.getTrackingNumber(), customer2))
                .isInstanceOf(AccessDeniedException.class);

        // Admin CAN access Customer 1's shipment
        ShipmentResponse adminView = shipmentService.getShipmentById(created.getId(), admin);
        assertThat(adminView.getId()).isEqualTo(created.getId());
    }

    @Test
    @DisplayName("Scenario 7: State machine transitions, role enforcement, and invalid transition rejections")
    void shouldEnforceStatusTransitionsAndRoleRules() {
        CreateShipmentRequest request = new CreateShipmentRequest(
                "Sender",
                "Hub A",
                "Receiver",
                "Hub B",
                1.5
        );
        ShipmentResponse shipment = shipmentService.createShipment(request, customer1);

        // 1. Customer cannot perform operational transition Processing -> In Transit
        UpdateShipmentStatusRequest inTransitReq = new UpdateShipmentStatusRequest("In Transit");
        assertThatThrownBy(() -> shipmentService.updateStatus(shipment.getId(), inTransitReq, customer1))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Only dispatchers, couriers, or administrators");

        // 2. Courier CAN transition Processing -> In Transit
        ShipmentResponse inTransit = shipmentService.updateStatus(shipment.getId(), inTransitReq, courier);
        assertThat(inTransit.getStatus()).isEqualTo("In Transit");
        assertThat(inTransit.getProgress()).isEqualTo(60);

        // 3. Customer cannot cancel once in transit
        UpdateShipmentStatusRequest cancelReq = new UpdateShipmentStatusRequest("Cancelled");
        assertThatThrownBy(() -> shipmentService.updateStatus(shipment.getId(), cancelReq, customer1))
                .isInstanceOf(InvalidStatusTransitionException.class)
                .hasMessageContaining("Processing");

        // 4. Courier advances In Transit -> Out for Delivery -> Delivered
        UpdateShipmentStatusRequest outForDeliveryReq = new UpdateShipmentStatusRequest("Out for Delivery");
        ShipmentResponse outForDelivery = shipmentService.updateStatus(shipment.getId(), outForDeliveryReq, courier);
        assertThat(outForDelivery.getStatus()).isEqualTo("Out for Delivery");
        assertThat(outForDelivery.getProgress()).isEqualTo(90);

        UpdateShipmentStatusRequest deliveredReq = new UpdateShipmentStatusRequest("Delivered");
        ShipmentResponse delivered = shipmentService.updateStatus(shipment.getId(), deliveredReq, courier);
        assertThat(delivered.getStatus()).isEqualTo("Delivered");
        assertThat(delivered.getProgress()).isEqualTo(100);

        // 5. Terminal state: attempting transition Delivered -> In Transit is rejected
        assertThatThrownBy(() -> shipmentService.updateStatus(shipment.getId(), inTransitReq, courier))
                .isInstanceOf(InvalidStatusTransitionException.class)
                .hasMessageContaining("Invalid status transition");
    }

    @Test
    @DisplayName("Scenario 6 (Listing): Customer only retrieves their own shipments in list query")
    void shouldFilterShipmentListByUserOwnership() {
        CreateShipmentRequest req1 = new CreateShipmentRequest("Sender 1", "Orig 1", "Rec 1", "Dest 1", 1.0);
        CreateShipmentRequest req2 = new CreateShipmentRequest("Sender 2", "Orig 2", "Rec 2", "Dest 2", 2.0);

        shipmentService.createShipment(req1, customer1);
        shipmentService.createShipment(req2, customer2);

        List<ShipmentResponse> cust1List = shipmentService.getShipments(customer1);
        assertThat(cust1List).hasSize(1);
        assertThat(cust1List.get(0).getSenderName()).isEqualTo("Sender 1");

        List<ShipmentResponse> cust2List = shipmentService.getShipments(customer2);
        assertThat(cust2List).hasSize(1);
        assertThat(cust2List.get(0).getSenderName()).isEqualTo("Sender 2");

        List<ShipmentResponse> adminList = shipmentService.getShipments(admin);
        assertThat(adminList).hasSize(2);
    }

    @Test
    @DisplayName("Phase 6B: Admin assigns courier to active shipment, verifies persistence and assignment retrieval")
    void shouldAllowAdminToAssignAndUnassignCourier() {
        CreateShipmentRequest req = new CreateShipmentRequest("Sender", "Hub A", "Receiver", "Hub B", 2.0);
        ShipmentResponse created = shipmentService.createShipment(req, customer1);

        // Initially unassigned
        assertThat(created.getAssignedCourierId()).isNull();
        assertThat(created.getAssignedCourierName()).isNull();
        assertThat(created.getAssignedAt()).isNull();

        // Admin assigns courier 2001L
        AssignCourierRequest assignReq = new AssignCourierRequest(2001L, "Dave Courier");
        ShipmentResponse assigned = shipmentService.assignCourier(created.getId(), assignReq, admin);

        assertThat(assigned.getAssignedCourierId()).isEqualTo(2001L);
        assertThat(assigned.getAssignedCourierName()).isEqualTo("Dave Courier");
        assertThat(assigned.getAssignedAt()).isNotNull();

        // Verify inter-service internal assignment query
        ShipmentAssignmentResponse assignmentInternal = shipmentService.getAssignmentByTrackingNumber(created.getTrackingNumber());
        assertThat(assignmentInternal.exists()).isTrue();
        assertThat(assignmentInternal.eligible()).isTrue();
        assertThat(assignmentInternal.assignedCourierId()).isEqualTo(2001L);
        assertThat(assignmentInternal.assignedCourierName()).isEqualTo("Dave Courier");

        // Admin unassigns courier (null courierId)
        AssignCourierRequest unassignReq = new AssignCourierRequest(null, null);
        ShipmentResponse unassigned = shipmentService.assignCourier(created.getId(), unassignReq, admin);

        assertThat(unassigned.getAssignedCourierId()).isNull();
        assertThat(unassigned.getAssignedCourierName()).isNull();
        assertThat(unassigned.getAssignedAt()).isNull();

        ShipmentAssignmentResponse assignmentAfterUnassign = shipmentService.getAssignmentByTrackingNumber(created.getTrackingNumber());
        assertThat(assignmentAfterUnassign.exists()).isTrue();
        assertThat(assignmentAfterUnassign.eligible()).isTrue();
        assertThat(assignmentAfterUnassign.assignedCourierId()).isNull();
    }

    @Test
    @DisplayName("Phase 6B: Non-admin users cannot assign couriers")
    void shouldRejectNonAdminAssignmentAttempts() {
        CreateShipmentRequest req = new CreateShipmentRequest("Sender", "Hub A", "Receiver", "Hub B", 2.0);
        ShipmentResponse created = shipmentService.createShipment(req, customer1);

        AssignCourierRequest assignReq = new AssignCourierRequest(2001L, "Dave Courier");

        // Customer cannot assign
        assertThatThrownBy(() -> shipmentService.assignCourier(created.getId(), assignReq, customer1))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Only dispatchers or administrators");

        // Courier cannot assign
        assertThatThrownBy(() -> shipmentService.assignCourier(created.getId(), assignReq, courier))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Only dispatchers or administrators");
    }

    @Test
    @DisplayName("Phase 6B: Cannot assign courier to terminal shipment")
    void shouldRejectAssignmentToTerminalShipment() {
        CreateShipmentRequest req = new CreateShipmentRequest("Sender", "Hub A", "Receiver", "Hub B", 2.0);
        ShipmentResponse created = shipmentService.createShipment(req, customer1);

        // Cancel the shipment
        shipmentService.updateStatus(created.getId(), new UpdateShipmentStatusRequest("Cancelled"), customer1);

        AssignCourierRequest assignReq = new AssignCourierRequest(2001L, "Dave Courier");
        assertThatThrownBy(() -> shipmentService.assignCourier(created.getId(), assignReq, admin))
                .isInstanceOf(InvalidStatusTransitionException.class)
                .hasMessageContaining("Cannot assign courier to a shipment in terminal state");

        // Internal assignment check marks eligible = false
        ShipmentAssignmentResponse assignment = shipmentService.getAssignmentByTrackingNumber(created.getTrackingNumber());
        assertThat(assignment.exists()).isTrue();
        assertThat(assignment.eligible()).isFalse();
    }

    @Test
    @DisplayName("Phase 6B: Courier listing only returns shipments assigned to that courier")
    void shouldFilterShipmentsByCourierAssignment() {
        CreateShipmentRequest req1 = new CreateShipmentRequest("Sender 1", "Hub A", "Receiver 1", "Hub B", 1.0);
        CreateShipmentRequest req2 = new CreateShipmentRequest("Sender 2", "Hub A", "Receiver 2", "Hub B", 1.0);

        ShipmentResponse s1 = shipmentService.createShipment(req1, customer1);
        ShipmentResponse s2 = shipmentService.createShipment(req2, customer2);

        // Assign s1 to courier (2001L)
        shipmentService.assignCourier(s1.getId(), new AssignCourierRequest(2001L, "Dave Courier"), admin);

        // Courier listing returns only s1
        List<ShipmentResponse> courierShipments = shipmentService.getShipments(courier);
        assertThat(courierShipments).hasSize(1);
        assertThat(courierShipments.get(0).getId()).isEqualTo(s1.getId());

        // Courier can view details of s1
        ShipmentResponse details = shipmentService.getShipmentById(s1.getId(), courier);
        assertThat(details.getId()).isEqualTo(s1.getId());

        // Courier CANNOT view details of unassigned s2
        assertThatThrownBy(() -> shipmentService.getShipmentById(s2.getId(), courier))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    @DisplayName("Route-Based Pricing: Computes road distance, fare breakdown and persists in database")
    void shouldCalculateAccurateRoadRoutePricingAndPersistBreakdown() {
        CreateShipmentRequest req = new CreateShipmentRequest(
                "Sender In Mumbai",
                "Mumbai Central",
                "Receiver In Hyderabad",
                "Hyderabad Depot",
                2.5
        );
        req.setSpeed("standard");

        ShipmentResponse response = shipmentService.createShipment(req, customer1);

        assertThat(response.getRouteDistanceKm()).isEqualTo(702.41);
        assertThat(response.getFinalPrice()).isGreaterThan(0.0);
        assertThat(response.getPricingVersion()).isEqualTo("v1.0");
        assertThat(response.getFareBreakdown()).contains("702.41");

        // Verify entity in DB
        Shipment persisted = shipmentRepository.findById(response.getId()).orElseThrow();
        assertThat(persisted.getRouteDistanceKm()).isEqualTo(702.41);
        assertThat(persisted.getFinalPrice()).isEqualTo(response.getFinalPrice());
        assertThat(persisted.getPricingVersion()).isEqualTo("v1.0");
        assertThat(persisted.getFareBreakdown()).isNotNull();
        assertThat(persisted.getPickupLatitude()).isNotNull();
        assertThat(persisted.getDeliveryLatitude()).isNotNull();
    }

    @Test
    @DisplayName("Pickup-Date Validation: Rejects past dates, accepts today and valid future dates up to 1 year, rejects dates beyond maximum and malformed inputs")
    void shouldEnforcePickupDateValidation() {
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));
        LocalDate yesterday = today.minusDays(1);
        LocalDate validFutureDate = today.plusDays(3);
        LocalDate maxPermittedDate = today.plusYears(1);
        LocalDate beyondMaxDate = today.plusYears(1).plusDays(1);

        // 1. Yesterday (past date) must be rejected
        CreateShipmentRequest yesterdayReq = new CreateShipmentRequest("Sender", "Mumbai", "Receiver", "Hyderabad", 1.0);
        yesterdayReq.setPickupDate(yesterday.toString());
        assertThatThrownBy(() -> shipmentService.createShipment(yesterdayReq, customer1))
                .isInstanceOf(InvalidShipmentDateException.class)
                .hasMessageContaining("Pickup date cannot be in the past");

        // 2. Today must be accepted
        CreateShipmentRequest todayReq = new CreateShipmentRequest("Sender", "Mumbai", "Receiver", "Hyderabad", 1.0);
        todayReq.setPickupDate(today.toString());
        ShipmentResponse todayCreated = shipmentService.createShipment(todayReq, customer1);
        assertThat(todayCreated.getPickupDate()).isEqualTo(today.toString());

        // 3. Valid near-future date must be accepted
        CreateShipmentRequest futureReq = new CreateShipmentRequest("Sender", "Mumbai", "Receiver", "Hyderabad", 1.0);
        futureReq.setPickupDate(validFutureDate.toString());
        ShipmentResponse created = shipmentService.createShipment(futureReq, customer1);
        assertThat(created.getPickupDate()).isEqualTo(validFutureDate.toString());

        // 4. Maximum permitted date (exactly 1 year ahead) must be accepted
        CreateShipmentRequest maxReq = new CreateShipmentRequest("Sender", "Mumbai", "Receiver", "Hyderabad", 1.0);
        maxReq.setPickupDate(maxPermittedDate.toString());
        ShipmentResponse maxCreated = shipmentService.createShipment(maxReq, customer1);
        assertThat(maxCreated.getPickupDate()).isEqualTo(maxPermittedDate.toString());

        // 5. One day beyond maximum permitted date must be rejected
        CreateShipmentRequest beyondMaxReq = new CreateShipmentRequest("Sender", "Mumbai", "Receiver", "Hyderabad", 1.0);
        beyondMaxReq.setPickupDate(beyondMaxDate.toString());
        assertThatThrownBy(() -> shipmentService.createShipment(beyondMaxReq, customer1))
                .isInstanceOf(InvalidShipmentDateException.class)
                .hasMessageContaining("year(s) in advance");

        // 6. Malformed input must be rejected
        CreateShipmentRequest malformedReq = new CreateShipmentRequest("Sender", "Mumbai", "Receiver", "Hyderabad", 1.0);
        malformedReq.setPickupDate("22-10-2026");
        assertThatThrownBy(() -> shipmentService.createShipment(malformedReq, customer1))
                .isInstanceOf(InvalidShipmentDateException.class)
                .hasMessageContaining("Invalid pickup date format");

        // 7. Far-future year 3096 must be rejected
        CreateShipmentRequest farFutureReq = new CreateShipmentRequest("Sender", "Mumbai", "Receiver", "Hyderabad", 1.0);
        farFutureReq.setPickupDate("3096-10-22");
        assertThatThrownBy(() -> shipmentService.createShipment(farFutureReq, customer1))
                .isInstanceOf(InvalidShipmentDateException.class)
                .hasMessageContaining("year(s) in advance");
    }

    @Test
    @DisplayName("Pricing Quote API: Produces accurate breakdown with progressive weight tiers and isolated speed multiplier")
    void shouldCalculateDynamicPricingQuote() {
        // Mumbai -> Hyderabad is 702.41 km
        // Base = 50.00, Dist = 702.41 * 1.20 = 842.89 => BaseAndDistance = 892.89
        // Weight 8.0 kg => Tier 1 (5 kg * 5.0 = 25.00) + Tier 2 (3 kg * 2.0 = 6.00) = 31.00 weight surcharge

        PricingQuoteRequest standardReq = new PricingQuoteRequest("Mumbai", "Hyderabad", 8.0, "standard");
        PricingQuoteResponse standardQuote = shipmentService.calculateQuote(standardReq);

        PricingQuoteRequest expressReq = new PricingQuoteRequest("Mumbai", "Hyderabad", 8.0, "express");
        PricingQuoteResponse expressQuote = shipmentService.calculateQuote(expressReq);

        PricingQuoteRequest priorityReq = new PricingQuoteRequest("Mumbai", "Hyderabad", 8.0, "priority");
        PricingQuoteResponse priorityQuote = shipmentService.calculateQuote(priorityReq);

        assertThat(standardQuote.getRouteDistanceKm()).isEqualTo(702.41);
        assertThat(expressQuote.getRouteDistanceKm()).isEqualTo(702.41);
        assertThat(priorityQuote.getRouteDistanceKm()).isEqualTo(702.41);

        // Verify progressive weight tier breakdown
        assertThat(standardQuote.getFareBreakdown().getWeightTier1Kg()).isEqualTo(5.0);
        assertThat(standardQuote.getFareBreakdown().getWeightTier1Charge()).isEqualTo(25.00);
        assertThat(standardQuote.getFareBreakdown().getWeightTier2Kg()).isEqualTo(3.0);
        assertThat(standardQuote.getFareBreakdown().getWeightTier2Charge()).isEqualTo(6.00);
        assertThat(standardQuote.getFareBreakdown().getWeightSurcharge()).isEqualTo(31.00);

        // Weight surcharge is identical across all delivery speeds (unmultiplied)
        assertThat(expressQuote.getFareBreakdown().getWeightSurcharge()).isEqualTo(31.00);
        assertThat(priorityQuote.getFareBreakdown().getWeightSurcharge()).isEqualTo(31.00);

        // Standard: 892.89 * 1.0 + 31.00 = 923.89
        assertThat(standardQuote.getFinalPrice()).isEqualTo(923.89);
        // Express: 892.89 * 1.5 + 31.00 = 1339.34 + 31.00 = 1370.34
        assertThat(expressQuote.getFinalPrice()).isEqualTo(1370.34);
        // Priority: 892.89 * 2.0 + 31.00 = 1785.78 + 31.00 = 1816.78
        assertThat(priorityQuote.getFinalPrice()).isEqualTo(1816.78);
    }
}
