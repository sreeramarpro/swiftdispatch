package com.swiftdispatch.shipment.service.routing;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.swiftdispatch.shipment.exception.RoutingException;

@Service("osrmRoutingService")
public class OsrmRoutingService implements RoutingService {

    private static final Logger log = LoggerFactory.getLogger(OsrmRoutingService.class);

    private final String osrmBaseUrl;
    private final boolean fallbackToMock;
    private final MockRoutingService mockRoutingService;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    public OsrmRoutingService(
            @Value("${app.routing.osrm-url:http://router.project-osrm.org}") String osrmBaseUrl,
            @Value("${app.routing.fallback-to-mock:true}") boolean fallbackToMock,
            MockRoutingService mockRoutingService) {
        this.osrmBaseUrl = osrmBaseUrl.replaceAll("/+$", "");
        this.fallbackToMock = fallbackToMock;
        this.mockRoutingService = mockRoutingService;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
        this.objectMapper = new ObjectMapper();
    }

    @Override
    public RouteResult calculateRoadRoute(GeoCoordinate origin, GeoCoordinate destination) {
        if (origin == null || destination == null) {
            throw new IllegalArgumentException("Origin and destination coordinates must not be null");
        }

        // OSRM expects coordinates in {longitude},{latitude};{longitude},{latitude} format
        String uriString = String.format(Locale.US,
                "%s/route/v1/driving/%.6f,%.6f;%.6f,%.6f?overview=false",
                osrmBaseUrl,
                origin.getLongitude(), origin.getLatitude(),
                destination.getLongitude(), destination.getLatitude()
        );

        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(uriString))
                    .header("User-Agent", "SwiftDispatch-Logistics/1.0")
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                String code = root.path("code").asText("");

                if ("Ok".equalsIgnoreCase(code)) {
                    JsonNode routes = root.path("routes");
                    if (routes.isArray() && !routes.isEmpty()) {
                        JsonNode primaryRoute = routes.get(0);
                        double distanceMeters = primaryRoute.path("distance").asDouble();
                        double durationSeconds = primaryRoute.path("duration").asDouble();

                        double distanceKm = BigDecimal.valueOf(distanceMeters / 1000.0)
                                .setScale(2, RoundingMode.HALF_UP)
                                .doubleValue();

                        log.info("OSRM road route calculated: {} km (duration: {}s) between {},{} and {},{}",
                                distanceKm, durationSeconds,
                                origin.getLatitude(), origin.getLongitude(),
                                destination.getLatitude(), destination.getLongitude());

                        return new RouteResult(distanceKm, durationSeconds, "osrm-road-engine");
                    }
                }
            }

            log.warn("OSRM returned status code {} with body: {}", response.statusCode(), response.body());
            if (fallbackToMock) {
                log.info("Falling back to deterministic road network routing provider");
                return mockRoutingService.calculateRoadRoute(origin, destination);
            }
            throw new RoutingException("OSRM routing service failed with HTTP status: " + response.statusCode());

        } catch (Exception e) {
            log.warn("Failed to contact OSRM service at {}: {}", uriString, e.getMessage());
            if (fallbackToMock) {
                log.info("Falling back to deterministic road network routing provider due to exception: {}", e.getMessage());
                return mockRoutingService.calculateRoadRoute(origin, destination);
            }
            throw new RoutingException("Failed to calculate road route from OSRM: " + e.getMessage(), e);
        }
    }
}
