package com.swiftdispatch.shipment.dto;

public class PricingQuoteResponse {

    private double routeDistanceKm;
    private double finalPrice;
    private String pricingVersion;
    private FareBreakdownDto fareBreakdown;
    private Double pickupLatitude;
    private Double pickupLongitude;
    private Double deliveryLatitude;
    private Double deliveryLongitude;
    private String currency = "INR";

    public PricingQuoteResponse() {
    }

    public PricingQuoteResponse(double routeDistanceKm, double finalPrice, String pricingVersion,
                                FareBreakdownDto fareBreakdown, Double pickupLatitude, Double pickupLongitude,
                                Double deliveryLatitude, Double deliveryLongitude) {
        this.routeDistanceKm = routeDistanceKm;
        this.finalPrice = finalPrice;
        this.pricingVersion = pricingVersion;
        this.fareBreakdown = fareBreakdown;
        this.pickupLatitude = pickupLatitude;
        this.pickupLongitude = pickupLongitude;
        this.deliveryLatitude = deliveryLatitude;
        this.deliveryLongitude = deliveryLongitude;
        this.currency = "INR";
    }

    public double getRouteDistanceKm() {
        return routeDistanceKm;
    }

    public void setRouteDistanceKm(double routeDistanceKm) {
        this.routeDistanceKm = routeDistanceKm;
    }

    public double getFinalPrice() {
        return finalPrice;
    }

    public void setFinalPrice(double finalPrice) {
        this.finalPrice = finalPrice;
    }

    public String getPricingVersion() {
        return pricingVersion;
    }

    public void setPricingVersion(String pricingVersion) {
        this.pricingVersion = pricingVersion;
    }

    public FareBreakdownDto getFareBreakdown() {
        return fareBreakdown;
    }

    public void setFareBreakdown(FareBreakdownDto fareBreakdown) {
        this.fareBreakdown = fareBreakdown;
    }

    public Double getPickupLatitude() {
        return pickupLatitude;
    }

    public void setPickupLatitude(Double pickupLatitude) {
        this.pickupLatitude = pickupLatitude;
    }

    public Double getPickupLongitude() {
        return pickupLongitude;
    }

    public void setPickupLongitude(Double pickupLongitude) {
        this.pickupLongitude = pickupLongitude;
    }

    public Double getDeliveryLatitude() {
        return deliveryLatitude;
    }

    public void setDeliveryLatitude(Double deliveryLatitude) {
        this.deliveryLatitude = deliveryLatitude;
    }

    public Double getDeliveryLongitude() {
        return deliveryLongitude;
    }

    public void setDeliveryLongitude(Double deliveryLongitude) {
        this.deliveryLongitude = deliveryLongitude;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }
}
