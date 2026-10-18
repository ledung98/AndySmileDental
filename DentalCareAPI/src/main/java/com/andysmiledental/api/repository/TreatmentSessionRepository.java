package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.TreatmentSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface TreatmentSessionRepository extends JpaRepository<TreatmentSession, String> {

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

