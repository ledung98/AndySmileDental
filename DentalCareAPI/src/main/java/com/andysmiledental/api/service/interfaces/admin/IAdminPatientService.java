package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.request.admin.MergePatientRequest;
import com.andysmiledental.api.dto.response.admin.PatientDetailResponse;
import com.andysmiledental.api.dto.response.admin.PatientResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface IAdminPatientService {

    // Lấy danh sách patient có tìm kiếm và phân trang
    Page<PatientResponse> getPatients(String keyword, Pageable pageable);

    // Lấy chi tiết một patient theo ID
    PatientResponse getPatientById(String patientId);

    // Lấy chi tiết đầy đủ bệnh nhân kèm danh sách booking gần nhất — dùng cho trang detail của admin và lễ tân
    PatientDetailResponse getPatientDetail(String patientId);

    // Khoá tài khoản patient
    void lockAccount(String patientId);

    // Mở khoá tài khoản patient
    void unlockAccount(String patientId);

    // Merge hồ sơ: chuyển booking + medical_record từ phụ sang chính
    void mergePatients(MergePatientRequest request);

    // Giải phóng SĐT: xoá phone_number khỏi patient
    void releasePhoneNumber(String patientId);
}
