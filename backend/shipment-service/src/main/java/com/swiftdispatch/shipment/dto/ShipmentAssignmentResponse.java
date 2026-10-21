package com.swiftdispatch.shipment.dto;

public record ShipmentAssignmentResponse(
        String trackingNumber,
        Long customerId,
        Long assignedCourierId,
        String assignedCourierName,
        String status,
        boolean exists,
        boolean eligible
) {
    public static ShipmentAssignmentResponse missing(String trackingNumber) {
        return new ShipmentAssignmentResponse(trackingNumber, null, null, null, null, false, false);
    }
}
