package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.request.doctor.CreateMedicalRecordRequest;
import com.andysmiledental.api.dto.request.doctor.CreateRecordEntryRequest;
import com.andysmiledental.api.dto.request.doctor.UpdateMedicalRecordRequest;
import com.andysmiledental.api.dto.request.doctor.UpdateRecordEntryRequest;
import com.andysmiledental.api.dto.request.doctor.AmendMedicalRecordRequest;
import com.andysmiledental.api.dto.response.doctor.MedicalRecordResponse;

import java.util.List;

public interface IMedicalRecordService {

    // Tạo MedicalRecord mới cho booking đang IN_PROGRESS
    MedicalRecordResponse createMedicalRecord(String bookingId,
                                              CreateMedicalRecordRequest request,
                                              String staffId);

    // Cập nhật trực tiếp MedicalRecord khi booking đang IN_PROGRESS.
    MedicalRecordResponse updateMedicalRecord(String medicalRecordId,
                                              UpdateMedicalRecordRequest request,
                                              String staffId);

    // Bổ sung MedicalRecord sau DONE trong cùng ngày và ghi amendment.
    MedicalRecordResponse amendMedicalRecord(String medicalRecordId,
                                             AmendMedicalRecordRequest request,
                                             String staffId);

    // Thêm RecordEntry mới vào MedicalRecord
    MedicalRecordResponse addRecordEntry(String medicalRecordId,
                                         CreateRecordEntryRequest request,
                                         String staffId);

    // Cập nhật RecordEntry đã có
    MedicalRecordResponse updateRecordEntry(String recordEntryId,
                                            UpdateRecordEntryRequest request,
                                            String staffId);

    // Bác sĩ xem MedicalRecord theo bookingId (phải là chủ lịch)
    MedicalRecordResponse getMedicalRecord(String bookingId, String staffId);

    // Bất kỳ bác sĩ nào xem toàn bộ lịch sử khám của bệnh nhân (chỉ đọc)
    List<MedicalRecordResponse> getPatientMedicalHistory(String patientId);

    // Admin xem phiếu khám theo bookingId, không kiểm tra ownership
    MedicalRecordResponse getMedicalRecordForAdmin(String bookingId);
}
