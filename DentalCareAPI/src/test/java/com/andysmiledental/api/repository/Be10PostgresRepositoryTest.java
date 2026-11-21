package com.andysmiledental.api.repository;

import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DentalService;
import com.andysmiledental.api.entity.Department;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Invoice;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.QueueCounter;
import com.andysmiledental.api.entity.QueueEntry;
import com.andysmiledental.api.entity.RecordEntry;
import com.andysmiledental.api.entity.Staff;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Chạy trên PostgreSQL test riêng đã áp dụng migration M1 đến M5, không dùng database vận hành. */
@SpringBootTest
@ActiveProfiles("test")
@EnabledIfEnvironmentVariable(named = "BE10_TEST_JDBC_URL", matches = ".+")
class Be10PostgresRepositoryTest {

    @Autowired EntityManager entityManager;
    @Autowired JdbcTemplate jdbcTemplate;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired BookingRepository bookingRepository;
    @Autowired QueueEntryRepository queueEntryRepository;
    @Autowired QueueCounterRepository queueCounterRepository;

    /** Chỉ kết nối database test có tên cố định; Hibernate chỉ kiểm tra schema đã migration. */
    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) {
        String url = System.getenv("BE10_TEST_JDBC_URL");
        if (url == null || !url.matches("jdbc:postgresql://[^/]+/andysmiledental_be10_test(?:\\?.*)?")) {
            throw new IllegalStateException("BE10_TEST_JDBC_URL phải trỏ tới andysmiledental_be10_test");
        }
        registry.add("spring.datasource.url", () -> url);
        registry.add("spring.datasource.username", () -> System.getenv("BE10_TEST_DB_USER"));
        registry.add("spring.datasource.password", () -> System.getenv("BE10_TEST_DB_PASSWORD"));
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    /** BookingRepository phải đặt khóa ghi trên đúng Booking; giao dịch khác không thể khóa NOWAIT. */
    @Test
    void bookingPessimisticLockBlocksAnotherTransaction() throws Exception {
        TransactionTemplate transactionTemplate = new TransactionTemplate(transactionManager);
        Fixture fixture = transactionTemplate.execute(status -> fixture());
        assertThat(fixture).isNotNull();
        CountDownLatch locked = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        try (var executor = Executors.newSingleThreadExecutor()) {
            var holder = executor.submit(() -> transactionTemplate.execute(status -> {
                bookingRepository.findByIdWithLock(fixture.booking().getBookingId()).orElseThrow();
                locked.countDown();
                try {
                    if (!release.await(5, TimeUnit.SECONDS)) {
                        throw new AssertionError("Hết thời gian chờ kiểm tra khóa Booking");
                    }
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    throw new AssertionError(e);
                }
                return null;
            }));
            assertThat(locked.await(5, TimeUnit.SECONDS)).isTrue();
            assertThatThrownBy(() -> transactionTemplate.execute(status -> {
                jdbcTemplate.queryForObject("SELECT booking_id FROM booking WHERE booking_id = ? FOR UPDATE NOWAIT",
                        String.class, fixture.booking().getBookingId());
                return null;
            })).hasRootCauseInstanceOf(org.postgresql.util.PSQLException.class);
            release.countDown();
            holder.get(5, TimeUnit.SECONDS);
        } finally {
            release.countDown();
            deleteFixture(fixture);
        }
    }

    /** Cùng bác sĩ và ngày chỉ tồn tại một QueueCounter, là điểm cấp số chung. */
    @Test
    @Transactional
    void queueCounterIsUniquePerDoctorAndDate() {
        Fixture f = fixture();
        QueueCounter first = counter(f, 1);
        entityManager.persist(first);
        entityManager.flush();
        assertThat(queueCounterRepository.findByDoctorAndDateWithLock(f.doctor().getStaffId(), f.date()))
                .get().extracting(QueueCounter::getLastNumber).isEqualTo(1);

        assertThatThrownBy(() -> {
            entityManager.persist(counter(f, 2));
            entityManager.flush();
        }).isInstanceOf(RuntimeException.class);
    }

    /** Hai Booking khác nhau không thể nhận cùng số Queue của một bác sĩ trong ngày. */
    @Test
    @Transactional
    void queueNumberIsUniquePerDoctorAndDate() {
        Fixture f = fixture();
        entityManager.persist(queueEntry(f, 1, QueueEntryStatus.WAITING));
        Booking secondBooking = Booking.builder().bookingId(id())
                .bookingCode("BE10" + id().substring(0, 12)).bookingType(0)
                .bookingStatus(2).paymentStatus(0).bookedAt(LocalDateTime.now())
                .patientProfile(f.profile()).doctorSchedule(f.schedule()).build();
        entityManager.persist(secondBooking);
        entityManager.flush();
        QueueEntry duplicateNumber = queueEntry(f, 1, QueueEntryStatus.WAITING);
        duplicateNumber.setBooking(secondBooking);

        assertThatThrownBy(() -> {
            entityManager.persist(duplicateNumber);
            entityManager.flush();
        }).isInstanceOf(RuntimeException.class);
    }

    /** Chỉ một QueueEntry WAITING hoặc IN_PROGRESS được phép hoạt động cho một Booking. */
    @Test
    @Transactional
    void partialUniqueActiveQueueEntryRejectsDuplicate() {
        Fixture f = fixture();
        entityManager.persist(queueEntry(f, 1, QueueEntryStatus.WAITING));
        entityManager.flush();

        assertThatThrownBy(() -> {
            entityManager.persist(queueEntry(f, 2, QueueEntryStatus.IN_PROGRESS));
            entityManager.flush();
        }).isInstanceOf(RuntimeException.class);
    }

    /** QueueEntry đã chuyển bác sĩ được giữ lịch sử và không chiếm suất active của Booking. */
    @Test
    @Transactional
    void transferredQueueEntryAllowsNewWaitingEntry() {
        Fixture f = fixture();
        entityManager.persist(queueEntry(f, 1, QueueEntryStatus.TRANSFERRED));
        entityManager.persist(queueEntry(f, 2, QueueEntryStatus.WAITING));
        entityManager.flush();
        assertThat(queueEntryRepository.findActiveByBookingId(f.booking().getBookingId(),
                List.of(QueueEntryStatus.WAITING, QueueEntryStatus.IN_PROGRESS)))
                .get().extracting(QueueEntry::getQueueNumber).isEqualTo(2);
    }

    /** Hai RecordEntry trong cùng phiếu khám không được trùng entryOrder. */
    @Test
    @Transactional
    void recordEntryOrderIsUniqueWithinMedicalRecord() {
        Fixture f = fixture();
        MedicalRecord record = medicalRecord(f);
        entityManager.persist(record);
        entityManager.persist(recordEntry(record, 1));
        entityManager.flush();

        assertThatThrownBy(() -> {
            entityManager.persist(recordEntry(record, 1));
            entityManager.flush();
        }).isInstanceOf(RuntimeException.class);
    }

    /** Partial index chặn hai Invoice đang hoạt động cho cùng Booking. */
    @Test
    @Transactional
    void partialUniqueActiveInvoiceRejectsDuplicate() {
        Fixture f = fixture();
        entityManager.persist(invoice(f, 0));
        entityManager.flush();

        assertThatThrownBy(() -> {
            entityManager.persist(invoice(f, 1));
            entityManager.flush();
        }).isInstanceOf(RuntimeException.class);
    }

    /** Invoice đã hủy không chặn một Invoice DRAFT mới cho cùng Booking. */
    @Test
    @Transactional
    void cancelledInvoiceAllowsNewDraft() {
        Fixture f = fixture();
        entityManager.persist(invoice(f, 3));
        entityManager.persist(invoice(f, 0));
        entityManager.flush();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT count(*) FROM invoice WHERE booking_id = ?", Integer.class,
                f.booking().getBookingId())).isEqualTo(2);
    }

    /** Query Queue chỉ trả đúng bác sĩ, ngày, Queue WAITING và Booking CHECKED_IN. */
    @Test
    @Transactional
    void waitingQueueQueryFiltersActiveRows() {
        Fixture f = fixture();
        entityManager.persist(queueEntry(f, 1, QueueEntryStatus.WAITING));
        entityManager.flush();
        entityManager.clear();

        List<QueueEntry> found = queueEntryRepository.findWaitingQueue(
                f.doctor().getStaffId(), f.date(), QueueEntryStatus.WAITING, 2);

        assertThat(found).extracting(QueueEntry::getQueueNumber).containsExactly(1);
        assertThat(queueEntryRepository.findWaitingQueue(
                f.doctor().getStaffId(), f.date(), QueueEntryStatus.IN_PROGRESS, 2)).isEmpty();
        assertThat(queueEntryRepository.findWaitingQueue(
                f.doctor().getStaffId(), f.date().plusDays(1), QueueEntryStatus.WAITING, 2)).isEmpty();
    }

    /** Tạo các quan hệ bắt buộc với ID riêng để mỗi case có thể rollback độc lập. */
    private Fixture fixture() {
        Department department = Department.builder().departmentName("BE10 " + id()).active(true).build();
        entityManager.persist(department);
        Staff doctor = Staff.builder().staffId(id()).staffType(1).fullName("Bác sĩ BE10")
                .phoneNumber("09" + Math.abs(UUID.randomUUID().getMostSignificantBits() % 100000000L))
                .gender(0).department(department).active(true).build();
        entityManager.persist(doctor);
        DentalService service = DentalService.builder().department(department).serviceName("Khám BE10")
                .serviceType(0).price(BigDecimal.ZERO).durationMinutes(30).active(true).build();
        entityManager.persist(service);
        LocalDate date = LocalDate.of(2030, 1, 2);
        DoctorSchedule schedule = DoctorSchedule.builder().doctorScheduleId(id()).doctor(doctor)
                .service(service).workDate(date).startTime(LocalTime.of(8, 0))
                .endTime(LocalTime.of(8, 30)).maxSlots(3).currentSlots(1)
                .status(0).confirmStatus(2).active(true).build();
        entityManager.persist(schedule);
        Patient patient = Patient.builder().patientId(id()).patientCode("BN" + id().substring(0, 12))
                .fullName("Bệnh nhân BE10").gender(0).dateOfBirth(LocalDate.of(2000, 1, 1)).build();
        entityManager.persist(patient);
        PatientProfile profile = PatientProfile.builder().patientProfileId(id()).patient(patient)
                .relationshipType(0).self(true).build();
        entityManager.persist(profile);
        Booking booking = Booking.builder().bookingId(id()).bookingCode("BE10" + id().substring(0, 12))
                .bookingType(0).bookingStatus(2).paymentStatus(0).bookedAt(LocalDateTime.now())
                .patientProfile(profile).doctorSchedule(schedule).build();
        entityManager.persist(booking);
        entityManager.flush();
        return new Fixture(doctor, schedule, service, department, patient, profile, booking, date);
    }

    /** Tạo bộ đếm khác ID nhưng cùng doctor/date để thử unique constraint. */
    private QueueCounter counter(Fixture f, int lastNumber) {
        return QueueCounter.builder().queueCounterId(id()).doctor(f.doctor()).queueDate(f.date())
                .lastNumber(lastNumber).createdAt(LocalDateTime.now()).updatedAt(LocalDateTime.now()).build();
    }

    /** Tạo QueueEntry hợp lệ cho kiểm tra partial index và query. */
    private QueueEntry queueEntry(Fixture f, int number, QueueEntryStatus status) {
        return QueueEntry.builder().queueEntryId(id()).booking(f.booking()).doctor(f.doctor())
                .queueDate(f.date()).queueNumber(number).status(status)
                .enteredAt(LocalDateTime.now()).createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now()).build();
    }

    /** Tạo phiếu khám tối thiểu cho unique order của RecordEntry. */
    private MedicalRecord medicalRecord(Fixture f) {
        return MedicalRecord.builder().medicalRecordId(id()).booking(f.booking())
                .patientProfile(f.profile()).doctor(f.doctor()).serviceType(0).build();
    }

    /** Tạo entry có thứ tự được truyền vào. */
    private RecordEntry recordEntry(MedicalRecord record, int order) {
        return RecordEntry.builder().recordEntryId(id()).medicalRecord(record)
                .entryOrder(order).visitDate(LocalDate.of(2030, 1, 2)).build();
    }

    /** Tạo Invoice chính ở một trạng thái hoạt động. */
    private Invoice invoice(Fixture f, int status) {
        return Invoice.builder().invoiceId(id()).booking(f.booking()).deposit(false)
                .totalAmount(BigDecimal.ZERO).discountAmount(BigDecimal.ZERO)
                .finalAmount(BigDecimal.ZERO).status(status).build();
    }

    /** Xóa đúng fixture đã commit của case lock, không đụng dữ liệu test khác. */
    private void deleteFixture(Fixture f) {
        TransactionTemplate transactionTemplate = new TransactionTemplate(transactionManager);
        transactionTemplate.execute(status -> {
            jdbcTemplate.update("DELETE FROM booking WHERE booking_id = ?", f.booking().getBookingId());
            jdbcTemplate.update("DELETE FROM patient_profile WHERE patient_profile_id = ?", f.profile().getPatientProfileId());
            jdbcTemplate.update("DELETE FROM patient WHERE patient_id = ?", f.patient().getPatientId());
            jdbcTemplate.update("DELETE FROM doctor_schedule WHERE doctor_schedule_id = ?", f.schedule().getDoctorScheduleId());
            jdbcTemplate.update("DELETE FROM dental_service WHERE service_id = ?", f.service().getServiceId());
            jdbcTemplate.update("DELETE FROM staff WHERE staff_id = ?", f.doctor().getStaffId());
            jdbcTemplate.update("DELETE FROM department WHERE department_id = ?", f.department().getDepartmentId());
            return null;
        });
    }

    /** Sinh UUID cho entity test theo convention của Backend. */
    private String id() {
        return UUID.randomUUID().toString();
    }

    private record Fixture(Staff doctor, DoctorSchedule schedule, DentalService service,
                           Department department, Patient patient, PatientProfile profile,
                           Booking booking, LocalDate date) {}
}
