package com.andysmiledental.api.payment.controller;

import com.andysmiledental.api.constant.VnPayChannel;
import com.andysmiledental.api.payment.service.PaymentApplicationService;
import com.andysmiledental.api.security.CustomUserDetails;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

/** DEF-09: đường bệnh nhân phải gọi thẳng start 6 tham số (có @Transactional), không qua overload default. */
class PatientPaymentControllerTest {

    @Test
    @DisplayName("DEF-09 bệnh nhân bắt đầu VNPay gọi start 6 tham số với kênh LINK, không renew")
    void start_callsSixArgumentOverload() {
        PaymentApplicationService service = mock(PaymentApplicationService.class);
        PatientPaymentController controller = new PatientPaymentController(service);
        CustomUserDetails user = mock(CustomUserDetails.class);
        Mockito.when(user.getAccountId()).thenReturn("acc-1");
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("127.0.0.1");

        controller.start("INV-1", user, request);

        verify(service).start(eq("INV-1"), eq("acc-1"), eq(false), eq("127.0.0.1"),
                eq(VnPayChannel.LINK), eq(false));
    }
}
