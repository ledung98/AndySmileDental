package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.dto.request.doctor.AddTreatmentSessionRequest;
import com.andysmiledental.api.dto.request.doctor.CreateTreatmentPlanRequest;
import com.andysmiledental.api.dto.request.doctor.MarkSessionDoneRequest;
import com.andysmiledental.api.dto.request.doctor.ScheduleFollowUpRequest;
import com.andysmiledental.api.dto.request.doctor.UpdateTreatmentSessionRequest;
import com.andysmiledental.api.dto.response.doctor.PaymentScheduleResponse;
import com.andysmiledental.api.dto.response.doctor.TreatmentPlanResponse;
import com.andysmiledental.api.dto.response.doctor.TreatmentSessionResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.AccessDeniedException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.constant.BookingType;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.shared.ITreatmentPlanService;
import com.andysmiledental.api.sse.BookingSsePublisher;
import com.andysmiledental.api.sse.NotificationSsePublisher;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TreatmentPlanServiceImpl implements ITreatmentPlanService {

    private final TreatmentPlanRepository treatmentPlanRepository;
    private final TreatmentSessionRepository treatmentSessionRepository;
    private final PaymentScheduleRepository paymentScheduleRepository;
    private final BookingRepository bookingRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final AccountRepository accountRepository;
    private final StaffRepository staffRepository;
    private final NotificationRepository notificationRepository;
    private final PatientProfileRepository patientProfileRepository;
    private final PatientBookingPreferenceRepository patientBookingPreferenceRepository;
    private final DoctorScheduleRepository doctorScheduleRepository;
    private final BookingStatusHistoryRepository bookingStatusHistoryRepository;
    private final BookingSsePublisher bookingSsePublisher;
    private final NotificationSsePublisher notificationSsePublisher;

    // Tạo kế hoạch điều trị mới: kiểm tra điều kiện booking + MedicalRecord,
    // BRACES thì auto generate PaymentSchedule, IMPLANT thì tạo plan rỗng chờ thêm session
    @Override
    @Transactional
    public TreatmentPlanResponse createTreatmentPlan(CreateTreatmentPlanRequest request, String doctorAccountId) {

        // Lấy thông tin bác sĩ từ account
        Account doctorAccount = accountRepository.findById(doctorAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản bác sĩ"));
        Staff doctor = doctorAccount.getStaff();
        if (doctor == null) {
            throw new AccessDeniedException("Tài khoản này không phải bác sĩ");
        }

        // Kiểm tra booking tồn tại và thuộc lịch của bác sĩ này
        Booking booking = bookingRepository.findById(request.getBookingId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));

        // Kiểm tra booking đang IN_PROGRESS(3), WAITING_PAYMENT(7) hoặc DONE(4) mới được tạo plan
        if (booking.getBookingStatus() != 3 && booking.getBookingStatus() != 7 && booking.getBookingStatus() != 4) {
            throw new BadRequestException("Chỉ tạo kế hoạch điều trị khi booking đang IN_PROGRESS, WAITING_PAYMENT hoặc DONE");
        }

        // Kiểm tra booking thuộc lịch của bác sĩ đang đăng nhập
        if (booking.getDoctorSchedule() == null ||
                !booking.getDoctorSchedule().getDoctor().getStaffId().equals(doctor.getStaffId())) {
            throw new AccessDeniedException("Booking này không thuộc lịch của bạn");
        }

        // Kiểm tra đã có MedicalRecord chưa
        boolean hasMedicalRecord = medicalRecordRepository.existsByBookingBookingId(request.getBookingId());
        if (!hasMedicalRecord) {
            throw new BadRequestException("Phải tạo phiếu khám (MedicalRecord) trước khi tạo kế hoạch điều trị");
        }

        // Validate tiền cọc tối thiểu 5% tổng chi phí
        BigDecimal minDeposit = request.getTotalAmount()
                .multiply(BigDecimal.valueOf(0.05))
                .setScale(2, RoundingMode.CEILING);
        if (request.getInitialDeposit().compareTo(minDeposit) < 0) {
            throw new BadRequestException("Tiền cọc tối thiểu 5% tổng chi phí (tối thiểu "
                    + minDeposit + " VNĐ)");
        }

        // Validate BRACES phải có durationMonths và monthlyPayment
        if (request.getPlanType() == 0) {
            if (request.getDurationMonths() == null || request.getDurationMonths() < 1) {
                throw new BadRequestException("BRACES phải có số tháng điều trị (durationMonths)");
            }
            if (request.getMonthlyPayment() == null || request.getMonthlyPayment().compareTo(BigDecimal.ZERO) <= 0) {
                throw new BadRequestException("BRACES phải có phí hàng tháng (monthlyPayment)");
            }
        }

        // Lấy patientProfile từ booking
        PatientProfile patientProfile = booking.getPatientProfile();

        // Tạo TreatmentPlan
        TreatmentPlan plan = TreatmentPlan.builder()
                .treatmentPlanId(UUID.randomUUID().toString())
                .patientProfile(patientProfile)
                .doctor(doctor)
                .planType(request.getPlanType())
                .planTitle(request.getPlanTitle())
                .description(request.getDescription())
                .notes(request.getNotes())
                .startDate(request.getStartDate())
                .endDate(request.getEndDate())
                .status(0) // ACTIVE
                .totalAmount(request.getTotalAmount())
                .initialDeposit(request.getInitialDeposit())
                .monthlyPayment(request.getMonthlyPayment())
                .amountPaid(BigDecimal.ZERO)
                .durationMonths(request.getDurationMonths())
                .totalSessions(request.getTotalSessions())
                .completedSessions(0)
                .build();

        treatmentPlanRepository.save(plan);

        // Nếu là BRACES: auto generate PaymentSchedule theo số tháng
        List<PaymentSchedule> schedules = new ArrayList<>();
        if (request.getPlanType() == 0) {
            schedules = generatePaymentSchedules(plan, request.getStartDate(), request.getDurationMonths());
            paymentScheduleRepository.saveAll(schedules);
        }

        return buildPlanResponse(plan, List.of(), schedules);
    }

    // Tự sinh lịch thanh toán cho BRACES: mỗi kỳ cách nhau 1 tháng, due_date = startDate + N tháng
    private List<PaymentSchedule> generatePaymentSchedules(TreatmentPlan plan,
                                                           LocalDate startDate,
                                                           int durationMonths) {
        List<PaymentSchedule> schedules = new ArrayList<>();
        for (int i = 1; i <= durationMonths; i++) {
            LocalDate dueDate = startDate.plusMonths(i);
            PaymentSchedule ps = PaymentSchedule.builder()
                    .paymentScheduleId(UUID.randomUUID().toString())
                    .treatmentPlan(plan)
                    .dueDate(dueDate)
                    .amount(plan.getMonthlyPayment())
                    .sessionLabel("Kỳ thanh toán tháng " + i)
                    .status(0) // PENDING
                    .build();
            schedules.add(ps);
        }
        return schedules;
    }

    // Lấy chi tiết plan kèm sessions (IMPLANT) hoặc payment schedules (BRACES)
    @Override
    public TreatmentPlanResponse getTreatmentPlanById(String planId, String doctorAccountId) {
        TreatmentPlan plan = findPlanAndAuthorize(planId, doctorAccountId);

        List<TreatmentSession> sessions = treatmentSessionRepository
                .findByTreatmentPlanTreatmentPlanIdOrderBySessionOrderAsc(planId);
        List<PaymentSchedule> schedules = paymentScheduleRepository
                .findByTreatmentPlanTreatmentPlanIdOrderByDueDateAsc(planId);

        return buildPlanResponse(plan, sessions, schedules);
    }

    // Lấy danh sách plan theo patientProfile: chỉ xác thực tài khoản là bác sĩ hợp lệ,
    // không lọc theo quyền sở hữu vì mục đích chỉ để FE biết profile đã có plan ACTIVE chưa
    @Override
    public List<TreatmentPlanResponse> getTreatmentPlansByProfile(String profileId, String doctorAccountId) {
        Account doctorAccount = accountRepository.findById(doctorAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản bác sĩ"));
        if (doctorAccount.getStaff() == null) {
            throw new AccessDeniedException("Tài khoản này không phải bác sĩ");
        }

        return treatmentPlanRepository.findByPatientProfileId(profileId)
                .stream()
                .map(plan -> buildPlanResponse(plan, List.of(), List.of()))
                .collect(Collectors.toList());
    }

    // Lấy danh sách plan của bác sĩ đang đăng nhập
    @Override
    public List<TreatmentPlanResponse> getMyTreatmentPlans(String doctorAccountId) {
        Account doctorAccount = accountRepository.findById(doctorAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản bác sĩ"));
        Staff doctor = doctorAccount.getStaff();
        if (doctor == null) throw new AccessDeniedException("Tài khoản này không phải bác sĩ");

        return treatmentPlanRepository.findByDoctorStaffId(doctor.getStaffId())
                .stream()
                .map(plan -> buildPlanResponse(plan, List.of(), List.of()))
                .collect(Collectors.toList());
    }

    // Thêm session thủ công vào plan IMPLANT:
    // kiểm tra plan ACTIVE, đúng loại IMPLANT, tính session_order tiếp theo
    @Override
    @Transactional
    public TreatmentSessionResponse addSession(String planId, AddTreatmentSessionRequest request,
                                               String doctorAccountId) {
        TreatmentPlan plan = findPlanAndAuthorize(planId, doctorAccountId);

        // Chỉ plan IMPLANT mới cho thêm session thủ công
        if (plan.getPlanType() != 1) {
            throw new BadRequestException("Chỉ plan IMPLANT mới được thêm session thủ công");
        }

        // Không được thêm session nếu plan đã CANCELLED
        if (plan.getStatus() == 2) {
            throw new BadRequestException("Không thể thêm session vào kế hoạch đã bị huỷ");
        }

        // Tính session_order tiếp theo
        int nextOrder = treatmentSessionRepository.countByTreatmentPlanId(planId) + 1;

        TreatmentSession session = TreatmentSession.builder()
                .treatmentSessionId(UUID.randomUUID().toString())
                .treatmentPlan(plan)
                .sessionLabel(request.getSessionLabel())
                .sessionFee(request.getSessionFee())
                .sessionOrder(nextOrder)
                .plannedDate(request.getPlannedDate())
                .status(0) // PENDING
                .notes(request.getNotes())
                .build();

        treatmentSessionRepository.save(session);

        return buildSessionResponse(session);
    }

    // Cập nhật trạng thái session: DONE(1) thì cập nhật amount_paid của plan,
    // không cho sửa nếu plan đã CANCELLED
    @Override
    @Transactional
    public TreatmentSessionResponse updateSessionStatus(String planId, String sessionId,
                                                        UpdateTreatmentSessionRequest request,
                                                        String doctorAccountId) {
        TreatmentPlan plan = findPlanAndAuthorize(planId, doctorAccountId);

        // Không được cập nhật session nếu plan đã CANCELLED
        if (plan.getStatus() == 2) {
            throw new BadRequestException("Không thể cập nhật session của kế hoạch đã bị huỷ");
        }

        TreatmentSession session = treatmentSessionRepository.findById(sessionId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy session"));

        // Kiểm tra session thuộc plan này
        if (!session.getTreatmentPlan().getTreatmentPlanId().equals(planId)) {
            throw new AccessDeniedException("Session này không thuộc plan của bạn");
        }

        session.setStatus(request.getStatus());
        if (request.getNotes() != null) {
            session.setNotes(request.getNotes());
        }
        treatmentSessionRepository.save(session);

        // Trạng thái buổi điều trị chỉ phản ánh chuyên môn; tiền đã thu lấy từ Invoice PAID.

        return buildSessionResponse(session);
    }

    // Huỷ kế hoạch điều trị: status → CANCELLED, dữ liệu giữ nguyên để tham khảo,
    // gửi notification cho bệnh nhân
    @Override
    @Transactional
    public TreatmentPlanResponse cancelTreatmentPlan(String planId, String doctorAccountId) {
        TreatmentPlan plan = findPlanAndAuthorize(planId, doctorAccountId);

        // Không được huỷ plan đã CANCELLED hoặc COMPLETED
        if (plan.getStatus() == 2) {
            throw new BadRequestException("Kế hoạch điều trị đã bị huỷ trước đó");
        }
        if (plan.getStatus() == 1) {
            throw new BadRequestException("Không thể huỷ kế hoạch điều trị đã hoàn thành");
        }

        plan.setStatus(2); // CANCELLED
        treatmentPlanRepository.save(plan);

        List<TreatmentSession> sessions = treatmentSessionRepository
                .findByTreatmentPlanTreatmentPlanIdOrderBySessionOrderAsc(planId);
        List<String> cancelledCodes = cancelPendingFollowUps(planId, sessions, doctorAccountId, plan.getPlanTitle());

        // Gửi notification cho bệnh nhân nếu có account gắn với profile
        PatientProfile profile = plan.getPatientProfile();
        if (profile.getAccount() != null) {
            String followUpNote = cancelledCodes.isEmpty() ? ""
                    : " Các lịch hẹn đi kèm (" + String.join(", ", cancelledCodes) + ") cũng đã được huỷ.";
            Notification notification = Notification.builder()
                    .notificationId(UUID.randomUUID().toString())
                    .account(profile.getAccount())
                    .title("Kế hoạch điều trị đã bị huỷ")
                    .content("Kế hoạch điều trị \"" + plan.getPlanTitle() + "\" của bạn đã bị huỷ." + followUpNote)
                    .notificationType(4) // SYSTEM
                    .referenceId(planId)
                    .read(false)
                    .build();
            notificationRepository.save(notification);
            notificationSsePublisher.publish(profile.getAccount().getAccountId());
        }

        List<PaymentSchedule> schedules = paymentScheduleRepository
                .findByTreatmentPlanTreatmentPlanIdOrderByDueDateAsc(planId);

        return buildPlanResponse(plan, sessions, schedules);
    }

    // Huỷ lịch tái khám theo buổi và lịch kiểm tra định kỳ chưa khám khi kế hoạch bị huỷ.
    // Không cộng cancel_count vì bác sĩ là người huỷ; gom mã lịch cho thông báo bệnh nhân.
    private List<String> cancelPendingFollowUps(String planId, List<TreatmentSession> sessions,
                                                String doctorAccountId, String planTitle) {
        List<String> codes = new ArrayList<>();
        Set<String> processedBookingIds = new HashSet<>();
        Account doctorAccount = accountRepository.findById(doctorAccountId).orElse(null);
        for (TreatmentSession session : sessions) {
            if (session.getScheduledBooking() == null) continue;
            cancelPendingFollowUpBooking(session.getScheduledBooking().getBookingId(), doctorAccount,
                    planTitle, processedBookingIds, codes);
        }
        for (Booking booking : bookingRepository.findPendingBySourceTreatmentPlanId(planId)) {
            cancelPendingFollowUpBooking(booking.getBookingId(), doctorAccount,
                    planTitle, processedBookingIds, codes);
        }
        return codes;
    }

    // Khóa và huỷ một lịch còn chờ; bỏ qua booking đã xử lý từ nguồn còn lại.
    private void cancelPendingFollowUpBooking(String bookingId, Account doctorAccount, String planTitle,
                                              Set<String> processedBookingIds, List<String> codes) {
        if (!processedBookingIds.add(bookingId)) return;
        Booking booking = bookingRepository.findByIdWithLock(bookingId).orElse(null);
        if (booking == null) return;
        int oldStatus = booking.getBookingStatus();
        if (oldStatus != 0 && oldStatus != 1 && oldStatus != 8) return;

        DoctorSchedule slot = booking.getDoctorSchedule();
        if (oldStatus == 1 && slot != null) {
            DoctorSchedule locked = doctorScheduleRepository.findByIdWithLock(slot.getDoctorScheduleId())
                    .orElse(slot);
            if (locked.getCurrentSlots() > 0) {
                locked.setCurrentSlots(locked.getCurrentSlots() - 1);
                if (locked.getStatus() == 1) locked.setStatus(0); // FULL thành AVAILABLE
                doctorScheduleRepository.save(locked);
            }
        }

        String reason = "Kế hoạch điều trị \"" + planTitle + "\" đã bị huỷ";
        booking.setBookingStatus(5);
        booking.setCancelReason(reason);
        booking.setCancelledBy(doctorAccount);
        booking.setCancelledAt(java.time.LocalDateTime.now());
        bookingRepository.save(booking);
        bookingStatusHistoryRepository.save(BookingStatusHistory.builder()
                .id(UUID.randomUUID().toString())
                .booking(booking)
                .oldStatus(oldStatus)
                .newStatus(5)
                .changedBy(doctorAccount)
                .note("Huỷ theo kế hoạch điều trị: " + reason)
                .build());
        codes.add(booking.getBookingCode());

        // Lịch đã gắn slot có mặt trong danh sách lễ tân: báo màn hình cập nhật.
        if (slot != null) {
            bookingSsePublisher.publishArrivalsChanged(booking.getBookingId(), 5,
                    slot.getDoctor().getStaffId());
        }
    }

    // Tìm plan và kiểm tra quyền bác sĩ: plan phải thuộc bác sĩ đang đăng nhập
    // Thu ngân xem danh sách plan ACTIVE: tải sessions và schedules kèm theo từng plan,
    // phân trang và tìm kiếm theo tên bệnh nhân hoặc tên plan
    @Override
    public Page<TreatmentPlanResponse> getActivePlansForCashier(String keyword, Pageable pageable) {
        String kw = (keyword != null && !keyword.isBlank()) ? keyword.trim() : null;
        Page<TreatmentPlan> planPage = treatmentPlanRepository.findActivePlansForCashier(kw, pageable);
        return planPage.map(plan -> {
            List<TreatmentSession> sessions = treatmentSessionRepository
                    .findByTreatmentPlanTreatmentPlanIdOrderBySessionOrderAsc(plan.getTreatmentPlanId());
            List<PaymentSchedule> schedules = paymentScheduleRepository
                    .findByTreatmentPlanTreatmentPlanIdOrderByDueDateAsc(plan.getTreatmentPlanId());
            return buildPlanResponse(plan, sessions, schedules);
        });
    }

    // Hoàn thành buổi khám: cập nhật session, tăng completedSessions, kiểm tra điều kiện COMPLETED,
    // tự động tạo booking tái khám nếu còn buổi tiếp theo và bác sĩ đã chọn interval
    @Override
    @Transactional
    public TreatmentSessionResponse markSessionDone(String planId, String sessionId,
                                                    MarkSessionDoneRequest request,
                                                    String doctorAccountId) {
        TreatmentPlan plan = findPlanAndAuthorize(planId, doctorAccountId);

        if (plan.getStatus() == 2) {
            throw new BadRequestException("Không thể cập nhật session của kế hoạch đã bị huỷ");
        }

        TreatmentSession session = treatmentSessionRepository.findById(sessionId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy session"));

        if (!session.getTreatmentPlan().getTreatmentPlanId().equals(planId)) {
            throw new AccessDeniedException("Session này không thuộc plan của bạn");
        }

        if (session.getStatus() == 1) {
            throw new BadRequestException("Buổi khám này đã được đánh dấu hoàn thành");
        }

        // Cập nhật thông tin buổi khám
        session.setStatus(1); // DONE
        session.setActualNotes(request.getActualNotes());
        session.setNextSessionIntervalDays(request.getNextSessionIntervalDays());

        // Tăng completedSessions trong plan
        int newCompleted = (plan.getCompletedSessions() == null ? 0 : plan.getCompletedSessions()) + 1;
        plan.setCompletedSessions(newCompleted);

        // Kiểm tra hoàn thành lâm sàng: completedSessions >= totalSessions
        boolean isClinicallyComplete = newCompleted >= plan.getTotalSessions();

        // Nếu hoàn thành cả lâm sàng lẫn tài chính thì chuyển plan sang COMPLETED
        if (isClinicallyComplete && plan.getAmountPaid().compareTo(plan.getTotalAmount()) >= 0) {
            plan.setStatus(1); // COMPLETED
        }

        treatmentPlanRepository.save(plan);

        // Nếu còn buổi tiếp theo và bác sĩ đã chọn interval thì tự động tạo booking tái khám
        if (!isClinicallyComplete && request.getNextSessionIntervalDays() != null) {
            Booking followBooking = createFollowUpBookingAuto(plan, session, request.getNextSessionIntervalDays());
            if (followBooking != null) {
                session.setScheduledBooking(followBooking);
            }
        }

        treatmentSessionRepository.save(session);

        // Upsert preference sau khi hoàn thành buổi khám
        if (session.getBooking() != null && session.getBooking().getDoctorSchedule() != null) {
            upsertPatientPreference(plan.getPatientProfile(), session.getBooking().getDoctorSchedule());
        }

        return buildSessionResponse(session);
    }

    // Tự động tạo booking tái khám: tính targetDate, tìm slot phù hợp theo preference,
    // fallback slot trống gần nhất trong vòng 7 ngày, nếu không tìm được thì tạo PENDING_SLOT_SELECTION
    private Booking createFollowUpBookingAuto(TreatmentPlan plan, TreatmentSession session, int intervalDays) {
        LocalDate targetDate = LocalDate.now().plusDays(intervalDays);
        Staff doctor = plan.getDoctor();
        PatientProfile patientProfile = plan.getPatientProfile();

        // Tìm slot dựa trên preference của bệnh nhân
        List<PatientBookingPreference> preferences = patientBookingPreferenceRepository
                .findByPatientProfileIdOrderByBookingCountDesc(patientProfile.getPatientProfileId());

        DoctorSchedule targetSlot = null;

        // Thử tìm slot khớp preferred_day_of_week và preferred_hour trong tuần chứa targetDate
        if (!preferences.isEmpty()) {
            for (PatientBookingPreference pref : preferences) {
                LocalDate candidate = findDateWithDayOfWeek(targetDate, pref.getPreferredDayOfWeek());
                // Bỏ qua ngày hôm nay trở về trước để không gán vào khung giờ đã trôi qua
                if (!candidate.isAfter(LocalDate.now())) continue;
                // Dùng query không lọc dịch vụ: kế hoạch điều trị không gắn dịch vụ cụ thể,
                // truyền serviceId = null vào findAvailableSlots làm điều kiện "= null" luôn rỗng
                List<DoctorSchedule> slots = doctorScheduleRepository
                        .findRescheduleAvailableSlots(doctor.getStaffId(), candidate);
                targetSlot = slots.stream()
                        .filter(s -> s.getStartTime().getHour() == pref.getPreferredHour())
                        .findFirst().orElse(null);
                if (targetSlot != null) break;
            }
        }

        // Fallback: tìm slot trống gần nhất cùng bác sĩ trong vòng 7 ngày quanh targetDate
        if (targetSlot == null) {
            for (int delta = 0; delta <= 7; delta++) {
                for (int sign : new int[]{0, 1, -1}) {
                    LocalDate candidate = targetDate.plusDays((long) delta * sign);
                    if (!candidate.isAfter(LocalDate.now())) continue;
                    List<DoctorSchedule> slots = doctorScheduleRepository
                            .findRescheduleAvailableSlots(doctor.getStaffId(), candidate);
                    if (!slots.isEmpty()) {
                        targetSlot = slots.get(0);
                        break;
                    }
                }
                if (targetSlot != null) break;
            }
        }

        // Sinh booking_code
        String dateStr = java.time.format.DateTimeFormatter.ofPattern("yyyyMMdd").format(LocalDate.now());
        String prefix = "AND-" + dateStr + "-";
        long count = bookingRepository.countByBookingCodePrefix(prefix);
        String bookingCode = prefix + String.format("%03d", count + 1);

        // Nếu không tìm được slot: tạo booking PENDING_SLOT_SELECTION (status=8) không gắn slot
        // Booking này để bệnh nhân tự chọn sau
        if (targetSlot == null) {
            Booking pending = Booking.builder()
                    .bookingId(UUID.randomUUID().toString())
                    .patientProfile(patientProfile)
                    .bookingCode(bookingCode)
                    .bookingType(BookingType.FIRST_TREATMENT.ordinal())
                    .bookingStatus(8) // PENDING_SLOT_SELECTION
                    .paymentStatus(0)
                    .treatmentPlan(plan)
                    .suggestedDate(targetDate)
                    .bookedAt(java.time.LocalDateTime.now())
                    .build();
            bookingRepository.save(pending);

            // Gửi notification cho bệnh nhân biết cần chọn giờ tái khám
            if (patientProfile.getAccount() != null) {
                Notification notif = Notification.builder()
                        .notificationId(UUID.randomUUID().toString())
                        .account(patientProfile.getAccount())
                        .title("Cần chọn giờ tái khám")
                        .content("Bác sĩ hẹn tái khám khoảng ngày "
                                + targetDate.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"))
                                + ". Vào mục Lịch hẹn của tôi để chọn giờ phù hợp trong khoảng 7 ngày trước hoặc sau ngày này.")
                        .notificationType(4)
                        .referenceId(pending.getBookingId())
                        .read(false)
                        .build();
                notificationRepository.save(notif);
                notificationSsePublisher.publish(patientProfile.getAccount().getAccountId());
            }
            return pending;
        }

        // Tạo booking tái khám gắn vào slot tìm được
        Booking reBooking = Booking.builder()
                .bookingId(UUID.randomUUID().toString())
                .patientProfile(patientProfile)
                .doctorSchedule(targetSlot)
                .bookingCode(bookingCode)
                .bookingType(BookingType.FIRST_TREATMENT.ordinal())
                .bookingStatus(1) // BOOKED
                .paymentStatus(0)
                .treatmentPlan(plan)
                .suggestedDate(targetDate)
                .bookedAt(java.time.LocalDateTime.now())
                .build();
        bookingRepository.save(reBooking);

        // Tăng current_slots của slot đã chọn
        targetSlot.setCurrentSlots(targetSlot.getCurrentSlots() + 1);
        if (targetSlot.getCurrentSlots() >= targetSlot.getMaxSlots()) {
            targetSlot.setStatus(1); // FULL
        }
        doctorScheduleRepository.save(targetSlot);

        // Chỉ booking tái khám đã gắn slot mới xuất hiện trong danh sách lịch đến khám.
        bookingSsePublisher.publishArrivalsChanged(reBooking.getBookingId(), reBooking.getBookingStatus(),
                targetSlot.getDoctor().getStaffId());
        return reBooking;
    }

    // Tìm ngày có dayOfWeek mục tiêu trong tuần chứa targetDate.
    // dayOfWeek: 0=CN, 1=T2 ... 6=T7 (quy ước hệ thống)
    private LocalDate findDateWithDayOfWeek(LocalDate targetDate, int dayOfWeek) {
        // Chuyển sang java.time.DayOfWeek: 1=CN...7=T7, quy ước hệ thống 0=CN
        int javaDow = (dayOfWeek == 0) ? 7 : dayOfWeek;
        LocalDate startOfWeek = targetDate.with(java.time.DayOfWeek.of(
                java.time.DayOfWeek.MONDAY.getValue()));
        // Monday = 1, ..., Sunday = 7 trong java.time
        return startOfWeek.plusDays(javaDow == 7 ? 6 : javaDow - 1);
    }

    // Hẹn kiểm tra định kỳ sau khi plan hoàn thành lâm sàng:
    // tạo booking FOLLOW_UP độc lập, lưu follow_up_notes vào session cuối
    @Override
    @Transactional
    public String scheduleFollowUp(String planId, ScheduleFollowUpRequest request, String doctorAccountId) {
        TreatmentPlan plan = findPlanAndAuthorize(planId, doctorAccountId);

        // Chỉ cho phép khi plan đã hoàn thành lâm sàng
        boolean isClinicallyComplete = plan.getCompletedSessions() != null
                && plan.getTotalSessions() != null
                && plan.getCompletedSessions() >= plan.getTotalSessions();
        if (!isClinicallyComplete) {
            throw new BadRequestException("Chỉ có thể hẹn kiểm tra định kỳ sau khi hoàn thành tất cả buổi điều trị");
        }

        // Tính ngày dự kiến = ngày hôm nay + số tháng follow-up
        LocalDate suggestedDate = LocalDate.now().plusMonths(request.getFollowUpIntervalMonths());

        // Sinh booking_code
        String dateStr = java.time.format.DateTimeFormatter.ofPattern("yyyyMMdd").format(LocalDate.now());
        String prefix = "AND-" + dateStr + "-";
        long count = bookingRepository.countByBookingCodePrefix(prefix);
        String bookingCode = prefix + String.format("%03d", count + 1);

        // Tạo booking FOLLOW_UP không gắn slot — bệnh nhân sẽ chọn lịch sau
        Booking followUp = Booking.builder()
                .bookingId(UUID.randomUUID().toString())
                .patientProfile(plan.getPatientProfile())
                .bookingCode(bookingCode)
                .bookingType(BookingType.FOLLOW_UP.ordinal())
                .bookingStatus(0) // PENDING
                .paymentStatus(0)
                .suggestedDate(suggestedDate)
                .sourceTreatmentPlan(plan)
                .bookedAt(java.time.LocalDateTime.now())
                .build();
        bookingRepository.save(followUp);

        // Lưu follow_up_notes vào session cuối của plan
        if (request.getFollowUpNotes() != null && !request.getFollowUpNotes().isBlank()) {
            treatmentSessionRepository
                    .findByTreatmentPlanTreatmentPlanIdOrderBySessionOrderAsc(planId)
                    .stream()
                    .reduce((first, second) -> second) // lấy session cuối
                    .ifPresent(lastSession -> {
                        lastSession.setFollowUpNotes(request.getFollowUpNotes());
                        treatmentSessionRepository.save(lastSession);
                    });
        }

        // Gửi notification cho bệnh nhân
        PatientProfile profile = plan.getPatientProfile();
        if (profile.getAccount() != null) {
            Notification notif = Notification.builder()
                    .notificationId(UUID.randomUUID().toString())
                    .account(profile.getAccount())
                    .title("Lịch kiểm tra định kỳ")
                    .content("Bác sĩ đã hẹn kiểm tra định kỳ sau " + request.getFollowUpIntervalMonths() +
                            " tháng. Vui lòng chọn giờ khám phù hợp.")
                    .notificationType(4)
                    .referenceId(followUp.getBookingId())
                    .read(false)
                    .build();
            notificationRepository.save(notif);
            notificationSsePublisher.publish(profile.getAccount().getAccountId());
        }

        return followUp.getBookingId();
    }

    // Upsert preference: tăng booking_count nếu đã tồn tại, insert mới nếu chưa có
    private void upsertPatientPreference(PatientProfile profile, DoctorSchedule schedule) {
        int dayOfWeek = schedule.getWorkDate().getDayOfWeek().getValue() % 7; // 0=CN, 1=T2...6=T7
        int hour = schedule.getStartTime().getHour();

        patientBookingPreferenceRepository
                .findByPatientProfile_PatientProfileIdAndPreferredDayOfWeekAndPreferredHour(
                        profile.getPatientProfileId(), dayOfWeek, hour)
                .ifPresentOrElse(
                        pref -> {
                            pref.setBookingCount(pref.getBookingCount() + 1);
                            patientBookingPreferenceRepository.save(pref);
                        },
                        () -> {
                            PatientBookingPreference newPref = PatientBookingPreference.builder()
                                    .id(UUID.randomUUID().toString())
                                    .patientProfile(profile)
                                    .preferredDayOfWeek(dayOfWeek)
                                    .preferredHour(hour)
                                    .bookingCount(1)
                                    .build();
                            patientBookingPreferenceRepository.save(newPref);
                        }
                );
    }

    private TreatmentPlan findPlanAndAuthorize(String planId, String doctorAccountId) {
        Account doctorAccount = accountRepository.findById(doctorAccountId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản bác sĩ"));
        Staff doctor = doctorAccount.getStaff();
        if (doctor == null) throw new AccessDeniedException("Tài khoản này không phải bác sĩ");

        TreatmentPlan plan = treatmentPlanRepository.findByIdWithDetails(planId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy kế hoạch điều trị"));

        if (!plan.getDoctor().getStaffId().equals(doctor.getStaffId())) {
            throw new AccessDeniedException("Bạn không có quyền truy cập kế hoạch điều trị này");
        }
        return plan;
    }

    // Map TreatmentPlan entity sang TreatmentPlanResponse
    private TreatmentPlanResponse buildPlanResponse(TreatmentPlan plan,
                                                    List<TreatmentSession> sessions,
                                                    List<PaymentSchedule> schedules) {
        return TreatmentPlanResponse.builder()
                .treatmentPlanId(plan.getTreatmentPlanId())
                .patientProfileId(plan.getPatientProfile().getPatientProfileId())
                .patientName(plan.getPatientProfile().getPatient().getFullName())
                .doctorStaffId(plan.getDoctor().getStaffId())
                .doctorName(plan.getDoctor().getFullName())
                .planType(plan.getPlanType())
                .planTitle(plan.getPlanTitle())
                .description(plan.getDescription())
                .startDate(plan.getStartDate())
                .endDate(plan.getEndDate())
                .status(plan.getStatus())
                .totalAmount(plan.getTotalAmount())
                .initialDeposit(plan.getInitialDeposit())
                .monthlyPayment(plan.getMonthlyPayment())
                .amountPaid(plan.getAmountPaid())
                .durationMonths(plan.getDurationMonths())
                .nextBookingDate(plan.getNextBookingDate())
                .totalSessions(plan.getTotalSessions())
                .completedSessions(plan.getCompletedSessions())
                .notes(plan.getNotes())
                .isClinicallyComplete(plan.getTotalSessions() != null
                        && plan.getCompletedSessions() != null
                        && plan.getCompletedSessions() >= plan.getTotalSessions())
                .createdAt(plan.getCreatedAt())
                .updatedAt(plan.getUpdatedAt())
                .sessions(sessions.stream().map(this::buildSessionResponse).collect(Collectors.toList()))
                .paymentSchedules(schedules.stream().map(this::buildScheduleResponse).collect(Collectors.toList()))
                .build();
    }

    // Map TreatmentSession entity sang TreatmentSessionResponse
    private TreatmentSessionResponse buildSessionResponse(TreatmentSession session) {
        return TreatmentSessionResponse.builder()
                .treatmentSessionId(session.getTreatmentSessionId())
                .treatmentPlanId(session.getTreatmentPlan().getTreatmentPlanId())
                .bookingId(session.getBooking() != null ? session.getBooking().getBookingId() : null)
                .sessionLabel(session.getSessionLabel())
                .sessionFee(session.getSessionFee())
                .sessionOrder(session.getSessionOrder())
                .plannedDate(session.getPlannedDate())
                .status(session.getStatus())
                .notes(session.getNotes())
                .plannedDescription(session.getPlannedDescription())
                .actualNotes(session.getActualNotes())
                .nextSessionIntervalDays(session.getNextSessionIntervalDays())
                .scheduledBookingId(session.getScheduledBooking() != null
                        ? session.getScheduledBooking().getBookingId() : null)
                .followUpNotes(session.getFollowUpNotes())
                .createdAt(session.getCreatedAt())
                .updatedAt(session.getUpdatedAt())
                .build();
    }

    // Map PaymentSchedule entity sang PaymentScheduleResponse
    private PaymentScheduleResponse buildScheduleResponse(PaymentSchedule ps) {
        return PaymentScheduleResponse.builder()
                .paymentScheduleId(ps.getPaymentScheduleId())
                .treatmentPlanId(ps.getTreatmentPlan().getTreatmentPlanId())
                .dueDate(ps.getDueDate())
                .amount(ps.getAmount())
                .sessionLabel(ps.getSessionLabel())
                .status(ps.getStatus())
                .paidAt(ps.getPaidAt())
                .createdAt(ps.getCreatedAt())
                .updatedAt(ps.getUpdatedAt())
                .build();
    }
}

