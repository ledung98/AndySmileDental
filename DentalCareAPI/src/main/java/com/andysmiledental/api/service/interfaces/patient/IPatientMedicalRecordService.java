package com.andysmiledental.api.service.interfaces.patient;

import com.andysmiledental.api.dto.response.doctor.MedicalRecordResponse;

public interface IPatientMedicalRecordService {

    // Bệnh nhân xem phiếu khám của 1 booking — chỉ đọc, chỉ được xem khi booking DONE
    MedicalRecordResponse getMedicalRecordByBookingId(String bookingId, String accountId);
}
