package com.andysmiledental.api.filter;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RateLimitingFilter implements Filter {

    // Lưu bucket theo IP trong bộ nhớ, đủ dùng cho môi trường đơn node (đồ án)
    private final ConcurrentHashMap<String, Bucket> loginBuckets = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Bucket> generalBuckets = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {

        HttpServletRequest httpRequest = (HttpServletRequest) request;
        HttpServletResponse httpResponse = (HttpServletResponse) response;

        String ip = resolveClientIp(httpRequest);
        String path = httpRequest.getRequestURI();

        Bucket bucket;
        if (path.startsWith("/api/auth/login")) {
            // Endpoint login: giới hạn nghiêm hơn, 10 request/phút/IP
            bucket = loginBuckets.computeIfAbsent(ip, k -> buildLoginBucket());
        } else {
            // Các endpoint khác: 100 request/phút/IP
            bucket = generalBuckets.computeIfAbsent(ip, k -> buildGeneralBucket());
        }

        if (bucket.tryConsume(1)) {
            chain.doFilter(request, response);
        } else {
            // Trả về 429 theo format ApiResponse chuẩn
            httpResponse.setStatus(429);
            httpResponse.setContentType(MediaType.APPLICATION_JSON_VALUE);
            httpResponse.setCharacterEncoding("UTF-8");
            ApiResponse<Void> body = ApiResponse.error("Quá nhiều yêu cầu. Vui lòng thử lại sau.");
            httpResponse.getWriter().write(objectMapper.writeValueAsString(body));
        }
    }

    // Lấy IP thật khi request đi qua reverse proxy
    private String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    // 10 token/phút, nạp lại hoàn toàn sau mỗi phút
    private Bucket buildLoginBucket() {
        Bandwidth limit = Bandwidth.builder()
                .capacity(10)
                .refillGreedy(10, Duration.ofMinutes(1))
                .build();
        return Bucket.builder().addLimit(limit).build();
    }

    // 100 token/phút, nạp lại hoàn toàn sau mỗi phút
    private Bucket buildGeneralBucket() {
        Bandwidth limit = Bandwidth.builder()
                .capacity(100)
                .refillGreedy(100, Duration.ofMinutes(1))
                .build();
        return Bucket.builder().addLimit(limit).build();
    }
}
