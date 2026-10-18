package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.PatientBookingPreference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface PatientBookingPreferenceRepository extends JpaRepository<PatientBookingPreference, String> {

    // Tìm preference theo profile, ngày trong tuần và giờ (dùng để upsert)
    Optional<PatientBookingPreference> findByPatientProfile_PatientProfileIdAndPreferredDayOfWeekAndPreferredHour(
        String patientProfileId, Integer dayOfWeek, Integer hour
    );

    // Lấy toàn bộ preference của một bệnh nhân, sắp xếp theo booking_count giảm dần
    // để ưu tiên khung giờ hay đặt nhất khi tự động tạo booking tái khám
    @Query("SELECT p FROM PatientBookingPreference p WHERE p.patientProfile.patientProfileId = :profileId ORDER BY p.bookingCount DESC")
    List<PatientBookingPreference> findByPatientProfileIdOrderByBookingCountDesc(@Param("profileId") String profileId);
}
