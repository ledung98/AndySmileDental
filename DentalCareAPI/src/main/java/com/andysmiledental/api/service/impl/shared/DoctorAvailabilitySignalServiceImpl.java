package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.response.queue.DoctorAvailabilitySignalResponse;
import com.andysmiledental.api.entity.Staff;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.StaffRepository;
import com.andysmiledental.api.service.interfaces.shared.IDoctorAvailabilitySignalService;
import com.andysmiledental.api.sse.SseEmitterRegistry;
import com.andysmiledental.api.sse.SseEventType;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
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
@Slf4j
public class DoctorAvailabilitySignalServiceImpl implements IDoctorAvailabilitySignalService {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final StaffRepository staffRepository;
    private final AccountRepository accountRepository;
    private final SseEmitterRegistry sseEmitterRegistry;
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
                        now,
                        null,
                        null));
        publishSignalChanged(doctorStaffId);
        return toResponse(updated);
    }

    /** Xóa nguyên tử tín hiệu của chính bác sĩ, thao tác lặp lại vẫn giữ kết quả an toàn. */
    @Override
    public void clearDoctorSignal(String doctorStaffId) {
        if (signals.remove(doctorStaffId) != null) {
            publishSignalChanged(doctorStaffId);
        }
    }

    /** Lấy tín hiệu trong ngày Việt Nam mà lễ tân chưa xác nhận, xếp tín hiệu cũ hơn lên trước. */
    @Override
    public List<DoctorAvailabilitySignalResponse> getReceptionistSignals() {
        return signals.values().stream()
                .filter(this::isToday)
                .filter(signal -> signal.acknowledgedAt() == null)
                .sorted(Comparator.comparing(SignalSnapshot::updatedAt))
                .map(this::toResponse)
                .toList();
    }

    /**
     * Tìm tín hiệu theo mã và đánh dấu đã xác nhận trong compute khi mã vẫn khớp.
     * Không xoá để bác sĩ thấy lễ tân đã nhận và đang dắt bệnh nhân vào; bác sĩ báo lại sẽ tạo tín hiệu mới.
     */
    @Override
    public void acknowledgeSignal(String signalId, String actorStaffId) {
        String actorName = actorStaffId == null ? null : staffRepository.findById(actorStaffId)
                .map(Staff::getFullName)
                .orElse(null);
        LocalDateTime now = LocalDateTime.now(VIETNAM_ZONE);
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
            // Bấm xác nhận lặp lại vẫn giữ mốc xác nhận đầu tiên
            if (current.acknowledgedAt() != null) {
                return current;
            }
            return new SignalSnapshot(current.signalId(), current.doctorStaffId(), current.doctorName(),
                    current.availableSlots(), current.updatedAt(), now, actorName);
        });
        publishSignalChanged(doctorStaffId);
    }

    /** Xóa tín hiệu ngày cũ lúc sang ngày mới và báo các màn hình đang mở đọc lại API. */
    @Scheduled(cron = "0 0 0 * * *", zone = "Asia/Ho_Chi_Minh")
    public void expireYesterdaySignals() {
        signals.forEach((doctorStaffId, snapshot) -> {
            if (!isToday(snapshot) && signals.remove(doctorStaffId, snapshot)) {
                publishSignalChanged(doctorStaffId);
            }
        });
    }

    /** Chỉ gửi khóa bác sĩ sau khi map đã đổi; lỗi SSE không làm hỏng thao tác tín hiệu. */
    private void publishSignalChanged(String doctorStaffId) {
        var event = new AvailabilitySignalChangedEvent(
                SseEventType.AVAILABILITY_SIGNAL_CHANGED.name(), doctorStaffId);
        try {
            sseEmitterRegistry.sendDistinct(event, "ROLE_RECEPTIONIST", "ROLE_ADMIN");
            accountRepository.findByStaff_StaffId(doctorStaffId)
                    .ifPresent(account -> sseEmitterRegistry.send(account.getAccountId(), event));
        } catch (RuntimeException error) {
            log.warn("Không thể gửi SSE tín hiệu tiếp nhận của bác sĩ {}", doctorStaffId, error);
        }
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
                .acknowledgedAt(signal.acknowledgedAt())
                .acknowledgedByName(signal.acknowledgedByName())
                .build();
    }

    private record SignalSnapshot(
            String signalId,
            String doctorStaffId,
            String doctorName,
            int availableSlots,
            LocalDateTime updatedAt,
            LocalDateTime acknowledgedAt,
            String acknowledgedByName
    ) {
    }

    /** Payload chỉ chứa loại thay đổi và mã bác sĩ, client đọc lại API để lấy trạng thái thật. */
    public record AvailabilitySignalChangedEvent(String type, String doctorStaffId) {
    }
}
