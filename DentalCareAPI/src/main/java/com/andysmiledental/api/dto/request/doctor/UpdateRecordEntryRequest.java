package com.andysmiledental.api.dto.request.doctor;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
public class UpdateRecordEntryRequest {

    // ── Fields chung

    private String chiefComplaint;
    private String examinationNote;
    private String treatmentNote;
    private String usedMaterials;
    private LocalDate reExaminationDate;

    // ── Fields SINGLE

    private String procedureCode;
    private String procedureDetail;

    // ── Fields BRACES

    private String bracketType;
    private String archWireSize;
    private String adjustmentNote;

    @DecimalMin(value = "0.0", message = "overjetMm không được âm")
    private BigDecimal overjetMm;

    @DecimalMin(value = "0.0", message = "overbiteMm không được âm")
    private BigDecimal overbiteMm;

    // ── Fields IMPLANT

    private String implantBrand;
    private String implantSize;

    @DecimalMin(value = "0.0", message = "torqueNcm không được âm")
    private BigDecimal torqueNcm;

    private Boolean boneGraftUsed;

    // stage: 0=EXTRACTION 1=IMPLANT_PLACEMENT 2=HEALING 3=CROWN
    @Min(value = 0, message = "stage không hợp lệ")
    private Integer stage;
}

