// FILE LƯU TẠM (file 11). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/doctor/DoctorDashboardServiceTest.java
// Phạm vi: bảy hàm tổng hợp của DoctorDashboardServiceImpl chạy được khi repository trả về rỗng (kiểm tra gọi không lỗi, kết quả không null).
// Chưa biên dịch, chưa chạy. Rủi ro: nếu một hàm gọi Optional.orElseThrow trên repository chưa stub thì test sẽ lỗi, cần bổ sung stub khi chạy.
package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class DoctorDashboardServiceTest {

    @Mock BookingRepository bookingRepository;
    @Mock InvoiceRepository invoiceRepository;
    @Mock TreatmentPlanRepository treatmentPlanRepository;
    @Mock TreatmentSessionRepository treatmentSessionRepository;
    @Mock DoctorDashboardInsightRepository insightRepository;

    @InjectMocks
    DoctorDashboardServiceImpl service;

    private static final String STAFF = "staff-001";

    @Test
    void getTodayStats_callable() {
        assertThat(service.getTodayStats(STAFF)).isNotNull();
    }

    @Test
    void getTodayPatients_callable() {
        when(bookingRepository.findDoctorTaskList(org.mockito.ArgumentMatchers.anyString(),
                any(), any(), any(), any())).thenReturn(org.springframework.data.domain.Page.empty());
        assertThat(service.getTodayPatients(STAFF)).isNotNull();
    }

    @Test
    void getTreatmentSummary_callable() {
        assertThat(service.getTreatmentSummary(STAFF)).isNotNull();
    }

    @Test
    void getWeeklyStats_callable() {
        assertThat(service.getWeeklyStats(STAFF, 4)).isNotNull();
    }

    @Test
    void getServiceDistribution_callable() {
        assertThat(service.getServiceDistribution(STAFF)).isNotNull();
    }

    @Test
    void getUpcomingSessions_callable() {
        assertThat(service.getUpcomingSessions(STAFF, 7, 5)).isNotNull();
    }

    @Test
    void getInsights_callable() {
        assertThat(service.getInsights(STAFF)).isNotNull();
    }
}
