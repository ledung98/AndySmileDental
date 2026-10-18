package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.ServiceOrder;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface ServiceOrderRepository extends JpaRepository<ServiceOrder, String> {

    // Lấy service order hiện tại của một booking (DRAFT hoặc SENT)
    Optional<ServiceOrder> findByBooking_BookingIdAndStatusIn(String bookingId, List<Integer> statuses);

    // Lấy tất cả service order của một booking
    List<ServiceOrder> findByBooking_BookingIdOrderByCreatedAtDesc(String bookingId);

    // Danh sách ServiceOrder đang SENT (1) — phục vụ màn thu ngân xem yêu cầu thanh toán
    @Query(value = """
        SELECT so.* FROM service_order so
        JOIN booking b ON b.booking_id = so.booking_id
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        WHERE so.status = 1
          AND (:keyword IS NULL
               OR p.full_name ILIKE CONCAT('%', :keyword, '%')
               OR b.booking_code ILIKE CONCAT('%', :keyword, '%'))
        ORDER BY so.created_at ASC
        """,
        countQuery = """
        SELECT COUNT(*) FROM service_order so
        JOIN booking b ON b.booking_id = so.booking_id
        JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id
        JOIN patient p ON p.patient_id = pp.patient_id
        WHERE so.status = 1
          AND (:keyword IS NULL
               OR p.full_name ILIKE CONCAT('%', :keyword, '%')
               OR b.booking_code ILIKE CONCAT('%', :keyword, '%'))
        """,
        nativeQuery = true)
    Page<ServiceOrder> findSentOrders(@Param("keyword") String keyword, Pageable pageable);
}
