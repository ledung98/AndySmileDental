"""05. Bệnh nhân đặt lịch, hủy lịch và các ràng buộc giữ chỗ (TASK-001, 003).

Mục đích: đặt lịch thành công sinh mã AND-; ca hết chỗ trả 409; mỗi hồ sơ chỉ có một lịch đang hoạt động;
response chi tiết có giờ kết thúc đúng của ca; chỉ chủ lịch được hủy, hủy xong trả lại chỗ.

Precondition: Backend đang chạy, bác sĩ A, Admin, bệnh nhân A và B còn hoạt động.
Dữ liệu tạo ra: hai ca khám ngày tương lai ngẫu nhiên, hai hồ sơ người thân, các booking đã hủy.
"""

import os
import sys
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402


def remaining(patient, schedule, staff_id):
    """Số chỗ còn lại của ca theo màn hình đặt lịch của bệnh nhân, None nếu không thấy ca."""
    slots = ac.require(ac.send(patient, "GET", "/patient/booking/slots", params={
        "serviceId": config.SERVICE_ID, "workDate": schedule["workDate"], "doctorStaffId": staff_id,
    }), "Xem ca trống") or []
    for slot in slots:
        if slot.get("doctorScheduleId") == schedule["doctorScheduleId"]:
            return slot.get("remainingSlots")
    return None


def cancel(patient, booking_id, reason):
    """Bệnh nhân hủy lịch."""
    return ac.send(patient, "PATCH", f"/patient/bookings/{booking_id}/cancel", json={"cancelReason": reason})


def body(r):
    """Các testcase đặt lịch."""
    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    patient_a = ac.login(config.PATIENT_A)
    patient_b = ac.login(config.PATIENT_B)
    staff_id = doctor.account_info.get("staffId")
    work_date = ac.future_date()

    single = ac.approved_slot(doctor, admin, work_date, max_slots=1)
    double = ac.approved_slot(doctor, admin, work_date, max_slots=2)
    r.info(f"Ca 1 chỗ: {single['doctorScheduleId']} {single['startTime']}-{single['endTime']} ngày {work_date}")
    r.info(f"Ca 2 chỗ: {double['doctorScheduleId']}")
    profile_a = ac.new_relative_profile(patient_a, "DAT_LICH_A")
    profile_b = ac.new_relative_profile(patient_b, "DAT_LICH_B")

    r.section("Đặt lịch thành công")
    response = ac.patient_book(patient_a, profile_a["patientProfileId"], single)
    r.expect_status("Bệnh nhân A đặt ca 1 chỗ", response, 201)
    booking = ac.data(response) or {}
    booking_id = booking.get("bookingId")
    r.info(f"bookingId={booking_id}, bookingCode={booking.get('bookingCode')}")
    r.expect_equal("Trạng thái sau khi đặt là BOOKED", booking.get("bookingStatus"), config.BOOKING_STATUS["BOOKED"])
    r.case("Mã lịch hẹn có dạng AND-yyyyMMdd-xxxx", str(booking.get("bookingCode", "")).startswith("AND-"),
           str(booking.get("bookingCode")))
    left = remaining(patient_a, single, staff_id)
    r.case("Ca 1 chỗ hết chỗ trống sau khi đặt", left in (None, 0), f"remainingSlots={left}")

    r.section("Giờ kết thúc trong chi tiết lịch (TASK-003)")
    detail = ac.require(ac.send(admin, "GET", f"/admin/bookings/{booking_id}"), "Admin xem chi tiết booking")
    r.expect_equal("endTime của booking bằng giờ kết thúc ca", str(detail.get("endTime"))[:5], str(single["endTime"])[:5])
    r.expect_equal("startTime của booking bằng giờ bắt đầu ca", str(detail.get("startTime"))[:5], str(single["startTime"])[:5])

    r.section("Ràng buộc giữ chỗ (TASK-001)")
    r.expect_status("Bệnh nhân B đặt ca đã đầy bị từ chối",
                    ac.patient_book(patient_b, profile_b["patientProfileId"], single), 409)
    r.expect_status("Cùng hồ sơ A đặt thêm lịch khi đang có lịch hoạt động bị từ chối",
                    ac.patient_book(patient_a, profile_a["patientProfileId"], double), 409)
    r.expect_status("Bệnh nhân B dùng hồ sơ của A để đặt lịch bị chặn",
                    ac.patient_book(patient_b, profile_a["patientProfileId"], double), 403)
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    r.expect_status("Xem ca của ngày đã qua bị từ chối", ac.send(patient_a, "GET", "/patient/booking/slots", params={
        "serviceId": config.SERVICE_ID, "workDate": yesterday}), 400)

    r.section("Hủy lịch")
    r.expect_status("Bệnh nhân B hủy lịch của A bị chặn", cancel(patient_b, booking_id, "Thử hủy hộ"), 403)
    r.expect_status("Hủy không ghi lý do bị chặn", cancel(patient_a, booking_id, ""), 400)
    cancelled = cancel(patient_a, booking_id, "Kiểm thử tự động: bận việc")
    if r.expect_status("Chủ lịch hủy có lý do", cancelled, 200):
        after = ac.require(ac.send(admin, "GET", f"/admin/bookings/{booking_id}"), "Đọc lại booking sau hủy")
        r.expect_equal("Trạng thái sau khi hủy là CANCELLED", after.get("bookingStatus"),
                       config.BOOKING_STATUS["CANCELLED"])
    r.expect_equal("Ca 1 chỗ được trả lại 1 chỗ trống", remaining(patient_a, single, staff_id), 1)
    r.expect_status("Hủy lần hai bị từ chối", cancel(patient_a, booking_id, "Hủy lại"), 400)

    r.section("Đặt lại sau khi hủy")
    again = ac.patient_book(patient_a, profile_a["patientProfileId"], double)
    r.expect_status("Hồ sơ A đặt được lịch mới sau khi lịch cũ đã hủy", again, 201)
    again_id = (ac.data(again) or {}).get("bookingId")
    if again_id:
        cancel(patient_a, again_id, "Dọn dữ liệu kiểm thử")

    r.info(f"SELECT booking_id, booking_code, booking_status, cancel_reason FROM booking "
           f"WHERE booking_id IN ('{booking_id}', '{again_id}');")
    r.info(f"SELECT doctor_schedule_id, max_slots, current_slots, status FROM doctor_schedule "
           f"WHERE doctor_schedule_id = '{single['doctorScheduleId']}';")


if __name__ == "__main__":
    ac.run(ac.Reporter("05_DAT_LICH", "05. ĐẶT LỊCH VÀ HỦY LỊCH"), body)
