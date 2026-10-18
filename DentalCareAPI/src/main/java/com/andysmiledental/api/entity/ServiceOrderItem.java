package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "service_order_item")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class ServiceOrderItem {

    @Id
    @Column(name = "service_order_item_id", length = 36)
    private String serviceOrderItemId;

    // Phiếu chỉ định chứa item này
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "service_order_id", nullable = false)
    private ServiceOrder serviceOrder;

    // NULL khi bác sĩ mô tả tự do (BRACES/IMPLANT), không phải dịch vụ catalog
    // service_id trong DB là INT UNSIGNED, khớp với dental_service.service_id
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "service_id") // PostgreSQL: bỏ columnDefinition INT UNSIGNED, dùng INTEGER mặc định
    private DentalService service;

    // Tên dịch vụ hoặc nội dung mô tả tự do
    @Column(name = "description", nullable = false, length = 255)
    private String description;

    // Giá tham khảo bác sĩ ghi, thu ngân có thể điều chỉnh khi tạo Invoice
    @Column(name = "estimated_price", nullable = false, precision = 15, scale = 2)
    private BigDecimal estimatedPrice;

    @Column(name = "quantity", nullable = false)
    private int quantity;

    // subtotal = estimated_price * quantity
    @Column(name = "subtotal", nullable = false, precision = 15, scale = 2)
    private BigDecimal subtotal;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (serviceOrderItemId == null) serviceOrderItemId = java.util.UUID.randomUUID().toString();
        createdAt = LocalDateTime.now();
        if (quantity <= 0) quantity = 1;
        if (estimatedPrice == null) estimatedPrice = BigDecimal.ZERO;
        if (subtotal == null) subtotal = BigDecimal.ZERO;
    }
}
