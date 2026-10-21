package com.swiftdispatch.tracking.client;

public interface ShipmentAssignmentValidator {
    ShipmentAssignment getAssignment(String trackingNumber);
}
