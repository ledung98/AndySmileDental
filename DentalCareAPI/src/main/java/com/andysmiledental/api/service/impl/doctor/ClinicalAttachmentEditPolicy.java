package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.MedicalRecordAmendment;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.MedicalRecordAmendmentRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.UUID;

/**
 * Quy tắc sửa sơ đồ răng và ảnh X-quang sau khi bác sĩ đã hoàn thành chuyên môn.
 * Dùng chung quy tắc với phần bổ sung phiếu khám: chỉ trong ngày hoàn thành, bắt buộc lý do, lưu lịch sử bổ sung.
 */
@Component
@RequiredArgsConstructor
public class ClinicalAttachmentEditPolicy {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final MedicalRecordRepository medicalRecordRepository;
    private final MedicalRecordAmendmentRepository medicalRecordAmendmentRepository;

    /**
     * Kiểm tra quyền sửa phần đính kèm của phiếu khám.
     * Ca còn đang khám thì cho sửa tự do. Ca đã hoàn thành chuyên môn thì chỉ cho bổ sung trong ngày,
     * phải có lý do, và ghi một dòng vào medical_record_amendment.
     */
    public void checkAndRecord(MedicalRecord record, String reason, String label) {
        Booking booking = record.getBooking();
        if (booking == null || booking.getClinicalCompletedAt() == null) {
            return;
        }
        // Ngày hoàn thành chuyên môn quyết định thời hạn bổ sung, giống quy tắc bổ sung phiếu khám
        LocalDate completedDate = booking.getClinicalCompletedAt().toLocalDate();
        if (!completedDate.equals(LocalDate.now(VIETNAM_ZONE))) {
            throw new BadRequestException("Ca khám đã khoá hồ sơ, chỉ được bổ sung trong ngày hoàn thành");
        }
        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("Ca khám đã hoàn thành chuyên môn, cần nhập lý do bổ sung");
        }

        LocalDateTime editedAt = LocalDateTime.now(VIETNAM_ZONE);
        record.setEditedAfterDone(true);
        record.setLastEditedAt(editedAt);
        medicalRecordRepository.save(record);
        String fullReason = label + ": " + reason.trim();
        medicalRecordAmendmentRepository.save(MedicalRecordAmendment.builder()
                .medicalRecordAmendmentId(UUID.randomUUID().toString())
                .medicalRecord(record)
                .doctor(record.getDoctor())
                .reason(fullReason.length() > 1000 ? fullReason.substring(0, 1000) : fullReason)
                .editedAt(editedAt)
                .build());
    }
}
