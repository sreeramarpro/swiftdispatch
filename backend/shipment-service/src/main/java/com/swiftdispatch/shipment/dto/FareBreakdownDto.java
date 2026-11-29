package com.swiftdispatch.shipment.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class FareBreakdownDto {

    private double baseFare;
    private double distanceKm;
    private double perKmRate;
    private double distanceFare;
    private double baseAndDistance;

    private String speed;
    private double speedMultiplier;
    private double speedAdjustedBaseAndDistance;

    private double weightKg;
    private double weightTier1MaxKg;
    private double weightTier1Kg;
    private double weightTier1Rate;
    private double weightTier1Charge;
    private double weightTier2Kg;
    private double weightTier2Rate;
    private double weightTier2Charge;
    private double weightRatePerKg;
    private double weightSurcharge;

    private String formula;
    private double subtotal;
    private double minimumFare;
    private double totalFare;

    public FareBreakdownDto() {
    }

    // Legacy constructor for backward compatibility
    public FareBreakdownDto(double baseFare, double distanceKm, double perKmRate, double distanceFare,
                            double weightKg, double weightRatePerKg, double weightSurcharge,
                            String speed, double speedMultiplier, double subtotal,
                            double minimumFare, double totalFare) {
        this.baseFare = baseFare;
        this.distanceKm = distanceKm;
        this.perKmRate = perKmRate;
        this.distanceFare = distanceFare;
        this.baseAndDistance = baseFare + distanceFare;
        this.weightKg = weightKg;
        this.weightTier1MaxKg = 5.0;
        this.weightTier1Kg = Math.min(weightKg, 5.0);
        this.weightTier1Rate = weightRatePerKg;
        this.weightTier1Charge = this.weightTier1Kg * weightRatePerKg;
        this.weightTier2Kg = Math.max(0.0, weightKg - 5.0);
        this.weightTier2Rate = 2.0;
        this.weightTier2Charge = Math.max(0.0, weightSurcharge - this.weightTier1Charge);
        this.weightRatePerKg = weightRatePerKg;
        this.weightSurcharge = weightSurcharge;
        this.speed = speed;
        this.speedMultiplier = speedMultiplier;
        this.speedAdjustedBaseAndDistance = (baseFare + distanceFare) * speedMultiplier;
        this.formula = "(baseFare + distanceFare) * speedMultiplier + weightSurcharge";
        this.subtotal = subtotal;
        this.minimumFare = minimumFare;
        this.totalFare = totalFare;
    }

    // Comprehensive constructor
    public FareBreakdownDto(double baseFare, double distanceKm, double perKmRate, double distanceFare,
                            double baseAndDistance, String speed, double speedMultiplier,
                            double speedAdjustedBaseAndDistance, double weightKg, double weightTier1MaxKg,
                            double weightTier1Kg, double weightTier1Rate, double weightTier1Charge,
                            double weightTier2Kg, double weightTier2Rate, double weightTier2Charge,
                            double weightRatePerKg, double weightSurcharge, String formula,
                            double subtotal, double minimumFare, double totalFare) {
        this.baseFare = baseFare;
        this.distanceKm = distanceKm;
        this.perKmRate = perKmRate;
        this.distanceFare = distanceFare;
        this.baseAndDistance = baseAndDistance;
        this.speed = speed;
        this.speedMultiplier = speedMultiplier;
        this.speedAdjustedBaseAndDistance = speedAdjustedBaseAndDistance;
        this.weightKg = weightKg;
        this.weightTier1MaxKg = weightTier1MaxKg;
        this.weightTier1Kg = weightTier1Kg;
        this.weightTier1Rate = weightTier1Rate;
        this.weightTier1Charge = weightTier1Charge;
        this.weightTier2Kg = weightTier2Kg;
        this.weightTier2Rate = weightTier2Rate;
        this.weightTier2Charge = weightTier2Charge;
        this.weightRatePerKg = weightRatePerKg;
        this.weightSurcharge = weightSurcharge;
        this.formula = formula;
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

    public double getBaseAndDistance() {
        return baseAndDistance;
    }

    public void setBaseAndDistance(double baseAndDistance) {
        this.baseAndDistance = baseAndDistance;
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

    public double getSpeedAdjustedBaseAndDistance() {
        return speedAdjustedBaseAndDistance;
    }

    public void setSpeedAdjustedBaseAndDistance(double speedAdjustedBaseAndDistance) {
        this.speedAdjustedBaseAndDistance = speedAdjustedBaseAndDistance;
    }

    public double getWeightKg() {
        return weightKg;
    }

    public void setWeightKg(double weightKg) {
        this.weightKg = weightKg;
    }

    public double getWeightTier1MaxKg() {
        return weightTier1MaxKg;
    }

    public void setWeightTier1MaxKg(double weightTier1MaxKg) {
        this.weightTier1MaxKg = weightTier1MaxKg;
    }

    public double getWeightTier1Kg() {
        return weightTier1Kg;
    }

    public void setWeightTier1Kg(double weightTier1Kg) {
        this.weightTier1Kg = weightTier1Kg;
    }

    public double getWeightTier1Rate() {
        return weightTier1Rate;
    }

    public void setWeightTier1Rate(double weightTier1Rate) {
        this.weightTier1Rate = weightTier1Rate;
    }

    public double getWeightTier1Charge() {
        return weightTier1Charge;
    }

    public void setWeightTier1Charge(double weightTier1Charge) {
        this.weightTier1Charge = weightTier1Charge;
    }

    public double getWeightTier2Kg() {
        return weightTier2Kg;
    }

    public void setWeightTier2Kg(double weightTier2Kg) {
        this.weightTier2Kg = weightTier2Kg;
    }

    public double getWeightTier2Rate() {
        return weightTier2Rate;
    }

    public void setWeightTier2Rate(double weightTier2Rate) {
        this.weightTier2Rate = weightTier2Rate;
    }

    public double getWeightTier2Charge() {
        return weightTier2Charge;
    }

    public void setWeightTier2Charge(double weightTier2Charge) {
        this.weightTier2Charge = weightTier2Charge;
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

    public String getFormula() {
        return formula;
    }

    public void setFormula(String formula) {
        this.formula = formula;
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
