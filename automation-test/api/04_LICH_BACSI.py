"""04. Bác sĩ đăng ký ca khám, Admin duyệt hoặc từ chối.

Mục đích: ca bác sĩ mới tạo ở trạng thái chờ duyệt; bệnh nhân chỉ thấy và đặt được ca đã duyệt;
không cho tạo ca trùng giờ hoặc giờ kết thúc trước giờ bắt đầu; từ chối phải có lý do.

Precondition: Backend đang chạy, bác sĩ A có khoa, phòng hoạt động và dịch vụ SERVICE_ID.
Dữ liệu tạo ra: hai ca khám ở một ngày tương lai ngẫu nhiên (một duyệt, một từ chối)
và một hồ sơ người thân của bệnh nhân A.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

PENDING = config.CONFIRM_STATUS["PENDING_CONFIRM"]
CONFIRMED = config.CONFIRM_STATUS["CONFIRMED"]
REJECTED = config.CONFIRM_STATUS["REJECTED"]


def visible_slot_ids(patient, work_date, doctor_staff_id):
    """Danh sách ID ca mà bệnh nhân nhìn thấy khi đặt lịch."""
    slots = ac.require(ac.send(patient, "GET", "/patient/booking/slots", params={
        "serviceId": config.SERVICE_ID, "workDate": work_date, "doctorStaffId": doctor_staff_id,
    }), "Bệnh nhân xem ca trống") or []
    return {slot.get("doctorScheduleId") for slot in slots}


def body(r):
    """Các testcase lịch bác sĩ."""
    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    patient = ac.login(config.PATIENT_A)
    staff_id = doctor.account_info.get("staffId")
    work_date = ac.future_date()
    r.info(f"Ngày mở ca: {work_date}, bác sĩ staffId={staff_id}")

    r.section("Bác sĩ đăng ký ca")
    slot = ac.create_free_slot(doctor, work_date, max_slots=2)
    slot_id = slot["doctorScheduleId"]
    r.info(f"Ca 1: {slot_id} {slot.get('startTime')}-{slot.get('endTime')}")
    r.expect_equal("Ca mới tạo ở trạng thái chờ duyệt", slot.get("confirmStatus"), PENDING)

    room = ac.find_room(doctor)
    duplicate = ac.send(doctor, "POST", "/doctor/schedules", json=ac.schedule_payload(
        room, work_date, slot["startTime"], slot["endTime"], 2))
    r.expect_status("Tạo ca trùng giờ với ca đã có bị từ chối", duplicate, 409)
    reversed_time = ac.send(doctor, "POST", "/doctor/schedules", json=ac.schedule_payload(
        room, work_date, "10:00:00", "09:00:00", 2))
    r.expect_status("Giờ kết thúc trước giờ bắt đầu bị từ chối", reversed_time, 400)

    r.section("Trước khi duyệt")
    r.case("Bệnh nhân không thấy ca chưa duyệt",
           slot_id not in visible_slot_ids(patient, work_date, staff_id))
    profile = ac.new_relative_profile(patient, "LICH_CHUA_DUYET")
    r.expect_status("Bệnh nhân không đặt được ca chưa duyệt",
                    ac.patient_book(patient, profile["patientProfileId"], slot), 400)
    pending = ac.require(ac.send(admin, "GET", "/admin/schedules/pending",
                                 params={"workDate": work_date, "size": 100}), "Admin xem ca chờ duyệt")
    pending_list = pending.get("content", []) if isinstance(pending, dict) else (pending or [])
    r.case("Ca mới nằm trong danh sách chờ duyệt của Admin",
           any(item.get("doctorScheduleId") == slot_id for item in pending_list))

    r.section("Admin duyệt")
    approved = ac.require(ac.send(admin, "PATCH", f"/admin/schedules/{slot_id}/approve"), "Admin duyệt")
    r.expect_equal("Sau khi duyệt trạng thái là CONFIRMED", approved.get("confirmStatus"), CONFIRMED)
    r.case("Bệnh nhân thấy ca đã duyệt",
           slot_id in visible_slot_ids(patient, work_date, staff_id))

    r.section("Admin từ chối")
    slot2 = ac.create_free_slot(doctor, work_date, max_slots=1)
    slot2_id = slot2["doctorScheduleId"]
    r.info(f"Ca 2: {slot2_id} {slot2.get('startTime')}-{slot2.get('endTime')}")
    r.expect_status("Từ chối không ghi lý do bị chặn",
                    ac.send(admin, "PATCH", f"/admin/schedules/{slot2_id}/reject", json={"rejectReason": ""}), 400)
    rejected = ac.send(admin, "PATCH", f"/admin/schedules/{slot2_id}/reject",
                       json={"rejectReason": "Kiểm thử tự động: trùng lịch họp"})
    if r.expect_status("Từ chối có lý do", rejected, 200):
        r.expect_equal("Sau khi từ chối trạng thái là REJECTED", ac.data(rejected).get("confirmStatus"), REJECTED)
    r.case("Bệnh nhân không thấy ca bị từ chối",
           slot2_id not in visible_slot_ids(patient, work_date, staff_id))

    r.info(f"SELECT doctor_schedule_id, confirm_status, reject_reason FROM doctor_schedule "
           f"WHERE doctor_schedule_id IN ('{slot_id}', '{slot2_id}');")


if __name__ == "__main__":
    ac.run(ac.Reporter("04_LICH_BACSI", "04. ĐĂNG KÝ VÀ DUYỆT LỊCH BÁC SĨ"), body)
