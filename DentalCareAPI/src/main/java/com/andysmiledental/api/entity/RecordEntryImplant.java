package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;

@Entity
@Table(name = "record_entry_implant")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class RecordEntryImplant {

    @Id
    @Column(name = "record_entry_id", length = 36)
    private String recordEntryId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "record_entry_id")
    private RecordEntry recordEntry;

    @Column(name = "implant_brand", length = 100)
    private String implantBrand;

    @Column(name = "implant_size", length = 50)
    private String implantSize;

    @Column(name = "torque_ncm", precision = 5, scale = 2)
    private BigDecimal torqueNcm;

    @Column(name = "bone_graft_used", nullable = false)
    private boolean boneGraftUsed;

    // 0=EXTRACTION 1=IMPLANT_PLACEMENT 2=HEALING 3=CROWN
    @Column(name = "stage")
    private Integer stage;
}

