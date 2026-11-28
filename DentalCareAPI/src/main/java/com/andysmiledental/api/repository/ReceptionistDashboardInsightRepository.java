package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.DoctorSchedule;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

/**
 * Truy vấn chỉ đọc cho dashboard lễ tân bản v2: công suất và số lịch đã đặt theo từng giờ trong ngày.
 */
public interface ReceptionistDashboardInsightRepository extends Repository<DoctorSchedule, String> {

    // Tổng số chỗ theo giờ bắt đầu của các lịch làm việc đã duyệt (confirm_status 2), đang hoạt động, chưa huỷ (status 3).
    // Native query để dùng EXTRACT(HOUR) của PostgreSQL. Trả về [hour, capacity].
    @Query(value = """
        SELECT CAST(EXTRACT(HOUR FROM ds.start_time) AS integer) AS hr,
               COALESCE(SUM(ds.max_slots), 0) AS capacity
        FROM doctor_schedule ds
        WHERE ds.work_date = :workDate
          AND ds.is_active = true
          AND ds.confirm_status = 2
          AND ds.status <> 3
        GROUP BY hr
        """, nativeQuery = true)
    List<Object[]> sumCapacityByHour(@Param("workDate") LocalDate workDate);

    // Đếm lịch hẹn đã giữ chỗ theo giờ bắt đầu slot, bỏ PENDING (0) và CANCELLED (5). Trả về [hour, booked].
    @Query(value = """
        SELECT CAST(EXTRACT(HOUR FROM ds.start_time) AS integer) AS hr,
               COUNT(*) AS booked
        FROM booking b
        JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id
        WHERE ds.work_date = :workDate
          AND b.booking_status NOT IN (0, 5)
        GROUP BY hr
        """, nativeQuery = true)
    List<Object[]> countBookedByHour(@Param("workDate") LocalDate workDate);
}
