package com.andysmiledental.api.repository;

import com.andysmiledental.api.entity.QueueCounter;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Optional;

public interface QueueCounterRepository extends JpaRepository<QueueCounter, String> {

    /** Lấy và khóa bộ đếm số thứ tự của bác sĩ trong ngày để cấp số tuần tự. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT qc FROM QueueCounter qc WHERE qc.doctor.staffId = :doctorStaffId AND qc.queueDate = :queueDate")
    Optional<QueueCounter> findByDoctorAndDateWithLock(
            @Param("doctorStaffId") String doctorStaffId,
            @Param("queueDate") LocalDate queueDate
    );
}
