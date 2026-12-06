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
import java.util.List;

public interface DoctorScheduleRepository extends JpaRepository<DoctorSchedule, String> {

    // Lấy danh sách lịch theo confirm_status, hỗ trợ phân trang
    Page<DoctorSchedule> findByConfirmStatus(Integer confirmStatus, Pageable pageable);

    // Lấy lịch chờ duyệt không có filter tùy chọn.
    // Dùng native SQL để tránh lỗi bind tham số boolean trong JPQL trên PostgreSQL (rule 6B).
    @Query(value = """
        SELECT ds.* FROM doctor_schedule ds
        INNER JOIN staff d ON ds.doctor_staff_id = d.staff_id
        LEFT JOIN department dept ON d.department_id = dept.department_id
        INNER JOIN dental_service svc ON ds.service_id = svc.service_id
        LEFT JOIN room r ON ds.room_id = r.room_id
        WHERE ds.confirm_status = :confirmStatus
          AND ((:expiredOnly = true AND ds.work_date < :today) OR (:expiredOnly = false AND ds.work_date >= :today))
        ORDER BY ds.work_date ASC, ds.start_time ASC
        """, nativeQuery = true,
        countQuery = """
        SELECT COUNT(*) FROM doctor_schedule ds
        WHERE ds.confirm_status = :confirmStatus
          AND ((:expiredOnly = true AND ds.work_date < :today) OR (:expiredOnly = false AND ds.work_date >= :today))
        """)
    Page<DoctorSchedule> findPendingByExpiry(
            @Param("confirmStatus") Integer confirmStatus,
            @Param("today") LocalDate today,
            @Param("expiredOnly") boolean expiredOnly,
            Pageable pageable);

    // Lấy lịch chờ duyệt theo ngày cụ thể.
    // Dùng native SQL để tránh lỗi bind tham số boolean trong JPQL trên PostgreSQL (rule 6B).
    @Query(value = """
        SELECT ds.* FROM doctor_schedule ds
        INNER JOIN staff d ON ds.doctor_staff_id = d.staff_id
        LEFT JOIN department dept ON d.department_id = dept.department_id
        INNER JOIN dental_service svc ON ds.service_id = svc.service_id
        LEFT JOIN room r ON ds.room_id = r.room_id
        WHERE ds.confirm_status = :confirmStatus AND ds.work_date = :workDate
          AND ((:expiredOnly = true AND ds.work_date < :today) OR (:expiredOnly = false AND ds.work_date >= :today))
        ORDER BY ds.work_date ASC, ds.start_time ASC
        """, nativeQuery = true,
        countQuery = """
        SELECT COUNT(*) FROM doctor_schedule ds
        WHERE ds.confirm_status = :confirmStatus AND ds.work_date = :workDate
          AND ((:expiredOnly = true AND ds.work_date < :today) OR (:expiredOnly = false AND ds.work_date >= :today))
        """)
    Page<DoctorSchedule> findPendingByDateAndExpiry(
            @Param("confirmStatus") Integer confirmStatus,
            @Param("workDate") LocalDate workDate,
            @Param("today") LocalDate today,
            @Param("expiredOnly") boolean expiredOnly,
            Pageable pageable);

    // Lấy lịch chờ duyệt theo khoa cụ thể.
    // Dùng native SQL để tránh lỗi bind tham số boolean trong JPQL trên PostgreSQL (rule 6B).
    @Query(value = """
        SELECT ds.* FROM doctor_schedule ds
        INNER JOIN staff d ON ds.doctor_staff_id = d.staff_id
        LEFT JOIN department dept ON d.department_id = dept.department_id
        INNER JOIN dental_service svc ON ds.service_id = svc.service_id
        LEFT JOIN room r ON ds.room_id = r.room_id
        WHERE ds.confirm_status = :confirmStatus AND dept.department_id = :departmentId
          AND ((:expiredOnly = true AND ds.work_date < :today) OR (:expiredOnly = false AND ds.work_date >= :today))
        ORDER BY ds.work_date ASC, ds.start_time ASC
        """, nativeQuery = true,
        countQuery = """
        SELECT COUNT(*) FROM doctor_schedule ds
        INNER JOIN staff d ON ds.doctor_staff_id = d.staff_id
        LEFT JOIN department dept ON d.department_id = dept.department_id
        WHERE ds.confirm_status = :confirmStatus AND dept.department_id = :departmentId
          AND ((:expiredOnly = true AND ds.work_date < :today) OR (:expiredOnly = false AND ds.work_date >= :today))
        """)
    Page<DoctorSchedule> findPendingByDepartmentAndExpiry(
            @Param("confirmStatus") Integer confirmStatus,
            @Param("departmentId") Integer departmentId,
            @Param("today") LocalDate today,
            @Param("expiredOnly") boolean expiredOnly,
            Pageable pageable);

    // Lấy lịch chờ duyệt khi có đủ filter ngày và khoa.
    // Dùng native SQL để tránh lỗi bind tham số boolean trong JPQL trên PostgreSQL (rule 6B).
    @Query(value = """
        SELECT ds.* FROM doctor_schedule ds
        INNER JOIN staff d ON ds.doctor_staff_id = d.staff_id
        LEFT JOIN department dept ON d.department_id = dept.department_id
        INNER JOIN dental_service svc ON ds.service_id = svc.service_id
        LEFT JOIN room r ON ds.room_id = r.room_id
        WHERE ds.confirm_status = :confirmStatus AND ds.work_date = :workDate
          AND dept.department_id = :departmentId
          AND ((:expiredOnly = true AND ds.work_date < :today) OR (:expiredOnly = false AND ds.work_date >= :today))
        ORDER BY ds.work_date ASC, ds.start_time ASC
        """, nativeQuery = true,
        countQuery = """
        SELECT COUNT(*) FROM doctor_schedule ds
        INNER JOIN staff d ON ds.doctor_staff_id = d.staff_id
        LEFT JOIN department dept ON d.department_id = dept.department_id
        WHERE ds.confirm_status = :confirmStatus AND ds.work_date = :workDate
          AND dept.department_id = :departmentId
          AND ((:expiredOnly = true AND ds.work_date < :today) OR (:expiredOnly = false AND ds.work_date >= :today))
        """)
    Page<DoctorSchedule> findPendingByDateDepartmentAndExpiry(
            @Param("confirmStatus") Integer confirmStatus,
            @Param("workDate") LocalDate workDate,
            @Param("departmentId") Integer departmentId,
            @Param("today") LocalDate today,
            @Param("expiredOnly") boolean expiredOnly,
            Pageable pageable);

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

    // Kiểm tra slot có booking đang active không (BOOKED=1, CHECKED_IN=2, IN_PROGRESS=3)
    @Query("""
        SELECT COUNT(b) FROM Booking b
        WHERE b.doctorSchedule.doctorScheduleId = :scheduleId
          AND b.bookingStatus IN (1, 2, 3)
        """)
    long countActiveBookings(@Param("scheduleId") String scheduleId);

    /*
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

    /*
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

    // Slot còn chỗ của một dịch vụ trong khoảng ngày, dùng cho dải ngày và lịch tháng ở luồng đặt lịch.
    // Cùng điều kiện với findAvailableSlots, chỉ thay một ngày bằng khoảng ngày.
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "WHERE ds.service.serviceId = :serviceId " +
            "AND ds.workDate BETWEEN :fromDate AND :toDate " +
            "AND ds.confirmStatus = 2 " +
            "AND ds.status = 0 " +
            "AND ds.currentSlots < ds.maxSlots " +
            "AND ds.active = true " +
            "AND (:doctorStaffId IS NULL OR d.staffId = :doctorStaffId) " +
            "ORDER BY ds.workDate ASC, ds.startTime ASC")
    List<DoctorSchedule> findAvailableSlotsInRange(
            @Param("serviceId") Integer serviceId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            @Param("doctorStaffId") String doctorStaffId);

    // Slot còn chỗ của một bác sĩ trong khoảng ngày, mọi dịch vụ, cho trang bác sĩ public.
    // Cùng điều kiện còn chỗ với findAvailableSlots; khung đã bắt đầu được loại ở tầng service.
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "LEFT JOIN FETCH ds.room r " +
            "JOIN FETCH ds.service svc " +
            "WHERE d.staffId = :doctorStaffId " +
            "AND ds.workDate BETWEEN :fromDate AND :toDate " +
            "AND ds.confirmStatus = 2 " +
            "AND ds.status = 0 " +
            "AND ds.currentSlots < ds.maxSlots " +
            "AND ds.active = true " +
            "ORDER BY ds.workDate ASC, ds.startTime ASC")
    List<DoctorSchedule> findAvailableSlotsByDoctorInRange(
            @Param("doctorStaffId") String doctorStaffId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate);

    // Ngày xa nhất đã có lịch đã duyệt cho dịch vụ (kể cả đã đầy), để phân biệt "Chưa mở" với "Hết chỗ"
    @Query("SELECT MAX(ds.workDate) FROM DoctorSchedule ds " +
            "WHERE ds.service.serviceId = :serviceId " +
            "AND ds.confirmStatus = 2 " +
            "AND ds.active = true " +
            "AND (:doctorStaffId IS NULL OR ds.doctor.staffId = :doctorStaffId)")
    LocalDate findLastOpenDate(
            @Param("serviceId") Integer serviceId,
            @Param("doctorStaffId") String doctorStaffId);

    /*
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

    /*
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

    /*
     * Lấy slot theo id, fetch sẵn doctor và service để tránh N+1 query.
     * Dùng trong createBooking để validate và lấy thông tin đầy đủ.
     */
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "JOIN FETCH ds.service svc " +
            "LEFT JOIN FETCH ds.room r " +
            "WHERE ds.doctorScheduleId = :id AND ds.active = true")
    Optional<DoctorSchedule> findByIdWithDetails(@Param("id") String id);

    /*
     * Lấy danh sách slot còn chỗ cùng ngày cùng bác sĩ, khác slot hiện tại — dùng cho dời lịch khẩn cấp.
     * Chấp nhận cả confirmStatus=SELF(0) và CONFIRMED(2) vì lễ tân biết bác sĩ đang có mặt.
     * Loại trừ slot đang giữ của booking hiện tại (excludeScheduleId) để tránh hiển thị slot không đổi được gì.
     * BR-007: chỉ lấy slot cùng dịch vụ và bắt đầu từ fromTime trở đi, để người đến trễ không được
     * chuyển sang khung đã qua rồi nhảy lên đầu hàng.
     */
    @Query("SELECT ds FROM DoctorSchedule ds " +
            "JOIN FETCH ds.doctor d " +
            "LEFT JOIN FETCH ds.room r " +
            "JOIN FETCH ds.service svc " +
            "WHERE d.staffId = :doctorStaffId " +
            "AND ds.workDate = :workDate " +
            "AND svc.serviceId = :serviceId " +
            "AND ds.startTime >= :fromTime " +
            "AND ds.confirmStatus IN (0, 2) " +
            "AND ds.status = 0 " +
            "AND ds.currentSlots < ds.maxSlots " +
            "AND ds.active = true " +
            "AND ds.doctorScheduleId <> :excludeScheduleId " +
            "ORDER BY ds.startTime ASC")
    List<DoctorSchedule> findAvailableSlotsForEmergencyReschedule(
            @Param("doctorStaffId") String doctorStaffId,
            @Param("workDate") LocalDate workDate,
            @Param("excludeScheduleId") String excludeScheduleId,
            @Param("serviceId") Integer serviceId,
            @Param("fromTime") LocalTime fromTime);

    /*
     * Lấy slot theo id kèm Pessimistic Write Lock — dùng trong createBooking để ngăn race condition.
     * Khi thread A đang giữ lock, thread B phải đợi đến khi transaction A commit/rollback mới được đọc.
     * Không dùng JOIN FETCH ở đây vì PESSIMISTIC_WRITE không tương thích với fetch join nhiều bảng trong một số DB.
     * Sau khi lấy được entity, lazy load doctor/service/room vẫn hoạt động bình thường trong cùng transaction.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT ds FROM DoctorSchedule ds WHERE ds.doctorScheduleId = :id AND ds.active = true")
    Optional<DoctorSchedule> findByIdWithLock(@Param("id") String id);

    // Lấy toàn bộ khung còn hoạt động của bác sĩ trong ngày để lễ tân xem lịch.
    @Query("SELECT ds FROM DoctorSchedule ds JOIN FETCH ds.doctor d " +
            "JOIN FETCH ds.service svc LEFT JOIN FETCH ds.room r " +
            "WHERE d.staffId = :doctorStaffId AND ds.workDate = :workDate " +
            "AND ds.active = true AND ds.status <> 3 " +
            "ORDER BY ds.startTime ASC, ds.doctorScheduleId ASC")
    List<DoctorSchedule> findDailyBoardSlotsForDoctor(@Param("doctorStaffId") String doctorStaffId,
                                                       @Param("workDate") LocalDate workDate);

    // Lấy khung cùng dịch vụ của bác sĩ khác để gợi ý chuyển bác sĩ.
    @Query("SELECT ds FROM DoctorSchedule ds JOIN FETCH ds.doctor d " +
            "JOIN FETCH ds.service svc LEFT JOIN FETCH ds.room r " +
            "WHERE d.staffId <> :doctorStaffId AND ds.workDate = :workDate " +
            "AND svc.serviceId = :serviceId AND ds.active = true AND ds.status <> 3 " +
            "ORDER BY ds.startTime ASC, ds.doctorScheduleId ASC")
    List<DoctorSchedule> findDailyBoardSlotsForOtherDoctors(@Param("doctorStaffId") String doctorStaffId,
                                                              @Param("workDate") LocalDate workDate,
                                                              @Param("serviceId") Integer serviceId);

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

    /*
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
