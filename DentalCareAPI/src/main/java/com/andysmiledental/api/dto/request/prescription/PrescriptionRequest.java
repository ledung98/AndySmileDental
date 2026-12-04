package com.andysmiledental.api.dto.request.prescription;

import java.time.LocalDateTime;
import java.util.List;

public record PrescriptionRequest(LocalDateTime updatedAt, String advice, List<Item> items) {
    public record Item(String medicineName, String dosage, boolean morning, boolean noon,
                       boolean afternoon, boolean evening, Integer days, String quantity, String note) {}
}
