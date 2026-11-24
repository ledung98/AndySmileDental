package com.andysmiledental.api.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Date;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtTokenProvider jwtTokenProvider;
    private final CustomUserDetailsService customUserDetailsService;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        // Đọc JWT từ httpOnly cookie, xác thực và set Authentication vào SecurityContext
        String token = extractTokenFromCookie(request);

        if (StringUtils.hasText(token) && jwtTokenProvider.validateToken(token)) {
            String accountId = jwtTokenProvider.getAccountIdFromToken(token);
            CustomUserDetails userDetails = loadUser(accountId);

            if (userDetails != null && isSessionStillValid(userDetails, token)) {
                UsernamePasswordAuthenticationToken auth =
                        new UsernamePasswordAuthenticationToken(
                                userDetails, null, userDetails.getAuthorities());
                auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(auth);
            } else {
                // Không set Authentication nên endpoint cần đăng nhập trả 401; xóa cookie để client bỏ token cũ
                response.addHeader("Set-Cookie", jwtTokenProvider.clearTokenCookie().toString());
            }
        }

        filterChain.doFilter(request, response);
    }

    // Tải tài khoản theo accountId trong token; tài khoản đã bị xóa khỏi DB thì trả null
    private CustomUserDetails loadUser(String accountId) {
        try {
            return (CustomUserDetails) customUserDetailsService.loadUserByUsername(accountId);
        } catch (UsernameNotFoundException e) {
            return null;
        }
    }

    // Token chỉ còn hiệu lực khi tài khoản đang hoạt động, không bị khóa (Admin hoặc no-show)
    // và token được phát sau lần đổi mật khẩu gần nhất
    private boolean isSessionStillValid(CustomUserDetails userDetails, String token) {
        if (!userDetails.isEnabled() || !userDetails.isAccountNonLocked()) {
            return false;
        }
        LocalDateTime passwordChangedAt = userDetails.getAccount().getPasswordChangedAt();
        if (passwordChangedAt == null) {
            return true;
        }
        Date issuedAt = jwtTokenProvider.getIssuedAtFromToken(token);
        // iat của JWT chỉ chính xác tới giây nên so với mốc đổi mật khẩu đã cắt về giây
        Instant changedAt = passwordChangedAt.atZone(ZoneId.systemDefault()).toInstant()
                .truncatedTo(ChronoUnit.SECONDS);
        return issuedAt != null && !issuedAt.toInstant().isBefore(changedAt);
    }

    // Đọc token từ cookie tên "accessToken" — không dùng Authorization header
    private String extractTokenFromCookie(HttpServletRequest request) {
        if (request.getCookies() == null) return null;

        for (Cookie cookie : request.getCookies()) {
            if ("accessToken".equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }
}

