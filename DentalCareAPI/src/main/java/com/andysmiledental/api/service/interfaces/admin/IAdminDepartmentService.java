package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.request.admin.CreateDepartmentRequest;
import com.andysmiledental.api.dto.request.admin.UpdateDepartmentRequest;
import com.andysmiledental.api.dto.response.admin.DepartmentResponse;
import org.springframework.data.domain.Page;

public interface IAdminDepartmentService {

    // Lấy danh sách khoa có filter và phân trang
    Page<DepartmentResponse> getAll(String name, Boolean isActive, int page, int size);

    // Lấy chi tiết 1 khoa theo id
    DepartmentResponse getById(Integer departmentId);

    // Tạo khoa mới
    DepartmentResponse create(CreateDepartmentRequest request);

    // Cập nhật thông tin khoa
    DepartmentResponse update(Integer departmentId, UpdateDepartmentRequest request);

    // Xoá mềm khoa (is_deleted = true), không cho xoá nếu đang có bác sĩ active
    void delete(Integer departmentId);

    // Kích hoạt hoặc vô hiệu hoá khoa, không cho vô hiệu nếu đang có bác sĩ active
    DepartmentResponse toggleActive(Integer departmentId);

    // Chỉ định trưởng khoa (is_head_of_department = true cho staff chỉ định)
    void setHeadOfDepartment(Integer departmentId, String staffId);

    // Xoá trưởng khoa (is_head_of_department = false)
    void removeHeadOfDepartment(Integer departmentId);
}
