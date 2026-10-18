package com.andysmiledental.api.service.impl.patient;

import com.andysmiledental.api.constant.BookingStatus;
import com.andysmiledental.api.dto.request.patient.CreateRatingRequest;
import com.andysmiledental.api.dto.response.patient.RatingResponse;
import com.andysmiledental.api.entity.*;
import com.andysmiledental.api.exception.BadRequestException;
import com.andysmiledental.api.exception.ConflictException;
import com.andysmiledental.api.exception.NotFoundException;
import com.andysmiledental.api.repository.*;
import com.andysmiledental.api.service.interfaces.patient.IRatingService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RatingServiceImpl implements IRatingService {

    private final BookingRepository bookingRepository;
    private final RatingRepository ratingRepository;
    private final AccountRepository accountRepository;
    private final NotificationRepository notificationRepository;
    private final RoleRepository roleRepository;

    // Tạo rating cho booking đã DONE
    // - Kiểm tra booking tồn tại và thuộc account đang đăng nhập
    // - Kiểm tra booking.status == DONE
    // - Kiểm tra chưa có rating (mỗi booking chỉ rating 1 lần)
    // - Lưu rating
    // - Nếu ratingScore <= 2: gửi notification đến tất cả Admin
    @Override
    @Transactional
    public RatingResponse createRating(CreateRatingRequest request, String accountId) {

        // Tìm booking theo id
        Booking booking = bookingRepository.findById(request.getBookingId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy booking"));

        // Kiểm tra booking thuộc về account đang đăng nhập
        String ownerAccountId = booking.getPatientProfile().getAccount() != null
                ? booking.getPatientProfile().getAccount().getAccountId()
                : null;
        if (!accountId.equals(ownerAccountId)) {
            throw new BadRequestException("Bạn không có quyền rating booking này");
        }

        // Chỉ được rating khi booking đã DONE
        if (booking.getBookingStatus() != BookingStatus.DONE.ordinal()) {
            throw new BadRequestException("Chỉ được rating sau khi buổi khám hoàn thành");
        }

        // Mỗi booking chỉ được rating 1 lần
        if (ratingRepository.existsByBookingBookingId(request.getBookingId())) {
            throw new ConflictException("Booking này đã được rating");
        }

        // Lấy thông tin bác sĩ từ doctor_schedule của booking
        if (booking.getDoctorSchedule() == null || booking.getDoctorSchedule().getDoctor() == null) {
            throw new BadRequestException("Booking này không có thông tin bác sĩ để rating");
        }
        Staff doctor = booking.getDoctorSchedule().getDoctor();

        // Tạo và lưu rating
        Rating rating = Rating.builder()
                .ratingId(UUID.randomUUID().toString())
                .booking(booking)
                .doctor(doctor)
                .patientProfile(booking.getPatientProfile())
                .ratingScore(request.getRatingScore())
                .comment(request.getComment())
                .build();
        ratingRepository.save(rating);

        // Nếu điểm từ 1-2 sao: gửi notification cảnh báo đến tất cả Admin
        if (request.getRatingScore() <= 2) {
            guiNotificationRatingThapChoAdmin(rating, booking, doctor);
        }

        return RatingResponse.from(rating);
    }

    // Gửi notification cảnh báo rating thấp (1-2 sao) đến tất cả tài khoản Admin
    private void guiNotificationRatingThapChoAdmin(Rating rating, Booking booking, Staff doctor) {
        // Lấy tên bệnh nhân từ patientProfile
        String tenBenhNhan = booking.getPatientProfile().getPatient() != null
                ? booking.getPatientProfile().getPatient().getFullName()
                : "Bệnh nhân";

        String tieuDe = "Cảnh báo: Rating thấp từ bệnh nhân";
        String noiDung = String.format(
                "Bệnh nhân %s đã đánh giá %d sao cho bác sĩ %s. Booking: %s",
                tenBenhNhan,
                rating.getRatingScore(),
                doctor.getFullName(),
                booking.getBookingCode()
        );

        // Lấy tất cả account có role ADMIN và gửi notification cho từng người
        List<Account> adminAccounts = accountRepository.findAdminAccounts();
        for (Account admin : adminAccounts) {
            Notification notification = Notification.builder()
                    .notificationId(UUID.randomUUID().toString())
                    .account(admin)
                    .title(tieuDe)
                    .content(noiDung)
                    .notificationType(3) // 3=RATING
                    .referenceId(booking.getBookingId())
                    .read(false)
                    .build();
            notificationRepository.save(notification);
        }
    }
}

