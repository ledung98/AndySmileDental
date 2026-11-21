package com.andysmiledental.api.service.impl.doctor;

import com.andysmiledental.api.dto.request.schedule.CreateBatchDoctorScheduleRequest;
import com.andysmiledental.api.dto.request.schedule.CreateDoctorScheduleRequest;
import com.andysmiledental.api.dto.request.schedule.UpdateDoctorScheduleRequest;
import com.andysmiledental.api.dto.response.doctor.BatchScheduleResult;
import com.andysmiledental.api.dto.response.doctor.DoctorScheduleResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.*;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.doctor.IDoctorScheduleService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DoctorScheduleServiceImpl implements IDoctorScheduleService {

    private final DoctorScheduleRepository scheduleRepository;
    private final AccountRepository accountRepository;
    private final StaffRepository staffRepository;
    private final DentalServiceRepository serviceRepository;
    private final RoomRepository roomRepository;
    private final NotificationRepository notificationRepository;
    private final BookingRepository bookingRepository;
    private final BookingSsePublisher bookingSsePublisher;

    // Lấy staff từ accountId, ném lỗi nếu không phải doctor
    private Staff getDoctorStaffByAccountId(String accountId) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));
        if (account.getStaff() == null) {
            throw new AccessDeniedException("Tài khoản này không phải bác sĩ");
        }
        Staff staff = account.getStaff();
        // staffType 1 = DOCTOR
        if (staff.getStaffType() != 1) {
            throw new AccessDeniedException("Tài khoản này không phải bác sĩ");
        }
        return staff;
    }

    // Map entity sang DTO response
    private DoctorScheduleResponse toResponse(DoctorSchedule s) {
        return DoctorScheduleResponse.builder()
                .doctorScheduleId(s.getDoctorScheduleId())
                .doctorStaffId(s.getDoctor().getStaffId())
                .doctorFullName(s.getDoctor().getFullName())
                .serviceId(s.getService().getServiceId())
                .serviceName(s.getService().getServiceName())
                .serviceType(s.getService().getServiceType())
                .roomId(s.getRoom() != null ? s.getRoom().getRoomId() : null)
                .roomName(s.getRoom() != null ? s.getRoom().getRoomName() : null)
                .workDate(s.getWorkDate())
                .startTime(s.getStartTime())
                .endTime(s.getEndTime())
                .maxSlots(s.getMaxSlots())
                .currentSlots(s.getCurrentSlots())
                .status(s.getStatus())
                .confirmStatus(s.getConfirmStatus())
                .rejectReason(s.getRejectReason())
                .active(s.isActive())
                .createdAt(s.getCreatedAt())
                .updatedAt(s.getUpdatedAt())
                .build();
    }

    // Gửi notification cho tất cả Admin khi bác sĩ tạo slot mới
    private void notifyAdmins(DoctorSchedule schedule) {
        // Lấy tất cả account có role ADMIN (role_id = 1)
        List<Account> admins = accountRepository.findAdminAccounts();
        String title = "Lịch làm việc mới cần duyệt";
        String content = String.format("Bác sĩ %s đã đăng ký lịch ngày %s (%s - %s). Vui lòng xem xét và phê duyệt.",
                schedule.getDoctor().getFullName(),
                schedule.getWorkDate(),
                schedule.getStartTime(),
                schedule.getEndTime());

        for (Account admin : admins) {
            Notification noti = new Notification();
            noti.setNotificationId(UUID.randomUUID().toString());
            noti.setAccount(admin);
            noti.setTitle(title);
            noti.setContent(content);
            // notification_type 1 = SCHEDULE
            noti.setNotificationType(1);
            noti.setReferenceId(schedule.getDoctorScheduleId());
            noti.setRead(false);
            notificationRepository.save(noti);
        }
    }

    @Override
    @Transactional
    // Tạo slot lịch mới: kiểm tra dịch vụ active, kiểm tra overlap, confirmStatus = PENDING_CONFIRM
    public DoctorScheduleResponse createSchedule(CreateDoctorScheduleRequest request, String accountId) {
        Staff doctor = getDoctorStaffByAccountId(accountId);

        // Kiểm tra endTime > startTime
        if (!request.getEndTime().isAfter(request.getStartTime())) {
            throw new BadRequestException("Giờ kết thúc phải sau giờ bắt đầu");
        }

        // Kiểm tra dịch vụ tồn tại và đang active
        DentalService dentalService = serviceRepository.findById(request.getServiceId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ"));
        if (!dentalService.isActive() || dentalService.isDeleted()) {
            throw new BadRequestException("Dịch vụ không khả dụng");
        }

        // Kiểm tra phòng nếu có
        Room room = null;
        if (request.getRoomId() != null) {
            room = roomRepository.findById(request.getRoomId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy phòng"));
            if (!room.isActive() || room.isDeleted()) {
                throw new BadRequestException("Phòng không khả dụng");
            }
        }

        // Kiểm tra overlap thời gian
        long overlap = scheduleRepository.countOverlap(
                doctor.getStaffId(), request.getWorkDate(),
                request.getStartTime(), request.getEndTime(), null);
        if (overlap > 0) {
            throw new ConflictException("Khung giờ này trùng với lịch đã có");
        }

        // Tạo slot mới, confirmStatus = 1 (PENDING_CONFIRM)
        Account createdByAccount = accountRepository.findById(accountId).orElseThrow();
        DoctorSchedule schedule = DoctorSchedule.builder()
                .doctorScheduleId(UUID.randomUUID().toString())
                .doctor(doctor)
                .service(dentalService)
                .room(room)
                .workDate(request.getWorkDate())
                .startTime(request.getStartTime())
                .endTime(request.getEndTime())
                .maxSlots(request.getMaxSlots())
                .currentSlots(0)
                .status(0) // AVAILABLE
                .confirmStatus(1) // PENDING_CONFIRM
                .createdBy(createdByAccount)
                .active(true)
                .build();

        scheduleRepository.save(schedule);

        // Gửi notification cho Admin
        notifyAdmins(schedule);

        return toResponse(schedule);
    }

    @Override
    @Transactional
    // Sửa slot: kiểm tra quyền sở hữu, không có booking active, không overlap
    public DoctorScheduleResponse updateSchedule(String scheduleId, UpdateDoctorScheduleRequest request, String accountId) {
        Staff doctor = getDoctorStaffByAccountId(accountId);

        DoctorSchedule schedule = scheduleRepository.findById(scheduleId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch"));

        // Kiểm tra quyền sở hữu
        if (!schedule.getDoctor().getStaffId().equals(doctor.getStaffId())) {
            throw new AccessDeniedException("Bạn không có quyền sửa lịch này");
        }

        // Không cho sửa nếu đang có booking CONFIRMED/CHECKED_IN/IN_PROGRESS
        long activeBookings = scheduleRepository.countActiveBookings(scheduleId);
        if (activeBookings > 0) {
            throw new ConflictException("Không thể sửa lịch đang có booking active");
        }

        LocalDate oldWorkDate = schedule.getWorkDate();
        java.time.LocalTime oldStart = schedule.getStartTime();
        java.time.LocalTime oldEnd = schedule.getEndTime();
        Integer oldServiceId = schedule.getService().getServiceId();
        Integer oldRoomId = schedule.getRoom() == null ? null : schedule.getRoom().getRoomId();

        // Cập nhật từng field nếu có truyền lên
        LocalDate newWorkDate = request.getWorkDate() != null ? request.getWorkDate() : schedule.getWorkDate();
        java.time.LocalTime newStart = request.getStartTime() != null ? request.getStartTime() : schedule.getStartTime();
        java.time.LocalTime newEnd = request.getEndTime() != null ? request.getEndTime() : schedule.getEndTime();

        if (!newEnd.isAfter(newStart)) {
            throw new BadRequestException("Giờ kết thúc phải sau giờ bắt đầu");
        }

        // Kiểm tra overlap (loại trừ chính slot này)
        long overlap = scheduleRepository.countOverlap(
                doctor.getStaffId(), newWorkDate, newStart, newEnd, scheduleId);
        if (overlap > 0) {
            throw new ConflictException("Khung giờ này trùng với lịch đã có");
        }

        // Không cho giảm maxSlots xuống thấp hơn currentSlots
        if (request.getMaxSlots() != null && request.getMaxSlots() < schedule.getCurrentSlots()) {
            throw new BadRequestException("Không thể giảm maxSlots xuống thấp hơn số slot đã đặt ("
                    + schedule.getCurrentSlots() + ")");
        }

        if (request.getServiceId() != null) {
            DentalService svc = serviceRepository.findById(request.getServiceId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ"));
            if (!svc.isActive() || svc.isDeleted()) throw new BadRequestException("Dịch vụ không khả dụng");
            schedule.setService(svc);
        }

        if (request.getRoomId() != null) {
            Room room = roomRepository.findById(request.getRoomId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy phòng"));
            if (!room.isActive() || room.isDeleted()) throw new BadRequestException("Phòng không khả dụng");
            schedule.setRoom(room);
        }

        schedule.setWorkDate(newWorkDate);
        schedule.setStartTime(newStart);
        schedule.setEndTime(newEnd);
        if (request.getMaxSlots() != null) schedule.setMaxSlots(request.getMaxSlots());

        scheduleRepository.save(schedule);
        // Slot có Booking kết thúc vẫn có thể đổi thông tin hiển thị trên lịch đến khám.
        boolean arrivalsChanged = !Objects.equals(oldWorkDate, schedule.getWorkDate())
                || !Objects.equals(oldStart, schedule.getStartTime())
                || !Objects.equals(oldEnd, schedule.getEndTime())
                || !Objects.equals(oldServiceId, schedule.getService().getServiceId())
                || !Objects.equals(oldRoomId, schedule.getRoom() == null ? null : schedule.getRoom().getRoomId());
        if (arrivalsChanged) {
            bookingRepository.findByScheduleId(scheduleId).forEach(booking ->
                    bookingSsePublisher.publishArrivalsChanged(
                            booking.getBookingId(), booking.getBookingStatus(),
                            schedule.getDoctor().getStaffId()));
        }
        return toResponse(schedule);
    }

    @Override
    @Transactional
    // Xoá slot: kiểm tra quyền sở hữu, không có booking active
    public void deleteSchedule(String scheduleId, String accountId) {
        Staff doctor = getDoctorStaffByAccountId(accountId);

        DoctorSchedule schedule = scheduleRepository.findById(scheduleId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch"));

        if (!schedule.getDoctor().getStaffId().equals(doctor.getStaffId())) {
            throw new AccessDeniedException("Bạn không có quyền xoá lịch này");
        }

        long activeBookings = scheduleRepository.countActiveBookings(scheduleId);
        if (activeBookings > 0) {
            throw new ConflictException("Không thể xoá lịch đang có booking CONFIRMED/CHECKED_IN/IN_PROGRESS");
        }

        // Soft delete: is_active = false
        schedule.setActive(false);
        scheduleRepository.save(schedule);
    }

    @Override
    @Transactional
    // Khoá slot: status = 2 (LOCKED), chỉ chủ slot mới khoá được
    public DoctorScheduleResponse lockSchedule(String scheduleId, String accountId) {
        Staff doctor = getDoctorStaffByAccountId(accountId);

        DoctorSchedule schedule = scheduleRepository.findById(scheduleId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch"));

        if (!schedule.getDoctor().getStaffId().equals(doctor.getStaffId())) {
            throw new AccessDeniedException("Bạn không có quyền khoá lịch này");
        }

        if (schedule.getStatus() == 3) {
            throw new BadRequestException("Slot đã bị huỷ, không thể khoá");
        }

        // status = 2 = LOCKED
        schedule.setStatus(2);
        scheduleRepository.save(schedule);
        return toResponse(schedule);
    }

    @Override
    @Transactional
    // Tạo nhiều slot cho nhiều ngày cùng lúc: loop qua từng ngày và từng khung giờ
    // Slot nào bị trùng thì skip và ghi vào danh sách skipped, không throw làm hỏng cả batch
    public BatchScheduleResult createBatchSchedule(CreateBatchDoctorScheduleRequest request, String accountId) {
        Staff doctor = getDoctorStaffByAccountId(accountId);

        DentalService dentalService = serviceRepository.findById(request.getServiceId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ"));
        if (!dentalService.isActive() || dentalService.isDeleted()) {
            throw new BadRequestException("Dịch vụ không khả dụng");
        }

        Room room = null;
        if (request.getRoomId() != null) {
            room = roomRepository.findById(request.getRoomId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy phòng"));
            if (!room.isActive() || room.isDeleted()) {
                throw new BadRequestException("Phòng không khả dụng");
            }
        }

        Account createdByAccount = accountRepository.findById(accountId).orElseThrow();

        List<DoctorScheduleResponse> created = new java.util.ArrayList<>();
        List<BatchScheduleResult.SkippedSlot> skipped = new java.util.ArrayList<>();

        for (java.time.LocalDate workDate : request.getWorkDates()) {
            for (CreateBatchDoctorScheduleRequest.SlotInput slot : request.getSlots()) {

                if (!slot.getEndTime().isAfter(slot.getStartTime())) {
                    skipped.add(BatchScheduleResult.SkippedSlot.builder()
                            .workDate(workDate.toString())
                            .startTime(slot.getStartTime().toString())
                            .endTime(slot.getEndTime().toString())
                            .reason("Giờ kết thúc phải sau giờ bắt đầu")
                            .build());
                    continue;
                }

                // Kiểm tra overlap, nếu có thì skip slot này
                long overlap = scheduleRepository.countOverlap(
                        doctor.getStaffId(), workDate,
                        slot.getStartTime(), slot.getEndTime(), null);
                if (overlap > 0) {
                    skipped.add(BatchScheduleResult.SkippedSlot.builder()
                            .workDate(workDate.toString())
                            .startTime(slot.getStartTime().toString())
                            .endTime(slot.getEndTime().toString())
                            .reason("Trùng với lịch đã có trong ngày này")
                            .build());
                    continue;
                }

                DoctorSchedule schedule = DoctorSchedule.builder()
                        .doctorScheduleId(UUID.randomUUID().toString())
                        .doctor(doctor)
                        .service(dentalService)
                        .room(room)
                        .workDate(workDate)
                        .startTime(slot.getStartTime())
                        .endTime(slot.getEndTime())
                        .maxSlots(slot.getMaxSlots())
                        .currentSlots(0)
                        .status(0)
                        .confirmStatus(1)
                        .createdBy(createdByAccount)
                        .active(true)
                        .build();

                scheduleRepository.save(schedule);
                created.add(toResponse(schedule));

                // Gửi notification cho Admin
                notifyAdmins(schedule);
            }
        }

        return BatchScheduleResult.builder()
                .created(created)
                .skipped(skipped)
                .build();
    }

    @Override
    // Lấy lịch của bác sĩ theo tháng
    public List<DoctorScheduleResponse> getMyScheduleByMonth(int year, int month, String accountId) {
        Staff doctor = getDoctorStaffByAccountId(accountId);
        return scheduleRepository.findByDoctorAndMonth(doctor.getStaffId(), year, month)
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }
}

