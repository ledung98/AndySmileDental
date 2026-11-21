package com.andysmiledental.api.entity;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "invoice")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class Invoice {

    @Id
    @Column(name = "invoice_id", length = 36)
    private String invoiceId;

    // Booking liên kết với hóa đơn này
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    // Giữ lại trong schema để dự phòng — logic hiện tại KHÔNG BAO GIỜ tạo invoice deposit=true,
    // mọi invoice tạo ra đều deposit=false. Không còn khái niệm cọc.
    @Column(name = "is_deposit", nullable = false)
    private boolean deposit;

    @Column(name = "total_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal totalAmount;

    // Không còn cơ chế trừ cọc — luôn = 0 trong toàn bộ luồng hiện tại
    @Column(name = "discount_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal discountAmount;

    // Số tiền thực thu, luôn bằng total_amount vì discount luôn = 0
    @Column(name = "final_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal finalAmount;

    // 0=DRAFT 1=PENDING 2=PAID 3=CANCELLED
    @Column(name = "status", nullable = false)
    private int status;

    // Luồng do bác sĩ chọn; SCHEDULE_ONLY dành cho kỳ thu độc lập tại quầy.
    @Enumerated(EnumType.ORDINAL)
    @Column(name = "collection_flow", columnDefinition = "SMALLINT")
    private InvoiceCollectionFlow collectionFlow;

    // 0=OFFLINE 1=VNPAY — chỉ được set khi Thu ngân xác nhận thu tiền, không liên quan lúc đặt lịch
    @Column(name = "payment_method")
    private Integer paymentMethod;

    // account_id của Admin/thu ngân đã xác nhận thu tiền — set tại bước markPaid
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "paid_by_account_id")
    private Account paidByAccount;

    // Liên kết tuỳ chọn: invoice này dùng để thu 1 kỳ thanh toán BRACES cụ thể (NULL với invoice thường)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payment_schedule_id")
    private PaymentSchedule paymentSchedule;

    // Liên kết tuỳ chọn: invoice này dùng để thu 1 giai đoạn IMPLANT cụ thể (NULL với invoice thường)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "treatment_session_id")
    private TreatmentSession treatmentSession;

    @Column(name = "note", length = 500)
    private String note;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    // Phiếu chỉ định bác sĩ nguồn gốc tạo invoice này (NULL với invoice trả góp không qua ServiceOrder)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "service_order_id")
    private ServiceOrder serviceOrder;

    // Danh sách các dịch vụ/mục trong hóa đơn
    @OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<InvoiceItem> items = new ArrayList<>();

    @PrePersist
    public void prePersist() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
        if (invoiceId == null) invoiceId = java.util.UUID.randomUUID().toString();
        if (totalAmount == null) totalAmount = BigDecimal.ZERO;
        if (discountAmount == null) discountAmount = BigDecimal.ZERO;
        if (finalAmount == null) finalAmount = BigDecimal.ZERO;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
