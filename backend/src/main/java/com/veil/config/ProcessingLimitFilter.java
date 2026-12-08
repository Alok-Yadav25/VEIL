package com.veil.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.concurrent.Semaphore;

/** Bounds the whole multipart/decode/crypto/encode request, before raster allocation. */
@Component
@Order(10)
public class ProcessingLimitFilter extends OncePerRequestFilter {
    private final Semaphore processing = new Semaphore(1, true);

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        if (!request.getRequestURI().startsWith("/api/")) {
            chain.doFilter(request, response);
            return;
        }
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Content-Type-Options", "nosniff");
        boolean expensive = "POST".equals(request.getMethod());
        if (expensive && !processing.tryAcquire()) {
            response.setStatus(429);
            response.setHeader("Retry-After", "2");
            response.setContentType("application/json");
            response.getWriter().write("{\"status\":429,\"errorCode\":\"PROCESSING_BUSY\",\"message\":\"Another image operation is running. Please retry shortly.\"}");
            return;
        }
        try {
            chain.doFilter(request, response);
        } finally {
            if (expensive) processing.release();
        }
    }
}
