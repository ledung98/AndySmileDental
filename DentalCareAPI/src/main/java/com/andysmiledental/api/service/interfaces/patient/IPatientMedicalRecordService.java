package com.andysmiledental.api.service.interfaces.patient;

import com.andysmiledental.api.dto.response.doctor.MedicalRecordResponse;

public interface IPatientMedicalRecordService {

    // Bệnh nhân xem phiếu khám của một booking, chỉ đọc và chỉ khả dụng khi booking DONE.
    MedicalRecordResponse getMedicalRecordByBookingId(String bookingId, String accountId);

    // Kiểm tra phiếu khám đã hoàn thành và thuộc tài khoản bệnh nhân đang đăng nhập.
    void validateMedicalRecordAccess(String medicalRecordId, String accountId);
}
