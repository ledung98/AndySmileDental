package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.*;
import lombok.*;
import java.math.BigDecimal;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class AddServiceOrderItemRequest {

    // NULL với BRACES/IMPLANT — bác sĩ mô tả tự do
    private Integer serviceId;

    @NotBlank(message = "Mô tả dịch vụ không được để trống")
    @Size(max = 255)
    private String description;

    @NotNull(message = "Giá tham khảo không được để trống")
    @DecimalMin(value = "0.0", inclusive = false, message = "Giá tham khảo phải lớn hơn 0")
    private BigDecimal estimatedPrice;

    @Min(value = 1, message = "Số lượng phải ít nhất là 1")
    private int quantity = 1;
}
