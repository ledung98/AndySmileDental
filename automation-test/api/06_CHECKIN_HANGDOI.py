"""06. Check-in, hàng đợi, walk-in, ưu tiên và chuyển bác sĩ.

Mục đích: lễ tân check-in đúng ngày; gửi lại cùng Idempotency-Key không tạo trùng; check-in lần hai bị chặn;
hàng đợi cấp số tăng dần cho từng bác sĩ; walk-in tự vào hàng đợi; ưu tiên và chuyển bác sĩ hoạt động.

Precondition: Backend đang chạy, bác sĩ A và B có khoa, phòng hoạt động, dịch vụ SERVICE_ID.
Dữ liệu tạo ra: ca khám hôm nay của bác sĩ A và B, một ca tương lai, hai hồ sơ người thân,
một bệnh nhân walk-in. Cuối script các booking hôm nay được cho rời hàng đợi để không treo trên màn hình lễ tân.
"""

import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

TODAY = date.today().isoformat()


def queue_entries(receptionist, doctor_staff_id):
    """Danh sách QueueEntry hôm nay của một bác sĩ theo màn hình lễ tân."""
    result = ac.require(ac.send(receptionist, "GET", "/receptionist/queue",
                                params={"date": TODAY, "doctorStaffId": doctor_staff_id}), "Xem hàng đợi")
    return (result or {}).get("entries") or []


def find_entry(entries, booking_id):
    """Tìm QueueEntry theo bookingId."""
    return next((entry for entry in entries if entry.get("bookingId") == booking_id), None)


def leave_queue(receptionist, booking_id):
    """Cho bệnh nhân rời hàng đợi để dọn dữ liệu hôm nay."""
    return ac.send(receptionist, "POST", f"/receptionist/bookings/{booking_id}/cancel-after-check-in",
                   json={"reason": "Dọn dữ liệu kiểm thử tự động"}, headers={"Idempotency-Key": ac.new_key()})


def body(r):
    """Các testcase check-in và hàng đợi."""
    doctor = ac.login(config.DOCTOR_A)
    doctor_b = ac.login(config.DOCTOR_B)
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)
    patient_a = ac.login(config.PATIENT_A)
    patient_b = ac.login(config.PATIENT_B)
    staff_id = doctor.account_info.get("staffId")
    checked_in = []

    today_slot = ac.approved_slot(doctor, admin, TODAY, max_slots=2)
    r.info(f"Ca hôm nay: {today_slot['doctorScheduleId']} {today_slot['startTime']}-{today_slot['endTime']}")
    profile_a = ac.new_relative_profile(patient_a, "CHECKIN_A")
    profile_b = ac.new_relative_profile(patient_b, "CHECKIN_B")
    booking_1 = ac.require(ac.patient_book(patient_a, profile_a["patientProfileId"], today_slot), "Đặt lịch 1", 201)
    booking_2 = ac.require(ac.patient_book(patient_b, profile_b["patientProfileId"], today_slot), "Đặt lịch 2", 201)
    r.info(f"Booking 1: {booking_1['bookingCode']} | {booking_1['bookingId']}")
    r.info(f"Booking 2: {booking_2['bookingCode']} | {booking_2['bookingId']}")

    try:
        r.section("Check-in và Idempotency-Key")
        key = ac.new_key()
        r.info(f"Idempotency-Key check-in booking 1: {key}")
        first = ac.check_in(receptionist, booking_1["bookingId"], key)
        if r.expect_status("Check-in booking 1", first, 200):
            checked_in.append(booking_1["bookingId"])
            r.expect_equal("Trạng thái sau check-in là CHECKED_IN", ac.data(first).get("bookingStatus"),
                           config.BOOKING_STATUS["CHECKED_IN"])
        replay = ac.check_in(receptionist, booking_1["bookingId"], key)
        r.expect_status("Gửi lại cùng Idempotency-Key vẫn thành công", replay, 200)
        r.expect_status("Check-in lần hai bằng key mới bị chặn",
                        ac.check_in(receptionist, booking_1["bookingId"]), (400, 409))
        r.expect_status("Bác sĩ không được tự check-in", ac.check_in(doctor, booking_2["bookingId"]), 403)

        future_slot = ac.approved_slot(doctor, admin, ac.future_date(), max_slots=1)
        future_profile = ac.new_relative_profile(patient_a, "CHECKIN_TUONG_LAI")
        future_booking = ac.require(ac.patient_book(patient_a, future_profile["patientProfileId"], future_slot),
                                    "Đặt lịch tương lai", 201)
        r.expect_status("Check-in lịch của ngày khác bị chặn",
                        ac.check_in(receptionist, future_booking["bookingId"]), (400, 409))
        ac.send(patient_a, "PATCH", f"/patient/bookings/{future_booking['bookingId']}/cancel",
                json={"cancelReason": "Dọn dữ liệu kiểm thử"})

        r.section("Hàng đợi")
        if r.expect_status("Check-in booking 2", ac.check_in(receptionist, booking_2["bookingId"]), 200):
            checked_in.append(booking_2["bookingId"])
        entries = queue_entries(receptionist, staff_id)
        entry_1 = find_entry(entries, booking_1["bookingId"])
        entry_2 = find_entry(entries, booking_2["bookingId"])
        r.case("Cả hai booking có trong hàng đợi của bác sĩ A", bool(entry_1 and entry_2))
        if entry_1 and entry_2:
            r.case("Số thứ tự cấp tăng dần theo thời điểm check-in",
                   entry_2.get("queueNumber", 0) > entry_1.get("queueNumber", 0),
                   f"{entry_1.get('queueNumber')} rồi {entry_2.get('queueNumber')}")
            r.known("Đánh dấu đến trễ theo BR-007",
                    f"late={entry_1.get('late')}; QueueCommandService luôn gán late=false, chưa cài đặt")
            doctor_queue = ac.require(ac.send(doctor, "GET", "/doctor/queue", params={"date": TODAY}), "Hàng đợi bác sĩ")
            r.case("Bác sĩ A thấy bệnh nhân trong hàng đợi của mình",
                   find_entry((doctor_queue or {}).get("entries") or [], booking_1["bookingId"]) is not None)

            r.section("Ưu tiên")
            priority = ac.send(receptionist, "PATCH", f"/receptionist/queue/{entry_2['queueEntryId']}/priority",
                               json={"priority": True, "reason": "Người cao tuổi"},
                               headers={"Idempotency-Key": ac.new_key()})
            r.expect_status("Lễ tân đặt ưu tiên cho booking 2", priority, 200)
            entry_2 = find_entry(queue_entries(receptionist, staff_id), booking_2["bookingId"]) or {}
            r.expect_equal("QueueEntry booking 2 mang cờ ưu tiên", entry_2.get("priority"), True)

        r.section("Walk-in")
        walk_patient = ac.create_walkin_patient(receptionist, "WALKIN")
        walk_slot = ac.approved_slot(doctor, admin, TODAY, max_slots=1)
        walk_key = ac.new_key()
        payload = {"patientProfileId": walk_patient["patientProfileId"],
                   "doctorScheduleId": walk_slot["doctorScheduleId"], "note": "AUTO_WALKIN"}
        walk = ac.send(receptionist, "POST", "/receptionist/bookings", json=payload,
                       headers={"Idempotency-Key": walk_key})
        r.info(f"Idempotency-Key walk-in: {walk_key}")
        if r.expect_status("Tạo walk-in", walk, 201):
            walk_booking = ac.data(walk)
            checked_in.append(walk_booking["bookingId"])
            r.expect_equal("Walk-in vào thẳng trạng thái CHECKED_IN", walk_booking.get("bookingStatus"),
                           config.BOOKING_STATUS["CHECKED_IN"])
            walk_replay = ac.send(receptionist, "POST", "/receptionist/bookings", json=payload,
                                  headers={"Idempotency-Key": walk_key})
            r.case("Gửi lại cùng key không tạo booking thứ hai",
                   walk_replay.status_code in (200, 201)
                   and (ac.data(walk_replay) or {}).get("bookingId") == walk_booking["bookingId"],
                   f"HTTP {walk_replay.status_code}")

            r.section("Chuyển bác sĩ")
            target = ac.approved_slot(doctor_b, admin, TODAY, max_slots=1)
            path = f"/receptionist/bookings/{walk_booking['bookingId']}/transfer-doctor"
            no_consent = ac.send(receptionist, "POST", path, json={
                "targetScheduleId": target["doctorScheduleId"], "patientConsent": False, "reason": "Thử"},
                headers={"Idempotency-Key": ac.new_key()})
            r.expect_status("Chuyển bác sĩ khi bệnh nhân chưa đồng ý bị chặn", no_consent, 400)
            moved = ac.send(receptionist, "POST", path, json={
                "targetScheduleId": target["doctorScheduleId"], "patientConsent": True,
                "reason": "Bác sĩ A bận ca khẩn"}, headers={"Idempotency-Key": ac.new_key()})
            r.expect_status("Chuyển sang bác sĩ B khi bệnh nhân đồng ý", moved, 200)
            entries_b = queue_entries(receptionist, doctor_b.account_info.get("staffId"))
            r.case("Bệnh nhân walk-in xuất hiện trong hàng đợi bác sĩ B",
                   find_entry(entries_b, walk_booking["bookingId"]) is not None)
    finally:
        for booking_id in checked_in:
            leave_queue(receptionist, booking_id)

    r.info("SELECT booking_id, queue_number, status, priority, late FROM queue_entry "
           f"WHERE booking_id IN ({', '.join(repr(b) for b in checked_in)}) ORDER BY created_at;")


if __name__ == "__main__":
    ac.run(ac.Reporter("06_CHECKIN_HANGDOI", "06. CHECK-IN VÀ HÀNG ĐỢI"), body)
