package com.andysmiledental.api.repository;

import com.andysmiledental.api.constant.PaymentGateway;
import com.andysmiledental.api.entity.PaymentTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, String> {

    // Tìm giao dịch theo mã request do hệ thống gửi sang cổng thanh toán.
    Optional<PaymentTransaction> findByRequestReference(String requestReference);

    // Tìm giao dịch theo cổng và mã giao dịch trả về để xử lý callback theo cơ chế idempotent.
    Optional<PaymentTransaction> findByGatewayAndGatewayTransactionReference(
            PaymentGateway gateway,
            String gatewayTransactionReference
    );

    // Lấy lịch sử các lần thử thanh toán của một hóa đơn, mới nhất trước.
    List<PaymentTransaction> findByInvoice_InvoiceIdOrderByCreatedAtDesc(String invoiceId);
}
