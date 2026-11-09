package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;

@Repository
public interface PatientProfileRepository extends JpaRepository<PatientProfile, String> {

    // Đếm hồ sơ bệnh nhân mới, không tính hồ sơ đã xóa mềm.
    @Query("""
        SELECT COUNT(pp) FROM PatientProfile pp
        WHERE pp.createdAt >= :startDateTime
          AND pp.createdAt < :endDateTime
          AND pp.deleted = false
        """)
    long countActiveProfilesCreatedBetween(
            @Param("startDateTime") LocalDateTime startDateTime,
            @Param("endDateTime") LocalDateTime endDateTime);

    // Tìm tất cả profile chưa xoá của một account (hiển thị danh sách chính qua thực thể Account)
    List<PatientProfile> findByAccountAndDeletedFalse(Account account);

    // Tìm tất cả profile của một account kể cả đã xoá mềm (dùng cho khôi phục qua thực thể Account)
    List<PatientProfile> findByAccount(Account account);

    // Tìm tất cả profile chưa xoá của một account bằng accountId (Dùng khi chỉ có chuỗi accountId từ Token)
    List<PatientProfile> findByAccountAccountIdAndDeletedFalse(String accountId);

    // Tìm tất cả profile của một account kể cả đã xoá mềm bằng accountId
    List<PatientProfile> findByAccountAccountId(String accountId);

    // Đếm số profile chưa xoá của account — dùng để xác định profile đầu tiên (SELF)
    long countByAccountAndDeletedFalse(Account account);

    // Kiểm tra profile có booking đang PENDING(0) hoặc BOOKED(1) không — chặn xoá mềm
    @Query(value = "SELECT COUNT(*) > 0 FROM booking WHERE patient_profile_id = :profileId AND booking_status IN (0, 1)", nativeQuery = true)
    boolean hasActiveBooking(@Param("profileId") String profileId);

    // Tìm profile theo account và profileId — dùng khi sửa/xoá để kiểm tra ownership
    Optional<PatientProfile> findByPatientProfileIdAndAccount(String patientProfileId, Account account);

    // Tìm tất cả profile của patient chưa gắn account — dùng cho auto-claim sau đăng ký OTP
    List<PatientProfile> findByPatientAndAccountIsNull(Patient patient);

    // Tìm tất cả profile của một patient (kể cả đã xoá mềm) — dùng cho merge
    List<PatientProfile> findByPatient(Patient patient);

    // Xoá cứng tất cả profile của patient phụ sau khi merge xong
    @Modifying
    @Query("DELETE FROM PatientProfile pp WHERE pp.patient = :patient")
    void deleteAllByPatient(@Param("patient") Patient patient);

}
