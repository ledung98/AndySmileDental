package com.andysmiledental.api.service.interfaces.patient;

import com.andysmiledental.api.dto.request.patient.CreatePatientProfileRequest;
import com.andysmiledental.api.dto.request.patient.UpdatePatientProfileRequest;
import com.andysmiledental.api.dto.response.patient.PatientProfileResponse;

import java.util.List;

public interface IPatientProfileService {

    // Lấy danh sách profile chưa xoá của account đang đăng nhập
    List<PatientProfileResponse> getMyProfiles(String accountId);

    // Lấy chi tiết một profile (kể cả đã xoá mềm — dùng cho khôi phục)
    PatientProfileResponse getProfileById(String profileId, String accountId);

    // Tạo profile mới; profile đầu tiên tự động SELF
    PatientProfileResponse createProfile(CreatePatientProfileRequest request, String accountId);

    // Sửa thông tin profile; không cho sửa relationship_type của profile SELF
    PatientProfileResponse updateProfile(String profileId, UpdatePatientProfileRequest request, String accountId);

    // Xoá mềm profile; chặn nếu đang có booking PENDING hoặc CONFIRMED
    void deleteProfile(String profileId, String accountId);

    // Khôi phục profile đã xoá mềm
    PatientProfileResponse restoreProfile(String profileId, String accountId);
}
