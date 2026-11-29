package com.swiftdispatch.shipment.service.pricing;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.swiftdispatch.shipment.dto.FareBreakdownDto;
import com.swiftdispatch.shipment.dto.PricingQuoteResponse;
import com.swiftdispatch.shipment.service.routing.GeoCoordinate;
import com.swiftdispatch.shipment.service.routing.GeocodingService;
import com.swiftdispatch.shipment.service.routing.RouteResult;
import com.swiftdispatch.shipment.service.routing.RoutingService;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PricingServiceTest {

    @Mock
    private GeocodingService geocodingService;

    @Mock
    private RoutingService routingService;

    private PricingService pricingService;

    @BeforeEach
    void setUp() {
        pricingService = new PricingService(
                "v1.0",
                50.0,   // baseFare
                1.20,   // perKmRate
                80.0,   // minimumFare
                5.0,    // weightTier1MaxKg
                5.0,    // weightTier1RatePerKg
                2.0,    // weightTier2RatePerKg
                1.0,    // standardMultiplier
                1.5,    // expressMultiplier
                2.0,    // priorityMultiplier
                geocodingService,
                routingService
        );
    }

    @Test
    @DisplayName("Weight Tier 1: Package up to 5 kg is charged at ₹5/kg")
    void shouldCalculateTier1WeightCorrectly() {
        // 0.5 kg -> 0.5 * 5.0 = 2.50
        FareBreakdownDto b0_5 = pricingService.computeFareBreakdown(100.0, 0.5, "standard");
        assertThat(b0_5.getWeightTier1Kg()).isEqualTo(0.5);
        assertThat(b0_5.getWeightTier1Charge()).isEqualTo(2.50);
        assertThat(b0_5.getWeightTier2Kg()).isEqualTo(0.0);
        assertThat(b0_5.getWeightTier2Charge()).isEqualTo(0.0);
        assertThat(b0_5.getWeightSurcharge()).isEqualTo(2.50);

        // 3.0 kg -> 3.0 * 5.0 = 15.00
        FareBreakdownDto b3 = pricingService.computeFareBreakdown(100.0, 3.0, "standard");
        assertThat(b3.getWeightTier1Kg()).isEqualTo(3.0);
        assertThat(b3.getWeightTier1Charge()).isEqualTo(15.00);
        assertThat(b3.getWeightTier2Kg()).isEqualTo(0.0);
        assertThat(b3.getWeightTier2Charge()).isEqualTo(0.0);
        assertThat(b3.getWeightSurcharge()).isEqualTo(15.00);

        // Exact boundary: 5.0 kg -> 5.0 * 5.0 = 25.00
        FareBreakdownDto b5 = pricingService.computeFareBreakdown(100.0, 5.0, "standard");
        assertThat(b5.getWeightTier1Kg()).isEqualTo(5.0);
        assertThat(b5.getWeightTier1Charge()).isEqualTo(25.00);
        assertThat(b5.getWeightTier2Kg()).isEqualTo(0.0);
        assertThat(b5.getWeightTier2Charge()).isEqualTo(0.0);
        assertThat(b5.getWeightSurcharge()).isEqualTo(25.00);
    }

    @Test
    @DisplayName("Weight Tier 2: Weight exceeding 5 kg is charged progressive ₹2/kg above 5 kg")
    void shouldCalculateProgressiveTier2WeightCorrectly() {
        // 5.1 kg -> 5.0 * 5.0 + 0.1 * 2.0 = 25.00 + 0.20 = 25.20
        FareBreakdownDto b5_1 = pricingService.computeFareBreakdown(100.0, 5.1, "standard");
        assertThat(b5_1.getWeightTier1Kg()).isEqualTo(5.0);
        assertThat(b5_1.getWeightTier1Charge()).isEqualTo(25.00);
        assertThat(b5_1.getWeightTier2Kg()).isEqualTo(0.1);
        assertThat(b5_1.getWeightTier2Charge()).isEqualTo(0.20);
        assertThat(b5_1.getWeightSurcharge()).isEqualTo(25.20);

        // 8.0 kg -> 5.0 * 5.0 + 3.0 * 2.0 = 25.00 + 6.00 = 31.00
        FareBreakdownDto b8 = pricingService.computeFareBreakdown(100.0, 8.0, "standard");
        assertThat(b8.getWeightTier1Kg()).isEqualTo(5.0);
        assertThat(b8.getWeightTier1Charge()).isEqualTo(25.00);
        assertThat(b8.getWeightTier2Kg()).isEqualTo(3.0);
        assertThat(b8.getWeightTier2Charge()).isEqualTo(6.00);
        assertThat(b8.getWeightSurcharge()).isEqualTo(31.00);

        // 10.0 kg -> 5.0 * 5.0 + 5.0 * 2.0 = 25.00 + 10.00 = 35.00
        FareBreakdownDto b10 = pricingService.computeFareBreakdown(100.0, 10.0, "standard");
        assertThat(b10.getWeightTier1Kg()).isEqualTo(5.0);
        assertThat(b10.getWeightTier1Charge()).isEqualTo(25.00);
        assertThat(b10.getWeightTier2Kg()).isEqualTo(5.0);
        assertThat(b10.getWeightTier2Charge()).isEqualTo(10.00);
        assertThat(b10.getWeightSurcharge()).isEqualTo(35.00);

        // 25.0 kg -> 5.0 * 5.0 + 20.0 * 2.0 = 25.00 + 40.00 = 65.00
        FareBreakdownDto b25 = pricingService.computeFareBreakdown(100.0, 25.0, "standard");
        assertThat(b25.getWeightTier1Kg()).isEqualTo(5.0);
        assertThat(b25.getWeightTier1Charge()).isEqualTo(25.00);
        assertThat(b25.getWeightTier2Kg()).isEqualTo(20.0);
        assertThat(b25.getWeightTier2Charge()).isEqualTo(40.00);
        assertThat(b25.getWeightSurcharge()).isEqualTo(65.00);
    }

    @Test
    @DisplayName("Delivery Speed Multiplier: Applies to base + distance fare only; weight surcharge is NEVER multiplied")
    void shouldApplySpeedMultiplierToBaseAndDistanceOnly() {
        // Distance 100 km: distanceFare = 120.00, baseFare = 50.00 => baseAndDistance = 170.00
        // Weight 8.0 kg: weightSurcharge = 31.00 (Tier 1: 25.00 + Tier 2: 6.00)
        double distanceKm = 100.0;
        double weightKg = 8.0;

        // 1. Standard (1.0x)
        FareBreakdownDto standard = pricingService.computeFareBreakdown(distanceKm, weightKg, "standard");
        assertThat(standard.getBaseFare()).isEqualTo(50.00);
        assertThat(standard.getDistanceFare()).isEqualTo(120.00);
        assertThat(standard.getBaseAndDistance()).isEqualTo(170.00);
        assertThat(standard.getSpeedMultiplier()).isEqualTo(1.0);
        assertThat(standard.getSpeedAdjustedBaseAndDistance()).isEqualTo(170.00);
        assertThat(standard.getWeightSurcharge()).isEqualTo(31.00);
        // Total = 170.00 * 1.0 + 31.00 = 201.00
        assertThat(standard.getTotalFare()).isEqualTo(201.00);

        // 2. Express (1.5x)
        FareBreakdownDto express = pricingService.computeFareBreakdown(distanceKm, weightKg, "express");
        assertThat(express.getBaseAndDistance()).isEqualTo(170.00);
        assertThat(express.getSpeedMultiplier()).isEqualTo(1.5);
        // Base & Distance multiplied by 1.5 = 255.00
        assertThat(express.getSpeedAdjustedBaseAndDistance()).isEqualTo(255.00);
        // Weight surcharge remains UNCHANGED at 31.00
        assertThat(express.getWeightSurcharge()).isEqualTo(31.00);
        // Total = 255.00 + 31.00 = 286.00 (NOT (170 + 31) * 1.5 = 301.50)
        assertThat(express.getTotalFare()).isEqualTo(286.00);

        // 3. Priority (2.0x)
        FareBreakdownDto priority = pricingService.computeFareBreakdown(distanceKm, weightKg, "priority");
        assertThat(priority.getBaseAndDistance()).isEqualTo(170.00);
        assertThat(priority.getSpeedMultiplier()).isEqualTo(2.0);
        // Base & Distance multiplied by 2.0 = 340.00
        assertThat(priority.getSpeedAdjustedBaseAndDistance()).isEqualTo(340.00);
        // Weight surcharge remains UNCHANGED at 31.00
        assertThat(priority.getWeightSurcharge()).isEqualTo(31.00);
        // Total = 340.00 + 31.00 = 371.00 (NOT (170 + 31) * 2.0 = 402.00)
        assertThat(priority.getTotalFare()).isEqualTo(371.00);
    }

    @Test
    @DisplayName("Minimum Fare Floor: Ensures total fare does not fall below speed-adjusted minimum fare")
    void shouldEnforceMinimumFareFloor() {
        // Very short distance 1 km: base = 50.00, dist = 1.20 => baseAndDistance = 51.20
        // Weight 1 kg => weightSurcharge = 5.00 => calculatedTotal = 56.20
        // Minimum fare is 80.00
        FareBreakdownDto bShort = pricingService.computeFareBreakdown(1.0, 1.0, "standard");
        assertThat(bShort.getSubtotal()).isEqualTo(56.20);
        assertThat(bShort.getMinimumFare()).isEqualTo(80.00);
        assertThat(bShort.getTotalFare()).isEqualTo(80.00); // Floor enforced
    }

    @Test
    @DisplayName("CalculateQuote: Integrates geocoding, routing, and progressive pricing breakdown")
    void shouldIntegrateRoutingAndQuoteCalculation() {
        GeoCoordinate origin = new GeoCoordinate(19.0760, 72.8777);
        GeoCoordinate dest = new GeoCoordinate(17.3850, 78.4867);
        when(geocodingService.resolveAddress("Mumbai")).thenReturn(origin);
        when(geocodingService.resolveAddress("Hyderabad")).thenReturn(dest);
        when(routingService.calculateRoadRoute(any(), any())).thenReturn(new RouteResult(702.41, 720.0, "osrm"));

        PricingQuoteResponse quote = pricingService.calculateQuote("Mumbai", "Hyderabad", 6.0, "express");

        assertThat(quote.getRouteDistanceKm()).isEqualTo(702.41);
        assertThat(quote.getCurrency()).isEqualTo("INR");
        assertThat(quote.getFareBreakdown()).isNotNull();
        // Distance fare = 702.41 * 1.20 = 842.89, base = 50.00 => baseAndDistance = 892.89
        // speedAdjustedBaseAndDistance = 892.89 * 1.5 = 1339.34 (or round(892.89 * 1.5) = 1339.34)
        // Weight: 6.0 kg => 5.0 * 5.0 + 1.0 * 2.0 = 27.00
        // Total = 1339.34 + 27.00 = 1366.34
        assertThat(quote.getFareBreakdown().getWeightSurcharge()).isEqualTo(27.00);
        assertThat(quote.getFareBreakdown().getFormula()).isEqualTo("(baseFare + distanceFare) * speedMultiplier + weightSurcharge");
        assertThat(quote.getFinalPrice()).isEqualTo(1366.34);
    }
}
