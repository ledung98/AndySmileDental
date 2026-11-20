package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Invoice;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.NativeQuery;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import jakarta.persistence.LockModeType;

public interface InvoiceRepository extends JpaRepository<Invoice, String> {

    // Khóa Invoice trong lúc hoàn tất thanh toán để callback hoặc request lặp không cập nhật hai lần.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Invoice i WHERE i.invoiceId = :invoiceId")
    Optional<Invoice> findByIdForPaymentCompletion(@Param("invoiceId") String invoiceId);

    // Khóa Invoice chính của Booking khi bác sĩ chốt khoản thu để tránh hai command chạy đồng thời.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Invoice i WHERE i.booking.bookingId = :bookingId AND i.deposit = false AND i.status IN (0, 1, 2)")
    Optional<Invoice> findMainByBookingIdWithLock(@Param("bookingId") String bookingId);

    // Tổng hợp doanh thu Invoice PAID theo tháng của một năm dựa trên thời điểm thu tiền thực tế.
    @Query("""
        SELECT EXTRACT(MONTH FROM i.paidAt), COALESCE(SUM(i.finalAmount), 0)
        FROM Invoice i
        WHERE i.status = 2
          AND i.paidAt >= :startDateTime
          AND i.paidAt < :endDateTime
        GROUP BY EXTRACT(MONTH FROM i.paidAt)
        ORDER BY EXTRACT(MONTH FROM i.paidAt)
        """)
    List<Object[]> sumPaidRevenueGroupByMonth(
            @Param("startDateTime") LocalDateTime startDateTime,
            @Param("endDateTime") LocalDateTime endDateTime);

    // Tính doanh thu từ invoice PAID trong khoảng thời gian thu tiền thực tế.
    @Query("""
        SELECT COALESCE(SUM(i.finalAmount), 0)
        FROM Invoice i
        WHERE i.status = 2
          AND i.paidAt >= :startDateTime
          AND i.paidAt < :endDateTime
        """)
    BigDecimal sumPaidRevenueByPaidAtRange(
            @Param("startDateTime") LocalDateTime startDateTime,
            @Param("endDateTime") LocalDateTime endDateTime);

    // Tính doanh thu PAID đóng góp của riêng một bác sĩ theo thời điểm thu tiền thực tế.
    @Query("""
        SELECT COALESCE(SUM(i.finalAmount), 0) FROM Invoice i
        JOIN i.booking b JOIN b.doctorSchedule ds
        WHERE i.status = 2 AND ds.doctor.staffId = :staffId
          AND i.paidAt >= :startDateTime AND i.paidAt < :endDateTime
        """)
    BigDecimal sumPaidRevenueByDoctorAndPaidAtRange(@Param("staffId") String staffId,
                                                     @Param("startDateTime") LocalDateTime startDateTime,
                                                     @Param("endDateTime") LocalDateTime endDateTime);

    // Lấy invoice PENDING mới chuyển trạng thái gần nhất để hiển thị bảng chờ thu của dashboard.
    Page<Invoice> findByStatusOrderByUpdatedAtDesc(int status, Pageable pageable);

    // Đếm và cộng tổng tiền invoice PENDING để hiển thị stat card thu ngân thời gian thực.
    @Query("SELECT COUNT(i), COALESCE(SUM(i.finalAmount), 0) FROM Invoice i WHERE i.status = 1")
    List<Object[]> summarizePendingInvoices();

    // Lấy invoice PENDING lâu nhất trước, không fetch collection items để database áp dụng Pageable chính xác.
    @Query("""
        SELECT DISTINCT i FROM Invoice i
        JOIN FETCH i.booking b
        JOIN FETCH b.patientProfile pp
        JOIN FETCH pp.patient
        JOIN FETCH b.doctorSchedule ds
        JOIN FETCH ds.doctor
        WHERE i.status = 1
        ORDER BY i.updatedAt ASC
        """)
    List<Invoice> findReceptionistPendingInvoices(Pageable pageable);

    // Lấy invoice PAID mới nhất để ghép vào feed hoạt động dashboard.
    Page<Invoice> findByStatusOrderByPaidAtDesc(int status, Pageable pageable);

    // Lấy bác sĩ có doanh thu PAID cao nhất trong khoảng thời gian thu tiền, trả về thông tin bác sĩ và doanh thu.
    @Query("""
        SELECT ds.doctor.staffId, ds.doctor.fullName, ds.doctor.avatarUrl,
               COALESCE(SUM(i.finalAmount), 0)
        FROM Invoice i
        JOIN i.booking b
        JOIN b.doctorSchedule ds
        WHERE i.status = 2
          AND i.paidAt >= :startDateTime
          AND i.paidAt < :endDateTime
        GROUP BY ds.doctor.staffId, ds.doctor.fullName, ds.doctor.avatarUrl
        ORDER BY COALESCE(SUM(i.finalAmount), 0) DESC
        """)
    List<Object[]> findTopDoctorsByPaidRevenue(
            @Param("startDateTime") LocalDateTime startDateTime,
            @Param("endDateTime") LocalDateTime endDateTime,
            Pageable pageable);

    // Lấy tất cả invoice của một booking
    List<Invoice> findByBooking_BookingId(String bookingId);

    // Lấy invoice chính (duy nhất) của booking — mỗi booking chỉ có tối đa 1 invoice
    Optional<Invoice> findByBooking_BookingIdAndDepositFalse(String bookingId);

    /** Lấy Invoice còn hiệu lực, bỏ qua lịch sử đã hủy để bác sĩ lập lại khoản thu. */
    @Query("SELECT i FROM Invoice i WHERE i.booking.bookingId = :bookingId AND i.deposit = false AND i.status IN (0, 1, 2)")
    Optional<Invoice> findActiveByBookingId(@Param("bookingId") String bookingId);

    /** Cộng tiền thực thu của các Invoice liên kết buổi điều trị trong một kế hoạch. */
    @Query("SELECT COALESCE(SUM(i.finalAmount), 0) FROM Invoice i WHERE i.status = 2 AND i.treatmentSession.treatmentPlan.treatmentPlanId = :planId")
    BigDecimal sumPaidSessionInvoicesByPlanId(@Param("planId") String planId);

    // Danh sách invoice đang PENDING (1) phục vụ trang Thu ngân, lọc theo tên bệnh nhân hoặc booking_code
    // và tùy chọn lọc theo ngày chốt hóa đơn (createdAt).
    @NativeQuery(value = """
        SELECT i.* FROM invoice i
        JOIN booking b ON b.booking_id = i.booking_id
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        WHERE i.status = 1
          AND (CAST(:keyword AS text) IS NULL
               OR p.full_name ILIKE CONCAT('%', :keyword, '%')
               OR b.booking_code ILIKE CONCAT('%', :keyword, '%'))
          AND (CAST(:date AS text) IS NULL OR CAST(i.created_at AS date) = CAST(:date AS date))
        ORDER BY i.updated_at ASC
        """,
        countQuery = """
        SELECT COUNT(*) FROM invoice i
        JOIN booking b ON b.booking_id = i.booking_id
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        WHERE i.status = 1
          AND (CAST(:keyword AS text) IS NULL
               OR p.full_name ILIKE CONCAT('%', :keyword, '%')
               OR b.booking_code ILIKE CONCAT('%', :keyword, '%'))
          AND (CAST(:date AS text) IS NULL OR CAST(i.created_at AS date) = CAST(:date AS date))
        """)
    Page<Invoice> findPendingInvoices(@Param("keyword") String keyword, @Param("date") LocalDate date, Pageable pageable);

    // Danh sách invoice đã PAID (2), phục vụ tab "Đã thu" của trang Thu ngân — lọc theo tên/booking_code và tùy chọn theo ngày thu (paidAt).
    @NativeQuery(value = """
        SELECT i.* FROM invoice i
        JOIN booking b ON b.booking_id = i.booking_id
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        WHERE i.status = 2
          AND (CAST(:keyword AS text) IS NULL
               OR p.full_name ILIKE CONCAT('%', :keyword, '%')
               OR b.booking_code ILIKE CONCAT('%', :keyword, '%'))
          AND (CAST(:date AS text) IS NULL OR CAST(i.paid_at AS date) = CAST(:date AS date))
        ORDER BY i.paid_at DESC
        """,
        countQuery = """
        SELECT COUNT(*) FROM invoice i
        JOIN booking b ON b.booking_id = i.booking_id
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        WHERE i.status = 2
          AND (CAST(:keyword AS text) IS NULL
               OR p.full_name ILIKE CONCAT('%', :keyword, '%')
               OR b.booking_code ILIKE CONCAT('%', :keyword, '%'))
          AND (CAST(:date AS text) IS NULL OR CAST(i.paid_at AS date) = CAST(:date AS date))
        """)
    Page<Invoice> findPaidInvoices(@Param("keyword") String keyword, @Param("date") LocalDate date, Pageable pageable);
}

