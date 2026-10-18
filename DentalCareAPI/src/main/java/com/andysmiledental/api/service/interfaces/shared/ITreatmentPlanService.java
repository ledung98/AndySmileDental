package com.andysmiledental.api.service.interfaces.shared;

import com.andysmiledental.api.dto.request.doctor.AddTreatmentSessionRequest;
import com.andysmiledental.api.dto.request.doctor.CreateTreatmentPlanRequest;
import com.andysmiledental.api.dto.request.doctor.MarkSessionDoneRequest;
import com.andysmiledental.api.dto.request.doctor.ScheduleFollowUpRequest;
import com.andysmiledental.api.dto.request.doctor.UpdateTreatmentSessionRequest;
import com.andysmiledental.api.dto.response.doctor.TreatmentPlanResponse;
import com.andysmiledental.api.dto.response.doctor.TreatmentSessionResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface ITreatmentPlanService {

    // 1. Tạo mới kế hoạch điều trị
    TreatmentPlanResponse createTreatmentPlan(CreateTreatmentPlanRequest request, String doctorAccountId);

    // 2. Lấy chi tiết kế hoạch điều trị theo ID
    TreatmentPlanResponse getTreatmentPlanById(String planId, String doctorAccountId);

    // 3. Lấy danh sách kế hoạch điều trị của bác sĩ đang đăng nhập
    List<TreatmentPlanResponse> getMyTreatmentPlans(String doctorAccountId);

    // 4. Thêm một buổi điều trị thủ công (Dành riêng cho IMPLANT)
    TreatmentSessionResponse addSession(String planId, AddTreatmentSessionRequest request, String doctorAccountId);

    // 5. Cập nhật trạng thái và ghi chú của buổi điều trị
    TreatmentSessionResponse updateSessionStatus(String planId, String sessionId, UpdateTreatmentSessionRequest request, String doctorAccountId);

    // 6. Hủy kế hoạch điều trị
    TreatmentPlanResponse cancelTreatmentPlan(String planId, String doctorAccountId);

    // 7. Lấy danh sách kế hoạch điều trị theo patientProfile (dùng để FE biết profile đã có plan ACTIVE chưa)
    List<TreatmentPlanResponse> getTreatmentPlansByProfile(String profileId, String doctorAccountId);

    // 8. Thu ngân lấy danh sách plan ACTIVE — phân trang, tìm theo tên bệnh nhân hoặc tên plan
    Page<TreatmentPlanResponse> getActivePlansForCashier(String keyword, Pageable pageable);

    // 9. Bác sĩ hoàn thành buổi khám: cập nhật actual_notes, interval, tăng completedSessions,
    //    tự động tạo booking tái khám nếu còn buổi tiếp theo
    TreatmentSessionResponse markSessionDone(String planId, String sessionId,
                                             MarkSessionDoneRequest request, String doctorAccountId);

    // 10. Bác sĩ hẹn kiểm tra định kỳ sau khi plan hoàn thành lâm sàng —
    //     tạo booking FOLLOW_UP độc lập, không thuộc plan cũ
    String scheduleFollowUp(String planId, ScheduleFollowUpRequest request, String doctorAccountId);

}
