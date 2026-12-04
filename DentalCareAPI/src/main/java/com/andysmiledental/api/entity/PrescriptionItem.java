package com.andysmiledental.api.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.UUID;

@Entity
@Table(name = "prescription_item")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class PrescriptionItem {

    @Id
    @Column(name = "prescription_item_id", length = 36)
    private String prescriptionItemId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "prescription_id", nullable = false)
    private Prescription prescription;

    @Column(name = "medicine_name", nullable = false, length = 255)
    private String medicineName;

    @Column(name = "dosage", nullable = false, length = 100)
    private String dosage;

    @Column(name = "morning", nullable = false)
    private boolean morning;

    @Column(name = "noon", nullable = false)
    private boolean noon;

    @Column(name = "afternoon", nullable = false)
    private boolean afternoon;

    @Column(name = "evening", nullable = false)
    private boolean evening;

    @Column(name = "days")
    private Integer days;

    @Column(name = "quantity", length = 50)
    private String quantity;

    @Column(name = "note", length = 255)
    private String note;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    // Mỗi dòng thuốc có UUID riêng để thay danh sách thuốc an toàn.
    @PrePersist
    public void prePersist() {
        if (prescriptionItemId == null) prescriptionItemId = UUID.randomUUID().toString();
    }
}
