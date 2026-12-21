package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.doctor.AmendMedicalRecordRequest;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.MedicalRecordAmendmentRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra bổ sung phiếu khám (US-19 AC2).
 * Ca đã hoàn tất hôm qua thì bổ sung phiếu hôm nay bị từ chối.
 */
@ExtendWith(MockitoExtension.class)
class MedicalRecordAmendmentRulesTest {

    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock MedicalRecordAmendmentRepository medicalRecordAmendmentRepository;
    @InjectMocks MedicalRecordServiceImpl service;

    @Test
    void amendingRecordOfCaseCompletedYesterdayIsRejected() {
        Staff doctor = Staff.builder().staffId("doctor-1").build();
        LocalDateTime yesterday = LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).minusDays(1);
        Booking booking = Booking.builder().bookingId("bk-1").bookingStatus(4)
                .completedAt(yesterday).build();
        MedicalRecord record = MedicalRecord.builder().medicalRecordId("mr-1")
                .booking(booking).doctor(doctor).build();
        when(medicalRecordRepository.findByIdWithLock("mr-1")).thenReturn(Optional.of(record));

        AmendMedicalRecordRequest request = new AmendMedicalRecordRequest();
        request.setFinalDiagnosis("Bổ sung chẩn đoán");
        request.setReason("Bổ sung sau khám");

        assertThatThrownBy(() -> service.amendMedicalRecord("mr-1", request, "doctor-1"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("trong ngày hoàn thành");
        verify(medicalRecordRepository, never()).save(any());
        verify(medicalRecordAmendmentRepository, never()).save(any());
    }
}
