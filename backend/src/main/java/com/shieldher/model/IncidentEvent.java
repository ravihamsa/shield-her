package com.shieldher.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** Unified history row shown on the Incident History screen (SOS, voice SOS, timer events). */
@Entity
@Table(name = "incident_events")
public class IncidentEvent {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;
    @Column(nullable = false) private String type; // SOS | VOICE_SOS | TIMER
    @Column(nullable = false) private String title;
    @Column(columnDefinition = "TEXT") private String details;
    @Column(nullable = false) private String status = "RECORDED";
    private Double latitude;
    private Double longitude;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    public IncidentEvent() {}
    public IncidentEvent(User user, String type, String title, String details, String status, Double lat, Double lng) {
        this.user = user; this.type = type; this.title = title; this.details = details;
        this.status = status; this.latitude = lat; this.longitude = lng;
    }
    public UUID getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getType() { return type; }
    public void setType(String type) { this.type = type; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDetails() { return details; }
    public void setDetails(String details) { this.details = details; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }
    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }
    public Instant getCreatedAt() { return createdAt; }
}
