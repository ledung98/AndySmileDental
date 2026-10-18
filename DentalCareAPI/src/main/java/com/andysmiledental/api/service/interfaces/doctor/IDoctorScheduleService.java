package com.andysmiledental.api.service.interfaces.doctor;

import com.andysmiledental.api.dto.request.schedule.CreateBatchDoctorScheduleRequest;
import com.andysmiledental.api.dto.request.schedule.CreateDoctorScheduleRequest;
import com.andysmiledental.api.dto.request.schedule.UpdateDoctorScheduleRequest;
import com.andysmiledental.api.dto.response.doctor.BatchScheduleResult;
import com.andysmiledental.api.dto.response.doctor.DoctorScheduleResponse;
import java.util.List;

public interface IDoctorScheduleService {
    // Bác sĩ tạo slot lịch mới
    DoctorScheduleResponse createSchedule(CreateDoctorScheduleRequest request, String accountId);

    // Bác sĩ sửa slot lịch
    DoctorScheduleResponse updateSchedule(String scheduleId, UpdateDoctorScheduleRequest request, String accountId);

    // Bác sĩ xoá slot lịch nếu chưa có booking active
    void deleteSchedule(String scheduleId, String accountId);

    // Bác sĩ khoá slot
    DoctorScheduleResponse lockSchedule(String scheduleId, String accountId);

    // Bác sĩ xem lịch theo tháng
    List<DoctorScheduleResponse> getMyScheduleByMonth(int year, int month, String accountId);

    // Bác sĩ tạo nhiều slot cho nhiều ngày cùng lúc
    BatchScheduleResult createBatchSchedule(CreateBatchDoctorScheduleRequest request, String accountId);
}
