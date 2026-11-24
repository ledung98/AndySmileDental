package com.andysmiledental.api.controller.admin;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.request.admin.MergePatientRequest;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.admin.PatientDetailResponse;
import com.andysmiledental.api.dto.response.admin.PatientResponse;
import com.andysmiledental.api.service.interfaces.admin.IAdminPatientService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/patients")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminPatientController {

    private final IAdminPatientService adminPatientService;

    // Lấy danh sách patient, hỗ trợ tìm kiếm theo keyword và phân trang
    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<PatientResponse>>> getPatients(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size
    ) {
        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        Page<PatientResponse> result = adminPatientService.getPatients(keyword, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách patient thành công", PageResponse.from(result)));
    }

    // Lấy chi tiết một patient theo ID (response gọn — dùng cho modal hoặc danh sách)
    @GetMapping("/{patientId}")
    public ResponseEntity<ApiResponse<PatientResponse>> getPatientById(@PathVariable String patientId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin patient thành công",
                adminPatientService.getPatientById(patientId)));
    }

    // Lấy chi tiết đầy đủ bệnh nhân kèm 10 booking gần nhất — dùng cho trang /admin/patients/:patientId
    @GetMapping("/{patientId}/detail")
    public ResponseEntity<ApiResponse<PatientDetailResponse>> getPatientDetail(@PathVariable String patientId) {
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin chi tiết patient thành công",
                adminPatientService.getPatientDetail(patientId)));
    }

    // Khoá tài khoản patient
    @PatchMapping("/{patientId}/lock")
    public ResponseEntity<ApiResponse<Void>> lockAccount(@PathVariable String patientId) {
        adminPatientService.lockAccount(patientId);
        return ResponseEntity.ok(ApiResponse.success("Khoá tài khoản thành công"));
    }

    // Mở khoá tài khoản patient
    @PatchMapping("/{patientId}/unlock")
    public ResponseEntity<ApiResponse<Void>> unlockAccount(@PathVariable String patientId) {
        adminPatientService.unlockAccount(patientId);
        return ResponseEntity.ok(ApiResponse.success("Mở khoá tài khoản thành công"));
    }

    // Merge hồ sơ bệnh nhân: patient phụ sáp nhập vào patient chính
    @PostMapping("/merge")
    public ResponseEntity<ApiResponse<Void>> mergePatients(@Valid @RequestBody MergePatientRequest request) {
        adminPatientService.mergePatients(request);
        return ResponseEntity.ok(ApiResponse.success("Merge hồ sơ thành công"));
    }

    // Giải phóng SĐT khỏi patient
    @PatchMapping("/{patientId}/release-phone")
    public ResponseEntity<ApiResponse<Void>> releasePhoneNumber(@PathVariable String patientId) {
        adminPatientService.releasePhoneNumber(patientId);
        return ResponseEntity.ok(ApiResponse.success("Giải phóng SĐT thành công"));
    }
}

