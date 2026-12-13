package com.shieldher.controller;

import com.shieldher.common.ApiException;
import com.shieldher.dto.Dtos.*;
import com.shieldher.model.IncidentEvent;
import com.shieldher.model.User;
import com.shieldher.repo.IncidentEventRepository;
import com.shieldher.repo.UserRepository;
import com.shieldher.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/incidents")
public class IncidentController {

    private final IncidentEventRepository incidents;
    private final UserRepository users;
    private final CurrentUser currentUser;

    public IncidentController(IncidentEventRepository incidents, UserRepository users, CurrentUser currentUser) {
        this.incidents = incidents; this.users = users; this.currentUser = currentUser;
    }

    @GetMapping
    public List<IncidentView> list(@RequestParam(required = false) String type) {
        List<IncidentEvent> all = incidents.findAllByUserIdOrderByCreatedAtDesc(currentUser.id());
        if (type != null && !type.isBlank())
            all = all.stream().filter(i -> i.getType().equalsIgnoreCase(type)).toList();
        return all.stream().map(IncidentController::view).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public IncidentView create(@Valid @RequestBody IncidentRequest req) {
        User u = users.getReferenceById(currentUser.id());
        IncidentEvent e = new IncidentEvent(u, req.type().toUpperCase(), req.title(), req.details(),
                req.status() != null ? req.status().toUpperCase() : "RECORDED", req.latitude(), req.longitude());
        return view(incidents.save(e));
    }

    @GetMapping("/{id}")
    public IncidentView get(@PathVariable java.util.UUID id) {
        return view(incidents.findByIdAndUserId(id, currentUser.id()).orElseThrow(() -> ApiException.notFound("Incident")));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable java.util.UUID id) {
        IncidentEvent e = incidents.findByIdAndUserId(id, currentUser.id()).orElseThrow(() -> ApiException.notFound("Incident"));
        incidents.delete(e);
    }

    static IncidentView view(IncidentEvent e) {
        return new IncidentView(e.getId(), e.getType(), e.getTitle(), e.getDetails(), e.getStatus(),
                e.getLatitude(), e.getLongitude(), e.getCreatedAt());
    }
}
