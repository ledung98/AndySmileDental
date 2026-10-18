package com.andysmiledental.api.security;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CustomUserDetailsService implements UserDetailsService {

    private final AccountRepository accountRepository;

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String accountId) throws UsernameNotFoundException {

        Account account = accountRepository.findByIdWithRoles(accountId)
                .orElseThrow(() ->
                        new UsernameNotFoundException("Account not found: " + accountId));

        return new CustomUserDetails(account);
    }

    @Transactional(readOnly = true)
    public UserDetails loadUserByPhoneOrEmail(String identifier) {

        Account account = accountRepository
                .findByPhoneNumberOrEmail(identifier, identifier)
                .orElseThrow(() ->
                        new UsernameNotFoundException("Account not found: " + identifier));

        return new CustomUserDetails(account);
    }
}
