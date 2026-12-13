package com.shieldher.dto;

import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.UUID;

public final class Dtos {
    private Dtos() {}

    public record RegisterRequest(@NotBlank String name,
                                  @NotBlank @Email String email,
                                  @NotBlank @Size(min = 6, max = 100) String password) {}
    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}
    public record AuthResponse(String token, UserView user) {}
    public record UserView(UUID id, String name, String email) {}

    public record ContactRequest(@NotBlank @Size(max = 120) String name,
                                 @NotBlank @Size(max = 40) String phone,
                                 @Size(max = 80) String relationship,
                                 @Size(max = 500) String notes) {}
    public record ContactView(UUID id, String name, String phone, String relationship, String notes, Instant createdAt) {}

    public record SosRequest(Double latitude, Double longitude, Double accuracyMeters,
                             @Size(max = 2000) String message, String status, String channel, String source) {}
    public record SosView(UUID id, Double latitude, Double longitude, Double accuracyMeters,
                          String message, String status, String channel, Instant createdAt) {}

    public record TimerRequest(@Size(max = 200) String label,
                               @NotNull @Min(1) @Max(86400) Long durationSeconds) {}
    public record TimerStatusRequest(@NotBlank String status) {}
    public record TimerView(UUID id, String label, long durationSeconds, Instant startedAt, Instant expiresAt, String status) {}

    public record IncidentRequest(@NotBlank String type, @NotBlank @Size(max = 200) String title,
                                  @Size(max = 2000) String details, String status, Double latitude, Double longitude) {}
    public record IncidentView(UUID id, String type, String title, String details, String status,
                               Double latitude, Double longitude, Instant createdAt) {}
}
