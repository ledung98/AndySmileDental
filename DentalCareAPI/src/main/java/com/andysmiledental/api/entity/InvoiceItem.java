package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "invoice_item")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class InvoiceItem {

    @Id
    @Column(name = "invoice_item_id", length = 36)
    private String invoiceItemId;

    // Hóa đơn chứa item này
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invoice_id", nullable = false)
    private Invoice invoice;

    // NULL với BRACES/IMPLANT — dùng description thay thế
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "service_id")
    private DentalService service;

    // Tên dịch vụ hoặc nội dung tự do, ví dụ "Thanh toán đợt 1 - Niềng răng"
    @Column(name = "description", nullable = false, length = 500)
    private String description;

    @Column(name = "unit_price", nullable = false, precision = 15, scale = 2)
    private BigDecimal unitPrice;

    @Column(name = "quantity", nullable = false)
    private int quantity;

    // subtotal = unit_price * quantity, tính tự động trong service
    @Column(name = "subtotal", nullable = false, precision = 15, scale = 2)
    private BigDecimal subtotal;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        createdAt = LocalDateTime.now();
        if (invoiceItemId == null) invoiceItemId = java.util.UUID.randomUUID().toString();
        if (quantity <= 0) quantity = 1;
        if (unitPrice == null) unitPrice = BigDecimal.ZERO;
        if (subtotal == null) subtotal = BigDecimal.ZERO;
    }
}

