package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.TreatmentPlan;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TreatmentPlanRepository extends JpaRepository<TreatmentPlan, String> {

    // Đếm kế hoạch ACTIVE mà bác sĩ đang phụ trách.
    long countByDoctor_StaffIdAndStatus(String staffId, Integer status);

    // Tìm plan theo id, eager load các quan hệ cần thiết để hiển thị chi tiết
    @Query("SELECT tp FROM TreatmentPlan tp " +
            "LEFT JOIN FETCH tp.patientProfile pp " +
            "LEFT JOIN FETCH pp.patient " +
            "LEFT JOIN FETCH tp.doctor " +
            "WHERE tp.treatmentPlanId = :planId")
    Optional<TreatmentPlan> findByIdWithDetails(@Param("planId") String planId);

    // Lấy danh sách plan theo bác sĩ, phân trang
    @Query("SELECT tp FROM TreatmentPlan tp " +
            "LEFT JOIN FETCH tp.patientProfile pp " +
            "LEFT JOIN FETCH pp.patient " +
            "WHERE tp.doctor.staffId = :doctorId " +
            "ORDER BY tp.createdAt DESC")
    List<TreatmentPlan> findByDoctorStaffId(@Param("doctorId") String doctorId);

    // Lấy danh sách plan theo patientProfile
    @Query("SELECT tp FROM TreatmentPlan tp " +
            "LEFT JOIN FETCH tp.doctor " +
            "WHERE tp.patientProfile.patientProfileId = :profileId " +
            "ORDER BY tp.createdAt DESC")
    List<TreatmentPlan> findByPatientProfileId(@Param("profileId") String profileId);

    // Kiểm tra plan có thuộc bác sĩ này không (dùng để authorize)
    @Query("SELECT COUNT(tp) > 0 FROM TreatmentPlan tp " +
            "WHERE tp.treatmentPlanId = :planId AND tp.doctor.staffId = :doctorId")
    boolean existsByPlanIdAndDoctorId(@Param("planId") String planId,
                                      @Param("doctorId") String doctorId);

    // Lấy tất cả treatment plan thuộc danh sách profileId (dùng cho patient xem plan của mọi profile)
    @Query("SELECT tp FROM TreatmentPlan tp " +
            "LEFT JOIN FETCH tp.patientProfile pp " +
            "LEFT JOIN FETCH pp.patient " +
            "LEFT JOIN FETCH tp.doctor " +
            "WHERE tp.patientProfile.patientProfileId IN :profileIds " +
            "ORDER BY tp.createdAt DESC")
    List<TreatmentPlan> findByPatientProfileIds(@Param("profileIds") List<String> profileIds);

    // Lấy danh sách plan ACTIVE có session hoặc payment_schedule đến hạn trong tháng đang xem
    @Query(value = "SELECT DISTINCT tp FROM TreatmentPlan tp " +
            "LEFT JOIN FETCH tp.patientProfile pp " +
            "LEFT JOIN FETCH pp.patient pat " +
            "LEFT JOIN FETCH tp.doctor " +
            "WHERE tp.status = 0 " +
            "AND (" +
            "  EXISTS (SELECT 1 FROM TreatmentSession ts WHERE ts.treatmentPlan = tp " +
            "    AND ts.plannedDate >= :startOfMonth AND ts.plannedDate <= :endOfMonth) " +
            "  OR EXISTS (SELECT 1 FROM PaymentSchedule ps WHERE ps.treatmentPlan = tp " +
            "    AND ps.dueDate >= :startOfMonth AND ps.dueDate <= :endOfMonth AND ps.status = 0)" +
            ")",
            countQuery = "SELECT COUNT(DISTINCT tp) FROM TreatmentPlan tp " +
            "WHERE tp.status = 0 " +
            "AND (" +
            "  EXISTS (SELECT 1 FROM TreatmentSession ts WHERE ts.treatmentPlan = tp " +
            "    AND ts.plannedDate >= :startOfMonth AND ts.plannedDate <= :endOfMonth) " +
            "  OR EXISTS (SELECT 1 FROM PaymentSchedule ps WHERE ps.treatmentPlan = tp " +
            "    AND ps.dueDate >= :startOfMonth AND ps.dueDate <= :endOfMonth AND ps.status = 0)" +
            ")")
    Page<TreatmentPlan> findActivePlansThisMonth(
            @Param("startOfMonth") LocalDate startOfMonth,
            @Param("endOfMonth") LocalDate endOfMonth,
            Pageable pageable);

    // Lấy danh sách plan ACTIVE (status=0) phân trang — dùng cho trang Thu ngân xem trả góp
    @Query(value = "SELECT tp.* FROM treatment_plan tp " +
            "LEFT JOIN patient_profile pp ON pp.patient_profile_id = tp.patient_profile_id " +
            "LEFT JOIN patient pat ON pat.patient_id = pp.patient_id " +
            "LEFT JOIN staff doc ON doc.staff_id = tp.doctor_staff_id " +
            "WHERE tp.status = 0 " +
            "AND (:keyword IS NULL OR pat.full_name ILIKE CONCAT('%', :keyword, '%') " +
            "     OR tp.plan_title ILIKE CONCAT('%', :keyword, '%'))",
            countQuery = "SELECT COUNT(*) FROM treatment_plan tp " +
            "LEFT JOIN patient_profile pp ON pp.patient_profile_id = tp.patient_profile_id " +
            "LEFT JOIN patient pat ON pat.patient_id = pp.patient_id " +
            "WHERE tp.status = 0 " +
            "AND (:keyword IS NULL OR pat.full_name ILIKE CONCAT('%', :keyword, '%') " +
            "     OR tp.plan_title ILIKE CONCAT('%', :keyword, '%'))",
            nativeQuery = true)
    Page<TreatmentPlan> findActivePlansForCashier(@Param("keyword") String keyword, Pageable pageable);

    // Lấy kế hoạch ACTIVE thuộc mọi hồ sơ chưa xóa của account bệnh nhân để hiển thị dashboard.
    @Query("""
        SELECT tp FROM TreatmentPlan tp
        JOIN FETCH tp.patientProfile pp
        JOIN FETCH pp.patient
        JOIN FETCH tp.doctor
        WHERE pp.account.accountId = :accountId AND pp.deleted = false AND tp.status = 0
        ORDER BY tp.startDate DESC, tp.createdAt DESC
        """)
    List<TreatmentPlan> findActivePatientDashboardPlans(@Param("accountId") String accountId);

    // Đếm kế hoạch ACTIVE thuộc mọi hồ sơ chưa xóa của account bệnh nhân.
    @Query("""
        SELECT COUNT(tp) FROM TreatmentPlan tp JOIN tp.patientProfile pp
        WHERE pp.account.accountId = :accountId AND pp.deleted = false AND tp.status = 0
        """)
    long countActivePatientDashboardPlans(@Param("accountId") String accountId);

}
