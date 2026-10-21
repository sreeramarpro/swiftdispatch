package com.swiftdispatch.shipment.dto;

public class AssignCourierRequest {

    private Long courierId;
    private String courierName;

    public AssignCourierRequest() {
    }

    public AssignCourierRequest(Long courierId, String courierName) {
        this.courierId = courierId;
        this.courierName = courierName;
    }

    public Long getCourierId() {
        return courierId;
    }

    public void setCourierId(Long courierId) {
        this.courierId = courierId;
    }

    public String getCourierName() {
        return courierName;
    }

    public void setCourierName(String courierName) {
        this.courierName = courierName;
    }
}
