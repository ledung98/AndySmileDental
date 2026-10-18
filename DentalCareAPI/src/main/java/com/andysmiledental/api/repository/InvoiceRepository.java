package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Invoice;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.NativeQuery;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface InvoiceRepository extends JpaRepository<Invoice, String> {

    // Lấy tất cả invoice của một booking
    List<Invoice> findByBooking_BookingId(String bookingId);

    // Lấy invoice chính (duy nhất) của booking — mỗi booking chỉ có tối đa 1 invoice
    Optional<Invoice> findByBooking_BookingIdAndDepositFalse(String bookingId);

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

