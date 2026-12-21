// FILE LƯU TẠM (file 21, J4). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/security/JwtSecurityFilterTest.java
// Phạm vi: JwtTokenProvider (tạo và đọc token, token sai, token rỗng) và JwtAuthenticationFilter (không có cookie thì đi tiếp không xác thực).
// Dùng ReflectionTestUtils để gán jwtSecret và jwtExpirationMs (hai field @Value).
// Chưa biên dịch, chưa chạy. Cần kiểm độ dài khóa tối thiểu của jwtSecret khi chạy.
package com.andysmiledental.api.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class JwtSecurityFilterTest {

    private static final String SECRET = "unit-test-secret-key-0123456789-abcdefghijklmnopqrstuvwxyz";

    private JwtTokenProvider provider;

    @Mock CustomUserDetailsService customUserDetailsService;
    @Mock HttpServletRequest request;
    @Mock HttpServletResponse response;
    @Mock FilterChain chain;

    @InjectMocks
    JwtAuthenticationFilter filter;

    @BeforeEach
    void setUp() {
        provider = new JwtTokenProvider();
        ReflectionTestUtils.setField(provider, "jwtSecret", SECRET);
        ReflectionTestUtils.setField(provider, "jwtExpirationMs", 3_600_000L);
        ReflectionTestUtils.setField(filter, "jwtTokenProvider", provider);
        SecurityContextHolder.clearContext();
    }

    @Test
    void token_roundTrip_returnsSameAccountId() {
        String token = provider.generateToken("acc-001");

        assertThat(provider.validateToken(token)).isTrue();
        assertThat(provider.getAccountIdFromToken(token)).isEqualTo("acc-001");
    }

    @Test
    void validateToken_garbage_returnsFalse() {
        assertThat(provider.validateToken("khong.phai.jwt")).isFalse();
    }

    @Test
    void validateToken_signedWithOtherSecret_returnsFalse() {
        JwtTokenProvider other = new JwtTokenProvider();
        ReflectionTestUtils.setField(other, "jwtSecret", "another-secret-key-0123456789-ABCDEFGHIJKLMNOPQRSTUVWXYZ");
        ReflectionTestUtils.setField(other, "jwtExpirationMs", 3_600_000L);
        String foreign = other.generateToken("acc-001");

        assertThat(provider.validateToken(foreign)).isFalse();
    }

    @Test
    void generateTokenCookie_isHttpOnlyAndNamedAccessToken() {
        var cookie = provider.generateTokenCookie("acc-001");

        assertThat(cookie.isHttpOnly()).isTrue();
        assertThat(cookie.getName()).isEqualTo("accessToken");
    }

    @Test
    void filter_noCookie_continuesChainWithoutAuthentication() throws Exception {
        when(request.getCookies()).thenReturn(null);

        filter.doFilterInternal(request, response, chain);

        verify(chain).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(customUserDetailsService, never()).loadUserByUsername(anyString());
    }
}
