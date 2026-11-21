package com.andysmiledental.api.dto.request.invoice;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class ConfirmInvoiceRequest {
    @NotNull(message = "Bác sĩ phải chọn thời điểm thu tiền")
    private InvoiceCollectionFlow collectionFlow;
}
