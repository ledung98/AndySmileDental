package com.andysmiledental.api.service.impl.admin;

import com.andysmiledental.api.dto.request.admin.RejectScheduleRequest;
import com.andysmiledental.api.dto.response.admin.BulkApproveResultResponse;
import com.andysmiledental.api.dto.response.admin.DoctorWeeklyStatsResponse;
import com.andysmiledental.api.dto.response.admin.ScheduleWithBookingsResponse;
import com.andysmiledental.api.dto.response.doctor.DoctorScheduleResponse;
import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.DoctorSchedule;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.DoctorScheduleRepository;
import com.andysmiledental.api.service.interfaces.admin.IAdminScheduleService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminScheduleServiceImpl implements IAdminScheduleService {

    // confirm_status = 1 (PENDING_CONFIRM), 2 (CONFIRMED), 3 (REJECTED)
    private static final int PENDING_CONFIRM = 1;
    private static final int CONFIRMED = 2;
    private static final int REJECTED = 3;

    private final DoctorScheduleRepository doctorScheduleRepository;
    private final BookingRepository bookingRepository;

    // Lấy danh sách lịch bác sĩ đang chờ duyệt, hỗ trợ filter tuỳ chọn theo ngày, khoa, và cờ quá hạn (expiredOnly).
    // Mặc định (expiredOnly=false) chỉ hiện lịch còn hạn (work_date >= hôm nay), tránh duyệt nhầm lịch đã qua ngày.
    @Override
    @Transactional(readOnly = true)
    public Page<DoctorScheduleResponse> getPendingSchedules(LocalDate workDate, Integer departmentId, boolean expiredOnly, Pageable pageable) {
        LocalDate today = LocalDate.now();
        Page<DoctorSchedule> schedules;
        if (workDate != null && departmentId != null) {
            schedules = doctorScheduleRepository.findPendingByDateDepartmentAndExpiry(
                    PENDING_CONFIRM, workDate, departmentId, today, expiredOnly, pageable);
        } else if (workDate != null) {
            schedules = doctorScheduleRepository.findPendingByDateAndExpiry(
                    PENDING_CONFIRM, workDate, today, expiredOnly, pageable);
        } else if (departmentId != null) {
            schedules = doctorScheduleRepository.findPendingByDepartmentAndExpiry(
                    PENDING_CONFIRM, departmentId, today, expiredOnly, pageable);
        } else {
            schedules = doctorScheduleRepository.findPendingByExpiry(
                    PENDING_CONFIRM, today, expiredOnly, pageable);
        }
        return schedules.map(this::toResponse);
    }

    // Duyệt lịch: kiểm tra trạng thái hiện tại phải là PENDING_CONFIRM và ngày làm việc chưa qua, rồi chuyển sang CONFIRMED.
    // Lịch đã quá hạn (work_date < hôm nay) không cho duyệt — chỉ có thể từ chối để dọn dẹp.
    @Override
    @Transactional
    public DoctorScheduleResponse approveSchedule(String doctorScheduleId) {
        DoctorSchedule schedule = findById(doctorScheduleId);

        // Chỉ duyệt được khi đang ở trạng thái PENDING_CONFIRM
        if (schedule.getConfirmStatus() != PENDING_CONFIRM) {
            throw new BadRequestException("Lịch này không ở trạng thái chờ duyệt");
        }

        // Không cho duyệt lịch đã quá hạn, vì ngày làm việc đã trôi qua không còn ý nghĩa để mở slot đặt lịch
        if (schedule.getWorkDate().isBefore(LocalDate.now())) {
            throw new BadRequestException("Lịch này đã quá hạn ngày làm việc, không thể duyệt. Vui lòng từ chối để dọn dẹp.");
        }

        schedule.setConfirmStatus(CONFIRMED);
        doctorScheduleRepository.save(schedule);

        return toResponse(schedule);
    }

    // Duyệt lịch hàng loạt: lặp qua từng ID, mỗi bản ghi lỗi riêng (không ở trạng thái PENDING_CONFIRM hoặc không tồn tại)
    // đều được ghi nhận lại vào failedItems, không làm dừng toàn bộ batch. Mỗi lịch duyệt thành công được save riêng.
    @Override
    @Transactional
    public BulkApproveResultResponse bulkApproveSchedules(List<String> doctorScheduleIds) {
        int successCount = 0;
        List<BulkApproveResultResponse.FailedItem> failedItems = new ArrayList<>();

        for (String id : doctorScheduleIds) {
            try {
                DoctorSchedule schedule = doctorScheduleRepository.findById(id)
                        .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch với ID: " + id));

                if (schedule.getConfirmStatus() != PENDING_CONFIRM) {
                    failedItems.add(BulkApproveResultResponse.FailedItem.builder()
                            .doctorScheduleId(id)
                            .reason("Lịch này không ở trạng thái chờ duyệt")
                            .build());
                    continue;
                }

                // Không cho duyệt lịch đã quá hạn ngày làm việc trong batch duyệt hàng loạt
                if (schedule.getWorkDate().isBefore(LocalDate.now())) {
                    failedItems.add(BulkApproveResultResponse.FailedItem.builder()
                            .doctorScheduleId(id)
                            .reason("Lịch này đã quá hạn ngày làm việc, không thể duyệt")
                            .build());
                    continue;
                }

                schedule.setConfirmStatus(CONFIRMED);
                doctorScheduleRepository.save(schedule);
                successCount++;
            } catch (NotFoundException ex) {
                failedItems.add(BulkApproveResultResponse.FailedItem.builder()
                        .doctorScheduleId(id)
                        .reason(ex.getMessage())
                        .build());
            }
        }

        return BulkApproveResultResponse.builder()
                .successCount(successCount)
                .failCount(failedItems.size())
                .failedItems(failedItems)
                .build();
    }

    // Từ chối hàng loạt: lặp qua từng ID, dùng chung 1 lý do từ chối cho cả batch.
    // Mỗi bản ghi lỗi riêng (không ở trạng thái PENDING_CONFIRM hoặc không tồn tại) được ghi nhận vào failedItems,
    // không làm dừng toàn bộ batch. Khác với duyệt, từ chối không bị chặn bởi lịch quá hạn — đây chính là cách dọn dẹp lịch quá hạn.
    @Override
    @Transactional
    public BulkApproveResultResponse bulkRejectSchedules(List<String> doctorScheduleIds, String rejectReason) {
        int successCount = 0;
        List<BulkApproveResultResponse.FailedItem> failedItems = new ArrayList<>();

        for (String id : doctorScheduleIds) {
            try {
                DoctorSchedule schedule = doctorScheduleRepository.findById(id)
                        .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch với ID: " + id));

                if (schedule.getConfirmStatus() != PENDING_CONFIRM) {
                    failedItems.add(BulkApproveResultResponse.FailedItem.builder()
                            .doctorScheduleId(id)
                            .reason("Lịch này không ở trạng thái chờ duyệt")
                            .build());
                    continue;
                }

                schedule.setConfirmStatus(REJECTED);
                schedule.setRejectReason(rejectReason);
                doctorScheduleRepository.save(schedule);
                successCount++;
            } catch (NotFoundException ex) {
                failedItems.add(BulkApproveResultResponse.FailedItem.builder()
                        .doctorScheduleId(id)
                        .reason(ex.getMessage())
                        .build());
            }
        }

        return BulkApproveResultResponse.builder()
                .successCount(successCount)
                .failCount(failedItems.size())
                .failedItems(failedItems)
                .build();
    }

    // Từ chối lịch: kiểm tra trạng thái, ghi lý do, chuyển sang REJECTED
    @Override
    @Transactional
    public DoctorScheduleResponse rejectSchedule(String doctorScheduleId, RejectScheduleRequest request) {
        DoctorSchedule schedule = findById(doctorScheduleId);

        // Chỉ từ chối được khi đang ở trạng thái PENDING_CONFIRM
        if (schedule.getConfirmStatus() != PENDING_CONFIRM) {
            throw new BadRequestException("Lịch này không ở trạng thái chờ duyệt");
        }

        schedule.setConfirmStatus(REJECTED);
        schedule.setRejectReason(request.getRejectReason());
        doctorScheduleRepository.save(schedule);

        return toResponse(schedule);
    }

    // Lấy danh sách lịch làm việc của bác sĩ theo khoảng ngày — Admin xem calendar tuần/tháng
    @Override
    public List<DoctorScheduleResponse> getDoctorSchedulesByDateRange(String staffId, LocalDate fromDate, LocalDate toDate) {
        return doctorScheduleRepository.findByDoctorAndDateRange(staffId, fromDate, toDate)
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    // Lấy chi tiết một slot kèm toàn bộ booking bên trong — Admin click vào slot trong calendar mở drawer
    @Override
    public ScheduleWithBookingsResponse getScheduleWithBookings(String scheduleId) {
        DoctorSchedule schedule = findById(scheduleId);
        List<Booking> bookings = bookingRepository.findByScheduleId(scheduleId);

        // Đếm nhanh theo từng trạng thái booking
        long confirmedCount = bookings.stream().filter(b -> b.getBookingStatus() == 1).count();
        long cancelledCount = bookings.stream().filter(b -> b.getBookingStatus() == 5).count();
        long doneCount = bookings.stream().filter(b -> b.getBookingStatus() == 4).count();

        List<ScheduleWithBookingsResponse.BookingInSlot> bookingList = bookings.stream()
                .map(b -> ScheduleWithBookingsResponse.BookingInSlot.builder()
                        .bookingId(b.getBookingId())
                        .bookingCode(b.getBookingCode())
                        .patientName(b.getPatientProfile().getPatient().getFullName())
                        .patientPhone(b.getPatientProfile().getPatient().getPhoneNumber())
                        .bookingStatus(b.getBookingStatus())
                        .bookingStatusLabel(toBookingStatusLabel(b.getBookingStatus()))
                        .bookingType(b.getBookingType())
                        .bookingTypeLabel(toBookingTypeLabel(b.getBookingType()))
                        .build())
                .collect(Collectors.toList());

        return ScheduleWithBookingsResponse.builder()
                .doctorScheduleId(schedule.getDoctorScheduleId())
                .workDate(schedule.getWorkDate())
                .startTime(schedule.getStartTime())
                .endTime(schedule.getEndTime())
                .roomName(schedule.getRoom() != null ? schedule.getRoom().getRoomName() : null)
                .serviceName(schedule.getService().getServiceName())
                .maxSlots(schedule.getMaxSlots())
                .currentSlots(schedule.getCurrentSlots())
                .status(schedule.getStatus())
                .statusLabel(toScheduleStatusLabel(schedule.getStatus()))
                .confirmStatus(schedule.getConfirmStatus())
                .confirmStatusLabel(toConfirmStatusLabel(schedule.getConfirmStatus()))
                .bookings(bookingList)
                .totalBookings(bookings.size())
                .confirmedCount(confirmedCount)
                .cancelledCount(cancelledCount)
                .doneCount(doneCount)
                .build();
    }

    // Thống kê tổng quan của bác sĩ trong tuần: tổng giờ làm việc và booking theo từng trạng thái
    @Override
    public DoctorWeeklyStatsResponse getDoctorWeeklyStats(String staffId, LocalDate fromDate, LocalDate toDate) {
        // Tổng phút làm việc của các slot đã duyệt (confirmStatus=2) trong khoảng ngày
        Long totalMinutes = doctorScheduleRepository.sumWorkMinutesByDoctorAndDateRange(staffId, fromDate, toDate);
        double totalWorkHours = (totalMinutes != null ? totalMinutes : 0L) / 60.0;

        // Danh sách slot trong khoảng ngày — đếm ngày làm việc distinct và tổng slot active
        List<DoctorSchedule> schedules = doctorScheduleRepository.findByDoctorAndDateRange(staffId, fromDate, toDate);
        long totalSchedules = schedules.stream().filter(DoctorSchedule::isActive).count();
        long workDays = schedules.stream()
                .filter(DoctorSchedule::isActive)
                .map(DoctorSchedule::getWorkDate)
                .distinct()
                .count();

        // Thống kê booking theo từng trạng thái trong khoảng ngày
        List<Object[]> statusStats = bookingRepository.countByDoctorAndDateRangeGroupByStatus(staffId, fromDate, toDate);
        Map<Integer, Long> statusMap = statusStats.stream()
                .collect(Collectors.toMap(
                        row -> (Integer) row[0],
                        row -> (Long) row[1]
                ));

        long totalBookings = statusMap.values().stream().mapToLong(Long::longValue).sum();

        return DoctorWeeklyStatsResponse.builder()
                .fromDate(fromDate.toString())
                .toDate(toDate.toString())
                .totalWorkHours(Math.round(totalWorkHours * 10.0) / 10.0)
                .totalSchedules((int) totalSchedules)
                .workDays((int) workDays)
                .totalBookings(totalBookings)
                .bookingPending(statusMap.getOrDefault(0, 0L))
                .bookingConfirmed(statusMap.getOrDefault(1, 0L))
                .bookingDone(statusMap.getOrDefault(4, 0L))
                .bookingCancelled(statusMap.getOrDefault(5, 0L))
                .bookingNoShow(statusMap.getOrDefault(6, 0L))
                .bookingWaitingPayment(statusMap.getOrDefault(7, 0L))
                .build();
    }

    // Nhãn trạng thái slot
    private String toScheduleStatusLabel(int status) {
        return switch (status) {
            case 0 -> "Còn chỗ";
            case 1 -> "Đã đầy";
            case 2 -> "Bị khoá";
            case 3 -> "Đã huỷ";
            default -> "Không xác định";
        };
    }

    // Nhãn trạng thái duyệt
    private String toConfirmStatusLabel(int status) {
        return switch (status) {
            case 0 -> "Tự tạo";
            case 1 -> "Chờ duyệt";
            case 2 -> "Đã duyệt";
            case 3 -> "Từ chối";
            default -> "Không xác định";
        };
    }

    // Nhãn loại booking
    private String toBookingTypeLabel(Integer type) {
        if (type == null) return null;
        return switch (type) {
            case 0 -> "Tư vấn";
            case 1 -> "Điều trị lần đầu";
            case 2 -> "Tái khám";
            default -> "Không xác định";
        };
    }

    // Nhãn trạng thái booking
    private String toBookingStatusLabel(Integer status) {
        if (status == null) return null;
        return switch (status) {
            case 0 -> "Chờ xác nhận";
            case 1 -> "Đã xác nhận";
            case 2 -> "Đã check-in";
            case 3 -> "Đang khám";
            case 4 -> "Hoàn thành";
            case 5 -> "Đã huỷ";
            case 6 -> "Không đến";
            case 7 -> "Chờ thanh toán";
            default -> "Không xác định";
        };
    }

    // Tìm lịch theo ID, ném NotFoundException nếu không tồn tại
    private DoctorSchedule findById(String id) {
        return doctorScheduleRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy lịch với ID: " + id));
    }

    // Chuyển entity DoctorSchedule sang DTO response
    private DoctorScheduleResponse toResponse(DoctorSchedule s) {
        var dept = s.getDoctor().getDepartment();
        return DoctorScheduleResponse.builder()
                .doctorScheduleId(s.getDoctorScheduleId())
                .doctorStaffId(s.getDoctor().getStaffId())
                .doctorFullName(s.getDoctor().getFullName())
                .departmentId(dept != null ? dept.getDepartmentId() : null)
                .departmentName(dept != null ? dept.getDepartmentName() : null)
                .serviceId(s.getService().getServiceId())
                .serviceName(s.getService().getServiceName())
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
                .build();
    }
}

