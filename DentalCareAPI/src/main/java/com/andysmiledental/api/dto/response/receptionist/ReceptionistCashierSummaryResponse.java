package com.andysmiledental.api.dto.response.receptionist;

import lombok.*;
import java.math.BigDecimal;

@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class ReceptionistCashierSummaryResponse {
    private long pendingInvoices;
    private BigDecimal pendingAmount;
}
