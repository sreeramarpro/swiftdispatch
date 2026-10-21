package com.swiftdispatch.shipment.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.swiftdispatch.shipment.entity.Shipment;

public interface ShipmentRepository extends JpaRepository<Shipment, Long> {

	Optional<Shipment> findByTrackingNumber(String trackingNumber);

	List<Shipment> findByCustomerIdOrderByCreatedAtDesc(Long customerId);

	List<Shipment> findByAssignedCourierIdOrderByCreatedAtDesc(Long assignedCourierId);
}
