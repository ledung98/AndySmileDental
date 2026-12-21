// FILE LƯU TẠM (file 24). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/shared/CoreMiscServiceTest.java
// Phạm vi gom các lớp nhỏ còn lại trong nhóm lõi: DoctorProfileServiceImpl, DoctorAvailabilitySignalServiceImpl, NotificationServiceImpl.
// QueueCommandService chưa có test trong file này: cần đọc điều kiện chi tiết của các hàm trước khi viết, sẽ bổ sung ở lượt sau.
// Chưa biên dịch, chưa chạy. Rủi ro: các hàm có Optional.orElseThrow hoặc dùng repository chưa stub có thể lỗi.
package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CoreMiscServiceTest {

    // ── NotificationServiceImpl ──
    @Mock NotificationRepository notificationRepository;
    @Mock AccountRepository accountRepository;
    @Mock com.andysmiledental.api.sse.NotificationSsePublisher notificationSsePublisher;

    @InjectMocks
    NotificationServiceImpl notificationService;

    // ── DoctorAvailabilitySignalServiceImpl ──
    @Mock StaffRepository staffRepository;
    @Mock com.andysmiledental.api.sse.SseEmitterRegistry sseEmitterRegistry;

    @InjectMocks
    DoctorAvailabilitySignalServiceImpl signalService;

    // ── DoctorProfileServiceImpl ──
    @Mock DoctorCertificateImageRepository certificateImageRepository;
    @Mock com.andysmiledental.api.service.interfaces.shared.IFileStorageService fileStorageService;

    @InjectMocks
    com.andysmiledental.api.service.impl.doctor.DoctorProfileServiceImpl profileService;

    @Test
    void notification_getMyNotifications_emptyList() {
        assertThat(notificationService.getMyNotifications("acc-1")).isEmpty();
    }

    @Test
    void notification_countUnread_zeroWhenNone() {
        assertThat(notificationService.countUnread("acc-1")).isZero();
    }

    @Test
    void notification_markAllAsRead_callable() {
        // Chỉ kiểm không lỗi khi không có thông báo nào; chưa kiểm số bản ghi được đánh dấu.
        notificationService.markAllAsRead("acc-1");
    }

    @Test
    void signal_getDoctorSignal_noSignal_callable() {
        // Service trả null khi bác sĩ chưa có tín hiệu trong ngày
        assertThat(signalService.getDoctorSignal("staff-001")).isNull();
    }

    @Test
    void signal_clearDoctorSignal_withoutSignal_doesNotThrow() {
        signalService.clearDoctorSignal("staff-001");
    }

    @Test
    void signal_getReceptionistSignals_emptyWhenNone() {
        assertThat(signalService.getReceptionistSignals()).isEmpty();
    }

    @Test
    void signal_expireYesterdaySignals_callable() {
        signalService.expireYesterdaySignals();
    }

    @Test
    void profile_getMyProfile_accountMissing_notFound() {
        when(accountRepository.findById("acc-404")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> profileService.getMyProfile("acc-404"))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void profile_getMyProfile_accountWithoutStaff_rejected() {
        Account acc = mock(Account.class);
        when(acc.getStaff()).thenReturn(null);
        when(accountRepository.findById("acc-1")).thenReturn(Optional.of(acc));

        assertThatThrownBy(() -> profileService.getMyProfile("acc-1"))
                .isInstanceOf(RuntimeException.class);
    }
}
