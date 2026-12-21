"""Bệnh nhân tự bỏ buổi tái khám trạng thái 8; walk-in không bị chặn bởi lịch cũ đã qua ngày.

Cách chạy từ thư mục gốc workspace:
    python .\\automation-test\\nghiep_vu\\test_follow_up_cancel_and_walkin.py

Precondition: Backend IntelliJ chạy bản code đã sửa PatientBookingServiceImpl.cancelBooking (cho huỷ trạng thái 8)
và BookingRepository.countActiveBookingByPatientStrict (lọc theo ngày).

Testcase:
- TC1: có lịch tái khám trạng thái 8 (buổi hẹn vào khoảng bác sĩ chưa có lịch).
- TC2: bệnh nhân tự huỷ lịch trạng thái 8 -> HTTP 200, booking CANCELLED(5).
- TC3: kế hoạch điều trị vẫn ACTIVE (bác sĩ huỷ kế hoạch sau đó vẫn được, HTTP 200).
- TC4: hồi quy walk-in: hồ sơ đang có lịch BOOKED ngày tương lai -> lễ tân tạo walk-in bị chặn 409.
Không tạo được lịch BOOKED ở ngày đã qua bằng API, nên trường hợp "lịch cũ quá ngày không chặn walk-in"
cần đối chiếu bằng SQL SELECT in ở cuối (đếm theo đúng điều kiện mới).

Dữ liệu tạo ra: hồ sơ H9_FOLLOW_UP_TEST mới, ca walk-in, kế hoạch IMPLANT (prepare_plan của H9),
slot Chủ nhật tới và slot hôm nay của bác sĩ A, một lịch của hồ sơ CANVAS_TEST_01. Cuối script: huỷ lịch,
huỷ kế hoạch, hoàn tất ca walk-in không thu.
"""

import sys
from datetime import date
from uuid import uuid4

import requests

import booking_canvas_common as common
import prepare_queue_bookings as prepare
import test_h9_follow_up_slot as h9


def main():
    print("\nBỎ BUỔI TÁI KHÁM TRẠNG THÁI 8 VÀ WALK-IN KHÔNG BỊ LỊCH CŨ CHẶN\n")
    doctor_a, admin, patient, walk_in_id, plan_id, sessions = h9.prepare_plan()
    receptionist = prepare.login(h9.RECEPTIONIST_PHONE, h9.RECEPTIONIST_PASSWORD, "lễ tân (TC4)")
    results = []

    print("\nTC1 đến TC3: bệnh nhân bỏ buổi tái khám")
    follow_id = h9.mark_done(doctor_a, plan_id, sessions[0], h9.find_empty_interval(doctor_a))
    booking = h9.find_my_booking(patient, follow_id) if follow_id else None
    h9.check(results, "TC1 có lịch tái khám trạng thái 8",
             bool(booking) and booking["bookingStatus"] == 8,
             f"bookingId={follow_id}, status={booking and booking['bookingStatus']}")

    r = patient.patch(f"{h9.BASE_API}/patient/bookings/{follow_id}/cancel",
                      json={"cancelReason": h9.TAG}, timeout=h9.TIMEOUT)
    after = h9.find_my_booking(patient, follow_id)
    h9.check(results, "TC2 bệnh nhân tự huỷ lịch trạng thái 8",
             r.status_code == 200 and bool(after) and after["bookingStatus"] == 5,
             f"HTTP {r.status_code}, {h9.message(r)}, status={after and after['bookingStatus']}")

    r = doctor_a.patch(f"{h9.BASE_API}/doctor/treatment-plans/{plan_id}/cancel", timeout=h9.TIMEOUT)
    h9.check(results, "TC3 kế hoạch vẫn ACTIVE sau khi bỏ buổi (huỷ kế hoạch được)",
             r.status_code == 200, f"HTTP {r.status_code}, {h9.message(r)}")

    print("\nTC4: hồi quy walk-in")
    profile = common.ensure_profiles(patient, "CANVAS_TEST_", 1)[0]
    future_slot = common.create_approved_slot(doctor_a, admin, common.find_free_sunday(), prepare.SERVICE_ID, 2,
                                              "lịch tương lai")
    created = common.require(common.call(patient.post, f"{h9.BASE_API}/patient/bookings", json={
        "patientProfileId": profile["patientProfileId"],
        "doctorScheduleId": future_slot["doctorScheduleId"],
        "bookingType": 1,
        "serviceId": prepare.SERVICE_ID,
        "workDate": future_slot["workDate"],
        "note": h9.TAG,
    }, headers={"Idempotency-Key": str(uuid4())}), "Đặt lịch tương lai", statuses=(201,))
    today_slot = prepare.approve_slot(admin, h9.create_slot_on(doctor_a, date.today(), "hôm nay")["doctorScheduleId"])
    key = str(uuid4())
    r = receptionist.post(f"{h9.BASE_API}/receptionist/bookings", json={
        "patientProfileId": profile["patientProfileId"],
        "doctorScheduleId": today_slot["doctorScheduleId"],
        "note": h9.TAG,
    }, headers={"Idempotency-Key": key}, timeout=h9.TIMEOUT)
    h9.check(results, "TC4 hồ sơ có lịch BOOKED tương lai vẫn bị chặn walk-in",
             r.status_code == 409, f"HTTP {r.status_code}, {h9.message(r)}, key={key}")
    if r.status_code in (200, 201):
        print(f"  [WARN] Walk-in ngoài ý muốn đã tạo: {r.json().get('data', {}).get('bookingId')}")

    print("\nDỌN DỮ LIỆU:")
    common.cancel_patient_booking(patient, created["bookingId"], h9.TAG)
    r = doctor_a.post(f"{h9.BASE_API}/doctor/bookings/{walk_in_id}/complete-without-charge",
                      json={"reason": "CONSULTATION_ONLY"},
                      headers={"Idempotency-Key": str(uuid4())}, timeout=h9.TIMEOUT)
    print(f"  [INFO] Hoàn tất ca walk-in không thu: HTTP {r.status_code} ({h9.message(r)})")

    print("\nSQL SELECT READ-ONLY:\n")
    print(f"SELECT booking_id, booking_status, cancel_reason FROM booking WHERE booking_id = '{follow_id}';")
    print(f"SELECT cancel_count FROM account WHERE phone_number = '{h9.PATIENT_PHONE}';")
    print("-- Bệnh nhân còn lịch cũ quá ngày (trước đây chặn walk-in, giờ không chặn):")
    print("SELECT p.patient_id, b.booking_code, b.booking_status, ds.work_date FROM booking b "
          "JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id "
          "JOIN patient p ON p.patient_id = pp.patient_id "
          "LEFT JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id "
          "WHERE (b.booking_status = 1 AND ds.work_date < CURRENT_DATE) "
          "OR (b.booking_status IN (2, 3) AND ds.work_date < CURRENT_DATE);")

    passed = sum(results)
    print(f"\nKết quả: {passed}/{len(results)} testcase đạt")
    print("[PASS] BỎ BUỔI TÁI KHÁM VÀ WALK-IN ĐÚNG" if results and all(results) else "[FAIL] CÓ TESTCASE KHÔNG ĐẠT")
    return 0 if results and all(results) else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (h9.ScenarioError, prepare.ScenarioError, common.ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
