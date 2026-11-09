package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.TreatmentSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.time.LocalDate;
import org.springframework.data.domain.Pageable;

public interface TreatmentSessionRepository extends JpaRepository<TreatmentSession, String> {

    // Đếm các buổi tái khám còn hiệu lực có lịch trong số ngày sắp tới của bác sĩ phụ trách plan.
    @Query("""
        SELECT COUNT(ts) FROM TreatmentSession ts
        JOIN ts.scheduledBooking b JOIN b.doctorSchedule ds
        WHERE ts.treatmentPlan.doctor.staffId = :staffId AND ts.treatmentPlan.status = 0
          AND b.bookingStatus NOT IN (4, 5, 6)
          AND ds.workDate >= :startDate AND ds.workDate < :endDate
        """)
    long countUpcomingSessionsByDoctor(@Param("staffId") String staffId,
                                       @Param("startDate") LocalDate startDate,
                                       @Param("endDate") LocalDate endDate);

    // Lấy các buổi tái khám sắp diễn ra của bác sĩ, ưu tiên lịch gần nhất.
    @Query("""
        SELECT ts FROM TreatmentSession ts
        JOIN FETCH ts.treatmentPlan tp JOIN FETCH tp.patientProfile pp JOIN FETCH pp.patient
        JOIN FETCH ts.scheduledBooking b JOIN FETCH b.doctorSchedule ds
        WHERE tp.doctor.staffId = :staffId AND tp.status = 0
          AND b.bookingStatus NOT IN (4, 5, 6)
          AND ds.workDate >= :startDate AND ds.workDate < :endDate
        ORDER BY ds.workDate ASC, ds.startTime ASC
        """)
    List<TreatmentSession> findUpcomingSessionsByDoctor(@Param("staffId") String staffId,
                                                         @Param("startDate") LocalDate startDate,
                                                         @Param("endDate") LocalDate endDate,
                                                         Pageable pageable);

    // Lấy toàn bộ session của một plan, sắp xếp theo thứ tự
    List<TreatmentSession> findByTreatmentPlanTreatmentPlanIdOrderBySessionOrderAsc(String treatmentPlanId);

    // Đếm số session của plan (dùng để tính session_order tiếp theo khi thêm mới)
    @Query("SELECT COUNT(ts) FROM TreatmentSession ts " +
            "WHERE ts.treatmentPlan.treatmentPlanId = :planId")
    int countByTreatmentPlanId(@Param("planId") String planId);

    // Tính tổng session_fee của các session DONE trong plan (dùng cập nhật amount_paid)
    @Query("SELECT COALESCE(SUM(ts.sessionFee), 0) FROM TreatmentSession ts " +
            "WHERE ts.treatmentPlan.treatmentPlanId = :planId AND ts.status = 1")
    java.math.BigDecimal sumDoneSessionFeeByPlanId(@Param("planId") String planId);
}

