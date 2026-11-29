package com.swiftdispatch.shipment.service.pricing;

import java.math.BigDecimal;
import java.math.RoundingMode;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.swiftdispatch.shipment.dto.FareBreakdownDto;
import com.swiftdispatch.shipment.dto.PricingQuoteResponse;
import com.swiftdispatch.shipment.service.routing.GeoCoordinate;
import com.swiftdispatch.shipment.service.routing.GeocodingService;
import com.swiftdispatch.shipment.service.routing.RouteResult;
import com.swiftdispatch.shipment.service.routing.RoutingService;

@Service
public class PricingService {

    private static final Logger log = LoggerFactory.getLogger(PricingService.class);

    private final String pricingVersion;
    private final double baseFare;
    private final double perKmRate;
    private final double minimumFare;
    private final double weightTier1MaxKg;
    private final double weightTier1RatePerKg;
    private final double weightTier2RatePerKg;
    private final double standardMultiplier;
    private final double expressMultiplier;
    private final double priorityMultiplier;

    private final GeocodingService geocodingService;
    private final RoutingService routingService;
    private final ObjectMapper objectMapper;

    public PricingService(
            @Value("${app.pricing.version:v1.0}") String pricingVersion,
            @Value("${app.pricing.base-fare:50.0}") double baseFare,
            @Value("${app.pricing.per-km-rate:1.20}") double perKmRate,
            @Value("${app.pricing.minimum-fare:80.0}") double minimumFare,
            @Value("${app.pricing.weight-tier1-max-kg:5.0}") double weightTier1MaxKg,
            @Value("${app.pricing.weight-tier1-rate-per-kg:5.0}") double weightTier1RatePerKg,
            @Value("${app.pricing.weight-tier2-rate-per-kg:2.0}") double weightTier2RatePerKg,
            @Value("${app.pricing.speed.standard:1.0}") double standardMultiplier,
            @Value("${app.pricing.speed.express:1.5}") double expressMultiplier,
            @Value("${app.pricing.speed.priority:2.0}") double priorityMultiplier,
            GeocodingService geocodingService,
            RoutingService routingService) {
        this.pricingVersion = pricingVersion;
        this.baseFare = baseFare;
        this.perKmRate = perKmRate;
        this.minimumFare = minimumFare;
        this.weightTier1MaxKg = weightTier1MaxKg;
        this.weightTier1RatePerKg = weightTier1RatePerKg;
        this.weightTier2RatePerKg = weightTier2RatePerKg;
        this.standardMultiplier = standardMultiplier;
        this.expressMultiplier = expressMultiplier;
        this.priorityMultiplier = priorityMultiplier;
        this.geocodingService = geocodingService;
        this.routingService = routingService;
        this.objectMapper = new ObjectMapper();
    }

    public PricingQuoteResponse calculateQuote(String pickupAddress, String deliveryAddress, Double weight, String speed) {
        GeoCoordinate pickupCoord = geocodingService.resolveAddress(pickupAddress);
        GeoCoordinate deliveryCoord = geocodingService.resolveAddress(deliveryAddress);

        RouteResult route = routingService.calculateRoadRoute(pickupCoord, deliveryCoord);
        double distanceKm = route.getDistanceKm();

        double effectiveWeight = (weight != null && weight > 0) ? weight : 1.0;
        String normalizedSpeed = (speed != null && !speed.trim().isEmpty()) ? speed.trim().toLowerCase() : "standard";

        FareBreakdownDto breakdown = computeFareBreakdown(distanceKm, effectiveWeight, normalizedSpeed);

        return new PricingQuoteResponse(
                distanceKm,
                breakdown.getTotalFare(),
                pricingVersion,
                breakdown,
                pickupCoord.getLatitude(),
                pickupCoord.getLongitude(),
                deliveryCoord.getLatitude(),
                deliveryCoord.getLongitude()
        );
    }

    public FareBreakdownDto computeFareBreakdown(double distanceKm, double weightKg, String speed) {
        double multiplier = getSpeedMultiplier(speed);

        double roundedDistance = round(distanceKm);
        double distFare = round(roundedDistance * perKmRate);
        double baseAndDistance = round(baseFare + distFare);
        double speedAdjustedBaseAndDistance = round(baseAndDistance * multiplier);

        // Configurable progressive weight tier calculation
        double effectiveWeight = (weightKg > 0) ? round(weightKg) : 1.0;
        double tier1Kg = round(Math.min(effectiveWeight, weightTier1MaxKg));
        double tier1Charge = round(tier1Kg * weightTier1RatePerKg);
        double tier2Kg = round(Math.max(0.0, effectiveWeight - weightTier1MaxKg));
        double tier2Charge = round(tier2Kg * weightTier2RatePerKg);
        double weightSurcharge = round(tier1Charge + tier2Charge);

        // Delivery speed multiplier applies strictly to base & distance, NOT to weight surcharge
        double subtotal = round(baseAndDistance + weightSurcharge);
        double calculatedTotal = round(speedAdjustedBaseAndDistance + weightSurcharge);
        double adjustedMinFare = round(minimumFare * multiplier);

        double totalFare = round(Math.max(calculatedTotal, adjustedMinFare));

        String formula = "(baseFare + distanceFare) * speedMultiplier + weightSurcharge";

        return new FareBreakdownDto(
                baseFare,
                roundedDistance,
                perKmRate,
                distFare,
                baseAndDistance,
                speed,
                multiplier,
                speedAdjustedBaseAndDistance,
                effectiveWeight,
                weightTier1MaxKg,
                tier1Kg,
                weightTier1RatePerKg,
                tier1Charge,
                tier2Kg,
                weightTier2RatePerKg,
                tier2Charge,
                weightTier1RatePerKg, // Legacy backward compatibility field
                weightSurcharge,
                formula,
                subtotal,
                minimumFare,
                totalFare
        );
    }

    public double getSpeedMultiplier(String speed) {
        if (speed == null) return standardMultiplier;
        return switch (speed.toLowerCase().trim()) {
            case "priority" -> priorityMultiplier;
            case "express" -> expressMultiplier;
            default -> standardMultiplier;
        };
    }

    public String serializeFareBreakdown(FareBreakdownDto breakdown) {
        try {
            return objectMapper.writeValueAsString(breakdown);
        } catch (JsonProcessingException e) {
            log.error("Failed to serialize fare breakdown: {}", e.getMessage());
            return "{}";
        }
    }

    private double round(double val) {
        return BigDecimal.valueOf(val).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }

    public String getPricingVersion() {
        return pricingVersion;
    }

    public double getBaseFare() {
        return baseFare;
    }

    public double getPerKmRate() {
        return perKmRate;
    }

    public double getMinimumFare() {
        return minimumFare;
    }

    public double getWeightTier1MaxKg() {
        return weightTier1MaxKg;
    }

    public double getWeightTier1RatePerKg() {
        return weightTier1RatePerKg;
    }

    public double getWeightTier2RatePerKg() {
        return weightTier2RatePerKg;
    }
}
