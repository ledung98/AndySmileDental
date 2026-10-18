package com.andysmiledental.api.dto.request.invoice;

import jakarta.validation.constraints.*;
import lombok.*;
import java.math.BigDecimal;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class AddInvoiceItemRequest {
    // NULL với BRACES/IMPLANT, có giá trị với SINGLE/CONSULTATION
    private String serviceId;

    @NotBlank(message = "Mô tả dịch vụ không được để trống")
    @Size(max = 500)
    private String description;

    @NotNull(message = "Đơn giá không được để trống")
    @DecimalMin(value = "0.0", inclusive = false, message = "Đơn giá phải lớn hơn 0")
    private BigDecimal unitPrice;

    @Min(value = 1, message = "Số lượng phải ít nhất là 1")
    private int quantity = 1;
}

