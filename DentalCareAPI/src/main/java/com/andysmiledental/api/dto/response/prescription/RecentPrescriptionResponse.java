package com.andysmiledental.api.dto.response.prescription;

import java.time.LocalDateTime;
import java.util.List;

public record RecentPrescriptionResponse(LocalDateTime prescribedAt, String serviceName,
                                         String diagnosis, String advice,
                                         List<PrescriptionResponse.Item> items) {}
