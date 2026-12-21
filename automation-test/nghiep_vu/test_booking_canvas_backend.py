"""Đợt 1 và 2 kế hoạch canvas: C1, Idempotency-Key khi đặt lịch, API tóm tắt lịch theo khoảng ngày.

Cách chạy từ thư mục gốc workspace:
    python .\\automation-test\\nghiep_vu\\test_booking_canvas_backend.py

Precondition: Backend IntelliJ chạy bản code có đợt 1 và 2 tại localhost:8080; tài khoản seed Admin 0900000001,
bác sĩ A 0911111333 (khoa có dịch vụ Tư vấn tổng quát), bệnh nhân B 0901111002.

Testcase:
- TC1 availability 62 ngày: 200, ngày tăng dần, slotCount > 0, earliest khớp ngày đầu tiên.
- TC2 availability: slotCount ngày sớm nhất bằng số khung chưa qua giờ của API slots ngày đó.
- TC3 availability: xin 200 ngày thì toDate bị giới hạn còn 62 ngày.
- TC4 C1: lịch tư vấn chọn khung muộn hơn thì lịch thật đúng khung đó (bản cũ tự gán khung khác).
- TC5 idempotency: gửi lại cùng key cùng nội dung trả cùng bookingId, slot chỉ giảm 1 chỗ.
- TC6 idempotency: cùng key nhưng nội dung khác trả 409.
- TC7 khung không thuộc dịch vụ đã chọn trả 400.

Dữ liệu tạo ra: 3 slot đã duyệt của bác sĩ A vào Chủ nhật gần nhất, tối đa 3 hồ sơ người thân CANVAS_TEST_xx
trong tài khoản bệnh nhân B (dùng lại ở lần chạy sau), 2 booking (huỷ ở cuối script).
"""

import sys
from datetime import date, timedelta
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare
from booking_canvas_common import (BASE_API, PATIENT_PHONE, ScenarioError, call, cancel_patient_booking, check,
                                   create_approved_slot, ensure_profiles, find_free_sunday, message, require)

CONSULT_TYPE = 3
TAG = "CANVAS_TEST"


def remaining(service_id, slot):
    """Số chỗ còn lại của một slot qua API công khai; slot đầy thì không còn trong danh sách (0)."""
    items = require(call(requests.get, f"{BASE_API}/public/booking/slots", params={
        "serviceId": service_id, "workDate": slot["workDate"]}), "Lấy slot công khai") or []
    found = next((s for s in items if s["doctorScheduleId"] == slot["doctorScheduleId"]), None)
    return found["remainingSlots"] if found else 0


def book(patient, key, **payload):
    """Gửi POST /patient/bookings kèm Idempotency-Key."""
    return call(patient.post, f"{BASE_API}/patient/bookings", json=payload, headers={"Idempotency-Key": key})


def main():
    print("\nKẾ HOẠCH CANVAS ĐỢT 1 VÀ 2: C1, IDEMPOTENCY, AVAILABILITY\n")
    results = []
    created_bookings = []

    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ A")
    patient = prepare.login(PATIENT_PHONE, prepare.PATIENT_PASSWORD, "bệnh nhân B")
    profile_doc = require(call(doctor.get, f"{BASE_API}/doctor/profile"), "Hồ sơ bác sĩ A")
    staff_id = profile_doc.get("staffId")
    services = require(call(requests.get, f"{BASE_API}/public/booking/services"), "Dịch vụ") or []
    dept = [s for s in services if s.get("departmentId") == profile_doc.get("departmentId")]
    consult = next((s for s in dept if s.get("serviceType") == CONSULT_TYPE), None)
    normal = next((s for s in dept if s.get("serviceType") != CONSULT_TYPE), None)
    if not consult or not normal:
        raise ScenarioError("Khoa bác sĩ A cần có một dịch vụ tư vấn và một dịch vụ thường")
    print(f"[INFO] Bác sĩ A staffId={staff_id}; tư vấn={consult['serviceName']} ({consult['serviceId']}); "
          f"thường={normal['serviceName']} ({normal['serviceId']})")

    # TC1 đến TC3: availability
    print("\nTC1 đến TC3: API tóm tắt lịch")
    today = date.today()
    r = call(requests.get, f"{BASE_API}/public/booking/availability", params={
        "serviceId": normal["serviceId"], "fromDate": today.isoformat(),
        "toDate": (today + timedelta(days=61)).isoformat(), "doctorStaffId": staff_id})
    summary = r.json().get("data") if r.status_code == 200 else None
    days = (summary or {}).get("days") or []
    dates = [d["workDate"] for d in days]
    check(results, "TC1 availability 62 ngày hợp lệ",
          r.status_code == 200 and dates == sorted(dates) and all(d["slotCount"] > 0 for d in days)
          and (not days or summary.get("earliestDate") == days[0]["workDate"]),
          f"HTTP {r.status_code}, {len(days)} ngày có lịch, earliest={summary and summary.get('earliestDate')} "
          f"{summary and summary.get('earliestTime')}, lastOpenDate={summary and summary.get('lastOpenDate')}")
    if days:
        first = days[0]
        slots = require(call(requests.get, f"{BASE_API}/public/booking/slots", params={
            "serviceId": normal["serviceId"], "workDate": first["workDate"], "doctorStaffId": staff_id}),
            "Slot ngày sớm nhất") or []
        from datetime import datetime
        now = datetime.now()
        open_count = sum(1 for s in slots
                         if datetime.fromisoformat(f"{s['workDate']}T{s['startTime']}") > now)
        check(results, "TC2 slotCount khớp API slots", open_count == first["slotCount"],
              f"availability={first['slotCount']}, slots chưa qua giờ={open_count}, ngày {first['workDate']}")
    else:
        print("  [SKIP] TC2: bác sĩ A chưa có lịch dịch vụ này trong 62 ngày")
    r = call(requests.get, f"{BASE_API}/public/booking/availability", params={
        "serviceId": normal["serviceId"], "fromDate": today.isoformat(),
        "toDate": (today + timedelta(days=200)).isoformat()})
    to_date = (r.json().get("data") or {}).get("toDate") if r.status_code == 200 else None
    check(results, "TC3 khoảng ngày bị giới hạn 62 ngày",
          to_date == (today + timedelta(days=61)).isoformat(), f"HTTP {r.status_code}, toDate={to_date}")

    # Chuẩn bị slot và hồ sơ
    print("\nCHUẨN BỊ")
    sunday = find_free_sunday()
    consult_early = create_approved_slot(doctor, admin, sunday, consult["serviceId"], 3, "tư vấn sớm")
    consult_late = create_approved_slot(doctor, admin, sunday, consult["serviceId"], 3, "tư vấn muộn")
    normal_slot = create_approved_slot(doctor, admin, sunday, normal["serviceId"], 3, "dịch vụ thường")
    p1, p2, p3 = ensure_profiles(patient, f"{TAG}_", 3)

    try:
        # TC4: C1
        print("\nTC4: lịch tư vấn dùng đúng khung đã chọn")
        key4 = str(uuid4())
        r = book(patient, key4, doctorScheduleId=consult_late["doctorScheduleId"], workDate=sunday.isoformat(),
                 patientProfileId=p1["patientProfileId"], serviceId=consult["serviceId"], bookingType=0, note=TAG)
        data = r.json().get("data") if r.status_code == 201 else None
        if data:
            created_bookings.append(data["bookingId"])
        check(results, "TC4 C1 lịch tư vấn đúng khung muộn đã chọn",
              bool(data) and data.get("doctorScheduleId") == consult_late["doctorScheduleId"],
              f"HTTP {r.status_code}, chọn={consult_late['doctorScheduleId']} ({consult_late['startTime'][:5]}), "
              f"nhận={data and data.get('doctorScheduleId')} {data and data.get('startTime')}, key={key4}"
              + ("" if data else f", {message(r)}"))
        print(f"  [INFO] Khung tư vấn sớm (không chọn): {consult_early['doctorScheduleId']} {consult_early['startTime'][:5]}")

        # TC5, TC6: idempotency
        print("\nTC5, TC6: Idempotency-Key")
        key5 = str(uuid4())
        payload = dict(doctorScheduleId=normal_slot["doctorScheduleId"], workDate=sunday.isoformat(),
                       patientProfileId=p2["patientProfileId"], serviceId=normal["serviceId"], bookingType=1, note=TAG)
        before = remaining(normal["serviceId"], normal_slot)
        r1 = book(patient, key5, **payload)
        r2 = book(patient, key5, **payload)
        after = remaining(normal["serviceId"], normal_slot)
        id1 = r1.json().get("data", {}).get("bookingId") if r1.status_code == 201 else None
        id2 = r2.json().get("data", {}).get("bookingId") if r2.status_code == 201 else None
        if id1:
            created_bookings.append(id1)
        check(results, "TC5 gửi lại cùng key trả cùng booking, slot chỉ giảm 1",
              bool(id1) and id1 == id2 and before - after == 1,
              f"HTTP {r1.status_code}/{r2.status_code}, bookingId {id1} / {id2}, còn chỗ {before} -> {after}, key={key5}")
        r3 = book(patient, key5, **{**payload, "note": TAG + " khác"})
        check(results, "TC6 cùng key khác nội dung bị từ chối", r3.status_code == 409,
              f"HTTP {r3.status_code}, {message(r3)}")

        # TC7: khung không thuộc dịch vụ
        print("\nTC7: khung không thuộc dịch vụ đã chọn")
        r = book(patient, str(uuid4()), doctorScheduleId=normal_slot["doctorScheduleId"], workDate=sunday.isoformat(),
                 patientProfileId=p3["patientProfileId"], serviceId=consult["serviceId"], bookingType=0)
        if r.status_code == 201:
            created_bookings.append(r.json()["data"]["bookingId"])
        check(results, "TC7 khung khác dịch vụ bị từ chối", r.status_code == 400, f"HTTP {r.status_code}, {message(r)}")
    finally:
        print("\nDỌN DỮ LIỆU:")
        for bid in created_bookings:
            cancel_patient_booking(patient, bid, TAG)

    ids = ", ".join(f"'{b}'" for b in created_bookings) or "''"
    print("\nSQL SELECT READ-ONLY:\n")
    print(f"SELECT booking_id, booking_code, booking_status, doctor_schedule_id FROM booking WHERE booking_id IN ({ids});")
    print("SELECT idempotency_key, command_type, status, resource_id FROM idempotency_record "
          "WHERE command_type = 'PATIENT_CREATE_BOOKING' ORDER BY created_at DESC LIMIT 5;")
    print(f"SELECT doctor_schedule_id, start_time, current_slots, max_slots FROM doctor_schedule "
          f"WHERE doctor_schedule_id IN ('{consult_early['doctorScheduleId']}', '{consult_late['doctorScheduleId']}', "
          f"'{normal_slot['doctorScheduleId']}');")

    passed = sum(results)
    print(f"\nKết quả: {passed}/{len(results)} testcase đạt")
    print("[PASS] ĐỢT 1 VÀ 2 ĐÚNG" if results and all(results) else "[FAIL] CÓ TESTCASE KHÔNG ĐẠT")
    return 0 if results and all(results) else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, prepare.ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
