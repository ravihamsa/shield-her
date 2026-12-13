package com.shieldher.controller;

import com.shieldher.common.ApiException;
import com.shieldher.dto.Dtos.*;
import com.shieldher.model.IncidentEvent;
import com.shieldher.model.SafetyTimer;
import com.shieldher.model.User;
import com.shieldher.repo.IncidentEventRepository;
import com.shieldher.repo.SafetyTimerRepository;
import com.shieldher.repo.UserRepository;
import com.shieldher.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/timers")
public class TimerController {

    private static final Set<String> STATUSES = Set.of("RUNNING", "CANCELLED", "EXPIRED", "COMPLETED");

    private final SafetyTimerRepository timers;
    private final IncidentEventRepository incidents;
    private final UserRepository users;
    private final CurrentUser currentUser;

    public TimerController(SafetyTimerRepository timers, IncidentEventRepository incidents, UserRepository users, CurrentUser currentUser) {
        this.timers = timers; this.incidents = incidents; this.users = users; this.currentUser = currentUser;
    }

    @GetMapping
    public List<TimerView> list() {
        return timers.findAllByUserIdOrderByCreatedAtDesc(currentUser.id()).stream().map(TimerController::view).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TimerView create(@Valid @RequestBody TimerRequest req) {
        User u = users.getReferenceById(currentUser.id());
        SafetyTimer t = new SafetyTimer();
        t.setUser(u);
        t.setLabel(req.label());
        t.setDurationSeconds(req.durationSeconds());
        t.setStartedAt(Instant.now());
        t.setExpiresAt(Instant.now().plusSeconds(req.durationSeconds()));
        t.setStatus("RUNNING");
        return view(timers.save(t));
    }

    @PutMapping("/{id}/status")
    public TimerView updateStatus(@PathVariable java.util.UUID id, @Valid @RequestBody TimerStatusRequest req) {
        String status = req.status().toUpperCase();
        if (!STATUSES.contains(status)) throw ApiException.badRequest("Invalid timer status: " + req.status());
        SafetyTimer t = timers.findByIdAndUserId(id, currentUser.id())
                .orElseThrow(() -> ApiException.notFound("Timer"));
        t.setStatus(status);
        SafetyTimer saved = timers.save(t);
        if (!"RUNNING".equals(status)) {
            String title = switch (status) {
                case "EXPIRED" -> "Safety timer expired";
                case "CANCELLED" -> "Safety timer cancelled";
                default -> "Safety timer completed";
            };
            incidents.save(new IncidentEvent(t.getUser(), "TIMER", title,
                    (t.getLabel() != null ? t.getLabel() : "Safety timer") + " (" + t.getDurationSeconds() + "s)",
                    status, null, null));
        }
        return view(saved);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable java.util.UUID id) {
        SafetyTimer t = timers.findByIdAndUserId(id, currentUser.id())
                .orElseThrow(() -> ApiException.notFound("Timer"));
        timers.delete(t);
    }

    static TimerView view(SafetyTimer t) {
        return new TimerView(t.getId(), t.getLabel(), t.getDurationSeconds(), t.getStartedAt(), t.getExpiresAt(), t.getStatus());
    }
}
