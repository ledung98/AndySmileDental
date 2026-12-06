package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.PatientProfile;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.NativeQuery;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface BookingRepository extends JpaRepository<Booking, String> {

    // Lấy Booking kèm khóa ghi để tuần tự hóa các command thay đổi trạng thái.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM Booking b WHERE b.bookingId = :bookingId")
    Optional<Booking> findByIdWithLock(@Param("bookingId") String bookingId);

    // Lấy lịch chưa khám được hẹn kiểm tra định kỳ từ kế hoạch điều trị gốc.
    @Query("SELECT b FROM Booking b WHERE b.sourceTreatmentPlan.treatmentPlanId = :planId " +
            "AND b.bookingStatus IN (0, 1, 8) ORDER BY b.createdAt ASC")
    List<Booking> findPendingBySourceTreatmentPlanId(@Param("planId") String planId);

    // Đếm reservation thực tế của một DoctorSchedule theo các trạng thái đã chốt.
    @Query("SELECT COUNT(b) FROM Booking b " +
            "WHERE b.doctorSchedule.doctorScheduleId = :scheduleId " +
            "AND b.bookingStatus IN (1, 2, 3, 4, 6, 7)")
    long countReservationsByScheduleId(@Param("scheduleId") String scheduleId);

    // Đếm booking thực của nhiều khung trong một truy vấn để dựng bảng dời lịch.
    @Query("SELECT b.doctorSchedule.doctorScheduleId, COUNT(b) FROM Booking b " +
            "WHERE b.doctorSchedule.doctorScheduleId IN :scheduleIds " +
            "AND b.bookingStatus IN (1, 2, 3, 4, 6, 7) " +
            "GROUP BY b.doctorSchedule.doctorScheduleId")
    List<Object[]> countReservationsByScheduleIds(@Param("scheduleIds") java.util.Collection<String> scheduleIds);

    // Lấy tất cả booking của một patientProfile
    List<Booking> findByPatientProfile(PatientProfile patientProfile);

    // Chuyển toàn bộ booking từ profile phụ sang profile chính (dùng cho merge)
    @Modifying
    @Query("UPDATE Booking b SET b.patientProfile = :target WHERE b.patientProfile = :source")
    void reassignBookings(@Param("target") PatientProfile target, @Param("source") PatientProfile source);

    // Admin / Lễ tân tìm kiếm booking với nhiều điều kiện lọc: status, ngày, tên bệnh nhân, booking_code
    // "could not determine data type of parameter" khi param là null.
    @NativeQuery(value = """
        SELECT b.* FROM booking b
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        LEFT JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        WHERE (CAST(:status AS text) IS NULL OR b.booking_status = CAST(:status AS integer))
          AND (CAST(:bookingCode AS text) IS NULL OR b.booking_code ILIKE CONCAT('%', :bookingCode, '%'))
          AND (CAST(:patientName AS text) IS NULL OR p.full_name ILIKE CONCAT('%', :patientName, '%'))
          AND (CAST(:workDate AS text) IS NULL OR ds.work_date = CAST(:workDate AS date))
        ORDER BY b.created_at DESC
        """,
        countQuery = """
        SELECT COUNT(*) FROM booking b
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        LEFT JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        WHERE (CAST(:status AS text) IS NULL OR b.booking_status = CAST(:status AS integer))
          AND (CAST(:bookingCode AS text) IS NULL OR b.booking_code ILIKE CONCAT('%', :bookingCode, '%'))
          AND (CAST(:patientName AS text) IS NULL OR p.full_name ILIKE CONCAT('%', :patientName, '%'))
          AND (CAST(:workDate AS text) IS NULL OR ds.work_date = CAST(:workDate AS date))
        """)
    Page<Booking> searchBookings(
            @Param("status") Integer status,
            @Param("bookingCode") String bookingCode,
            @Param("patientName") String patientName,
            @Param("workDate") LocalDate workDate,
            Pageable pageable
    );

    // Lễ tân gõ một ô tìm kiếm: khớp mã booking hoặc tên bệnh nhân.
    @NativeQuery(value = """
        SELECT b.* FROM booking b
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        LEFT JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        WHERE (CAST(:status AS text) IS NULL OR b.booking_status = CAST(:status AS integer))
          AND (CAST(:keyword AS text) IS NULL
               OR b.booking_code ILIKE CONCAT('%', :keyword, '%')
               OR p.full_name ILIKE CONCAT('%', :keyword, '%'))
          AND (CAST(:workDate AS text) IS NULL OR ds.work_date = CAST(:workDate AS date))
        ORDER BY b.created_at DESC
        """,
        countQuery = """
        SELECT COUNT(*) FROM booking b
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        LEFT JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        WHERE (CAST(:status AS text) IS NULL OR b.booking_status = CAST(:status AS integer))
          AND (CAST(:keyword AS text) IS NULL
               OR b.booking_code ILIKE CONCAT('%', :keyword, '%')
               OR p.full_name ILIKE CONCAT('%', :keyword, '%'))
          AND (CAST(:workDate AS text) IS NULL OR ds.work_date = CAST(:workDate AS date))
        """)
    Page<Booking> searchBookingsByKeyword(
            @Param("status") Integer status,
            @Param("keyword") String keyword,
            @Param("workDate") LocalDate workDate,
            Pageable pageable
    );

    // Đếm tổng booking hôm nay
    @Query("SELECT COUNT(b) FROM Booking b WHERE b.createdAt >= :startOfDay AND b.createdAt < :endOfDay")
    long countBookingsToday(@Param("startOfDay") LocalDateTime startOfDay, @Param("endOfDay") LocalDateTime endOfDay);

    // INNER JOIN chỉ thống kê booking đã gắn DoctorSchedule, không tính PENDING_SLOT_SELECTION hoặc FOLLOW_UP chưa chọn slot.
    @Query("""
        SELECT COUNT(b) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.workDate = :workDate
          AND b.bookingStatus NOT IN (5, 6)
        """)
    long countScheduledBookingsByDate(@Param("workDate") LocalDate workDate);

    // INNER JOIN chỉ thống kê booking đã gắn DoctorSchedule, không tính PENDING_SLOT_SELECTION hoặc FOLLOW_UP chưa chọn slot.
    @Query("""
        SELECT COUNT(b) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.workDate = :workDate
          AND b.bookingStatus IN (2, 3, 4, 7)
        """)
    long countCheckedInBookingsByDate(@Param("workDate") LocalDate workDate);

    // INNER JOIN chỉ thống kê booking đã gắn DoctorSchedule, không tính PENDING_SLOT_SELECTION hoặc FOLLOW_UP chưa chọn slot.
    @Query("""
        SELECT COUNT(b) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.workDate >= :startDate
          AND ds.workDate < :endDate
          AND b.bookingStatus <> 0
        """)
    long countNonPendingBookingsByWorkDateRange(
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    // INNER JOIN chỉ thống kê booking đã gắn DoctorSchedule, không tính PENDING_SLOT_SELECTION hoặc FOLLOW_UP chưa chọn slot.
    @Query("""
        SELECT COUNT(b) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.workDate >= :startDate
          AND ds.workDate < :endDate
          AND b.bookingStatus = 4
        """)
    long countDoneBookingsByWorkDateRange(
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    // INNER JOIN chỉ thống kê booking đã gắn DoctorSchedule, không tính PENDING_SLOT_SELECTION hoặc FOLLOW_UP chưa chọn slot.
    @Query("""
        SELECT COUNT(b) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.workDate >= :startDate
          AND ds.workDate < :endDate
          AND b.bookingStatus = 6
        """)
    long countNoShowBookingsByWorkDateRange(
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    // Nhóm booking theo ngày khám và trạng thái để dựng biểu đồ xu hướng lịch hẹn.
    @Query("""
        SELECT ds.workDate, b.bookingStatus, COUNT(b)
        FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.workDate >= :startDate
          AND ds.workDate <= :endDate
        GROUP BY ds.workDate, b.bookingStatus
        ORDER BY ds.workDate ASC
        """)
    List<Object[]> countBookingsByWorkDateAndStatus(
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    // Đếm booking theo loại booking và loại dịch vụ để tạo phân bổ năm nhóm dashboard.
    @Query("""
        SELECT b.bookingType, ds.service.serviceType, COUNT(b)
        FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE b.createdAt >= :startDateTime
          AND b.createdAt < :endDateTime
        GROUP BY b.bookingType, ds.service.serviceType
        """)
    List<Object[]> countBookingTypesByCreatedAtRange(
            @Param("startDateTime") LocalDateTime startDateTime,
            @Param("endDateTime") LocalDateTime endDateTime);

    // Đếm số buổi DONE theo bác sĩ và ngày khám để bổ sung thông tin cho bảng top bác sĩ.
    @Query("""
        SELECT ds.doctor.staffId, COUNT(b)
        FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE b.bookingStatus = 4
          AND ds.doctor.staffId IN :staffIds
          AND ds.workDate >= :startDate
          AND ds.workDate < :endDate
        GROUP BY ds.doctor.staffId
        """)
    List<Object[]> countDoneBookingsByDoctorIdsAndWorkDateRange(
            @Param("staffIds") List<String> staffIds,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    // Lấy booking mới nhất để ghép vào feed hoạt động dashboard.
    Page<Booking> findAllByOrderByCreatedAtDesc(Pageable pageable);

    // Lấy booking NO_SHOW mới nhất để ghép vào feed hoạt động dashboard.
    Page<Booking> findByBookingStatusOrderByUpdatedAtDesc(int bookingStatus, Pageable pageable);

    @Query("SELECT COUNT(b) FROM Booking b WHERE EXTRACT(MONTH FROM b.createdAt) = :month AND EXTRACT(YEAR FROM b.createdAt) = :year")
    long countBookingsThisMonth(@Param("month") int month, @Param("year") int year);

    // Thống kê booking 7 ngày gần nhất theo ngày (trả về [date, count])
    @Query(value = """
        SELECT CAST(created_at AS date) as booking_date, COUNT(*) as total
        FROM booking
        WHERE created_at >= :fromDate
        GROUP BY CAST(created_at AS date)
        ORDER BY booking_date ASC
        """, nativeQuery = true)
    List<Object[]> countBookingsLast7Days(@Param("fromDate") LocalDateTime fromDate);

    // Thống kê booking theo khoa trong tháng (trả về [departmentName, count])
    @Query("""
        SELECT doctor.department.departmentName, COUNT(b)
        FROM Booking b
        JOIN b.doctorSchedule ds_entity
        JOIN ds_entity.doctor doctor
        WHERE EXTRACT(MONTH FROM b.createdAt) = :month AND EXTRACT(YEAR FROM b.createdAt) = :year
          AND doctor.department IS NOT NULL
        GROUP BY doctor.department.departmentName
        ORDER BY COUNT(b) DESC
        """)
    List<Object[]> countBookingsByDepartmentThisMonth(@Param("month") int month, @Param("year") int year);

    // Thống kê tỷ lệ PAID vs UNPAID trong tháng (trả về [paymentStatus, count])
    @Query("""
        SELECT b.paymentStatus, COUNT(b)
        FROM Booking b
        WHERE EXTRACT(MONTH FROM b.createdAt) = :month AND EXTRACT(YEAR FROM b.createdAt) = :year
        GROUP BY b.paymentStatus
        """)
    List<Object[]> countPaymentStatusThisMonth(@Param("month") int month, @Param("year") int year);

    // Đếm booking theo bookingStatus trong tháng
    @Query("""
        SELECT COUNT(b) FROM Booking b
        WHERE b.bookingStatus = :status
          AND EXTRACT(MONTH FROM b.createdAt) = :month
          AND EXTRACT(YEAR FROM b.createdAt) = :year
        """)
    long countByStatusInMonth(@Param("status") int status,
                              @Param("month") int month,
                              @Param("year") int year);

    // Tính tổng doanh thu PAID trong tháng
    @Query("""
        SELECT COALESCE(SUM(b.doctorSchedule.service.price), 0)
        FROM Booking b
        WHERE b.paymentStatus = 1
          AND EXTRACT(MONTH FROM b.createdAt) = :month
          AND EXTRACT(YEAR FROM b.createdAt) = :year
        """)
    double sumRevenuePaidInMonth(@Param("month") int month, @Param("year") int year);

    // Tính tổng công nợ UNPAID trong tháng, loại trừ booking đã CANCELLED (status=5)
    @Query("""
        SELECT COALESCE(SUM(b.doctorSchedule.service.price), 0)
        FROM Booking b
        WHERE b.paymentStatus = 0
          AND b.bookingStatus <> 5
          AND EXTRACT(MONTH FROM b.createdAt) = :month
          AND EXTRACT(YEAR FROM b.createdAt) = :year
        """)
    double sumOutstandingUnpaidInMonth(@Param("month") int month, @Param("year") int year);

    // Thống kê booking theo khoa: [departmentName, totalBookings, totalDone, revenuePaid]
    @Query("""
        SELECT ds.doctor.department.departmentName,
               COUNT(b),
               COUNT(b) FILTER (WHERE b.bookingStatus = 4),
               COALESCE(SUM(CASE WHEN b.paymentStatus = 1 THEN ds.service.price ELSE 0.0 END), 0.0)
        FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.doctor.department IS NOT NULL
          AND EXTRACT(MONTH FROM b.createdAt) = :month
          AND EXTRACT(YEAR FROM b.createdAt) = :year
        GROUP BY ds.doctor.department.departmentName
        ORDER BY COUNT(b) DESC
        """)
    List<Object[]> reportByDepartment(@Param("month") int month, @Param("year") int year);

    // Thống kê booking theo bác sĩ: [staffId, fullName, avatarUrl, totalBookings, totalDone, totalNoShow]
    @Query("""
        SELECT ds.doctor.staffId,
               ds.doctor.fullName,
               ds.doctor.avatarUrl,
               COUNT(b),
               COUNT(b) FILTER (WHERE b.bookingStatus = 4),
               COUNT(b) FILTER (WHERE b.bookingStatus = 6)
        FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE EXTRACT(MONTH FROM b.createdAt) = :month
          AND EXTRACT(YEAR FROM b.createdAt) = :year
        GROUP BY ds.doctor.staffId, ds.doctor.fullName, ds.doctor.avatarUrl
        ORDER BY COUNT(b) DESC
        """)
    List<Object[]> reportByDoctor(@Param("month") int month, @Param("year") int year);

    // Thống kê booking theo ServiceType: [serviceType, count]
    @Query("""
        SELECT ds.service.serviceType, COUNT(b)
        FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE EXTRACT(MONTH FROM b.createdAt) = :month
          AND EXTRACT(YEAR FROM b.createdAt) = :year
        GROUP BY ds.service.serviceType
        ORDER BY COUNT(b) DESC
        """)
    List<Object[]> countByServiceTypeInMonth(@Param("month") int month, @Param("year") int year);

    // Top 5 dịch vụ cụ thể theo tổng booking trong tháng: [serviceName, departmentName, count]
    @Query("""
        SELECT ds.service.serviceName, ds.doctor.department.departmentName, COUNT(b)
        FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.doctor.department IS NOT NULL
          AND EXTRACT(MONTH FROM b.createdAt) = :month
          AND EXTRACT(YEAR FROM b.createdAt) = :year
        GROUP BY ds.service.serviceName, ds.doctor.department.departmentName
        ORDER BY COUNT(b) DESC
        """)
    List<Object[]> top5ServicesByBooking(@Param("month") int month, @Param("year") int year, Pageable pageable);

    // Top 5 dịch vụ cụ thể theo số booking DONE trong tháng: [serviceName, departmentName, count]
    @Query("""
        SELECT ds.service.serviceName, ds.doctor.department.departmentName, COUNT(b)
        FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE b.bookingStatus = 4
          AND ds.doctor.department IS NOT NULL
          AND EXTRACT(MONTH FROM b.createdAt) = :month
          AND EXTRACT(YEAR FROM b.createdAt) = :year
        GROUP BY ds.service.serviceName, ds.doctor.department.departmentName
        ORDER BY COUNT(b) DESC
        """)
    List<Object[]> top5ServicesByDone(@Param("month") int month, @Param("year") int year, Pageable pageable);

    // Lấy danh sách booking task list của bác sĩ, lọc theo staffId, ngày, status và keyword
    // "could not determine data type of parameter" khi param là null.
    @NativeQuery(value = """
        SELECT b.* FROM booking b
        JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        WHERE ds.doctor_staff_id = :staffId
          AND ds.work_date = :workDate
          AND (CAST(:status AS text) IS NULL OR b.booking_status = CAST(:status AS integer))
          AND (
              CAST(:keyword AS text) IS NULL
              OR b.booking_code ILIKE CONCAT('%', :keyword, '%')
              OR p.full_name    ILIKE CONCAT('%', :keyword, '%')
          )
        ORDER BY ds.start_time ASC, b.booked_at ASC
        """,
        countQuery = """
        SELECT COUNT(*) FROM booking b
        JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        WHERE ds.doctor_staff_id = :staffId
          AND ds.work_date = :workDate
          AND (CAST(:status AS text) IS NULL OR b.booking_status = CAST(:status AS integer))
          AND (
              CAST(:keyword AS text) IS NULL
              OR b.booking_code ILIKE CONCAT('%', :keyword, '%')
              OR p.full_name    ILIKE CONCAT('%', :keyword, '%')
          )
        """)
    Page<Booking> findDoctorTaskList(
            @Param("staffId")  String staffId,
            @Param("workDate") LocalDate workDate,
            @Param("status")   Integer status,
            @Param("keyword")  String keyword,
            Pageable pageable
    );

    // Đếm booking của bác sĩ theo ngày và status — dùng cho badge header
    @Query("""
        SELECT COUNT(b) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.doctor.staffId = :staffId
          AND ds.workDate = :workDate
          AND b.bookingStatus = :status
        """)
    long countDoctorBookingByDateAndStatus(
            @Param("staffId")  String staffId,
            @Param("workDate") LocalDate workDate,
            @Param("status")   Integer status
    );

    // Đếm lịch hôm nay của một bác sĩ, loại trừ các lịch đã hủy hoặc bệnh nhân không đến.
    @Query("""
        SELECT COUNT(b) FROM Booking b JOIN b.doctorSchedule ds
        WHERE ds.doctor.staffId = :staffId AND ds.workDate = :workDate
          AND b.bookingStatus NOT IN (5, 6)
        """)
    long countActiveDoctorBookingsByDate(@Param("staffId") String staffId, @Param("workDate") LocalDate workDate);

    // Đếm số lịch DONE của một bác sĩ trong khoảng ngày khám.
    @Query("""
        SELECT COUNT(b) FROM Booking b JOIN b.doctorSchedule ds
        WHERE ds.doctor.staffId = :staffId AND b.bookingStatus = 4
          AND ds.workDate >= :startDate AND ds.workDate < :endDate
        """)
    long countDoneDoctorBookingsByWorkDateRange(@Param("staffId") String staffId,
                                                  @Param("startDate") LocalDate startDate,
                                                  @Param("endDate") LocalDate endDate);

    // Nhóm lịch của bác sĩ theo loại booking và loại dịch vụ trong khoảng thời gian để dựng biểu đồ donut.
    @Query("""
        SELECT b.bookingType, ds.service.serviceType, COUNT(b)
        FROM Booking b JOIN b.doctorSchedule ds
        WHERE ds.doctor.staffId = :staffId
          AND ds.workDate >= :startDate AND ds.workDate < :endDate
        GROUP BY b.bookingType, ds.service.serviceType
        """)
    List<Object[]> countDoctorBookingTypesByWorkDateRange(@Param("staffId") String staffId,
                                                            @Param("startDate") LocalDate startDate,
                                                            @Param("endDate") LocalDate endDate);

    /**
     * Đếm số booking đã tồn tại trong ngày để sinh booking_code tăng dần.
     * Prefix có dạng "AND-YYYYMMDD-", ví dụ "AND-20260603-".
     */
    @Query("SELECT COUNT(b) FROM Booking b WHERE b.bookingCode LIKE :prefix%")
    long countByBookingCodePrefix(@Param("prefix") String prefix);

    /**
     * Kiểm tra profile có booking đang PENDING (0) hoặc BOOKED (1) không,
     * chỉ tính những booking có workDate từ hôm nay trở đi.
     */
    @Query("SELECT COUNT(b) FROM Booking b " +
            "JOIN b.doctorSchedule ds " +
            "WHERE b.patientProfile.patientProfileId = :profileId " +
            "AND b.bookingStatus IN (0, 1) " +
            "AND ds.workDate >= :today")
    long countActiveBookingByProfile(@Param("profileId") String profileId, @Param("today") java.time.LocalDate today);

    /**
     * Lấy danh sách booking theo account (qua patient_profile -> account).
     * Dùng cho trang lịch sử booking của bệnh nhân.
     */
    @Query("SELECT b FROM Booking b " +
            "JOIN b.patientProfile pp " +
            "WHERE pp.account.accountId = :accountId " +
            "AND pp.deleted = false " +
            "AND (:status IS NULL OR b.bookingStatus = :status) " +
            "ORDER BY b.createdAt DESC")
    Page<Booking> findByAccountId(
            @Param("accountId") String accountId,
            @Param("status") Integer status,
            Pageable pageable);

    /**
     * Lấy danh sách booking BOOKED của ngày hôm sau — dùng cho scheduler nhắc lịch hẹn.
     * Dùng LEFT JOIN FETCH cho account vì walk-in có account = null,
     * service layer tự kiểm tra null trước khi gửi notification.
     */
    @Query("SELECT b FROM Booking b " +
            "JOIN FETCH b.doctorSchedule ds " +
            "JOIN FETCH b.patientProfile pp " +
            "LEFT JOIN FETCH pp.account acc " +
            "WHERE ds.workDate = :tomorrow " +
            "AND b.bookingStatus = 1")
    List<Booking> findConfirmedBookingsForTomorrow(@Param("tomorrow") java.time.LocalDate tomorrow);

    /**
     * Lấy 10 booking gần nhất của một patient — dùng cho trang detail bệnh nhân của admin và lễ tân.
     */
    @Query("SELECT b FROM Booking b " +
            "JOIN b.patientProfile pp " +
            "WHERE pp.patient.patientId = :patientId " +
            "ORDER BY b.createdAt DESC")
    List<Booking> findTop10ByPatientId(@Param("patientId") String patientId, Pageable pageable);

    // Lấy danh sách booking của một bệnh nhân với filter đầy đủ — dùng cho tab Lịch hẹn trong trang chi tiết bệnh nhân
    @NativeQuery(value = """
        SELECT b.* FROM booking b
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        LEFT JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        WHERE p.patient_id = :patientId
          AND (CAST(:status AS text) IS NULL OR b.booking_status = CAST(:status AS integer))
          AND (CAST(:fromDate AS text) IS NULL OR ds.work_date >= CAST(:fromDate AS date))
          AND (CAST(:toDate AS text) IS NULL OR ds.work_date <= CAST(:toDate AS date))
        ORDER BY b.created_at DESC
        """,
        countQuery = """
        SELECT COUNT(*) FROM booking b
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        LEFT JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        WHERE p.patient_id = :patientId
          AND (CAST(:status AS text) IS NULL OR b.booking_status = CAST(:status AS integer))
          AND (CAST(:fromDate AS text) IS NULL OR ds.work_date >= CAST(:fromDate AS date))
          AND (CAST(:toDate AS text) IS NULL OR ds.work_date <= CAST(:toDate AS date))
        """)
    Page<Booking> findByPatientId(
            @Param("patientId") String patientId,
            @Param("status") Integer status,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            Pageable pageable
    );

    // Lấy danh sách booking của bác sĩ theo khoảng ngày, hỗ trợ filter thêm theo status
    // Thay bằng: param::text IS NULL — ép sang text trước để check null an toàn, rồi dùng param riêng để compare.
    @NativeQuery(value = """
        SELECT b.* FROM booking b
        JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        WHERE ds.doctor_staff_id = :staffId
          AND (CAST(:fromDate AS text) IS NULL OR ds.work_date >= CAST(:fromDate AS date))
          AND (CAST(:toDate AS text) IS NULL OR ds.work_date <= CAST(:toDate AS date))
          AND (CAST(:status AS text) IS NULL OR b.booking_status = CAST(:status AS integer))
        ORDER BY ds.work_date ASC, ds.start_time ASC, b.booked_at ASC
        """,
        countQuery = """
        SELECT COUNT(*) FROM booking b
        JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        WHERE ds.doctor_staff_id = :staffId
          AND (CAST(:fromDate AS text) IS NULL OR ds.work_date >= CAST(:fromDate AS date))
          AND (CAST(:toDate AS text) IS NULL OR ds.work_date <= CAST(:toDate AS date))
          AND (CAST(:status AS text) IS NULL OR b.booking_status = CAST(:status AS integer))
        """)
    Page<Booking> findByDoctorAndDateRange(
            @Param("staffId") String staffId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            @Param("status") Integer status,
            Pageable pageable
    );

    // Lấy danh sách booking thuộc một slot lịch làm việc cụ thể
    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient p
        WHERE b.doctorSchedule.doctorScheduleId = :scheduleId
        ORDER BY b.bookedAt ASC
        """)
    List<Booking> findByScheduleId(@Param("scheduleId") String scheduleId);

    // Thống kê booking của bác sĩ trong khoảng ngày theo từng trạng thái
    @Query("""
        SELECT b.bookingStatus, COUNT(b)
        FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.doctor.staffId = :staffId
          AND ds.workDate >= :fromDate
          AND ds.workDate <= :toDate
        GROUP BY b.bookingStatus
        """)
    List<Object[]> countByDoctorAndDateRangeGroupByStatus(
            @Param("staffId") String staffId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate
    );

    // Nhóm lịch bác sĩ theo ngày khám và trạng thái để tổng hợp biểu đồ tuần.
    @Query("""
        SELECT ds.workDate, b.bookingStatus, COUNT(b)
        FROM Booking b JOIN b.doctorSchedule ds
        WHERE ds.doctor.staffId = :staffId
          AND ds.workDate >= :startDate AND ds.workDate <= :endDate
        GROUP BY ds.workDate, b.bookingStatus
        """)
    List<Object[]> countDoctorBookingsByWorkDateAndStatus(@Param("staffId") String staffId,
                                                           @Param("startDate") LocalDate startDate,
                                                           @Param("endDate") LocalDate endDate);

    // Đếm booking theo ngày khám và trạng thái để hiển thị hàng đợi vận hành của lễ tân.
    @Query("""
        SELECT COUNT(b) FROM Booking b JOIN b.doctorSchedule ds
        WHERE ds.workDate = :workDate AND b.bookingStatus = :status
        """)
    long countByWorkDateAndStatus(@Param("workDate") LocalDate workDate, @Param("status") int status);

    // Lấy toàn bộ lịch hôm nay đã gắn slot, kèm dữ liệu cần thiết để dựng timeline lễ tân.
    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.doctorSchedule ds
        JOIN FETCH ds.doctor
        JOIN FETCH ds.service
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        WHERE ds.workDate = :workDate AND b.bookingStatus NOT IN (5, 6)
        ORDER BY ds.startTime ASC, b.bookedAt ASC
        """)
    List<Booking> findReceptionistTimelineByDate(@Param("workDate") LocalDate workDate);

    // Nhóm booking theo ngày khám và trạng thái trong khoảng ngày để dựng biểu đồ tuần của lễ tân.
    @Query("""
        SELECT ds.workDate, b.bookingStatus, COUNT(b)
        FROM Booking b JOIN b.doctorSchedule ds
        WHERE ds.workDate >= :startDate AND ds.workDate <= :endDate
        GROUP BY ds.workDate, b.bookingStatus
        ORDER BY ds.workDate ASC
        """)
    List<Object[]> countReceptionistBookingsByDateAndStatus(@Param("startDate") LocalDate startDate,
                                                              @Param("endDate") LocalDate endDate);

    // Nhóm booking theo ngày và giờ bắt đầu để service phân loại sáng, chiều, tối.
    @Query("""
        SELECT ds.workDate, ds.startTime, COUNT(b)
        FROM Booking b JOIN b.doctorSchedule ds
        WHERE ds.workDate >= :startDate AND ds.workDate <= :endDate
          AND b.bookingStatus NOT IN (5, 6)
        GROUP BY ds.workDate, ds.startTime
        ORDER BY ds.workDate ASC, ds.startTime ASC
        """)
    List<Object[]> countReceptionistBookingsByDateAndStartTime(@Param("startDate") LocalDate startDate,
                                                                 @Param("endDate") LocalDate endDate);

    /**
     * Đếm booking chưa kết thúc của bệnh nhân trên mọi hồ sơ liên kết.
     * - BOOKED(1): chỉ tính lịch từ hôm nay trở đi; lịch đã qua ngày là vắng mặt, scheduler sẽ chuyển NO_SHOW.
     * - CHECKED_IN(2), IN_PROGRESS(3): chỉ tính trong hôm nay; ca của ngày trước còn treo không chặn lượt khám mới.
     * - WAITING_PAYMENT(7): luôn tính, vì hoá đơn chưa thu phải xử lý trước.
     */
    @Query("SELECT COUNT(b) FROM Booking b LEFT JOIN b.doctorSchedule ds " +
            "WHERE b.patientProfile.patient.patientId = :patientId " +
            "AND (b.bookingStatus = 7 " +
            "  OR (b.bookingStatus = 1 AND (ds IS NULL OR ds.workDate >= :today)) " +
            "  OR (b.bookingStatus IN (2, 3) AND (ds IS NULL OR ds.workDate = :today)))")
    long countActiveBookingByPatientStrict(@Param("patientId") String patientId, @Param("today") LocalDate today);

    /**
     * Tìm booking đang BOOKED (1) mà ngày khám đã qua — dùng cho scheduler đánh NO_SHOW.
     * Dùng LEFT JOIN FETCH cho account vì walk-in có account = null,
     * service layer kiểm tra null và bỏ qua việc tăng counter với walk-in.
     */
    @Query("SELECT b FROM Booking b " +
            "JOIN FETCH b.doctorSchedule ds " +
            "JOIN FETCH b.patientProfile pp " +
            "LEFT JOIN FETCH pp.account acc " +
            "WHERE b.bookingStatus = 1 " +
            "AND ds.workDate < :today")
    List<Booking> findOverdueConfirmedBookings(@Param("today") java.time.LocalDate today);

    // Tìm booking gần nhất của bệnh nhân theo profileId và một trong các trạng thái cần
    java.util.Optional<Booking> findFirstByPatientProfile_PatientProfileIdAndBookingStatusInOrderByCreatedAtDesc(
            String patientProfileId, java.util.List<Integer> statuses);

    // Tìm booking mới nhất của bệnh nhân bất kể trạng thái — fallback khi không có booking active
    java.util.Optional<Booking> findFirstByPatientProfile_PatientProfileIdOrderByCreatedAtDesc(
            String patientProfileId);

    // Lấy lịch PENDING hoặc BOOKED gần nhất trong tương lai thuộc mọi hồ sơ của account bệnh nhân.
    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.doctorSchedule ds
        JOIN FETCH ds.doctor
        JOIN FETCH ds.service
        LEFT JOIN FETCH ds.room
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        WHERE pp.account.accountId = :accountId AND pp.deleted = false
          AND b.bookingStatus IN (0, 1) AND ds.workDate >= :today
        ORDER BY ds.workDate ASC, ds.startTime ASC, b.bookedAt ASC
        """)
    List<Booking> findNextPatientDashboardBooking(@Param("accountId") String accountId,
                                                   @Param("today") LocalDate today,
                                                   Pageable pageable);

    // Đếm booking theo trạng thái thuộc mọi hồ sơ chưa xóa của account bệnh nhân.
    @Query("""
        SELECT COUNT(b) FROM Booking b JOIN b.patientProfile pp
        WHERE pp.account.accountId = :accountId AND pp.deleted = false AND b.bookingStatus = :status
        """)
    long countPatientBookingsByStatus(@Param("accountId") String accountId, @Param("status") int status);

    // Lấy lịch DONE gần nhất theo ngày khám, chỉ fetch quan hệ đơn để Pageable được áp dụng tại database.
    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.doctorSchedule ds
        JOIN FETCH ds.doctor
        JOIN FETCH ds.service
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        WHERE pp.account.accountId = :accountId AND pp.deleted = false AND b.bookingStatus = 4
        ORDER BY ds.workDate DESC, ds.startTime DESC, b.completedAt DESC
        """)
    List<Booking> findRecentPatientDashboardHistory(@Param("accountId") String accountId, Pageable pageable);

    // Kiểm tra bác sĩ đã từng có booking với hồ sơ bệnh nhân hay chưa, dùng để cho phép xem X-quang, sơ đồ răng
    boolean existsByPatientProfile_PatientProfileIdAndDoctorSchedule_Doctor_StaffId(
            String patientProfileId, String doctorStaffId);
}
