package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.CreateDepartmentRequest;
import com.andysmiledental.api.dto.request.admin.UpdateDepartmentRequest;
import com.andysmiledental.api.dto.response.admin.DepartmentResponse;
import com.andysmiledental.api.entity.Department;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.DepartmentRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.service.interfaces.admin.IAdminDepartmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminDepartmentServiceImpl implements IAdminDepartmentService {

    private final DepartmentRepository departmentRepository;
    private final StaffRepository staffRepository;

    // Lấy danh sách khoa có filter tên và trạng thái, phân trang
    @Override
    public Page<DepartmentResponse> getAll(String name, Boolean isActive, int page, int size) {
        return departmentRepository
                .findAllWithFilter(name, isActive, PageRequest.of(page, size))
                .map(DepartmentResponse::from);
    }

    // Lấy chi tiết 1 khoa, ném NotFoundException nếu không tìm thấy
    @Override
    public DepartmentResponse getById(Integer departmentId) {
        Department department = findDepartmentOrThrow(departmentId);
        return DepartmentResponse.from(department);
    }

    // Tạo khoa mới: kiểm tra tên trùng trước khi lưu
    @Override
    @Transactional
    public DepartmentResponse create(CreateDepartmentRequest request) {
        if (departmentRepository.existsByDepartmentNameAndDeletedFalse(request.getDepartmentName())) {
            throw new ConflictException("Tên khoa '" + request.getDepartmentName() + "' đã tồn tại");
        }

        Department department = Department.builder()
                .departmentName(request.getDepartmentName())
                .description(request.getDescription())
                .imageUrl(request.getImageUrl())
                .active(true)
                .deleted(false)
                .build();

        return DepartmentResponse.from(departmentRepository.save(department));
    }

    // Cập nhật thông tin khoa: kiểm tra tên trùng với khoa khác
    @Override
    @Transactional
    public DepartmentResponse update(Integer departmentId, UpdateDepartmentRequest request) {
        Department department = findDepartmentOrThrow(departmentId);

        if (departmentRepository.existsByNameExcludingId(request.getDepartmentName(), departmentId)) {
            throw new ConflictException("Tên khoa '" + request.getDepartmentName() + "' đã tồn tại");
        }

        department.setDepartmentName(request.getDepartmentName());
        department.setDescription(request.getDescription());
        department.setImageUrl(request.getImageUrl());

        return DepartmentResponse.from(departmentRepository.save(department));
    }

    // Xoá mềm khoa: không cho xoá nếu đang có bác sĩ active theo business rule 19
    @Override
    @Transactional
    public void delete(Integer departmentId) {
        Department department = findDepartmentOrThrow(departmentId);

        if (staffRepository.existsActiveStaffByDepartmentId(departmentId)) {
            throw new BadRequestException("Không thể xoá khoa đang có bác sĩ active");
        }

        department.setDeleted(true);
        departmentRepository.save(department);
    }

    // Kích hoạt / vô hiệu hoá khoa: không cho vô hiệu nếu đang có bác sĩ active
    @Override
    @Transactional
    public DepartmentResponse toggleActive(Integer departmentId) {
        Department department = findDepartmentOrThrow(departmentId);

        // Chỉ kiểm tra khi đang active và chuẩn bị vô hiệu hoá
        if (department.isActive() && staffRepository.existsActiveStaffByDepartmentId(departmentId)) {
            throw new BadRequestException("Không thể vô hiệu hoá khoa đang có bác sĩ active");
        }

        department.setActive(!department.isActive());
        return DepartmentResponse.from(departmentRepository.save(department));
    }

    // Chỉ định trưởng khoa: xoá trưởng khoa cũ (nếu có) rồi gán trưởng khoa mới
    @Override
    @Transactional
    public void setHeadOfDepartment(Integer departmentId, String staffId) {
        // Kiểm tra department tồn tại
        findDepartmentOrThrow(departmentId);

        // Kiểm tra staff tồn tại và thuộc đúng khoa này
        Staff staff = staffRepository.findById(staffId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy nhân viên với id: " + staffId));

        if (staff.isDeleted() || !staff.isActive()) {
            throw new BadRequestException("Nhân viên không còn active trong hệ thống");
        }

        if (staff.getDepartment() == null || !staff.getDepartment().getDepartmentId().equals(departmentId)) {
            throw new BadRequestException("Nhân viên không thuộc khoa này");
        }

        // Xoá trưởng khoa cũ trong cùng khoa trước (chỉ 1 trưởng khoa mỗi khoa)
        staffRepository.findCurrentHeadsOfDepartment(departmentId, staffId)
                .forEach(s -> {
                    s.setHeadOfDepartment(false);
                    staffRepository.save(s);
                });

        // Gán trưởng khoa mới
        staff.setHeadOfDepartment(true);
        staffRepository.save(staff);
    }

    // Xoá trưởng khoa: set is_head_of_department = false cho staff đang là trưởng khoa
    @Override
    @Transactional
    public void removeHeadOfDepartment(Integer departmentId) {
        findDepartmentOrThrow(departmentId);

        staffRepository.findAllHeadsOfDepartment(departmentId)
                .forEach(s -> {
                    s.setHeadOfDepartment(false);
                    staffRepository.save(s);
                });
    }

    // Helper: tìm department chưa xoá hoặc ném NotFoundException
    private Department findDepartmentOrThrow(Integer departmentId) {
        return departmentRepository.findByDepartmentIdAndDeletedFalse(departmentId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy khoa với id: " + departmentId));
    }
}

