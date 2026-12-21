package com.andysmiledental.api.security;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.repository.AccountRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CustomUserDetailsServiceTest {

    @Mock AccountRepository accountRepository;

    @InjectMocks
    CustomUserDetailsService service;

    private static final String ACCOUNT_ID = "acc-001";
    private static final String PHONE = "0901234567";

    @Test
    void loadUserByUsername_unknownAccount_throwsUsernameNotFound() {
        when(accountRepository.findByIdWithRoles("acc-x")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.loadUserByUsername("acc-x"))
                .isInstanceOf(UsernameNotFoundException.class)
                .hasMessageContaining("acc-x");
    }

    @Test
    void loadUserByUsername_knownAccount_returnsCustomUserDetails() {
        Account account = Account.builder().accountId(ACCOUNT_ID).active(true).deleted(false).locked(false).build();
        when(accountRepository.findByIdWithRoles(ACCOUNT_ID)).thenReturn(Optional.of(account));

        UserDetails details = service.loadUserByUsername(ACCOUNT_ID);

        assertThat(details).isInstanceOf(CustomUserDetails.class);
        assertThat(details.getUsername()).isEqualTo(ACCOUNT_ID);
        assertThat(details.isEnabled()).isTrue();
        assertThat(details.isAccountNonLocked()).isTrue();
    }

    @Test
    void loadUserByUsername_lockedAccount_reportsNotNonLocked() {
        Account account = Account.builder().accountId(ACCOUNT_ID).active(true).deleted(false).locked(true).build();
        when(accountRepository.findByIdWithRoles(ACCOUNT_ID)).thenReturn(Optional.of(account));

        UserDetails details = service.loadUserByUsername(ACCOUNT_ID);

        assertThat(details.isAccountNonLocked()).isFalse();
    }

    @Test
    void loadUserByUsername_deletedAccount_reportsDisabled() {
        Account account = Account.builder().accountId(ACCOUNT_ID).active(true).deleted(true).locked(false).build();
        when(accountRepository.findByIdWithRoles(ACCOUNT_ID)).thenReturn(Optional.of(account));

        UserDetails details = service.loadUserByUsername(ACCOUNT_ID);

        assertThat(details.isEnabled()).isFalse();
    }

    @Test
    void loadUserByPhoneOrEmail_unknownIdentifier_throwsUsernameNotFound() {
        when(accountRepository.findByPhoneNumberOrEmail("ghost@example.com", "ghost@example.com"))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.loadUserByPhoneOrEmail("ghost@example.com"))
                .isInstanceOf(UsernameNotFoundException.class);
    }

    @Test
    void loadUserByPhoneOrEmail_knownIdentifier_returnsAccountDetails() {
        Account account = Account.builder().accountId(ACCOUNT_ID).active(true).build();
        when(accountRepository.findByPhoneNumberOrEmail(PHONE, PHONE)).thenReturn(Optional.of(account));

        UserDetails details = service.loadUserByPhoneOrEmail(PHONE);

        assertThat(details.getUsername()).isEqualTo(ACCOUNT_ID);
    }
}
