package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

// Spring Boot 4.x bỏ @DataJpaTest — dùng @SpringBootTest + @Transactional để rollback sau mỗi test
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
@Transactional
class BookingRepositoryTest {

    // Testcontainers tự spin up PostgreSQL 16 — đúng DB production đang dùng
    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    @Autowired BookingRepository bookingRepository;
    @Autowired PatientRepository patientRepository;
    @Autowired PatientProfileRepository patientProfileRepository;
    @Autowired DoctorScheduleRepository scheduleRepository;
    @Autowired StaffRepository staffRepository;
    @Autowired DentalServiceRepository serviceRepository;
    @Autowired DepartmentRepository departmentRepository;

    // Dữ liệu nền dùng chung cho các test B3
    private PatientProfile profileA;
    private PatientProfile profileB;
    private DoctorSchedule schedule;

    // Entity có id gán sẵn nên save() đi qua merge() và trả về bản managed mới;
    // phải dùng lại bản trả về, nếu không Booking sẽ trỏ tới bản transient.
    @BeforeEach
    void setUp() {
        // Tạo khoa
        Department dept = new Department();
        dept.setDepartmentName("Nha khoa tong quat");
        dept.setActive(true);
        dept.setDeleted(false);
        dept = departmentRepository.save(dept);

        // Tạo bác sĩ
        Staff doctor = Staff.builder()
                .staffId(UUID.randomUUID().toString())
                .staffType(1)
                .fullName("BS Tran Thi B")
                .phoneNumber("0912345678")
                .gender(1)
                .active(true)
                .deleted(false)
                .headOfDepartment(false)
                .department(dept)
                .build();
        doctor = staffRepository.save(doctor);

        // Tạo dịch vụ
        DentalService service = DentalService.builder()
                .department(dept)
                .serviceName("Nho rang khon")
                .serviceType(0)
                .price(BigDecimal.valueOf(500_000))
                .durationMinutes(30)
                .active(true)
                .deleted(false)
                .build();
        service = serviceRepository.save(service);

        // Tạo slot lịch làm việc
        schedule = DoctorSchedule.builder()
                .doctorScheduleId(UUID.randomUUID().toString())
                .doctor(doctor)
                .service(service)
                .workDate(LocalDate.now().plusDays(1))
                .startTime(LocalTime.of(9, 0))
                .endTime(LocalTime.of(11, 0))
                .confirmStatus(2)
                .status(0)
                .currentSlots(1)
                .maxSlots(5)
                .active(true)
                .build();
        schedule = scheduleRepository.save(schedule);

        // Tạo bệnh nhân A — tên có chữ hoa mix
        Patient patientA = Patient.builder()
                .patientId(UUID.randomUUID().toString())
                .patientCode("BN-001")
                .fullName("Nguyen Van ALPHA")
                .phoneNumber("0911111111")
                .gender(0)
                .dateOfBirth(LocalDate.of(1990, 1, 1))
                .deleted(false)
                .build();
        patientA = patientRepository.save(patientA);

        profileA = PatientProfile.builder()
                .patientProfileId(UUID.randomUUID().toString())
                .patient(patientA)
                .relationshipType(0)
                .self(true)
                .defaultProfile(true)
                .deleted(false)
                .build();
        profileA = patientProfileRepository.save(profileA);

        // Tạo bệnh nhân B — tên khác, dùng để đảm bảo filter không trả nhầm
        Patient patientB = Patient.builder()
                .patientId(UUID.randomUUID().toString())
                .patientCode("BN-002")
                .fullName("Le Thi BETA")
                .phoneNumber("0922222222")
                .gender(1)
                .dateOfBirth(LocalDate.of(1995, 5, 20))
                .deleted(false)
                .build();
        patientB = patientRepository.save(patientB);

        profileB = PatientProfile.builder()
                .patientProfileId(UUID.randomUUID().toString())
                .patient(patientB)
                .relationshipType(0)
                .self(true)
                .defaultProfile(true)
                .deleted(false)
                .build();
        profileB = patientProfileRepository.save(profileB);
    }

    // Helper: tạo và lưu 1 booking với bookingCode và status tùy ý
    private Booking saveBooking(PatientProfile profile, String bookingCode, int status) {
        Booking booking = Booking.builder()
                .bookingId(UUID.randomUUID().toString())
                .patientProfile(profile)
                .doctorSchedule(schedule)
                .bookingCode(bookingCode)
                .bookingType(0)
                .bookingStatus(status)
                .paymentStatus(0)
                .bookedAt(LocalDateTime.now())
                .build();
        return bookingRepository.save(booking);
    }

    /* B3 — searchBookings */

    @Test
    @DisplayName("B3.1 — Tên bệnh nhân chữ hoa mix → ILIKE tìm được bất kể case")
    void searchBookings_patientNameMixedCase_found() {
        saveBooking(profileA, "AND-20260901-0001", 1);

        Page<Booking> result = bookingRepository.searchBookings(
                null, null, "alpha", null, PageRequest.of(0, 10));

        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.getContent().get(0).getBookingCode()).isEqualTo("AND-20260901-0001");
    }

    @Test
    @DisplayName("B3.2 — Từ khoá chữ hoa tìm tên chữ thường → ILIKE không phân biệt case")
    void searchBookings_uppercaseKeyword_found() {
        saveBooking(profileB, "AND-20260901-0002", 0);

        Page<Booking> result = bookingRepository.searchBookings(
                null, null, "BETA", null, PageRequest.of(0, 10));

        assertThat(result.getTotalElements()).isEqualTo(1);
    }

    @Test
    @DisplayName("B3.3 — Status = null → trả về tất cả booking không lọc trạng thái")
    void searchBookings_nullStatus_returnsAll() {
        saveBooking(profileA, "AND-20260901-0003", 0);
        saveBooking(profileB, "AND-20260901-0004", 1);

        Page<Booking> result = bookingRepository.searchBookings(
                null, null, null, null, PageRequest.of(0, 10));

        assertThat(result.getTotalElements()).isGreaterThanOrEqualTo(2);
    }

    @Test
    @DisplayName("B3.4 — Lọc theo status cụ thể → chỉ trả về booking đúng trạng thái")
    void searchBookings_filterByStatus_correctResult() {
        saveBooking(profileA, "AND-20260901-0005", 0);
        saveBooking(profileB, "AND-20260901-0006", 1);

        Page<Booking> result = bookingRepository.searchBookings(
                1, null, null, null, PageRequest.of(0, 10));

        assertThat(result.getContent())
                .allMatch(b -> b.getBookingStatus() == 1);
    }

    @Test
    @DisplayName("B3.5 — Tìm theo bookingCode một phần → ILIKE CONCAT trả về đúng")
    void searchBookings_partialBookingCode_found() {
        saveBooking(profileA, "AND-20260901-0007", 1);

        Page<Booking> result = bookingRepository.searchBookings(
                null, "20260901", null, null, PageRequest.of(0, 10));

        assertThat(result.getTotalElements()).isGreaterThanOrEqualTo(1);
    }

    @Test
    @DisplayName("B3.6 — Từ khoá không khớp tên bệnh nhân nào → trả về rỗng")
    void searchBookings_noMatchName_empty() {
        saveBooking(profileA, "AND-20260901-0008", 1);

        Page<Booking> result = bookingRepository.searchBookings(
                null, null, "Khong_Co_Ten_Nay_Trong_DB", null, PageRequest.of(0, 10));

        assertThat(result.getTotalElements()).isEqualTo(0);
    }

    @Test
    @DisplayName("B3.7 — Phân trang đúng: page 0 size 1 → chỉ trả 1 bản ghi, totalElements = 2")
    void searchBookings_pagination_correct() {
        saveBooking(profileA, "AND-20260901-0009", 1);
        saveBooking(profileB, "AND-20260901-0010", 1);

        Page<Booking> page0 = bookingRepository.searchBookings(
                1, null, null, null, PageRequest.of(0, 1));

        assertThat(page0.getTotalElements()).isEqualTo(2);
        assertThat(page0.getContent()).hasSize(1);
    }
}
