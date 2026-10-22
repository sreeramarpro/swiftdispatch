package com.swiftdispatch.shipment.dto;

public class FareBreakdownDto {

    private double baseFare;
    private double distanceKm;
    private double perKmRate;
    private double distanceFare;
    private double weightKg;
    private double weightRatePerKg;
    private double weightSurcharge;
    private String speed;
    private double speedMultiplier;
    private double subtotal;
    private double minimumFare;
    private double totalFare;

    public FareBreakdownDto() {
    }

    public FareBreakdownDto(double baseFare, double distanceKm, double perKmRate, double distanceFare,
                            double weightKg, double weightRatePerKg, double weightSurcharge,
                            String speed, double speedMultiplier, double subtotal,
                            double minimumFare, double totalFare) {
        this.baseFare = baseFare;
        this.distanceKm = distanceKm;
        this.perKmRate = perKmRate;
        this.distanceFare = distanceFare;
        this.weightKg = weightKg;
        this.weightRatePerKg = weightRatePerKg;
        this.weightSurcharge = weightSurcharge;
        this.speed = speed;
        this.speedMultiplier = speedMultiplier;
        this.subtotal = subtotal;
        this.minimumFare = minimumFare;
        this.totalFare = totalFare;
    }

    public double getBaseFare() {
        return baseFare;
    }

    public void setBaseFare(double baseFare) {
        this.baseFare = baseFare;
    }

    public double getDistanceKm() {
        return distanceKm;
    }

    public void setDistanceKm(double distanceKm) {
        this.distanceKm = distanceKm;
    }

    public double getPerKmRate() {
        return perKmRate;
    }

    public void setPerKmRate(double perKmRate) {
        this.perKmRate = perKmRate;
    }

    public double getDistanceFare() {
        return distanceFare;
    }

    public void setDistanceFare(double distanceFare) {
        this.distanceFare = distanceFare;
    }

    public double getWeightKg() {
        return weightKg;
    }

    public void setWeightKg(double weightKg) {
        this.weightKg = weightKg;
    }

    public double getWeightRatePerKg() {
        return weightRatePerKg;
    }

    public void setWeightRatePerKg(double weightRatePerKg) {
        this.weightRatePerKg = weightRatePerKg;
    }

    public double getWeightSurcharge() {
        return weightSurcharge;
    }

    public void setWeightSurcharge(double weightSurcharge) {
        this.weightSurcharge = weightSurcharge;
    }

    public String getSpeed() {
        return speed;
    }

    public void setSpeed(String speed) {
        this.speed = speed;
    }

    public double getSpeedMultiplier() {
        return speedMultiplier;
    }

    public void setSpeedMultiplier(double speedMultiplier) {
        this.speedMultiplier = speedMultiplier;
    }

    public double getSubtotal() {
        return subtotal;
    }

    public void setSubtotal(double subtotal) {
        this.subtotal = subtotal;
    }

    public double getMinimumFare() {
        return minimumFare;
    }

    public void setMinimumFare(double minimumFare) {
        this.minimumFare = minimumFare;
    }

    public double getTotalFare() {
        return totalFare;
    }

    public void setTotalFare(double totalFare) {
        this.totalFare = totalFare;
    }
}
