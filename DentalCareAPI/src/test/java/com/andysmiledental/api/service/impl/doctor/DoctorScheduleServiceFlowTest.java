package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.dto.request.schedule.CreateBatchDoctorScheduleRequest;
import com.andysmiledental.api.dto.request.schedule.CreateDoctorScheduleRequest;
import com.andysmiledental.api.dto.request.schedule.UpdateDoctorScheduleRequest;
import com.andysmiledental.api.dto.response.doctor.BatchScheduleResult;
import com.andysmiledental.api.dto.response.doctor.DoctorScheduleResponse;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DentalService;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Room;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.DentalServiceRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import com.andysmiledental.api.repository.NotificationRepository;
import com.andysmiledental.api.repository.RoomRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.entity.Notification;
import com.andysmiledental.api.sse.BookingSsePublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Bao phu cac nhanh con lai cua DoctorScheduleServiceImpl:
 * sua slot, xoa slot, khoa slot, tao hang loat, lich theo thang va thong bao cho admin.
 * Phan tao slot don va cac nhanh quyen co ban nam trong DoctorScheduleServiceTest.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class DoctorScheduleServiceFlowTest {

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
    private static final String STAFF = "staff-001";
    private static final String OTHER_STAFF = "staff-999";
    private static final String SCHEDULE_ID = "sch-001";
    private static final LocalDate DAY = LocalDate.of(2026, 12, 25);

    private Staff doctorStaff;
    private Account doctorAccount;

    @BeforeEach
    void setUp() {
        doctorStaff = Staff.builder().staffId(STAFF).staffType(1).fullName("BS. Nguyen Van A").build();
        doctorAccount = Account.builder().accountId(ACC).staff(doctorStaff).build();
        lenient().when(accountRepository.findById(ACC)).thenReturn(Optional.of(doctorAccount));
    }

    private DentalService activeService() {
        return DentalService.builder().serviceId(1).serviceName("Kham tong quat").serviceType(1)
                .active(true).deleted(false).build();
    }

    private Room room(boolean active, boolean deleted) {
        return Room.builder().roomId(5).roomName("P.101").active(active).deleted(deleted).build();
    }

    private DoctorSchedule ownedSchedule(String ownerStaffId) {
        Staff owner = Staff.builder().staffId(ownerStaffId).staffType(1).fullName("BS. Nguyen Van A").build();
        return DoctorSchedule.builder()
                .doctorScheduleId(SCHEDULE_ID)
                .doctor(owner)
                .service(activeService())
                .room(null)
                .workDate(DAY)
                .startTime(LocalTime.of(8, 0))
                .endTime(LocalTime.of(9, 0))
                .maxSlots(4)
                .currentSlots(1)
                .status(0)
                .confirmStatus(2)
                .active(true)
                .build();
    }

    private CreateDoctorScheduleRequest createRequest(int startHour, int endHour) {
        CreateDoctorScheduleRequest req = new CreateDoctorScheduleRequest();
        req.setServiceId(1);
        req.setWorkDate(DAY);
        req.setStartTime(LocalTime.of(startHour, 0));
        req.setEndTime(LocalTime.of(endHour, 0));
        req.setMaxSlots(4);
        return req;
    }

    private CreateBatchDoctorScheduleRequest.SlotInput slot(int startHour, int endHour) {
        CreateBatchDoctorScheduleRequest.SlotInput s = new CreateBatchDoctorScheduleRequest.SlotInput();
        s.setStartTime(LocalTime.of(startHour, 0));
        s.setEndTime(LocalTime.of(endHour, 0));
        s.setMaxSlots(4);
        return s;
    }

    // ---------- createSchedule: nhanh con chua duoc phu ----------

    @Test
    void createSchedule_accountHasNoStaff_denied() {
        when(accountRepository.findById(ACC)).thenReturn(Optional.of(Account.builder().accountId(ACC).build()));

        assertThatThrownBy(() -> service.createSchedule(createRequest(8, 9), ACC))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void createSchedule_serviceNotFound_notFound() {
        when(serviceRepository.findById(1)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createSchedule(createRequest(8, 9), ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void createSchedule_serviceDeleted_rejected() {
        DentalService deleted = DentalService.builder().serviceId(1).active(true).deleted(true).build();
        when(serviceRepository.findById(1)).thenReturn(Optional.of(deleted));

        assertThatThrownBy(() -> service.createSchedule(createRequest(8, 9), ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void createSchedule_roomNotFound_notFound() {
        when(serviceRepository.findById(1)).thenReturn(Optional.of(activeService()));
        CreateDoctorScheduleRequest req = createRequest(8, 9);
        req.setRoomId(5);
        when(roomRepository.findById(5)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createSchedule(req, ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void createSchedule_roomInactive_rejected() {
        when(serviceRepository.findById(1)).thenReturn(Optional.of(activeService()));
        when(roomRepository.findById(5)).thenReturn(Optional.of(room(false, false)));
        CreateDoctorScheduleRequest req = createRequest(8, 9);
        req.setRoomId(5);

        assertThatThrownBy(() -> service.createSchedule(req, ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void createSchedule_withoutRoom_savesPendingSlotAndNotifiesEachAdmin() {
        when(serviceRepository.findById(1)).thenReturn(Optional.of(activeService()));
        Account admin1 = Account.builder().accountId("adm-1").build();
        Account admin2 = Account.builder().accountId("adm-2").build();
        when(accountRepository.findAdminAccounts()).thenReturn(List.of(admin1, admin2));

        DoctorScheduleResponse resp = service.createSchedule(createRequest(8, 9), ACC);

        assertThat(resp.getRoomId()).isNull();
        assertThat(resp.getConfirmStatus()).isEqualTo(1);
        assertThat(resp.getStatus()).isEqualTo(0);
        assertThat(resp.getDoctorFullName()).isEqualTo("BS. Nguyen Van A");
        verify(scheduleRepository).save(any(DoctorSchedule.class));
        verify(notificationRepository, times(2)).save(any(Notification.class));
    }

    @Test
    void createSchedule_withRoom_returnsRoomInfo() {
        when(serviceRepository.findById(1)).thenReturn(Optional.of(activeService()));
        when(roomRepository.findById(5)).thenReturn(Optional.of(room(true, false)));
        CreateDoctorScheduleRequest req = createRequest(8, 9);
        req.setRoomId(5);

        DoctorScheduleResponse resp = service.createSchedule(req, ACC);

        assertThat(resp.getRoomId()).isEqualTo(5);
        assertThat(resp.getRoomName()).isEqualTo("P.101");
    }

    // ---------- updateSchedule ----------

    @Test
    void updateSchedule_scheduleNotFound_notFound() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.updateSchedule(SCHEDULE_ID, new UpdateDoctorScheduleRequest(), ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void updateSchedule_notOwner_denied() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(OTHER_STAFF)));

        assertThatThrownBy(() -> service.updateSchedule(SCHEDULE_ID, new UpdateDoctorScheduleRequest(), ACC))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void updateSchedule_hasActiveBooking_conflict() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(STAFF)));
        when(scheduleRepository.countActiveBookings(SCHEDULE_ID)).thenReturn(2L);

        assertThatThrownBy(() -> service.updateSchedule(SCHEDULE_ID, new UpdateDoctorScheduleRequest(), ACC))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void updateSchedule_endNotAfterStart_rejected() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(STAFF)));
        UpdateDoctorScheduleRequest req = new UpdateDoctorScheduleRequest();
        req.setStartTime(LocalTime.of(10, 0));
        req.setEndTime(LocalTime.of(9, 0));

        assertThatThrownBy(() -> service.updateSchedule(SCHEDULE_ID, req, ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void updateSchedule_overlapWithOtherSlot_conflict() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(STAFF)));
        when(scheduleRepository.countOverlap(any(), any(), any(), any(), any())).thenReturn(1L);

        assertThatThrownBy(() -> service.updateSchedule(SCHEDULE_ID, new UpdateDoctorScheduleRequest(), ACC))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void updateSchedule_maxSlotsBelowCurrent_rejected() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(STAFF)));
        UpdateDoctorScheduleRequest req = new UpdateDoctorScheduleRequest();
        req.setMaxSlots(0);

        assertThatThrownBy(() -> service.updateSchedule(SCHEDULE_ID, req, ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void updateSchedule_serviceNotFound_notFound() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(STAFF)));
        when(serviceRepository.findById(2)).thenReturn(Optional.empty());
        UpdateDoctorScheduleRequest req = new UpdateDoctorScheduleRequest();
        req.setServiceId(2);

        assertThatThrownBy(() -> service.updateSchedule(SCHEDULE_ID, req, ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void updateSchedule_roomInactive_rejected() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(STAFF)));
        when(roomRepository.findById(5)).thenReturn(Optional.of(room(false, false)));
        UpdateDoctorScheduleRequest req = new UpdateDoctorScheduleRequest();
        req.setRoomId(5);

        assertThatThrownBy(() -> service.updateSchedule(SCHEDULE_ID, req, ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void updateSchedule_noChange_doesNotPublishToBookings() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(STAFF)));

        DoctorScheduleResponse resp = service.updateSchedule(SCHEDULE_ID, new UpdateDoctorScheduleRequest(), ACC);

        assertThat(resp.getStartTime()).isEqualTo(LocalTime.of(8, 0));
        verify(bookingRepository, never()).findByScheduleId(any());
        verifyNoInteractions(bookingSsePublisher);
    }

    @Test
    void updateSchedule_timeChanged_publishesArrivalsToEachBooking() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(STAFF)));
        Booking booking = Booking.builder().bookingId("bk-1").bookingStatus(1).build();
        when(bookingRepository.findByScheduleId(SCHEDULE_ID)).thenReturn(List.of(booking));
        UpdateDoctorScheduleRequest req = new UpdateDoctorScheduleRequest();
        req.setStartTime(LocalTime.of(10, 0));
        req.setEndTime(LocalTime.of(11, 0));

        DoctorScheduleResponse resp = service.updateSchedule(SCHEDULE_ID, req, ACC);

        assertThat(resp.getStartTime()).isEqualTo(LocalTime.of(10, 0));
        assertThat(resp.getEndTime()).isEqualTo(LocalTime.of(11, 0));
        verify(bookingSsePublisher).publishArrivalsChanged(eq("bk-1"), eq(1), eq(STAFF));
    }

    @Test
    void updateSchedule_roomChanged_updatesRoomWithoutBookings() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(STAFF)));
        when(roomRepository.findById(5)).thenReturn(Optional.of(room(true, false)));
        UpdateDoctorScheduleRequest req = new UpdateDoctorScheduleRequest();
        req.setRoomId(5);

        DoctorScheduleResponse resp = service.updateSchedule(SCHEDULE_ID, req, ACC);

        assertThat(resp.getRoomName()).isEqualTo("P.101");
        verify(bookingRepository).findByScheduleId(SCHEDULE_ID);
    }

    // ---------- deleteSchedule ----------

    @Test
    void deleteSchedule_scheduleNotFound_notFound() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.deleteSchedule(SCHEDULE_ID, ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void deleteSchedule_notOwner_denied() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(OTHER_STAFF)));

        assertThatThrownBy(() -> service.deleteSchedule(SCHEDULE_ID, ACC))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void deleteSchedule_hasActiveBooking_conflict() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(STAFF)));
        when(scheduleRepository.countActiveBookings(SCHEDULE_ID)).thenReturn(1L);

        assertThatThrownBy(() -> service.deleteSchedule(SCHEDULE_ID, ACC))
                .isInstanceOf(ConflictException.class);
    }

    @Test
    void deleteSchedule_owner_softDeletes() {
        DoctorSchedule schedule = ownedSchedule(STAFF);
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(schedule));

        service.deleteSchedule(SCHEDULE_ID, ACC);

        assertThat(schedule.isActive()).isFalse();
        verify(scheduleRepository).save(schedule);
    }

    // ---------- lockSchedule ----------

    @Test
    void lockSchedule_scheduleNotFound_notFound() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.lockSchedule(SCHEDULE_ID, ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void lockSchedule_notOwner_denied() {
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(ownedSchedule(OTHER_STAFF)));

        assertThatThrownBy(() -> service.lockSchedule(SCHEDULE_ID, ACC))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void lockSchedule_cancelledSlot_rejected() {
        DoctorSchedule schedule = ownedSchedule(STAFF);
        schedule.setStatus(3);
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(schedule));

        assertThatThrownBy(() -> service.lockSchedule(SCHEDULE_ID, ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void lockSchedule_owner_setsLockedStatus() {
        DoctorSchedule schedule = ownedSchedule(STAFF);
        when(scheduleRepository.findById(SCHEDULE_ID)).thenReturn(Optional.of(schedule));

        DoctorScheduleResponse resp = service.lockSchedule(SCHEDULE_ID, ACC);

        assertThat(resp.getStatus()).isEqualTo(2);
        assertThat(schedule.getStatus()).isEqualTo(2);
        verify(scheduleRepository).save(schedule);
    }

    // ---------- createBatchSchedule ----------

    @Test
    void createBatchSchedule_serviceNotFound_notFound() {
        when(serviceRepository.findById(1)).thenReturn(Optional.empty());
        CreateBatchDoctorScheduleRequest req = new CreateBatchDoctorScheduleRequest();
        req.setServiceId(1);

        assertThatThrownBy(() -> service.createBatchSchedule(req, ACC))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void createBatchSchedule_serviceInactive_rejected() {
        DentalService inactive = DentalService.builder().serviceId(1).active(false).deleted(false).build();
        when(serviceRepository.findById(1)).thenReturn(Optional.of(inactive));
        CreateBatchDoctorScheduleRequest req = new CreateBatchDoctorScheduleRequest();
        req.setServiceId(1);

        assertThatThrownBy(() -> service.createBatchSchedule(req, ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void createBatchSchedule_roomInactive_rejected() {
        when(serviceRepository.findById(1)).thenReturn(Optional.of(activeService()));
        when(roomRepository.findById(5)).thenReturn(Optional.of(room(false, false)));
        CreateBatchDoctorScheduleRequest req = new CreateBatchDoctorScheduleRequest();
        req.setServiceId(1);
        req.setRoomId(5);

        assertThatThrownBy(() -> service.createBatchSchedule(req, ACC))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void createBatchSchedule_skipsInvalidAndOverlappingSlots_createsTheRest() {
        when(serviceRepository.findById(1)).thenReturn(Optional.of(activeService()));
        when(scheduleRepository.countOverlap(any(), any(), eq(LocalTime.of(10, 0)), any(), any())).thenReturn(1L);
        Account admin = Account.builder().accountId("adm-1").build();
        when(accountRepository.findAdminAccounts()).thenReturn(List.of(admin));
        CreateBatchDoctorScheduleRequest req = new CreateBatchDoctorScheduleRequest();
        req.setServiceId(1);
        req.setWorkDates(List.of(DAY, DAY.plusDays(1)));
        req.setSlots(List.of(slot(8, 9), slot(9, 8), slot(10, 11)));

        BatchScheduleResult result = service.createBatchSchedule(req, ACC);

        // Moi ngay: 8-9 duoc tao; 9-8 sai gio; 10-11 bi trung. Hai ngay nen co 2 slot tao, 4 slot bo qua.
        assertThat(result.getCreated()).hasSize(2);
        assertThat(result.getSkipped()).hasSize(4);
        assertThat(result.getSkipped().get(0).getReason()).isEqualTo("Giờ kết thúc phải sau giờ bắt đầu");
        assertThat(result.getSkipped().get(1).getReason()).isEqualTo("Trùng với lịch đã có trong ngày này");
        verify(notificationRepository, times(2)).save(any(Notification.class));
    }

    // ---------- getMyScheduleByMonth ----------

    @Test
    void getMyScheduleByMonth_nonDoctor_denied() {
        Account nonDoctor = Account.builder().accountId(ACC)
                .staff(Staff.builder().staffId("staff-002").staffType(2).build()).build();
        when(accountRepository.findById(ACC)).thenReturn(Optional.of(nonDoctor));

        assertThatThrownBy(() -> service.getMyScheduleByMonth(2026, 12, ACC))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void getMyScheduleByMonth_doctor_mapsSlotsOfMonth() {
        DoctorSchedule schedule = ownedSchedule(STAFF);
        when(scheduleRepository.findByDoctorAndMonth(STAFF, 2026, 12)).thenReturn(List.of(schedule));

        List<DoctorScheduleResponse> result = service.getMyScheduleByMonth(2026, 12, ACC);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getServiceName()).isEqualTo("Kham tong quat");
        assertThat(result.get(0).getWorkDate()).isEqualTo(DAY);
        verify(scheduleRepository).findByDoctorAndMonth(STAFF, 2026, 12);
    }
}
