package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.Booking;
import com.andysmiledental.api.entity.BookingStatusHistory;
import com.andysmiledental.api.entity.MedicalRecord;
import com.andysmiledental.api.repository.BookingRepository;
import com.andysmiledental.api.repository.BookingStatusHistoryRepository;
import com.andysmiledental.api.repository.MedicalRecordRepository;
import com.andysmiledental.api.service.interfaces.shared.INotificationService;
import com.andysmiledental.api.service.interfaces.shared.ISchedulerService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import com.andysmiledental.api.entity.Account;
import com.andysmiledental.api.entity.PaymentSchedule;
import com.andysmiledental.api.repository.AccountRepository;
import com.andysmiledental.api.repository.PaymentScheduleRepository;


import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class SchedulerServiceImpl implements ISchedulerService {

    private final BookingRepository bookingRepository;
    private final AccountRepository accountRepository;
    private final INotificationService notificationService;
    private final MedicalRecordRepository medicalRecordRepository;
    private final PaymentScheduleRepository paymentScheduleRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final BookingSsePublisher bookingSsePublisher;


    // Job nhắc lịch hẹn: lấy tất cả booking CONFIRMED ngày mai, gửi notification cho từng bệnh nhân
    @Override
    public void sendAppointmentReminders() {
        LocalDate tomorrow = LocalDate.now().plusDays(1);
        List<Booking> bookings = bookingRepository.findConfirmedBookingsForTomorrow(tomorrow);

        log.info("[Scheduler] sendAppointmentReminders — ngày mai: {}, số booking: {}", tomorrow, bookings.size());

        for (Booking booking : bookings) {
            try {
                // Walk-in không có account — bỏ qua, không có destination để gửi notification
                Account account = booking.getPatientProfile().getAccount();
                if (account == null) {
                    log.info("[Scheduler] Booking {} là walk-in, bỏ qua gửi nhắc lịch", booking.getBookingId());
                    continue;
                }

                // Lấy accountId của bệnh nhân qua patientProfile → account
                String accountId = account.getAccountId();
                String patientName = booking.getPatientProfile().getPatient().getFullName();
                String workDate = booking.getDoctorSchedule().getWorkDate().toString();
                String startTime = booking.getDoctorSchedule().getStartTime().toString();

                String title = "Nhắc lịch hẹn ngày mai";
                String content = String.format(
                        "Xin chào %s, bạn có lịch hẹn vào lúc %s ngày %s. Mã đặt lịch: %s.",
                        patientName, startTime, workDate, booking.getBookingCode()
                );

                // Gửi notification in-app, type = 0 (BOOKING), referenceId = bookingId
                notificationService.createNotification(accountId, title, content, 0, booking.getBookingId());

            } catch (Exception e) {
                // Một booking lỗi không dừng toàn job
                log.error("[Scheduler] Lỗi khi gửi nhắc lịch cho booking {}: {}", booking.getBookingId(), e.getMessage());
            }
        }
    }

    // Job nhắc tái khám: lấy tất cả MedicalRecord có re_examination_date = hôm nay, gửi notification cho từng bệnh nhân
    @Override
    public void sendTreatmentFollowUpReminders() {
        LocalDate today = LocalDate.now();
        List<MedicalRecord> records = medicalRecordRepository.findByReExaminationDate(today);

        log.info("[Scheduler] sendTreatmentFollowUpReminders — hôm nay: {}, số record: {}", today, records.size());

        for (MedicalRecord record : records) {
            try {
                String accountId = record.getPatientProfile().getAccount().getAccountId();
                String patientName = record.getPatientProfile().getPatient().getFullName();

                String title = "Nhắc lịch tái khám hôm nay";
                String content = String.format(
                        "Xin chào %s, hôm nay là ngày tái khám theo chỉ định của bác sĩ. Vui lòng đặt lịch hoặc đến phòng khám.",
                        patientName
                );

                // Gửi notification in-app, type = 0 (BOOKING), referenceId = medicalRecordId
                notificationService.createNotification(accountId, title, content, 0, record.getMedicalRecordId());

            } catch (Exception e) {
                log.error("[Scheduler] Lỗi khi gửi nhắc tái khám cho record {}: {}", record.getMedicalRecordId(), e.getMessage());
            }
        }
    }
    // Job chuyển payment_schedule PENDING quá hạn thành OVERDUE.
    // Mỗi bản ghi xử lý trong try-catch riêng, một record lỗi không dừng toàn job.
    @Override
    @org.springframework.transaction.annotation.Transactional
    public void markOverduePaymentSchedules() {
        LocalDate today = LocalDate.now();
        List<PaymentSchedule> overdueList = paymentScheduleRepository.findOverdueSchedules(today);
        log.info("[Scheduler] markOverduePaymentSchedules — hôm nay: {}, số bản ghi: {}", today, overdueList.size());

        for (PaymentSchedule ps : overdueList) {
            try {
                // Chuyển trạng thái sang OVERDUE (2)
                ps.setStatus(2);
                paymentScheduleRepository.save(ps);

                // Lấy accountId của bệnh nhân qua treatmentPlan → patientProfile → account
                String accountId = ps.getTreatmentPlan().getPatientProfile().getAccount().getAccountId();
                String patientName = ps.getTreatmentPlan().getPatientProfile().getPatient().getFullName();

                String title = "Nhắc nhở thanh toán quá hạn";
                String content = String.format(
                        "Xin chào %s, khoản thanh toán \"%s\" với số tiền %.0f VNĐ đã quá hạn ngày %s. Vui lòng thanh toán sớm.",
                        patientName,
                        ps.getSessionLabel(),
                        ps.getAmount(),
                        ps.getDueDate().toString()
                );

                // Gửi notification in-app, type = 2 (PAYMENT), referenceId = treatmentPlanId
                notificationService.createNotification(
                        accountId, title, content, 2,
                        ps.getTreatmentPlan().getTreatmentPlanId()
                );
            } catch (Exception e) {
                log.error("[Scheduler] Lỗi khi xử lý payment_schedule {}: {}", ps.getPaymentScheduleId(), e.getMessage());
            }
        }
    }

    // Job đánh NO_SHOW: tìm booking BOOKED(1) hoặc CONFIRMED(2) đã qua ngày hẹn mà không check-in,
    // chuyển sang NO_SHOW(6), tăng cả 2 counter, khóa tài khoản khi consecutive_noshow_count đạt 3.
    // Không khóa Admin duy nhất còn lại trong hệ thống.
    @Override
    @org.springframework.transaction.annotation.Transactional
    public void markNoShowBookings() {
        LocalDate today = LocalDate.now();
        List<Booking> overdueList = bookingRepository.findOverdueConfirmedBookings(today);
        log.info("[Scheduler] markNoShowBookings — hôm nay: {}, số booking cần đánh NO_SHOW: {}", today, overdueList.size());

        for (Booking booking : overdueList) {
            try {
                Booking lockedBooking = bookingRepository.findByIdWithLock(booking.getBookingId())
                        .orElseThrow(() -> new IllegalStateException("Booking không còn tồn tại"));
                if (lockedBooking.getBookingStatus() != 1) {
                    continue;
                }

                // Chuyển booking sang NO_SHOW (6)
                lockedBooking.setBookingStatus(6);
                bookingRepository.save(lockedBooking);

                BookingStatusHistory history = BookingStatusHistory.builder()
                        .id(UUID.randomUUID().toString())
                        .booking(lockedBooking)
                        .oldStatus(1)
                        .newStatus(6)
                        .note("Scheduler ghi nhận bệnh nhân không đến khám")
                        .build();
                bookingStatusHistoryRepository.save(history);
                // Job chỉ báo sau commit khi booking đã chuyển sang NO_SHOW.
                if (lockedBooking.getDoctorSchedule() != null) {
                    bookingSsePublisher.publishArrivalsChanged(
                            lockedBooking.getBookingId(), lockedBooking.getBookingStatus(),
                            lockedBooking.getDoctorSchedule().getDoctor().getStaffId());
                }

                // Bệnh nhân walk-in không có account — bỏ qua việc tăng counter
                Account account = lockedBooking.getPatientProfile().getAccount();
                if (account == null) {
                    log.info("[Scheduler] Booking {} là walk-in, bỏ qua đếm no-show counter", lockedBooking.getBookingId());
                    continue;
                }

                // Tăng tổng lịch sử no-show (không bao giờ reset)
                account.setNoshowCount(account.getNoshowCount() + 1);

                // Tăng số lần bỏ liên tiếp (chỉ reset khi Admin/Lễ tân mở khóa)
                int consecutive = account.getConsecutiveNoshowCount() + 1;
                account.setConsecutiveNoshowCount(consecutive);

                boolean justLocked = false;

                // Khóa tài khoản khi bỏ lịch liên tiếp đủ 3 lần.
                // Bảo vệ: không khóa nếu đây là Admin duy nhất còn hoạt động.
                if (consecutive >= 3 && !account.isLocked()) {
                    boolean isOnlyAdmin = accountRepository.countActiveAdminAccounts() <= 1
                            && account.getRoles().stream().anyMatch(r -> r.getRoleId() == 1);
                    if (!isOnlyAdmin) {
                        account.setLocked(true);
                        justLocked = true;
                        log.warn("[Scheduler] Khóa tài khoản {} do bỏ lịch liên tiếp {} lần",
                                account.getAccountId(), consecutive);
                    } else {
                        log.warn("[Scheduler] Bỏ qua khóa tài khoản {} — đây là Admin duy nhất",
                                account.getAccountId());
                    }
                }
                accountRepository.save(account);

                // Gửi thông báo phù hợp theo tình trạng
                String patientName = lockedBooking.getPatientProfile().getPatient().getFullName();
                String workDate = lockedBooking.getDoctorSchedule().getWorkDate().toString();
                String title;
                String content;

                if (justLocked) {
                    title = "Tài khoản bị khóa do bỏ hẹn nhiều lần liên tiếp";
                    content = String.format(
                            "Xin chào %s, tài khoản của bạn bị khóa do bỏ lịch hẹn ngày %s, "
                            + "đây là lần thứ %d liên tiếp không đến khám. "
                            + "Vui lòng liên hệ phòng khám để được mở khóa.",
                            patientName, workDate, consecutive
                    );
                } else {
                    title = "Lịch hẹn bị ghi nhận là không đến khám";
                    content = String.format(
                            "Xin chào %s, lịch hẹn ngày %s (mã: %s) đã bị ghi nhận là không đến khám. "
                            + "Số lần bỏ liên tiếp hiện tại: %d/3.",
                            patientName, workDate, lockedBooking.getBookingCode(), consecutive
                    );
                }

                notificationService.createNotification(
                        account.getAccountId(), title, content, 0, lockedBooking.getBookingId());

            } catch (Exception e) {
                // Một booking lỗi không dừng toàn job
                log.error("[Scheduler] Lỗi khi xử lý no-show cho booking {}: {}", booking.getBookingId(), e.getMessage());
            }
        }
    }
}

