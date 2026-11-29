package com.swiftdispatch.notification.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import com.swiftdispatch.notification.security.InternalAuthInterceptor;
import com.swiftdispatch.notification.security.JwtAuthInterceptor;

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
        // Protected internal routes requiring valid X-Internal-Secret
        registry.addInterceptor(internalAuthInterceptor)
                .addPathPatterns("/notifications/email/**", "/notifications/internal/**");

        // Standard user-facing notification routes requiring JWT bearer authentication
        registry.addInterceptor(jwtAuthInterceptor)
                .addPathPatterns("/notifications/**")
                .excludePathPatterns(
                        "/notifications/email/**",
                        "/notifications/internal/**",
                        "/notifications/test/**"
                );
    }
}
