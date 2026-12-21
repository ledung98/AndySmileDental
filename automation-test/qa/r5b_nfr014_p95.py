"""R5b. TC-NFR-014: đo thời gian phản hồi walk-in (check-in) và tiếp nhận, 20 lần mỗi API (21/12/2026).
Chạy với ANDY_DOCTOR_PHONE trỏ tới bác sĩ có hàng đợi trống. Giãn cách 0,8 giây để không chạm giới hạn 100 request/phút.
Chỉ ghi nhận p95 kèm cấu hình máy, không kết luận đạt vì NFR-14 chưa có chỉ tiêu.
"""
import os
import statistics
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import api_client as ac  # noqa: E402
import config  # noqa: E402


def p95(v):
    v = sorted(v)
    return v[min(len(v) - 1, int(round(0.95 * len(v) + 0.5)) - 1)]


def timed(fn):
    t = time.perf_counter()
    res = fn()
    time.sleep(0.8)
    return (time.perf_counter() - t - 0.8) * 1000, res


def body(r):
    admin = ac.login(config.ADMIN)
    rcp = ac.login(config.RECEPTIONIST)
    doctor = ac.login(config.DOCTOR_A)
    r.section("Chuẩn bị 10 khung (20 chỗ) của bác sĩ")
    slots = []
    for _ in range(10):
        slots.append(ac.approve_slot(admin, ac.create_free_slot(doctor)["doctorScheduleId"])["doctorScheduleId"])
        time.sleep(0.8)
    walk, acc, ids = [], [], []
    r.section("Đo walk-in (check-in) 20 lần")
    for i in range(20):
        patient = ac.create_walkin_patient(rcp, f"R5b_{i}")
        time.sleep(0.8)
        key = ac.new_key()
        ms, res = timed(lambda: ac.send(rcp, "POST", "/receptionist/bookings", json={
            "patientProfileId": patient["patientProfileId"], "doctorScheduleId": slots[i // 2], "note": "AUTO_R5b"},
            headers={"Idempotency-Key": key}))
        if res.status_code == 201:
            walk.append(ms)
            ids.append(res.json()["data"]["bookingId"])
    r.case("20 walk-in tạo thành công", len(walk) == 20, f"{len(walk)}/20")
    r.section("Đo tiếp nhận 20 lần (đúng thứ tự)")
    for bid in ids:
        key = ac.new_key()
        ms, res = timed(lambda: ac.send(doctor, "POST", f"/doctor/bookings/{bid}/accept", headers={"Idempotency-Key": key}))
        if res.status_code == 200:
            acc.append(ms)
        else:
            r.info(f"accept {bid[:8]}: HTTP {res.status_code}, {ac.message(res)}")
    r.case("20 lần tiếp nhận thành công", len(acc) == 20, f"{len(acc)}/20")
    for name, v in (("walk-in/check-in", walk), ("tiếp nhận", acc)):
        if v:
            r.info(f"{name}: n={len(v)}, p95={p95(v):.0f} ms, trung vị={statistics.median(v):.0f} ms, lớn nhất={max(v):.0f} ms")


if __name__ == "__main__":
    ac.run(ac.Reporter("r5b_nfr014_p95.py", "Đo p95 NFR-14"), body)
