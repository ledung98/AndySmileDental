package com.andysmiledental.api.entity;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "service_order")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class ServiceOrder {

    @Id
    @Column(name = "service_order_id", length = 36)
    private String serviceOrderId;

    // Booking liên kết với phiếu chỉ định này
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    // Bác sĩ tạo phiếu chỉ định
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_staff_id", nullable = false)
    private Staff doctor;

    // 0=DRAFT, 1=SENT (đã gửi sang quầy), 2=COMPLETED (đã có Invoice), 3=CANCELLED
    @Column(name = "status", nullable = false)
    private int status;

    // Bác sĩ chọn luồng trước khi gửi phiếu cho thu ngân lập Invoice.
    @Enumerated(EnumType.ORDINAL)
    @Column(name = "collection_flow", columnDefinition = "SMALLINT")
    private InvoiceCollectionFlow collectionFlow;

    // Ghi chú thêm của bác sĩ gửi kèm phiếu cho thu ngân
    @Column(name = "note", columnDefinition = "TEXT")
    private String note;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    // Danh sách dịch vụ bác sĩ chỉ định
    @OneToMany(mappedBy = "serviceOrder", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<ServiceOrderItem> items = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        if (serviceOrderId == null) serviceOrderId = java.util.UUID.randomUUID().toString();
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
