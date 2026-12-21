"""R3. Retest DEF-09, 10, 11, 12, 13, 14 sau khi sửa (20/12/2026).

Dùng dữ liệu của vòng 2: hóa đơn PENDING của PAT_A, lịch tái khám b16dfc52 (đang ở khung bác sĩ sai do lỗi cũ),
phiếu khám đang dở 76eacc66 của booking cf126304 (bác sĩ 0908123654). Tạo thêm 2 walk-in cho DEF-13.
Cách chạy: python .\\automation-test\\qa\\r3_retest_def.py
"""

import io
import os
import subprocess
import sys
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

PSQL = r"C:\Program Files\PostgreSQL\18\bin\psql.exe"
PWD = config.DOCTOR_A["password"]


def select(sql):
    out = subprocess.run([PSQL, "-U", "postgres", "-d", "AndySmileDental", "-At", "-F", "|", "-c", sql],
                         capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PGPASSWORD": "root"})
    return [line.split("|") for line in out.stdout.strip().splitlines() if line]


def doc(phone):
    return ac.login({"phone": phone, "password": PWD, "label": f"bác sĩ {phone}"})


def body(r):
    admin = ac.login(config.ADMIN)
    rcp = ac.login(config.RECEPTIONIST)
    pa = ac.login(config.PATIENT_A)
    pb = ac.login(config.PATIENT_B)

    r.section("DEF-09: VNPay phía bệnh nhân")
    inv = select("SELECT invoice_id FROM invoice WHERE invoice_id LIKE '892d151f%'")[0][0]
    res = ac.send(pb, "POST", f"/patient/payments/vnpay/invoices/{inv}", json={})
    r.case("TC-VNP-008 PAT_B tạo VNPay cho hóa đơn của PAT_A: 403", res.status_code == 403,
           f"HTTP {res.status_code}, {ac.message(res)}")
    res = ac.send(pa, "POST", f"/patient/payments/vnpay/invoices/{inv}", json={})
    r.case("DEF-09 chủ hóa đơn: không còn 500 (409 chưa hoàn thành chuyên môn hoặc 400 thiếu cấu hình sandbox)",
           res.status_code in (200, 400, 409), f"HTTP {res.status_code}, {ac.message(res)}")

    r.section("DEF-10: ngày sinh ở tương lai")
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    res = ac.send(pa, "POST", "/patient/profiles", json={"fullName": f"AUTO R3 {ac.suffix()}", "dateOfBirth": tomorrow,
                                                          "gender": 1, "relationshipType": 1})
    r.case("TC-PAT-004 tạo hồ sơ ngày sinh là ngày mai: 400 'Ngày sinh không được ở tương lai'",
           res.status_code == 400 and "tương lai" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")
    ok = ac.send(pa, "POST", "/patient/profiles", json={"fullName": f"AUTO R3 {ac.suffix()}", "dateOfBirth": date.today().isoformat(),
                                                         "gender": 1, "relationshipType": 1})
    r.case("DEF-10 ngày sinh là hôm nay vẫn được (biên)", ok.status_code in (200, 201), f"HTTP {ok.status_code}, {ac.message(ok)}")
    pid = (ac.data(ok) or {}).get("patientProfileId")
    if pid:
        up = ac.send(pa, "PUT", f"/patient/profiles/{pid}", json={"fullName": "AUTO R3 sửa", "dateOfBirth": tomorrow, "gender": 1})
        r.case("DEF-10 sửa hồ sơ sang ngày sinh ngày mai: 400", up.status_code == 400, f"HTTP {up.status_code}, {ac.message(up)}")

    r.section("DEF-11: dời lịch tái khám sang bác sĩ khác")
    booking_id = select("SELECT booking_id FROM booking WHERE booking_id LIKE 'b16dfc52%'")[0][0]
    wrong = select("SELECT ds.doctor_schedule_id FROM doctor_schedule ds JOIN staff s ON s.staff_id=ds.doctor_staff_id "
                   "WHERE s.phone_number='0908123654' AND ds.work_date='2026-12-23' AND ds.start_time='09:00' "
                   "AND ds.confirm_status=2 AND ds.current_slots<ds.max_slots")[0][0]
    right = select("SELECT ds.doctor_schedule_id FROM doctor_schedule ds JOIN staff s ON s.staff_id=ds.doctor_staff_id "
                   "WHERE s.phone_number='0911111222' AND ds.work_date='2026-12-22' AND ds.start_time='09:00' "
                   "AND ds.confirm_status=2 AND ds.current_slots<ds.max_slots")[0][0]
    res = ac.send(pa, "PATCH", f"/patient/bookings/{booking_id}/reschedule", json={"newDoctorScheduleId": wrong})
    r.case("TC-BOOK-023 dời sang khung bác sĩ khác: 400 'không thuộc bác sĩ phụ trách'",
           res.status_code == 400 and "bác sĩ phụ trách" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")
    res = ac.send(pa, "PATCH", f"/patient/bookings/{booking_id}/reschedule", json={"newDoctorScheduleId": right})
    r.case("DEF-11 dời sang khung đúng bác sĩ phụ trách: 200", res.status_code == 200, f"HTTP {res.status_code}, {ac.message(res)}")
    row = select(f"SELECT s.phone_number FROM booking b JOIN doctor_schedule ds ON ds.doctor_schedule_id=b.doctor_schedule_id "
                 f"JOIN staff s ON s.staff_id=ds.doctor_staff_id WHERE b.booking_id='{booking_id}'")
    r.case("DEF-11 SELECT: lịch tái khám thuộc bác sĩ phụ trách 0911111222", row and row[0][0] == "0911111222", f"{row}")

    r.section("DEF-12: tải tệp không phải ảnh")
    d = doc("0908123654")
    record = select("SELECT medical_record_id FROM medical_record WHERE medical_record_id LIKE '76eacc66%'")[0][0]
    bad = b"day khong phai anh " * 100
    res = ac.send(d, "POST", f"/doctor/medical-records/{record}/xray",
                  files={"file": ("khong_phai_anh.jpg", io.BytesIO(bad), "image/jpeg")})
    r.case("TC-NFR-011 tệp .jpg không phải ảnh: 400, không 500", res.status_code == 400,
           f"HTTP {res.status_code}, {ac.message(res)}")

    r.section("DEF-13: tiếp nhận sai thứ tự phải có lý do")
    row = select("SELECT ds.doctor_schedule_id, s.phone_number FROM doctor_schedule ds JOIN staff s ON s.staff_id=ds.doctor_staff_id "
                 "WHERE ds.work_date=current_date AND ds.confirm_status=2 AND ds.status=0 AND ds.is_active "
                 "AND ds.max_slots-ds.current_slots>=2 AND s.phone_number IN ('0911111333','0911111222','0908123654') "
                 "AND NOT EXISTS (SELECT 1 FROM queue_entry q WHERE q.doctor_staff_id=ds.doctor_staff_id AND q.queue_date=current_date AND q.status IN (0,1)) "
                 "ORDER BY ds.start_time LIMIT 1")
    if not row:
        r.skip("DEF-13", "Hôm nay không có bác sĩ trống hàng đợi và khung còn 2 chỗ")
    else:
        slot_id, phone = row[0]
        dr = doc(phone)
        bookings = []
        for label in ("thu_nhat", "thu_hai"):
            patient = ac.create_walkin_patient(rcp, f"R3_{label}")
            b, _ = ac.create_walkin_booking(rcp, patient["patientProfileId"], slot_id, f"AUTO_R3_{label}")
            bookings.append(b["bookingId"])
        first, second = bookings
        res = ac.send(dr, "POST", f"/doctor/bookings/{second}/accept", headers={"Idempotency-Key": ac.new_key()})
        r.case("TC-EXAM-004 tiếp nhận người thứ hai không lý do: 400 'sai thứ tự'",
               res.status_code == 400 and "sai thứ tự" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")
        res = ac.send(dr, "POST", f"/doctor/bookings/{second}/accept", json={"reason": "   "},
                      headers={"Idempotency-Key": ac.new_key()})
        r.case("DEF-13 lý do toàn khoảng trắng: 400", res.status_code == 400, f"HTTP {res.status_code}, {ac.message(res)}")
        key = ac.new_key()
        res = ac.send(dr, "POST", f"/doctor/bookings/{second}/accept", json={"reason": "Bệnh nhân có việc gấp, xin vào trước"},
                      headers={"Idempotency-Key": key})
        r.case("DEF-13 có lý do: 200", res.status_code == 200, f"HTTP {res.status_code}, {ac.message(res)}")
        rows = select(f"SELECT accepted_out_of_order, coordination_reason, status FROM queue_entry WHERE booking_id='{second}'")
        r.case("DEF-13 SELECT: accepted_out_of_order = t kèm lý do", rows and rows[0][0] == "t" and rows[0][1].startswith("Bệnh nhân có việc gấp"), f"{rows}")
        audit = select(f"SELECT a.event_type FROM queue_audit_event a JOIN queue_entry q ON q.queue_entry_id=a.queue_entry_id WHERE q.booking_id='{second}' ORDER BY a.created_at")
        r.case("DEF-13 audit ghi ACCEPTED_OUT_OF_ORDER (5)", any(x[0] == "5" for x in audit), f"{audit}")
        res = ac.send(dr, "POST", f"/doctor/bookings/{first}/accept", headers={"Idempotency-Key": ac.new_key()})
        r.case("DEF-13 người đứng đầu hàng chờ không cần lý do: 200", res.status_code == 200, f"HTTP {res.status_code}, {ac.message(res)}")
        rows = select(f"SELECT accepted_out_of_order FROM queue_entry WHERE booking_id='{first}'")
        r.case("DEF-13 SELECT: người đứng đầu accepted_out_of_order = f", rows and rows[0][0] == "f", f"{rows}")

    r.section("DEF-14: dời khẩn cấp khi đang khám")
    cf = select("SELECT booking_id FROM booking WHERE booking_id LIKE 'cf126304%'")[0][0]
    res = ac.send(rcp, "GET", f"/receptionist/bookings/{cf}/available-slots-today")
    r.info(f"available-slots-today cho booking đang khám: HTTP {res.status_code}, {ac.message(res)}")
    res = ac.send(rcp, "PATCH", f"/receptionist/bookings/{cf}/emergency-reschedule",
                  json={"newDoctorScheduleId": right, "reason": "Kiểm thử R3"})
    r.case("TC-RCP-025 ca đang khám đã có phiếu khám: 400 'đã bắt đầu lập phiếu khám'",
           res.status_code == 400 and "phiếu khám" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")
    r.info("Nhánh thành công (đang khám, chưa có phiếu: về CHECKED_IN) được kiểm bằng JUnit EmergencyRescheduleInProgressTest, "
           "vì sau 22:00 không tạo được khung hôm nay còn chưa bắt đầu.")


if __name__ == "__main__":
    reporter = ac.Reporter("r3_retest_def.py", "Retest DEF-09 đến DEF-14")
    ac.run(reporter, body)
