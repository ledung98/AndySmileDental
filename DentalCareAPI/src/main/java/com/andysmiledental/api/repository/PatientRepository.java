package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Patient;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PatientRepository extends JpaRepository<Patient, String> {

    /** Khóa bệnh nhân để hai yêu cầu walk-in từ các hồ sơ khác nhau không cùng vượt qua kiểm tra lịch đang xử lý. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Patient p WHERE p.patientId = :patientId")
    Optional<Patient> findByIdWithLock(@Param("patientId") String patientId);

    // Tìm patient theo SĐT để auto-claim khi đăng ký tài khoản mới
    Optional<Patient> findByPhoneNumberAndDeletedFalse(String phoneNumber);

    // Tìm patient theo patientCode
    Optional<Patient> findByPatientCodeAndDeletedFalse(String patientCode);

    // Tìm kiếm patient theo tên, SĐT hoặc mã bệnh nhân — có phân trang
    @Query(value = """
        SELECT * FROM patient
        WHERE is_deleted = false
          AND (
            full_name ILIKE CONCAT('%', :keyword, '%')
            OR phone_number ILIKE CONCAT('%', :keyword, '%')
            OR patient_code ILIKE CONCAT('%', :keyword, '%')
          )
        """,
        countQuery = """
        SELECT COUNT(*) FROM patient
        WHERE is_deleted = false
          AND (
            full_name ILIKE CONCAT('%', :keyword, '%')
            OR phone_number ILIKE CONCAT('%', :keyword, '%')
            OR patient_code ILIKE CONCAT('%', :keyword, '%')
          )
        """,
        nativeQuery = true)
    Page<Patient> searchPatients(@Param("keyword") String keyword, Pageable pageable);

    // Lấy tất cả patient chưa xoá — có phân trang
    Page<Patient> findByDeletedFalse(Pageable pageable);

    // Đếm số bệnh nhân mới tạo trong tháng và năm chỉ định
    @Query("""
        SELECT COUNT(p) FROM Patient p
        WHERE p.deleted = false
          AND EXTRACT(MONTH FROM p.createdAt) = :month
          AND EXTRACT(YEAR FROM p.createdAt) = :year
        """)
    long countNewPatientsInMonth(@Param("month") int month, @Param("year") int year);

    // Đếm số patient có patientCode bắt đầu bằng prefix — dùng để sinh mã BN theo ngày
    long countByPatientCodeStartingWith(String prefix);

}

