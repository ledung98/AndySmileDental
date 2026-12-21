"""R5. Retest DEF-14 chạy thật: dời khẩn cấp ca đang khám chưa có phiếu khám (21/12/2026).
Tạo 2 khung hôm nay của bác sĩ A, 1 walk-in, bác sĩ tiếp nhận (IN_PROGRESS), lễ tân dời sang khung còn lại.
Cách chạy: python .\\automation-test\\qa\\r5_retest_def14.py
"""
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import api_client as ac  # noqa: E402
import config  # noqa: E402

PSQL = r"C:\Program Files\PostgreSQL\18\bin\psql.exe"


def select(sql):
    out = subprocess.run([PSQL, "-U", "postgres", "-d", "AndySmileDental", "-At", "-F", "|", "-c", sql],
                         capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PGPASSWORD": "root"})
    return [line.split("|") for line in out.stdout.strip().splitlines() if line]


def body(r):
    rcp = ac.login(config.RECEPTIONIST)
    doctor = ac.login(config.DOCTOR_A)
    r.section("DEF-14 chạy thật")
    slot1 = ac.create_free_slot(doctor)
    slot2 = ac.create_free_slot(doctor)
    id1 = slot1.get("doctorScheduleId") or slot1.get("scheduleId")
    id2 = slot2.get("doctorScheduleId") or slot2.get("scheduleId")
    r.info(f"khung 1 {id1}, khung 2 {id2}")
    patient = ac.create_walkin_patient(rcp, "R5_dang_kham")
    b, _ = ac.create_walkin_booking(rcp, patient["patientProfileId"], id1, "AUTO_R5_def14")
    bid = b["bookingId"]
    ac.accept_booking(doctor, bid)
    st = select(f"SELECT booking_status FROM booking WHERE booking_id='{bid}'")
    r.case("Trước dời: booking IN_PROGRESS (3)", st and st[0][0] == "3", f"{st}")
    res = ac.send(rcp, "GET", f"/receptionist/bookings/{bid}/available-slots-today")
    r.case("Lấy khung trống: 200", res.status_code == 200, f"HTTP {res.status_code}, {ac.message(res)}")
    res = ac.send(rcp, "PATCH", f"/receptionist/bookings/{bid}/emergency-reschedule",
                  json={"newDoctorScheduleId": id2, "reason": "Kiểm thử R5 có việc gấp"})
    r.case("TC-RCP-025 dời ca đang khám chưa có phiếu: 200", res.status_code == 200, f"HTTP {res.status_code}, {ac.message(res)}")
    st = select(f"SELECT booking_status, doctor_schedule_id, accepted_by_staff_id, in_progress_at FROM booking WHERE booking_id='{bid}'")
    r.case("Sau dời: booking về CHECKED_IN (2), khung mới, bỏ acceptedBy và inProgressAt",
           st and st[0][0] == "2" and st[0][1] == id2 and st[0][2] == "" and st[0][3] == "", f"{st}")
    q = select(f"SELECT status, accepted_out_of_order FROM queue_entry WHERE booking_id='{bid}'")
    r.case("Hàng đợi quay về WAITING (0), cờ sai thứ tự f", q and q[0][0] == "0" and q[0][1] == "f", f"{q}")
    h = select(f"SELECT old_status, new_status FROM booking_status_history WHERE booking_id='{bid}' ORDER BY created_at DESC LIMIT 1")
    r.case("Lịch sử ghi 3 sang 2", h and h[0] == ["3", "2"], f"{h}")
    res = ac.send(doctor, "POST", f"/doctor/bookings/{bid}/accept", headers={"Idempotency-Key": ac.new_key()})
    r.info(f"Bác sĩ tiếp nhận lại sau khi dời: HTTP {res.status_code}, {ac.message(res)}")


if __name__ == "__main__":
    ac.run(ac.Reporter("r5_retest_def14.py", "Retest DEF-14 chạy thật"), body)
