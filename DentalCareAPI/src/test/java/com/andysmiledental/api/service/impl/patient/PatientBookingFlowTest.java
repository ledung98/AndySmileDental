package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.request.booking.CreateBookingRequest;
import com.andysmiledental.api.dto.request.booking.RescheduleBookingRequest;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.impl.shared.CodeGenerator;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import com.andysmiledental.api.sse.NotificationSsePublisher;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Bao phu cac ham dat lich dang 0% trong PatientBookingServiceImpl:
 * danh sach dich vu, bac si, khung gio, tom tat lich, lich tu van, dời lịch, gán lịch lần đầu.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PatientBookingFlowTest {

    @Mock DentalServiceRepository dentalServiceRepository;
    @Mock DoctorScheduleRepository doctorScheduleRepository;
    @Mock BookingRepository bookingRepository;
    @Mock CodeGenerator codeGenerator;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock BookingStatusHistoryRepository bookingStatusHistoryRepository;
    @Mock NotificationRepository notificationRepository;
    @Mock AccountRepository accountRepository;
    @Mock INotificationService notificationService;
    @Mock BookingSsePublisher bookingSsePublisher;
    @Mock NotificationSsePublisher notificationSsePublisher;
    @Mock IdempotencyService idempotencyService;

    @InjectMocks
    PatientBookingServiceImpl service;

    private static final String ACCOUNT_ID = "acc-001";
    private static final ZoneId CLINIC = ZoneId.of("Asia/Ho_Chi_Minh");

    private Account account;
    private PatientProfile profile;

    @BeforeEach
    void setUp() {
        // Hai gia tri @Value khong duoc nap trong unit test, dat dung gia tri mac dinh cua cau hinh
        ReflectionTestUtils.setField(service, "availabilityMaxDays", 62);
        ReflectionTestUtils.setField(service, "doctorUpcomingMaxDays", 14);

        account = new Account();
        account.setAccountId(ACCOUNT_ID);
        account.setCancelCount(0);

        profile = new PatientProfile();
        profile.setPatientProfileId("profile-001");
        profile.setAccount(account);
    }

    /* ═══════════════ Helper dung du lieu ═══════════════ */

    private static Staff staff(String id, String name) {
        Staff s = new Staff();
        s.setStaffId(id);
        s.setFullName(name);
        return s;
    }

    private static DentalService dentalService(int id, String name) {
        Department dep = new Department();
        dep.setDepartmentId(1);
        dep.setDepartmentName("Nha tong quat");
        DentalService s = new DentalService();
        s.setServiceId(id);
        s.setServiceName(name);
        s.setDepartment(dep);
        s.setActive(true);
        return s;
    }

    /** Khung mo san sang dat: con cho, da duyet, dang active, chua qua gio. */
    private static DoctorSchedule slot(String id, Staff doctor, DentalService svc,
                                       LocalDate date, LocalTime start) {
        DoctorSchedule ds = new DoctorSchedule();
        ds.setDoctorScheduleId(id);
        ds.setDoctor(doctor);
        ds.setService(svc);
        ds.setWorkDate(date);
        ds.setStartTime(start);
        ds.setEndTime(start.plusMinutes(30));
        ds.setMaxSlots(5);
        ds.setCurrentSlots(0);
        ds.setStatus(0);
        ds.setConfirmStatus(2);
        ds.setActive(true);
        return ds;
    }

    private Booking booking(String id, Integer status, DoctorSchedule ds) {
        return Booking.builder()
                .bookingId(id)
                .bookingCode("AND-" + id)
                .bookingType(1)
                .bookingStatus(status)
                .doctorSchedule(ds)
                .patientProfile(profile)
                .build();
    }

    private static RescheduleBookingRequest reschedule(String newSlotId) {
        RescheduleBookingRequest req = new RescheduleBookingRequest();
        req.setNewDoctorScheduleId(newSlotId);
        return req;
    }

    /* ═══════════════ Danh sach dich vu ═══════════════ */

    @Test
    @DisplayName("P3.1 getActiveServices map đủ id, tên, khoa, giá và trạng thái")
    void getActiveServices_mapsFields() {
        DentalService s = dentalService(7, "Tẩy trắng răng");
        s.setPrice(new BigDecimal("500000"));
        s.setDurationMinutes(45);
        when(dentalServiceRepository.findAllActiveServices()).thenReturn(List.of(s));

        var result = service.getActiveServices();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getServiceId()).isEqualTo(7);
        assertThat(result.get(0).getServiceName()).isEqualTo("Tẩy trắng răng");
        assertThat(result.get(0).getDepartmentName()).isEqualTo("Nha tong quat");
        assertThat(result.get(0).getPrice()).isEqualByComparingTo("500000");
        assertThat(result.get(0).isActive()).isTrue();
    }

    /* ═══════════════ Bac si con lich ═══════════════ */

    @Test
    @DisplayName("P3.2 getAvailableDoctors ngày quá khứ thì từ chối")
    void getAvailableDoctors_pastDate_rejected() {
        LocalDate yesterday = LocalDate.now().minusDays(1);
        assertThatThrownBy(() -> service.getAvailableDoctors(1, yesterday))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P3.3 getAvailableDoctors gom khung theo bác sĩ, đếm khung và sắp theo tên")
    void getAvailableDoctors_groupsByDoctorAndSortsByName() {
        LocalDate day = LocalDate.now().plusDays(2);
        DentalService svc = dentalService(1, "Khám tổng quát");
        Staff an = staff("staff-001", "Nguyễn An");
        an.setDepartment(svc.getDepartment());
        an.setDegree(2);
        an.setExperienceYears(10);
        Staff minh = staff("staff-002", "Trần Minh");

        when(doctorScheduleRepository.findAvailableSchedulesByServiceAndDate(1, day)).thenReturn(List.of(
                slot("s1", an, svc, day, LocalTime.of(8, 0)),
                slot("s2", an, svc, day, LocalTime.of(9, 0)),
                slot("s3", minh, svc, day, LocalTime.of(8, 0))));

        var result = service.getAvailableDoctors(1, day);

        assertThat(result).hasSize(2);
        assertThat(result.get(0).getFullName()).isEqualTo("Nguyễn An");
        assertThat(result.get(0).getAvailableSlotCount()).isEqualTo(2L);
        assertThat(result.get(0).getDepartmentName()).isEqualTo("Nha tong quat");
        assertThat(result.get(0).getExperienceYears()).isEqualTo(10);
        assertThat(result.get(1).getFullName()).isEqualTo("Trần Minh");
        assertThat(result.get(1).getAvailableSlotCount()).isEqualTo(1L);
        // Bác sĩ chưa có khoa thì tên khoa là null, không NPE
        assertThat(result.get(1).getDepartmentName()).isNull();
    }

    /* ═══════════════ Khung gio con cho ═══════════════ */

    @Test
    @DisplayName("P3.4 getAvailableSlots ngày quá khứ thì từ chối")
    void getAvailableSlots_pastDate_rejected() {
        LocalDate yesterday = LocalDate.now().minusDays(1);
        assertThatThrownBy(() -> service.getAvailableSlots(1, yesterday, "staff-001"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P3.5 getAvailableSlots tính số chỗ còn lại, lấy tên phòng và tên dịch vụ")
    void getAvailableSlots_mapsRemainingRoomAndService() {
        LocalDate day = LocalDate.now().plusDays(2);
        DoctorSchedule ds = slot("s1", staff("staff-001", "Nguyễn An"),
                dentalService(1, "Khám tổng quát"), day, LocalTime.of(8, 0));
        ds.setCurrentSlots(3);
        Room room = new Room();
        room.setRoomName("Phòng 2");
        ds.setRoom(room);
        when(doctorScheduleRepository.findAvailableSlots(1, day, "staff-001")).thenReturn(List.of(ds));

        var result = service.getAvailableSlots(1, day, "staff-001");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getDoctorScheduleId()).isEqualTo("s1");
        assertThat(result.get(0).getDoctorStaffId()).isEqualTo("staff-001");
        assertThat(result.get(0).getRemainingSlots()).isEqualTo(2);
        assertThat(result.get(0).getRoomName()).isEqualTo("Phòng 2");
        assertThat(result.get(0).getServiceName()).isEqualTo("Khám tổng quát");
    }

    /* ═══════════════ Tom tat lich theo khoang ngay ═══════════════ */

    @Test
    @DisplayName("P3.6 getAvailabilitySummary thiếu ngày kết thúc thì từ chối")
    void getAvailabilitySummary_missingToDate_rejected() {
        assertThatThrownBy(() -> service.getAvailabilitySummary(1, null, null, null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P3.7 getAvailabilitySummary ngày kết thúc trước ngày bắt đầu thì từ chối")
    void getAvailabilitySummary_toBeforeFrom_rejected() {
        LocalDate today = LocalDate.now(CLINIC);
        assertThatThrownBy(() -> service.getAvailabilitySummary(1, today.plusDays(3), today.plusDays(1), null))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P3.8 getAvailabilitySummary bỏ khung đã qua giờ, gom theo ngày và đếm bác sĩ")
    void getAvailabilitySummary_groupsByDayAndSkipsStartedSlots() {
        LocalDate today = LocalDate.now(CLINIC);
        LocalDate d1 = today.plusDays(1);
        LocalDate d2 = today.plusDays(2);
        Staff an = staff("staff-001", "Nguyễn An");
        Staff minh = staff("staff-002", "Trần Minh");
        DentalService svc = dentalService(1, "Khám tổng quát");

        // Khung của hôm nay lúc 00:00 đã qua, phải bị bỏ
        DoctorSchedule started = slot("past", an, svc, today, LocalTime.MIDNIGHT);
        when(doctorScheduleRepository.findAvailableSlotsInRange(eq(1), any(), any(), any()))
                .thenReturn(List.of(
                        started,
                        slot("d1a", an, svc, d1, LocalTime.of(8, 0)),
                        slot("d1b", minh, svc, d1, LocalTime.of(9, 0)),
                        slot("d2a", an, svc, d2, LocalTime.of(10, 0))));
        when(doctorScheduleRepository.findLastOpenDate(eq(1), any())).thenReturn(d2);

        var result = service.getAvailabilitySummary(1, today, today.plusDays(5), null);

        assertThat(result.getFromDate()).isEqualTo(today);
        assertThat(result.getToDate()).isEqualTo(today.plusDays(5));
        assertThat(result.getEarliestDate()).isEqualTo(d1);
        assertThat(result.getEarliestTime()).isEqualTo(LocalTime.of(8, 0));
        assertThat(result.getLastOpenDate()).isEqualTo(d2);
        assertThat(result.getDays()).hasSize(2);
        assertThat(result.getDays().get(0).getWorkDate()).isEqualTo(d1);
        assertThat(result.getDays().get(0).getSlotCount()).isEqualTo(2);
        assertThat(result.getDays().get(0).getDoctorCount()).isEqualTo(2);
        assertThat(result.getDays().get(0).getEarliestTime()).isEqualTo(LocalTime.of(8, 0));
        assertThat(result.getDays().get(1).getWorkDate()).isEqualTo(d2);
        assertThat(result.getDays().get(1).getSlotCount()).isEqualTo(1);
        assertThat(result.getDays().get(1).getDoctorCount()).isEqualTo(1);
    }

    @Test
    @DisplayName("P3.9 getAvailabilitySummary ngày bắt đầu quá khứ được đưa về hôm nay")
    void getAvailabilitySummary_pastFromDate_clampedToToday() {
        LocalDate today = LocalDate.now(CLINIC);
        when(doctorScheduleRepository.findAvailableSlotsInRange(eq(1), eq(today), eq(today.plusDays(1)), any()))
                .thenReturn(List.of());

        var result = service.getAvailabilitySummary(1, today.minusDays(3), today.plusDays(1), null);

        assertThat(result.getFromDate()).isEqualTo(today);
        assertThat(result.getDays()).isEmpty();
        assertThat(result.getEarliestDate()).isNull();
    }

    @Test
    @DisplayName("P3.10 getAvailabilitySummary khoảng dài hơn giới hạn thì cắt về đúng số ngày cấu hình")
    void getAvailabilitySummary_longRange_clampedToMaxDays() {
        ReflectionTestUtils.setField(service, "availabilityMaxDays", 3);
        LocalDate today = LocalDate.now(CLINIC);
        // from = today, max = 3 ngày nên to = today + 2
        when(doctorScheduleRepository.findAvailableSlotsInRange(eq(1), eq(today), eq(today.plusDays(2)), any()))
                .thenReturn(List.of());

        var result = service.getAvailabilitySummary(1, today, today.plusDays(30), null);

        assertThat(result.getToDate()).isEqualTo(today.plusDays(2));
    }

    /* ═══════════════ Lich ranh cua mot bac si (trang public) ═══════════════ */

    @Test
    @DisplayName("P3.11 getDoctorUpcomingSlots thiếu mã bác sĩ thì từ chối")
    void getDoctorUpcomingSlots_blankDoctor_rejected() {
        assertThatThrownBy(() -> service.getDoctorUpcomingSlots("  ", 7))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P3.12 getDoctorUpcomingSlots số ngày vượt cấu hình thì cắt còn 14 ngày")
    void getDoctorUpcomingSlots_daysOverMax_clampedTo14() {
        LocalDate today = LocalDate.now(CLINIC);
        Staff an = staff("staff-001", "Nguyễn An");
        DoctorSchedule ds = slot("s1", an, dentalService(1, "Khám"), today.plusDays(1), LocalTime.of(8, 0));
        ds.setCurrentSlots(1);
        // Chỉ khớp đúng khi khoảng là today..today+13
        when(doctorScheduleRepository.findAvailableSlotsByDoctorInRange("staff-001", today, today.plusDays(13)))
                .thenReturn(List.of(ds));

        var result = service.getDoctorUpcomingSlots("staff-001", 100);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getDoctorScheduleId()).isEqualTo("s1");
        assertThat(result.get(0).getServiceId()).isEqualTo(1);
        assertThat(result.get(0).getServiceName()).isEqualTo("Khám");
        assertThat(result.get(0).getRemainingSlots()).isEqualTo(4);
    }

    @Test
    @DisplayName("P3.13 getDoctorUpcomingSlots số ngày bằng 0 thì dùng tối thiểu 1 ngày")
    void getDoctorUpcomingSlots_zeroDays_usesOneDay() {
        LocalDate today = LocalDate.now(CLINIC);
        when(doctorScheduleRepository.findAvailableSlotsByDoctorInRange("staff-001", today, today))
                .thenReturn(List.of());

        var result = service.getDoctorUpcomingSlots("staff-001", 0);

        assertThat(result).isEmpty();
        verify(doctorScheduleRepository).findAvailableSlotsByDoctorInRange("staff-001", today, today);
    }

    /* ═══════════════ Dat lich theo bac si phu trach / tu van ═══════════════ */

    @Test
    @DisplayName("P4.1 createBooking tư vấn không chọn khung thì tự gán khung đầu tiên còn lại trong ngày")
    void createBooking_consultationAutoAssign_picksFirstOpenSlot() {
        LocalDate day = LocalDate.now(CLINIC).plusDays(1);
        Staff an = staff("staff-001", "Nguyễn An");
        DentalService svc = dentalService(1, "Tư vấn");
        DoctorSchedule first = slot("consult-1", an, svc, day, LocalTime.of(8, 0));
        DoctorSchedule second = slot("consult-2", an, svc, day, LocalTime.of(9, 0));

        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(profile));
        when(bookingRepository.countActiveBookingByProfile(eq("profile-001"), any())).thenReturn(0L);
        when(doctorScheduleRepository.findConsultationSlotsForAutoAssign(day)).thenReturn(List.of(first, second));
        when(doctorScheduleRepository.findByIdWithLock("consult-1")).thenReturn(Optional.of(first));
        when(bookingRepository.countReservationsByScheduleId("consult-1")).thenReturn(0L);

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        req.setBookingType(0);
        req.setWorkDate(day.toString());

        service.createBooking(req, ACCOUNT_ID, null);

        ArgumentCaptor<Booking> saved = ArgumentCaptor.forClass(Booking.class);
        verify(bookingRepository).save(saved.capture());
        assertThat(saved.getValue().getDoctorSchedule()).isSameAs(first);
        assertThat(saved.getValue().getBookingType()).isEqualTo(0);
        assertThat(saved.getValue().getBookingStatus()).isEqualTo(1);
    }

    @Test
    @DisplayName("P4.2 createBooking tư vấn mà ngày không còn khung nào thì báo NotFound")
    void createBooking_consultationNoSlot_notFound() {
        LocalDate day = LocalDate.now(CLINIC).plusDays(1);
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(profile));
        when(bookingRepository.countActiveBookingByProfile(eq("profile-001"), any())).thenReturn(0L);
        when(doctorScheduleRepository.findConsultationSlotsForAutoAssign(day)).thenReturn(List.of());

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        req.setBookingType(0);
        req.setWorkDate(day.toString());

        assertThatThrownBy(() -> service.createBooking(req, ACCOUNT_ID, null))
                .isInstanceOf(NotFoundException.class);
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("P4.3 createBooking đặt đúng khung đã chọn: tạo BOOKED, tăng số chỗ, thông báo gọi bác sĩ kèm 'BS.'")
    void createBooking_chosenSlot_createsBookedAndNotifiesWithDoctorTitle() {
        LocalDate day = LocalDate.now(CLINIC).plusDays(1);
        DoctorSchedule open = slot("sched-1", staff("staff-001", "Nguyễn An"),
                dentalService(1, "Khám tổng quát"), day, LocalTime.of(8, 0));
        open.setCurrentSlots(2);

        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(profile));
        when(bookingRepository.countActiveBookingByProfile(eq("profile-001"), any())).thenReturn(0L);
        when(doctorScheduleRepository.findByIdWithLock("sched-1")).thenReturn(Optional.of(open));
        when(bookingRepository.countReservationsByScheduleId("sched-1")).thenReturn(0L);
        when(codeGenerator.nextBookingCode()).thenReturn("AND-0001");

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        req.setBookingType(1);
        req.setDoctorScheduleId("sched-1");

        var resp = service.createBooking(req, ACCOUNT_ID, null);

        assertThat(resp.getBookingStatus()).isEqualTo(1);
        assertThat(resp.getBookingCode()).isEqualTo("AND-0001");
        assertThat(open.getCurrentSlots()).isEqualTo(3);
        verify(doctorScheduleRepository).save(open);
        verify(bookingStatusHistoryRepository).save(any(BookingStatusHistory.class));

        ArgumentCaptor<Notification> note = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository).save(note.capture());
        assertThat(note.getValue().getContent()).contains("BS. Nguyễn An");
    }

    @Test
    @DisplayName("P4.4 createBooking khung đã đủ chỗ đúng lúc thêm (current_slots chạm max) thì khung chuyển FULL")
    void createBooking_lastSeat_marksScheduleFull() {
        LocalDate day = LocalDate.now(CLINIC).plusDays(1);
        DoctorSchedule open = slot("sched-1", staff("staff-001", "Nguyễn An"),
                dentalService(1, "Khám"), day, LocalTime.of(8, 0));
        open.setCurrentSlots(4); // max là 5, đặt thêm 1 là đầy

        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(profile));
        when(bookingRepository.countActiveBookingByProfile(eq("profile-001"), any())).thenReturn(0L);
        when(doctorScheduleRepository.findByIdWithLock("sched-1")).thenReturn(Optional.of(open));
        when(bookingRepository.countReservationsByScheduleId("sched-1")).thenReturn(4L);

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        req.setBookingType(1);
        req.setDoctorScheduleId("sched-1");

        service.createBooking(req, ACCOUNT_ID, null);

        assertThat(open.getCurrentSlots()).isEqualTo(5);
        assertThat(open.getStatus()).isEqualTo(1);
    }

    @Test
    @DisplayName("P4.5 createBooking khung không thuộc dịch vụ đã chọn thì từ chối")
    void createBooking_slotOfOtherService_rejected() {
        LocalDate day = LocalDate.now(CLINIC).plusDays(1);
        DoctorSchedule open = slot("sched-1", staff("staff-001", "Nguyễn An"),
                dentalService(1, "Khám"), day, LocalTime.of(8, 0));

        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));
        when(patientProfileRepository.findById("profile-001")).thenReturn(Optional.of(profile));
        when(bookingRepository.countActiveBookingByProfile(eq("profile-001"), any())).thenReturn(0L);
        when(doctorScheduleRepository.findByIdWithLock("sched-1")).thenReturn(Optional.of(open));

        CreateBookingRequest req = new CreateBookingRequest();
        req.setPatientProfileId("profile-001");
        req.setBookingType(1);
        req.setDoctorScheduleId("sched-1");
        req.setServiceId(99); // khác serviceId 1 của khung

        assertThatThrownBy(() -> service.createBooking(req, ACCOUNT_ID, null))
                .isInstanceOf(BadRequestException.class);
        verify(bookingRepository, never()).save(any());
    }

    /* ═══════════════ Lich dang duoc dời ═══════════════ */

    @Test
    @DisplayName("P5.1 getRescheduleSlots booking không tồn tại thì báo NotFound")
    void getRescheduleSlots_bookingMissing_notFound() {
        when(bookingRepository.findById("b-1")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getRescheduleSlots("b-1", ACCOUNT_ID, LocalDate.now()))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    @DisplayName("P5.2 getRescheduleSlots booking của người khác thì từ chối quyền")
    void getRescheduleSlots_notOwner_denied() {
        Booking b = booking("b-1", 8, null);
        b.setSuggestedDate(LocalDate.now().plusDays(3));
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(b));

        assertThatThrownBy(() -> service.getRescheduleSlots("b-1", "acc-999", LocalDate.now().plusDays(3)))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    @DisplayName("P5.3 getRescheduleSlots booking chưa có ngày gợi ý thì từ chối")
    void getRescheduleSlots_noSuggestedDate_rejected() {
        Booking b = booking("b-1", 8, null);
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(b));

        assertThatThrownBy(() -> service.getRescheduleSlots("b-1", ACCOUNT_ID, LocalDate.now()))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P5.4 getRescheduleSlots ngày chọn lệch quá 7 ngày so với ngày gợi ý thì từ chối")
    void getRescheduleSlots_outsideWindow_rejected() {
        LocalDate suggested = LocalDate.now().plusDays(10);
        Booking b = booking("b-1", 8, null);
        b.setSuggestedDate(suggested);
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(b));

        assertThatThrownBy(() -> service.getRescheduleSlots("b-1", ACCOUNT_ID, suggested.plusDays(8)))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P5.5 getRescheduleSlots booking đã có khung thì lấy slot của đúng bác sĩ hiện tại")
    void getRescheduleSlots_withSlot_usesCurrentDoctor() {
        LocalDate suggested = LocalDate.now().plusDays(10);
        DoctorSchedule current = slot("cur", staff("staff-001", "Nguyễn An"),
                dentalService(1, "Khám"), suggested, LocalTime.of(8, 0));
        Booking b = booking("b-1", 1, current);
        b.setSuggestedDate(suggested);
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(b));

        LocalDate target = suggested.plusDays(2);
        DoctorSchedule open = slot("new", current.getDoctor(), dentalService(1, "Khám"), target, LocalTime.of(9, 0));
        when(doctorScheduleRepository.findRescheduleAvailableSlots("staff-001", target)).thenReturn(List.of(open));

        var result = service.getRescheduleSlots("b-1", ACCOUNT_ID, target);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getDoctorScheduleId()).isEqualTo("new");
        assertThat(result.get(0).getRemainingSlots()).isEqualTo(5);
    }

    @Test
    @DisplayName("P5.6 getRescheduleSlots booking chưa có khung thì lấy bác sĩ từ kế hoạch điều trị")
    void getRescheduleSlots_noSchedule_usesPlanDoctor() {
        LocalDate suggested = LocalDate.now().plusDays(10);
        Booking b = booking("b-1", 8, null);
        b.setSuggestedDate(suggested);
        TreatmentPlan plan = mock(TreatmentPlan.class);
        when(plan.getDoctor()).thenReturn(staff("staff-009", "Lê Hoa"));
        b.setTreatmentPlan(plan);
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(b));

        LocalDate target = suggested.plusDays(1);
        when(doctorScheduleRepository.findRescheduleAvailableSlots("staff-009", target)).thenReturn(List.of());

        var result = service.getRescheduleSlots("b-1", ACCOUNT_ID, target);

        assertThat(result).isEmpty();
        verify(doctorScheduleRepository).findRescheduleAvailableSlots("staff-009", target);
    }

    @Test
    @DisplayName("P5.7 getRescheduleSlots không có khung và không có kế hoạch điều trị thì báo không có bác sĩ")
    void getRescheduleSlots_noSchedulePlan_rejected() {
        LocalDate suggested = LocalDate.now().plusDays(10);
        Booking b = booking("b-1", 8, null);
        b.setSuggestedDate(suggested);
        when(bookingRepository.findById("b-1")).thenReturn(Optional.of(b));

        assertThatThrownBy(() -> service.getRescheduleSlots("b-1", ACCOUNT_ID, suggested))
                .isInstanceOf(BadRequestException.class);
    }

    /* ═══════════════ Doi lich (rescheduleBooking) ═══════════════ */

    @Test
    @DisplayName("P6.1 rescheduleBooking của người khác thì từ chối quyền")
    void rescheduleBooking_notOwner_denied() {
        LocalDate suggested = LocalDate.now().plusDays(5);
        Booking b = booking("b-1", 1, slot("old", staff("staff-001", "Nguyễn An"),
                dentalService(1, "Khám"), suggested, LocalTime.of(8, 0)));
        b.setSuggestedDate(suggested);
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));

        assertThatThrownBy(() -> service.rescheduleBooking("b-1", "acc-999", reschedule("new")))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    @DisplayName("P6.2 rescheduleBooking khi booking đã khám (3) thì từ chối")
    void rescheduleBooking_wrongStatus_rejected() {
        LocalDate suggested = LocalDate.now().plusDays(5);
        Booking b = booking("b-1", 3, slot("old", staff("staff-001", "Nguyễn An"),
                dentalService(1, "Khám"), suggested, LocalTime.of(8, 0)));
        b.setSuggestedDate(suggested);
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));

        assertThatThrownBy(() -> service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule("new")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P6.3 rescheduleBooking booking không có ngày gợi ý thì từ chối")
    void rescheduleBooking_noSuggestedDate_rejected() {
        Booking b = booking("b-1", 1, slot("old", staff("staff-001", "Nguyễn An"),
                dentalService(1, "Khám"), LocalDate.now().plusDays(5), LocalTime.of(8, 0)));
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));

        assertThatThrownBy(() -> service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule("new")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P6.4 rescheduleBooking chọn đúng khung hiện tại thì từ chối")
    void rescheduleBooking_sameSlot_rejected() {
        LocalDate suggested = LocalDate.now().plusDays(5);
        Booking b = booking("b-1", 1, slot("old", staff("staff-001", "Nguyễn An"),
                dentalService(1, "Khám"), suggested, LocalTime.of(8, 0)));
        b.setSuggestedDate(suggested);
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));

        assertThatThrownBy(() -> service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule("old")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P6.5 rescheduleBooking sang khung trống: chuyển số chỗ hai khung, gán khung mới, gửi thông báo")
    void rescheduleBooking_moveToOpenSlot_swapsCountersAndNotifies() {
        LocalDate suggested = LocalDate.now().plusDays(5);
        Staff an = staff("staff-001", "Nguyễn An");
        DentalService svc = dentalService(1, "Khám");
        DoctorSchedule oldSlot = slot("old", an, svc, suggested, LocalTime.of(8, 0));
        oldSlot.setCurrentSlots(2);
        DoctorSchedule newSlot = slot("new", an, svc, suggested.plusDays(1), LocalTime.of(9, 0));
        newSlot.setCurrentSlots(0);

        Booking b = booking("b-1", 1, oldSlot);
        b.setSuggestedDate(suggested);
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));
        when(doctorScheduleRepository.findByIdWithLock("old")).thenReturn(Optional.of(oldSlot));
        when(doctorScheduleRepository.findByIdWithLock("new")).thenReturn(Optional.of(newSlot));
        when(bookingRepository.countReservationsByScheduleId("new")).thenReturn(0L);
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));

        var resp = service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule("new"));

        assertThat(oldSlot.getCurrentSlots()).isEqualTo(1);
        assertThat(newSlot.getCurrentSlots()).isEqualTo(1);
        assertThat(b.getDoctorSchedule()).isSameAs(newSlot);
        assertThat(resp.getBookingCode()).isEqualTo("AND-b-1");
        verify(notificationRepository).save(any(Notification.class));
        verify(bookingSsePublisher).publishArrivalsChanged("b-1", 1, "staff-001", "staff-001");
    }

    @Test
    @DisplayName("P6.6 rescheduleBooking khung mới đã đầy thì báo xung đột")
    void rescheduleBooking_fullNewSlot_conflict() {
        LocalDate suggested = LocalDate.now().plusDays(5);
        Staff an = staff("staff-001", "Nguyễn An");
        DentalService svc = dentalService(1, "Khám");
        DoctorSchedule oldSlot = slot("old", an, svc, suggested, LocalTime.of(8, 0));
        DoctorSchedule newSlot = slot("new", an, svc, suggested, LocalTime.of(9, 0));
        Booking b = booking("b-1", 1, oldSlot);
        b.setSuggestedDate(suggested);
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));
        when(doctorScheduleRepository.findByIdWithLock("old")).thenReturn(Optional.of(oldSlot));
        when(doctorScheduleRepository.findByIdWithLock("new")).thenReturn(Optional.of(newSlot));
        when(bookingRepository.countReservationsByScheduleId("new")).thenReturn(5L);

        assertThatThrownBy(() -> service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule("new")))
                .isInstanceOf(ConflictException.class);
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("P6.7 rescheduleBooking khung mới chưa được duyệt thì từ chối")
    void rescheduleBooking_unapprovedNewSlot_rejected() {
        LocalDate suggested = LocalDate.now().plusDays(5);
        Staff an = staff("staff-001", "Nguyễn An");
        DentalService svc = dentalService(1, "Khám");
        DoctorSchedule oldSlot = slot("old", an, svc, suggested, LocalTime.of(8, 0));
        DoctorSchedule newSlot = slot("new", an, svc, suggested, LocalTime.of(9, 0));
        newSlot.setConfirmStatus(1);
        Booking b = booking("b-1", 1, oldSlot);
        b.setSuggestedDate(suggested);
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));
        when(doctorScheduleRepository.findByIdWithLock("old")).thenReturn(Optional.of(oldSlot));
        when(doctorScheduleRepository.findByIdWithLock("new")).thenReturn(Optional.of(newSlot));
        when(bookingRepository.countReservationsByScheduleId("new")).thenReturn(0L);

        assertThatThrownBy(() -> service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule("new")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P6.8 rescheduleBooking ngày khung mới lệch quá 7 ngày so với ngày gợi ý thì từ chối")
    void rescheduleBooking_newDateOutsideWindow_rejected() {
        LocalDate suggested = LocalDate.now().plusDays(5);
        Staff an = staff("staff-001", "Nguyễn An");
        DentalService svc = dentalService(1, "Khám");
        DoctorSchedule oldSlot = slot("old", an, svc, suggested, LocalTime.of(8, 0));
        DoctorSchedule newSlot = slot("new", an, svc, suggested.plusDays(8), LocalTime.of(9, 0));
        Booking b = booking("b-1", 1, oldSlot);
        b.setSuggestedDate(suggested);
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));
        when(doctorScheduleRepository.findByIdWithLock("old")).thenReturn(Optional.of(oldSlot));
        when(doctorScheduleRepository.findByIdWithLock("new")).thenReturn(Optional.of(newSlot));

        assertThatThrownBy(() -> service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule("new")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P6.9 rescheduleBooking khi booking chưa có khung thì chuyển sang gán khung lần đầu và chuyển BOOKED")
    void rescheduleBooking_noCurrentSlot_assignsFirstSlot() {
        LocalDate suggested = LocalDate.now().plusDays(5);
        Staff an = staff("staff-001", "Nguyễn An");
        DoctorSchedule open = slot("new", an, dentalService(1, "Khám"), suggested, LocalTime.of(9, 0));
        Booking b = booking("b-1", 8, null);
        b.setSuggestedDate(suggested);
        TreatmentPlan plan = mock(TreatmentPlan.class);
        when(plan.getDoctor()).thenReturn(an);
        b.setTreatmentPlan(plan);

        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));
        when(doctorScheduleRepository.findByIdWithLock("new")).thenReturn(Optional.of(open));
        when(bookingRepository.countReservationsByScheduleId("new")).thenReturn(0L);
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account));

        service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule("new"));

        assertThat(b.getDoctorSchedule()).isSameAs(open);
        assertThat(b.getBookingStatus()).isEqualTo(1);
        assertThat(open.getCurrentSlots()).isEqualTo(1);
        verify(bookingStatusHistoryRepository).save(any(BookingStatusHistory.class));
        verify(notificationRepository).save(any(Notification.class));
    }

    @Test
    @DisplayName("P6.10 gán khung lần đầu không có mã khung thì yêu cầu chọn khung")
    void rescheduleBooking_noCurrentSlot_blankSlotId_rejected() {
        Booking b = booking("b-1", 8, null);
        b.setSuggestedDate(LocalDate.now().plusDays(5));
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));

        assertThatThrownBy(() -> service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule(" ")))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("P6.11 gán khung lần đầu chọn khung của bác sĩ khác bác sĩ phụ trách thì từ chối")
    void rescheduleBooking_noCurrentSlot_otherDoctor_rejected() {
        LocalDate suggested = LocalDate.now().plusDays(5);
        Booking b = booking("b-1", 8, null);
        b.setSuggestedDate(suggested);
        TreatmentPlan plan = mock(TreatmentPlan.class);
        when(plan.getDoctor()).thenReturn(staff("staff-001", "Nguyễn An"));
        b.setTreatmentPlan(plan);
        DoctorSchedule wrongDoctor = slot("new", staff("staff-002", "Trần Minh"),
                dentalService(1, "Khám"), suggested, LocalTime.of(9, 0));
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));
        when(doctorScheduleRepository.findByIdWithLock("new")).thenReturn(Optional.of(wrongDoctor));

        assertThatThrownBy(() -> service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule("new")))
                .isInstanceOf(BadRequestException.class);
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("P6.12 gán khung lần đầu khung đã qua giờ thì từ chối")
    void rescheduleBooking_noCurrentSlot_startedSlot_rejected() {
        LocalDate today = LocalDate.now(CLINIC);
        Staff an = staff("staff-001", "Nguyễn An");
        // Ngày gợi ý là hôm nay, khung lúc 00:00 đã qua
        Booking b = booking("b-1", 8, null);
        b.setSuggestedDate(today);
        TreatmentPlan plan = mock(TreatmentPlan.class);
        when(plan.getDoctor()).thenReturn(an);
        b.setTreatmentPlan(plan);
        DoctorSchedule started = slot("new", an, dentalService(1, "Khám"), today, LocalTime.MIDNIGHT);
        when(bookingRepository.findByIdWithLock("b-1")).thenReturn(Optional.of(b));
        when(doctorScheduleRepository.findByIdWithLock("new")).thenReturn(Optional.of(started));
        when(bookingRepository.countReservationsByScheduleId("new")).thenReturn(0L);

        assertThatThrownBy(() -> service.rescheduleBooking("b-1", ACCOUNT_ID, reschedule("new")))
                .isInstanceOf(BadRequestException.class);
    }
}
