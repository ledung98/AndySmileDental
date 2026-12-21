package com.andysmiledental.api.service.impl.shared;

import jakarta.persistence.EntityManager;
import com.andysmiledental.api.entity.PaymentSchedule;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.InvoiceRepository;
import com.andysmiledental.api.repository.PaymentScheduleRepository;
import com.andysmiledental.api.payment.service.PaymentCompletionService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra thu theo kỳ thanh toán niềng răng (US-15 AC2).
 * Kỳ đã thu (trạng thái PAID = 1) thì thu lại bị từ chối và không tạo hóa đơn mới.
 */
@ExtendWith(MockitoExtension.class)
class InstallmentInvoiceRulesTest {

    @Mock PaymentScheduleRepository paymentScheduleRepository;
    @Mock InvoiceRepository invoiceRepository;
    @Mock PaymentCompletionService paymentCompletionService;
    // Service đọc lại hóa đơn sau khi khóa (DEF-02)
    @Mock EntityManager entityManager;

    @InjectMocks InvoiceServiceImpl service;

    @Test
    void alreadyPaidInstallmentCannotBeCollectedAgain() {
        PaymentSchedule paid = PaymentSchedule.builder().paymentScheduleId("ps-1").status(1).build();
        when(paymentScheduleRepository.findById("ps-1")).thenReturn(Optional.of(paid));

        assertThatThrownBy(() -> service.createInvoiceFromPaymentSchedule("ps-1", 1, "cashier-1"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("đã được thu");
        verify(invoiceRepository, never()).save(any());
        verify(paymentCompletionService, never()).completeOffline(any(), any());
    }
}
