package com.swiftdispatch.shipment.dto;

import com.fasterxml.jackson.annotation.JsonAlias;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class CreateShipmentRequest {

    @NotBlank(message = "Sender name is required")
    @Size(max = 100, message = "Sender name must not exceed 100 characters")
    @JsonAlias({"sender"})
    private String senderName;

    private String senderPhone;

    @NotBlank(message = "Pickup address / origin is required")
    @Size(max = 255, message = "Pickup address must not exceed 255 characters")
    @JsonAlias({"senderAddress", "origin"})
    private String pickupAddress;

    @NotBlank(message = "Receiver name is required")
    @Size(max = 100, message = "Receiver name must not exceed 100 characters")
    @JsonAlias({"recipientName", "recipient", "receiver"})
    private String receiverName;

    private String receiverPhone;

    @NotBlank(message = "Delivery address / destination is required")
    @Size(max = 255, message = "Delivery address must not exceed 255 characters")
    @JsonAlias({"recipientAddress", "destination"})
    private String deliveryAddress;

    private String packageDescription;

    @NotNull(message = "Weight is required")
    @DecimalMin(value = "0.1", message = "Weight must be at least 0.1 kg")
    @DecimalMax(value = "500.0", message = "Weight must not exceed 500.0 kg")
    private Double weight;

    private String speed = "standard";

    private String pickupDate;

    public CreateShipmentRequest() {
    }

    public CreateShipmentRequest(String senderName, String pickupAddress, String receiverName, String deliveryAddress, Double weight) {
        this.senderName = senderName;
        this.pickupAddress = pickupAddress;
        this.receiverName = receiverName;
        this.deliveryAddress = deliveryAddress;
        this.weight = weight;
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
        this.speed = (speed != null && !speed.trim().isEmpty()) ? speed.trim().toLowerCase() : "standard";
    }

    public String getPickupDate() {
        return pickupDate;
    }

    public void setPickupDate(String pickupDate) {
        this.pickupDate = pickupDate;
    }
}
