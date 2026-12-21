// FILE LƯU TẠM (file 6). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/doctor/DoctorScheduleServiceTest.java
// Phạm vi: createSchedule (quyền bác sĩ, giờ kết thúc, dịch vụ, trùng giờ), lockSchedule/deleteSchedule (quyền), getMyScheduleByMonth.
// Chưa biên dịch, chưa chạy. Lưu ý: copy vào src/test có thể xung đột với DoctorScheduleServiceImplTest nếu đã có tên tương tự.
package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.dto.request.schedule.CreateDoctorScheduleRequest;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.DentalService;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class DoctorScheduleServiceTest {

    @Mock DoctorScheduleRepository scheduleRepository;
    @Mock AccountRepository accountRepository;
    @Mock StaffRepository staffRepository;
    @Mock DentalServiceRepository serviceRepository;
    @Mock RoomRepository roomRepository;
    @Mock NotificationRepository notificationRepository;
    @Mock BookingRepository bookingRepository;
    @Mock BookingSsePublisher bookingSsePublisher;

    @InjectMocks
    DoctorScheduleServiceImpl service;

    private static final String ACC = "acc-doc";

    private Account accountWithStaff(int staffType) {
        Staff staff = mock(Staff.class);
        when(staff.getStaffType()).thenReturn(staffType);
        when(staff.getStaffId()).thenReturn("staff-001");
        Account acc = mock(Account.class);
        when(acc.getStaff()).thenReturn(staff);
        return acc;
    }

    private CreateDoctorScheduleRequest request(LocalTime start, LocalTime end) {
        CreateDoctorScheduleRequest req = new CreateDoctorScheduleRequest();
        req.setWorkDate(LocalDate.of(2026, 12, 25));
        req.setStartTime(start);
        req.setEndTime(end);
        req.setServiceId(1);
        return req;
    }

    @Test
    void createSchedule_accountNotFound_notFound() {
        when(accountRepository.findById(ACC)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createSchedule(request(LocalTime.of(8, 0), LocalTime.of(9, 0)), ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void createSchedule_accountNotDoctor_denied() {
        when(accountRepository.findById(ACC)).thenAnswer(inv -> Optional.of(accountWithStaff(2)));

        assertThatThrownBy(() -> service.createSchedule(request(LocalTime.of(8, 0), LocalTime.of(9, 0)), ACC))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void createSchedule_endBeforeStart_rejected() {
        when(accountRepository.findById(ACC)).thenAnswer(inv -> Optional.of(accountWithStaff(1)));

        assertThatThrownBy(() -> service.createSchedule(request(LocalTime.of(9, 0), LocalTime.of(8, 0)), ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void createSchedule_serviceInactive_rejected() {
        when(accountRepository.findById(ACC)).thenAnswer(inv -> Optional.of(accountWithStaff(1)));
        DentalService svc = mock(DentalService.class);
        when(svc.isActive()).thenReturn(false);
        when(svc.isDeleted()).thenReturn(false);
        when(serviceRepository.findById(1)).thenReturn(Optional.of(svc));

        assertThatThrownBy(() -> service.createSchedule(request(LocalTime.of(8, 0), LocalTime.of(9, 0)), ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void createSchedule_overlappingSlot_conflict() {
        when(accountRepository.findById(ACC)).thenAnswer(inv -> Optional.of(accountWithStaff(1)));
        DentalService svc = mock(DentalService.class);
        when(svc.isActive()).thenReturn(true);
        when(svc.isDeleted()).thenReturn(false);
        when(serviceRepository.findById(1)).thenReturn(Optional.of(svc));
        when(scheduleRepository.countOverlap(any(), any(), any(), any(), any())).thenReturn(1L);

        assertThatThrownBy(() -> service.createSchedule(request(LocalTime.of(8, 0), LocalTime.of(9, 0)), ACC))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void lockSchedule_accountNotFound_notFound() {
        when(accountRepository.findById(ACC)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.lockSchedule("sched-001", ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void deleteSchedule_accountNotDoctor_denied() {
        when(accountRepository.findById(ACC)).thenAnswer(inv -> Optional.of(accountWithStaff(2)));

        assertThatThrownBy(() -> service.deleteSchedule("sched-001", ACC))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void getMyScheduleByMonth_doctorWithNoSlots_returnsEmpty() {
        when(accountRepository.findById(ACC)).thenAnswer(inv -> Optional.of(accountWithStaff(1)));

        org.assertj.core.api.Assertions.assertThat(service.getMyScheduleByMonth(2026, 12, ACC)).isEmpty();
    }
}
