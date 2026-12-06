package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.TreatmentSession;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Các truy vấn chỉ đọc phục vụ dashboard Admin bản v2 (vận hành hôm nay, giờ cao điểm,
 * doanh thu theo dịch vụ, điều trị dài hạn). Tách riêng để không làm phình các repository nghiệp vụ.
 */
public interface AdminDashboardInsightRepository extends Repository<Booking, String> {

    // Đếm lịch hẹn đã gắn slot trong một ngày khám theo từng trạng thái: [bookingStatus, count]
    @Query("""
        SELECT b.bookingStatus, COUNT(b) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.workDate = :workDate
        GROUP BY b.bookingStatus
        """)
    List<Object[]> countBookingsByStatusOnDate(@Param("workDate") LocalDate workDate);

    // Lấy tên các phòng đang có ca IN_PROGRESS (3) trong ngày, mỗi phòng một lần
    @Query("""
        SELECT DISTINCT r.roomName FROM Booking b
        JOIN b.doctorSchedule ds
        JOIN ds.room r
        WHERE ds.workDate = :workDate
          AND b.bookingStatus = 3
        ORDER BY r.roomName
        """)
    List<String> findRoomNamesInUse(@Param("workDate") LocalDate workDate);

    // Đếm số phòng khám đang hoạt động để tính tỉ lệ phòng đang dùng
    @Query("SELECT COUNT(r) FROM Room r WHERE r.active = true AND r.deleted = false")
    long countActiveRooms();

    // Đếm invoice PENDING (1) đã chờ từ trước mốc thời gian, dùng cảnh báo hoá đơn chờ quá lâu
    @Query("SELECT COUNT(i) FROM Invoice i WHERE i.status = 1 AND i.updatedAt < :before")
    long countPendingInvoicesSince(@Param("before") LocalDateTime before);

    // Đếm lịch hẹn theo thứ trong tuần (ISO, 1 = thứ Hai) và giờ bắt đầu slot, bỏ lịch PENDING (0) và CANCELLED (5).
    // Native query vì JPQL không có EXTRACT(ISODOW) trên PostgreSQL. Trả về [dayOfWeek, hour, count].
    @Query(value = """
        SELECT CAST(EXTRACT(ISODOW FROM ds.work_date) AS integer) AS dow,
               CAST(EXTRACT(HOUR FROM ds.start_time) AS integer) AS hr,
               COUNT(*) AS total
        FROM booking b
        JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        WHERE ds.work_date >= :startDate
          AND ds.work_date < :endDate
          AND b.booking_status NOT IN (0, 5)
        GROUP BY dow, hr
        """, nativeQuery = true)
    List<Object[]> countBookingsByWeekdayAndHour(@Param("startDate") LocalDate startDate,
                                                @Param("endDate") LocalDate endDate);

    // Cộng doanh thu dòng hoá đơn PAID (2) theo dịch vụ trong khoảng paidAt, kèm số lượt khám khác nhau.
    // LEFT JOIN booking vì invoice trả góp có thể không gắn booking. Trả về [serviceName, revenue, bookingCount].
    @Query("""
        SELECT s.serviceName, SUM(ii.subtotal), COUNT(DISTINCT bk.bookingId)
        FROM InvoiceItem ii
        JOIN ii.invoice i
        JOIN ii.service s
        LEFT JOIN i.booking bk
        WHERE i.status = 2
          AND i.paidAt >= :fromTime
          AND i.paidAt < :toTime
        GROUP BY s.serviceName
        ORDER BY SUM(ii.subtotal) DESC
        """)
    List<Object[]> sumPaidRevenueByService(@Param("fromTime") LocalDateTime fromTime,
                                           @Param("toTime") LocalDateTime toTime,
                                           Pageable pageable);

    // Đếm kế hoạch điều trị ACTIVE (0) theo loại: [planType, count], planType 0=BRACES 1=IMPLANT 2=OTHER
    @Query("""
        SELECT tp.planType, COUNT(tp) FROM TreatmentPlan tp
        WHERE tp.status = 0
        GROUP BY tp.planType
        """)
    List<Object[]> countActiveTreatmentPlansByType();

    // Đếm kế hoạch ACTIVE có buổi điều trị PENDING (0) dự kiến trong khoảng ngày, mỗi kế hoạch tính một lần
    @Query("""
        SELECT COUNT(DISTINCT tp.treatmentPlanId) FROM TreatmentSession ts
        JOIN ts.treatmentPlan tp
        WHERE tp.status = 0
          AND ts.status = 0
          AND ts.plannedDate >= :fromDate
          AND ts.plannedDate <= :toDate
        """)
    long countPlansWithSessionDueBetween(@Param("fromDate") LocalDate fromDate,
                                         @Param("toDate") LocalDate toDate);

    // Đếm kế hoạch ACTIVE có buổi PENDING đã quá ngày dự kiến mà chưa thực hiện
    @Query("""
        SELECT COUNT(DISTINCT tp.treatmentPlanId) FROM TreatmentSession ts
        JOIN ts.treatmentPlan tp
        WHERE tp.status = 0
          AND ts.status = 0
          AND ts.plannedDate < :today
        """)
    long countPlansWithOverdueSession(@Param("today") LocalDate today);

    // Lấy các buổi PENDING có ngày dự kiến của kế hoạch ACTIVE, sớm nhất trước, kèm hồ sơ bệnh nhân để hiển thị
    @Query("""
        SELECT ts FROM TreatmentSession ts
        JOIN FETCH ts.treatmentPlan tp
        JOIN FETCH tp.patientProfile pp
        JOIN FETCH pp.patient
        WHERE tp.status = 0
          AND ts.status = 0
          AND ts.plannedDate IS NOT NULL
        ORDER BY ts.plannedDate ASC
        """)
    List<TreatmentSession> findUpcomingPendingSessions(Pageable pageable);

    // Doanh thu hoá đơn PAID (2) theo ngày thu tiền thực tế trong khoảng [fromTime, toTime): [ngày, tổng finalAmount].
    // Native query vì cần CAST sang date để nhóm theo ngày.
    @Query(value = """
        SELECT CAST(i.paid_at AS date) AS paid_day, COALESCE(SUM(i.final_amount), 0) AS revenue
        FROM invoice i
        WHERE i.status = 2
          AND i.paid_at >= :fromTime
          AND i.paid_at < :toTime
        GROUP BY CAST(i.paid_at AS date)
        """, nativeQuery = true)
    List<Object[]> sumPaidRevenueByDay(@Param("fromTime") LocalDateTime fromTime,
                                       @Param("toTime") LocalDateTime toTime);

    // Đếm lịch đã có kết quả cuối (DONE 4, CANCELLED 5, NO_SHOW 6) theo ngày khám và trạng thái trong khoảng ngày
    // bao gồm hai đầu: [workDate, bookingStatus, count]. Chỉ tính lịch đã gắn slot (INNER JOIN doctorSchedule).
    @Query("""
        SELECT ds.workDate, b.bookingStatus, COUNT(b)
        FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE ds.workDate >= :fromDate
          AND ds.workDate <= :toDate
          AND b.bookingStatus IN (4, 5, 6)
        GROUP BY ds.workDate, b.bookingStatus
        """)
    List<Object[]> countFinalizedBookingsByDateAndStatus(@Param("fromDate") LocalDate fromDate,
                                                         @Param("toDate") LocalDate toDate);

    // Đếm lịch làm việc đang chờ Admin duyệt (confirmStatus 1) từ hôm nay trở đi
    @Query("""
        SELECT COUNT(ds) FROM DoctorSchedule ds
        WHERE ds.confirmStatus = 1
          AND ds.active = true
          AND ds.workDate >= :today
        """)
    long countPendingScheduleApprovals(@Param("today") LocalDate today);
}
