package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.repository.BookingRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PatientBookingPrivacyTest {

    @Mock BookingRepository bookingRepository;
    @Mock com.andysmiledental.api.repository.DentalServiceRepository dentalServiceRepository;
    @Mock com.andysmiledental.api.repository.DoctorScheduleRepository doctorScheduleRepository;
    @Mock com.andysmiledental.api.repository.PatientProfileRepository patientProfileRepository;
    @Mock com.andysmiledental.api.repository.BookingStatusHistoryRepository historyRepository;
    @Mock com.andysmiledental.api.repository.NotificationRepository notificationRepository;
    @Mock com.andysmiledental.api.repository.AccountRepository accountRepository;
    @Mock com.andysmiledental.api.service.interfaces.shared.INotificationService notificationService;
    @InjectMocks PatientBookingServiceImpl service;

    /** Response lịch hẹn của Patient không xuất số thứ tự hoặc vị trí Queue nội bộ. */
    @Test
    void myBookingsDoesNotExposeQueueData() {
        Patient patient = Patient.builder().patientId("patient-1").fullName("Bệnh nhân A").build();
        Booking booking = Booking.builder().bookingId("booking-1").bookingCode("BE10-1")
                .bookingType(0).bookingStatus(2).paymentStatus(0)
                .patientProfile(PatientProfile.builder().patientProfileId("profile-1").patient(patient).build())
                .build();
        PageRequest pageable = PageRequest.of(0, 10);
        when(bookingRepository.findByAccountId("account-1", null, pageable))
                .thenReturn(new PageImpl<>(List.of(booking)));

        var response = service.getMyBookings("account-1", null, pageable).getContent().getFirst();
        var json = new ObjectMapper().valueToTree(response);

        assertThat(json.path("bookingStatus").asInt()).isEqualTo(2);
        assertThat(json.has("queueNumber")).isFalse();
        assertThat(json.has("queuePosition")).isFalse();
        assertThat(json.has("queueEntryId")).isFalse();
    }
}
