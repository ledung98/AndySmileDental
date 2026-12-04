package com.andysmiledental.api.dto.response.prescription;

import java.time.LocalDateTime;
import java.util.List;

public record PrescriptionResponse(String prescriptionId, String bookingId, String bookingCode,
                                   String diagnosis, String advice, LocalDateTime createdAt,
                                   LocalDateTime updatedAt, List<Item> items) {
    public record Item(String prescriptionItemId, String medicineName, String dosage,
                       boolean morning, boolean noon, boolean afternoon, boolean evening,
                       Integer days, String quantity, String note, int sortOrder) {}
}
