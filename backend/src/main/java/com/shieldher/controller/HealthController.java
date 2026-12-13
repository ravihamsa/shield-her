package com.shieldher.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    @Value("${spring.datasource.url:}")
    private String datasourceUrl;

    @Value("${app.supabase.url:}")
    private String supabaseUrl;

    @GetMapping
    public Map<String, Object> health() {
        boolean supabaseDb = datasourceUrl != null && datasourceUrl.contains("postgresql");
        String db = supabaseDb ? "supabase-postgres" : "h2-local-fallback";
        boolean supabaseClientConfigured = supabaseUrl != null && !supabaseUrl.isBlank();
        return Map.of(
                "status", "UP",
                "service", "shield-her-backend",
                "database", db,
                "supabaseConfigured", supabaseDb || supabaseClientConfigured,
                "supabaseUrl", supabaseUrl == null ? "" : supabaseUrl,
                "time", Instant.now().toString()
        );
    }
}
