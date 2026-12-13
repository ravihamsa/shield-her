package com.shieldher.controller;

import com.shieldher.common.ApiException;
import com.shieldher.dto.Dtos.*;
import com.shieldher.model.EmergencyContact;
import com.shieldher.model.User;
import com.shieldher.repo.EmergencyContactRepository;
import com.shieldher.repo.UserRepository;
import com.shieldher.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/contacts")
public class ContactController {

    private final EmergencyContactRepository contacts;
    private final UserRepository users;
    private final CurrentUser currentUser;

    public ContactController(EmergencyContactRepository contacts, UserRepository users, CurrentUser currentUser) {
        this.contacts = contacts; this.users = users; this.currentUser = currentUser;
    }

    @GetMapping
    public List<ContactView> list() {
        return contacts.findAllByUserIdOrderByCreatedAtAsc(currentUser.id()).stream().map(ContactController::view).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ContactView create(@Valid @RequestBody ContactRequest req) {
        User u = users.getReferenceById(currentUser.id());
        EmergencyContact c = new EmergencyContact();
        c.setUser(u); apply(c, req);
        return view(contacts.save(c));
    }

    @PutMapping("/{id}")
    public ContactView update(@PathVariable java.util.UUID id, @Valid @RequestBody ContactRequest req) {
        EmergencyContact c = contacts.findByIdAndUserId(id, currentUser.id())
                .orElseThrow(() -> ApiException.notFound("Contact"));
        apply(c, req);
        return view(contacts.save(c));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable java.util.UUID id) {
        EmergencyContact c = contacts.findByIdAndUserId(id, currentUser.id())
                .orElseThrow(() -> ApiException.notFound("Contact"));
        contacts.delete(c);
    }

    private static void apply(EmergencyContact c, ContactRequest r) {
        c.setName(r.name().trim()); c.setPhone(r.phone().trim());
        c.setRelationship(r.relationship()); c.setNotes(r.notes());
    }
    static ContactView view(EmergencyContact c) {
        return new ContactView(c.getId(), c.getName(), c.getPhone(), c.getRelationship(), c.getNotes(), c.getCreatedAt());
    }
}
