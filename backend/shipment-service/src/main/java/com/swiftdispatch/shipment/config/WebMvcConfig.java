package com.swiftdispatch.shipment.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import com.swiftdispatch.shipment.security.InternalAuthInterceptor;
import com.swiftdispatch.shipment.security.JwtAuthInterceptor;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    private final JwtAuthInterceptor jwtAuthInterceptor;
    private final InternalAuthInterceptor internalAuthInterceptor;

    public WebMvcConfig(JwtAuthInterceptor jwtAuthInterceptor, InternalAuthInterceptor internalAuthInterceptor) {
        this.jwtAuthInterceptor = jwtAuthInterceptor;
        this.internalAuthInterceptor = internalAuthInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(jwtAuthInterceptor)
                .addPathPatterns("/shipments/**")
                .excludePathPatterns("/shipments/internal/**");

        registry.addInterceptor(internalAuthInterceptor)
                .addPathPatterns("/shipments/internal/**");
    }
}
