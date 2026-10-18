package com.andysmiledental.api.service.interfaces.admin;

import com.andysmiledental.api.dto.request.admin.CreateDentalServiceRequest;
import com.andysmiledental.api.dto.request.admin.UpdateDentalServiceRequest;
import com.andysmiledental.api.dto.response.admin.DentalServiceResponse;
import org.springframework.data.domain.Page;

public interface IAdminDentalServiceService {

    // Lấy danh sách dịch vụ có filter và phân trang
    Page<DentalServiceResponse> getAll(String name, Integer departmentId, Integer serviceType, Boolean isActive, int page, int size);

    // Lấy chi tiết 1 dịch vụ theo id
    DentalServiceResponse getById(Integer serviceId);

    // Tạo dịch vụ mới
    DentalServiceResponse create(CreateDentalServiceRequest request);

    // Cập nhật thông tin dịch vụ
    DentalServiceResponse update(Integer serviceId, UpdateDentalServiceRequest request);

    // Xoá mềm dịch vụ
    void delete(Integer serviceId);

    // Kích hoạt hoặc vô hiệu hoá dịch vụ, không cho vô hiệu nếu có booking CONFIRMED/IN_PROGRESS
    DentalServiceResponse toggleActive(Integer serviceId);
}
