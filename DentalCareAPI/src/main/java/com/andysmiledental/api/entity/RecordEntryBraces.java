package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;

@Entity
@Table(name = "record_entry_braces")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class RecordEntryBraces {

    @Id
    @Column(name = "record_entry_id", length = 36)
    private String recordEntryId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "record_entry_id")
    private RecordEntry recordEntry;

    @Column(name = "bracket_type", length = 100)
    private String bracketType;

    @Column(name = "arch_wire_size", length = 50)
    private String archWireSize;

    @Column(name = "adjustment_note", columnDefinition = "TEXT")
    private String adjustmentNote;

    @Column(name = "overjet_mm", precision = 5, scale = 2)
    private BigDecimal overjetMm;

    @Column(name = "overbite_mm", precision = 5, scale = 2)
    private BigDecimal overbiteMm;
}

