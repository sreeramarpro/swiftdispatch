package com.swiftdispatch.shipment.dto;

import com.fasterxml.jackson.annotation.JsonAlias;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class PricingQuoteRequest {

    @NotBlank(message = "Pickup address / origin is required")
    @Size(max = 255, message = "Pickup address must not exceed 255 characters")
    @JsonAlias({"senderAddress", "origin"})
    private String pickupAddress;

    @NotBlank(message = "Delivery address / destination is required")
    @Size(max = 255, message = "Delivery address must not exceed 255 characters")
    @JsonAlias({"recipientAddress", "destination"})
    private String deliveryAddress;

    @NotNull(message = "Weight is required")
    @DecimalMin(value = "0.1", message = "Weight must be at least 0.1 kg")
    @DecimalMax(value = "500.0", message = "Weight must not exceed 500.0 kg")
    private Double weight;

    private String speed = "standard";

    public PricingQuoteRequest() {
    }

    public PricingQuoteRequest(String pickupAddress, String deliveryAddress, Double weight, String speed) {
        this.pickupAddress = pickupAddress;
        this.deliveryAddress = deliveryAddress;
        this.weight = weight;
        this.speed = speed;
    }

    public String getPickupAddress() {
        return pickupAddress;
    }

    public void setPickupAddress(String pickupAddress) {
        this.pickupAddress = pickupAddress;
    }

    public String getDeliveryAddress() {
        return deliveryAddress;
    }

    public void setDeliveryAddress(String deliveryAddress) {
        this.deliveryAddress = deliveryAddress;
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
}
