package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.dto.request.doctor.ToothRecordRequest;
import com.andysmiledental.api.dto.response.doctor.DentalChartResponse;
import com.andysmiledental.api.dto.response.doctor.ToothRecordResponse;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.MedicalRecordAmendment;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.entity.ToothRecord;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.constant.ToothCondition;
import com.andysmiledental.api.repository.MedicalRecordAmendmentRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.PatientProfileRepository;
import com.andysmiledental.api.repository.ToothRecordRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * NT-01: kiểm thử đơn vị ToothRecordServiceImpl (QA-02 TC-CHART-001 đến 006).
 * Dùng ClinicalAttachmentEditPolicy thật với repository giả để kiểm luôn quy tắc sửa sau khi hoàn thành chuyên môn.
 */
@ExtendWith(MockitoExtension.class)
class ToothRecordServiceImplTest {

    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    @Mock ToothRecordRepository toothRecordRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock PatientProfileRepository patientProfileRepository;
    @Mock DoctorRecordAccessGuard accessGuard;
    @Mock MedicalRecordAmendmentRepository amendmentRepository;

    ToothRecordServiceImpl service;

    @BeforeEach
    void setUp() {
        ClinicalAttachmentEditPolicy policy = new ClinicalAttachmentEditPolicy(medicalRecordRepository, amendmentRepository);
        service = new ToothRecordServiceImpl(toothRecordRepository, medicalRecordRepository,
                patientProfileRepository, accessGuard, policy);
    }

    // Phiếu khám của ca đang khám (chưa hoàn thành chuyên môn)
    private MedicalRecord recordInProgress() {
        Booking booking = Booking.builder().bookingId("bk-1").bookingStatus(3).build();
        return MedicalRecord.builder().medicalRecordId("mr-1").booking(booking)
                .doctor(Staff.builder().staffId("doc-1").build()).build();
    }

    // Phiếu khám của ca đã hoàn thành chuyên môn vào thời điểm cho trước
    private MedicalRecord recordCompletedAt(LocalDateTime completedAt) {
        MedicalRecord record = recordInProgress();
        record.getBooking().setClinicalCompletedAt(completedAt);
        return record;
    }

    private ToothRecordRequest.ToothEntry tooth(int number, String condition) {
        ToothRecordRequest.ToothEntry entry = new ToothRecordRequest.ToothEntry();
        entry.setToothNumber((short) number);
        entry.setCondition(condition);
        return entry;
    }

    private ToothRecordRequest request(String reason, ToothRecordRequest.ToothEntry... teeth) {
        ToothRecordRequest req = new ToothRecordRequest();
        req.setTeeth(new ArrayList<>(List.of(teeth)));
        req.setReason(reason);
        return req;
    }

    // saveAll trả lại đúng danh sách được lưu để kiểm dữ liệu trả về
    @SuppressWarnings("unchecked")
    private void echoSaveAll() {
        when(toothRecordRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void tcChart001_savesValidConditionsAsNewSnapshot() {
        MedicalRecord record = recordInProgress();
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));
        echoSaveAll();

        DentalChartResponse res = service.saveChart("mr-1",
                request(null, tooth(11, "CARIES"), tooth(21, "FILLED"), tooth(36, "MISSING")));

        // Sơ đồ cũ bị xoá trước khi lưu bản mới
        verify(toothRecordRepository).deleteByMedicalRecord_MedicalRecordId("mr-1");
        assertThat(res.getTeeth()).extracting(ToothRecordResponse::getToothNumber)
                .containsExactly((short) 11, (short) 21, (short) 36);
        assertThat(res.getTeeth()).extracting(ToothRecordResponse::getCondition)
                .containsExactly("CARIES", "FILLED", "MISSING");
        // Ca đang khám thì không ghi lịch sử bổ sung
        verify(amendmentRepository, never()).save(any());
    }

    @Test
    void tcChart001_emptyListClearsChart() {
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(recordInProgress()));
        echoSaveAll();
        ToothRecordRequest req = new ToothRecordRequest();
        req.setTeeth(null);

        DentalChartResponse res = service.saveChart("mr-1", req);

        verify(toothRecordRepository).deleteByMedicalRecord_MedicalRecordId("mr-1");
        assertThat(res.getTeeth()).isEmpty();
    }

    @Test
    void tcChart002_unknownConditionIsRejected() {
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(recordInProgress()));

        assertThatThrownBy(() -> service.saveChart("mr-1", request(null, tooth(11, "BROKEN"))))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Tình trạng răng không hợp lệ: BROKEN");
        verify(toothRecordRepository, never()).saveAll(anyList());
    }

    @Test
    void tcChart002_conditionIsCaseSensitive() {
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(recordInProgress()));

        assertThatThrownBy(() -> service.saveChart("mr-1", request(null, tooth(11, "caries"))))
                .isInstanceOf(BadRequestException.class);
    }

    /**
     * TC-CHART-003, PD-07: ghi lại hành vi hiện tại. Đặc tả mong đợi mã răng ngoài hệ FDI bị từ chối,
     * nhưng service không kiểm mã răng nên các mã 0, 10, 19, 49, 99 vẫn được lưu.
     * Test này giữ hành vi thật để làm bằng chứng; QA-03 ghi TC-CHART-003 theo kết quả này.
     */
    @Test
    void tcChart003_def07_toothNumberOutsideFdiIsRejectedBeforeAnyWrite() {
        // DEF-07: mỗi số răng ngoài FDI đều bị từ chối 400 và sơ đồ cũ không bị xoá
        for (int invalid : new int[]{0, 10, 19, 49, 99}) {
            when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(recordInProgress()));

            assertThatThrownBy(() -> service.saveChart("mr-1", request(null,
                    tooth(11, "NORMAL"), tooth(invalid, "NORMAL"))))
                    .isInstanceOf(BadRequestException.class)
                    .hasMessageContaining("FDI: " + invalid);
        }
        verify(toothRecordRepository, never()).deleteByMedicalRecord_MedicalRecordId(any());
        verify(toothRecordRepository, never()).saveAll(any());
    }

    @Test
    void tcChart003_def07_fdiBoundariesAreAccepted() {
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(recordInProgress()));
        echoSaveAll();

        DentalChartResponse res = service.saveChart("mr-1", request(null,
                tooth(11, "NORMAL"), tooth(18, "NORMAL"), tooth(21, "NORMAL"), tooth(28, "NORMAL"),
                tooth(31, "NORMAL"), tooth(38, "NORMAL"), tooth(41, "NORMAL"), tooth(48, "NORMAL")));

        assertThat(res.getTeeth()).hasSize(8);
    }

    @Test
    void tcChart004_otherDoctorCannotSave() {
        MedicalRecord record = recordInProgress();
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));
        doThrow(new AccessDeniedException("Bạn không có quyền thao tác trên phiếu khám này"))
                .when(accessGuard).checkCanWrite(record);

        assertThatThrownBy(() -> service.saveChart("mr-1", request(null, tooth(11, "CARIES"))))
                .isInstanceOf(AccessDeniedException.class);
        verify(toothRecordRepository, never()).deleteByMedicalRecord_MedicalRecordId(any());
    }

    @Test
    void tcChart004_otherDoctorCannotRead() {
        MedicalRecord record = recordInProgress();
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));
        doThrow(new AccessDeniedException("Bạn không có quyền thao tác trên phiếu khám này"))
                .when(accessGuard).checkCanRead(record);

        assertThatThrownBy(() -> service.getChartByMedicalRecord("mr-1"))
                .isInstanceOf(AccessDeniedException.class);
        verify(toothRecordRepository, never()).findByMedicalRecord_MedicalRecordId(any());
    }

    @Test
    void missingMedicalRecordReturnsNotFound() {
        when(medicalRecordRepository.findById("mr-x")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.saveChart("mr-x", request(null)))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void tcChart005_editAfterCompletionTodayWithoutReasonIsRejected() {
        MedicalRecord record = recordCompletedAt(LocalDateTime.now(VN).minusMinutes(5));
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));

        assertThatThrownBy(() -> service.saveChart("mr-1", request("  ", tooth(11, "CARIES"))))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("cần nhập lý do bổ sung");
        verify(toothRecordRepository, never()).deleteByMedicalRecord_MedicalRecordId(any());
    }

    @Test
    void tcChart005_editAfterCompletionTodayWithReasonIsSavedAndAudited() {
        MedicalRecord record = recordCompletedAt(LocalDateTime.now(VN).minusMinutes(5));
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));
        echoSaveAll();

        service.saveChart("mr-1", request("Bổ sung răng 21", tooth(21, "CROWN")));

        ArgumentCaptor<MedicalRecordAmendment> captor = ArgumentCaptor.forClass(MedicalRecordAmendment.class);
        verify(amendmentRepository).save(captor.capture());
        assertThat(captor.getValue().getReason()).isEqualTo("Sơ đồ răng: Bổ sung răng 21");
        assertThat(record.isEditedAfterDone()).isTrue();
    }

    @Test
    void tcChart005_editCaseCompletedYesterdayIsRejected() {
        MedicalRecord record = recordCompletedAt(LocalDateTime.now(VN).minusDays(1));
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));

        assertThatThrownBy(() -> service.saveChart("mr-1", request("Bổ sung", tooth(21, "CROWN"))))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("chỉ được bổ sung trong ngày hoàn thành");
        verify(amendmentRepository, never()).save(any());
    }

    @Test
    void tcChart006_historyGroupsRecordsByTooth() {
        when(patientProfileRepository.existsById("pp-1")).thenReturn(true);
        ToothRecord first = ToothRecord.builder().id(1L).toothNumber((short) 21)
                .condition(ToothCondition.CARIES).recordedAt(LocalDateTime.now(VN).minusDays(30)).build();
        ToothRecord second = ToothRecord.builder().id(2L).toothNumber((short) 21)
                .condition(ToothCondition.FILLED).recordedAt(LocalDateTime.now(VN)).build();
        ToothRecord other = ToothRecord.builder().id(3L).toothNumber((short) 36)
                .condition(ToothCondition.MISSING).recordedAt(LocalDateTime.now(VN)).build();
        when(toothRecordRepository.findByMedicalRecord_PatientProfile_PatientProfileId("pp-1"))
                .thenReturn(List.of(first, second, other));

        Map<Short, List<ToothRecordResponse>> history = service.getHistoryByPatient("pp-1");

        assertThat(history.get((short) 21)).extracting(ToothRecordResponse::getCondition)
                .containsExactly("CARIES", "FILLED");
        assertThat(history.get((short) 36)).hasSize(1);
        verify(accessGuard).checkCanReadPatientProfile("pp-1");
    }

    @Test
    void tcChart006_historyOfUnknownPatientReturnsNotFound() {
        when(patientProfileRepository.existsById("pp-x")).thenReturn(false);

        assertThatThrownBy(() -> service.getHistoryByPatient("pp-x"))
                .isInstanceOf(NotFoundException.class);
        verify(accessGuard, never()).checkCanReadPatientProfile(any());
    }
}
