package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.request.admin.CreateStaffRequest;
import com.andysmiledental.api.dto.request.admin.UpdateStaffRequest;
import com.andysmiledental.api.dto.response.admin.StaffResponse;
import org.springframework.data.domain.Page;
import org.springframework.web.multipart.MultipartFile;

public interface IAdminStaffService {

    // Lấy danh sách staff có filter và phân trang
    Page<StaffResponse> getAll(String fullName, Integer staffType, Integer departmentId, Boolean isActive, int page, int size);

    // Lấy chi tiết 1 staff
    StaffResponse getById(String staffId);

    // Tạo staff mới (Doctor hoặc Admin) kèm account
    StaffResponse create(CreateStaffRequest request);

    // Cập nhật thông tin staff
    StaffResponse update(String staffId, UpdateStaffRequest request);

    // Xoá mềm staff
    void delete(String staffId);

    // Kích hoạt / vô hiệu hoá staff
    StaffResponse toggleActive(String staffId);

    // Khoá hoặc mở khoá account của staff
    StaffResponse toggleLockAccount(String staffId);

    // Upload avatar hộ cho 1 staff (Admin chủ động đặt ảnh đại diện khi tạo/sửa nhân viên, không cần staff đó tự đăng nhập)
    StaffResponse uploadAvatar(String staffId, MultipartFile file);
}
