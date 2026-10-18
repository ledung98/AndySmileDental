package com.andysmiledental.api.dto.request.invoice;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.*;
import java.math.BigDecimal;
import java.util.List;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class CreateInvoiceFromServiceOrderRequest {

    @NotBlank(message = "serviceOrderId không được để trống")
    private String serviceOrderId;

    // Thu ngân có thể điều chỉnh giá hoặc giữ nguyên từ phiếu chỉ định của bác sĩ
    // Nếu null thì hệ thống copy nguyên estimated_price từ ServiceOrderItem
    @Valid
    private List<ItemOverride> itemOverrides;

    // Discount tùy chọn (0 nếu không có)
    @DecimalMin(value = "0.0", message = "Discount không được âm")
    private BigDecimal discountAmount = BigDecimal.ZERO;

    // Ghi chú thêm của thu ngân (tùy chọn)
    private String note;

    @Getter @Setter
    @NoArgsConstructor @AllArgsConstructor
    public static class ItemOverride {
        // ID của ServiceOrderItem cần override giá
        @NotBlank
        private String serviceOrderItemId;

        // Giá thu ngân xác nhận (thay thế estimated_price)
        @NotNull
        @DecimalMin(value = "0.0", inclusive = false, message = "Đơn giá phải lớn hơn 0")
        private BigDecimal unitPrice;
    }
}
