package com.veil.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.time.Duration;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    private final VeilProperties properties;

    public WebMvcConfig(VeilProperties properties) {
        this.properties = properties;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // Vite hashes these filenames; HTML revalidates to discover new builds.
        registry.addResourceHandler("/assets/**")
                .addResourceLocations("classpath:/static/assets/")
                .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] origins = properties.getCors().getAllowedOrigins().toArray(new String[0]);
        registry.addMapping("/api/**")
                .allowedOrigins(origins)
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(true)
                .exposedHeaders("Content-Disposition", "X-Veil-Operation-Id", "X-Veil-Width", "X-Veil-Height",
                        "X-Veil-Payload-Bytes", "X-Veil-Encrypted-Bytes", "X-Veil-Carrier-Capacity-Bytes",
                        "X-Veil-Utilization-Percent", "X-Veil-PSNR", "X-Veil-MSE",
                        "X-Veil-Encryption-Algorithm", "X-Veil-KDF-Algorithm", "X-Veil-FEC-Mode")
                .maxAge(3600);
    }
}
