package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.DoctorSchedule;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.time.LocalDate;
import java.time.LocalTime;

import java.time.LocalDate;
import java.util.List;

public interface DoctorScheduleRepository extends JpaRepository<DoctorSchedule, String> {

    // Lấy danh sách lịch theo confirm_status, hỗ trợ phân trang
    Page<DoctorSchedule> findByConfirmStatus(Integer confirmStatus, Pageable pageable);

    // Lấy danh sách lịch chờ duyệt, hỗ trợ filter tuỳ chọn theo ngày làm việc và khoa của bác sĩ.
    // workDate=null bỏ qua filter ngày, departmentId=null bỏ qua filter khoa (kết hợp AND khi cả 2 có giá trị).
    // expiredOnly=false (mặc định): chỉ lấy lịch còn hạn (work_date >= today).
    // expiredOnly=true: chỉ lấy lịch đã quá hạn (work_date < today) để Admin rà soát/từ chối dọn dẹp.
    // JOIN FETCH doctor + department để tránh N+1 khi map sang response.
    @Query("""
        SELECT ds FROM DoctorSchedule ds
        JOIN FETCH ds.doctor d
        LEFT JOIN FETCH d.department dept
        WHERE ds.confirmStatus = :confirmStatus
          AND (:workDate IS NULL OR ds.workDate = :workDate)
          AND (:departmentId IS NULL OR dept.departmentId = :departmentId)
          AND ((:expiredOnly = true AND ds.workDate < :today) OR (:expiredOnly = false AND ds.workDate >= :today))
        ORDER BY ds.workDate ASC, ds.startTime ASC
        """)
    Page<DoctorSchedule> findPendingWithFilter(
            @Param("confirmStatus") Integer confirmStatus,
            @Param("workDate") LocalDate workDate,
            @Param("departmentId") Integer departmentId,
            @Param("today") LocalDate today,
            @Param("expiredOnly") boolean expiredOnly,
            Pageable pageable
    );

    // Kiểm tra overlap thời gian: cùng bác sĩ, cùng ngày, khung giờ giao nhau
    @Query("""
        SELECT COUNT(s) FROM DoctorSchedule s
        WHERE s.doctor.staffId = :doctorStaffId
          AND s.workDate = :workDate
          AND s.startTime < :endTime
          AND s.endTime > :startTime
          AND s.active = true
          AND (:excludeId IS NULL OR s.doctorScheduleId <> :excludeId)
        """)
    long countOverlap(
            @Param("doctorStaffId") String doctorStaffId,
            @Param("workDate") java.time.LocalDate workDate,
            @Param("startTime") java.time.LocalTime startTime,
            @Param("endTime") java.time.LocalTime endTime,
            @Param("excludeId") String excludeId
    );

    // Lấy danh sách lịch của bác sĩ theo tháng (dùng cho calendar)
    @Query("""
        SELECT s FROM DoctorSchedule s
        WHERE s.doctor.staffId = :doctorStaffId
          AND EXTRACT(YEAR FROM s.workDate) = :year
          AND EXTRACT(MONTH FROM s.workDate) = :month
          AND s.active = true
        ORDER BY s.workDate ASC, s.startTime ASC
        """)
    java.util.List<DoctorSchedule> findByDoctorAndMonth(
            @Param("doctorStaffId") String doctorStaffId,
            @Param("year") int year,
            @Param("month") int month
    );

    // Kiểm tra slot có booking đang active không (CONFIRMED=1, CHECKED_IN=2, IN_PROGRESS=3)
    @Query("""
        SELECT COUNT(b) FROM Booking b
        WHERE b.doctorSchedule.doctorScheduleId = :scheduleId
          AND b.bookingStatus IN (1, 2, 3)
        """)
    long countActiveBookings(@Param("scheduleId") String scheduleId);

    /**
     * Bước 2 — Lấy danh sách bác sĩ DISTINCT có slot khả dụng cho service + ngày bệnh nhân chọn.
     * Điều kiện: confirm_status=CONFIRMED(2), status=AVAILABLE(0), current_slots < max_slots,
     * service khớp serviceId, work_date khớp, is_active=true.
     * Trả về DoctorSchedule để Service layer map sang AvailableDoctorResponse (distinct theo doctor).
     */
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "LEFT JOIN FETCH d.department dept " +
            "WHERE ds.service.serviceId = :serviceId " +
            "AND ds.workDate = :workDate " +
            "AND ds.confirmStatus = 2 " +
            "AND ds.status = 0 " +
            "AND ds.currentSlots < ds.maxSlots " +
            "AND ds.active = true " +
            "ORDER BY d.fullName ASC")
    List<DoctorSchedule> findAvailableSchedulesByServiceAndDate(
            @Param("serviceId") Integer serviceId,
            @Param("workDate") LocalDate workDate);

    /**
     * Bước 3 — Lấy danh sách slot theo service + ngày + bác sĩ (tùy chọn).
     * doctorStaffId = null nghĩa là "bất kỳ bác sĩ nào".
     * Trả về slot còn chỗ, sắp xếp theo start_time.
     */
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "LEFT JOIN FETCH ds.room r " +
            "JOIN FETCH ds.service svc " +
            "WHERE ds.service.serviceId = :serviceId " +
            "AND ds.workDate = :workDate " +
            "AND ds.confirmStatus = 2 " +
            "AND ds.status = 0 " +
            "AND ds.currentSlots < ds.maxSlots " +
            "AND ds.active = true " +
            "AND (:doctorStaffId IS NULL OR d.staffId = :doctorStaffId) " +
            "ORDER BY ds.startTime ASC")
    List<DoctorSchedule> findAvailableSlots(
            @Param("serviceId") Integer serviceId,
            @Param("workDate") LocalDate workDate,
            @Param("doctorStaffId") String doctorStaffId);

    /**
     * CONSULTATION auto-assign — tìm slot khả dụng cho dịch vụ tư vấn (service_type=3).
     * Sắp xếp theo current_slots ASC để gán cho bác sĩ ít bệnh nhân nhất (load balancing).
     * Lấy phần tử đầu tiên làm slot được gán.
     */
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "LEFT JOIN FETCH ds.room r " +
            "JOIN FETCH ds.service svc " +
            "WHERE svc.serviceType = 3 " +
            "AND ds.workDate = :workDate " +
            "AND ds.confirmStatus = 2 " +
            "AND ds.status = 0 " +
            "AND ds.currentSlots < ds.maxSlots " +
            "AND ds.active = true " +
            "ORDER BY ds.currentSlots ASC")
    List<DoctorSchedule> findConsultationSlotsForAutoAssign(@Param("workDate") LocalDate workDate);

    /**
     * Kiểm tra overlap thời gian khi bác sĩ tạo lịch mới.
     * Điều kiện overlap: start_time < endTime mới VÀ end_time > startTime mới.
     * Dùng ở DoctorScheduleService (B16) để tránh trùng khung giờ.
     */
    @Query("SELECT COUNT(ds) FROM DoctorSchedule ds " +
            "WHERE ds.doctor.staffId = :doctorStaffId " +
            "AND ds.workDate = :workDate " +
            "AND ds.startTime < :endTime " +
            "AND ds.endTime > :startTime " +
            "AND ds.active = true")
    long countOverlappingSchedules(
            @Param("doctorStaffId") String doctorStaffId,
            @Param("workDate") LocalDate workDate,
            @Param("startTime") LocalTime startTime,
            @Param("endTime") LocalTime endTime);

    // Lấy danh sách lịch của bác sĩ theo khoảng ngày — dùng cho calendar tuần/tháng trong trang chi tiết bác sĩ
    // Bao gồm cả lịch đã bị huỷ (is_active=false) và chưa duyệt để Admin thấy đầy đủ bức tranh
    @Query("""
        SELECT ds FROM DoctorSchedule ds
        JOIN FETCH ds.doctor d
        LEFT JOIN FETCH ds.service svc
        LEFT JOIN FETCH ds.room r
        WHERE d.staffId = :staffId
          AND ds.workDate >= :fromDate
          AND ds.workDate <= :toDate
        ORDER BY ds.workDate ASC, ds.startTime ASC
        """)
    List<DoctorSchedule> findByDoctorAndDateRange(
            @Param("staffId") String staffId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate
    );

    // Tính tổng giờ làm việc của bác sĩ trong khoảng ngày (chỉ đếm slot active)
    @Query(value = """
        SELECT COALESCE(SUM(
            EXTRACT(EPOCH FROM (ds.end_time - ds.start_time)) / 60
        ), 0)
        FROM doctor_schedule ds
        WHERE ds.doctor_staff_id = :staffId
          AND ds.work_date >= :fromDate
          AND ds.work_date <= :toDate
          AND ds.is_active = true
          AND ds.confirm_status = 2
        """, nativeQuery = true)
    Long sumWorkMinutesByDoctorAndDateRange(
            @Param("staffId") String staffId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate
    );

    /**
     * Lấy slot theo id, fetch sẵn doctor và service để tránh N+1 query.
     * Dùng trong createBooking để validate và lấy thông tin đầy đủ.
     */
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "JOIN FETCH ds.service svc " +
            "LEFT JOIN FETCH ds.room r " +
            "WHERE ds.doctorScheduleId = :id AND ds.active = true")
    Optional<DoctorSchedule> findByIdWithDetails(@Param("id") String id);

    /**
     * Lấy danh sách slot còn chỗ cùng ngày cùng bác sĩ, khác slot hiện tại — dùng cho dời lịch khẩn cấp.
     * Chấp nhận cả confirmStatus=SELF(0) và CONFIRMED(2) vì lễ tân biết bác sĩ đang có mặt.
     * Loại trừ slot đang giữ của booking hiện tại (excludeScheduleId) để tránh hiển thị slot không đổi được gì.
     */
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "LEFT JOIN FETCH ds.room r " +
            "JOIN FETCH ds.service svc " +
            "WHERE d.staffId = :doctorStaffId " +
            "AND ds.workDate = :workDate " +
            "AND ds.confirmStatus IN (0, 2) " +
            "AND ds.status = 0 " +
            "AND ds.currentSlots < ds.maxSlots " +
            "AND ds.active = true " +
            "AND ds.doctorScheduleId <> :excludeScheduleId " +
            "ORDER BY ds.startTime ASC")
    List<DoctorSchedule> findAvailableSlotsForEmergencyReschedule(
            @Param("doctorStaffId") String doctorStaffId,
            @Param("workDate") LocalDate workDate,
            @Param("excludeScheduleId") String excludeScheduleId);

    /**
     * Lấy slot theo id kèm Pessimistic Write Lock — dùng trong createBooking để ngăn race condition.
     * Khi thread A đang giữ lock, thread B phải đợi đến khi transaction A commit/rollback mới được đọc.
     * Không dùng JOIN FETCH ở đây vì PESSIMISTIC_WRITE không tương thích với fetch join nhiều bảng trong một số DB.
     * Sau khi lấy được entity, lazy load doctor/service/room vẫn hoạt động bình thường trong cùng transaction.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT ds FROM DoctorSchedule ds WHERE ds.doctorScheduleId = :id AND ds.active = true")
    Optional<DoctorSchedule> findByIdWithLock(@Param("id") String id);

    // Lấy slot khả dụng cho dời lịch tái khám: lọc theo bác sĩ và ngày, không bắt buộc serviceId
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "LEFT JOIN FETCH ds.room r " +
            "JOIN FETCH ds.service svc " +
            "WHERE d.staffId = :doctorStaffId " +
            "AND ds.workDate = :workDate " +
            "AND ds.confirmStatus = 2 " +
            "AND ds.status = 0 " +
            "AND ds.currentSlots < ds.maxSlots " +
            "AND ds.active = true " +
            "ORDER BY ds.startTime ASC")
    List<DoctorSchedule> findRescheduleAvailableSlots(
            @Param("doctorStaffId") String doctorStaffId,
            @Param("workDate") LocalDate workDate);

    /**
     * Lấy danh sách slot khả dụng cho luồng walk-in của lễ tân.
     * Nới lỏng hơn patient: chấp nhận confirmStatus=SELF(0) lẫn CONFIRMED(2),
     * vì lễ tân biết bác sĩ đang có mặt ngay cả khi slot chưa qua duyệt admin.
     * Lọc thêm theo serviceId nếu được truyền (null = tất cả dịch vụ).
     * Chỉ lấy slot còn chỗ (current_slots < max_slots) và đang active.
     */
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "LEFT JOIN FETCH d.department dept " +
            "JOIN FETCH ds.service svc " +
            "LEFT JOIN FETCH ds.room r " +
            "WHERE ds.workDate = :workDate " +
            "AND ds.confirmStatus IN (0, 2) " +
            "AND ds.status = 0 " +
            "AND ds.currentSlots < ds.maxSlots " +
            "AND ds.active = true " +
            "AND (:serviceId IS NULL OR svc.serviceId = :serviceId) " +
            "ORDER BY ds.startTime ASC")
    List<DoctorSchedule> findWalkInAvailableSlots(
            @Param("workDate") LocalDate workDate,
            @Param("serviceId") Integer serviceId);

}
