package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.PaymentSchedule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface PaymentScheduleRepository extends JpaRepository<PaymentSchedule, String> {

    // Lấy toàn bộ lịch thanh toán của một plan, sắp xếp theo due_date
    List<PaymentSchedule> findByTreatmentPlanTreatmentPlanIdOrderByDueDateAsc(String treatmentPlanId);

    // Lấy tất cả payment schedule PENDING đã quá hạn (dùng cho scheduler job B32)
    @Query("SELECT ps FROM PaymentSchedule ps " +
            "LEFT JOIN FETCH ps.treatmentPlan tp " +
            "LEFT JOIN FETCH tp.patientProfile pp " +
            "LEFT JOIN FETCH pp.account " +
            "WHERE ps.dueDate < :today AND ps.status = 0")
    List<PaymentSchedule> findOverdueSchedules(@Param("today") LocalDate today);

    // Tính tổng amount của các kỳ đã PAID trong plan (dùng cập nhật lại amount_paid, tránh cộng trùng khi gọi lại markPaid)
    @Query("SELECT COALESCE(SUM(ps.amount), 0) FROM PaymentSchedule ps " +
            "WHERE ps.treatmentPlan.treatmentPlanId = :planId AND ps.status = 1")
    java.math.BigDecimal sumPaidAmountByPlanId(@Param("planId") String planId);
}

