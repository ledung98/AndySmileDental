package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.request.admin.UpdateLandingThemeRequest;
import com.andysmiledental.api.dto.response.clinic.LandingThemeResponse;

public interface ILandingThemeService {

    // Đọc theme hiện hành của trang chủ; key thiếu hoặc giá trị sai thì dùng mặc định, không bao giờ ném lỗi
    LandingThemeResponse getTheme();

    // Admin lưu theme mới vào system_config (tạo key nếu migration chưa chạy), trả về giá trị đã lưu
    LandingThemeResponse updateTheme(UpdateLandingThemeRequest request);
}
