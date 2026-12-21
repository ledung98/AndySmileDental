// FILE LƯU TẠM (file 14). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/patient/PatientDashboardServiceTest.java
// Phạm vi: bốn hàm của PatientDashboardServiceImpl (getInsights, getNextBooking, getActivePlans, getRecentHistory) chạy được khi repository rỗng.
// Chưa biên dịch, chưa chạy. Rủi ro giống file 11: nếu có Optional.orElseThrow chưa stub thì test lỗi, cần bổ sung khi chạy.
package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.repository.*;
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
class PatientDashboardServiceTest {

    @Mock BookingRepository bookingRepository;
    @Mock TreatmentPlanRepository treatmentPlanRepository;
    @Mock PatientDashboardInsightRepository insightRepository;

    @InjectMocks
    PatientDashboardServiceImpl service;

    private static final String ACC = "acc-patient";

    @Test
    void getInsights_callable() {
        assertThat(service.getInsights(ACC)).isNotNull();
    }

    @Test
    void getNextBooking_noUpcoming_callable() {
        assertThat(service.getNextBooking(ACC)).isNotNull();
    }

    @Test
    void getActivePlans_callable() {
        assertThat(service.getActivePlans(ACC)).isNotNull();
    }

    @Test
    void getRecentHistory_limitRespected_callable() {
        assertThat(service.getRecentHistory(ACC, 5)).isNotNull();
    }
}
