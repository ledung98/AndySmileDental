package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.BookingStatus;
import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.QueueEntry;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.repository.QueueEntryRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class QueueQueryServiceTest {

    private final QueueEntryRepository repository = mock(QueueEntryRepository.class);
    private final QueueQueryServiceImpl service = new QueueQueryServiceImpl(repository);

    /** Ưu tiên bệnh nhân đã tới giờ, rồi priority và giờ hẹn; vị trí được tính lại từ danh sách đã sắp xếp. */
    @Test
    void doctorQueueSortsEligiblePriorityAndAppointmentTime() {
        LocalDate date = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        LocalTime past = LocalTime.MIDNIGHT;
        QueueEntry future = entry("future", 1, date, LocalTime.MAX, false, false, false);
        QueueEntry normal = entry("normal", 2, date, past, false, false, false);
        QueueEntry priority = entry("priority", 3, date, past, true, false, false);
        QueueEntry walkIn = entry("walk-in", 4, date, LocalTime.MAX, false, false, true);
        when(repository.findWaitingQueue("doctor-1", date, QueueEntryStatus.WAITING,
                BookingStatus.CHECKED_IN.ordinal())).thenReturn(List.of(future, normal, priority, walkIn));

        var result = service.getDoctorQueue("doctor-1", date);

        assertThat(result.getEntries()).extracting(e -> e.getQueueEntryId())
                .containsExactly("priority", "normal", "walk-in", "future");
        assertThat(result.getEntries()).extracting(e -> e.getQueuePosition())
                .containsExactly(1, 2, 3, 4);
        assertThat(result.getNextPatient().getQueueEntryId()).isEqualTo("priority");
        assertThat(result.getEntries().get(3).isEligibleForService()).isFalse();
    }

    /**
     * Cùng giờ hẹn: đúng giờ đứng trước walk-in. Ca đến muộn (BR-007) xếp theo giờ thực tế vào hàng,
     * 08:15 sau giờ hẹn 08:00, nên đứng sau cả hai.
     */
    @Test
    void equalAppointmentUsesLateAndWalkInTieBreakers() {
        LocalDate date = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).minusDays(1);
        LocalTime time = LocalTime.of(8, 0);
        QueueEntry walkIn = entry("walk-in", 3, date, time, false, false, true);
        QueueEntry late = entry("late", 2, date, time, false, true, false);
        late.setEnteredAt(LocalDateTime.of(date, LocalTime.of(8, 15)));
        QueueEntry onTime = entry("on-time", 1, date, time, false, false, false);
        when(repository.findWaitingQueue("doctor-1", date, QueueEntryStatus.WAITING,
                BookingStatus.CHECKED_IN.ordinal())).thenReturn(List.of(walkIn, late, onTime));

        assertThat(service.getDoctorQueue("doctor-1", date).getEntries())
                .extracting(e -> e.getQueueEntryId())
                .containsExactly("on-time", "walk-in", "late");
    }

    /** Cùng điều kiện phục vụ và giờ hẹn, bệnh nhân vào hàng đợi trước đứng trước, không xét số thứ tự. */
    @Test
    void equalAppointmentUsesEnteredTimeBeforeQueueNumber() {
        LocalDate date = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).minusDays(1);
        QueueEntry later = entry("later", 1, date, LocalTime.of(8, 0), false, false, false);
        QueueEntry earlier = entry("earlier", 2, date, LocalTime.of(8, 0), false, false, false);
        later.setEnteredAt(LocalDateTime.of(date, LocalTime.of(7, 20)));
        earlier.setEnteredAt(LocalDateTime.of(date, LocalTime.of(7, 10)));
        when(repository.findWaitingQueue("doctor-1", date, QueueEntryStatus.WAITING,
                BookingStatus.CHECKED_IN.ordinal())).thenReturn(List.of(later, earlier));

        assertThat(service.getDoctorQueue("doctor-1", date).getEntries())
                .extracting(e -> e.getQueueEntryId())
                .containsExactly("earlier", "later");
    }

    /** Tạo QueueEntry đầy đủ quan hệ cần cho quy tắc sắp xếp và response. */
    private QueueEntry entry(String id, int number, LocalDate date, LocalTime time,
                             boolean priority, boolean late, boolean walkIn) {
        Staff doctor = Staff.builder().staffId("doctor-1").fullName("Bác sĩ A").build();
        DoctorSchedule schedule = DoctorSchedule.builder().doctor(doctor).startTime(time)
                .endTime(time.plusMinutes(30)).build();
        Patient patient = Patient.builder().patientId("patient-" + id).fullName(id).build();
        Booking booking = Booking.builder().bookingId("booking-" + id).bookingCode(id)
                .doctorSchedule(schedule)
                .patientProfile(PatientProfile.builder().patient(patient).build())
                .bookingStatus(BookingStatus.CHECKED_IN.ordinal()).build();
        return QueueEntry.builder().queueEntryId(id).queueNumber(number).queueDate(date)
                .doctor(doctor).booking(booking).status(QueueEntryStatus.WAITING)
                .priority(priority).late(late).walkIn(walkIn)
                .enteredAt(LocalDateTime.of(date, LocalTime.of(7, number))).build();
    }
}
