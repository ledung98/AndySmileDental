package com.andysmiledental.api.repository;

import com.andysmiledental.api.constant.PaymentGateway;
import com.andysmiledental.api.constant.PaymentTransactionStatus;
import com.andysmiledental.api.entity.PaymentTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, String> {

    // Tìm giao dịch theo mã request do hệ thống gửi sang cổng thanh toán.
    Optional<PaymentTransaction> findByRequestReference(String requestReference);

    // Khóa lần thanh toán khi xử lý IPN để callback lặp không ghi nhận tiền nhiều lần.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM PaymentTransaction t WHERE t.requestReference = :reference")
    Optional<PaymentTransaction> findByRequestReferenceForUpdate(@Param("reference") String reference);

    // Tìm giao dịch theo cổng và mã giao dịch trả về để xử lý callback theo cơ chế idempotent.
    Optional<PaymentTransaction> findByGatewayAndGatewayTransactionReference(
            PaymentGateway gateway,
            String gatewayTransactionReference
    );

    // Lấy lịch sử các lần thử thanh toán của một hóa đơn, mới nhất trước.
    List<PaymentTransaction> findByInvoice_InvoiceIdOrderByCreatedAtDesc(String invoiceId);

    // Chặn thu thủ công hoặc hủy hóa đơn trong khi URL VNPay còn chờ kết quả.
    boolean existsByInvoice_InvoiceIdAndStatusAndExpiresAtAfter(
            String invoiceId, PaymentTransactionStatus status, LocalDateTime now);
}
