package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.response.queue.DoctorAvailabilitySignalResponse;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.service.interfaces.shared.IDoctorAvailabilitySignalService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
public class DoctorAvailabilitySignalServiceImpl implements IDoctorAvailabilitySignalService {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final StaffRepository staffRepository;
    private final ConcurrentHashMap<String, SignalSnapshot> signals = new ConcurrentHashMap<>();

    /** Lấy tín hiệu còn hiệu lực của bác sĩ, trả null khi chưa báo hoặc tín hiệu thuộc ngày cũ. */
    @Override
    public DoctorAvailabilitySignalResponse getDoctorSignal(String doctorStaffId) {
        SignalSnapshot signal = signals.get(doctorStaffId);
        return isToday(signal) ? toResponse(signal) : null;
    }

    /** Ghi đè nguyên tử tín hiệu của bác sĩ để request retry không cộng trùng số chỗ. */
    @Override
    public DoctorAvailabilitySignalResponse upsertDoctorSignal(String doctorStaffId, int availableSlots) {
        Staff doctor = staffRepository.findByStaffIdAndDeletedFalse(doctorStaffId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hồ sơ bác sĩ"));
        LocalDateTime now = LocalDateTime.now(VIETNAM_ZONE);
        SignalSnapshot updated = signals.compute(doctorStaffId, (key, current) ->
                new SignalSnapshot(
                        UUID.randomUUID().toString(),
                        doctorStaffId,
                        doctor.getFullName(),
                        availableSlots,
                        now));
        return toResponse(updated);
    }

    /** Xóa nguyên tử tín hiệu của chính bác sĩ, thao tác lặp lại vẫn giữ kết quả an toàn. */
    @Override
    public void clearDoctorSignal(String doctorStaffId) {
        signals.remove(doctorStaffId);
    }

    /** Lấy danh sách tín hiệu trong ngày Việt Nam và xếp tín hiệu cũ hơn lên trước. */
    @Override
    public List<DoctorAvailabilitySignalResponse> getReceptionistSignals() {
        return signals.values().stream()
                .filter(this::isToday)
                .sorted(Comparator.comparing(SignalSnapshot::updatedAt))
                .map(this::toResponse)
                .toList();
    }

    /** Tìm tín hiệu theo mã và chỉ xóa trong compute khi mã vẫn khớp để tránh xóa nhầm bản cập nhật mới. */
    @Override
    public void acknowledgeSignal(String signalId) {
        String doctorStaffId = signals.entrySet().stream()
                .filter(entry -> entry.getValue().signalId().equals(signalId))
                .map(java.util.Map.Entry::getKey)
                .findFirst()
                .orElseThrow(() -> new ConflictException(
                        "Tín hiệu tiếp nhận đã thay đổi hoặc không còn tồn tại, vui lòng tải lại"));

        signals.compute(doctorStaffId, (key, current) -> {
            if (current == null) {
                throw new ConflictException(
                        "Tín hiệu tiếp nhận đã thay đổi hoặc không còn tồn tại, vui lòng tải lại");
            }
            if (!current.signalId().equals(signalId)) {
                throw new ConflictException("Bác sĩ vừa cập nhật số chỗ tiếp nhận, vui lòng tải lại");
            }
            return null;
        });
    }

    /** Kiểm tra tín hiệu có thuộc ngày hiện tại theo timezone Việt Nam hay không. */
    private boolean isToday(SignalSnapshot signal) {
        return signal != null
                && signal.updatedAt().toLocalDate().equals(LocalDate.now(VIETNAM_ZONE));
    }

    /** Chuyển snapshot nội bộ bất biến sang response và để roomName null vì không có nguồn phòng đáng tin cậy. */
    private DoctorAvailabilitySignalResponse toResponse(SignalSnapshot signal) {
        return DoctorAvailabilitySignalResponse.builder()
                .signalId(signal.signalId())
                .doctorStaffId(signal.doctorStaffId())
                .doctorName(signal.doctorName())
                .roomName(null)
                .availableSlots(signal.availableSlots())
                .updatedAt(signal.updatedAt())
                .build();
    }

    private record SignalSnapshot(
            String signalId,
            String doctorStaffId,
            String doctorName,
            int availableSlots,
            LocalDateTime updatedAt
    ) {
    }
}
