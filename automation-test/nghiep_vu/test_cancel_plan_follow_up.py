"""Huỷ kế hoạch điều trị thì huỷ luôn lịch tái khám chưa khám của các buổi.

Cách chạy từ thư mục gốc workspace:
    python .\\automation-test\\nghiep_vu\\test_cancel_plan_follow_up.py

Precondition: Backend IntelliJ chạy bản code có cancelPendingFollowUps trong TreatmentPlanServiceImpl.

Testcase:
- TC1: buổi 1 hẹn vào khoảng có slot -> booking tái khám BOOKED(1) giữ một chỗ của slot.
- TC2: buổi 2 hẹn vào khoảng chưa có slot -> booking trạng thái 8.
- TC3: bác sĩ huỷ kế hoạch -> HTTP 200.
- TC4: booking của buổi 1 chuyển CANCELLED(5).
- TC5: booking của buổi 2 (trạng thái 8) chuyển CANCELLED(5), không còn treo trong Lịch hẹn của tôi.
- TC6: slot của buổi 1 được trả chỗ (currentSlots giảm 1).
- TC7: thông báo huỷ kế hoạch có nhắc mã lịch tái khám đã huỷ.

Dữ liệu tạo ra: dùng lại prepare_plan của test_h9_follow_up_slot.py (hồ sơ H9_FOLLOW_UP_TEST mới, ca walk-in,
kế hoạch IMPLANT 2 buổi) và một slot đã duyệt của bác sĩ A. Cuối script hoàn tất ca walk-in không thu.
"""

import sys
from datetime import date, timedelta
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare
import test_h9_follow_up_slot as h9


def slot_current(doctor, slot):
    """Đọc currentSlots của slot qua API lịch tháng của bác sĩ."""
    d = date.fromisoformat(slot["workDate"])
    items = h9.require(doctor.get(f"{h9.BASE_API}/doctor/schedules/my",
                                  params={"year": d.year, "month": d.month}, timeout=h9.TIMEOUT),
                       "Lấy lịch bác sĩ") or []
    found = next((s for s in items if s["doctorScheduleId"] == slot["doctorScheduleId"]), None)
    return found.get("currentSlots") if found else None


def main():
    print("\nHUỶ KẾ HOẠCH ĐIỀU TRỊ KÉO THEO LỊCH TÁI KHÁM CHƯA KHÁM\n")
    doctor_a, admin, patient, walk_in_id, plan_id, sessions = h9.prepare_plan()
    results = []

    auto_target = date.today() + timedelta(days=h9.AUTO_INTERVAL_DAYS)
    auto_slot = prepare.approve_slot(admin, h9.create_slot_on(doctor_a, auto_target, "TC1")["doctorScheduleId"])

    print("\nCHUẨN BỊ HAI LỊCH TÁI KHÁM")
    follow_a = h9.mark_done(doctor_a, plan_id, sessions[0], h9.AUTO_INTERVAL_DAYS)
    booking_a = h9.find_my_booking(patient, follow_a) if follow_a else None
    h9.check(results, "TC1 buổi 1 có lịch tái khám BOOKED(1)",
             bool(booking_a) and booking_a["bookingStatus"] == 1,
             f"bookingId={follow_a}, status={booking_a and booking_a['bookingStatus']}, "
             f"slot={booking_a and booking_a.get('doctorScheduleId')}")
    used_slot = {"doctorScheduleId": booking_a.get("doctorScheduleId"), "workDate": booking_a.get("workDate")} \
        if booking_a and booking_a.get("doctorScheduleId") else auto_slot
    before = slot_current(doctor_a, used_slot)

    empty_interval = h9.find_empty_interval(doctor_a)
    follow_b = h9.mark_done(doctor_a, plan_id, sessions[1], empty_interval)
    booking_b = h9.find_my_booking(patient, follow_b) if follow_b else None
    h9.check(results, "TC2 buổi 2 có lịch tái khám trạng thái 8",
             bool(booking_b) and booking_b["bookingStatus"] == 8,
             f"bookingId={follow_b}, status={booking_b and booking_b['bookingStatus']}")

    print("\nHUỶ KẾ HOẠCH")
    r = doctor_a.patch(f"{h9.BASE_API}/doctor/treatment-plans/{plan_id}/cancel", timeout=h9.TIMEOUT)
    h9.check(results, "TC3 bác sĩ huỷ kế hoạch", r.status_code == 200, f"HTTP {r.status_code}, {h9.message(r)}")

    after_a = h9.find_my_booking(patient, follow_a) if follow_a else None
    after_b = h9.find_my_booking(patient, follow_b) if follow_b else None
    h9.check(results, "TC4 lịch tái khám buổi 1 chuyển CANCELLED(5)",
             bool(after_a) and after_a["bookingStatus"] == 5,
             f"status={after_a and after_a['bookingStatus']}, lý do={after_a and after_a.get('cancelReason')}")
    h9.check(results, "TC5 lịch trạng thái 8 chuyển CANCELLED(5)",
             bool(after_b) and after_b["bookingStatus"] == 5,
             f"status={after_b and after_b['bookingStatus']}")
    after = slot_current(doctor_a, used_slot)
    h9.check(results, "TC6 slot buổi 1 được trả chỗ",
             before is not None and after is not None and after == before - 1,
             f"currentSlots {before} -> {after}, slot={used_slot['doctorScheduleId']}")

    notes = h9.require(patient.get(f"{h9.BASE_API}/patient/notifications", timeout=h9.TIMEOUT),
                       "Lấy thông báo") or []
    cancel_note = next((n for n in notes if n.get("referenceId") == plan_id
                        and n.get("title") == "Kế hoạch điều trị đã bị huỷ"), None)
    codes = [b["bookingCode"] for b in (booking_a, booking_b) if b]
    h9.check(results, "TC7 thông báo nhắc mã lịch tái khám đã huỷ",
             bool(cancel_note) and all(c in cancel_note.get("content", "") for c in codes),
             cancel_note.get("content") if cancel_note else "không thấy thông báo")

    print("\nDỌN DỮ LIỆU:")
    r = doctor_a.post(f"{h9.BASE_API}/doctor/bookings/{walk_in_id}/complete-without-charge",
                      json={"reason": "CONSULTATION_ONLY"},
                      headers={"Idempotency-Key": str(uuid4())}, timeout=h9.TIMEOUT)
    print(f"  [INFO] Hoàn tất ca walk-in không thu: HTTP {r.status_code} ({h9.message(r)})")

    ids = ", ".join(f"'{b}'" for b in (follow_a, follow_b) if b)
    print("\nSQL SELECT READ-ONLY:\n")
    if ids:
        print(f"SELECT booking_id, booking_code, booking_status, cancel_reason, doctor_schedule_id "
              f"FROM booking WHERE booking_id IN ({ids});")
        print(f"SELECT booking_id, old_status, new_status, note FROM booking_status_history "
              f"WHERE booking_id IN ({ids}) ORDER BY created_at;")
    print(f"SELECT doctor_schedule_id, current_slots, max_slots, status FROM doctor_schedule "
          f"WHERE doctor_schedule_id = '{used_slot['doctorScheduleId']}';")

    passed = sum(results)
    print(f"\nKết quả: {passed}/{len(results)} testcase đạt")
    print("[PASS] HUỶ KẾ HOẠCH KÉO THEO LỊCH TÁI KHÁM" if results and all(results)
          else "[FAIL] CÓ TESTCASE KHÔNG ĐẠT")
    return 0 if results and all(results) else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (h9.ScenarioError, prepare.ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
