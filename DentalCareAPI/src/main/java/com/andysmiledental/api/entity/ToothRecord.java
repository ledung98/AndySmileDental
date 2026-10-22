package com.andysmiledental.api.entity;

import com.andysmiledental.api.constant.ToothCondition;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "tooth_record")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class ToothRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /* medical_record_id trong DB */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medical_record_id", nullable = false)
    private MedicalRecord medicalRecord;

    /* Số răng theo chuẩn FDI (ví dụ: 11, 21, 36, 48) */
    @Column(name = "tooth_number", nullable = false)
    private Short toothNumber;

    /* Tình trạng răng, lưu dạng string vào DB để dễ đọc */
    @Enumerated(EnumType.STRING)
    @Column(name = "condition", length = 50, nullable = false)
    private ToothCondition condition;

    /* Ghi chú của bác sĩ cho răng đó */
    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    /* Thời điểm ghi nhận, tự set khi lưu */
    @Column(name = "recorded_at", nullable = false)
    private LocalDateTime recordedAt;

    /* Gán giờ hiện tại trước khi persist nếu chưa có */
    @PrePersist
    private void prePersist() {
        if (recordedAt == null) {
            recordedAt = LocalDateTime.now();
        }
    }
}
