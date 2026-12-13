package com.shieldher.security;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

/** Validates the Bearer JWT on every /api/** route except auth + health. */
@Component
public class AuthFilter extends OncePerRequestFilter {

    public static final String ATTR_USER_ID = "shieldher.userId";
    public static final String ATTR_EMAIL = "shieldher.email";

    // Only login/register are public; /api/auth/me still requires a valid token.
    private static final List<String> PUBLIC_PREFIXES = List.of("/api/auth/login", "/api/auth/register", "/api/health");

    private final JwtService jwtService;

    public AuthFilter(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        if (!path.startsWith("/api/")) return true;
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) return true;
        return PUBLIC_PREFIXES.stream().anyMatch(path::startsWith);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) {
            writeError(response, "Missing or invalid Authorization header. Please log in again.");
            return;
        }
        try {
            Claims claims = jwtService.parse(header.substring(7).trim());
            request.setAttribute(ATTR_USER_ID, UUID.fromString(claims.getSubject()));
            request.setAttribute(ATTR_EMAIL, claims.get("email", String.class));
        } catch (Exception e) {
            writeError(response, "Your session has expired. Please log in again.");
            return;
        }
        chain.doFilter(request, response);
    }

    private void writeError(HttpServletResponse response, String message) throws IOException {
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType("application/json");
        response.getWriter().write("{\"error\":\"" + message.replace("\"", "'") + "\"}");
    }
}
