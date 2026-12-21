"""Chuẩn bị dữ liệu để kiểm tay trên giao diện: thông báo "Cần chọn giờ tái khám" mở thẳng modal chọn giờ.

Cách chạy từ thư mục gốc workspace:
    python .\\automation-test\\nghiep_vu\\prepare_follow_up_pick_ui.py            (tạo dữ liệu)
    python .\\automation-test\\nghiep_vu\\prepare_follow_up_pick_ui.py --cleanup  (dọn sau khi kiểm xong)

Tạo ra (dùng lại các hàm của test_h9_follow_up_slot.py):
- Một hồ sơ người thân H9_FOLLOW_UP_TEST mới trong tài khoản 0901111002, một ca walk-in với bác sĩ A,
  một kế hoạch IMPLANT, một buổi hoàn thành hẹn vào khoảng bác sĩ chưa có lịch.
- Kết quả: một booking trạng thái 8 (chờ chọn giờ) và thông báo "Cần chọn giờ tái khám".
- Hai slot đã duyệt của bác sĩ A trong khoảng mục tiêu +/- 7 để modal có giờ chọn.
Dữ liệu KHÔNG bị dọn ở lần chạy đầu. ID lưu ở file .follow_up_pick_ui_state.json cạnh script.
--cleanup: huỷ booking tái khám (dù đã chọn giờ hay chưa), huỷ kế hoạch, hoàn tất ca walk-in không thu.
"""

import json
import sys
from datetime import timedelta
from pathlib import Path
from uuid import uuid4

import prepare_queue_bookings as prepare
import test_h9_follow_up_slot as h9

STATE_FILE = Path(__file__).with_name(".follow_up_pick_ui_state.json")


def create():
    """Tạo booking trạng thái 8 kèm slot trong khoảng cho phép, giữ lại để kiểm trên giao diện."""
    print("\nCHUẨN BỊ: LỊCH TÁI KHÁM CHỜ CHỌN GIỜ CHO KIỂM TAY GIAO DIỆN\n")
    doctor_a, admin, patient, walk_in_id, plan_id, sessions = h9.prepare_plan()
    interval = h9.find_empty_interval(doctor_a)
    follow_id = h9.mark_done(doctor_a, plan_id, sessions[0], interval)
    booking = h9.find_my_booking(patient, follow_id) if follow_id else None
    if not booking or booking.get("bookingStatus") != 8:
        print(f"[FAIL] Không có booking trạng thái 8: {booking}")
        return 1
    target = h9.date.today() + timedelta(days=interval)
    slots = []
    for offset in (-1, 2):
        slot = prepare.approve_slot(admin, h9.create_slot_on(doctor_a, target + timedelta(days=offset),
                                                              f"mục tiêu {offset:+d}")["doctorScheduleId"])
        slots.append(slot["doctorScheduleId"])
    STATE_FILE.write_text(json.dumps({
        "walkInId": walk_in_id, "planId": plan_id, "followUpBookingId": follow_id, "slotIds": slots,
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n[OK] Booking tái khám trạng thái 8: {follow_id}, ngày gợi ý {booking.get('suggestedDate')}")
    print(f"[INFO] Slot trong khoảng: {', '.join(slots)}")
    print(f"[INFO] Mở trên giao diện: http://localhost:5173/patient/bookings?pick={follow_id}")
    print(f"[INFO] Đã lưu ID vào {STATE_FILE.name}; kiểm xong chạy lại script với --cleanup")
    print("\nSQL SELECT READ-ONLY:\n")
    print(f"SELECT booking_id, booking_status, suggested_date, doctor_schedule_id FROM booking "
          f"WHERE booking_id = '{follow_id}';")
    print(f"SELECT title, reference_id, created_at FROM notification WHERE reference_id = '{follow_id}';")
    return 0


def cleanup():
    """Dọn dữ liệu đã tạo theo file trạng thái."""
    if not STATE_FILE.exists():
        print("[INFO] Không có file trạng thái, không có gì để dọn")
        return 0
    state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
    doctor_a = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ A")
    patient = prepare.login(h9.PATIENT_PHONE, prepare.PATIENT_PASSWORD, "bệnh nhân B")
    print("\nDỌN DỮ LIỆU:")
    # Booking có thể đã bị huỷ trên giao diện (Bỏ buổi tái khám): khi đó HTTP 400 là bình thường
    r = patient.patch(f"{h9.BASE_API}/patient/bookings/{state['followUpBookingId']}/cancel",
                      json={"cancelReason": h9.TAG}, timeout=h9.TIMEOUT)
    print(f"  [INFO] Huỷ booking tái khám {state['followUpBookingId']}: HTTP {r.status_code} ({h9.message(r)})")
    r = doctor_a.patch(f"{h9.BASE_API}/doctor/treatment-plans/{state['planId']}/cancel", timeout=h9.TIMEOUT)
    print(f"  [INFO] Huỷ kế hoạch {state['planId']}: HTTP {r.status_code} ({h9.message(r)})")
    r = doctor_a.post(f"{h9.BASE_API}/doctor/bookings/{state['walkInId']}/complete-without-charge",
                      json={"reason": "CONSULTATION_ONLY"},
                      headers={"Idempotency-Key": str(uuid4())}, timeout=h9.TIMEOUT)
    print(f"  [INFO] Hoàn tất ca walk-in không thu: HTTP {r.status_code} ({h9.message(r)})")
    STATE_FILE.unlink()
    return 0


if __name__ == "__main__":
    try:
        sys.exit(cleanup() if "--cleanup" in sys.argv else create())
    except Exception as exc:  # in lỗi gọn cho người chạy script
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
