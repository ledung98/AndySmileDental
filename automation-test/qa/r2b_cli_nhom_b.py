"""R2-B. Vòng 2, nhóm B: các testcase CLI cần ca khám, hóa đơn, kế hoạch điều trị (QA-02).

Testcase: TC-EXAM-004 (phần API), 008, 009, 019, 021; TC-INV-002, 017; TC-VNP-008;
TC-PLAN-007, 013; TC-BOOK-023; TC-RCP-024, 025; TC-QUE-008; TC-NFR-011, 014 (phần đọc); TC-NOTI-003.

Dữ liệu dùng lại (tra bằng SELECT chỉ đọc ngày 20/12/2026, truyền qua biến môi trường R2B_*):
ca walk-in đang khám của probe DEF-07, hóa đơn PENDING của PAT_A, kế hoạch điều trị của PAT_B.
Theo seed, PAT_A chưa có đơn thuốc và kế hoạch, nên TC-EXAM-019 và TC-PLAN-013 đảo vai:
PAT_B là chủ dữ liệu, PAT_A là người khác. Ý nghĩa kiểm thử giữ nguyên.

Dữ liệu tạo ra: hóa đơn nháp cho ca đang khám, ảnh X-quang (nếu Cloudinary nhận), lịch tái khám sinh khi
đánh dấu buổi điều trị xong, ca khám và walk-in tối nay, một lần thu tiền mặt hóa đơn của PAT_A.

Cách chạy: python .\\automation-test\\qa\\r2b_cli_nhom_b.py
"""

import io
import os
import statistics
import sys
import time
from datetime import date, datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

ENV = os.environ.get
PWD = config.DOCTOR_A["password"]


def doc(phone):
    return ac.login({"phone": phone, "password": PWD, "label": f"bác sĩ {phone}"})


def guarded(r, label, fn):
    try:
        fn()
    except Exception as exc:  # noqa: BLE001
        r.case(f"{label} (chuẩn bị dữ liệu)", False, f"{type(exc).__name__}: {exc}")


def exam_invoice_cases(r):
    r.section("Phiếu khám, hóa đơn, X-quang trên ca đang khám")
    d = doc(ENV("R2B_DOC_INPROGRESS", "0908123654"))
    booking_id = ENV("R2B_BOOKING_INPROGRESS")
    record_id = ENV("R2B_RECORD_INPROGRESS")
    for value in (-1, 4):
        res = ac.send(d, "POST", f"/doctor/bookings/{booking_id}/medical-record",
                      json={"serviceType": value, "initialDiagnosis": "R2B"})
        r.case(f"TC-EXAM-008 serviceType {value}: 400 'serviceType không hợp lệ'",
               res.status_code == 400 and "serviceType không hợp lệ" in ac.message(res),
               f"HTTP {res.status_code}, {ac.message(res)}")
    for field in ("overbiteMm", "torqueNcm"):
        res = ac.send(d, "POST", f"/doctor/medical-records/{record_id}/entries",
                      json={"chiefComplaint": "R2B", field: -1})
        r.case(f"TC-EXAM-009 {field} = -1: 400 thông báo trường {field}",
               res.status_code == 400 and field in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")

    draft = ac.send(d, "POST", f"/doctor/invoices/booking/{booking_id}/draft")
    inv = ac.data(draft) or {}
    r.info(f"Hóa đơn nháp: HTTP {draft.status_code}, {inv.get('invoiceId')}, status {inv.get('status')}")
    if inv.get("invoiceId"):
        for label, body, needle in (("đơn giá 0", {"description": "R2B", "unitPrice": 0, "quantity": 1}, "Đơn giá phải lớn hơn 0"),
                                    ("số lượng 0", {"description": "R2B", "unitPrice": 100000, "quantity": 0}, "Số lượng phải ít nhất là 1")):
            res = ac.send(d, "POST", f"/doctor/invoices/{inv['invoiceId']}/items", json=body)
            r.case(f"TC-INV-002 {label}: 400 '{needle}'", res.status_code == 400 and needle in ac.message(res),
                   f"HTTP {res.status_code}, {ac.message(res)}")
        res = ac.send(d, "GET", f"/doctor/invoices/{inv['invoiceId']}/export/invoice")
        r.case("TC-EXAM-021 xuất PDF hóa đơn DRAFT: 400 'Chi duoc xuat PDF khi hoa don da chot'",
               res.status_code == 400 and "hoa don da chot" in ac.message(res).lower().replace("đ", "d"),
               f"HTTP {res.status_code}, {ac.message(res)}")

    for size_mb, expect in ((4.9, (200, 201)), (5.1, tuple(range(400, 500)))):
        payload = b"\xff\xd8\xff\xe0" + os.urandom(int(size_mb * 1024 * 1024) - 6) + b"\xff\xd9"
        res = ac.send(d, "POST", f"/doctor/medical-records/{record_id}/xray", timeout=120,
                      files={"file": (f"r2b_{size_mb}.jpg", io.BytesIO(payload), "image/jpeg")})
        r.case(f"TC-NFR-011 ảnh {size_mb} MB: {'200' if size_mb < 5 else '4xx, không 500'}",
               res.status_code in expect, f"HTTP {res.status_code}, {ac.message(res)[:120]}")

    other = doc(ENV("R2B_DOC_PENDING", "0908123654"))
    res = ac.send(other, "POST", f"/doctor/invoices/booking/{ENV('R2B_BOOKING_PENDING')}/draft")
    r.case("TC-INV-017 tạo hóa đơn thứ hai cho booking đã có hóa đơn PENDING: 409 'Booking này đã có hóa đơn'",
           res.status_code == 409 and "đã có hóa đơn" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")


def ownership_cases(r, pa, pb, receptionist):
    r.section("Quyền sở hữu dữ liệu bệnh nhân")
    res = ac.send(pa, "GET", f"/patient/bookings/{ENV('R2B_PRESCRIPTION_BOOKING_PATB')}/prescription/pdf")
    own = ac.send(pb, "GET", f"/patient/bookings/{ENV('R2B_PRESCRIPTION_BOOKING_PATB')}/prescription/pdf")
    r.case("TC-EXAM-019 bệnh nhân khác tải PDF đơn thuốc: 403 hoặc 404",
           res.status_code in (403, 404), f"người khác HTTP {res.status_code}, {ac.message(res)}; chủ HTTP {own.status_code}")

    invoice_id = ENV("R2B_INVOICE_PENDING_PATA")
    res = ac.send(pb, "POST", f"/patient/payments/vnpay/invoices/{invoice_id}", json={})
    r.expect_status("TC-VNP-008 PAT_B tạo thanh toán VNPay cho hóa đơn của PAT_A: 403", res, 403)

    plan_id = ENV("R2B_PLAN_PATB")
    own = ac.send(pb, "GET", f"/patient/treatment-plans/{plan_id}")
    data = ac.data(own) or {}
    keys = ", ".join(k for k in data if any(s in k.lower() for s in ("session", "payment", "schedule", "completed")))
    r.case("TC-PLAN-013 chủ kế hoạch xem: 200, có tiến độ và kỳ thanh toán",
           own.status_code == 200 and bool(keys), f"HTTP {own.status_code}, trường: {keys}")
    res = ac.send(pa, "GET", f"/patient/treatment-plans/{plan_id}")
    r.case("TC-PLAN-013 bệnh nhân khác xem: 403 'Bạn không có quyền truy cập kế hoạch điều trị này'",
           res.status_code == 403 and "không có quyền truy cập kế hoạch" in ac.message(res),
           f"HTTP {res.status_code}, {ac.message(res)}")

    before = {n["notificationId"] for n in ac.data(ac.send(pa, "GET", "/patient/notifications")) or []}
    paid = ac.mark_paid(receptionist, invoice_id)
    time.sleep(2)
    after = ac.data(ac.send(pa, "GET", "/patient/notifications")) or []
    fresh = [(n.get("notificationType"), n.get("title")) for n in after if n["notificationId"] not in before]
    r.info(f"TC-NOTI-003 thu tiền hóa đơn PAT_A: HTTP {paid.status_code}; thông báo mới: {fresh}")
    types = sorted({n.get("notificationType") for n in after})
    titles = [n.get("title") for n in after[:15]]
    r.info(f"TC-NOTI-003 các loại thông báo của PAT_A: {types}; 15 tiêu đề gần nhất: {titles}")


def plan_cases(r):
    r.section("Kế hoạch điều trị")
    d = doc(ENV("R2B_PLAN_DOCTOR", "0911111333"))
    plans = ENV("R2B_PLAN_SESSIONS").split(",")  # plan:session cho 0/366, cho 1, cho 365
    p0, s0 = plans[0].split(":")
    for value in (0, 366):
        res = ac.send(d, "PATCH", f"/doctor/treatment-plans/{p0}/sessions/{s0}/done",
                      json={"actualNotes": "R2B", "nextSessionIntervalDays": value})
        r.expect_status(f"TC-PLAN-007 nextSessionIntervalDays {value}: 400", res, 400)
    results = {}
    for value, pair in ((1, plans[1]), (365, plans[2])):
        p, s = pair.split(":")
        res = ac.send(d, "PATCH", f"/doctor/treatment-plans/{p}/sessions/{s}/done",
                      json={"actualNotes": "R2B", "nextSessionIntervalDays": value})
        results[value] = (p, res)
        r.info(f"interval {value}: HTTP {res.status_code}, {ac.message(res)}")
    return results


def follow_up_cases(r, admin, pb, results):
    r.section("Dời lịch tái khám sang bác sĩ khác")
    p, res = results.get(1, (None, None))
    if res is None or res.status_code != 200:
        r.skip("TC-BOOK-023", "Buổi điều trị chưa đánh dấu xong nên không có lịch tái khám")
        return
    bookings = ac.data(ac.send(pb, "GET", "/patient/bookings", params={"size": 100})) or []
    bookings = bookings.get("content", bookings) if isinstance(bookings, dict) else bookings
    follow = [b for b in bookings if b.get("bookingStatus") == 8 and p in str(b)]
    follow = follow or [b for b in bookings if b.get("bookingStatus") == 8]
    r.info(f"Lịch chờ chọn giờ của PAT_B: {len(follow)}")
    if not follow:
        r.skip("TC-BOOK-023", "Không tìm thấy lịch tái khám trạng thái 8 của PAT_B")
        return
    other = doc(ENV("R2B_DOC_B", "0908123654"))
    when = (date.today() + timedelta(days=2)).isoformat()
    slot = ac.approved_slot(other, admin, when, 2)
    res = ac.send(pb, "PATCH", f"/patient/bookings/{follow[0]['bookingId']}/reschedule",
                  json={"newDoctorScheduleId": slot["doctorScheduleId"]})
    r.case("TC-BOOK-023 dời sang khung của bác sĩ khác: 400 'không thuộc bác sĩ phụ trách kế hoạch điều trị'",
           res.status_code == 400 and "bác sĩ phụ trách" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")


def receptionist_cases(r, admin, receptionist):
    r.section("Lễ tân: walk-in vào khung đã bắt đầu, dời lịch khẩn cấp")
    d = doc(ENV("R2B_DOC_LATE", "0911111222"))
    room = ac.find_room(d)
    now = datetime.now().replace(second=0, microsecond=0)
    start, end = ENV("R2B_LATE_START"), ENV("R2B_LATE_END")
    made = ac.send(d, "POST", "/doctor/schedules", json=ac.schedule_payload(room, date.today().isoformat(), start, end, 3))
    r.info(f"Tạo khung {start}-{end} hôm nay (lúc {now:%H:%M}): HTTP {made.status_code}, {ac.message(made)}")
    if made.status_code == 200:
        slot = ac.approve_slot(admin, ac.data(made)["doctorScheduleId"])
        patient = ac.create_walkin_patient(receptionist, "R2B_TRE")
        walk = ac.send(receptionist, "POST", "/receptionist/bookings", json={
            "patientProfileId": patient["patientProfileId"], "doctorScheduleId": slot["doctorScheduleId"],
            "note": "R2B walk-in khung đã bắt đầu"}, headers={"Idempotency-Key": ac.new_key()})
        bid = (ac.data(walk) or {}).get("bookingId")
        queue = ac.data(ac.send(receptionist, "GET", "/receptionist/queue")) or []
        queue = queue.get("content", queue) if isinstance(queue, dict) else queue
        mine = [q for q in queue if bid and bid in str(q)]
        late = {k: v for k, v in (mine[0].items() if mine else []) if "late" in k.lower()}
        r.case("TC-RCP-024 walk-in vào khung đã bắt đầu hơn 10 phút: nhận, không gắn cờ trễ",
               walk.status_code == 201 and bool(mine) and not any(bool(v) for v in late.values()),
               f"walk-in HTTP {walk.status_code}, {ac.message(walk)}; cờ trễ: {late}")
    else:
        r.skip("TC-RCP-024", f"Không tạo được khung đã bắt đầu: {ac.message(made)}")

    booking_id = ENV("R2B_BOOKING_INPROGRESS")
    ac.send(admin, "PATCH", f"/admin/schedules/{ENV('R2B_LATER_SLOT')}/approve")
    slots = ac.send(receptionist, "GET", f"/receptionist/bookings/{booking_id}/available-slots-today")
    listed = ac.data(slots) or []
    move = ac.send(receptionist, "PATCH", f"/receptionist/bookings/{booking_id}/emergency-reschedule",
                   json={"newDoctorScheduleId": ENV("R2B_LATER_SLOT"), "reason": "R2B kiểm thử"})
    r.info(f"TC-RCP-025 bước 1: HTTP {slots.status_code}, {len(listed)} khung; bước 2: HTTP {move.status_code}, {ac.message(move)}")


def queue_compare(r, receptionist):
    r.section("Hàng đợi lễ tân và bác sĩ")
    phone = ENV("R2B_QUEUE_DOCTOR", "0911111333")
    d = doc(phone)
    staff_id = ac.doctor_profile(d).get("staffId")
    rq = ac.data(ac.send(receptionist, "GET", "/receptionist/queue", params={"doctorStaffId": staff_id})) or []
    rq = rq.get("content", rq) if isinstance(rq, dict) else rq
    dt = ac.data(ac.send(d, "GET", "/doctor/bookings/tasks", params={"size": 100})) or []
    dt = dt.get("content", dt) if isinstance(dt, dict) else dt
    rec = [(q.get("bookingId"), q.get("bookingStatus", q.get("status"))) for q in rq]
    doc_rows = [(t.get("bookingId"), t.get("bookingStatus", t.get("status"))) for t in dt]
    r.info(f"Lễ tân: {len(rec)} dòng; bác sĩ: {len(doc_rows)} dòng")
    r.info(f"Lễ tân (bookingId, trạng thái): {rec}")
    r.info(f"Bác sĩ (bookingId, trạng thái): {doc_rows}")
    rec_ids = [b for b, _ in rec]
    doc_ids = [b for b, _ in doc_rows if b in rec_ids]
    r.case("TC-QUE-008 cùng danh sách, cùng thứ tự, cùng trạng thái",
           set(rec_ids) == {b for b, _ in doc_rows} and rec_ids == doc_ids and dict(rec) == dict(doc_rows),
           f"chung {len(set(rec_ids) & {b for b, _ in doc_rows})}, chỉ lễ tân {len(set(rec_ids) - {b for b, _ in doc_rows})}, "
           f"chỉ bác sĩ {len({b for b, _ in doc_rows} - set(rec_ids))}")


def timing(r, admin):
    r.section("Thời gian phản hồi (chỉ ghi nhận)")
    samples = []
    for _ in range(20):
        t0 = time.perf_counter()
        ac.send(admin, "GET", "/admin/dashboard/overview")
        samples.append((time.perf_counter() - t0) * 1000)
    samples.sort()
    p95 = samples[int(0.95 * len(samples)) - 1]
    r.info(f"TC-NFR-014 /api/admin/dashboard/overview 20 lần: p95 {p95:.0f} ms, trung vị {statistics.median(samples):.0f} ms, "
           f"lớn nhất {samples[-1]:.0f} ms")


def body(r):
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)
    pa = ac.login(config.PATIENT_A)
    pb = ac.login(config.PATIENT_B)
    guarded(r, "Ca đang khám", lambda: exam_invoice_cases(r))
    guarded(r, "Quyền sở hữu", lambda: ownership_cases(r, pa, pb, receptionist))
    results = {}

    def plans():
        results.update(plan_cases(r))
    guarded(r, "Kế hoạch", plans)
    guarded(r, "Tái khám", lambda: follow_up_cases(r, admin, pb, results))
    guarded(r, "Lễ tân", lambda: receptionist_cases(r, admin, receptionist))
    guarded(r, "Hàng đợi", lambda: queue_compare(r, receptionist))
    guarded(r, "Thời gian", lambda: timing(r, admin))


if __name__ == "__main__":
    ac.run(ac.Reporter("R2B_CLI_NHOM_B", "R2-B. VÒNG 2, NHÓM B"), body)
