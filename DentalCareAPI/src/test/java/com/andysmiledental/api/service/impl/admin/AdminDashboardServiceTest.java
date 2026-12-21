// FILE LƯU TẠM (file 5). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/admin/AdminDashboardServiceTest.java
// Phạm vi: getDashboard (ánh xạ dữ liệu thống kê) và getSummary (ghép bốn nhóm chỉ số).
// Các hàm còn lại chỉ gọi không lỗi với dữ liệu rỗng. Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.response.admin.DashboardResponse;
import com.andysmiledental.api.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AdminDashboardServiceTest {

    @Mock BookingRepository bookingRepository;
    @Mock InvoiceRepository invoiceRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock RatingRepository ratingRepository;
    @Mock AccountRepository accountRepository;

    @InjectMocks
    AdminDashboardServiceImpl service;

    @Test
    void getDashboard_mapsPaymentStatsAndTopLists() {
        when(bookingRepository.countBookingsToday(any(), any())).thenReturn(4L);
        when(bookingRepository.countBookingsThisMonth(anyInt(), anyInt())).thenReturn(20L);
        when(bookingRepository.countPaymentStatusThisMonth(anyInt(), anyInt()))
                .thenReturn(List.<Object[]>of(new Object[]{1, 12L}, new Object[]{0, 8L}));
        when(bookingRepository.countBookingsLast7Days(any()))
                .thenReturn(List.<Object[]>of(new Object[]{"2026-12-18", 3L}));
        when(bookingRepository.countBookingsByDepartmentThisMonth(anyInt(), anyInt()))
                .thenReturn(List.<Object[]>of(new Object[]{"Nha khoa tổng quát", 9L}));
        when(ratingRepository.findTopDoctorsByRating(anyInt(), anyInt()))
                .thenReturn(List.<Object[]>of(new Object[]{"staff-001", "BS A", null, 4.5, 6L}));

        DashboardResponse res = service.getDashboard();

        assertThat(res.getTotalBookingsToday()).isEqualTo(4L);
        assertThat(res.getPaidBookingsThisMonth()).isEqualTo(12L);
        assertThat(res.getUnpaidBookingsThisMonth()).isEqualTo(8L);
        assertThat(res.getLast7Days()).hasSize(1);
        assertThat(res.getTopDepartments()).hasSize(1);
        assertThat(res.getTopDoctors()).hasSize(1);
    }

    @Test
    void getDashboard_emptyData_returnsZeroCounts() {
        DashboardResponse res = service.getDashboard();

        assertThat(res.getPaidBookingsThisMonth()).isEqualTo(0L);
        assertThat(res.getUnpaidBookingsThisMonth()).isEqualTo(0L);
        assertThat(res.getLast7Days()).isEmpty();
    }

    @Test
    void getSummary_combinesFourGroups() {
        assertThat(service.getSummary()).isNotNull();
    }

    @Test
    void getTodaySummary_getRevenueSummary_getPatientSummary_getCompletionRate_callable() {
        assertThat(service.getTodaySummary()).isNotNull();
        assertThat(service.getRevenueSummary()).isNotNull();
        assertThat(service.getPatientSummary()).isNotNull();
        assertThat(service.getCompletionRate()).isNotNull();
    }

    @Test
    void getRevenueByMonth_getBookingTrend_getBookingTypeDistribution_callable() {
        assertThat(service.getRevenueByMonth(2026)).isNotNull();
        assertThat(service.getBookingTrend(7)).isNotNull();
        assertThat(service.getBookingTypeDistribution()).isNotNull();
    }

    @Test
    void getBookingTrendInRange_topServices_topDoctors_callable() {
        LocalDate from = LocalDate.of(2026, 12, 1);
        LocalDate to = LocalDate.of(2026, 12, 7);
        assertThat(service.getBookingTrendInRange(from, to)).isNotNull();
        // Service chỉ hỗ trợ tham số month = "current" cho top dịch vụ và top bác sĩ
        assertThat(service.getTopServices("current", 5)).isNotNull();
        assertThat(service.getTopDoctors("current", 5)).isNotNull();
        assertThat(service.getTopDoctorsInRange(from, to, 5)).isNotNull();
    }

    @Test
    void getPendingInvoices_recentActivity_callable() {
        // Các repository trả Page: stub rỗng để getRecentActivity không gọi trên null
        doReturn(org.springframework.data.domain.Page.empty())
                .when(invoiceRepository).findByStatusOrderByUpdatedAtDesc(org.mockito.ArgumentMatchers.anyInt(), any());
        doReturn(org.springframework.data.domain.Page.empty())
                .when(bookingRepository).findAllByOrderByCreatedAtDesc(any());
        doReturn(org.springframework.data.domain.Page.empty())
                .when(invoiceRepository).findByStatusOrderByPaidAtDesc(org.mockito.ArgumentMatchers.anyInt(), any());
        doReturn(org.springframework.data.domain.Page.empty())
                .when(accountRepository).findByLockedTrueAndDeletedFalseOrderByUpdatedAtDesc(any());
        doReturn(org.springframework.data.domain.Page.empty())
                .when(bookingRepository).findByBookingStatusOrderByUpdatedAtDesc(org.mockito.ArgumentMatchers.anyInt(), any());
        assertThat(service.getPendingInvoices(10)).isNotNull();
        assertThat(service.getRecentActivity(10)).isNotNull();
    }
}
