package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.security.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.Set;
import java.util.stream.Collectors;

/**
 * Kiểm tra quyền của bác sĩ trên dữ liệu X-quang và sơ đồ răng (TASK-C7).
 * Logic ghi chép từ checkDoctorOwnership của MedicalRecordServiceImpl, đặt riêng để không đổi hành vi MedicalRecord.
 * Chỉ áp cho người gọi có role DOCTOR. ADMIN được giữ quyền; PATIENT đi qua endpoint riêng
 * đã kiểm quyền sở hữu bằng validateMedicalRecordAccess nên không kiểm lại ở đây.
 */
@Component
@RequiredArgsConstructor
public class DoctorRecordAccessGuard {

    private final BookingRepository bookingRepository;

    // Ghi (upload, xóa X-quang, lưu sơ đồ răng): chỉ bác sĩ chủ lịch của booking gắn với phiếu khám
    public void checkCanWrite(MedicalRecord record) {
        String staffId = currentDoctorStaffIdOrNull();
        if (staffId == null) {
            return;
        }
        if (!staffId.equals(ownerDoctorStaffId(record))) {
            throw new AccessDeniedException("Bạn không có quyền thao tác trên phiếu khám này");
        }
    }

    // Đọc phiếu khám: bác sĩ phải có ít nhất một booking với hồ sơ bệnh nhân của phiếu
    public void checkCanRead(MedicalRecord record) {
        if (record.getPatientProfile() == null) {
            // Không xác định được hồ sơ thì chỉ bác sĩ chủ phiếu được xem
            checkCanWrite(record);
            return;
        }
        checkCanReadPatientProfile(record.getPatientProfile().getPatientProfileId());
    }

    // Đọc lịch sử răng theo hồ sơ: bác sĩ phải có ít nhất một booking với hồ sơ này
    public void checkCanReadPatientProfile(String patientProfileId) {
        String staffId = currentDoctorStaffIdOrNull();
        if (staffId == null) {
            return;
        }
        if (!bookingRepository.existsByPatientProfile_PatientProfileIdAndDoctorSchedule_Doctor_StaffId(
                patientProfileId, staffId)) {
            throw new AccessDeniedException("Bạn không có quyền xem dữ liệu của bệnh nhân này");
        }
    }

    // Bác sĩ chủ lịch của booking; phiếu không gắn booking thì dùng bác sĩ ghi trên phiếu
    private String ownerDoctorStaffId(MedicalRecord record) {
        Booking booking = record.getBooking();
        if (booking != null && booking.getDoctorSchedule() != null) {
            return booking.getDoctorSchedule().getDoctor().getStaffId();
        }
        return record.getDoctor() != null ? record.getDoctor().getStaffId() : null;
    }

    // Trả staffId nếu người gọi là bác sĩ (không phải ADMIN); null nghĩa là không cần kiểm quyền bác sĩ
    private String currentDoctorStaffIdOrNull() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof CustomUserDetails user)) {
            throw new AccessDeniedException("Bạn không có quyền thực hiện hành động này");
        }
        Set<String> roles = auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toSet());
        if (roles.contains("ROLE_ADMIN") || !roles.contains("ROLE_DOCTOR")) {
            return null;
        }
        String staffId = user.getStaffId();
        if (staffId == null) {
            throw new AccessDeniedException("Tài khoản chưa được gắn với hồ sơ bác sĩ");
        }
        return staffId;
    }
}
