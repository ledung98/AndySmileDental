package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.BookingStatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

@Repository
public interface BookingStatusHistoryRepository extends JpaRepository<BookingStatusHistory, String> {

    // Đếm booking walk-in từ lịch sử tạo thẳng CHECKED_IN bởi tài khoản có role RECEPTIONIST.
    @Query("""
        SELECT COUNT(DISTINCT h.booking.bookingId) FROM BookingStatusHistory h
        JOIN h.changedBy a JOIN a.roles r
        WHERE h.oldStatus IS NULL AND h.newStatus = 2 AND r.roleName = 'RECEPTIONIST'
          AND h.createdAt >= :startDateTime AND h.createdAt < :endDateTime
        """)
    long countWalkInsByCreatedAtRange(@Param("startDateTime") LocalDateTime startDateTime,
                                       @Param("endDateTime") LocalDateTime endDateTime);
}
