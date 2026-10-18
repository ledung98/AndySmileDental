package com.andysmiledental.api.dto.response.invoice;

import lombok.*;
import java.math.BigDecimal;

@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class InvoiceItemResponse {
    private String invoiceItemId;
    private String serviceId;
    private String serviceName;
    private String description;
    private BigDecimal unitPrice;
    private int quantity;
    private BigDecimal subtotal;
}

