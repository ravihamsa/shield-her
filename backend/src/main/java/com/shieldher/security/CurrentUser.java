package com.shieldher.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.UUID;

@Component
public class CurrentUser {
    public UUID id() {
        var attrs = (ServletRequestAttributes) RequestContextHolder.currentRequestAttributes();
        HttpServletRequest req = attrs.getRequest();
        Object v = req.getAttribute(AuthFilter.ATTR_USER_ID);
        if (v == null) throw new IllegalStateException("No authenticated user on request");
        return (UUID) v;
    }
}
