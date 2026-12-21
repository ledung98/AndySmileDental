package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.dto.response.doctor.XRayImageResponse;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.entity.XRayImage;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.repository.MedicalRecordAmendmentRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.XRayImageRepository;
import com.andysmiledental.api.service.interfaces.shared.IFileStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * NT-04 phần 1: kiểm thử đơn vị XRayServiceImpl (QA-02 TC-XRAY-001, 004, 005, 006).
 * Lưu trữ file được giả lập; kiểm định dạng và lỗi Cloudinary nằm ở FileStorageServiceImplTest.
 */
@ExtendWith(MockitoExtension.class)
class XRayServiceImplTest {

    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final String URL = "https://res.cloudinary.com/demo/image/upload/v1/dental/xray/mr-1/a.jpg";

    @Mock XRayImageRepository xRayImageRepository;
    @Mock MedicalRecordRepository medicalRecordRepository;
    @Mock IFileStorageService fileStorageService;
    @Mock DoctorRecordAccessGuard accessGuard;
    @Mock MedicalRecordAmendmentRepository amendmentRepository;

    XRayServiceImpl service;
    MedicalRecord record;
    MockMultipartFile jpg = new MockMultipartFile("file", "a.jpg", "image/jpeg", new byte[]{1, 2, 3});

    @BeforeEach
    void setUp() {
        ClinicalAttachmentEditPolicy policy = new ClinicalAttachmentEditPolicy(medicalRecordRepository, amendmentRepository);
        service = new XRayServiceImpl(xRayImageRepository, medicalRecordRepository, fileStorageService, accessGuard, policy);
        Booking booking = Booking.builder().bookingId("bk-1").bookingStatus(3).build();
        record = MedicalRecord.builder().medicalRecordId("mr-1").booking(booking)
                .doctor(Staff.builder().staffId("doc-1").build()).build();
    }

    @Test
    void tcXray001_uploadStoresImageUnderRecordFolder() {
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));
        when(fileStorageService.storePublicImage(jpg, "xray/mr-1")).thenReturn(URL);
        when(xRayImageRepository.save(any(XRayImage.class))).thenAnswer(inv -> inv.getArgument(0));

        XRayImageResponse res = service.upload("mr-1", jpg, "Phim toàn cảnh", null);

        assertThat(res.getImageUrl()).isEqualTo(URL);
        assertThat(res.getCaption()).isEqualTo("Phim toàn cảnh");
    }

    @Test
    void tcXray003_storageErrorLeavesNoRecord() {
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));
        when(fileStorageService.storePublicImage(any(), anyString()))
                .thenThrow(new BadRequestException("Khong the upload anh, vui long thu lai"));

        assertThatThrownBy(() -> service.upload("mr-1", jpg, null, null))
                .isInstanceOf(BadRequestException.class);
        verify(xRayImageRepository, never()).save(any());
    }

    @Test
    void tcXray004_deleteRemovesRecordAfterBestEffortFileDelete() {
        XRayImage image = XRayImage.builder().id(5L).medicalRecord(record).imagePath(URL).build();
        when(xRayImageRepository.findById(5L)).thenReturn(Optional.of(image));

        service.delete(5L, null);

        verify(fileStorageService).deletePublicFile(URL);
        verify(xRayImageRepository).delete(image);
    }

    @Test
    void tcXray005_otherDoctorCannotUploadAndFileIsNotSent() {
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));
        doThrow(new AccessDeniedException("Bạn không có quyền thao tác trên phiếu khám này"))
                .when(accessGuard).checkCanWrite(record);

        assertThatThrownBy(() -> service.upload("mr-1", jpg, null, null))
                .isInstanceOf(AccessDeniedException.class);
        // Kiểm quyền phải chạy trước khi đẩy file lên Cloudinary
        verify(fileStorageService, never()).storePublicImage(any(), anyString());
    }

    @Test
    void tcXray005_otherDoctorCannotDelete() {
        XRayImage image = XRayImage.builder().id(5L).medicalRecord(record).imagePath(URL).build();
        when(xRayImageRepository.findById(5L)).thenReturn(Optional.of(image));
        doThrow(new AccessDeniedException("Bạn không có quyền thao tác trên phiếu khám này"))
                .when(accessGuard).checkCanWrite(record);

        assertThatThrownBy(() -> service.delete(5L, null)).isInstanceOf(AccessDeniedException.class);
        verify(fileStorageService, never()).deletePublicFile(anyString());
        verify(xRayImageRepository, never()).delete(any());
    }

    @Test
    void tcXray005_otherDoctorCannotList() {
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));
        doThrow(new AccessDeniedException("Bạn không có quyền thao tác trên phiếu khám này"))
                .when(accessGuard).checkCanRead(record);

        assertThatThrownBy(() -> service.getByMedicalRecord("mr-1")).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void tcXray006_uploadForCaseCompletedYesterdayIsRejected() {
        record.getBooking().setClinicalCompletedAt(LocalDateTime.now(VN).minusDays(1));
        when(medicalRecordRepository.findById("mr-1")).thenReturn(Optional.of(record));

        assertThatThrownBy(() -> service.upload("mr-1", jpg, null, "Bổ sung"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("chỉ được bổ sung trong ngày hoàn thành");
        verify(fileStorageService, never()).storePublicImage(any(), anyString());
    }

    @Test
    void tcXray006_deleteAfterCompletionTodayNeedsReason() {
        record.getBooking().setClinicalCompletedAt(LocalDateTime.now(VN).minusMinutes(10));
        XRayImage image = XRayImage.builder().id(5L).medicalRecord(record).imagePath(URL).build();
        when(xRayImageRepository.findById(5L)).thenReturn(Optional.of(image));

        assertThatThrownBy(() -> service.delete(5L, ""))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("cần nhập lý do bổ sung");
        verify(xRayImageRepository, never()).delete(any());

        service.delete(5L, "Ảnh mờ");
        verify(amendmentRepository).save(any());
        verify(fileStorageService).deletePublicFile(eq(URL));
    }
}
