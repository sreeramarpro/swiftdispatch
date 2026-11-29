package com.swiftdispatch.shipment.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.swiftdispatch.shipment.entity.Shipment;

public interface ShipmentRepository extends JpaRepository<Shipment, Long> {

	Optional<Shipment> findByTrackingNumber(String trackingNumber);

	List<Shipment> findByAssignedAgentEmail(String assignedAgentEmail);

	List<Shipment> findByCustomerId(Long customerId);
}
