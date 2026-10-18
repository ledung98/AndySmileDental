package com.andysmiledental.api.dto.response.doctor;

import lombok.*;
import java.math.BigDecimal;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class ServiceOrderItemResponse {
    private String serviceOrderItemId;
    // NULL nếu item mô tả tự do
    private Integer serviceId;
    private String serviceName;
    private String description;
    private BigDecimal estimatedPrice;
    private int quantity;
    private BigDecimal subtotal;
}
