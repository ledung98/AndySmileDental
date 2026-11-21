package com.andysmiledental.api.dto.response.receptionist;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class ReceptionistPendingInvoicesResponse {
    private List<PendingInvoice> invoices;

    @Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
    public static class PendingInvoice {
        private String invoiceId;
        private String bookingId;
        private String bookingCode;
        private String patientName;
        private String doctorName;
        private String serviceSummary;
        private BigDecimal finalAmount;
        private LocalDateTime pendingSince;
        private InvoiceCollectionFlow collectionFlow;
        private Integer bookingStatus;
        private LocalDateTime clinicalCompletedAt;
    }
}
