package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Prescription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PrescriptionRepository extends JpaRepository<Prescription, String> {

    // Tìm đơn duy nhất của một ca khám.
    Optional<Prescription> findByBooking_BookingId(String bookingId);

    // Chỉ lấy năm đơn gần nhất do chính bác sĩ này kê.
    List<Prescription> findTop5ByDoctor_StaffIdOrderByUpdatedAtDesc(String staffId);

    // Chuyển đơn sang hồ sơ chính trước khi xóa hồ sơ phụ khi gộp.
    @Modifying
    @Query("UPDATE Prescription p SET p.patientProfile = :target WHERE p.patientProfile = :source")
    void reassignPrescriptions(@Param("target") PatientProfile target, @Param("source") PatientProfile source);
}
