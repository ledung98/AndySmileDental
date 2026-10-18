package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.CreateDentalServiceRequest;
import com.andysmiledental.api.dto.request.admin.UpdateDentalServiceRequest;
import com.andysmiledental.api.dto.response.admin.DentalServiceResponse;
import com.andysmiledental.api.entity.Department;
import com.andysmiledental.api.entity.DentalService;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.DentalServiceRepository;
import com.andysmiledental.api.repository.DepartmentRepository;
import com.andysmiledental.api.service.interfaces.admin.IAdminDentalServiceService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminDentalServiceServiceImpl implements IAdminDentalServiceService {

    private final DentalServiceRepository dentalServiceRepository;
    private final DepartmentRepository departmentRepository;

    // Lấy danh sách dịch vụ có filter tên, khoa, loại dịch vụ, trạng thái, phân trang
    @Override
    public Page<DentalServiceResponse> getAll(String name, Integer departmentId, Integer serviceType, Boolean isActive, int page, int size) {
        return dentalServiceRepository
                .findAllWithFilter(name, departmentId, serviceType, isActive, PageRequest.of(page, size))
                .map(DentalServiceResponse::from);
    }

    // Lấy chi tiết 1 dịch vụ, ném NotFoundException nếu không tìm thấy
    @Override
    public DentalServiceResponse getById(Integer serviceId) {
        return DentalServiceResponse.from(findServiceOrThrow(serviceId));
    }

    // Tạo dịch vụ mới: kiểm tra khoa tồn tại, kiểm tra tên trùng trong cùng khoa
    @Override
    @Transactional
    public DentalServiceResponse create(CreateDentalServiceRequest request) {
        Department department = findDepartmentOrThrow(request.getDepartmentId());

        if (dentalServiceRepository.existsByServiceNameAndDepartment_DepartmentIdAndDeletedFalse(
                request.getServiceName(), request.getDepartmentId())) {
            throw new ConflictException("Tên dịch vụ '" + request.getServiceName() + "' đã tồn tại trong khoa này");
        }

        DentalService service = DentalService.builder()
                .department(department)
                .serviceName(request.getServiceName())
                .description(request.getDescription())
                .imageUrl(request.getImageUrl())
                .serviceType(request.getServiceType())
                .price(request.getPrice())
                .durationMinutes(request.getDurationMinutes())
                .active(true)
                .deleted(false)
                .build();

        return DentalServiceResponse.from(dentalServiceRepository.save(service));
    }

    // Cập nhật dịch vụ: kiểm tra khoa tồn tại, kiểm tra tên trùng với dịch vụ khác trong cùng khoa
    @Override
    @Transactional
    public DentalServiceResponse update(Integer serviceId, UpdateDentalServiceRequest request) {
        DentalService service = findServiceOrThrow(serviceId);
        Department department = findDepartmentOrThrow(request.getDepartmentId());

        if (dentalServiceRepository.existsByNameAndDepartmentExcludingId(
                request.getServiceName(), request.getDepartmentId(), serviceId)) {
            throw new ConflictException("Tên dịch vụ '" + request.getServiceName() + "' đã tồn tại trong khoa này");
        }

        service.setDepartment(department);
        service.setServiceName(request.getServiceName());
        service.setDescription(request.getDescription());
        service.setImageUrl(request.getImageUrl());
        service.setServiceType(request.getServiceType());
        service.setPrice(request.getPrice());
        service.setDurationMinutes(request.getDurationMinutes());

        return DentalServiceResponse.from(dentalServiceRepository.save(service));
    }

    // Xoá mềm dịch vụ (is_deleted = true)
    @Override
    @Transactional
    public void delete(Integer serviceId) {
        DentalService service = findServiceOrThrow(serviceId);
        service.setDeleted(true);
        dentalServiceRepository.save(service);
    }

    // Kích hoạt / vô hiệu hoá dịch vụ: không cho vô hiệu nếu có booking CONFIRMED hoặc IN_PROGRESS theo business rule 20
    @Override
    @Transactional
    public DentalServiceResponse toggleActive(Integer serviceId) {
        DentalService service = findServiceOrThrow(serviceId);

        // Chỉ kiểm tra khi đang active và chuẩn bị vô hiệu hoá
        if (service.isActive() && dentalServiceRepository.existsActiveBookingByServiceId(serviceId)) {
            throw new BadRequestException("Không thể vô hiệu hoá dịch vụ đang có booking CONFIRMED hoặc IN_PROGRESS");
        }

        service.setActive(!service.isActive());
        return DentalServiceResponse.from(dentalServiceRepository.save(service));
    }

    // Helper: tìm dịch vụ chưa xoá hoặc ném NotFoundException
    private DentalService findServiceOrThrow(Integer serviceId) {
        return dentalServiceRepository.findByServiceIdAndDeletedFalse(serviceId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ với id: " + serviceId));
    }

    // Helper: tìm khoa chưa xoá hoặc ném NotFoundException
    private Department findDepartmentOrThrow(Integer departmentId) {
        return departmentRepository.findByDepartmentIdAndDeletedFalse(departmentId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy khoa với id: " + departmentId));
    }
}

