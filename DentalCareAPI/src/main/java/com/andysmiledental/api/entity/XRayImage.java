package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "xray_image")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class XRayImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /* medical_record_id trong DB */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medical_record_id", nullable = false)
    private MedicalRecord medicalRecord;

    /* Đường dẫn tương đối file ảnh trên server, ví dụ: xray/abc123/img.jpg */
    @Column(name = "image_path", length = 500, nullable = false)
    private String imagePath;

    /* Ghi chú ngắn do bác sĩ nhập khi upload */
    @Column(name = "caption", length = 255)
    private String caption;

    @CreationTimestamp
    @Column(name = "uploaded_at", nullable = false, updatable = false)
    private LocalDateTime uploadedAt;
}
