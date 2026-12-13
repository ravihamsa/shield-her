package com.shieldher.controller;

import com.shieldher.dto.Dtos.*;
import com.shieldher.model.IncidentEvent;
import com.shieldher.model.SosIncident;
import com.shieldher.model.User;
import com.shieldher.repo.IncidentEventRepository;
import com.shieldher.repo.SosIncidentRepository;
import com.shieldher.repo.UserRepository;
import com.shieldher.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/sos")
public class SosController {

    private final SosIncidentRepository sosRepo;
    private final IncidentEventRepository incidents;
    private final UserRepository users;
    private final CurrentUser currentUser;

    public SosController(SosIncidentRepository sosRepo, IncidentEventRepository incidents, UserRepository users, CurrentUser currentUser) {
        this.sosRepo = sosRepo; this.incidents = incidents; this.users = users; this.currentUser = currentUser;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SosView trigger(@Valid @RequestBody SosRequest req) {
        User u = users.getReferenceById(currentUser.id());
        SosIncident s = new SosIncident();
        s.setUser(u);
        s.setLatitude(req.latitude()); s.setLongitude(req.longitude());
        s.setAccuracyMeters(req.accuracyMeters()); s.setMessage(req.message());
        s.setStatus(req.status() != null ? req.status() : "ACTIVATED");
        s.setChannel(req.channel() != null ? req.channel() : "SMS_OR_SHARE");
        SosIncident saved = sosRepo.save(s);

        boolean voice = "VOICE".equalsIgnoreCase(req.source());
        incidents.save(new IncidentEvent(u, voice ? "VOICE_SOS" : "SOS",
                voice ? "Voice SOS activated" : "SOS activated",
                req.message(), saved.getStatus(), req.latitude(), req.longitude()));
        return view(saved);
    }

    @GetMapping
    public List<SosView> list() {
        return sosRepo.findAllByUserIdOrderByCreatedAtDesc(currentUser.id()).stream().map(SosController::view).toList();
    }

    static SosView view(SosIncident s) {
        return new SosView(s.getId(), s.getLatitude(), s.getLongitude(), s.getAccuracyMeters(),
                s.getMessage(), s.getStatus(), s.getChannel(), s.getCreatedAt());
    }
}
