"""07. Bác sĩ tiếp nhận, lập phiếu khám, sơ đồ răng và hoàn tất ca không thu (TASK-C7).

Mục đích: chỉ bác sĩ phụ trách được tiếp nhận và ghi hồ sơ; chưa có hồ sơ hợp lệ thì không hoàn tất được;
bác sĩ khác không xem hoặc sửa được sơ đồ răng; hoàn tất không thu đưa booking về DONE và gửi lại cùng key an toàn.

Precondition: Backend đang chạy, bác sĩ A và B, Admin, lễ tân còn hoạt động.
Dữ liệu tạo ra: một bệnh nhân walk-in, một ca hôm nay, một booking, phiếu khám và sơ đồ răng.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

CHART = {"teeth": [{"toothNumber": 11, "condition": "CARIES", "notes": "AUTO_TEST"}]}


def body(r):
    """Các testcase màn hình khám."""
    doctor_a = ac.login(config.DOCTOR_A)
    doctor_b = ac.login(config.DOCTOR_B)
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)

    patient = ac.create_walkin_patient(receptionist, "KHAM_BENH")
    schedule = ac.approved_slot(doctor_a, admin)
    booking, _ = ac.create_walkin_booking(receptionist, patient["patientProfileId"],
                                          schedule["doctorScheduleId"], "AUTO_KHAM_BENH")
    booking_id = booking["bookingId"]
    profile_id = patient["patientProfileId"]
    r.info(f"bookingId={booking_id}, patientProfileId={profile_id}")

    r.section("Tiếp nhận bệnh nhân")
    r.expect_status("Bác sĩ B không tiếp nhận được bệnh nhân của bác sĩ A",
                    ac.send(doctor_b, "POST", f"/doctor/bookings/{booking_id}/accept",
                            headers={"Idempotency-Key": ac.new_key()}), (400, 403, 409))
    key = ac.new_key()
    accepted = ac.send(doctor_a, "POST", f"/doctor/bookings/{booking_id}/accept", headers={"Idempotency-Key": key})
    r.info(f"Idempotency-Key tiếp nhận: {key}")
    if r.expect_status("Bác sĩ A tiếp nhận", accepted, 200):
        r.expect_equal("Trạng thái sau tiếp nhận là IN_PROGRESS", ac.data(accepted).get("bookingStatus"),
                       config.BOOKING_STATUS["IN_PROGRESS"])
    r.expect_status("Gửi lại cùng key tiếp nhận vẫn thành công",
                    ac.send(doctor_a, "POST", f"/doctor/bookings/{booking_id}/accept",
                            headers={"Idempotency-Key": key}), 200)

    r.section("Điều kiện hoàn tất ca")
    r.expect_status("Chưa có phiếu khám thì không hoàn tất được",
                    ac.send(doctor_a, "POST", f"/doctor/bookings/{booking_id}/complete-without-charge",
                            json={"reason": "CONSULTATION_ONLY"}, headers={"Idempotency-Key": ac.new_key()}), 400)
    r.expect_status("Bác sĩ B không tạo được phiếu khám cho ca của A",
                    ac.send(doctor_b, "POST", f"/doctor/bookings/{booking_id}/medical-record",
                            json={"initialDiagnosis": "Thử"}), (400, 403))
    record = ac.add_valid_clinical_record(doctor_a, booking_id)
    record_id = record["medicalRecordId"]
    r.case("Bác sĩ A tạo phiếu khám và ghi nội dung khám", bool(record_id), f"medicalRecordId={record_id}")

    r.section("Sơ đồ răng và quyền sở hữu (C7)")
    chart_path = f"/doctor/medical-records/{record_id}/dental-chart"
    r.expect_status("Bác sĩ B lưu sơ đồ răng cho ca của A bị chặn", ac.send(doctor_b, "PUT", chart_path, json=CHART), 403)
    r.expect_status("Bác sĩ A lưu sơ đồ răng", ac.send(doctor_a, "PUT", chart_path, json=CHART), 200)
    chart = ac.send(doctor_a, "GET", chart_path)
    r.expect_status("Bác sĩ A xem sơ đồ răng", chart, 200)
    r.case("Sơ đồ răng có răng 11 vừa lưu", "11" in str(ac.data(chart)))
    r.expect_status("Bác sĩ B xem sơ đồ răng bị chặn", ac.send(doctor_b, "GET", chart_path), 403)
    r.expect_status("Bác sĩ B xem X-quang bị chặn",
                    ac.send(doctor_b, "GET", f"/doctor/medical-records/{record_id}/xray"), 403)
    r.expect_status("Bác sĩ B xem lịch sử răng của bệnh nhân bị chặn",
                    ac.send(doctor_b, "GET", f"/doctor/patients/{profile_id}/dental-history"), 403)
    r.expect_status("Bác sĩ A xem lịch sử răng của bệnh nhân",
                    ac.send(doctor_a, "GET", f"/doctor/patients/{profile_id}/dental-history"), 200)

    r.section("Hoàn tất ca không thu")
    complete_key = ac.new_key()
    path = f"/doctor/bookings/{booking_id}/complete-without-charge"
    payload = {"reason": "CONSULTATION_ONLY", "note": "Chỉ tư vấn"}
    r.info(f"Idempotency-Key hoàn tất: {complete_key}")
    r.expect_status("Bác sĩ A hoàn tất không thu",
                    ac.send(doctor_a, "POST", path, json=payload, headers={"Idempotency-Key": complete_key}), 200)
    r.expect_status("Gửi lại cùng key hoàn tất vẫn thành công",
                    ac.send(doctor_a, "POST", path, json=payload, headers={"Idempotency-Key": complete_key}), 200)
    final = ac.doctor_booking(doctor_a, booking_id)
    r.expect_equal("Booking chuyển DONE", final.get("bookingStatus"), config.BOOKING_STATUS["DONE"])
    r.case("Có mốc hoàn thành completedAt", bool(final.get("completedAt")), str(final.get("completedAt")))
    r.expect_status("Ca đã hoàn tất không lập hóa đơn thu được nữa",
                    ac.send(doctor_a, "POST", f"/doctor/bookings/{booking_id}/confirm-invoice",
                            json=ac.confirm_invoice_body(), headers={"Idempotency-Key": ac.new_key()}),
                    (400, 404, 409))

    r.info(f"SELECT booking_id, booking_status, no_charge_reason, completed_at FROM booking WHERE booking_id = '{booking_id}';")
    r.info(f"SELECT tooth_number, condition, notes FROM tooth_record WHERE medical_record_id = '{record_id}';")


if __name__ == "__main__":
    ac.run(ac.Reporter("07_KHAM_BENH", "07. KHÁM BỆNH VÀ SƠ ĐỒ RĂNG"), body)
