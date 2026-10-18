package com.andysmiledental.api.dto.response.doctor;

import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter
@Builder
public class RecordEntryResponse {

    // ── Fields chung
    private String recordEntryId;
    private Integer entryOrder;
    private LocalDate visitDate;
    private String chiefComplaint;
    private String examinationNote;
    private String treatmentNote;
    private String usedMaterials;
    private LocalDate reExaminationDate;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // ── Fields SINGLE (null nếu không phải SINGLE)
    private String procedureCode;
    private String procedureDetail;

    // ── Fields BRACES (null nếu không phải BRACES)
    private String bracketType;
    private String archWireSize;
    private String adjustmentNote;
    private BigDecimal overjetMm;
    private BigDecimal overbiteMm;

    // ── Fields IMPLANT (null nếu không phải IMPLANT)
    private String implantBrand;
    private String implantSize;
    private BigDecimal torqueNcm;
    private Boolean boneGraftUsed;
    private Integer stage;
}

