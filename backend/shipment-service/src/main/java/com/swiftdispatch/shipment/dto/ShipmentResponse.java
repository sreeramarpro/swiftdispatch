package com.swiftdispatch.shipment.dto;

import java.time.LocalDateTime;

import com.swiftdispatch.shipment.entity.Shipment;

public class ShipmentResponse {

    private Long id;
    private String trackingNumber;
    private Long customerId;
    private String senderName;
    private String senderPhone;
    private String pickupAddress;
    private String receiverName;
    private String receiverPhone;
    private String deliveryAddress;
    private String packageDescription;
    private Double weight;
    private String speed;
    private String pickupDate;
    private String eta;
    private Integer progress;
    private String status;
    private Long assignedCourierId;
    private String assignedCourierName;
    private LocalDateTime assignedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public ShipmentResponse() {
    }

    public static ShipmentResponse fromEntity(Shipment shipment) {
        ShipmentResponse response = new ShipmentResponse();
        response.setId(shipment.getId());
        response.setTrackingNumber(shipment.getTrackingNumber());
        response.setCustomerId(shipment.getCustomerId());
        response.setSenderName(shipment.getSenderName());
        response.setSenderPhone(shipment.getSenderPhone());
        response.setPickupAddress(shipment.getPickupAddress());
        response.setReceiverName(shipment.getReceiverName());
        response.setReceiverPhone(shipment.getReceiverPhone());
        response.setDeliveryAddress(shipment.getDeliveryAddress());
        response.setPackageDescription(shipment.getPackageDescription());
        response.setWeight(shipment.getWeight());
        response.setSpeed(shipment.getSpeed());
        response.setPickupDate(shipment.getPickupDate());
        response.setEta(shipment.getEta());
        response.setProgress(shipment.getProgress());
        response.setStatus(shipment.getStatus());
        response.setAssignedCourierId(shipment.getAssignedCourierId());
        response.setAssignedCourierName(shipment.getAssignedCourierName());
        response.setAssignedAt(shipment.getAssignedAt());
        response.setCreatedAt(shipment.getCreatedAt());
        response.setUpdatedAt(shipment.getUpdatedAt());
        return response;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getTrackingNumber() {
        return trackingNumber;
    }

    public void setTrackingNumber(String trackingNumber) {
        this.trackingNumber = trackingNumber;
    }

    public Long getCustomerId() {
        return customerId;
    }

    public void setCustomerId(Long customerId) {
        this.customerId = customerId;
    }

    public String getSenderName() {
        return senderName;
    }

    public void setSenderName(String senderName) {
        this.senderName = senderName;
    }

    public String getSenderPhone() {
        return senderPhone;
    }

    public void setSenderPhone(String senderPhone) {
        this.senderPhone = senderPhone;
    }

    public String getPickupAddress() {
        return pickupAddress;
    }

    public void setPickupAddress(String pickupAddress) {
        this.pickupAddress = pickupAddress;
    }

    public String getReceiverName() {
        return receiverName;
    }

    public void setReceiverName(String receiverName) {
        this.receiverName = receiverName;
    }

    public String getReceiverPhone() {
        return receiverPhone;
    }

    public void setReceiverPhone(String receiverPhone) {
        this.receiverPhone = receiverPhone;
    }

    public String getDeliveryAddress() {
        return deliveryAddress;
    }

    public void setDeliveryAddress(String deliveryAddress) {
        this.deliveryAddress = deliveryAddress;
    }

    public String getPackageDescription() {
        return packageDescription;
    }

    public void setPackageDescription(String packageDescription) {
        this.packageDescription = packageDescription;
    }

    public Double getWeight() {
        return weight;
    }

    public void setWeight(Double weight) {
        this.weight = weight;
    }

    public String getSpeed() {
        return speed;
    }

    public void setSpeed(String speed) {
        this.speed = speed;
    }

    public String getPickupDate() {
        return pickupDate;
    }

    public void setPickupDate(String pickupDate) {
        this.pickupDate = pickupDate;
    }

    public String getEta() {
        return eta;
    }

    public void setEta(String eta) {
        this.eta = eta;
    }

    public Integer getProgress() {
        return progress;
    }

    public void setProgress(Integer progress) {
        this.progress = progress;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Long getAssignedCourierId() {
        return assignedCourierId;
    }

    public void setAssignedCourierId(Long assignedCourierId) {
        this.assignedCourierId = assignedCourierId;
    }

    public String getAssignedCourierName() {
        return assignedCourierName;
    }

    public void setAssignedCourierName(String assignedCourierName) {
        this.assignedCourierName = assignedCourierName;
    }

    public LocalDateTime getAssignedAt() {
        return assignedAt;
    }

    public void setAssignedAt(LocalDateTime assignedAt) {
        this.assignedAt = assignedAt;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    // Compatibility getters for frontend aliases
    public String getSenderAddress() {
        return pickupAddress;
    }

    public String getRecipientAddress() {
        return deliveryAddress;
    }

    public String getOrigin() {
        return pickupAddress;
    }

    public String getDestination() {
        return deliveryAddress;
    }
}
