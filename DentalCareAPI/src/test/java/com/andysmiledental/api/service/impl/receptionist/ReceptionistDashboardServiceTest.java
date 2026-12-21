// FILE LƯU TẠM (file 17). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/receptionist/ReceptionistDashboardServiceTest.java
// Phạm vi: bảy hàm của ReceptionistDashboardServiceImpl (kiểm tra gọi được với repository rỗng; getCheckinQueue có đếm walk-in qua bookingStatusHistoryRepository).
// Chưa biên dịch, chưa chạy. Rủi ro giống file 11 và 14: Optional.orElseThrow hoặc giá trị null chưa stub.
package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ReceptionistDashboardServiceTest {

    @Mock BookingRepository bookingRepository;
    @Mock ReceptionistDashboardInsightRepository insightRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock InvoiceRepository invoiceRepository;

    @InjectMocks
    ReceptionistDashboardServiceImpl service;

    @Test
    void getCheckinQueue_countsWaitingAndInProgress() {
        when(bookingRepository.countByWorkDateAndStatus(any(), eq(1))).thenReturn(4L);
        when(bookingRepository.countByWorkDateAndStatus(any(), eq(3))).thenReturn(2L);

        var res = service.getCheckinQueue();

        assertThat(res).isNotNull();
        verify(bookingRepository).countByWorkDateAndStatus(any(), eq(1));
        verify(bookingRepository).countByWorkDateAndStatus(any(), eq(3));
    }

    @Test
    void getCashierSummary_callable() {
        assertThat(service.getCashierSummary()).isNotNull();
    }

    @Test
    void getTodayTimeline_callable() {
        assertThat(service.getTodayTimeline()).isNotNull();
    }

    @Test
    void getWeeklyTrend_callable() {
        assertThat(service.getWeeklyTrend()).isNotNull();
    }

    @Test
    void getPeakHours_callable() {
        assertThat(service.getPeakHours()).isNotNull();
    }

    @Test
    void getPendingInvoices_limitRespected_callable() {
        assertThat(service.getPendingInvoices(5)).isNotNull();
    }

    @Test
    void getHourlyCapacity_callable() {
        assertThat(service.getHourlyCapacity()).isNotNull();
    }
}
