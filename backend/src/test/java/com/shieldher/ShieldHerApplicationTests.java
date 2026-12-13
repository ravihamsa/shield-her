package com.shieldher;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.*;
import com.shieldher.dto.Dtos.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ShieldHerApplicationTests {

    @Autowired TestRestTemplate rest;

    @Test
    void healthIsPublic() {
        ResponseEntity<String> r = rest.getForEntity("/api/health", String.class);
        assertEquals(200, r.getStatusCode().value());
        assertTrue(r.getBody() != null && r.getBody().contains("UP"));
    }

    @Test
    void registerLoginAndContactFlow() {
        String email = "test" + System.nanoTime() + "@example.com";
        ResponseEntity<AuthResponse> reg = rest.postForEntity("/api/auth/register",
                new RegisterRequest("Test User", email, "secret123"), AuthResponse.class);
        assertEquals(201, reg.getStatusCode().value());
        assertNotNull(reg.getBody());
        String token = reg.getBody().token();
        assertNotNull(token);

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        headers.setContentType(MediaType.APPLICATION_JSON);

        ResponseEntity<ContactView> contact = rest.postForEntity("/api/contacts",
                new HttpEntity<>(new ContactRequest("Mum", "+15551234567", "Family", null), headers), ContactView.class);
        assertEquals(201, contact.getStatusCode().value());
        assertEquals("Mum", contact.getBody().name());

        ResponseEntity<String> sos = rest.postForEntity("/api/sos",
                new HttpEntity<>(new SosRequest(1.0, 2.0, 10.0, "help", "ACTIVATED", "SMS", null), headers), String.class);
        assertEquals(201, sos.getStatusCode().value());

        ResponseEntity<String> unauth = rest.getForEntity("/api/contacts", String.class);
        assertEquals(401, unauth.getStatusCode().value());
    }
}
