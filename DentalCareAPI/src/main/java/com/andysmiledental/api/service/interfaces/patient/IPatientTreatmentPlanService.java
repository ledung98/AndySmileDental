package com.andysmiledental.api.service.interfaces.patient;

import com.andysmiledental.api.dto.response.doctor.TreatmentPlanResponse;
import java.util.List;

public interface IPatientTreatmentPlanService {

    // Lấy danh sách treatment plan của tất cả profile thuộc account hiện tại
    List<TreatmentPlanResponse> getMyPlans(String accountId);

    // Lấy chi tiết 1 plan kèm sessions và payment schedules, kiểm tra quyền sở hữu
    TreatmentPlanResponse getPlanDetail(String planId, String accountId);
}
