package com.andysmiledental.api.dto.response.admin;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AdminPendingInvoicesResponse {
    private List<PendingInvoice> invoices;

    @Getter
    @Setter
    @Builder
    @AllArgsConstructor
    @NoArgsConstructor
    public static class PendingInvoice {
        private String invoiceId;
        private String patientName;
        private String doctorName;
        private BigDecimal finalAmount;
        private LocalDateTime pendingSince;
    }
}
