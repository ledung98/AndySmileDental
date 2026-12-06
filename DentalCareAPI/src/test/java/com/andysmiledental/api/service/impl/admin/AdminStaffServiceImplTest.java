package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.CreateStaffRequest;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.AccountRoleRepository;
import com.andysmiledental.api.repository.DepartmentRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.service.interfaces.shared.IFileStorageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class AdminStaffServiceImplTest {

    @Mock StaffRepository staffRepository;
    @Mock AccountRepository accountRepository;
    @Mock AccountRoleRepository accountRoleRepository;
    @Mock DepartmentRepository departmentRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock IFileStorageService fileStorageService;
    @InjectMocks AdminStaffServiceImpl service;

    /** CCCD rỗng khi tạo nhân viên phải lưu null và không gọi kiểm tra trùng. */
    @Test
    void createStaffStoresBlankIdentityNumberAsNullWithoutDuplicateCheck() {
        Staff saved = createStaffAndCaptureSaved("");

        assertThat(saved.getIdentityNumber()).isNull();
        verify(staffRepository, never()).existsByIdentityNumberAndDeletedFalse(any());
    }

    /** CCCD có khoảng trắng thừa phải được trim, kiểm tra trùng theo giá trị đã trim và lưu giá trị đã trim. */
    @Test
    void createStaffTrimsIdentityNumberBeforeCheckAndSave() {
        Staff saved = createStaffAndCaptureSaved("  0123 ");

        assertThat(saved.getIdentityNumber()).isEqualTo("0123");
        verify(staffRepository).existsByIdentityNumberAndDeletedFalse("0123");
    }

    // Dựng request tạo nhân viên lễ tân (không cần khoa, không sinh slug) và trả về Staff gửi xuống repository
    private Staff createStaffAndCaptureSaved(String identityNumber) {
        CreateStaffRequest request = new CreateStaffRequest();
        request.setStaffType(2);
        request.setFullName("Nhân viên A");
        request.setPhoneNumber("0900000001");
        request.setIdentityNumber(identityNumber);

        service.create(request);

        ArgumentCaptor<Staff> captor = ArgumentCaptor.forClass(Staff.class);
        verify(staffRepository).save(captor.capture());
        return captor.getValue();
    }
}
