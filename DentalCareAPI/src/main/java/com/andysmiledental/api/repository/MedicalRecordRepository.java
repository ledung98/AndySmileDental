package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.PatientProfile;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MedicalRecordRepository extends JpaRepository<MedicalRecord, String> {

    // Lấy MedicalRecord kèm khóa ghi để tuần tự hóa cập nhật và cấp entryOrder.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT m FROM MedicalRecord m WHERE m.medicalRecordId = :medicalRecordId")
    Optional<MedicalRecord> findByIdWithLock(@Param("medicalRecordId") String medicalRecordId);

    // Chuyển toàn bộ medical_record từ profile phụ sang profile chính (dùng cho merge)
    @Modifying
    @Query("UPDATE MedicalRecord m SET m.patientProfile = :target WHERE m.patientProfile = :source")
    void reassignMedicalRecords(@Param("target") PatientProfile target, @Param("source") PatientProfile source);

    // Tìm MedicalRecord theo bookingId — dùng khi bác sĩ xem hoặc tạo phiếu khám
    @Query("SELECT m FROM MedicalRecord m WHERE m.booking.bookingId = :bookingId")
    Optional<MedicalRecord> findByBookingId(@Param("bookingId") String bookingId);

    // Kiểm tra booking đã có MedicalRecord chưa — tránh tạo trùng
    @Query("SELECT COUNT(m) > 0 FROM MedicalRecord m WHERE m.booking.bookingId = :bookingId")
    boolean existsByBookingId(@Param("bookingId") String bookingId);
    boolean existsByBookingBookingId(String bookingId);

    // Lấy toàn bộ lịch sử khám của bệnh nhân theo patientId — bất kỳ bác sĩ nào xem được
    @Query("SELECT m FROM MedicalRecord m " +
            "JOIN FETCH m.booking b " +
            "JOIN FETCH m.doctor d " +
            "JOIN FETCH m.patientProfile pp " +
            "JOIN FETCH pp.patient p " +
            "WHERE p.patientId = :patientId " +
            "ORDER BY b.completedAt DESC NULLS LAST")
    List<MedicalRecord> findAllByPatientId(@Param("patientId") String patientId);

    // Lấy tất cả MedicalRecord có re_examination_date = hôm nay — dùng cho scheduler nhắc tái khám
    @Query("SELECT m FROM MedicalRecord m " +
            "JOIN FETCH m.patientProfile pp " +
            "JOIN FETCH pp.account acc " +
            "JOIN FETCH pp.patient p " +
            "WHERE m.reExaminationDate = :today")
    List<MedicalRecord> findByReExaminationDate(@Param("today") java.time.LocalDate today);

}

