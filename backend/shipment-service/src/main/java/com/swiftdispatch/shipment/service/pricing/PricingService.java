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
    private final double weightRatePerKg;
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
            @Value("${app.pricing.weight-rate-per-kg:15.0}") double weightRatePerKg,
            @Value("${app.pricing.speed.standard:1.0}") double standardMultiplier,
            @Value("${app.pricing.speed.express:1.5}") double expressMultiplier,
            @Value("${app.pricing.speed.priority:2.0}") double priorityMultiplier,
            GeocodingService geocodingService,
            RoutingService routingService) {
        this.pricingVersion = pricingVersion;
        this.baseFare = baseFare;
        this.perKmRate = perKmRate;
        this.minimumFare = minimumFare;
        this.weightRatePerKg = weightRatePerKg;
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

        double distFare = round(distanceKm * perKmRate);
        double weightSurcharge = round(weightKg * weightRatePerKg);
        double subtotal = round(baseFare + distFare + weightSurcharge);
        double calculatedTotal = round(subtotal * multiplier);
        double adjustedMinFare = round(minimumFare * multiplier);

        double totalFare = Math.max(calculatedTotal, adjustedMinFare);

        return new FareBreakdownDto(
                baseFare,
                round(distanceKm),
                perKmRate,
                distFare,
                round(weightKg),
                weightRatePerKg,
                weightSurcharge,
                speed,
                multiplier,
                subtotal,
                minimumFare,
                round(totalFare)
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
}
