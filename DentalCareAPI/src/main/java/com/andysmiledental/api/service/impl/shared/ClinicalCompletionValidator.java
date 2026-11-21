package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.RecordEntry;
import com.andysmiledental.api.exception.BadRequestException;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class ClinicalCompletionValidator {

    /** Kiểm tra dữ liệu chuyên môn tối thiểu trước khi cho phép hoàn tất ca khám. */
    public void validate(MedicalRecord record, List<RecordEntry> entries) {
        boolean hasChiefComplaint = entries.stream()
                .anyMatch(entry -> hasText(entry.getChiefComplaint()));
        boolean hasDiagnosis = hasText(record.getInitialDiagnosis())
                || hasText(record.getFinalDiagnosis())
                || hasText(record.getProfessionalConclusion());
        boolean hasTreatmentOrFollowUp = hasText(record.getFollowUpNote())
                || entries.stream().anyMatch(entry -> hasText(entry.getTreatmentNote()));

        if (!hasChiefComplaint) {
            throw new BadRequestException("Hồ sơ thiếu lý do khám");
        }
        if (!hasDiagnosis) {
            throw new BadRequestException("Hồ sơ thiếu chẩn đoán hoặc kết luận chuyên môn");
        }
        if (!hasTreatmentOrFollowUp) {
            throw new BadRequestException("Hồ sơ thiếu ghi chú xử lý hoặc hướng theo dõi");
        }
        if (record.getDoctor() == null) {
            throw new BadRequestException("Hồ sơ thiếu Bác sĩ chịu trách nhiệm");
        }
    }

    /** Xác định chuỗi có nội dung sau khi loại khoảng trắng. */
    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
