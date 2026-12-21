package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.entity.Role;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.security.CustomUserDetails;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DoctorRecordAccessGuardTest {

    @Mock BookingRepository bookingRepository;

    @InjectMocks
    DoctorRecordAccessGuard guard;

    private static final String STAFF = "staff-001";
    private static final String OTHER = "staff-002";
    private static final String PROFILE = "pp-001";

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    // Dang nhap voi staffId (null nếu tài khoản không gắn hồ sơ nhân viên) và danh sách role
    private void login(String staffId, String... roleNames) {
        Set<Role> roles = new HashSet<>();
        for (String r : roleNames) {
            roles.add(Role.builder().roleName(r).build());
        }
        Staff staff = staffId == null ? null : Staff.builder().staffId(staffId).staffType(1).build();
        Account account = Account.builder().accountId("acc-1").staff(staff).build();
        account.setRoles(roles);
        CustomUserDetails principal = new CustomUserDetails(account);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }

    // Phiếu khám có booking do bác sĩ staffId phụ trách
    private MedicalRecord recordOwnedBy(String staffId) {
        Staff doctor = Staff.builder().staffId(staffId).staffType(1).build();
        DoctorSchedule schedule = DoctorSchedule.builder().doctor(doctor).build();
        Booking booking = Booking.builder().doctorSchedule(schedule).build();
        return MedicalRecord.builder().booking(booking).build();
    }

    // ---------- checkCanWrite ----------

    @Test
    void checkCanWrite_noAuthentication_denied() {
        assertThatThrownBy(() -> guard.checkCanWrite(recordOwnedBy(STAFF)))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void checkCanWrite_principalNotUserDetails_denied() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("anonymous", null, List.of()));

        assertThatThrownBy(() -> guard.checkCanWrite(recordOwnedBy(STAFF)))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void checkCanWrite_admin_allowedEvenIfNotOwner() {
        login(OTHER, "ADMIN");

        assertThatCode(() -> guard.checkCanWrite(recordOwnedBy(STAFF))).doesNotThrowAnyException();
    }

    @Test
    void checkCanWrite_patientRole_skipsDoctorCheck() {
        login(null, "PATIENT");

        assertThatCode(() -> guard.checkCanWrite(recordOwnedBy(STAFF))).doesNotThrowAnyException();
    }

    @Test
    void checkCanWrite_doctorWithoutStaffProfile_denied() {
        login(null, "DOCTOR");

        assertThatThrownBy(() -> guard.checkCanWrite(recordOwnedBy(STAFF)))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("chưa được gắn");
    }

    @Test
    void checkCanWrite_ownerDoctor_allowed() {
        login(STAFF, "DOCTOR");

        assertThatCode(() -> guard.checkCanWrite(recordOwnedBy(STAFF))).doesNotThrowAnyException();
    }

    @Test
    void checkCanWrite_otherDoctor_denied() {
        login(OTHER, "DOCTOR");

        assertThatThrownBy(() -> guard.checkCanWrite(recordOwnedBy(STAFF)))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void checkCanWrite_noBooking_usesDoctorOnRecord() {
        Staff doctor = Staff.builder().staffId(STAFF).staffType(1).build();
        MedicalRecord record = MedicalRecord.builder().doctor(doctor).build();
        login(STAFF, "DOCTOR");

        assertThatCode(() -> guard.checkCanWrite(record)).doesNotThrowAnyException();
    }

    @Test
    void checkCanWrite_noBookingAndNoDoctor_denied() {
        MedicalRecord record = MedicalRecord.builder().build();
        login(STAFF, "DOCTOR");

        assertThatThrownBy(() -> guard.checkCanWrite(record))
                .isInstanceOf(AccessDeniedException.class);
    }

    // ---------- checkCanRead ----------

    @Test
    void checkCanRead_noPatientProfile_fallsBackToWriteCheck() {
        MedicalRecord record = recordOwnedBy(STAFF);
        login(OTHER, "DOCTOR");

        assertThatThrownBy(() -> guard.checkCanRead(record))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void checkCanRead_patientProfile_doctorHasBooking_allowed() {
        MedicalRecord record = recordWithProfile();
        when(bookingRepository.existsByPatientProfile_PatientProfileIdAndDoctorSchedule_Doctor_StaffId(PROFILE, STAFF))
                .thenReturn(true);
        login(STAFF, "DOCTOR");

        assertThatCode(() -> guard.checkCanRead(record)).doesNotThrowAnyException();
    }

    @Test
    void checkCanRead_patientProfile_doctorNoBooking_denied() {
        MedicalRecord record = recordWithProfile();
        when(bookingRepository.existsByPatientProfile_PatientProfileIdAndDoctorSchedule_Doctor_StaffId(PROFILE, STAFF))
                .thenReturn(false);
        login(STAFF, "DOCTOR");

        assertThatThrownBy(() -> guard.checkCanRead(record))
                .isInstanceOf(AccessDeniedException.class);
    }

    // ---------- checkCanReadPatientProfile ----------

    @Test
    void checkCanReadPatientProfile_admin_skipsRepository() {
        login(OTHER, "ADMIN");

        assertThatCode(() -> guard.checkCanReadPatientProfile(PROFILE)).doesNotThrowAnyException();
        verifyNoInteractions(bookingRepository);
    }

    @Test
    void checkCanReadPatientProfile_doctorNoBooking_denied() {
        when(bookingRepository.existsByPatientProfile_PatientProfileIdAndDoctorSchedule_Doctor_StaffId(
                eq(PROFILE), eq(STAFF))).thenReturn(false);
        login(STAFF, "DOCTOR");

        assertThatThrownBy(() -> guard.checkCanReadPatientProfile(PROFILE))
                .isInstanceOf(AccessDeniedException.class);
    }

    private MedicalRecord recordWithProfile() {
        PatientProfile profile = PatientProfile.builder().patientProfileId(PROFILE).build();
        return MedicalRecord.builder().patientProfile(profile).build();
    }
}
