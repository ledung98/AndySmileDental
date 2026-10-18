package com.andysmiledental.api.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "record_entry_single")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class RecordEntrySingle {

    @Id
    @Column(name = "record_entry_id", length = 36)
    private String recordEntryId;

    @OneToOne(fetch = FetchType.LAZY)
    @MapsId
    @JoinColumn(name = "record_entry_id")
    private RecordEntry recordEntry;

    @Column(name = "procedure_code", length = 50)
    private String procedureCode;

    @Column(name = "procedure_detail", columnDefinition = "TEXT")
    private String procedureDetail;
}
