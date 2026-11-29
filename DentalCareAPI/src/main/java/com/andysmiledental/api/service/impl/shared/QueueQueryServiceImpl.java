package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.constant.BookingStatus;
import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.dto.response.queue.QueueEntryResponse;
import com.andysmiledental.api.dto.response.queue.QueueListResponse;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.QueueEntry;
import com.andysmiledental.api.repository.QueueEntryRepository;
import com.andysmiledental.api.service.interfaces.shared.IQueueQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class QueueQueryServiceImpl implements IQueueQueryService {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final QueueEntryRepository queueEntryRepository;

    /** Lấy hàng chờ của lễ tân, mặc định hôm nay và có thể lọc theo bác sĩ. */
    @Override
    @Transactional(readOnly = true)
    public QueueListResponse getReceptionistQueue(LocalDate date, String doctorStaffId) {
        LocalDate queueDate = date != null ? date : LocalDate.now(VIETNAM_ZONE);
        List<QueueEntry> entries = doctorStaffId == null || doctorStaffId.isBlank()
                ? queueEntryRepository.findWaitingQueueByDate(
                        queueDate, QueueEntryStatus.WAITING, BookingStatus.CHECKED_IN.ordinal())
                : queueEntryRepository.findWaitingQueue(
                        doctorStaffId, queueDate, QueueEntryStatus.WAITING,
                        BookingStatus.CHECKED_IN.ordinal());
        List<QueueEntry> calledPatients = doctorStaffId == null || doctorStaffId.isBlank()
                ? queueEntryRepository.findWaitingQueueByDate(
                        queueDate, QueueEntryStatus.IN_PROGRESS, BookingStatus.IN_PROGRESS.ordinal())
                : queueEntryRepository.findWaitingQueue(
                        doctorStaffId, queueDate, QueueEntryStatus.IN_PROGRESS,
                        BookingStatus.IN_PROGRESS.ordinal());
        return buildResponse(queueDate, entries, calledPatients,
                doctorStaffId != null && !doctorStaffId.isBlank());
    }

    /** Lấy hàng chờ đúng bác sĩ đang đăng nhập, mặc định theo ngày hiện tại. */
    @Override
    @Transactional(readOnly = true)
    public QueueListResponse getDoctorQueue(String doctorStaffId, LocalDate date) {
        LocalDate queueDate = date != null ? date : LocalDate.now(VIETNAM_ZONE);
        List<QueueEntry> entries = queueEntryRepository.findWaitingQueue(
                doctorStaffId, queueDate, QueueEntryStatus.WAITING,
                BookingStatus.CHECKED_IN.ordinal());
        return buildResponse(queueDate, entries, List.of(), true);
    }

    /** Sắp xếp hàng chờ, tính vị trí động và xác định bệnh nhân tiếp theo. */
    private QueueListResponse buildResponse(LocalDate queueDate, List<QueueEntry> source,
                                            List<QueueEntry> calledSource,
                                            boolean includeNextPatient) {
        LocalDateTime now = LocalDateTime.now(VIETNAM_ZONE);
        List<QueueEntry> sortedEntries = new ArrayList<>(source);
        Comparator<QueueEntry> serviceOrder = queueComparator(queueDate, now);
        sortedEntries.sort(Comparator
                .comparing((QueueEntry entry) -> entry.getDoctor().getFullName(),
                        Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER))
                .thenComparing(entry -> entry.getDoctor().getStaffId())
                .thenComparing(serviceOrder));

        List<QueueEntryResponse> responses = new ArrayList<>();
        Map<String, Integer> positionsByDoctor = new HashMap<>();
        for (QueueEntry entry : sortedEntries) {
            String doctorId = entry.getDoctor().getStaffId();
            int position = positionsByDoctor.merge(doctorId, 1, Integer::sum);
            responses.add(toResponse(entry, position, queueDate, now));
        }

        QueueEntryResponse nextPatient = includeNextPatient
                ? responses.stream()
                    .filter(QueueEntryResponse::isEligibleForService)
                    .findFirst()
                    .orElse(null)
                : null;
        List<QueueEntryResponse> calledPatients = calledSource.stream()
                .sorted(Comparator.comparing(
                        entry -> entry.getBooking().getInProgressAt(),
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .map(entry -> toResponse(entry, 0, queueDate, now))
                .toList();
        return QueueListResponse.builder()
                .queueDate(queueDate)
                .entries(responses)
                .calledPatients(calledPatients)
                .nextPatient(nextPatient)
                .build();
    }

    /**
     * Tạo comparator theo rule nghiệp vụ của Queue mà không lưu thứ tự xuống database.
     * BR-007: người có cờ LATE xếp theo giờ thực tế vào hàng thay cho giờ hẹn, nên đứng sau người
     * đúng giờ của khung đang phục vụ nhưng vẫn trước người của các khung sau.
     */
    private Comparator<QueueEntry> queueComparator(LocalDate queueDate, LocalDateTime now) {
        return Comparator
                .comparing((QueueEntry entry) -> isEligible(entry, queueDate, now)).reversed()
                .thenComparing(QueueEntry::isPriority, Comparator.reverseOrder())
                .thenComparing(entry -> sortTime(entry, queueDate),
                        Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(QueueEntry::isLate)
                .thenComparing(QueueEntry::isWalkIn)
                .thenComparing(QueueEntry::getEnteredAt, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(QueueEntry::getQueueNumber, Comparator.nullsLast(Comparator.naturalOrder()));
    }

    /** Xác định bệnh nhân đã tới giờ phục vụ; walk-in được xem là đủ điều kiện ngay khi vào hàng. */
    private boolean isEligible(QueueEntry entry, LocalDate queueDate, LocalDateTime now) {
        if (entry.isWalkIn() || queueDate.isBefore(now.toLocalDate())) {
            return true;
        }
        if (queueDate.isAfter(now.toLocalDate())) {
            return false;
        }
        LocalTime appointmentTime = appointmentTime(entry);
        return appointmentTime == null || !appointmentTime.isAfter(now.toLocalTime());
    }

    /**
     * Mốc xếp hàng: người trễ quá ngưỡng dùng thời điểm vào hàng, còn lại dùng giờ hẹn của slot.
     * Người trễ không quá 10 phút vẫn theo giờ hẹn và đứng cuối nhóm cùng khung nhờ enteredAt.
     */
    private LocalDateTime sortTime(QueueEntry entry, LocalDate queueDate) {
        if (entry.isLate() && entry.getEnteredAt() != null) {
            return entry.getEnteredAt();
        }
        LocalTime appointmentTime = appointmentTime(entry);
        return appointmentTime != null ? LocalDateTime.of(queueDate, appointmentTime) : null;
    }

    /** Lấy giờ hẹn từ lịch bác sĩ của Booking để dùng trong rule sắp xếp. */
    private LocalTime appointmentTime(QueueEntry entry) {
        DoctorSchedule schedule = entry.getBooking().getDoctorSchedule();
        return schedule != null ? schedule.getStartTime() : null;
    }

    /** Chuyển QueueEntry sang DTO và gán queuePosition theo kết quả đã sắp xếp. */
    private QueueEntryResponse toResponse(QueueEntry entry, int position,
                                          LocalDate queueDate, LocalDateTime now) {
        Booking booking = entry.getBooking();
        DoctorSchedule schedule = booking.getDoctorSchedule();
        Patient patient = booking.getPatientProfile().getPatient();
        return QueueEntryResponse.builder()
                .queueEntryId(entry.getQueueEntryId())
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .patientName(patient.getFullName())
                .doctorId(entry.getDoctor().getStaffId())
                .doctorName(entry.getDoctor().getFullName())
                .serviceName(schedule != null && schedule.getService() != null
                        ? schedule.getService().getServiceName() : null)
                .roomName(schedule != null && schedule.getRoom() != null
                        ? schedule.getRoom().getRoomName() : null)
                .queueDate(entry.getQueueDate())
                .queueNumber(entry.getQueueNumber())
                .queuePosition(position)
                .appointmentTime(schedule != null ? schedule.getStartTime() : null)
                .appointmentEndTime(schedule != null ? schedule.getEndTime() : null)
                .checkedInAt(booking.getCheckedInAt())
                .enteredAt(entry.getEnteredAt())
                .calledAt(booking.getInProgressAt())
                .priority(entry.isPriority())
                .late(entry.isLate())
                .lateMinutes(entry.getLateMinutes())
                .walkIn(entry.isWalkIn())
                .eligibleForService(isEligible(entry, queueDate, now))
                .bookingVersion(booking.getVersion())
                .build();
    }
}
