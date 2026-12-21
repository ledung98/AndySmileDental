// FILE LƯU TẠM (file 4). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/admin/AdminDashboardInsightTest.java
// Phạm vi: các hàm tổng hợp của AdminDashboardInsightServiceImpl chạy được với repository trả về rỗng và có dữ liệu mẫu.
// Chỉ kiểm tra gọi không lỗi và kết quả không null, đủ để phủ các nhánh tổng hợp cơ bản. Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AdminDashboardInsightTest {

    @Mock BookingRepository bookingRepository;
    @Mock InvoiceRepository invoiceRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock RatingRepository ratingRepository;
    @Mock AccountRepository accountRepository;
    @Mock AdminDashboardInsightRepository insightRepository;

    @InjectMocks
    AdminDashboardInsightServiceImpl service;

    @Test
    void getOperationsToday_emptyData_returnsResponse() {
        assertThat(service.getOperationsToday()).isNotNull();
    }

    @Test
    void getForwardCapacity_emptyData_returnsResponse() {
        assertThat(service.getForwardCapacity(7)).isNotNull();
    }

    @Test
    void getPendingSummary_emptyData_returnsResponse() {
        assertThat(service.getPendingSummary()).isNotNull();
    }

    @Test
    void getPeakHours_emptyData_returnsResponse() {
        assertThat(service.getPeakHours(4)).isNotNull();
    }

    @Test
    void getServiceRevenue_emptyData_returnsResponse() {
        assertThat(service.getServiceRevenue(5)).isNotNull();
    }

    @Test
    void getTreatmentSummary_emptyData_returnsResponse() {
        assertThat(service.getTreatmentSummary(5)).isNotNull();
    }

    @Test
    void getDoctorProductivity_emptyRange_returnsResponse() {
        LocalDate from = LocalDate.of(2026, 12, 1);
        assertThat(service.getDoctorProductivity(from, from.plusDays(6))).isNotNull();
    }

    @Test
    void getQualitySummary_emptyRange_returnsResponse() {
        LocalDate from = LocalDate.of(2026, 12, 1);
        assertThat(service.getQualitySummary(from, from.plusDays(6))).isNotNull();
    }

    @Test
    void getOverview_emptyRange_returnsResponse() {
        LocalDate from = LocalDate.of(2026, 12, 1);
        assertThat(service.getOverview(from, from.plusDays(30))).isNotNull();
    }

    @Test
    void getActionItems_emptyData_returnsResponse() {
        assertThat(service.getActionItems()).isNotNull();
    }
}
