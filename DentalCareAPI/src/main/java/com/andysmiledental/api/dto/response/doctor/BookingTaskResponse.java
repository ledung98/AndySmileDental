package com.andysmiledental.api.dto.response.doctor;

import com.andysmiledental.api.constant.InvoiceCollectionFlow;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BookingTaskResponse {

    // ── Booking info
    private String bookingId;
    private String bookingCode;

    // 0=PENDING 1=CONFIRMED 2=CHECKED_IN 3=IN_PROGRESS 4=DONE 5=CANCELLED 6=NO_SHOW
    private Integer bookingStatus;

    // 0=CONSULTATION 1=FIRST_TREATMENT 2=FOLLOW_UP
    private Integer bookingType;

    private LocalDateTime bookedAt;
    private LocalDateTime checkedInAt;
    private Integer queueNumber;

    // ── Payment
    // 0=UNPAID 1=PAID
    private Integer paymentStatus;

    // 0=OFFLINE 1=VNPAY
    private Integer paymentMethod;
    private InvoiceCollectionFlow collectionFlow;
    private LocalDateTime clinicalCompletedAt;

    // ── Schedule info
    private LocalDate scheduledDate;
    private LocalTime startTime;
    private LocalTime endTime;
    private String serviceName;
    private String roomName;
    private String doctorName;

    // ── Patient info
    private String patientId;
    private String patientCode;
    private String patientName;
    private String patientPhone;

    // Hiển thị nổi bật màu cam khi bác sĩ tiếp nhận (B18)
    private String allergyNote;
}

