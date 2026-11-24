package com.andysmiledental.api.filter;

import com.andysmiledental.api.dto.response.ApiResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import java.util.stream.Collectors;

@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RateLimitingFilter implements Filter {

    // Các endpoint xác thực nhạy cảm áp giới hạn chặt; so khớp chính xác path trong AuthController
    static final Set<String> AUTH_PATHS = Set.of(
            "/api/auth/login",
            "/api/auth/register",
            "/api/auth/verify-otp",
            "/api/auth/google-login"
    );

    // Trần số bucket mỗi map, tránh bị làm đầy bộ nhớ bằng rất nhiều IP
    static final int MAX_BUCKETS = 50_000;

    // Bucket không dùng quá 10 phút thì bị dọn trong lượt dọn định kỳ
    private static final long IDLE_EVICT_MILLIS = Duration.ofMinutes(10).toMillis();

    // Sau 1 phút không dùng, bucket đã nạp đầy lại nên xóa đi không làm mất trạng thái giới hạn
    private static final long REFILLED_MILLIS = Duration.ofMinutes(1).toMillis();

    // Lưu bucket theo IP trong bộ nhớ, đủ dùng cho môi trường đơn node (đồ án)
    private final ConcurrentHashMap<String, BucketEntry> authBuckets = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, BucketEntry> generalBuckets = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Set<String> trustedProxies;
    private final String proxySecret;

    // Đọc danh sách IP reverse proxy tin cậy, phân tách bằng dấu phẩy; mặc định rỗng là không tin proxy nào
    public RateLimitingFilter(@Value("${app.security.trusted-proxies:}") String trustedProxiesValue,
                              @Value("${app.security.proxy-secret:}") String proxySecret) {
        this.trustedProxies = Arrays.stream(trustedProxiesValue.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toUnmodifiableSet());
        this.proxySecret = proxySecret;
    }

    // Giới hạn số request theo IP: endpoint xác thực 10/phút, còn lại 100/phút; vượt thì trả 429
    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {

        HttpServletRequest httpRequest = (HttpServletRequest) request;
        HttpServletResponse httpResponse = (HttpServletResponse) response;

        String ip = resolveClientIp(httpRequest);
        httpRequest.setAttribute("app.clientIp", ip);
        String path = normalizePath(httpRequest);

        Bucket bucket = AUTH_PATHS.contains(path)
                ? getOrCreateBucket(authBuckets, ip, this::buildAuthBucket)
                : getOrCreateBucket(generalBuckets, ip, this::buildGeneralBucket);

        ConsumptionProbe probe = bucket.tryConsumeAndReturnRemaining(1);
        if (probe.isConsumed()) {
            chain.doFilter(request, response);
            return;
        }

        // Trả về 429 theo format ApiResponse chuẩn, kèm số giây phải chờ trước khi thử lại
        long retryAfterSeconds = Math.max(1, (probe.getNanosToWaitForRefill() + 999_999_999L) / 1_000_000_000L);
        httpResponse.setStatus(429);
        httpResponse.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfterSeconds));
        httpResponse.setContentType(MediaType.APPLICATION_JSON_VALUE);
        httpResponse.setCharacterEncoding("UTF-8");
        ApiResponse<Void> body = ApiResponse.fail("Quá nhiều yêu cầu. Vui lòng thử lại sau.");
        httpResponse.getWriter().write(objectMapper.writeValueAsString(body));
    }

    // Lấy IP client. Chỉ đọc X-Forwarded-For khi request đến từ proxy tin cậy, vì client tự gửi header này được.
    // Duyệt XFF từ phải sang trái, IP đầu tiên không thuộc proxy tin cậy là IP client thật.
    String resolveClientIp(HttpServletRequest request) {
        String remoteAddr = request.getRemoteAddr();
        String forwardedByPages = request.getHeader("X-Andy-Client-IP");
        String receivedSecret = request.getHeader("X-Andy-Proxy-Secret");
        if (proxySecret != null && !proxySecret.isBlank()
                && forwardedByPages != null && !forwardedByPages.isBlank()
                && forwardedByPages.length() <= 45 && !forwardedByPages.contains(",")
                && receivedSecret != null
                && MessageDigest.isEqual(proxySecret.getBytes(StandardCharsets.UTF_8),
                        receivedSecret.getBytes(StandardCharsets.UTF_8))) {
            return forwardedByPages;
        }
        if (!trustedProxies.contains(remoteAddr)) {
            return remoteAddr;
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded == null || forwarded.isBlank()) {
            return remoteAddr;
        }
        String[] hops = forwarded.split(",");
        for (int i = hops.length - 1; i >= 0; i--) {
            String hop = hops[i].trim();
            if (!hop.isEmpty() && !trustedProxies.contains(hop)) {
                return hop;
            }
        }
        return remoteAddr;
    }

    // Bỏ context path và dấu "/" cuối để so khớp path chính xác
    private String normalizePath(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if (path.length() > 1 && path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }
        return path;
    }

    // Lấy bucket của IP, tạo mới nếu chưa có; khi map chạm trần thì dọn trước khi tạo
    private Bucket getOrCreateBucket(ConcurrentHashMap<String, BucketEntry> buckets, String ip,
                                     Supplier<Bucket> factory) {
        BucketEntry entry = buckets.get(ip);
        if (entry == null) {
            if (buckets.size() >= MAX_BUCKETS) {
                evictForCapacity(buckets);
            }
            entry = buckets.computeIfAbsent(ip, k -> new BucketEntry(factory.get()));
        }
        entry.touch();
        return entry.bucket();
    }

    // Dọn khi map đầy: xóa bucket đã nạp đầy lại trước; nếu vẫn đầy thì xóa bucket lâu không dùng nhất
    // cho tới khi còn 90% trần. Trường hợp thứ hai hiếm gặp vì cần rất nhiều IP thật trong một phút.
    private synchronized void evictForCapacity(ConcurrentHashMap<String, BucketEntry> buckets) {
        if (buckets.size() < MAX_BUCKETS) {
            return;
        }
        removeIdleLongerThan(buckets, REFILLED_MILLIS);
        int target = (int) (MAX_BUCKETS * 0.9);
        if (buckets.size() >= MAX_BUCKETS) {
            int toRemove = buckets.size() - target;
            buckets.entrySet().stream()
                    .sorted(Comparator.comparingLong(e -> e.getValue().lastAccessMillis))
                    .limit(toRemove)
                    .map(Map.Entry::getKey)
                    .toList()
                    .forEach(buckets::remove);
            log.warn("Rate limit: số bucket chạm trần {}, đã xóa {} bucket lâu không dùng", MAX_BUCKETS, toRemove);
        }
    }

    // Dọn định kỳ mỗi 5 phút các bucket không dùng quá 10 phút
    @Scheduled(fixedDelay = 300_000)
    public void evictIdleBuckets() {
        removeIdleLongerThan(authBuckets, IDLE_EVICT_MILLIS);
        removeIdleLongerThan(generalBuckets, IDLE_EVICT_MILLIS);
    }

    // Xóa các bucket có lần truy cập cuối cũ hơn ngưỡng cho trước
    private void removeIdleLongerThan(ConcurrentHashMap<String, BucketEntry> buckets, long idleMillis) {
        long threshold = System.currentTimeMillis() - idleMillis;
        buckets.entrySet().removeIf(e -> e.getValue().lastAccessMillis < threshold);
    }

    // 10 token/phút, nạp lại hoàn toàn sau mỗi phút
    private Bucket buildAuthBucket() {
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

    // Bucket kèm thời điểm truy cập cuối để biết bucket nào được phép dọn
    private static final class BucketEntry {
        private final Bucket bucket;
        private volatile long lastAccessMillis;

        BucketEntry(Bucket bucket) {
            this.bucket = bucket;
            this.lastAccessMillis = System.currentTimeMillis();
        }

        Bucket bucket() {
            return bucket;
        }

        // Cập nhật thời điểm truy cập cuối
        void touch() {
            lastAccessMillis = System.currentTimeMillis();
        }
    }
}
