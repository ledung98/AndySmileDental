// FILE LƯU TẠM (file 7). Đích: DentalCareAPI/src/test/java/com/andysmiledental/api/service/impl/admin/AdminScheduleServiceTest.java
// Phạm vi: approveSchedule (trạng thái và quá hạn), bulkApproveSchedules và bulkRejectSchedules (lỗi từng dòng không dừng batch), getPendingSchedules (nhánh không lọc).
// Chưa biên dịch, chưa chạy.
package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.response.admin.BulkApproveResultResponse;
import com.andysmiledental.api.entity.DentalService;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AdminScheduleServiceTest {

    @Mock DoctorScheduleRepository doctorScheduleRepository;
    @Mock BookingRepository bookingRepository;

    @InjectMocks
    AdminScheduleServiceImpl service;

    private DoctorSchedule pendingSchedule(LocalDate workDate) {
        DoctorSchedule s = mock(DoctorSchedule.class);
        when(s.getConfirmStatus()).thenReturn(1);
        when(s.getWorkDate()).thenReturn(workDate);
        when(s.getDoctor()).thenReturn(mock(Staff.class));
        when(s.getService()).thenReturn(mock(DentalService.class));
        return s;
    }

    @Test
    void approveSchedule_notPending_rejected() {
        DoctorSchedule s = mock(DoctorSchedule.class);
        when(s.getConfirmStatus()).thenReturn(2);
        when(doctorScheduleRepository.findById("sched-1")).thenReturn(Optional.of(s));

        assertThatThrownBy(() -> service.approveSchedule("sched-1"))
                .isInstanceOf(BadRequestException.class);
        verify(doctorScheduleRepository, never()).save(any());
    }

    @Test
    void approveSchedule_pastWorkDate_rejected() {
        when(doctorScheduleRepository.findById("sched-1"))
                .thenAnswer(inv -> Optional.of(pendingSchedule(LocalDate.now().minusDays(1))));

        assertThatThrownBy(() -> service.approveSchedule("sched-1"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void approveSchedule_pendingFuture_setsConfirmed() {
        DoctorSchedule s = pendingSchedule(LocalDate.now().plusDays(3));
        when(doctorScheduleRepository.findById("sched-1")).thenReturn(Optional.of(s));

        service.approveSchedule("sched-1");

        verify(s).setConfirmStatus(2);
        verify(doctorScheduleRepository).save(s);
    }

    @Test
    void bulkApproveSchedules_mixedResults_countsSuccessAndFailures() {
        when(doctorScheduleRepository.findById("ok")).thenAnswer(inv -> Optional.of(pendingSchedule(LocalDate.now().plusDays(1))));
        when(doctorScheduleRepository.findById("past")).thenAnswer(inv -> Optional.of(pendingSchedule(LocalDate.now().minusDays(2))));
        when(doctorScheduleRepository.findById("missing")).thenReturn(Optional.empty());

        BulkApproveResultResponse res = service.bulkApproveSchedules(List.of("ok", "past", "missing"));

        assertThat(res.getSuccessCount()).isEqualTo(1);
        assertThat(res.getFailCount()).isEqualTo(2);
    }

    @Test
    void bulkRejectSchedules_notFoundRecordedAsFailure_batchContinues() {
        DoctorSchedule ok = pendingSchedule(LocalDate.now().plusDays(1));
        when(doctorScheduleRepository.findById("ok")).thenReturn(Optional.of(ok));
        when(doctorScheduleRepository.findById("missing")).thenReturn(Optional.empty());

        BulkApproveResultResponse res = service.bulkRejectSchedules(List.of("missing", "ok"), "Trùng lịch");

        assertThat(res.getSuccessCount()).isEqualTo(1);
        assertThat(res.getFailCount()).isEqualTo(1);
    }

    @Test
    void getPendingSchedules_noFilter_usesExpiryQuery() {
        when(doctorScheduleRepository.findPendingByExpiry(anyInt(), any(), anyBoolean(), any()))
                .thenReturn(new PageImpl<>(List.of()));

        assertThat(service.getPendingSchedules(null, null, false, PageRequest.of(0, 10))).isNotNull();
        verify(doctorScheduleRepository).findPendingByExpiry(anyInt(), any(), anyBoolean(), any());
    }
}
