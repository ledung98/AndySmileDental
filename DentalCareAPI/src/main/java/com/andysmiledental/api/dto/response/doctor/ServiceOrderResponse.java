package com.andysmiledental.api.dto.response.doctor;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class ServiceOrderResponse {
    private String serviceOrderId;
    private String bookingId;
    private String bookingCode;
    // Thông tin bệnh nhân — phục vụ thu ngân nhìn vào biết của ai
    private String patientName;
    private String patientPhone;
    // Thông tin bác sĩ tạo phiếu
    private String doctorName;
    // 0=DRAFT 1=SENT 2=COMPLETED 3=CANCELLED
    private int status;
    private InvoiceCollectionFlow collectionFlow;
    private String note;
    // Tổng tạm tính từ tất cả item (estimated_price * quantity)
    private BigDecimal estimatedTotal;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private List<ServiceOrderItemResponse> items;
}
