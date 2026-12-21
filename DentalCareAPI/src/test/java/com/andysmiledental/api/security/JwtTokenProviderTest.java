package com.andysmiledental.api.security;

import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseCookie;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;
import java.util.Date;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Bao phu cookie va cac ham doc token cua JwtTokenProvider ma test cu chua cham toi:
 * cookie xoa token khi dang xuat, thoi diem phat hanh (iat) va kiem tra chu ky.
 */
class JwtTokenProviderTest {

    private static final String SECRET = "unit-test-secret-key-at-least-thirty-two-bytes-long";
    private static final String ACCOUNT_ID = "acc-1";

    private JwtTokenProvider provider;

    @BeforeEach
    void setUp() {
        provider = new JwtTokenProvider();
        ReflectionTestUtils.setField(provider, "jwtSecret", SECRET);
        ReflectionTestUtils.setField(provider, "jwtExpirationMs", 3_600_000L);
        ReflectionTestUtils.setField(provider, "cookieSecure", false);
    }

    @Test
    void clearTokenCookie_emptiesValueAndExpiresImmediately() {
        ResponseCookie cookie = provider.clearTokenCookie();

        assertThat(cookie.getName()).isEqualTo("accessToken");
        assertThat(cookie.getValue()).isEmpty();
        assertThat(cookie.getMaxAge()).isEqualTo(Duration.ZERO);
        assertThat(cookie.isHttpOnly()).isTrue();
        assertThat(cookie.getPath()).isEqualTo("/");
        assertThat(cookie.getSameSite()).isEqualTo("Strict");
        assertThat(cookie.isSecure()).isFalse();
    }

    @Test
    void clearTokenCookie_followsSecureSetting() {
        ReflectionTestUtils.setField(provider, "cookieSecure", true);

        assertThat(provider.clearTokenCookie().isSecure()).isTrue();
    }

    @Test
    void generateTokenCookie_carriesTokenWithExpiryInSeconds() {
        ResponseCookie cookie = provider.generateTokenCookie(ACCOUNT_ID);

        assertThat(cookie.getName()).isEqualTo("accessToken");
        assertThat(cookie.getValue()).isNotBlank();
        assertThat(cookie.getMaxAge()).isEqualTo(Duration.ofSeconds(3600));
        assertThat(provider.getAccountIdFromToken(cookie.getValue())).isEqualTo(ACCOUNT_ID);
    }

    @Test
    void getIssuedAtFromToken_returnsIssueTimeOfToken() {
        String token = provider.generateToken(ACCOUNT_ID);
        Date before = new Date(System.currentTimeMillis() - 2_000);

        Date issuedAt = provider.getIssuedAtFromToken(token);

        assertThat(issuedAt).isNotNull();
        assertThat(issuedAt).isAfter(before);
        assertThat(issuedAt).isBeforeOrEqualTo(new Date(System.currentTimeMillis() + 2_000));
    }

    @Test
    void getIssuedAtFromToken_tamperedToken_rejected() {
        String token = provider.generateToken(ACCOUNT_ID);
        String tampered = token.substring(0, token.length() - 2) + "xx";

        assertThatThrownBy(() -> provider.getIssuedAtFromToken(tampered))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void validateToken_ownToken_true() {
        assertThat(provider.validateToken(provider.generateToken(ACCOUNT_ID))).isTrue();
    }

    @Test
    void validateToken_garbage_false() {
        assertThat(provider.validateToken("khong-phai-jwt")).isFalse();
    }

    @Test
    void validateToken_signedWithAnotherSecret_false() {
        JwtTokenProvider other = new JwtTokenProvider();
        ReflectionTestUtils.setField(other, "jwtSecret", "another-secret-key-also-at-least-thirty-two-bytes");
        ReflectionTestUtils.setField(other, "jwtExpirationMs", 3_600_000L);

        assertThat(provider.validateToken(other.generateToken(ACCOUNT_ID))).isFalse();
    }
}
