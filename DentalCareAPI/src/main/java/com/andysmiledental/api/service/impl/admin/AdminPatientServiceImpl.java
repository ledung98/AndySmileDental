package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.MergePatientRequest;
import org.hibernate.Hibernate;
import com.andysmiledental.api.dto.response.admin.PatientDetailResponse;
import com.andysmiledental.api.dto.response.admin.PatientResponse;
import com.andysmiledental.api.dto.response.booking.BookingResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.admin.IAdminPatientService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminPatientServiceImpl implements IAdminPatientService {

    private final PatientRepository patientRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final AccountRepository accountRepository;
    private final BookingRepository bookingRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final PrescriptionRepository prescriptionRepository;

    // Lấy danh sách patient, nếu keyword rỗng thì lấy tất cả, có phân trang
    // Native query của searchPatients không map tên field Java sang tên cột, nên phải sort theo created_at
    // (sort theo createdAt sẽ sinh SQL lỗi: column "createdat" does not exist)
    @Override
    public Page<PatientResponse> getPatients(String keyword, Pageable pageable) {
        Page<Patient> patients;
        if (keyword == null || keyword.isBlank()) {
            patients = patientRepository.findByDeletedFalse(pageable);
        } else {
            Pageable nativePageable = PageRequest.of(
                    pageable.getPageNumber(), pageable.getPageSize(), Sort.by(Sort.Direction.DESC, "created_at"));
            patients = patientRepository.searchPatients(keyword.trim(), nativePageable);
        }
        return patients.map(this::toResponse);
    }

    // Lấy chi tiết một patient theo ID
    @Override
    public PatientResponse getPatientById(String patientId) {
        Patient patient = findPatientOrThrow(patientId);
        return toResponse(patient);
    }

    // Lấy chi tiết đầy đủ bệnh nhân kèm 10 booking gần nhất — dùng cho trang detail admin và lễ tân
    @Override
    public PatientDetailResponse getPatientDetail(String patientId) {
        Patient patient = findPatientOrThrow(patientId);
        List<PatientProfile> profiles = patientProfileRepository.findByPatient(patient);

        Optional<Account> accountOpt = profiles.stream()
                .map(this::safeGetAccount)
                .filter(a -> a != null && !a.isDeleted())
                .findFirst();

        // Lấy 10 booking gần nhất để hiển thị lịch sử hoạt động của bệnh nhân
        List<BookingResponse> recentBookings = bookingRepository
                .findTop10ByPatientId(patientId, PageRequest.of(0, 10))
                .stream()
                .map(this::toBookingResponse)
                .collect(Collectors.toList());

        PatientDetailResponse.PatientDetailResponseBuilder builder = PatientDetailResponse.builder()
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .fullName(patient.getFullName())
                .phoneNumber(patient.getPhoneNumber())
                .email(patient.getEmail())
                .identityNumber(patient.getIdentityNumber())
                .gender(patient.getGender())
                .dateOfBirth(patient.getDateOfBirth())
                .bloodType(patient.getBloodType())
                .allergyNote(patient.getAllergyNote())
                .medicalHistory(patient.getMedicalHistory())
                .createdAt(patient.getCreatedAt())
                .recentBookings(recentBookings);

        accountOpt.ifPresent(acc -> builder
                .accountId(acc.getAccountId())
                .accountLocked(acc.isLocked())
                .accountActive(acc.isActive())
                .noshowCount(acc.getNoshowCount())
                .consecutiveNoshowCount(acc.getConsecutiveNoshowCount())
                .noshowUnlockCount(acc.getNoshowUnlockCount())
                .cancelCount(acc.getCancelCount()));

        return builder.build();
    }

    // Khoá tài khoản: tìm account liên kết qua patient_profile, set is_locked = true
    @Override
    @Transactional
    public void lockAccount(String patientId) {
        Account account = findAccountByPatientOrThrow(patientId);
        if (account.isLocked()) {
            throw new BadRequestException("Tài khoản đã bị khoá rồi");
        }
        account.setLocked(true);
        accountRepository.save(account);
    }

    // Mở khoá và đặt lại số lần vắng liên tiếp, giữ tổng số lần vắng để bảo toàn lịch sử.
    // Tăng số lần mở khoá để theo dõi các lần can thiệp của quản trị viên.
    @Override
    @Transactional
    public void unlockAccount(String patientId) {
        Account account = findAccountByPatientOrThrow(patientId);
        if (!account.isLocked()) {
            throw new BadRequestException("Tài khoản chưa bị khoá");
        }
        account.setLocked(false);
        account.setConsecutiveNoshowCount(0);
        account.setNoshowUnlockCount(account.getNoshowUnlockCount() + 1);
        accountRepository.save(account);
    }

    // Merge hồ sơ bệnh nhân: chuyển toàn bộ booking + medical_record từ phụ sang chính
    // Xoá cứng patient_profile của patient phụ, đánh is_deleted = true cho patient phụ
    // Toàn bộ thao tác trong 1 transaction
    @Override
    @Transactional
    public void mergePatients(MergePatientRequest request) {
        String primaryId = request.getPrimaryPatientId();
        String secondaryId = request.getSecondaryPatientId();

        // Không được merge chính nó
        if (primaryId.equals(secondaryId)) {
            throw new BadRequestException("Không được merge một hồ sơ với chính nó");
        }

        Patient primary = findPatientOrThrow(primaryId);
        Patient secondary = findPatientOrThrow(secondaryId);

        // Lấy tất cả profile của patient chính và phụ
        List<PatientProfile> primaryProfiles = patientProfileRepository.findByPatient(primary);
        List<PatientProfile> secondaryProfiles = patientProfileRepository.findByPatient(secondary);

        if (primaryProfiles.isEmpty()) {
            throw new BadRequestException("Patient chính không có profile nào");
        }

        PatientProfile targetProfile = primaryProfiles.getFirst();

        // Chuyển booking, phiếu khám và đơn thuốc trước khi xóa hồ sơ phụ.
        for (PatientProfile sourceProfile : secondaryProfiles) {
            bookingRepository.reassignBookings(targetProfile, sourceProfile);
            medicalRecordRepository.reassignMedicalRecords(targetProfile, sourceProfile);
            prescriptionRepository.reassignPrescriptions(targetProfile, sourceProfile);
        }

        // Xoá cứng tất cả patient_profile của patient phụ
        patientProfileRepository.deleteAllByPatient(secondary);

        // Đánh is_deleted = true cho patient phụ
        secondary.setDeleted(true);
        patientRepository.save(secondary);
    }

    // Giải phóng SĐT: xoá phone_number khỏi patient để SĐT có thể dùng lại
    @Override
    @Transactional
    public void releasePhoneNumber(String patientId) {
        Patient patient = findPatientOrThrow(patientId);
        if (patient.getPhoneNumber() == null) {
            throw new BadRequestException("Patient này không có SĐT để giải phóng");
        }
        patient.setPhoneNumber(null);
        patientRepository.save(patient);
    }

    // Helper: tìm patient hoặc throw NotFoundException
    private Patient findPatientOrThrow(String patientId) {
        return patientRepository.findById(patientId)
                .filter(p -> !p.isDeleted())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy patient: " + patientId));
    }

    // Helper: lấy Account từ PatientProfile an toàn — tránh EntityNotFoundException do lazy proxy
    // khi account bị xoá cứng khỏi DB nhưng patient_profile vẫn còn account_id cũ
    // Hibernate có thể throw org.hibernate.ObjectNotFoundException (subclass của JPA EntityNotFoundException)
    // nên bắt Exception rộng hơn để chắc chắn không bị sót
    private Account safeGetAccount(PatientProfile profile) {
        try {
            Account account = profile.getAccount();
            if (account == null) return null;
            // Truy cập field để trigger Hibernate load proxy — phát hiện account "ma" sớm
            Hibernate.initialize(account);
            return account;
        } catch (Exception e) {
            // Bỏ qua: account bị xoá cứng khỏi DB, patient_profile còn account_id cũ
            return null;
        }
    }

    // Helper: tìm account liên kết với patient qua patient_profile
    private Account findAccountByPatientOrThrow(String patientId) {
        Patient patient = findPatientOrThrow(patientId);
        List<PatientProfile> profiles = patientProfileRepository.findByPatient(patient);
        return profiles.stream()
                .map(this::safeGetAccount)
                .filter(a -> a != null && !a.isDeleted())
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Patient này chưa có tài khoản liên kết"));
    }

    // Chuyển Patient entity sang PatientResponse DTO, kèm thông tin account nếu có
    private PatientResponse toResponse(Patient patient) {
        List<PatientProfile> profiles = patientProfileRepository.findByPatient(patient);

        Optional<Account> accountOpt = profiles.stream()
                .map(this::safeGetAccount)
                .filter(a -> a != null && !a.isDeleted())
                .findFirst();

        PatientResponse.PatientResponseBuilder builder = PatientResponse.builder()
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .fullName(patient.getFullName())
                .phoneNumber(patient.getPhoneNumber())
                .email(patient.getEmail())
                .identityNumber(patient.getIdentityNumber())
                .gender(patient.getGender())
                .dateOfBirth(patient.getDateOfBirth())
                .bloodType(patient.getBloodType())
                .allergyNote(patient.getAllergyNote())
                .medicalHistory(patient.getMedicalHistory())
                .deleted(patient.isDeleted())
                .createdAt(patient.getCreatedAt());

        accountOpt.ifPresent(account -> builder
                .accountId(account.getAccountId())
                .accountLocked(account.isLocked())
                .accountActive(account.isActive())
                .noshowCount(account.getNoshowCount())
                .cancelCount(account.getCancelCount()));

        return builder.build();
    }

    // Helper: chuyển Booking entity sang BookingResponse gọn — dùng cho danh sách booking gần nhất trong detail
    private BookingResponse toBookingResponse(Booking booking) {
        BookingResponse.BookingResponseBuilder b = BookingResponse.builder()
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .bookingType(booking.getBookingType())
                .bookingStatus(booking.getBookingStatus())
                .bookingStatusName(resolveBookingStatusName(booking.getBookingStatus()))
                .paymentStatus(booking.getPaymentStatus())
                .bookedAt(booking.getBookedAt())
                .createdAt(booking.getCreatedAt());

        if (booking.getPatientProfile() != null && booking.getPatientProfile().getPatient() != null) {
            b.patientName(booking.getPatientProfile().getPatient().getFullName());
        }
        if (booking.getDoctorSchedule() != null) {
            DoctorSchedule ds = booking.getDoctorSchedule();
            b.workDate(ds.getWorkDate()).startTime(ds.getStartTime());
            if (ds.getDoctor() != null) b.doctorName(ds.getDoctor().getFullName());
            if (ds.getService() != null) b.serviceName(ds.getService().getServiceName());
        }
        return b.build();
    }

    // Helper: tra tên trạng thái booking theo ordinal
    private String resolveBookingStatusName(Integer status) {
        if (status == null) return "";
        return switch (status) {
            case 0 -> "Chờ xác nhận";
            case 1 -> "Đã xác nhận";
            case 2 -> "Đã check-in";
            case 3 -> "Đang khám";
            case 4 -> "Hoàn thành";
            case 5 -> "Đã huỷ";
            case 6 -> "Không đến";
            default -> "Không xác định";
        };
    }
}
