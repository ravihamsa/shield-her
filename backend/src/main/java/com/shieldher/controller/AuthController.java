package com.shieldher.controller;

import com.shieldher.common.ApiException;
import com.shieldher.dto.Dtos.*;
import com.shieldher.model.User;
import com.shieldher.repo.UserRepository;
import com.shieldher.security.JwtService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final JwtService jwt;

    public AuthController(UserRepository users, PasswordEncoder passwords, JwtService jwt) {
        this.users = users; this.passwords = passwords; this.jwt = jwt;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (users.findByEmailIgnoreCase(email).isPresent())
            throw ApiException.conflict("An account with this email already exists. Please log in.");
        User u = new User();
        u.setName(req.name().trim());
        u.setEmail(email);
        u.setPasswordHash(passwords.encode(req.password()));
        users.save(u);
        return new AuthResponse(jwt.generateToken(u.getId(), u.getEmail()), view(u));
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        User u = users.findByEmailIgnoreCase(req.email().trim().toLowerCase())
                .filter(x -> passwords.matches(req.password(), x.getPasswordHash()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Incorrect email or password."));
        return new AuthResponse(jwt.generateToken(u.getId(), u.getEmail()), view(u));
    }

    @GetMapping("/me")
    public UserView me(@RequestAttribute(value = "shieldher.userId") java.util.UUID userId) {
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        return view(u);
    }

    static UserView view(User u) { return new UserView(u.getId(), u.getName(), u.getEmail()); }
}
