package com.andysmiledental.api.service.interfaces.patient;

import com.andysmiledental.api.dto.response.patient.*;

public interface IPatientDashboardService {
    // Lấy lịch hẹn tiếp theo và ba chỉ số tóm tắt của account bệnh nhân.
    PatientNextBookingResponse getNextBooking(String accountId);

    // Lấy các kế hoạch điều trị ACTIVE thuộc mọi hồ sơ của account bệnh nhân.
    PatientActivePlansResponse getActivePlans(String accountId);

    // Lấy các lịch khám DONE gần nhất thuộc mọi hồ sơ của account bệnh nhân.
    PatientRecentHistoryResponse getRecentHistory(String accountId, int limit);

    // Lấy việc cần làm, lời dặn bác sĩ gần nhất và lịch sắp tới của từng hồ sơ trong account.
    PatientDashboardInsightsResponse getInsights(String accountId);
}
