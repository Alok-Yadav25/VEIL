package com.veil.repository;

import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import com.veil.util.ChecksumUtil;
import java.nio.charset.StandardCharsets;

/** Browser history is private to its HttpOnly session; non-HTTP tools use local scope. */
final class HistoryScope {
    private HistoryScope() {}
    static String owner() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            return ChecksumUtil.sha256Hex(attrs.getRequest().getSession(true).getId().getBytes(StandardCharsets.UTF_8));
        }
        return "local";
    }
}
