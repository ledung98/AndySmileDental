package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.dto.response.doctor.MedicalRecordResponse;
import com.andysmiledental.api.dto.response.doctor.RecordEntryResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.patient.IPatientMedicalRecordService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class PatientMedicalRecordServiceImpl implements IPatientMedicalRecordService {

    private final BookingRepository bookingRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final RecordEntryRepository recordEntryRepository;
    private final RecordEntrySingleRepository recordEntrySingleRepository;
    private final RecordEntryBracesRepository recordEntryBracesRepository;
    private final RecordEntryImplantRepository recordEntryImplantRepository;

    // Bệnh nhân xem phiếu khám: kiểm tra ownership, kiểm tra DONE, trả về MedicalRecord kèm entries
    @Override
    public MedicalRecordResponse getMedicalRecordByBookingId(String bookingId, String accountId) {

        // Tìm booking, nếu không tồn tại thì báo lỗi
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));

        // Kiểm tra booking thuộc về account đang đăng nhập
        // Trả NotFoundException thay vì AccessDeniedException để tránh lộ thông tin tồn tại của record
        Account owner = booking.getPatientProfile().getAccount();
        if (owner == null || !accountId.equals(owner.getAccountId())) {
            throw new NotFoundException("Không tìm thấy booking");
        }

        // Chỉ được xem phiếu khám khi booking đã DONE (status = 4)
        if (booking.getBookingStatus() != 4) {
            throw new BadRequestException("Phiếu khám chỉ khả dụng sau khi hoàn thành khám");
        }

        // Lấy MedicalRecord theo bookingId
        MedicalRecord record = medicalRecordRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new NotFoundException("Phiếu khám chưa được tạo cho lần khám này"));

        // Lấy danh sách RecordEntry, sắp xếp theo entryOrder
        List<RecordEntry> entries = recordEntryRepository.findByMedicalRecordId(record.getMedicalRecordId());

        // Map từng entry sang response, load bảng con theo serviceType của MedicalRecord
        List<RecordEntryResponse> entryResponses = entries.stream()
                .map(entry -> mapEntryToResponse(entry, record.getServiceType()))
                .toList();

        // Map MedicalRecord sang response
        Patient patient = record.getPatientProfile().getPatient();
        return MedicalRecordResponse.builder()
                .medicalRecordId(record.getMedicalRecordId())
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .patientName(patient.getFullName())
                .doctorId(record.getDoctor().getStaffId())
                .doctorName(record.getDoctor().getFullName())
                .serviceType(record.getServiceType())
                .initialDiagnosis(record.getInitialDiagnosis())
                .toothPosition(record.getToothPosition())
                .reExaminationDate(record.getReExaminationDate())
                .editedAfterDone(record.isEditedAfterDone())
                .lastEditedAt(record.getLastEditedAt())
                .entries(entryResponses)
                .createdAt(record.getCreatedAt())
                .updatedAt(record.getUpdatedAt())
                .build();
    }

    // Kiểm tra ownership trước khi trả dữ liệu phụ của phiếu khám cho bệnh nhân.
    @Override
    public void validateMedicalRecordAccess(String medicalRecordId, String accountId) {
        MedicalRecord record = medicalRecordRepository.findById(medicalRecordId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu khám"));
        Booking booking = record.getBooking();
        String ownerAccountId = booking.getPatientProfile().getAccount() != null
                ? booking.getPatientProfile().getAccount().getAccountId()
                : null;
        if (!accountId.equals(ownerAccountId)) {
            throw new NotFoundException("Không tìm thấy phiếu khám");
        }
        if (booking.getBookingStatus() != 4) {
            throw new BadRequestException("Phiếu khám chỉ khả dụng sau khi hoàn thành khám");
        }
    }

    // Map RecordEntry sang RecordEntryResponse, load bảng con theo serviceType
    private RecordEntryResponse mapEntryToResponse(RecordEntry entry, Integer serviceType) {
        RecordEntryResponse.RecordEntryResponseBuilder builder = RecordEntryResponse.builder()
                .recordEntryId(entry.getRecordEntryId())
                .entryOrder(entry.getEntryOrder())
                .visitDate(entry.getVisitDate())
                .chiefComplaint(entry.getChiefComplaint())
                .examinationNote(entry.getExaminationNote())
                .treatmentNote(entry.getTreatmentNote())
                .usedMaterials(entry.getUsedMaterials())
                .reExaminationDate(entry.getReExaminationDate())
                .createdAt(entry.getCreatedAt())
                .updatedAt(entry.getUpdatedAt());

        // Load field đặc thù theo loại dịch vụ
        if (serviceType == 0) {
            // SINGLE: load record_entry_single
            recordEntrySingleRepository.findById(entry.getRecordEntryId()).ifPresent(s -> {
                builder.procedureCode(s.getProcedureCode());
                builder.procedureDetail(s.getProcedureDetail());
            });
        } else if (serviceType == 1) {
            // BRACES: load record_entry_braces
            recordEntryBracesRepository.findById(entry.getRecordEntryId()).ifPresent(b -> {
                builder.bracketType(b.getBracketType());
                builder.archWireSize(b.getArchWireSize());
                builder.adjustmentNote(b.getAdjustmentNote());
                builder.overjetMm(b.getOverjetMm());
                builder.overbiteMm(b.getOverbiteMm());
            });
        } else if (serviceType == 2) {
            // IMPLANT: load record_entry_implant
            recordEntryImplantRepository.findById(entry.getRecordEntryId()).ifPresent(i -> {
                builder.implantBrand(i.getImplantBrand());
                builder.implantSize(i.getImplantSize());
                builder.torqueNcm(i.getTorqueNcm());
                builder.boneGraftUsed(i.isBoneGraftUsed());
                builder.stage(i.getStage());
            });
        }
        // CONSULTATION (3): không có bảng con, chỉ trả về fields chung

        return builder.build();
    }
}

