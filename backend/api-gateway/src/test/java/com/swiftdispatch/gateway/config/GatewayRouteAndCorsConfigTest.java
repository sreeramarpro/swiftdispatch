package com.swiftdispatch.gateway.config;

import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.gateway.route.RouteDefinition;
import org.springframework.cloud.gateway.route.RouteDefinitionLocator;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.cors.reactive.CorsWebFilter;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class GatewayRouteAndCorsConfigTest {

    @Autowired
    private RouteDefinitionLocator routeDefinitionLocator;

    @Autowired(required = false)
    private CorsWebFilter corsWebFilter;

    @Test
    @DisplayName("Should configure Eureka load-balanced routes for all microservices")
    void shouldConfigureEurekaLoadBalancedRoutes() {
        List<RouteDefinition> routes = routeDefinitionLocator.getRouteDefinitions().collectList().block();
        assertThat(routes).isNotNull();

        Map<String, RouteDefinition> routeMap = routes.stream()
                .collect(Collectors.toMap(RouteDefinition::getId, r -> r));

        assertThat(routeMap).containsKeys("auth-service", "shipment-service", "tracking-service", "notification-service", "tracking-websocket");

        // Auth service route: lb://auth-service, /api/auth/**, StripPrefix=1, public (no Jwt filter)
        RouteDefinition authRoute = routeMap.get("auth-service");
        assertThat(authRoute.getUri()).isEqualTo(URI.create("lb://auth-service"));
        assertThat(authRoute.getPredicates().get(0).getArgs().values()).anyMatch(val -> val.contains("/api/auth/**"));
        assertThat(authRoute.getFilters().stream().anyMatch(f -> f.getName().equals("StripPrefix"))).isTrue();
        assertThat(authRoute.getFilters().stream().noneMatch(f -> f.getName().equalsIgnoreCase("Jwt"))).isTrue();

        // Shipment service route: lb://shipment-service, /api/shipments/**, StripPrefix=1, Jwt filter
        RouteDefinition shipmentRoute = routeMap.get("shipment-service");
        assertThat(shipmentRoute.getUri()).isEqualTo(URI.create("lb://shipment-service"));
        assertThat(shipmentRoute.getPredicates().get(0).getArgs().values()).anyMatch(val -> val.contains("/api/shipments/**"));
        assertThat(shipmentRoute.getFilters().stream().anyMatch(f -> f.getName().equals("StripPrefix"))).isTrue();
        assertThat(shipmentRoute.getFilters().stream().anyMatch(f -> f.getName().equalsIgnoreCase("Jwt"))).isTrue();

        // Tracking service route: lb://tracking-service, /api/tracking/**, StripPrefix=1, Jwt filter
        RouteDefinition trackingRoute = routeMap.get("tracking-service");
        assertThat(trackingRoute.getUri()).isEqualTo(URI.create("lb://tracking-service"));
        assertThat(trackingRoute.getPredicates().get(0).getArgs().values()).anyMatch(val -> val.contains("/api/tracking/**"));
        assertThat(trackingRoute.getFilters().stream().anyMatch(f -> f.getName().equals("StripPrefix"))).isTrue();
        assertThat(trackingRoute.getFilters().stream().anyMatch(f -> f.getName().equalsIgnoreCase("Jwt"))).isTrue();

        // Notification service route: lb://notification-service, /api/notifications/**, StripPrefix=1, Jwt filter
        RouteDefinition notificationRoute = routeMap.get("notification-service");
        assertThat(notificationRoute.getUri()).isEqualTo(URI.create("lb://notification-service"));
        assertThat(notificationRoute.getPredicates().get(0).getArgs().values()).anyMatch(val -> val.contains("/api/notifications/**"));
        assertThat(notificationRoute.getFilters().stream().anyMatch(f -> f.getName().equals("StripPrefix"))).isTrue();
        assertThat(notificationRoute.getFilters().stream().anyMatch(f -> f.getName().equalsIgnoreCase("Jwt"))).isTrue();

        // Tracking WebSocket route: lb://tracking-service, /ws/tracking/**, preserves path
        RouteDefinition wsRoute = routeMap.get("tracking-websocket");
        assertThat(wsRoute.getUri()).isEqualTo(URI.create("lb://tracking-service"));
        assertThat(wsRoute.getPredicates().get(0).getArgs().values()).anyMatch(val -> val.contains("/ws/tracking/**"));
    }

    @Test
    @DisplayName("Should configure single CorsWebFilter bean")
    void shouldConfigureCorsWebFilterBean() {
        assertThat(corsWebFilter).isNotNull();
    }

    @Test
    @DisplayName("Should match /ws/tracking and /ws/tracking/ with /ws/tracking/** pattern")
    void shouldMatchWebSocketPaths() {
        org.springframework.http.server.PathContainer path1 = org.springframework.http.server.PathContainer.parsePath("/ws/tracking");
        org.springframework.http.server.PathContainer path2 = org.springframework.http.server.PathContainer.parsePath("/ws/tracking/");
        org.springframework.http.server.PathContainer path3 = org.springframework.http.server.PathContainer.parsePath("/ws/tracking/info");

        org.springframework.web.util.pattern.PathPattern pattern = org.springframework.web.util.pattern.PathPatternParser.defaultInstance.parse("/ws/tracking/**");

        assertThat(pattern.matches(path1)).isTrue();
        assertThat(pattern.matches(path2)).isTrue();
        assertThat(pattern.matches(path3)).isTrue();
    }
}
