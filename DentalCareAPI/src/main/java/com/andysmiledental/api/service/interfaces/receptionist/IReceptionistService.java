package com.andysmiledental.api.service.interfaces.receptionist;

import com.andysmiledental.api.dto.request.receptionist.UnlockAccountRequest;
import com.andysmiledental.api.dto.request.receptionist.WalkInBookingRequest;
import com.andysmiledental.api.dto.request.receptionist.WalkInPatientRequest;
import com.andysmiledental.api.dto.response.booking.BookingResponse;
import com.andysmiledental.api.dto.response.receptionist.WalkInAvailableSlotResponse;
import com.andysmiledental.api.dto.response.receptionist.WalkInPatientSearchResult;

import java.time.LocalDate;
import java.util.List;

public interface IReceptionistService {

    /**
     * Tìm bệnh nhân theo tên, SĐT hoặc mã bệnh nhân.
     * Lễ tân gọi trước để xác định bệnh nhân đã có trong hệ thống chưa.
     */
    List<WalkInPatientSearchResult> searchPatients(String keyword);

    /**
     * Tạo mới bệnh nhân walk-in chưa có trong hệ thống.
     * Tự sinh patient_code, tạo Patient và PatientProfile SELF không gắn account.
     * Trả về WalkInPatientSearchResult để FE dùng luôn patientProfileId cho bước tiếp theo.
     */
    WalkInPatientSearchResult createWalkInPatient(WalkInPatientRequest request);

    /**
     * Lấy danh sách slot khả dụng trong ngày cho luồng walk-in.
     * Nới lỏng hơn patient: bao gồm cả slot confirmStatus=SELF(0) và CONFIRMED(2).
     * Lọc thêm theo serviceId nếu được truyền vào.
     */
    List<WalkInAvailableSlotResponse> getAvailableSlots(LocalDate workDate, Integer serviceId);


//     Tạo booking walk-in: gắn bệnh nhân vào slot, set thẳng CHECKED_IN(2).
//     Bỏ qua ràng buộc "bệnh nhân không có 2 booking active cùng lúc" vì lễ tân
//     biết bệnh nhân đang đứng trước mặt và cần khám ngay.

    BookingResponse createWalkInBooking(WalkInBookingRequest request, String receptionistAccountId,
                                        String idempotencyKey);

    /**
     * Mở khóa tài khoản bị khóa do bỏ lịch liên tiếp.
     * Reset consecutive_noshow_count về 0, ghi account_unlock_log.
     * noshow_count giữ nguyên không đổi.
     */
    void unlockAccount(String accountId, UnlockAccountRequest request, String operatorAccountId);
}
