package com.andysmiledental.api.entity;

import com.andysmiledental.api.constant.PaymentGateway;
import com.andysmiledental.api.constant.PaymentTransactionStatus;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(
        name = "payment_transaction",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_payment_transaction_request_reference",
                        columnNames = "request_reference"
                ),
                @UniqueConstraint(
                        name = "uk_payment_transaction_gateway_reference",
                        columnNames = {"gateway", "gateway_transaction_reference"}
                )
        },
        indexes = {
                @Index(name = "idx_payment_transaction_invoice", columnList = "invoice_id"),
                @Index(
                        name = "idx_payment_transaction_status_created",
                        columnList = "status, created_at"
                )
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentTransaction {

    @Id
    @Column(name = "payment_transaction_id", length = 36)
    private String paymentTransactionId;

    /* Hóa đơn được thanh toán trong lần giao dịch này */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invoice_id", nullable = false)
    private Invoice invoice;

    /* Cổng thanh toán, lưu ordinal SMALLINT */
    @Enumerated(EnumType.ORDINAL)
    @Column(name = "gateway", nullable = false, columnDefinition = "SMALLINT")
    private PaymentGateway gateway;

    /* Mã do hệ thống tạo và gửi sang cổng thanh toán */
    @Column(name = "request_reference", nullable = false, unique = true, length = 100)
    private String requestReference;

    /* Mã giao dịch do cổng thanh toán trả về */
    @Column(name = "gateway_transaction_reference", length = 100)
    private String gatewayTransactionReference;

    @Column(name = "amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal amount;

    @Builder.Default
    @Column(name = "currency", nullable = false, length = 3)
    private String currency = "VND";

    /* Nội dung thanh toán đã gửi sang VNPay */
    @Column(name = "order_info", nullable = false, length = 255)
    private String orderInfo;

    /* Trạng thái của lần giao dịch, lưu ordinal SMALLINT */
    @Enumerated(EnumType.ORDINAL)
    @Column(name = "status", nullable = false, columnDefinition = "SMALLINT")
    private PaymentTransactionStatus status;

    @Column(name = "response_code", length = 50)
    private String responseCode;

    @Column(name = "response_message", length = 500)
    private String responseMessage;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    /* Khởi tạo UUID, mã request và thời gian trước khi lưu giao dịch */
    @PrePersist
    private void prePersist() {
        LocalDateTime now = LocalDateTime.now();
        if (paymentTransactionId == null) {
            paymentTransactionId = UUID.randomUUID().toString();
        }
        if (requestReference == null) {
            requestReference = UUID.randomUUID().toString().replace("-", "");
        }
        if (currency == null) {
            currency = "VND";
        }
        if (status == null) {
            status = PaymentTransactionStatus.PENDING;
        }
        createdAt = now;
        updatedAt = now;
    }

    /* Cập nhật thời điểm chỉnh sửa trước khi ghi thay đổi */
    @PreUpdate
    private void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
