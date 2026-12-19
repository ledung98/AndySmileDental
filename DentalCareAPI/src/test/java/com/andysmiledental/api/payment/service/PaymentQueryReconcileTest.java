// FILE LƯU TẠM (file 23, J9). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/payment/service/PaymentQueryReconcileTest.java
// Phạm vi: PaymentReconciliationService.reconcile (không tìm thấy giao dịch, VNPay chưa có kết quả cuối, VNPay đang xử lý)
// và VnPayQueryClient.query (chưa cấu hình URL đối soát).
// Chưa biên dịch, chưa chạy. Chưa kiểm nhánh thành công vì cần VnPayNotificationService trả về đối tượng có code().
package com.andysmiledental.api.payment.service;

import com.andysmiledental.api.constant.PaymentTransactionStatus;
import com.andysmiledental.api.entity.PaymentTransaction;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.payment.gateway.vnpay.VnPayQueryClient;
import com.andysmiledental.api.payment.gateway.vnpay.VnPayProperties;
import com.andysmiledental.api.payment.gateway.vnpay.VnPaySignatureVerifier;
import com.andysmiledental.api.payment.gateway.PaymentGatewayClient;
import com.andysmiledental.api.repository.PaymentTransactionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PaymentQueryReconcileTest {

    @Mock PaymentTransactionRepository transactionRepository;
    @Mock VnPayQueryClient queryClient;
    @Mock PaymentGatewayClient gatewayClient;
    @Mock VnPayNotificationService notificationService;
    @Mock PaymentApplicationService paymentService;

    @InjectMocks
    PaymentReconciliationService service;

    private static final String REF = "REF-001";

    private PaymentTransaction pendingAttempt() {
        PaymentTransaction t = mock(PaymentTransaction.class);
        when(t.getStatus()).thenReturn(PaymentTransactionStatus.PENDING);
        return t;
    }

    @Test
    void reconcile_referenceNotFound_notFound() {
        when(transactionRepository.findByRequestReference(REF)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.reconcile(REF, "cashier-1"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void reconcile_vnpayNoFinalResult_rejected() {
        when(transactionRepository.findByRequestReference(REF)).thenAnswer(inv -> Optional.of(pendingAttempt()));
        when(queryClient.query(any())).thenReturn(Map.of("vnp_ResponseCode", "91"));

        assertThatThrownBy(() -> service.reconcile(REF, "cashier-1"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void reconcile_vnpayStillProcessing_rejected() {
        when(transactionRepository.findByRequestReference(REF)).thenAnswer(inv -> Optional.of(pendingAttempt()));
        when(queryClient.query(any())).thenReturn(Map.of(
                "vnp_ResponseCode", "00",
                "vnp_TransactionStatus", "01"));

        assertThatThrownBy(() -> service.reconcile(REF, "cashier-1"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("đang xử lý");
    }

    @Test
    void queryClient_blankQueryUrl_rejected() {
        VnPayProperties props = mock(VnPayProperties.class);
        when(props.queryUrl()).thenReturn("");
        VnPayQueryClient client = new VnPayQueryClient(props, mock(VnPaySignatureVerifier.class));

        assertThatThrownBy(() -> client.query(mock(PaymentTransaction.class)))
                .isInstanceOf(BadRequestException.class);
    }
}
