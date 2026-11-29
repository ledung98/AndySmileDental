package com.andysmiledental.api.controller;

import com.andysmiledental.api.controller.patient.PatientRatingController;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.security.CustomUserDetails;
import com.andysmiledental.api.service.interfaces.patient.IRatingService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.lang.reflect.Proxy;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PatientRatingRouteTest {

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    // Đường dẫn mới xử lý request của PATIENT, đường dẫn cũ không còn mapping.
    @Test
    void ratingUsesUnversionedPatientPath() throws Exception {
        IRatingService service = (IRatingService) Proxy.newProxyInstance(
                IRatingService.class.getClassLoader(),
                new Class<?>[]{IRatingService.class},
                (proxy, method, args) -> null);
        CustomUserDetails patient = new CustomUserDetails(
                Account.builder().accountId("test-account-id").build());
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(patient, null,
                        List.of(new SimpleGrantedAuthority("ROLE_PATIENT"))));

        MockMvc mvc = MockMvcBuilders.standaloneSetup(new PatientRatingController(service))
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
        String request = "{\"bookingId\":\"test-booking-id\",\"ratingScore\":5}";

        mvc.perform(post("/api/patient/ratings").contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/patient/ratings").contentType(MediaType.APPLICATION_JSON).content(request))
                .andExpect(status().isNotFound());
    }
}
