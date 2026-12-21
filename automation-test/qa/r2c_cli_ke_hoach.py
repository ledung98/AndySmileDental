"""R2-C. Vòng 2, bổ sung nhóm B: kế hoạch điều trị của PAT_A và các ca chạy lại.

Testcase: TC-PLAN-007, TC-PLAN-013 (PAT_A là chủ), TC-BOOK-023, TC-NOTI-003 (phần thanh toán),
TC-RCP-024 (khung đã bắt đầu hơn 10 phút), TC-QUE-008, TC-NFR-011 (ảnh JPEG hợp lệ 4,9 MB và tệp không phải ảnh).

Luồng: lễ tân tạo walk-in cho hồ sơ người thân mới của PAT_A vào ca tối nay của bác sĩ R2C_DOCTOR, bác sĩ tiếp nhận,
ghi phiếu khám, lập kế hoạch IMPLANT 3 buổi có cọc, thêm 3 buổi, đánh dấu xong 2 buổi với khoảng 1 và 365 ngày.
Ca walk-in để ở trạng thái đang khám, kế hoạch giữ nguyên để người dùng xem lại.

Biến môi trường: R2C_DOCTOR, R2C_SLOT (ca hôm nay đã duyệt còn chỗ), R2C_LATE_SLOT (ca đã bắt đầu hơn 10 phút,
còn chỗ), R2C_DOC_B (bác sĩ khác cùng khoa), R2C_JPEG (ảnh JPEG mẫu để ghép thành 4,9 MB).
Cách chạy: python .\\automation-test\\qa\\r2c_cli_ke_hoach.py
"""

import io
import os
import subprocess
import sys
import time
from datetime import date, datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

ENV = os.environ.get
PWD = config.DOCTOR_A["password"]
PSQL = r"C:\Program Files\PostgreSQL\18\bin\psql.exe"


def doc(phone):
    return ac.login({"phone": phone, "password": PWD, "label": f"bác sĩ {phone}"})


def select(sql):
    """SELECT chỉ đọc qua psql, trả các dòng."""
    out = subprocess.run([PSQL, "-U", "postgres", "-d", "AndySmileDental", "-At", "-F", "|", "-c", sql],
                         capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PGPASSWORD": "root"})
    return [line.split("|") for line in out.stdout.strip().splitlines() if line]


def guarded(r, label, fn):
    try:
        return fn()
    except Exception as exc:  # noqa: BLE001
        r.case(f"{label} (chuẩn bị dữ liệu)", False, f"{type(exc).__name__}: {exc}")
        return None


def jpeg_of_size(path, target):
    """Ghép segment COM vào ảnh JPEG hợp lệ cho tới khi đủ kích thước, ảnh vẫn giải mã được."""
    raw = open(path, "rb").read()
    body = bytearray(raw[:2])
    chunk = 65533
    filler = target - len(raw)
    while filler > 4:
        n = min(chunk, filler - 4)
        body += b"\xff\xfe" + (n + 2).to_bytes(2, "big") + b"A" * n
        filler -= n + 4
    body += raw[2:]
    return bytes(body)


def plan_flow(r, admin, receptionist, pa, pb):
    r.section("Kế hoạch điều trị của PAT_A")
    d = doc(ENV("R2C_DOCTOR"))
    profile = ac.new_relative_profile(pa, "R2C_KE_HOACH")
    booking, _ = ac.create_walkin_booking(receptionist, profile["patientProfileId"], ENV("R2C_SLOT"), "R2C kế hoạch")
    ac.accept_booking(d, booking["bookingId"])
    record = ac.add_valid_clinical_record(d, booking["bookingId"])
    plan = ac.require(ac.send(d, "POST", "/doctor/treatment-plans", json={
        "bookingId": booking["bookingId"], "planType": 1, "planTitle": "Implant R2C",
        "startDate": date.today().isoformat(), "totalAmount": 10000000, "initialDeposit": 500000,
        "totalSessions": 3, "notes": "R2C"}), "Tạo kế hoạch", (200, 201))
    plan_id = plan["treatmentPlanId"]
    sessions = [ac.require(ac.send(d, "POST", f"/doctor/treatment-plans/{plan_id}/sessions",
                                   json={"sessionLabel": f"Buổi {i} R2C", "sessionFee": 0}),
                           f"Thêm buổi {i}", (200, 201))["treatmentSessionId"] for i in (1, 2, 3)]
    r.info(f"booking {booking['bookingId']}, record {record['medicalRecordId']}, plan {plan_id}, sessions {sessions}")

    done = lambda s, v: ac.send(d, "PATCH", f"/doctor/treatment-plans/{plan_id}/sessions/{s}/done",  # noqa: E731
                                json={"actualNotes": "R2C", "nextSessionIntervalDays": v})
    for v in (0, 366):
        r.expect_status(f"TC-PLAN-007 kế hoạch đang hoạt động, nextSessionIntervalDays {v}: 400", done(sessions[2], v), 400)
    follow = {}
    for v, s in ((1, sessions[0]), (365, sessions[1])):
        res = done(s, v)
        sid = (ac.data(res) or {}).get("scheduledBookingId")
        st = select(f"SELECT booking_status, suggested_date FROM booking WHERE booking_id='{sid}'") if sid else []
        follow[v] = (sid, st)
        r.case(f"TC-PLAN-007 nextSessionIntervalDays {v}: chấp nhận, sinh lịch tái khám chờ chọn giờ",
               res.status_code == 200 and bool(sid) and st and st[0][0] == "8",
               f"HTTP {res.status_code}, {ac.message(res)}; lịch tái khám {sid}, booking_status/suggested_date {st}")

    own = ac.send(pa, "GET", f"/patient/treatment-plans/{plan_id}")
    data = ac.data(own) or {}
    r.case("TC-PLAN-013 PAT_A xem kế hoạch của mình: 200, có tiến độ và kỳ thanh toán",
           own.status_code == 200 and "sessions" in data and "paymentSchedules" in data,
           f"HTTP {own.status_code}, completedSessions {data.get('completedSessions')}/{data.get('totalSessions')}, "
           f"{len(data.get('paymentSchedules') or [])} kỳ thanh toán")
    other = ac.send(pb, "GET", f"/patient/treatment-plans/{plan_id}")
    r.case("TC-PLAN-013 PAT_B xem kế hoạch của PAT_A: 403", other.status_code == 403,
           f"HTTP {other.status_code}, {ac.message(other)}")

    sid = follow.get(1, (None,))[0]
    if sid:
        when = (date.today() + timedelta(days=2)).isoformat()
        slot = ac.approved_slot(doc(ENV("R2C_DOC_B")), admin, when, 2)
        res = ac.send(pa, "PATCH", f"/patient/bookings/{sid}/reschedule",
                      json={"newDoctorScheduleId": slot["doctorScheduleId"]})
        r.case("TC-BOOK-023 dời lịch tái khám sang khung bác sĩ khác: 400 'không thuộc bác sĩ phụ trách kế hoạch điều trị'",
               res.status_code == 400 and "bác sĩ phụ trách" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")
    else:
        r.skip("TC-BOOK-023", "Không có lịch tái khám")

    deposit = select(f"SELECT invoice_id, status, collection_flow FROM invoice WHERE booking_id='{booking['bookingId']}' "
                     "ORDER BY created_at DESC LIMIT 1")
    r.info(f"Hóa đơn của ca walk-in (SELECT): {deposit}")
    before = {n["notificationId"] for n in ac.data(ac.send(pa, "GET", "/patient/notifications")) or []}
    if deposit and deposit[0][1] == "1":
        paid = ac.mark_paid(receptionist, deposit[0][0])
        time.sleep(2)
        after = ac.data(ac.send(pa, "GET", "/patient/notifications")) or []
        fresh = [(n.get("notificationType"), n.get("title")) for n in after if n["notificationId"] not in before]
        r.info(f"TC-NOTI-003 thu cọc: HTTP {paid.status_code}, {ac.message(paid)}; thông báo mới của PAT_A: {fresh}")
    else:
        r.info("TC-NOTI-003 ca walk-in chưa có hóa đơn PENDING để thu, bỏ phần thanh toán")
    return booking, record


def late_walkin(r, receptionist):
    r.section("Walk-in vào khung đã bắt đầu hơn 10 phút")
    slot_id = ENV("R2C_LATE_SLOT")
    row = select(f"SELECT work_date, start_time FROM doctor_schedule WHERE doctor_schedule_id='{slot_id}'")
    start = datetime.fromisoformat(f"{row[0][0]}T{row[0][1]}")
    minutes = (datetime.now() - start).total_seconds() / 60
    r.info(f"Khung {row[0][1]}, đã bắt đầu {minutes:.1f} phút")
    patient = ac.create_walkin_patient(receptionist, "R2C_TRE")
    walk = ac.send(receptionist, "POST", "/receptionist/bookings", json={
        "patientProfileId": patient["patientProfileId"], "doctorScheduleId": slot_id,
        "note": "R2C walk-in khung đã bắt đầu"}, headers={"Idempotency-Key": ac.new_key()})
    bid = (ac.data(walk) or {}).get("bookingId")
    entries = (ac.data(ac.send(receptionist, "GET", "/receptionist/queue")) or {}).get("entries") or []
    mine = [e for e in entries if e.get("bookingId") == bid]
    flags = {k: v for k, v in (mine[0].items() if mine else []) if "late" in k.lower() or "tre" in k.lower()}
    r.case("TC-RCP-024 walk-in vào khung đã bắt đầu hơn 10 phút: nhận, không gắn cờ trễ",
           minutes > 10 and walk.status_code == 201 and bool(mine) and not any(bool(v) for v in flags.values()),
           f"walk-in HTTP {walk.status_code}, {ac.message(walk)}; trong hàng đợi: {bool(mine)}; cờ: {flags}")


def queue_compare(r, receptionist):
    r.section("Hàng đợi lễ tân và danh sách việc của bác sĩ")
    d = doc(ENV("R2C_QUEUE_DOCTOR", "0911111333"))
    staff_id = ac.doctor_profile(d).get("staffId")
    entries = (ac.data(ac.send(receptionist, "GET", "/receptionist/queue", params={"doctorStaffId": staff_id})) or {}).get("entries") or []
    rec = [(e.get("bookingId"), e.get("bookingStatus")) for e in entries]
    tasks = (ac.data(ac.send(d, "GET", "/doctor/bookings/tasks", params={"size": 100})) or {}).get("content") or []
    queued = [(t.get("bookingId"), t.get("bookingStatus")) for t in tasks if t.get("queueNumber") is not None]
    rec_ids, doc_ids = [b for b, _ in rec], [b for b, _ in queued]
    same_set = set(rec_ids) == set(doc_ids)
    same_order = rec_ids == doc_ids
    same_status = all(dict(rec).get(b) == s for b, s in queued if b in dict(rec))
    r.info(f"Lễ tân: {len(rec)} dòng; bác sĩ (có số thứ tự): {len(queued)} / {len(tasks)} dòng của ngày")
    r.info(f"Thứ tự lễ tân: {[b[:8] for b in rec_ids]}")
    r.info(f"Thứ tự bác sĩ: {[b[:8] for b in doc_ids]}")
    r.case("TC-QUE-008 cùng danh sách, cùng thứ tự, cùng trạng thái", same_set and same_order and same_status,
           f"cùng tập {same_set}, cùng thứ tự {same_order}, cùng trạng thái {same_status}")


def upload_cases(r, booking, record):
    r.section("Tải ảnh X-quang")
    d = doc(ENV("R2C_DOCTOR"))
    path = f"/doctor/medical-records/{record['medicalRecordId']}/xray"
    img = jpeg_of_size(ENV("R2C_JPEG"), int(4.9 * 1024 * 1024))
    res = ac.send(d, "POST", path, timeout=180, files={"file": ("r2c_4_9mb.jpg", io.BytesIO(img), "image/jpeg")})
    r.case("TC-NFR-011 ảnh JPEG hợp lệ 4,9 MB: 200", res.status_code in (200, 201),
           f"{len(img)} byte, HTTP {res.status_code}, {ac.message(res)[:120]}")
    bad = b"day khong phai anh " * 100
    res = ac.send(d, "POST", path, files={"file": ("khong_phai_anh.jpg", io.BytesIO(bad), "image/jpeg")})
    r.info(f"Tệp đuôi .jpg nhưng không phải ảnh ({len(bad)} byte): HTTP {res.status_code}, {ac.message(res)}")


def body(r):
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)
    pa = ac.login(config.PATIENT_A)
    pb = ac.login(config.PATIENT_B)
    made = guarded(r, "Kế hoạch", lambda: plan_flow(r, admin, receptionist, pa, pb))
    guarded(r, "Walk-in trễ", lambda: late_walkin(r, receptionist))
    guarded(r, "Hàng đợi", lambda: queue_compare(r, receptionist))
    if made:
        guarded(r, "Upload", lambda: upload_cases(r, *made))


if __name__ == "__main__":
    ac.run(ac.Reporter("R2C_KE_HOACH", "R2-C. VÒNG 2, KẾ HOẠCH VÀ CHẠY LẠI"), body)
