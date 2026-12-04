package com.andysmiledental.api.service;

import com.andysmiledental.api.dto.request.prescription.PrescriptionRequest;
import com.andysmiledental.api.dto.response.prescription.PrescriptionResponse;
import com.andysmiledental.api.dto.response.prescription.RecentPrescriptionResponse;
import java.time.LocalDateTime;
import java.util.List;

public interface PrescriptionService {
    // Bác sĩ xem đơn của ca do mình phụ trách.
    PrescriptionResponse getForDoctor(String bookingId, String staffId);
    // Bác sĩ lưu toàn bộ thuốc và nhận token sửa mới.
    PrescriptionResponse save(String bookingId, String staffId, PrescriptionRequest request);
    // Bác sĩ bỏ đơn khi token sửa còn mới.
    void delete(String bookingId, String staffId, LocalDateTime updatedAt);
    // Gợi ý tên thuốc đã kê theo từ khóa đã chuẩn hóa.
    List<String> medicineNames(String keyword);
    // Lấy năm đơn gần nhất của bác sĩ để chép vào form.
    List<RecentPrescriptionResponse> recent(String staffId);
    // Lễ tân xem đơn của ca.
    PrescriptionResponse getForReceptionist(String bookingId);
    // Bệnh nhân xem đơn của hồ sơ thuộc tài khoản mình.
    PrescriptionResponse getForPatient(String bookingId, String accountId);
    // Lễ tân tải tờ đơn PDF.
    byte[] pdfForReceptionist(String bookingId);
    // Bệnh nhân tải tờ đơn PDF khi có quyền xem.
    byte[] pdfForPatient(String bookingId, String accountId);
}
