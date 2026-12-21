package com.andysmiledental.api.security;

import com.andysmiledental.api.entity.Account;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseCookie;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Date;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock JwtTokenProvider jwtTokenProvider;
    @Mock CustomUserDetailsService customUserDetailsService;

    @InjectMocks
    JwtAuthenticationFilter filter;

    private static final String ACCOUNT_ID = "acc-1";
    private static final String TOKEN = "jwt-token";

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    private MockHttpServletRequest requestWithToken(String value) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setCookies(new jakarta.servlet.http.Cookie("accessToken", value));
        return request;
    }

    private Account account(boolean active, boolean deleted, boolean locked, LocalDateTime passwordChangedAt) {
        return Account.builder().accountId(ACCOUNT_ID).active(active).deleted(deleted).locked(locked)
                .passwordChangedAt(passwordChangedAt).build();
    }

    private void stubValidUser(Account account) throws Exception {
        when(jwtTokenProvider.validateToken(TOKEN)).thenReturn(true);
        when(jwtTokenProvider.getAccountIdFromToken(TOKEN)).thenReturn(ACCOUNT_ID);
        when(customUserDetailsService.loadUserByUsername(ACCOUNT_ID)).thenReturn(new CustomUserDetails(account));
    }

    private void clearCookieStub() {
        when(jwtTokenProvider.clearTokenCookie()).thenReturn(
                ResponseCookie.from("accessToken", "").maxAge(0).path("/").build());
    }

    // ---------- trường hợp không có token hợp lệ ----------

    @Test
    void noCookies_continuesChainWithoutAuthentication() throws Exception {
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(new MockHttpServletRequest(), new MockHttpServletResponse(), chain);

        verify(chain).doFilter(any(), any());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verifyNoInteractions(jwtTokenProvider, customUserDetailsService);
    }

    @Test
    void otherCookieOnly_ignored() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setCookies(new jakarta.servlet.http.Cookie("session", TOKEN));
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, new MockHttpServletResponse(), chain);

        verify(chain).doFilter(any(), any());
        verifyNoInteractions(jwtTokenProvider);
    }

    @Test
    void blankTokenValue_notValidated() throws Exception {
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(requestWithToken("   "), new MockHttpServletResponse(), chain);

        verify(chain).doFilter(any(), any());
        verify(jwtTokenProvider, never()).validateToken(anyString());
    }

    @Test
    void invalidToken_noAuthenticationAndNoCookieCleared() throws Exception {
        when(jwtTokenProvider.validateToken(TOKEN)).thenReturn(false);
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(requestWithToken(TOKEN), response, chain);

        verify(chain).doFilter(any(), any());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(response.getHeader("Set-Cookie")).isNull();
        verify(jwtTokenProvider, never()).getAccountIdFromToken(anyString());
    }

    @Test
    void validToken_accountDeletedFromDatabase_clearsCookieAndNoAuthentication() throws Exception {
        when(jwtTokenProvider.validateToken(TOKEN)).thenReturn(true);
        when(jwtTokenProvider.getAccountIdFromToken(TOKEN)).thenReturn(ACCOUNT_ID);
        when(customUserDetailsService.loadUserByUsername(ACCOUNT_ID))
                .thenThrow(new UsernameNotFoundException("Account not found"));
        clearCookieStub();
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(requestWithToken(TOKEN), response, chain);

        verify(chain).doFilter(any(), any());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(response.getHeader("Set-Cookie")).contains("accessToken=");
    }

    // ---------- trường hợp token hợp lệ ----------

    @Test
    void validToken_activeAccountWithoutPasswordChange_setsAuthentication() throws Exception {
        stubValidUser(account(true, false, false, null));
        MockHttpServletRequest request = requestWithToken(TOKEN);
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(request, new MockHttpServletResponse(), chain);

        verify(chain).doFilter(any(), any());
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        assertThat(auth).isNotNull();
        assertThat(auth.getPrincipal()).isInstanceOf(CustomUserDetails.class);
        assertThat(((CustomUserDetails) auth.getPrincipal()).getAccountId()).isEqualTo(ACCOUNT_ID);
        assertThat(auth.getDetails()).isNotNull();
    }

    @Test
    void validToken_disabledAccount_clearsCookieAndNoAuthentication() throws Exception {
        stubValidUser(account(false, false, false, null));
        clearCookieStub();
        MockHttpServletResponse response = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(requestWithToken(TOKEN), response, chain);

        verify(chain).doFilter(any(), any());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(response.getHeader("Set-Cookie")).contains("accessToken=");
    }

    @Test
    void validToken_deletedAccount_clearsCookie() throws Exception {
        stubValidUser(account(true, true, false, null));
        clearCookieStub();
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(requestWithToken(TOKEN), response, mock(FilterChain.class));

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(response.getHeader("Set-Cookie")).contains("accessToken=");
    }

    @Test
    void validToken_lockedAccount_clearsCookie() throws Exception {
        stubValidUser(account(true, false, true, null));
        clearCookieStub();
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(requestWithToken(TOKEN), response, mock(FilterChain.class));

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(response.getHeader("Set-Cookie")).contains("accessToken=");
    }

    @Test
    void validToken_issuedBeforePasswordChange_clearsCookie() throws Exception {
        LocalDateTime changedAt = LocalDateTime.now();
        stubValidUser(account(true, false, false, changedAt));
        when(jwtTokenProvider.getIssuedAtFromToken(TOKEN))
                .thenReturn(Date.from(changedAt.minusHours(1).atZone(ZoneId.systemDefault()).toInstant()));
        clearCookieStub();
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(requestWithToken(TOKEN), response, mock(FilterChain.class));

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(response.getHeader("Set-Cookie")).contains("accessToken=");
    }

    @Test
    void validToken_issuedAfterPasswordChange_setsAuthentication() throws Exception {
        LocalDateTime changedAt = LocalDateTime.now().minusHours(2);
        stubValidUser(account(true, false, false, changedAt));
        when(jwtTokenProvider.getIssuedAtFromToken(TOKEN)).thenReturn(new Date());

        filter.doFilter(requestWithToken(TOKEN), new MockHttpServletResponse(), mock(FilterChain.class));

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
    }

    @Test
    void validToken_passwordChangedButIssuedAtMissing_clearsCookie() throws Exception {
        stubValidUser(account(true, false, false, LocalDateTime.now().minusHours(2)));
        when(jwtTokenProvider.getIssuedAtFromToken(TOKEN)).thenReturn(null);
        clearCookieStub();
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(requestWithToken(TOKEN), response, mock(FilterChain.class));

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(response.getHeader("Set-Cookie")).contains("accessToken=");
    }
}
