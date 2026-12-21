package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.doctor.CreateMedicalRecordRequest;
import com.andysmiledental.api.dto.request.doctor.CreateRecordEntryRequest;
import com.andysmiledental.api.dto.request.doctor.UpdateMedicalRecordRequest;
import com.andysmiledental.api.dto.request.doctor.UpdateRecordEntryRequest;
import com.andysmiledental.api.dto.request.doctor.AmendMedicalRecordRequest;
import com.andysmiledental.api.dto.response.doctor.MedicalRecordResponse;
import com.andysmiledental.api.dto.response.doctor.RecordEntryResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.shared.IMedicalRecordService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MedicalRecordServiceImpl implements IMedicalRecordService {

    private final BookingRepository bookingRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final MedicalRecordAmendmentRepository medicalRecordAmendmentRepository;
    private final RecordEntryRepository recordEntryRepository;
    private final RecordEntrySingleRepository recordEntrySingleRepository;
    private final RecordEntryBracesRepository recordEntryBracesRepository;
    private final RecordEntryImplantRepository recordEntryImplantRepository;

    // Tạo MedicalRecord mới cho booking đang CHECKED_IN(2) hoặc IN_PROGRESS(3)
    // Nếu booking đang CHECKED_IN, tự động chuyển sang IN_PROGRESS sau khi tạo phiếu
    // Mỗi booking chỉ được tạo 1 lần, bác sĩ phải là chủ lịch
    @Override
    @Transactional
    public MedicalRecordResponse createMedicalRecord(String bookingId,
                                                     CreateMedicalRecordRequest request,
                                                     String staffId) {
        // Tìm booking
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        // Kiểm tra bác sĩ có quyền trên booking này không
        checkDoctorOwnership(booking, staffId);

        // Tạo MedicalRecord không được tự chuyển trạng thái Booking
        int currentStatus = booking.getBookingStatus();
        if (currentStatus != 3) {
            throw new BadRequestException("Chỉ được tạo phiếu khám khi booking đang IN_PROGRESS");
        }

        // Mỗi booking chỉ có tối đa 1 MedicalRecord
        if (medicalRecordRepository.existsByBookingId(bookingId)) {
            throw new ConflictException("Booking này đã có phiếu khám, không thể tạo thêm");
        }

        // Lấy serviceType từ dental_service của booking, không tin tưởng FE truyền lên
        // Nếu FE truyền serviceType thì bỏ qua, luôn dùng giá trị từ schedule
        DoctorSchedule schedule = booking.getDoctorSchedule();
        int resolvedServiceType = (schedule != null && schedule.getService() != null)
                ? schedule.getService().getServiceType()
                : 3; // fallback CONSULTATION nếu không có schedule (trường hợp hiếm)

        // Tạo MedicalRecord
        MedicalRecord record = MedicalRecord.builder()
                .medicalRecordId(UUID.randomUUID().toString())
                .booking(booking)
                .patientProfile(booking.getPatientProfile())
                .doctor(booking.getDoctorSchedule().getDoctor())
                .serviceType(resolvedServiceType)
                .initialDiagnosis(request.getInitialDiagnosis())
                .finalDiagnosis(request.getFinalDiagnosis())
                .professionalConclusion(request.getProfessionalConclusion())
                .followUpNote(request.getFollowUpNote())
                .toothPosition(request.getToothPosition())
                .reExaminationDate(request.getReExaminationDate())
                .editedAfterDone(false)
                .build();

        medicalRecordRepository.save(record);

        // Trả về response (chưa có entry nào)
        return mapToResponse(record, List.of());
    }

    // Cập nhật thông tin MedicalRecord.
    // Cho phép sửa cả sau khi booking DONE, đánh dấu editedAfterDone khi đó.
    @Override
    @Transactional
    public MedicalRecordResponse updateMedicalRecord(String medicalRecordId,
                                                     UpdateMedicalRecordRequest request,
                                                     String staffId) {
        // Tìm MedicalRecord
        MedicalRecord record = medicalRecordRepository.findByIdWithLock(medicalRecordId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu khám: " + medicalRecordId));

        // Kiểm tra bác sĩ có quyền không
        checkDoctorOwnershipByRecord(record, staffId);

        // Sau DONE phải dùng amendment có lý do
        int status = record.getBooking().getBookingStatus();
        if (status != 3) {
            throw new BadRequestException("Chỉ được sửa trực tiếp phiếu khám khi booking đang IN_PROGRESS");
        }

        // Cập nhật thông tin
        if (request.getInitialDiagnosis() != null) {
            record.setInitialDiagnosis(request.getInitialDiagnosis());
        }
        if (request.getFinalDiagnosis() != null) record.setFinalDiagnosis(request.getFinalDiagnosis());
        if (request.getProfessionalConclusion() != null) {
            record.setProfessionalConclusion(request.getProfessionalConclusion());
        }
        if (request.getFollowUpNote() != null) record.setFollowUpNote(request.getFollowUpNote());
        if (request.getToothPosition() != null) {
            record.setToothPosition(request.getToothPosition());
        }
        if (request.getReExaminationDate() != null) {
            record.setReExaminationDate(request.getReExaminationDate());
        }

        medicalRecordRepository.save(record);

        List<RecordEntry> entries = recordEntryRepository.findByMedicalRecordId(medicalRecordId);
        return mapToResponse(record, entries);
    }

    // Bổ sung MedicalRecord sau DONE trong cùng ngày và ghi lý do chỉnh sửa.
    @Override
    @Transactional
    public MedicalRecordResponse amendMedicalRecord(String medicalRecordId,
                                                    AmendMedicalRecordRequest request,
                                                    String staffId) {
        MedicalRecord record = medicalRecordRepository.findByIdWithLock(medicalRecordId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu khám: " + medicalRecordId));
        checkDoctorOwnershipByRecord(record, staffId);
        Booking booking = record.getBooking();
        if (booking.getBookingStatus() != 4 || booking.getCompletedAt() == null) {
            throw new BadRequestException("Chỉ được bổ sung phiếu khám của booking đã DONE");
        }
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        if (!booking.getCompletedAt().toLocalDate().equals(today)) {
            throw new BadRequestException("Chỉ được bổ sung phiếu khám trong ngày hoàn thành");
        }

        if (request.getInitialDiagnosis() != null) record.setInitialDiagnosis(request.getInitialDiagnosis());
        if (request.getFinalDiagnosis() != null) record.setFinalDiagnosis(request.getFinalDiagnosis());
        if (request.getProfessionalConclusion() != null) {
            record.setProfessionalConclusion(request.getProfessionalConclusion());
        }
        if (request.getFollowUpNote() != null) record.setFollowUpNote(request.getFollowUpNote());
        if (request.getToothPosition() != null) record.setToothPosition(request.getToothPosition());
        if (request.getReExaminationDate() != null) {
            record.setReExaminationDate(request.getReExaminationDate());
        }

        LocalDateTime editedAt = LocalDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        record.setEditedAfterDone(true);
        record.setLastEditedAt(editedAt);
        medicalRecordRepository.save(record);
        medicalRecordAmendmentRepository.save(MedicalRecordAmendment.builder()
                .medicalRecordAmendmentId(UUID.randomUUID().toString())
                .medicalRecord(record)
                .doctor(record.getDoctor())
                .reason(request.getReason().trim())
                .editedAt(editedAt)
                .build());

        List<RecordEntry> entries = recordEntryRepository.findByMedicalRecordId(medicalRecordId);
        return mapToResponse(record, entries);
    }

    // Thêm RecordEntry mới vào MedicalRecord.
    // Tạo entry tương ứng với serviceType của phiếu khám.
    @Override
    @Transactional
    public MedicalRecordResponse addRecordEntry(String medicalRecordId,
                                                CreateRecordEntryRequest request,
                                                String staffId) {
        // Tìm MedicalRecord
        MedicalRecord record = medicalRecordRepository.findByIdWithLock(medicalRecordId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu khám: " + medicalRecordId));

        // Kiểm tra bác sĩ có quyền không
        checkDoctorOwnershipByRecord(record, staffId);

        // Sau DONE phải dùng amendment có lý do
        int status = record.getBooking().getBookingStatus();
        if (status != 3) {
            throw new BadRequestException("Chỉ được thêm chi tiết khám khi booking đang IN_PROGRESS");
        }

        // Tính entryOrder tiếp theo
        int nextOrder = recordEntryRepository.countByMedicalRecordId(medicalRecordId) + 1;

        // Tạo RecordEntry chung
        RecordEntry entry = RecordEntry.builder()
                .recordEntryId(UUID.randomUUID().toString())
                .medicalRecord(record)
                .entryOrder(nextOrder)
                .visitDate(LocalDate.now())
                .chiefComplaint(request.getChiefComplaint())
                .examinationNote(request.getExaminationNote())
                .treatmentNote(request.getTreatmentNote())
                .usedMaterials(request.getUsedMaterials())
                .reExaminationDate(request.getReExaminationDate())
                .build();

        recordEntryRepository.save(entry);
        recordEntryRepository.flush();

        // Tạo entry chi tiết theo serviceType
        saveDetailEntry(entry, record.getServiceType(), request);

        List<RecordEntry> entries = recordEntryRepository.findByMedicalRecordId(medicalRecordId);
        return mapToResponse(record, entries);
    }

    // Cập nhật RecordEntry đã có.
    // Chỉ cập nhật RecordEntry trong lúc Booking đang IN_PROGRESS.
    @Override
    @Transactional
    public MedicalRecordResponse updateRecordEntry(String recordEntryId,
                                                   UpdateRecordEntryRequest request,
                                                   String staffId) {
        // Tìm RecordEntry
        RecordEntry entry = recordEntryRepository.findById(recordEntryId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy chi tiết khám: " + recordEntryId));

        MedicalRecord record = medicalRecordRepository.findByIdWithLock(
                        entry.getMedicalRecord().getMedicalRecordId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy phiếu khám"));

        // Kiểm tra bác sĩ có quyền không
        checkDoctorOwnershipByRecord(record, staffId);

        // Sau DONE phải dùng amendment có lý do
        int status = record.getBooking().getBookingStatus();
        if (status != 3) {
            throw new BadRequestException("Chỉ được sửa chi tiết khám khi booking đang IN_PROGRESS");
        }

        // Cập nhật các field chung
        if (request.getChiefComplaint() != null)   entry.setChiefComplaint(request.getChiefComplaint());
        if (request.getExaminationNote() != null)   entry.setExaminationNote(request.getExaminationNote());
        if (request.getTreatmentNote() != null)     entry.setTreatmentNote(request.getTreatmentNote());
        if (request.getUsedMaterials() != null)     entry.setUsedMaterials(request.getUsedMaterials());
        if (request.getReExaminationDate() != null) entry.setReExaminationDate(request.getReExaminationDate());

        recordEntryRepository.save(entry);
        recordEntryRepository.flush();

        // Cập nhật entry chi tiết theo serviceType
        updateDetailEntry(entry, record.getServiceType(), request);

        List<RecordEntry> entries = recordEntryRepository.findByMedicalRecordId(
                record.getMedicalRecordId());
        return mapToResponse(record, entries);
    }

    // Bác sĩ xem MedicalRecord theo bookingId.
    @Override
    public MedicalRecordResponse getMedicalRecord(String bookingId, String staffId) {
        // Tìm booking để kiểm tra quyền
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        checkDoctorOwnership(booking, staffId);

        // Tìm MedicalRecord
        MedicalRecord record = medicalRecordRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new NotFoundException("Booking này chưa có phiếu khám"));

        List<RecordEntry> entries = recordEntryRepository.findByMedicalRecordId(
                record.getMedicalRecordId());

        return mapToResponse(record, entries);
    }

    // Bất kỳ bác sĩ nào xem toàn bộ lịch sử khám của bệnh nhân theo patientId, chỉ đọc.
    @Override
    public List<MedicalRecordResponse> getPatientMedicalHistory(String patientId) {
        List<MedicalRecord> records = medicalRecordRepository.findAllByPatientId(patientId);
        return records.stream()
                .map(record -> {
                    List<RecordEntry> entries = recordEntryRepository
                            .findByMedicalRecordId(record.getMedicalRecordId());
                    return mapToResponse(record, entries);
                })
                .toList();
    }

    // PRIVATE HELPERS

    // Kiểm tra bác sĩ có phải chủ lịch của booking này không
    private void checkDoctorOwnership(Booking booking, String staffId) {
        DoctorSchedule schedule = booking.getDoctorSchedule();
        if (schedule == null || !schedule.getDoctor().getStaffId().equals(staffId)) {
            throw new AccessDeniedException("Bạn không có quyền thao tác trên booking này");
        }
    }

    // Kiểm tra quyền qua MedicalRecord (doctor field trên record)
    private void checkDoctorOwnershipByRecord(MedicalRecord record, String staffId) {
        if (!record.getDoctor().getStaffId().equals(staffId)) {
            throw new AccessDeniedException("Bạn không có quyền thao tác trên phiếu khám này");
        }
    }

    // Lưu bảng chi tiết entry tương ứng với serviceType
    private void saveDetailEntry(RecordEntry entry, int serviceType,
                                 CreateRecordEntryRequest request) {
        switch (serviceType) {
            case 0 -> { // SINGLE
                RecordEntrySingle single = RecordEntrySingle.builder()
                        .recordEntry(entry)
                        .procedureCode(request.getProcedureCode())
                        .procedureDetail(request.getProcedureDetail())
                        .build();
                recordEntrySingleRepository.save(single);
            }
            case 1 -> { // BRACES
                RecordEntryBraces braces = RecordEntryBraces.builder()
                        .recordEntry(entry)
                        .bracketType(request.getBracketType())
                        .archWireSize(request.getArchWireSize())
                        .adjustmentNote(request.getAdjustmentNote())
                        .overjetMm(request.getOverjetMm())
                        .overbiteMm(request.getOverbiteMm())
                        .build();
                recordEntryBracesRepository.save(braces);
            }
            case 2 -> { // IMPLANT
                RecordEntryImplant implant = RecordEntryImplant.builder()
                        .recordEntry(entry)
                        .implantBrand(request.getImplantBrand())
                        .implantSize(request.getImplantSize())
                        .torqueNcm(request.getTorqueNcm())
                        .boneGraftUsed(Boolean.TRUE.equals(request.getBoneGraftUsed()))
                        .stage(request.getStage())
                        .build();
                recordEntryImplantRepository.save(implant);
            }
            default -> { } // case 3 = CONSULTATION: không có bảng detail riêng
        }
    }

    // Cập nhật bảng chi tiết entry tương ứng với serviceType
    private void updateDetailEntry(RecordEntry entry, int serviceType,
                                   UpdateRecordEntryRequest request) {
        switch (serviceType) {
            case 0 -> { // SINGLE
                RecordEntrySingle single = recordEntrySingleRepository
                        .findById(entry.getRecordEntryId())
                        .orElse(RecordEntrySingle.builder()
                                .recordEntryId(entry.getRecordEntryId())
                                .recordEntry(entry)
                                .build());
                if (request.getProcedureCode() != null)   single.setProcedureCode(request.getProcedureCode());
                if (request.getProcedureDetail() != null) single.setProcedureDetail(request.getProcedureDetail());
                recordEntrySingleRepository.save(single);
            }
            case 1 -> { // BRACES
                RecordEntryBraces braces = recordEntryBracesRepository
                        .findById(entry.getRecordEntryId())
                        .orElse(RecordEntryBraces.builder()
                                .recordEntryId(entry.getRecordEntryId())
                                .recordEntry(entry)
                                .build());
                if (request.getBracketType() != null)    braces.setBracketType(request.getBracketType());
                if (request.getArchWireSize() != null)   braces.setArchWireSize(request.getArchWireSize());
                if (request.getAdjustmentNote() != null) braces.setAdjustmentNote(request.getAdjustmentNote());
                if (request.getOverjetMm() != null)      braces.setOverjetMm(request.getOverjetMm());
                if (request.getOverbiteMm() != null)     braces.setOverbiteMm(request.getOverbiteMm());
                recordEntryBracesRepository.save(braces);
            }
            case 2 -> { // IMPLANT
                RecordEntryImplant implant = recordEntryImplantRepository
                        .findById(entry.getRecordEntryId())
                        .orElse(RecordEntryImplant.builder()
                                .recordEntryId(entry.getRecordEntryId())
                                .recordEntry(entry)
                                .build());
                if (request.getImplantBrand() != null)   implant.setImplantBrand(request.getImplantBrand());
                if (request.getImplantSize() != null)    implant.setImplantSize(request.getImplantSize());
                if (request.getTorqueNcm() != null)      implant.setTorqueNcm(request.getTorqueNcm());
                if (request.getBoneGraftUsed() != null)  implant.setBoneGraftUsed(request.getBoneGraftUsed());
                if (request.getStage() != null)          implant.setStage(request.getStage());
                recordEntryImplantRepository.save(implant);
            }
            default -> { } // CONSULTATION: không có bảng detail riêng
        }
    }

    // Map MedicalRecord + List<RecordEntry> → MedicalRecordResponse
    private MedicalRecordResponse mapToResponse(MedicalRecord record, List<RecordEntry> entries) {
        // Map từng entry sang RecordEntryResponse
        List<RecordEntryResponse> entryResponses = entries.stream()
                .map(e -> mapEntryToResponse(e, record.getServiceType()))
                .toList();

        PatientProfile profile = record.getPatientProfile();
        Patient patient = profile.getPatient();

        return MedicalRecordResponse.builder()
                .medicalRecordId(record.getMedicalRecordId())
                .bookingId(record.getBooking().getBookingId())
                .bookingCode(record.getBooking().getBookingCode())
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .patientName(patient.getFullName())
                .doctorId(record.getDoctor().getStaffId())
                .doctorName(record.getDoctor().getFullName())
                .serviceType(record.getServiceType())
                .initialDiagnosis(record.getInitialDiagnosis())
                .finalDiagnosis(record.getFinalDiagnosis())
                .professionalConclusion(record.getProfessionalConclusion())
                .followUpNote(record.getFollowUpNote())
                .toothPosition(record.getToothPosition())
                .reExaminationDate(record.getReExaminationDate())
                .editedAfterDone(record.isEditedAfterDone())
                .lastEditedAt(record.getLastEditedAt())
                .entries(entryResponses)
                .createdAt(record.getCreatedAt())
                .updatedAt(record.getUpdatedAt())
                .build();
    }

    // Map RecordEntry → RecordEntryResponse, kèm field detail theo serviceType
    private RecordEntryResponse mapEntryToResponse(RecordEntry entry, int serviceType) {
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

        // Điền field detail theo serviceType
        switch (serviceType) {
            case 0 -> // SINGLE
                    recordEntrySingleRepository.findById(entry.getRecordEntryId())
                            .ifPresent(s -> builder
                                    .procedureCode(s.getProcedureCode())
                                    .procedureDetail(s.getProcedureDetail()));
            case 1 -> // BRACES
                    recordEntryBracesRepository.findById(entry.getRecordEntryId())
                            .ifPresent(b -> builder
                                    .bracketType(b.getBracketType())
                                    .archWireSize(b.getArchWireSize())
                                    .adjustmentNote(b.getAdjustmentNote())
                                    .overjetMm(b.getOverjetMm())
                                    .overbiteMm(b.getOverbiteMm()));
            case 2 -> // IMPLANT
                    recordEntryImplantRepository.findById(entry.getRecordEntryId())
                            .ifPresent(i -> builder
                                    .implantBrand(i.getImplantBrand())
                                    .implantSize(i.getImplantSize())
                                    .torqueNcm(i.getTorqueNcm())
                                    .boneGraftUsed(i.isBoneGraftUsed())
                                    .stage(i.getStage()));
            default -> { } // CONSULTATION: không có bảng detail riêng
        }

        return builder.build();
    }

    // Admin xem phiếu khám theo bookingId, bỏ qua kiểm tra ownership
    @Override
    public MedicalRecordResponse getMedicalRecordForAdmin(String bookingId) {
        MedicalRecord record = medicalRecordRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new NotFoundException("Chưa có phiếu khám cho booking này"));

        List<RecordEntry> entries = recordEntryRepository.findByMedicalRecordId(
                record.getMedicalRecordId());

        return mapToResponse(record, entries);
    }
}

