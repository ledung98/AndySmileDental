package com.andysmiledental.api.dto.request.invoice;

import lombok.*;

// của TreatmentPlan (BRACES theo PaymentSchedule, IMPLANT theo TreatmentSession).
// Cả 2 field đều optional — NULL với invoice thường (buổi khám đầu SINGLE/CONSULTATION/BRACES/IMPLANT).
// Chỉ truyền đúng 1 trong 2, không truyền cả 2 cùng lúc.
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
public class CreateDraftInvoiceRequest {

    // Có giá trị nếu invoice này thu cho 1 kỳ PaymentSchedule của plan BRACES
    private String paymentScheduleId;

    // Có giá trị nếu invoice này thu cho 1 TreatmentSession của plan IMPLANT
    private String treatmentSessionId;
}
