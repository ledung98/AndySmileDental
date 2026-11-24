package com.andysmiledental.api.controller.receptionist;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Max;
import com.andysmiledental.api.dto.response.ApiResponse;
import com.andysmiledental.api.dto.response.doctor.TreatmentPlanResponse;
import com.andysmiledental.api.service.interfaces.receptionist.IReceptionistTreatmentPlanService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/receptionist/treatment-plans")
@RequiredArgsConstructor
@PreAuthorize("hasRole('RECEPTIONIST') or hasRole('ADMIN')")
public class ReceptionistTreatmentPlanController {

    private final IReceptionistTreatmentPlanService receptionistTreatmentPlanService;

    // Lấy danh sách plan ACTIVE có session hoặc kỳ thanh toán đến hạn trong tháng chỉ định.
    // yearMonth dạng "yyyy-MM", mặc định tháng hiện tại nếu không truyền.
    @GetMapping("/active-this-month")
    public ResponseEntity<ApiResponse<Page<TreatmentPlanResponse>>> getActivePlansThisMonth(
            @RequestParam(required = false) String yearMonth,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") @Min(value = 1, message = "size tối thiểu là 1") @Max(value = 100, message = "size tối đa là 100") int size) {

        Pageable pageable = PageRequest.of(page, size);
        Page<TreatmentPlanResponse> result = receptionistTreatmentPlanService
                .getActivePlansThisMonth(yearMonth, pageable);

        return ResponseEntity.ok(ApiResponse.success(
                "Lấy danh sách bệnh nhân điều trị dài hạn tháng này thành công", result));
    }
}
