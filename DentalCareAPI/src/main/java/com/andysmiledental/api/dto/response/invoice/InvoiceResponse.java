package com.andysmiledental.api.dto.response.invoice;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class InvoiceResponse {
    private String invoiceId;
    private String bookingId;
    private String bookingCode;
    // Thông tin bệnh nhân — phục vụ trang Thu ngân hiển thị tên/mã/SĐT trong danh sách và chi tiết
    private String patientName;
    private String patientCode;
    private String patientPhone;
    private boolean deposit;
    // 0=DRAFT 1=PENDING 2=PAID 3=CANCELLED
    private int status;
    private InvoiceCollectionFlow collectionFlow;
    private Integer bookingStatus;
    private LocalDateTime clinicalCompletedAt;
    // 0=OFFLINE 1=VNPAY
    private Integer paymentMethod;
    private BigDecimal totalAmount;
    private BigDecimal discountAmount;
    private BigDecimal finalAmount;
    private String note;
    private LocalDateTime paidAt;
    private LocalDateTime createdAt;
    private List<InvoiceItemResponse> items;

    // Có giá trị nếu invoice này dùng để thu 1 kỳ thanh toán BRACES cụ thể (NULL với invoice thường)
    private String paymentScheduleId;

    // Có giá trị nếu invoice này dùng để thu 1 giai đoạn IMPLANT cụ thể (NULL với invoice thường)
    private String treatmentSessionId;
}

