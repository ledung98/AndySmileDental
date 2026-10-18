package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

// Spring Boot 4.x bỏ @DataJpaTest — dùng @SpringBootTest + @Transactional để rollback sau mỗi test
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
@Transactional
class DoctorScheduleRepositoryTest {

    // Testcontainers tự spin up PostgreSQL 16 — đúng DB production đang dùng
    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    @Autowired DoctorScheduleRepository scheduleRepository;
    @Autowired StaffRepository staffRepository;
    @Autowired DentalServiceRepository serviceRepository;
    @Autowired DepartmentRepository departmentRepository;

    private Staff doctor;
    private DentalService service;
    private LocalDate workDate;

    @BeforeEach
    void setUp() {
        // Tạo khoa
        Department dept = new Department();
        dept.setDepartmentName("Nha khoa tong quat");
        dept.setActive(true);
        dept.setDeleted(false);
        departmentRepository.save(dept);

        // Tạo bác sĩ
        doctor = Staff.builder()
                .staffId(UUID.randomUUID().toString())
                .staffType(1)
                .fullName("BS Nguyen Van A")
                .phoneNumber("0901234567")
                .gender(0)
                .active(true)
                .deleted(false)
                .headOfDepartment(false)
                .department(dept)
                .build();
        staffRepository.save(doctor);

        // Tạo dịch vụ
        service = DentalService.builder()
                .department(dept)
                .serviceName("Kham rang tong quat")
                .serviceType(0)
                .price(BigDecimal.valueOf(200_000))
                .durationMinutes(30)
                .active(true)
                .deleted(false)
                .build();
        serviceRepository.save(service);

        workDate = LocalDate.now().plusDays(1);
    }

    // Helper: tạo và lưu 1 slot
    private DoctorSchedule saveSlot(LocalTime start, LocalTime end, int confirmStatus,
                                    int status, int currentSlots, int maxSlots) {
        DoctorSchedule slot = DoctorSchedule.builder()
                .doctorScheduleId(UUID.randomUUID().toString())
                .doctor(doctor)
                .service(service)
                .workDate(workDate)
                .startTime(start)
                .endTime(end)
                .confirmStatus(confirmStatus)
                .status(status)
                .currentSlots(currentSlots)
                .maxSlots(maxSlots)
                .active(true)
                .build();
        return scheduleRepository.save(slot);
    }

    /* B1 — countOverlap */

    @Test
    @DisplayName("B1.1 — Hai slot overlap thật (giao nhau) → count > 0")
    void countOverlap_realOverlap_returnsPositive() {
        saveSlot(LocalTime.of(8, 0), LocalTime.of(10, 0), 2, 0, 0, 5);

        long count = scheduleRepository.countOverlap(
                doctor.getStaffId(), workDate,
                LocalTime.of(9, 0), LocalTime.of(11, 0),
                null);

        assertThat(count).isGreaterThan(0);
    }

    @Test
    @DisplayName("B1.2 — Hai slot kề nhau (end = start) → count = 0, không phải overlap")
    void countOverlap_adjacentSlots_returnsZero() {
        saveSlot(LocalTime.of(8, 0), LocalTime.of(10, 0), 2, 0, 0, 5);

        long count = scheduleRepository.countOverlap(
                doctor.getStaffId(), workDate,
                LocalTime.of(10, 0), LocalTime.of(12, 0),
                null);

        assertThat(count).isEqualTo(0);
    }

    @Test
    @DisplayName("B1.3 — Overlap nhưng truyền excludeId chính slot đó → count = 0 (dùng khi update)")
    void countOverlap_excludeSelf_returnsZero() {
        DoctorSchedule existing = saveSlot(LocalTime.of(8, 0), LocalTime.of(10, 0), 2, 0, 0, 5);

        long count = scheduleRepository.countOverlap(
                doctor.getStaffId(), workDate,
                LocalTime.of(8, 0), LocalTime.of(10, 0),
                existing.getDoctorScheduleId());

        assertThat(count).isEqualTo(0);
    }

    @Test
    @DisplayName("B1.4 — Slot của bác sĩ khác cùng khung giờ → count = 0 (không ảnh hưởng)")
    void countOverlap_differentDoctor_returnsZero() {
        saveSlot(LocalTime.of(8, 0), LocalTime.of(10, 0), 2, 0, 0, 5);

        long count = scheduleRepository.countOverlap(
                "doctor-OTHER", workDate,
                LocalTime.of(9, 0), LocalTime.of(11, 0),
                null);

        assertThat(count).isEqualTo(0);
    }

    /* B2 — findAvailableSlots */

    @Test
    @DisplayName("B2.1 — Slot đủ điều kiện → trả về trong danh sách")
    void findAvailableSlots_eligibleSlot_returned() {
        saveSlot(LocalTime.of(8, 0), LocalTime.of(10, 0), 2, 0, 0, 5);

        List<DoctorSchedule> result = scheduleRepository.findAvailableSlots(
                service.getServiceId(), workDate, null);

        assertThat(result).isNotEmpty();
    }

    @Test
    @DisplayName("B2.2 — Slot đã đầy (currentSlots = maxSlots) → không trả về")
    void findAvailableSlots_fullSlot_notReturned() {
        saveSlot(LocalTime.of(8, 0), LocalTime.of(10, 0), 2, 0, 5, 5);

        List<DoctorSchedule> result = scheduleRepository.findAvailableSlots(
                service.getServiceId(), workDate, null);

        assertThat(result).isEmpty();
    }

    @Test
    @DisplayName("B2.3 — Slot chưa được Admin duyệt (confirmStatus=0) → không trả về")
    void findAvailableSlots_notConfirmed_notReturned() {
        saveSlot(LocalTime.of(8, 0), LocalTime.of(10, 0), 0, 0, 0, 5);

        List<DoctorSchedule> result = scheduleRepository.findAvailableSlots(
                service.getServiceId(), workDate, null);

        assertThat(result).isEmpty();
    }

    @Test
    @DisplayName("B2.4 — Lọc theo doctorStaffId cụ thể → chỉ trả về slot của bác sĩ đó")
    void findAvailableSlots_filterByDoctor_correct() {
        saveSlot(LocalTime.of(8, 0), LocalTime.of(10, 0), 2, 0, 0, 5);

        List<DoctorSchedule> result = scheduleRepository.findAvailableSlots(
                service.getServiceId(), workDate, doctor.getStaffId());
        assertThat(result).hasSize(1);

        List<DoctorSchedule> empty = scheduleRepository.findAvailableSlots(
                service.getServiceId(), workDate, "doctor-WRONG");
        assertThat(empty).isEmpty();
    }
}
