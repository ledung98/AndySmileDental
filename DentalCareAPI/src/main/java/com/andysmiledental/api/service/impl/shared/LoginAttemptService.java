package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Role;
import com.andysmiledental.api.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Throttle đăng nhập sai theo định danh (TASK-S5).
 * Sai 3 lần: chờ 30 giây giữa các lần thử. Sai 5 lần: khóa đăng nhập 15 phút, mỗi lần sai tiếp theo
 * khóa gấp đôi, tối đa 24 giờ. Tài khoản Admin không bị khóa, chỉ chờ 30 giây.
 * Thời hạn chờ lưu ở Account.lockedUntil, chỉ chặn đăng nhập; không bật cờ locked (cờ này dành cho
 * khóa của Admin và khóa do no-show), nên phiên đang đăng nhập không bị đá ra khi người khác dò mật khẩu.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LoginAttemptService {

    static final int THROTTLE_START_ATTEMPTS = 3;
    static final int LOCK_START_ATTEMPTS = 5;
    static final Duration THROTTLE_WAIT = Duration.ofSeconds(30);
    static final Duration FIRST_LOCK = Duration.ofMinutes(15);
    static final Duration MAX_LOCK = Duration.ofHours(24);
    // Quá 24 giờ kể từ lần chờ hoặc khóa gần nhất thì đếm lại từ đầu
    static final Duration ATTEMPT_RESET_AFTER = Duration.ofHours(24);
    // Trần số định danh không tồn tại được theo dõi trong bộ nhớ
    static final int MAX_UNKNOWN_ENTRIES = 50_000;

    private static final DateTimeFormatter LOCK_TIME_FORMAT = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");

    private final AccountRepository accountRepository;
    private final JavaMailSender mailSender;

    // Đếm sai cho định danh không tồn tại, để hành vi chờ giống hệt tài khoản thật
    private final ConcurrentHashMap<String, UnknownAttempt> unknownAttempts = new ConcurrentHashMap<>();

    // Tính thời gian phải chờ sau lần sai thứ attempts. Trả Duration.ZERO nếu chưa cần chờ.
    // Tài khoản Admin không bao giờ bị khóa (quyết định người dùng 24/11, khớp instructions_core mục 9):
    // chỉ phải chờ 30 giây giữa các lần thử từ lần sai thứ 3 để chống dò mật khẩu.
    static Duration computeWait(int attempts, boolean admin) {
        if (attempts < THROTTLE_START_ATTEMPTS) {
            return Duration.ZERO;
        }
        if (admin || attempts < LOCK_START_ATTEMPTS) {
            return THROTTLE_WAIT;
        }
        // Giới hạn số mũ để không tràn số khi bị dò rất nhiều lần
        int exponent = Math.min(attempts - LOCK_START_ATTEMPTS, 20);
        Duration lock = FIRST_LOCK.multipliedBy(1L << exponent);
        return lock.compareTo(MAX_LOCK) > 0 ? MAX_LOCK : lock;
    }

    // Số lần sai đã đến mức khóa (khác mức chờ 30 giây)
    static boolean isLockLevel(int attempts) {
        return attempts >= LOCK_START_ATTEMPTS;
    }

    // Tăng số lần đăng nhập sai của tài khoản và đặt thời hạn chờ hoặc khóa theo computeWait.
    // Chạy trong transaction riêng để commit ngay, tránh bị rollback theo transaction cha.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordFailedAttempt(String accountId) {
        accountRepository.findById(accountId).ifPresent(acc -> {
            LocalDateTime now = LocalDateTime.now();
            int previous = acc.getFailedLoginAttempts();
            if (acc.getLockedUntil() != null && acc.getLockedUntil().plus(ATTEMPT_RESET_AFTER).isBefore(now)) {
                previous = 0;
            }
            int attempts = previous + 1;
            acc.setFailedLoginAttempts(attempts);

            boolean admin = isAdmin(acc);
            Duration wait = computeWait(attempts, admin);
            if (!wait.isZero()) {
                acc.setLockedUntil(now.plus(wait));
            }
            accountRepository.saveAndFlush(acc);

            // Admin không bị khóa nên không gửi email thông báo khóa
            if (!admin && isLockLevel(attempts)) {
                sendLockNotification(acc.getEmail(), acc.getLockedUntil());
            }
        });
    }

    // Reset trạng thái sau khi đăng nhập thành công
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void resetAttempts(String accountId) {
        accountRepository.findById(accountId).ifPresent(acc -> {
            acc.setFailedLoginAttempts(0);
            acc.setLockedUntil(null);
            accountRepository.saveAndFlush(acc);
        });
    }

    // Thời gian còn phải chờ của tài khoản; ZERO nếu được thử đăng nhập ngay
    static Duration remainingWait(LocalDateTime waitUntil, LocalDateTime now) {
        if (waitUntil == null || !waitUntil.isAfter(now)) {
            return Duration.ZERO;
        }
        return Duration.between(now, waitUntil);
    }

    // Thời gian còn phải chờ của định danh không tồn tại
    public Duration unknownIdentifierWait(String identifier, LocalDateTime now) {
        UnknownAttempt attempt = unknownAttempts.get(normalize(identifier));
        return attempt == null ? Duration.ZERO : remainingWait(attempt.waitUntil(), now);
    }

    // Ghi nhận một lần sai cho định danh không tồn tại, cùng quy tắc chờ với tài khoản thật
    public void recordUnknownFailure(String identifier, LocalDateTime now) {
        String key = normalize(identifier);
        if (!unknownAttempts.containsKey(key) && unknownAttempts.size() >= MAX_UNKNOWN_ENTRIES) {
            evictUnknownForCapacity();
        }
        unknownAttempts.compute(key, (k, old) -> {
            int previous = old == null ? 0 : old.attempts();
            if (old != null && old.waitUntil() != null && old.waitUntil().plus(ATTEMPT_RESET_AFTER).isBefore(now)) {
                previous = 0;
            }
            int attempts = previous + 1;
            Duration wait = computeWait(attempts, false);
            LocalDateTime waitUntil = wait.isZero() ? (old == null ? null : old.waitUntil()) : now.plus(wait);
            return new UnknownAttempt(attempts, waitUntil, now);
        });
    }

    // Dọn định kỳ mỗi 5 phút các định danh không tồn tại đã lâu không bị thử lại
    @Scheduled(fixedDelay = 300_000)
    public void evictStaleUnknownAttempts() {
        LocalDateTime threshold = LocalDateTime.now().minus(ATTEMPT_RESET_AFTER);
        unknownAttempts.entrySet().removeIf(e -> e.getValue().lastSeen().isBefore(threshold));
    }

    // Khi chạm trần: xóa 10% định danh lâu không thử nhất
    private synchronized void evictUnknownForCapacity() {
        if (unknownAttempts.size() < MAX_UNKNOWN_ENTRIES) {
            return;
        }
        evictStaleUnknownAttempts();
        int toRemove = unknownAttempts.size() - (int) (MAX_UNKNOWN_ENTRIES * 0.9);
        if (toRemove > 0) {
            unknownAttempts.entrySet().stream()
                    .sorted(Comparator.comparing(e -> e.getValue().lastSeen()))
                    .limit(toRemove)
                    .map(Map.Entry::getKey)
                    .toList()
                    .forEach(unknownAttempts::remove);
        }
    }

    // Gửi email báo tài khoản bị khóa đăng nhập. Chạy nền để thời gian phản hồi không khác lần sai thường;
    // không ghi IP, không ghi mật khẩu, lỗi gửi mail không ảnh hưởng luồng đăng nhập.
    private void sendLockNotification(String email, LocalDateTime lockedUntil) {
        if (email == null || email.isBlank() || lockedUntil == null) {
            return;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(email);
        message.setSubject("AndySmile Dental - Tài khoản tạm khóa đăng nhập");
        message.setText("Tài khoản của bạn đã bị tạm khóa đăng nhập đến " + lockedUntil.format(LOCK_TIME_FORMAT)
                + " do nhập sai mật khẩu nhiều lần.\n"
                + "Nếu không phải bạn thực hiện, hãy đổi mật khẩu sau khi hết thời gian khóa.");
        CompletableFuture.runAsync(() -> {
            try {
                mailSender.send(message);
            } catch (Exception e) {
                log.warn("Gửi email thông báo khóa đăng nhập thất bại: {}", e.getClass().getSimpleName());
            }
        });
    }

    // Kiểm tra tài khoản có role ADMIN
    private static boolean isAdmin(Account acc) {
        return acc.getRoles().stream().map(Role::getRoleName).anyMatch("ADMIN"::equals);
    }

    // Chuẩn hóa định danh để email khác hoa thường vẫn tính chung một bộ đếm
    private static String normalize(String identifier) {
        return identifier == null ? "" : identifier.trim().toLowerCase(Locale.ROOT);
    }

    // Trạng thái đếm sai của một định danh không tồn tại
    private record UnknownAttempt(int attempts, LocalDateTime waitUntil, LocalDateTime lastSeen) {
    }
}
