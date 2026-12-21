"""R3b. Retest DEF-13 (chạy riêng vì r3 không tìm được bác sĩ trống hàng đợi) (20/12/2026).

Dùng dữ liệu của vòng 2: hóa đơn PENDING của PAT_A, lịch tái khám b16dfc52 (đang ở khung bác sĩ sai do lỗi cũ),
phiếu khám đang dở 76eacc66 của booking cf126304 (bác sĩ 0908123654). Tạo thêm 2 walk-in cho DEF-13.
Cách chạy: python .\\automation-test\\qa\\r3b_retest_def13.py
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
    rcp = ac.login(config.RECEPTIONIST)
    r.section("DEF-13: tiếp nhận sai thứ tự phải có lý do")
    row = select("SELECT ds.doctor_schedule_id, s.phone_number FROM doctor_schedule ds JOIN staff s ON s.staff_id=ds.doctor_staff_id "
                 "WHERE ds.work_date=current_date AND ds.confirm_status=2 AND ds.status=0 AND ds.is_active "
                 "AND ds.max_slots-ds.current_slots>=2 "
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



if __name__ == "__main__":
    reporter = ac.Reporter("r3b_retest_def13.py", "Retest DEF-13")
    ac.run(reporter, body)
