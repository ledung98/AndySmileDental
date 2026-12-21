package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.constant.ToothCondition;
import com.andysmiledental.api.dto.request.doctor.ToothRecordRequest;
import com.andysmiledental.api.dto.response.doctor.DentalChartResponse;
import com.andysmiledental.api.dto.response.doctor.ToothRecordResponse;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.ToothRecord;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.ToothRecordRepository;
import com.andysmiledental.api.service.interfaces.doctor.IToothRecordService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ToothRecordServiceImpl implements IToothRecordService {

    private final ToothRecordRepository toothRecordRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final DoctorRecordAccessGuard accessGuard;
    private final ClinicalAttachmentEditPolicy editPolicy;

    /* Lưu sơ đồ răng:
       1. Kiểm tra medical_record tồn tại
       2. Xóa toàn bộ record cũ của buổi khám này
       3. Insert lại danh sách răng mới từ request */
    @Override
    @Transactional
    public DentalChartResponse saveChart(String medicalRecordId, ToothRecordRequest request) {
        MedicalRecord record = medicalRecordRepository.findById(medicalRecordId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu khám: " + medicalRecordId));
        // Chỉ bác sĩ chủ lịch của booking được lưu sơ đồ răng
        accessGuard.checkCanWrite(record);

        // Danh sách rỗng nghĩa là bác sĩ đã đưa mọi răng về bình thường, sơ đồ được xoá trắng
        List<ToothRecordRequest.ToothEntry> teeth = request.getTeeth() == null ? List.of() : request.getTeeth();
        // Kiểm số răng trước mọi thao tác ghi để request sai không xoá sơ đồ cũ (DEF-07)
        for (ToothRecordRequest.ToothEntry entry : teeth) {
            if (!isPermanentFdiTooth(entry.getToothNumber())) {
                throw new BadRequestException("Số răng không hợp lệ theo FDI: " + entry.getToothNumber()
                        + ". Chỉ nhận 11 đến 18, 21 đến 28, 31 đến 38, 41 đến 48.");
            }
        }
        // Ca đã hoàn thành chuyên môn: chỉ bổ sung trong ngày, có lý do và lưu lịch sử
        editPolicy.checkAndRecord(record, request.getReason(), "Sơ đồ răng");

        // Xóa sơ đồ cũ trước khi lưu snapshot mới
        toothRecordRepository.deleteByMedicalRecord_MedicalRecordId(medicalRecordId);

        List<ToothRecord> newRecords = teeth.stream()
                .map(entry -> {
                    ToothCondition condition;
                    try {
                        condition = ToothCondition.valueOf(entry.getCondition());
                    } catch (IllegalArgumentException e) {
                        throw new BadRequestException("Tình trạng răng không hợp lệ: " + entry.getCondition());
                    }

                    return ToothRecord.builder()
                            .medicalRecord(record)
                            .toothNumber(entry.getToothNumber())
                            .condition(condition)
                            .notes(entry.getNotes())
                            .build();
                })
                .toList();

        List<ToothRecord> saved = toothRecordRepository.saveAll(newRecords);
        return buildChart(medicalRecordId, saved);
    }

    /* Răng vĩnh viễn theo FDI: chữ số đầu là cung hàm 1 đến 4, chữ số sau là vị trí 1 đến 8.
       Khớp 32 răng giao diện đang vẽ (DentalChart UPPER_ROW, LOWER_ROW) */
    static boolean isPermanentFdiTooth(Short toothNumber) {
        if (toothNumber == null) {
            return false;
        }
        int quadrant = toothNumber / 10;
        int position = toothNumber % 10;
        return quadrant >= 1 && quadrant <= 4 && position >= 1 && position <= 8;
    }

    /* Lấy sơ đồ răng hiện tại của 1 phiếu khám */
    @Override
    public DentalChartResponse getChartByMedicalRecord(String medicalRecordId) {
        MedicalRecord record = medicalRecordRepository.findById(medicalRecordId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu khám: " + medicalRecordId));
        // Bác sĩ chỉ xem được khi đã có booking với hồ sơ bệnh nhân này
        accessGuard.checkCanRead(record);
        List<ToothRecord> records = toothRecordRepository
                .findByMedicalRecord_MedicalRecordId(medicalRecordId);
        return buildChart(medicalRecordId, records);
    }

    /* Tổng hợp lịch sử tình trạng từng răng của bệnh nhân qua nhiều buổi khám.
       Kết quả là Map: toothNumber → danh sách ToothRecordResponse sắp xếp theo thời gian */
    @Override
    public Map<Short, List<ToothRecordResponse>> getHistoryByPatient(String patientProfileId) {
        if (!patientProfileRepository.existsById(patientProfileId)) {
            throw new NotFoundException("Không tìm thấy hồ sơ bệnh nhân: " + patientProfileId);
        }
        // Bác sĩ chỉ xem lịch sử răng của bệnh nhân đã từng có booking với mình
        accessGuard.checkCanReadPatientProfile(patientProfileId);

        List<ToothRecord> all = toothRecordRepository
                .findByMedicalRecord_PatientProfile_PatientProfileId(patientProfileId);

        Map<Short, List<ToothRecordResponse>> history = new LinkedHashMap<>();
        for (ToothRecord tr : all) {
            history.computeIfAbsent(tr.getToothNumber(), k -> new ArrayList<>())
                   .add(toResponse(tr));
        }
        return history;
    }

    /* Tạo DentalChartResponse từ danh sách entity */
    private DentalChartResponse buildChart(String medicalRecordId, List<ToothRecord> records) {
        return DentalChartResponse.builder()
                .medicalRecordId(medicalRecordId)
                .teeth(records.stream().map(this::toResponse).toList())
                .build();
    }

    /* Chuyển ToothRecord sang DTO */
    private ToothRecordResponse toResponse(ToothRecord tr) {
        return ToothRecordResponse.builder()
                .id(tr.getId())
                .toothNumber(tr.getToothNumber())
                .condition(tr.getCondition().name())
                .notes(tr.getNotes())
                .recordedAt(tr.getRecordedAt())
                .build();
    }
}
