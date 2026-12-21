package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.request.receptionist.EmergencyRescheduleRequest;
import com.andysmiledental.api.dto.request.receptionist.CancelAfterCheckInRequest;
import com.andysmiledental.api.dto.request.receptionist.TransferDoctorRequest;
import com.andysmiledental.api.dto.request.receptionist.LateRescheduleRequest;
import com.andysmiledental.api.dto.response.receptionist.RescheduleBoardResponse;
import com.andysmiledental.api.dto.response.PageResponse;
import com.andysmiledental.api.dto.response.booking.AvailableSlotResponse;
import com.andysmiledental.api.dto.response.booking.BookingDetailResponse;
import com.andysmiledental.api.dto.response.doctor.BookingTaskResponse;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.BookingStatusHistory;
import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.PatientProfile;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.QueueEntryRepository;
import com.andysmiledental.api.constant.QueueEntryStatus;
import com.andysmiledental.api.service.interfaces.receptionist.IReceptionistBookingService;
import com.andysmiledental.api.service.impl.shared.QueueCommandService;
import com.andysmiledental.api.service.impl.shared.IdempotencyService;
import com.andysmiledental.api.constant.BookingStatus;
import com.andysmiledental.api.sse.BookingSsePublisher;
import com.andysmiledental.api.sse.SseEventType;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReceptionistBookingServiceImpl implements IReceptionistBookingService {

    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;
    private final AccountRepository accountRepository;
    private final QueueCommandService queueCommandService;
    private final MedicalRecordRepository medicalRecordRepository;
    private final QueueEntryRepository queueEntryRepository;
    private final IdempotencyService idempotencyService;
    private final BookingSsePublisher bookingSsePublisher;

    /** Dựng bảng lịch hôm nay bằng số booking thực, không tin bộ đếm currentSlots. */
    @Override
    @Transactional(readOnly = true)
    public RescheduleBoardResponse getRescheduleBoard(String bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));
        LocalDateTime now = LocalDateTime.now();
        DoctorSchedule origin = requireLateBooking(booking, now);
        String doctorId = origin.getDoctor().getStaffId();
        Integer serviceId = origin.getService().getServiceId();
        List<DoctorSchedule> own = doctorScheduleRepository.findDailyBoardSlotsForDoctor(
                doctorId, now.toLocalDate());
        List<DoctorSchedule> others = doctorScheduleRepository.findDailyBoardSlotsForOtherDoctors(
                doctorId, now.toLocalDate(), serviceId);
        List<String> ids = new ArrayList<>();
        own.forEach(slot -> ids.add(slot.getDoctorScheduleId()));
        others.forEach(slot -> ids.add(slot.getDoctorScheduleId()));
        Map<String, Long> counts = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Object[] row : bookingRepository.countReservationsByScheduleIds(ids)) {
                counts.put((String) row[0], ((Number) row[1]).longValue());
            }
        }
        List<RescheduleBoardResponse.SlotInfo> ownSlots = own.stream()
                .map(slot -> boardSlot(slot, origin, now,
                        counts.getOrDefault(slot.getDoctorScheduleId(), 0L)))
                .toList();
        Map<String, List<RescheduleBoardResponse.OtherSlotInfo>> byDoctor = new LinkedHashMap<>();
        List<RescheduleBoardResponse.SlotInfo> otherSuggestions = new ArrayList<>();
        Map<String, String> doctorNames = new HashMap<>();
        for (DoctorSchedule slot : others) {
            RescheduleBoardResponse.SlotInfo item = boardSlot(slot, origin, now,
                    counts.getOrDefault(slot.getDoctorScheduleId(), 0L));
            if (item.selectable()) {
                String id = slot.getDoctor().getStaffId();
                byDoctor.computeIfAbsent(id, ignored -> new ArrayList<>()).add(
                        new RescheduleBoardResponse.OtherSlotInfo(item.doctorScheduleId(),
                                item.doctorStaffId(), item.doctorName(), item.startTime(),
                                item.endTime(), item.serviceName(), item.booked(), item.maxSlots(),
                                item.state(), true));
                otherSuggestions.add(item);
                doctorNames.put(id, slot.getDoctor().getFullName());
            }
        }
        List<RescheduleBoardResponse.OtherDoctor> otherDoctors = byDoctor.entrySet().stream()
                .map(entry -> new RescheduleBoardResponse.OtherDoctor(entry.getKey(),
                        doctorNames.get(entry.getKey()), entry.getValue()))
                .toList();
        Comparator<RescheduleBoardResponse.SlotInfo> earliest = Comparator
                .comparing(RescheduleBoardResponse.SlotInfo::startTime)
                .thenComparing(RescheduleBoardResponse.SlotInfo::doctorScheduleId);
        RescheduleBoardResponse.SlotInfo suggestion = ownSlots.stream()
                .filter(RescheduleBoardResponse.SlotInfo::selectable).min(earliest)
                .orElseGet(() -> otherSuggestions.stream().min(earliest).orElse(null));
        RescheduleBoardResponse.BookingInfo info = new RescheduleBoardResponse.BookingInfo(
                bookingId, booking.getPatientProfile().getPatient().getFullName(), serviceId,
                origin.getService().getServiceName(), doctorId, origin.getDoctor().getFullName(),
                origin.getDoctorScheduleId(), origin.getStartTime(), origin.getEndTime(),
                lateMinutes(origin, now));
        return new RescheduleBoardResponse(info, suggestion, ownSlots, otherDoctors);
    }

    /** Dời booking đến trễ và check-in sau khi khóa booking cùng hai khung theo thứ tự ổn định. */
    @Override
    @Transactional
    public BookingDetailResponse lateReschedule(String bookingId, LateRescheduleRequest request,
                                                String actorAccountId, String idempotencyKey) {
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));
        String targetId = request.getTargetScheduleId().trim();
        String reason = request.getReason() == null ? "" : request.getReason().trim();
        boolean consent = Boolean.TRUE.equals(request.getPatientConsent());
        boolean extra = Boolean.TRUE.equals(request.getExtraSlot());
        boolean agreed = Boolean.TRUE.equals(request.getDoctorAgreed());
        String payload = "bookingId=" + bookingId + "&targetScheduleId=" + targetId
                + "&patientConsent=" + consent + "&reason=" + reason
                + "&extraSlot=" + extra + "&doctorAgreed=" + agreed;
        var decision = idempotencyService.begin(actorAccountId, "LATE_RESCHEDULE", idempotencyKey, payload);
        if (decision.replay()) {
            return mapToDetailResponse(booking);
        }
        LocalDateTime now = LocalDateTime.now();
        DoctorSchedule origin = requireLateBooking(booking, now);
        String originId = origin.getDoctorScheduleId();
        if (originId.equals(targetId)) {
            throw new BadRequestException("Khung đích phải khác khung hiện tại");
        }
        if (extra && !agreed) {
            throw new BadRequestException("Cần xác nhận bác sĩ đã đồng ý nhận thêm");
        }
        String firstId = originId.compareTo(targetId) < 0 ? originId : targetId;
        String secondId = originId.compareTo(targetId) < 0 ? targetId : originId;
        DoctorSchedule first = doctorScheduleRepository.findByIdWithLock(firstId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy khung: " + firstId));
        DoctorSchedule second = doctorScheduleRepository.findByIdWithLock(secondId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy khung: " + secondId));
        DoctorSchedule lockedOrigin = first.getDoctorScheduleId().equals(originId) ? first : second;
        DoctorSchedule target = first.getDoctorScheduleId().equals(targetId) ? first : second;
        long booked = bookingRepository.countReservationsByScheduleId(targetId);
        RescheduleBoardResponse.SlotInfo targetInfo = boardSlot(target, lockedOrigin, now, booked);
        if (extra) {
            if (!targetInfo.extendable()) {
                throw new BadRequestException("Khung này không thể nhận thêm bệnh nhân");
            }
            if (booked > target.getMaxSlots()) {
                throw new ConflictException("Khung này đã vượt số chỗ, vui lòng chọn khung khác");
            }
        } else if (!targetInfo.selectable()) {
            if (target.getService().getServiceId().equals(lockedOrigin.getService().getServiceId())
                    && target.isActive() && (target.getStatus() == 0 || target.getStatus() == 1)
                    && target.getWorkDate().equals(now.toLocalDate())
                    && !LocalDateTime.of(target.getWorkDate(), target.getStartTime()).isAfter(now)
                    && LocalDateTime.of(target.getWorkDate(), target.getEndTime()).isAfter(now)) {
                throw new ConflictException("Khung này vừa bắt đầu, vui lòng chọn khung khác");
            }
            if (target.getService().getServiceId().equals(lockedOrigin.getService().getServiceId())
                    && target.isActive() && (target.getStatus() == 0 || target.getStatus() == 1)
                    && target.getWorkDate().equals(now.toLocalDate())
                    && LocalDateTime.of(target.getWorkDate(), target.getStartTime()).isAfter(now)
                    && booked >= target.getMaxSlots()) {
                throw new ConflictException("Khung này vừa hết chỗ, vui lòng chọn khung khác");
            }
            throw new BadRequestException("Khung đích không còn phù hợp để dời lịch");
        }
        if (!target.getDoctor().getStaffId().equals(lockedOrigin.getDoctor().getStaffId()) && !consent) {
            throw new BadRequestException("Cần xác nhận bệnh nhân đồng ý đổi bác sĩ");
        }
        Account actor = accountRepository.findById(actorAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản lễ tân"));
        int oldCapacity = target.getMaxSlots();
        moveLateBooking(booking, lockedOrigin, target, booked, extra);
        booking.setCheckedInAt(now);
        booking.setCheckedInBy(actor);
        booking.setBookingStatus(2);
        bookingRepository.save(booking);
        resetConsecutiveNoshowOnArrival(booking.getPatientProfile().getAccount());
        queueCommandService.createForCheckIn(booking, actor, now);
        String note = "Đến trễ " + lateMinutes(lockedOrigin, now) + " phút, dời khung "
                + formatTime(lockedOrigin.getStartTime()) + " sang " + formatTime(target.getStartTime())
                + " (BS. " + target.getDoctor().getFullName() + ")";
        if (extra) {
            note += booked == oldCapacity
                    ? ". Bác sĩ đồng ý nhận thêm, khung " + formatTime(target.getStartTime())
                    + " từ " + oldCapacity + " lên " + target.getMaxSlots() + " chỗ"
                    : ". Bác sĩ đồng ý nhận thêm, vào khung đang diễn ra";
        }
        if (!reason.isEmpty()) note += ". Lý do: " + reason;
        bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString()).booking(booking).oldStatus(1).newStatus(2)
                .changedBy(actor).note(note).build());
        idempotencyService.succeed(decision, "BOOKING", bookingId);
        String doctorAccountId = accountRepository.findByStaff_StaffId(target.getDoctor().getStaffId())
                .map(Account::getAccountId).orElse(null);
        bookingSsePublisher.publish(SseEventType.BOOKING_CHECKED_IN, bookingId,
                BookingStatus.values()[2].name(), doctorAccountId, false, false);
        bookingSsePublisher.publishArrivalsChanged(bookingId, 2,
                lockedOrigin.getDoctor().getStaffId(), target.getDoctor().getStaffId());
        return mapToDetailResponse(booking);
    }

    /** Bắt buộc booking đang BOOKED, đúng ngày và trễ hơn ngưỡng dùng chung. */
    private DoctorSchedule requireLateBooking(Booking booking, LocalDateTime now) {
        DoctorSchedule schedule = booking.getDoctorSchedule();
        if (booking.getBookingStatus() != 1 || schedule == null
                || !schedule.getWorkDate().equals(now.toLocalDate())) {
            throw new BadRequestException("Chỉ dời lịch cho booking BOOKED của hôm nay");
        }
        if (lateMinutes(schedule, now) <= QueueCommandService.LATE_THRESHOLD_MINUTES) {
            throw new BadRequestException("Booking chưa trễ hơn 10 phút");
        }
        return schedule;
    }

    /** Tính số phút nguyên để ngưỡng 10 phút giống hàng chờ hiện có. */
    private int lateMinutes(DoctorSchedule schedule, LocalDateTime now) {
        return (int) Math.max(0, ChronoUnit.MINUTES.between(
                LocalDateTime.of(schedule.getWorkDate(), schedule.getStartTime()), now));
    }

    /** Dùng một quy tắc cho nhãn, khả năng chọn và khả năng thêm chỗ. */
    private RescheduleBoardResponse.SlotInfo boardSlot(DoctorSchedule slot, DoctorSchedule origin,
                                                       LocalDateTime now, long booked) {
        LocalDateTime start = LocalDateTime.of(slot.getWorkDate(), slot.getStartTime());
        LocalDateTime end = LocalDateTime.of(slot.getWorkDate(), slot.getEndTime());
        boolean sameDoctor = slot.getDoctor().getStaffId().equals(origin.getDoctor().getStaffId());
        boolean sameService = slot.getService().getServiceId().equals(origin.getService().getServiceId());
        boolean different = !slot.getDoctorScheduleId().equals(origin.getDoctorScheduleId());
        boolean allowedConfirm = sameDoctor ? (slot.getConfirmStatus() == 0 || slot.getConfirmStatus() == 2)
                : slot.getConfirmStatus() == 2;
        boolean active = slot.isActive() && (slot.getStatus() == 0 || slot.getStatus() == 1);
        boolean selectable = different && sameService && allowedConfirm && active
                && slot.getWorkDate().equals(now.toLocalDate()) && start.isAfter(now)
                && booked < slot.getMaxSlots();
        boolean extendable = sameDoctor && different && sameService && allowedConfirm && active
                && slot.getWorkDate().equals(now.toLocalDate()) && end.isAfter(now) && !selectable;
        String state = !end.isAfter(now) ? "PAST" : !start.isAfter(now) ? "ONGOING"
                : slot.getStatus() == 2 ? "LOCKED" : booked >= slot.getMaxSlots() ? "FULL" : "AVAILABLE";
        return new RescheduleBoardResponse.SlotInfo(slot.getDoctorScheduleId(),
                slot.getDoctor().getStaffId(), slot.getDoctor().getFullName(), slot.getStartTime(),
                slot.getEndTime(), slot.getService().getServiceName(), booked, slot.getMaxSlots(),
                state, selectable, extendable);
    }

    /** Chuyển khung và đồng bộ số chỗ từ booking thực khi vẫn đang giữ khóa hai khung. */
    private void moveLateBooking(Booking booking, DoctorSchedule origin, DoctorSchedule target,
                                 long booked, boolean extra) {
        if (extra && booked == target.getMaxSlots()) target.setMaxSlots(target.getMaxSlots() + 1);
        booking.setDoctorSchedule(target);
        bookingRepository.saveAndFlush(booking);
        long originCount = bookingRepository.countReservationsByScheduleId(origin.getDoctorScheduleId());
        long targetCount = bookingRepository.countReservationsByScheduleId(target.getDoctorScheduleId());
        origin.setCurrentSlots(Math.toIntExact(originCount));
        target.setCurrentSlots(Math.toIntExact(targetCount));
        if (origin.getStatus() == 0 || origin.getStatus() == 1) {
            origin.setStatus(originCount >= origin.getMaxSlots() ? 1 : 0);
        }
        if (target.getStatus() == 0 || target.getStatus() == 1) {
            target.setStatus(targetCount >= target.getMaxSlots() ? 1 : 0);
        }
        doctorScheduleRepository.save(origin);
        doctorScheduleRepository.save(target);
    }

    /** Định dạng giờ trong lịch sử để lễ tân đọc được chính xác khung đã đổi. */
    private String formatTime(LocalTime time) {
        return time.format(DateTimeFormatter.ofPattern("HH:mm"));
    }

    /** Chuyển booking sang bác sĩ khác, cập nhật capacity và Queue trong một transaction. */
    @Override
    @Transactional
    public BookingDetailResponse transferDoctor(String bookingId,
                                                TransferDoctorRequest request,
                                                String actorAccountId,
                                                String idempotencyKey) {
        // Khóa Booking trước idempotency để tuần tự hóa mọi command trên cùng booking.
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));
        String reason = request.getReason().trim();
        String targetScheduleId = request.getTargetScheduleId().trim();
        String canonicalPayload = "bookingId=" + bookingId
                + "&targetScheduleId=" + targetScheduleId
                + "&patientConsent=" + request.getPatientConsent()
                + "&reason=" + reason;
        var idempotency = idempotencyService.begin(
                actorAccountId, "TRANSFER_DOCTOR", idempotencyKey, canonicalPayload);
        if (idempotency.replay()) {
            return mapToDetailResponse(booking);
        }

        int bookingStatus = booking.getBookingStatus();
        if (bookingStatus != 1 && bookingStatus != 2) {
            throw new ConflictException("Chỉ có thể chuyển bác sĩ cho booking BOOKED hoặc CHECKED_IN");
        }
        DoctorSchedule currentSchedule = booking.getDoctorSchedule();
        if (currentSchedule == null) {
            throw new ConflictException("Booking chưa có lịch bác sĩ hiện tại");
        }
        String currentScheduleId = currentSchedule.getDoctorScheduleId();
        if (currentScheduleId.equals(targetScheduleId)) {
            throw new ConflictException("Lịch bác sĩ đích phải khác lịch hiện tại");
        }

        // QueueEntry phải được khóa trước hai DoctorSchedule theo thứ tự lock đã chốt.
        com.andysmiledental.api.entity.QueueEntry oldQueueEntry = null;
        if (bookingStatus == 2) {
            oldQueueEntry = queueEntryRepository.findActiveByBookingIdWithLock(
                            bookingId, List.of(QueueEntryStatus.WAITING, QueueEntryStatus.IN_PROGRESS))
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy hàng đợi đang hoạt động của booking"));
            if (oldQueueEntry.getStatus() != QueueEntryStatus.WAITING) {
                throw new ConflictException("Không thể chuyển bác sĩ khi booking hoặc hàng đợi đã IN_PROGRESS");
            }
        }

        String firstScheduleId = currentScheduleId.compareTo(targetScheduleId) < 0
                ? currentScheduleId : targetScheduleId;
        String secondScheduleId = currentScheduleId.compareTo(targetScheduleId) < 0
                ? targetScheduleId : currentScheduleId;
        DoctorSchedule firstLockedSchedule = doctorScheduleRepository.findByIdWithLock(firstScheduleId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch bác sĩ: " + firstScheduleId));
        DoctorSchedule secondLockedSchedule = doctorScheduleRepository.findByIdWithLock(secondScheduleId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch bác sĩ: " + secondScheduleId));
        DoctorSchedule oldSchedule = firstLockedSchedule.getDoctorScheduleId().equals(currentScheduleId)
                ? firstLockedSchedule : secondLockedSchedule;
        DoctorSchedule targetSchedule = firstLockedSchedule.getDoctorScheduleId().equals(targetScheduleId)
                ? firstLockedSchedule : secondLockedSchedule;

        if (!targetSchedule.isActive() || targetSchedule.getStatus() != 0
                || targetSchedule.getConfirmStatus() != 2) {
            throw new ConflictException("Lịch bác sĩ đích không còn khả dụng");
        }
        if (!targetSchedule.getWorkDate().equals(oldSchedule.getWorkDate())) {
            throw new ConflictException("Chỉ có thể chuyển bác sĩ trong cùng ngày khám");
        }
        if (targetSchedule.getDoctor().getStaffId().equals(oldSchedule.getDoctor().getStaffId())) {
            throw new ConflictException("Vui lòng chọn lịch của bác sĩ khác");
        }
        long targetReservations = bookingRepository.countReservationsByScheduleId(targetScheduleId);
        if (targetReservations >= targetSchedule.getMaxSlots()) {
            throw new ConflictException("Lịch bác sĩ đích đã hết chỗ");
        }
        if (oldSchedule.getCurrentSlots() == null || oldSchedule.getCurrentSlots() <= 0) {
            throw new ConflictException("Số lượng booking của lịch hiện tại không hợp lệ");
        }

        Account actor = accountRepository.findById(actorAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản thực hiện"));
        LocalDateTime now = LocalDateTime.now();
        oldSchedule.setCurrentSlots(oldSchedule.getCurrentSlots() - 1);
        if (oldSchedule.getStatus() == 1) {
            oldSchedule.setStatus(0);
        }
        targetSchedule.setCurrentSlots(targetSchedule.getCurrentSlots() + 1);
        if (targetSchedule.getCurrentSlots() >= targetSchedule.getMaxSlots()) {
            targetSchedule.setStatus(1);
        }
        doctorScheduleRepository.save(oldSchedule);
        doctorScheduleRepository.save(targetSchedule);

        booking.setDoctorSchedule(targetSchedule);
        bookingRepository.save(booking);
        if (bookingStatus == 2) {
            queueCommandService.transferCheckedInBooking(
                    booking, oldQueueEntry, targetSchedule.getDoctor(), actor, reason, now);
        }

        bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(bookingStatus)
                .newStatus(bookingStatus)
                .changedBy(actor)
                .note("Chuyển bác sĩ từ lịch " + currentScheduleId + " sang "
                        + targetScheduleId + ". Lý do: " + reason)
                .build());
        idempotencyService.succeed(idempotency, "BOOKING", bookingId);
        // Chuyển bác sĩ có thể đổi phòng và hàng hiển thị dù trạng thái Booking giữ nguyên.
        bookingSsePublisher.publishArrivalsChanged(bookingId, booking.getBookingStatus(),
                oldSchedule.getDoctor().getStaffId(), targetSchedule.getDoctor().getStaffId());
        return mapToDetailResponse(booking);
    }

    /** Hủy hàng đợi của bệnh nhân đã check-in nhưng rời phòng khám trước khi được bác sĩ gọi. */
    @Override
    @Transactional
    public BookingDetailResponse cancelAfterCheckIn(String bookingId,
                                                    CancelAfterCheckInRequest request,
                                                    String receptionistAccountId,
                                                    String idempotencyKey) {
        // Khóa Booking trước khi tra idempotency để request đồng thời cùng key phải chờ transaction đầu tiên.
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));
        String reason = request.getReason().trim();
        String canonicalPayload = "bookingId=" + bookingId + "&reason=" + reason;
        var idempotency = idempotencyService.begin(
                receptionistAccountId, "CANCEL_AFTER_CHECK_IN", idempotencyKey, canonicalPayload);
        if (idempotency.replay()) {
            return mapToDetailResponse(booking);
        }

        if (booking.getBookingStatus() != 2) {
            throw new ConflictException("Chỉ có thể đưa booking CHECKED_IN ra khỏi hàng đợi");
        }
        Account actor = accountRepository.findById(receptionistAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản thực hiện"));
        LocalDateTime now = LocalDateTime.now();

        queueCommandService.markCancelledAfterCheckIn(booking, actor, reason, now);

        DoctorSchedule schedule = booking.getDoctorSchedule();
        if (schedule != null) {
            DoctorSchedule lockedSchedule = doctorScheduleRepository
                    .findByIdWithLock(schedule.getDoctorScheduleId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch bác sĩ"));
            if (lockedSchedule.getCurrentSlots() > 0) {
                lockedSchedule.setCurrentSlots(lockedSchedule.getCurrentSlots() - 1);
            }
            if (lockedSchedule.getStatus() == 1) {
                lockedSchedule.setStatus(0);
            }
            doctorScheduleRepository.save(lockedSchedule);
        }

        booking.setBookingStatus(5);
        booking.setCancelReason(reason);
        booking.setCancelledBy(actor);
        booking.setCancelledAt(now);
        bookingRepository.save(booking);
        bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(2)
                .newStatus(5)
                .changedBy(actor)
                .note("Rời hàng đợi sau check-in: " + reason)
                .build());
        idempotencyService.succeed(idempotency, "BOOKING", bookingId);
        // Sau commit báo bác sĩ và hai nhóm theo dõi hàng đợi; replay không đi qua đây.
        String doctorAccountId = schedule == null ? null : accountRepository
                .findByStaff_StaffId(schedule.getDoctor().getStaffId())
                .map(Account::getAccountId).orElse(null);
        bookingSsePublisher.publish(SseEventType.BOOKING_CANCELLED, bookingId,
                BookingStatus.values()[booking.getBookingStatus()].name(), doctorAccountId, true, true);
        return mapToDetailResponse(booking);
    }

    /**
     * Lấy danh sách booking theo ngày (mặc định hôm nay) cho màn hình check-in của lễ tân.
     * Hỗ trợ lọc theo keyword (tên bệnh nhân / booking_code) và bookingStatus.
     * Tái dùng query findDoctorTaskList nhưng không lọc theo staffId (staffId = null).
     * Vì query hiện tại bắt buộc staffId, cần dùng searchBookings của Admin thay thế.
     */
    @Override
    @Transactional(readOnly = true)
    public PageResponse<BookingTaskResponse> getTodayBookings(
            LocalDate date,
            String keyword,
            Integer status,
            int page,
            int size
    ) {
        // Mặc định hôm nay nếu không truyền ngày
        LocalDate workDate = (date != null) ? date : LocalDate.now();

        // Chuẩn hoá keyword
        String normalizedKeyword = (keyword != null && !keyword.isBlank()) ? keyword.trim() : null;

        Pageable pageable = PageRequest.of(page, size);

        // Một keyword khớp mã booking hoặc tên bệnh nhân
        Page<Booking> bookingPage = bookingRepository.searchBookingsByKeyword(
                status,
                normalizedKeyword,
                workDate,
                pageable
        );

        Page<BookingTaskResponse> responsePage = bookingPage.map(this::mapToTaskResponse);
        return PageResponse.from(responsePage);
    }

    /**
     * Lễ tân check-in bệnh nhân: khóa Booking và chuyển BOOKED sang CHECKED_IN.
     * Ghi nhận thời điểm, actor và lịch sử thay đổi trong cùng transaction.
     */
    @Override
    @Transactional
    public BookingDetailResponse checkIn(String bookingId, String receptionistAccountId,
                                         String idempotencyKey) {
        // Khóa Booking trước để hai request cùng Booking không cùng tạo record idempotency mới.
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        var idempotency = idempotencyService.begin(
                receptionistAccountId, "CHECK_IN", idempotencyKey, "bookingId=" + bookingId);
        if (idempotency.replay()) {
            return mapToDetailResponse(booking);
        }

        Account receptionist = accountRepository.findById(receptionistAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản lễ tân"));

        // Chỉ cho phép check-in khi đang BOOKED(1)
        if (booking.getBookingStatus() != 1) {
            throw new BadRequestException(
                    "Chỉ có thể check-in booking đang BOOKED. " +
                    "Trạng thái hiện tại: " + booking.getBookingStatus()
            );
        }

        // Chỉ cho phép check-in đúng ngày khám, không được check-in trước hoặc sau ngày hẹn.
        DoctorSchedule schedule = booking.getDoctorSchedule();
        if (schedule == null || !schedule.getWorkDate().equals(LocalDate.now())) {
            String ngayKham = schedule != null ? schedule.getWorkDate().toString() : "không xác định";
            throw new BadRequestException(
                    "Chỉ có thể check-in vào đúng ngày khám (" + ngayKham + "). Hôm nay là " + LocalDate.now() + "."
            );
        }

        // Khóa lịch bác sĩ để tuần tự hóa lần khởi tạo QueueCounter đầu tiên trong ngày.
        doctorScheduleRepository.findByIdWithLock(schedule.getDoctorScheduleId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch bác sĩ"));

        // Ghi thời điểm check-in và chuyển sang CHECKED_IN(2)
        // inProgressAt chưa set ở đây, chỉ set khi bác sĩ bấm Tiếp nhận.
        LocalDateTime now = LocalDateTime.now();
        booking.setCheckedInAt(now);
        booking.setCheckedInBy(receptionist);
        booking.setBookingStatus(2);
        bookingRepository.save(booking);
        resetConsecutiveNoshowOnArrival(booking.getPatientProfile().getAccount());

        // QueueEntry và Booking phải được tạo, cập nhật trong cùng transaction check-in.
        queueCommandService.createForCheckIn(booking, receptionist, now);

        // Lưu lịch sử thay đổi trạng thái
        BookingStatusHistory history = BookingStatusHistory.builder()
        .id(UUID.randomUUID().toString())
        .booking(booking)
        .oldStatus(1)
        .newStatus(2)
        .changedBy(receptionist)
        .note("Lễ tân check-in bệnh nhân (account: " + receptionistAccountId + ")")
        .build();
        bookingStatusHistoryRepository.save(history);

        idempotencyService.succeed(idempotency, "BOOKING", bookingId);

        // Báo bác sĩ và tab lịch đến khám sau commit khi Booking vừa CHECKED_IN.
        String doctorAccountId = accountRepository.findByStaff_StaffId(schedule.getDoctor().getStaffId())
                .map(Account::getAccountId).orElse(null);
        bookingSsePublisher.publish(SseEventType.BOOKING_CHECKED_IN, bookingId,
                BookingStatus.values()[booking.getBookingStatus()].name(),
                doctorAccountId, false, false);

        return mapToDetailResponse(booking);
    }

    // Bệnh nhân đã có mặt thì chuỗi vắng liên tiếp kết thúc; tổng lịch sử vẫn giữ nguyên.
    private void resetConsecutiveNoshowOnArrival(Account account) {
        if (account != null && account.getConsecutiveNoshowCount() > 0) {
            account.setConsecutiveNoshowCount(0);
            accountRepository.save(account);
        }
    }

    /**
     * Lấy danh sách slot còn chỗ cùng ngày cùng bác sĩ, trừ slot hiện tại cho màn hình dời lịch khẩn cấp.
     * Chỉ cho phép booking đang CHECKED_IN(2) hoặc IN_PROGRESS(3) mới có thể dời lịch khẩn cấp.
     */
    @Override
    @Transactional(readOnly = true)
    public List<AvailableSlotResponse> getAvailableSlotsToday(String bookingId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        // Chỉ cho phép khi booking đang CHECKED_IN(2) hoặc IN_PROGRESS(3)
        int status = booking.getBookingStatus();
        if (status != 2 && status != 3) {
            throw new BadRequestException(
                    "Chỉ có thể dời lịch khẩn cấp cho booking đang CHECKED_IN hoặc IN_PROGRESS."
            );
        }

        DoctorSchedule currentSchedule = booking.getDoctorSchedule();
        if (currentSchedule == null) {
            throw new BadRequestException("Booking này chưa gắn với slot bác sĩ.");
        }

        String doctorStaffId = currentSchedule.getDoctor().getStaffId();
        LocalDate workDate = currentSchedule.getWorkDate();
        String currentScheduleId = currentSchedule.getDoctorScheduleId();

        // Tìm slot còn chỗ cùng ngày cùng bác sĩ cùng dịch vụ, chưa bắt đầu, loại trừ slot hiện tại
        List<DoctorSchedule> slots = doctorScheduleRepository.findAvailableSlotsForEmergencyReschedule(
                doctorStaffId, workDate, currentScheduleId,
                currentSchedule.getService().getServiceId(), earliestRescheduleStart(workDate)
        );

        return slots.stream().map(ds -> AvailableSlotResponse.builder()
                .doctorScheduleId(ds.getDoctorScheduleId())
                .doctorStaffId(ds.getDoctor().getStaffId())
                .doctorName(ds.getDoctor().getFullName())
                .workDate(ds.getWorkDate())
                .startTime(ds.getStartTime())
                .remainingSlots(ds.getMaxSlots() - ds.getCurrentSlots())
                .roomName(ds.getRoom() != null ? ds.getRoom().getRoomName() : null)
                .serviceName(ds.getService() != null ? ds.getService().getServiceName() : null)
                .build()
        ).toList();
    }

    /**
     * Dời lịch khẩn cấp: chuyển booking sang slot mới cùng ngày cùng bác sĩ.
     * Booking đang khám (chưa có phiếu khám) được trả về CHECKED_IN, hàng đợi quay lại WAITING.
     * Bước 1: giảm current_slots slot cũ.
     * Bước 2: kiểm tra slot mới còn chỗ (pessimistic lock).
     * Bước 3: tăng current_slots slot mới, gán booking sang slot mới.
     * Bước 4: ghi lịch sử trạng thái.
     */
    @Override
    @Transactional
    public BookingDetailResponse emergencyReschedule(
            String bookingId,
            EmergencyRescheduleRequest request,
            String receptionistAccountId
    ) {
        Booking booking = bookingRepository.findByIdWithLock(bookingId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking: " + bookingId));

        // Cho dời khi bệnh nhân đã check-in (2) hoặc bác sĩ vừa tiếp nhận (3) mà chưa lập phiếu khám.
        int currentStatus = booking.getBookingStatus();
        if (currentStatus != 2 && currentStatus != 3) {
            throw new BadRequestException(
                    "Chỉ có thể dời lịch khẩn cấp cho booking đang CHECKED_IN hoặc IN_PROGRESS."
            );
        }
        if (currentStatus == 3 && medicalRecordRepository.existsByBookingBookingId(bookingId)) {
            throw new BadRequestException(
                    "Bác sĩ đã bắt đầu lập phiếu khám cho ca này, không thể dời lịch khẩn cấp."
            );
        }

        DoctorSchedule currentSchedule = booking.getDoctorSchedule();
        if (currentSchedule == null) {
            throw new BadRequestException("Booking này chưa gắn với slot bác sĩ.");
        }

        // Không được dời sang chính slot đang giữ
        String oldScheduleId = currentSchedule.getDoctorScheduleId();
        String newScheduleId = request.getNewDoctorScheduleId();
        if (oldScheduleId.equals(newScheduleId)) {
            throw new BadRequestException("Slot mới phải khác slot hiện tại.");
        }

        // Lock hai slot theo thứ tự ID ổn định để giảm nguy cơ deadlock
        String firstScheduleId = oldScheduleId.compareTo(newScheduleId) < 0
                ? oldScheduleId : newScheduleId;
        String secondScheduleId = oldScheduleId.compareTo(newScheduleId) < 0
                ? newScheduleId : oldScheduleId;
        DoctorSchedule firstLockedSchedule = doctorScheduleRepository.findByIdWithLock(firstScheduleId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy slot: " + firstScheduleId));
        DoctorSchedule secondLockedSchedule = doctorScheduleRepository.findByIdWithLock(secondScheduleId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy slot: " + secondScheduleId));
        DoctorSchedule oldSchedule = firstLockedSchedule.getDoctorScheduleId().equals(oldScheduleId)
                ? firstLockedSchedule : secondLockedSchedule;
        DoctorSchedule newSchedule = firstLockedSchedule.getDoctorScheduleId().equals(newScheduleId)
                ? firstLockedSchedule : secondLockedSchedule;

        // Slot mới phải cùng ngày và cùng bác sĩ
        if (!newSchedule.getWorkDate().equals(oldSchedule.getWorkDate())) {
            throw new BadRequestException("Slot mới phải cùng ngày khám.");
        }
        if (!newSchedule.getDoctor().getStaffId().equals(oldSchedule.getDoctor().getStaffId())) {
            throw new BadRequestException("Slot mới phải cùng bác sĩ.");
        }
        // BR-007: slot mới phải cùng dịch vụ và chưa bắt đầu, không chuyển ngược về khung đã qua
        if (!newSchedule.getService().getServiceId().equals(oldSchedule.getService().getServiceId())) {
            throw new BadRequestException("Slot mới phải cùng dịch vụ với lịch hiện tại.");
        }
        if (newSchedule.getStartTime().isBefore(earliestRescheduleStart(newSchedule.getWorkDate()))) {
            throw new BadRequestException("Slot mới đã qua giờ bắt đầu, vui lòng chọn khung sau.");
        }

        // Kiểm tra slot mới còn chỗ
        long newScheduleReservations = bookingRepository.countReservationsByScheduleId(
                newSchedule.getDoctorScheduleId());
        if (newScheduleReservations >= newSchedule.getMaxSlots()) {
            throw new ConflictException("Slot này đã đầy, vui lòng chọn slot khác.");
        }

        // Giảm current_slots slot cũ
        oldSchedule.setCurrentSlots(Math.max(0, oldSchedule.getCurrentSlots() - 1));
        doctorScheduleRepository.save(oldSchedule);

        // Tăng current_slots slot mới và gán booking sang slot mới
        newSchedule.setCurrentSlots(newSchedule.getCurrentSlots() + 1);
        doctorScheduleRepository.save(newSchedule);
        booking.setDoctorSchedule(newSchedule);
        bookingRepository.save(booking);

        // Ca đang khám được trả về trạng thái chờ ở khung mới, bác sĩ không phải hoàn thành ca.
        int newStatus = currentStatus;
        if (currentStatus == 3) {
            newStatus = 2;
            booking.setBookingStatus(newStatus);
            booking.setInProgressAt(null);
            booking.setAcceptedBy(null);
            bookingRepository.save(booking);
            queueCommandService.returnToWaiting(booking, LocalDateTime.now());
        }

        // BR-007: tính lại phút trễ theo giờ bắt đầu của slot mới để hàng đợi xếp đúng khung mới
        queueCommandService.recomputeLateness(booking, LocalDateTime.now());

        // Ghi lịch sử dời lịch khẩn cấp
        BookingStatusHistory history = BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(currentStatus)
                .newStatus(newStatus)
                .note("Lễ tân dời lịch khẩn cấp từ slot " + oldSchedule.getStartTime()
                        + " sang " + newSchedule.getStartTime()
                        + ". Lý do: " + request.getReason()
                        + " (account: " + receptionistAccountId + ")")
                .build();
        bookingStatusHistoryRepository.save(history);

        // Dời slot cùng ngày làm đổi giờ khám hiển thị sau khi transaction commit.
        bookingSsePublisher.publishArrivalsChanged(bookingId, booking.getBookingStatus(),
                oldSchedule.getDoctor().getStaffId(), newSchedule.getDoctor().getStaffId());
        return mapToDetailResponse(booking);
    }

    // PRIVATE HELPERS

    /** Giờ sớm nhất của slot được nhận khi dời lịch khẩn cấp: hôm nay tính từ giờ hiện tại. */
    private LocalTime earliestRescheduleStart(LocalDate workDate) {
        LocalDateTime now = LocalDateTime.now();
        return workDate.equals(now.toLocalDate()) ? now.toLocalTime() : LocalTime.MIN;
    }

    /**
     * Map Booking entity sang BookingTaskResponse cho danh sách check-in.
     */
    private BookingTaskResponse mapToTaskResponse(Booking booking) {
        PatientProfile profile = booking.getPatientProfile();
        Patient patient = profile.getPatient();
        DoctorSchedule schedule = booking.getDoctorSchedule();
        Integer queueNumber = queueEntryRepository.findActiveByBookingId(
                        booking.getBookingId(),
                        List.of(QueueEntryStatus.WAITING, QueueEntryStatus.IN_PROGRESS))
                .map(entry -> entry.getQueueNumber())
                .orElse(null);

        return BookingTaskResponse.builder()
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .bookingStatus(booking.getBookingStatus())
                .bookingType(booking.getBookingType())
                .bookedAt(booking.getBookedAt())
                .checkedInAt(booking.getCheckedInAt())
                .queueNumber(queueNumber)
                .paymentStatus(booking.getPaymentStatus())
                .paymentMethod(booking.getPaymentMethod())
                .scheduledDate(schedule != null ? schedule.getWorkDate() : null)
                .startTime(schedule != null ? schedule.getStartTime() : null)
                .endTime(schedule != null ? schedule.getEndTime() : null)
                .serviceName(schedule != null && schedule.getService() != null
                        ? schedule.getService().getServiceName() : null)
                .roomName(schedule != null && schedule.getRoom() != null
                        ? schedule.getRoom().getRoomName() : null)
                .doctorName(schedule != null && schedule.getDoctor() != null
                        ? schedule.getDoctor().getFullName() : null)
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .patientName(patient.getFullName())
                .patientPhone(patient.getPhoneNumber())
                .allergyNote(patient.getAllergyNote())
                .build();
    }

    /**
     * Map Booking entity sang BookingDetailResponse sau khi check-in.
     */
    private BookingDetailResponse mapToDetailResponse(Booking booking) {
        DoctorSchedule schedule = booking.getDoctorSchedule();
        PatientProfile profile = booking.getPatientProfile();
        Patient patient = profile.getPatient();

        return BookingDetailResponse.builder()
                .bookingId(booking.getBookingId())
                .bookingCode(booking.getBookingCode())
                .bookingStatus(booking.getBookingStatus())
                .bookingType(booking.getBookingType())
                .paymentStatus(booking.getPaymentStatus())
                .paymentMethod(booking.getPaymentMethod())
                .note(booking.getNote())
                .cancelReason(booking.getCancelReason())
                .bookedAt(booking.getBookedAt())
                .checkedInAt(booking.getCheckedInAt())
                .inProgressAt(booking.getInProgressAt())
                .completedAt(booking.getCompletedAt())
                .cancelledAt(booking.getCancelledAt())
                .doctorScheduleId(schedule != null ? schedule.getDoctorScheduleId() : null)
                .scheduledDate(schedule != null ? schedule.getWorkDate() : null)
                .startTime(schedule != null ? schedule.getStartTime() : null)
                .serviceName(schedule != null && schedule.getService() != null
                        ? schedule.getService().getServiceName() : null)
                .roomName(schedule != null && schedule.getRoom() != null
                        ? schedule.getRoom().getRoomName() : null)
                .doctorId(schedule != null ? schedule.getDoctor().getStaffId() : null)
                .doctorName(schedule != null ? schedule.getDoctor().getFullName() : null)
                .patientProfileId(profile.getPatientProfileId())
                .patientId(patient.getPatientId())
                .patientCode(patient.getPatientCode())
                .patientName(patient.getFullName())
                .patientPhone(patient.getPhoneNumber())
                .allergyNote(patient.getAllergyNote())
                .medicalHistory(patient.getMedicalHistory())
                .build();
    }
}
