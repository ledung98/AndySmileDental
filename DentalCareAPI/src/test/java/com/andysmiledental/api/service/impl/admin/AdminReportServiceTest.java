// FILE LƯU TẠM (file 18). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/admin/AdminReportServiceTest.java
// Phạm vi: getMonthlyReport (tổng hợp báo cáo tháng) chạy được với repository rỗng.
// Chưa biên dịch, chưa chạy. Chưa kiểm được giá trị tổng hợp vì chưa đọc hết hàm; cần bổ sung assert số liệu khi chạy.
package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.PatientRepository;
import com.andysmiledental.api.repository.RatingRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import static org.assertj.core.api.Assertions.assertThat;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AdminReportServiceTest {

    @Mock BookingRepository bookingRepository;
    @Mock RatingRepository ratingRepository;
    @Mock PatientRepository patientRepository;

    @InjectMocks
    AdminReportServiceImpl service;

    @Test
    void getMonthlyReport_emptyData_returnsReport() {
        assertThat(service.getMonthlyReport(12, 2026)).isNotNull();
    }

    @Test
    void getMonthlyReport_januaryBoundary_returnsReport() {
        assertThat(service.getMonthlyReport(1, 2027)).isNotNull();
    }
}
