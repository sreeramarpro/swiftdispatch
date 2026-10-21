package com.swiftdispatch.tracking.client;

public record ShipmentAssignment(
        String trackingNumber,
        Long customerId,
        Long assignedCourierId,
        String assignedCourierName,
        String status,
        boolean exists,
        boolean eligible
) {
    public static ShipmentAssignment missing(String trackingNumber) {
        return new ShipmentAssignment(trackingNumber, null, null, null, null, false, false);
    }
}
