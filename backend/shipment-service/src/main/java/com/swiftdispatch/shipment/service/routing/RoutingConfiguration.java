package com.swiftdispatch.shipment.service.routing;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

@Configuration
public class RoutingConfiguration {

    @Bean
    @Primary
    public RoutingService routingService(
            @Value("${app.routing.provider:osrm}") String provider,
            OsrmRoutingService osrmRoutingService,
            MockRoutingService mockRoutingService) {
        if ("mock".equalsIgnoreCase(provider)) {
            return mockRoutingService;
        }
        return osrmRoutingService;
    }
}
