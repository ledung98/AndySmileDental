package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.response.admin.StaffResponse;
import com.andysmiledental.api.dto.response.clinic.ClinicInfoResponse;

import java.util.List;

public interface IPublicClinicService {

    // Lấy danh sách bác sĩ active hiển thị công khai trên landing page, không yêu cầu đăng nhập
    List<StaffResponse> getFeaturedDoctors();

    // Lấy chi tiết 1 bác sĩ theo profileSlug để hiển thị trang tiểu sử công khai (B58/B59), không yêu cầu đăng nhập
    StaffResponse getDoctorBySlug(String slug);

    // Lấy chi tiết 1 bác sĩ theo staffId — fallback khi bác sĩ chưa có profileSlug, không yêu cầu đăng nhập
    StaffResponse getDoctorById(String staffId);

    // Thông tin liên hệ công khai (hotline, địa chỉ, giờ làm, bản đồ) từ các key clinic_* của system_config
    ClinicInfoResponse getClinicInfo();
}
