package com.andysmiledental.api.service.interfaces.doctor;

import com.andysmiledental.api.dto.request.doctor.ToothRecordRequest;
import com.andysmiledental.api.dto.response.doctor.DentalChartResponse;
import com.andysmiledental.api.dto.response.doctor.ToothRecordResponse;

import java.util.List;
import java.util.Map;

public interface IToothRecordService {

    /* Lưu toàn bộ sơ đồ răng của 1 buổi khám (xóa cũ, insert lại) */
    DentalChartResponse saveChart(String medicalRecordId, ToothRecordRequest request);

    /* Lấy sơ đồ răng của 1 buổi khám */
    DentalChartResponse getChartByMedicalRecord(String medicalRecordId);

    /* Lịch sử tình trạng từng răng qua nhiều buổi khám của 1 bệnh nhân */
    Map<Short, List<ToothRecordResponse>> getHistoryByPatient(String patientProfileId);
}
