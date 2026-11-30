package com.andysmiledental.api.service.impl.receptionist;

import com.andysmiledental.api.dto.request.receptionist.EmergencyRescheduleRequest;
import com.andysmiledental.api.dto.request.receptionist.CancelAfterCheckInRequest;
import com.andysmiledental.api.dto.request.receptionist.TransferDoctorRequest;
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
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReceptionistBookingServiceImpl implements IReceptionistBookingService {

    private final BookingRepository bookingRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;
    private final AccountRepository accountRepository;
    private final QueueCommandService queueCommandService;
    private final QueueEntryRepository queueEntryRepository;
    private final IdempotencyService idempotencyService;
    private final BookingSsePublisher bookingSsePublisher;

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

        // patientName và bookingCode dùng chung 1 keyword: thử cả 2 trường
        Page<Booking> bookingPage = bookingRepository.searchBookings(
                status,
                normalizedKeyword,   // bookingCode
                normalizedKeyword,   // patientName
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

        // Chỉ cho phép chuyển slot trước khi Bác sĩ tiếp nhận
        int currentStatus = booking.getBookingStatus();
        if (currentStatus != 2) {
            throw new BadRequestException(
                    "Chỉ có thể dời lịch khẩn cấp cho booking đang CHECKED_IN."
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

        // BR-007: tính lại phút trễ theo giờ bắt đầu của slot mới để hàng đợi xếp đúng khung mới
        queueCommandService.recomputeLateness(booking, LocalDateTime.now());

        // Ghi lịch sử dời lịch khẩn cấp
        BookingStatusHistory history = BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(currentStatus)
                .newStatus(currentStatus)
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
