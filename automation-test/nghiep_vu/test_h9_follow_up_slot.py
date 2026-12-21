"""H9: lịch tái khám tự động gắn đúng slot, lịch chờ chọn giờ (trạng thái 8) chọn được giờ.

Cách chạy từ thư mục gốc workspace:
    python .\\automation-test\\nghiep_vu\\test_h9_follow_up_slot.py

Precondition:
- Backend IntelliJ chạy bản code có bản sửa H9 tại localhost:8080.
- Tài khoản seed: bác sĩ A 0911111333, bác sĩ B 0900000003, Admin 0900000001,
  lễ tân 0868688888, bệnh nhân B 0901111002 (có hoặc sẽ được tạo hồ sơ mặc định).

Testcase:
- TC1: bác sĩ hoàn thành buổi 1, hẹn sau 10 ngày, bác sĩ có slot đã duyệt trong khoảng đó
       -> booking tái khám BOOKED(1), gắn slot của bác sĩ A, ngày nằm trong mục tiêu +/- 7 và sau hôm nay.
       (Trước bản sửa, query lọc serviceId = null luôn rỗng nên booking luôn rơi vào trạng thái 8.)
- TC2: hoàn thành buổi 2, hẹn vào khoảng ngày bác sĩ chưa có slot -> booking trạng thái 8, không có slot.
- TC3: bệnh nhân thấy booking trạng thái 8 trong Lịch hẹn của tôi, có tên bác sĩ và tên trạng thái.
- TC4: bệnh nhân lấy slot dời lịch trong khoảng cho phép -> thấy slot vừa tạo.
- TC5: chọn slot ngoài khoảng +/- 7 ngày -> 400.
- TC6: chọn slot của bác sĩ khác -> 400 (bỏ qua nếu không tạo được slot cho bác sĩ B).
- TC7: chọn slot hợp lệ -> 200, booking BOOKED(1), gắn đúng slot.

Dữ liệu tạo ra: một slot hôm nay và các slot tương lai của bác sĩ A (đã duyệt), có thể một slot của
bác sĩ B, một hồ sơ người thân mới trong tài khoản bệnh nhân B, một booking walk-in của hồ sơ đó, một phiếu khám, một kế hoạch IMPLANT 3 buổi,
hai booking tái khám. Cuối script: huỷ hai booking tái khám, huỷ kế hoạch, hoàn tất ca walk-in không thu.
Script không chạy SQL; phần SQL SELECT in ra cuối chỉ để người dùng tự đối chiếu.
"""

import sys
from datetime import date, timedelta
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = "http://localhost:8080/api"
TIMEOUT = 20

DOCTOR_B_PHONE = "0900000003"
DOCTOR_B_PASSWORD = "Doctor@123"
RECEPTIONIST_PHONE = "0868688888"
RECEPTIONIST_PASSWORD = "Receptionist@123"
PATIENT_PHONE = "0901111002"

AUTO_INTERVAL_DAYS = 10  # TC1: khoảng hẹn có slot do script tạo
TAG = "H9_FOLLOW_UP_TEST"


class ScenarioError(RuntimeError):
    """Bước chuẩn bị dữ liệu không thành công."""


def message(response):
    """Lấy message dễ đọc từ ApiResponse."""
    try:
        return response.json().get("message") or str(response.json())[:300]
    except (ValueError, AttributeError):
        return response.text[:300]


def require(response, label, statuses=(200,)):
    """Kiểm tra HTTP status của bước chuẩn bị và trả phần data."""
    if response.status_code not in statuses:
        raise ScenarioError(f"{label}: HTTP {response.status_code}, {message(response)}")
    return response.json().get("data")


def check(results, label, ok, detail=""):
    """Ghi lại một testcase."""
    results.append(ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {label}{': ' + detail if detail else ''}")


def create_slot_on(doctor, work_date, label):
    """Tạo slot 30 phút cho bác sĩ vào ngày work_date, thử lần lượt các giờ còn trống."""
    room = prepare.find_room_for_doctor(doctor)
    for hour in range(7, 22):  # lịch seed đã kín 08:00-17:00 Thứ Hai đến Thứ Bảy, thử thêm sáng sớm và buổi tối
        for minute in (0, 30):
            start = f"{hour:02d}:{minute:02d}:00"
            end_h, end_m = (hour, 30) if minute == 0 else (hour + 1, 0)
            response = doctor.post(f"{BASE_API}/doctor/schedules", json={
                "serviceId": prepare.SERVICE_ID,
                "roomId": room["roomId"],
                "workDate": work_date.isoformat(),
                "startTime": start,
                "endTime": f"{end_h:02d}:{end_m:02d}:00",
                "maxSlots": 2,
            }, timeout=TIMEOUT)
            if response.status_code == 200:
                data = response.json()["data"]
                print(f"[OK] Tạo slot {label}: {work_date} {start[:5]}, id={data['doctorScheduleId']}")
                return data
            if response.status_code != 409:
                raise ScenarioError(f"Tạo slot {label}: HTTP {response.status_code}, {message(response)}")
    raise ScenarioError(f"Không còn khung trống để tạo slot {label} ngày {work_date}")


def available_dates(doctor, start, end):
    """Các ngày trong [start, end] mà bác sĩ có slot đã duyệt, còn chỗ, đang mở."""
    months = {(start.year, start.month), (end.year, end.month)}
    found = set()
    for year, month in months:
        items = require(doctor.get(f"{BASE_API}/doctor/schedules/my",
                                   params={"year": year, "month": month}, timeout=TIMEOUT),
                        f"Lấy lịch tháng {month}/{year}") or []
        for s in items:
            d = date.fromisoformat(s["workDate"])
            if (start <= d <= end and s.get("confirmStatus") == 2 and s.get("status") == 0
                    and s.get("active") and s.get("currentSlots", 0) < s.get("maxSlots", 0)):
                found.add(d)
    return found


def find_empty_interval(doctor):
    """Tìm số ngày hẹn sao cho bác sĩ không có slot nào trong mục tiêu +/- 7 ngày."""
    today = date.today()
    for interval in range(45, 200, 5):
        target = today + timedelta(days=interval)
        if not available_dates(doctor, target - timedelta(days=7), target + timedelta(days=7)):
            return interval
    raise ScenarioError("Không tìm được khoảng 15 ngày trống lịch của bác sĩ A trong 200 ngày tới")


def prepare_plan():
    """Walk-in bệnh nhân B với bác sĩ A, tiếp nhận, tạo phiếu khám, kế hoạch IMPLANT 3 buổi và 2 buổi."""
    doctor_a = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ A")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    receptionist = prepare.login(RECEPTIONIST_PHONE, RECEPTIONIST_PASSWORD, "lễ tân")
    patient = prepare.login(PATIENT_PHONE, prepare.PATIENT_PASSWORD, "bệnh nhân B")
    # Tạo hồ sơ người thân mới mỗi lần chạy: Backend sinh bệnh nhân riêng cho hồ sơ này,
    # nên không vướng lịch cũ còn kẹt của hồ sơ mặc định (lễ tân chặn walk-in theo bệnh nhân)
    profile = require(patient.post(f"{BASE_API}/patient/profiles", json={
        "fullName": f"{TAG} {str(uuid4())[:6]}",
        "dateOfBirth": "2015-01-01",
        "gender": 0,
        "relationshipType": 1,  # Con
    }, timeout=TIMEOUT), "Tạo hồ sơ người thân", statuses=(200, 201))
    print(f"[INFO] patientProfileId (hồ sơ mới): {profile['patientProfileId']}, tên: {profile.get('fullName')}")

    today_slot = prepare.approve_slot(admin, prepare.create_free_slot(doctor_a)["doctorScheduleId"])
    walk_in_key = str(uuid4())
    booking = require(receptionist.post(f"{BASE_API}/receptionist/bookings", json={
        "patientProfileId": profile["patientProfileId"],
        "doctorScheduleId": today_slot["doctorScheduleId"],
        "note": TAG,
    }, headers={"Idempotency-Key": walk_in_key}, timeout=TIMEOUT), "Tạo booking walk-in", statuses=(201,))
    booking_id = booking["bookingId"]
    accept_key = str(uuid4())
    require(doctor_a.post(f"{BASE_API}/doctor/bookings/{booking_id}/accept",
                          headers={"Idempotency-Key": accept_key}, timeout=TIMEOUT), "Bác sĩ A tiếp nhận")
    record = require(doctor_a.post(f"{BASE_API}/doctor/bookings/{booking_id}/medical-record",
                                   json={"initialDiagnosis": TAG}, timeout=TIMEOUT),
                     "Tạo MedicalRecord", statuses=(201,))
    # Ghi lý do khám và ghi chú xử lý để bước dọn cuối script hoàn tất ca được (ClinicalCompletionValidator)
    require(doctor_a.post(f"{BASE_API}/doctor/medical-records/{record['medicalRecordId']}/entries",
                          json={"chiefComplaint": TAG, "treatmentNote": TAG}, timeout=TIMEOUT),
            "Tạo RecordEntry", statuses=(200, 201))
    print(f"[INFO] bookingId walk-in: {booking_id}")
    print(f"[INFO] Walk-in Idempotency-Key: {walk_in_key}")
    print(f"[INFO] Accept Idempotency-Key: {accept_key}")
    print(f"[INFO] medicalRecordId: {record['medicalRecordId']}")

    plan = require(doctor_a.post(f"{BASE_API}/doctor/treatment-plans", json={
        "bookingId": booking_id,
        "planType": 1,  # IMPLANT
        "planTitle": f"Implant {TAG}",
        "startDate": date.today().isoformat(),
        "totalAmount": 10000000,
        "initialDeposit": 500000,
        "totalSessions": 3,
        "notes": TAG,
    }, timeout=TIMEOUT), "Tạo kế hoạch IMPLANT", statuses=(200, 201))
    plan_id = plan["treatmentPlanId"]
    print(f"[INFO] treatmentPlanId: {plan_id}")

    sessions = []
    for i in (1, 2):
        s = require(doctor_a.post(f"{BASE_API}/doctor/treatment-plans/{plan_id}/sessions", json={
            "sessionLabel": f"Buổi {i} {TAG}",
            "sessionFee": 0,
        }, timeout=TIMEOUT), f"Thêm buổi {i}", statuses=(200, 201))
        sessions.append(s["treatmentSessionId"])
        print(f"[INFO] treatmentSessionId buổi {i}: {s['treatmentSessionId']}")
    return doctor_a, admin, patient, booking_id, plan_id, sessions


def mark_done(doctor, plan_id, session_id, interval):
    """Hoàn thành buổi và hẹn tái khám sau interval ngày, trả scheduledBookingId."""
    s = require(doctor.patch(f"{BASE_API}/doctor/treatment-plans/{plan_id}/sessions/{session_id}/done",
                             json={"actualNotes": TAG, "nextSessionIntervalDays": interval},
                             timeout=TIMEOUT), f"Hoàn thành buổi {session_id}")
    print(f"[INFO] Hoàn thành buổi {session_id}, hẹn sau {interval} ngày, "
          f"scheduledBookingId={s.get('scheduledBookingId')}")
    return s.get("scheduledBookingId")


def find_my_booking(patient, booking_id):
    """Tìm booking trong danh sách Lịch hẹn của tôi."""
    page = require(patient.get(f"{BASE_API}/patient/bookings", params={"size": 100}, timeout=TIMEOUT),
                   "Lấy Lịch hẹn của tôi")
    return next((b for b in page.get("content", []) if b["bookingId"] == booking_id), None)


def main():
    """Chạy các testcase H9 và in kết luận."""
    print("\nH9: LỊCH TÁI KHÁM TỰ ĐỘNG VÀ CHỌN GIỜ CHO TRẠNG THÁI 8\n")
    today = date.today()
    doctor_a, admin, patient, walk_in_id, plan_id, sessions = prepare_plan()
    results = []

    # TC1: có slot trong khoảng hẹn -> gắn slot ngay
    auto_target = today + timedelta(days=AUTO_INTERVAL_DAYS)
    auto_slot = prepare.approve_slot(admin, create_slot_on(doctor_a, auto_target, "TC1")["doctorScheduleId"])
    print("\nTC1: hẹn có slot trong khoảng")
    follow_a = mark_done(doctor_a, plan_id, sessions[0], AUTO_INTERVAL_DAYS)
    booking_a = find_my_booking(patient, follow_a) if follow_a else None
    if booking_a is None:
        check(results, "TC1 có booking tái khám", False, "không tìm thấy booking tái khám")
    else:
        work = booking_a.get("workDate")
        in_window = bool(work) and today < date.fromisoformat(work) and \
            abs((date.fromisoformat(work) - auto_target).days) <= 7
        check(results, "TC1 booking tái khám BOOKED(1) có slot",
              booking_a["bookingStatus"] == 1 and bool(booking_a.get("doctorScheduleId")),
              f"status={booking_a['bookingStatus']}, slot={booking_a.get('doctorScheduleId')}, "
              f"(trước bản sửa sẽ là 8)")
        check(results, "TC1 slot thuộc bác sĩ A, ngày trong mục tiêu +/- 7",
              in_window and booking_a.get("doctorStaffId") == auto_slot.get("doctorStaffId"),
              f"workDate={work}, target={auto_target}, slot script tạo={auto_slot['doctorScheduleId']}")

    # TC2: khoảng hẹn không có slot -> trạng thái 8
    print("\nTC2: hẹn vào khoảng bác sĩ chưa có slot")
    empty_interval = find_empty_interval(doctor_a)
    target_b = today + timedelta(days=empty_interval)
    follow_b = mark_done(doctor_a, plan_id, sessions[1], empty_interval)
    booking_b = find_my_booking(patient, follow_b) if follow_b else None

    # TC3: bệnh nhân thấy booking trạng thái 8
    print("\nTC3: Lịch hẹn của tôi")
    if booking_b is None:
        check(results, "TC2/TC3 booking trạng thái 8 hiện cho bệnh nhân", False,
              f"không thấy booking {follow_b} trong danh sách")
        return finish(results, doctor_a, patient, walk_in_id, plan_id, [follow_a, follow_b])
    check(results, "TC2 booking trạng thái 8, chưa có slot",
          booking_b["bookingStatus"] == 8 and not booking_b.get("doctorScheduleId"),
          f"status={booking_b['bookingStatus']}, suggestedDate={booking_b.get('suggestedDate')}")
    check(results, "TC3 có tên bác sĩ, tên kế hoạch, tên trạng thái",
          bool(booking_b.get("doctorName")) and booking_b.get("bookingStatusName") == "Chờ chọn giờ tái khám",
          f"doctorName={booking_b.get('doctorName')}, serviceName={booking_b.get('serviceName')}, "
          f"statusName={booking_b.get('bookingStatusName')}")

    # Tạo slot trong khoảng và ngoài khoảng sau khi booking đã ở trạng thái 8
    pick_date = target_b + timedelta(days=2)
    good_slot = prepare.approve_slot(admin, create_slot_on(doctor_a, pick_date, "trong khoảng")["doctorScheduleId"])
    far_slot = prepare.approve_slot(admin, create_slot_on(
        doctor_a, target_b + timedelta(days=10), "ngoài khoảng")["doctorScheduleId"])

    # TC4: lấy slot dời lịch
    print("\nTC4 đến TC7: bệnh nhân chọn giờ")
    r = patient.get(f"{BASE_API}/patient/bookings/{follow_b}/reschedule-slots",
                    params={"workDate": pick_date.isoformat()}, timeout=TIMEOUT)
    ids = [s["doctorScheduleId"] for s in (r.json().get("data") or [])] if r.status_code == 200 else []
    check(results, "TC4 reschedule-slots trả slot vừa tạo",
          r.status_code == 200 and good_slot["doctorScheduleId"] in ids, f"HTTP {r.status_code}, {len(ids)} slot")

    url = f"{BASE_API}/patient/bookings/{follow_b}/reschedule"
    # TC5: ngoài khoảng +/- 7
    r = patient.patch(url, json={"newDoctorScheduleId": far_slot["doctorScheduleId"]}, timeout=TIMEOUT)
    check(results, "TC5 slot ngoài khoảng +/- 7 bị từ chối", r.status_code == 400,
          f"HTTP {r.status_code}, {message(r)}")

    # TC6: slot của bác sĩ khác
    try:
        doctor_b = prepare.login(DOCTOR_B_PHONE, DOCTOR_B_PASSWORD, "bác sĩ B")
        other = prepare.approve_slot(admin, create_slot_on(doctor_b, pick_date, "bác sĩ B")["doctorScheduleId"])
        r = patient.patch(url, json={"newDoctorScheduleId": other["doctorScheduleId"]}, timeout=TIMEOUT)
        check(results, "TC6 slot bác sĩ khác bị từ chối", r.status_code == 400,
              f"HTTP {r.status_code}, {message(r)}")
    except (ScenarioError, prepare.ScenarioError) as exc:
        print(f"  [SKIP] TC6 không tạo được slot bác sĩ B: {exc}")

    # TC7: slot hợp lệ
    r = patient.patch(url, json={"newDoctorScheduleId": good_slot["doctorScheduleId"]}, timeout=TIMEOUT)
    data = r.json().get("data") if r.status_code == 200 else None
    check(results, "TC7 chọn giờ hợp lệ -> BOOKED(1), đúng slot",
          bool(data) and data.get("bookingStatus") == 1
          and data.get("doctorScheduleId") == good_slot["doctorScheduleId"],
          f"HTTP {r.status_code}, {message(r)}")
    print(f"  [INFO] slot trong khoảng: {good_slot['doctorScheduleId']}, ngoài khoảng: {far_slot['doctorScheduleId']}")

    return finish(results, doctor_a, patient, walk_in_id, plan_id, [follow_a, follow_b])


def finish(results, doctor_a, patient, walk_in_id, plan_id, follow_ids):
    """Dọn dữ liệu test, in SQL đối chiếu và kết luận."""
    print("\nDỌN DỮ LIỆU:")
    for bid in filter(None, follow_ids):
        r = patient.patch(f"{BASE_API}/patient/bookings/{bid}/cancel",
                          json={"cancelReason": TAG}, timeout=TIMEOUT)
        print(f"  [INFO] Huỷ booking tái khám {bid}: HTTP {r.status_code} ({message(r)})")
    r = doctor_a.patch(f"{BASE_API}/doctor/treatment-plans/{plan_id}/cancel", timeout=TIMEOUT)
    print(f"  [INFO] Huỷ kế hoạch {plan_id}: HTTP {r.status_code} ({message(r)})")
    r = doctor_a.post(f"{BASE_API}/doctor/bookings/{walk_in_id}/complete-without-charge",
                      json={"reason": "CONSULTATION_ONLY"},
                      headers={"Idempotency-Key": str(uuid4())}, timeout=TIMEOUT)
    print(f"  [INFO] Hoàn tất ca walk-in không thu: HTTP {r.status_code} ({message(r)})")

    ids = ", ".join(f"'{b}'" for b in filter(None, follow_ids))
    print("\nSQL SELECT READ-ONLY:\n")
    if ids:
        print("SELECT booking_id, booking_code, booking_status, doctor_schedule_id, suggested_date "
              f"FROM booking WHERE booking_id IN ({ids});")
        print("SELECT booking_id, old_status, new_status, note, created_at FROM booking_status_history "
              f"WHERE booking_id IN ({ids}) ORDER BY created_at;")
        print("SELECT title, content, reference_id, created_at FROM notification "
              f"WHERE reference_id IN ({ids}) ORDER BY created_at;")
    print(f"SELECT treatment_session_id, status, next_session_interval_days, scheduled_booking_id "
          f"FROM treatment_session WHERE treatment_plan_id = '{plan_id}';")

    passed = sum(results)
    print(f"\nKết quả: {passed}/{len(results)} testcase đạt")
    print("[PASS] H9 ĐÚNG" if results and all(results) else "[FAIL] CÓ TESTCASE KHÔNG ĐẠT")
    return 0 if results and all(results) else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, prepare.ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
