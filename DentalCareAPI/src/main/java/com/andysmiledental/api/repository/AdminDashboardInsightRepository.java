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

    // Kết quả lịch hẹn theo từng bác sĩ trong khoảng ngày khám: [staffId, fullName, avatarUrl, số ca đã khám xong (4, 7), số ca hủy (5), số ca vắng (6)].
    // Bỏ lịch PENDING và BOOKED chưa đến ngày chốt vì chưa có kết quả.
    @Query("""
        SELECT d.staffId, d.fullName, d.avatarUrl,
               SUM(CASE WHEN b.bookingStatus IN (4, 7) THEN 1 ELSE 0 END),
               SUM(CASE WHEN b.bookingStatus = 5 THEN 1 ELSE 0 END),
               SUM(CASE WHEN b.bookingStatus = 6 THEN 1 ELSE 0 END)
        FROM Booking b
        JOIN b.doctorSchedule ds
        JOIN ds.doctor d
        WHERE ds.workDate BETWEEN :fromDate AND :toDate
          AND b.bookingStatus IN (4, 5, 6, 7)
        GROUP BY d.staffId, d.fullName, d.avatarUrl
        """)
    List<Object[]> summarizeOutcomesByDoctor(@Param("fromDate") LocalDate fromDate, @Param("toDate") LocalDate toDate);

    // Thời gian khám trung bình (phút) theo từng bác sĩ trong khoảng ngày khám: [staffId, trung bình phút]
    @Query(value = """
        SELECT ds.doctor_staff_id, AVG(EXTRACT(EPOCH FROM (b.clinical_completed_at - b.in_progress_at)) / 60.0)
        FROM booking b
        JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        WHERE ds.work_date BETWEEN :fromDate AND :toDate
          AND b.in_progress_at IS NOT NULL
          AND b.clinical_completed_at IS NOT NULL
          AND b.clinical_completed_at >= b.in_progress_at
        GROUP BY ds.doctor_staff_id
        """, nativeQuery = true)
    List<Object[]> averageExamMinutesByDoctor(@Param("fromDate") LocalDate fromDate, @Param("toDate") LocalDate toDate);

    // Điểm đánh giá trung bình theo từng bác sĩ cho đánh giá tạo trong khoảng thời gian: [staffId, trung bình, số đánh giá]
    @Query("""
        SELECT r.doctor.staffId, AVG(r.ratingScore), COUNT(r)
        FROM Rating r
        WHERE r.createdAt >= :from AND r.createdAt < :to
        GROUP BY r.doctor.staffId
        """)
    List<Object[]> averageRatingByDoctor(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // Đếm ca đã khám xong (DONE 4 hoặc WAITING_PAYMENT 7) có ngày khám trong khoảng
    @Query("""
        SELECT COUNT(b) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE b.bookingStatus IN (4, 7)
          AND ds.workDate BETWEEN :fromDate AND :toDate
        """)
    long countFinishedBookings(@Param("fromDate") LocalDate fromDate, @Param("toDate") LocalDate toDate);

    // Đếm ca đã khám xong chưa có hồ sơ bệnh án hoặc hồ sơ chưa có chẩn đoán cuối
    @Query("""
        SELECT COUNT(b) FROM Booking b
        JOIN b.doctorSchedule ds
        WHERE b.bookingStatus IN (4, 7)
          AND ds.workDate BETWEEN :fromDate AND :toDate
          AND NOT EXISTS (
              SELECT 1 FROM MedicalRecord mr
              WHERE mr.booking = b
                AND mr.finalDiagnosis IS NOT NULL
                AND LENGTH(TRIM(mr.finalDiagnosis)) > 0
          )
        """)
    long countIncompleteRecords(@Param("fromDate") LocalDate fromDate, @Param("toDate") LocalDate toDate);

    // Tổng hợp đánh giá tạo trong khoảng thời gian: [số đánh giá, điểm trung bình hoặc null, số đánh giá từ 1 đến maxScore sao]
    @Query("""
        SELECT COUNT(r), AVG(r.ratingScore),
               COALESCE(SUM(CASE WHEN r.ratingScore <= :maxScore THEN 1 ELSE 0 END), 0)
        FROM Rating r
        WHERE r.createdAt >= :from AND r.createdAt < :to
        """)
    List<Object[]> summarizeRatings(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to,
                                    @Param("maxScore") int maxScore);

    // Gom hoá đơn đã thu (PAID 2) theo phương thức thanh toán trong khoảng paidAt: [paymentMethod, số hoá đơn, tổng finalAmount]
    @Query("""
        SELECT i.paymentMethod, COUNT(i), COALESCE(SUM(i.finalAmount), 0)
        FROM Invoice i
        WHERE i.status = 2
          AND i.paidAt >= :from AND i.paidAt < :to
        GROUP BY i.paymentMethod
        """)
    List<Object[]> sumPaidByPaymentMethod(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    // Đếm bệnh nhân hôm nay đang ở trạng thái đã check-in (2) mà check-in từ trước mốc thời gian, tức đang chờ khám quá lâu.
    // Chặn từ đầu ngày để ca check-in sót của các ngày trước không bị tính là đang chờ.
    @Query("""
        SELECT COUNT(b) FROM Booking b
        WHERE b.bookingStatus = 2
          AND b.checkedInAt IS NOT NULL
          AND b.checkedInAt >= :startOfDay
          AND b.checkedInAt < :before
        """)
    long countLongWaitingCheckedIn(@Param("startOfDay") LocalDateTime startOfDay, @Param("before") LocalDateTime before);

    // Thời gian chờ trung bình (phút) từ check-in đến vào ghế của các ca check-in trong khoảng [fromTime, toTime).
    // Native query vì JPQL không trừ hai mốc thời gian. Trả về một dòng [trung bình phút hoặc null, số ca].
    @Query(value = """
        SELECT AVG(EXTRACT(EPOCH FROM (b.in_progress_at - b.checked_in_at)) / 60.0), COUNT(*)
        FROM booking b
        WHERE b.checked_in_at >= :fromTime
          AND b.checked_in_at < :toTime
          AND b.in_progress_at IS NOT NULL
          AND b.in_progress_at >= b.checked_in_at
        """, nativeQuery = true)
    List<Object[]> averageWaitMinutes(@Param("fromTime") LocalDateTime fromTime,
                                      @Param("toTime") LocalDateTime toTime);

    // Thời gian khám trung bình (phút) từ vào ghế đến khi bác sĩ chốt chuyên môn, các ca vào ghế trong [fromTime, toTime).
    // Trả về một dòng [trung bình phút hoặc null, số ca].
    @Query(value = """
        SELECT AVG(EXTRACT(EPOCH FROM (b.clinical_completed_at - b.in_progress_at)) / 60.0), COUNT(*)
        FROM booking b
        WHERE b.in_progress_at >= :fromTime
          AND b.in_progress_at < :toTime
          AND b.clinical_completed_at IS NOT NULL
          AND b.clinical_completed_at >= b.in_progress_at
        """, nativeQuery = true)
    List<Object[]> averageExamMinutes(@Param("fromTime") LocalDateTime fromTime,
                                      @Param("toTime") LocalDateTime toTime);

    // Cộng số chỗ tối đa và số chỗ đã đặt theo ngày của các lịch bác sĩ còn hiệu lực và đã được duyệt
    // (confirmStatus 0 SELF hoặc 2 CONFIRMED), bỏ lịch đã huỷ (status 3). Trả về [workDate, tổng maxSlots, tổng currentSlots].
    @Query("""
        SELECT ds.workDate, SUM(ds.maxSlots), SUM(ds.currentSlots)
        FROM DoctorSchedule ds
        WHERE ds.workDate >= :fromDate
          AND ds.workDate <= :toDate
          AND ds.active = true
          AND ds.status <> 3
          AND ds.confirmStatus IN (0, 2)
        GROUP BY ds.workDate
        ORDER BY ds.workDate
        """)
    List<Object[]> sumSlotsByDate(@Param("fromDate") LocalDate fromDate, @Param("toDate") LocalDate toDate);

    // Tổng hợp kế hoạch ACTIVE (0) còn tiền chưa thu: [số kế hoạch, tổng (totalAmount trừ amountPaid), null khi không có kế hoạch nào]
    @Query("""
        SELECT COUNT(tp), SUM(tp.totalAmount - tp.amountPaid)
        FROM TreatmentPlan tp
        WHERE tp.status = 0
          AND tp.totalAmount > tp.amountPaid
        """)
    List<Object[]> summarizeOutstandingTreatmentPlans();

    // Đếm lịch làm việc đang chờ Admin duyệt (confirmStatus 1) từ hôm nay trở đi
    @Query("""
        SELECT COUNT(ds) FROM DoctorSchedule ds
        WHERE ds.confirmStatus = 1
          AND ds.active = true
          AND ds.workDate >= :today
        """)
    long countPendingScheduleApprovals(@Param("today") LocalDate today);
}
