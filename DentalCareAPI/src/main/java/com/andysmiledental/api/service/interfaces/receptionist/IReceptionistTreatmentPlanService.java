package com.andysmiledental.api.service.interfaces.receptionist;

import com.andysmiledental.api.dto.response.doctor.TreatmentPlanResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface IReceptionistTreatmentPlanService {

    // Lấy danh sách plan ACTIVE có session hoặc payment_schedule đến hạn trong tháng chỉ định.
    // yearMonth dạng "yyyy-MM", mặc định tháng hiện tại nếu null.
    Page<TreatmentPlanResponse> getActivePlansThisMonth(String yearMonth, Pageable pageable);
}
