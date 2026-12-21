"""BR-007: người đến trễ xếp theo giờ tới, dời lịch khẩn cấp chỉ sang khung sau cùng dịch vụ và tính lại trễ.

Script chạy 2 pha vì cần thời gian thật trôi qua để có người trễ:
    python .\\automation-test\\nghiep_vu\\test_late_arrival_queue.py --setup     (tạo 4 slot hôm nay và đặt 3 lịch A, B, C)
    python .\\automation-test\\nghiep_vu\\test_late_arrival_queue.py --checkin   (chạy khi đã tới giờ khung S2, trước giờ khung S3)
    python .\\automation-test\\nghiep_vu\\test_late_arrival_queue.py --cleanup   (chỉ cần nếu pha --checkin không chạy được)

Precondition: Backend IntelliJ chạy bản code có QueueQueryServiceImpl.sortTime,
DoctorScheduleRepository.findAvailableSlotsForEmergencyReschedule (lọc dịch vụ và giờ) và
QueueCommandService.recomputeLateness.

Bối cảnh: bác sĩ A có 3 khung liên tiếp hôm nay S1 < S2 < S3 cùng dịch vụ, và một khung SX dịch vụ khác.
A hẹn S1, B hẹn S2, C hẹn S3. Pha --checkin chạy trong khung S2: B check-in trước, rồi A (trễ hơn 10 phút), rồi C.

Testcase pha --checkin:
- TC1: A có cờ trễ, lateMinutes > 10.
- TC2: hàng đợi bác sĩ A: B đứng trước A (bản cũ A đứng trước vì xếp theo giờ hẹn S1), C đứng sau A.
- TC3: danh sách slot dời khẩn cấp của A có S3, không có S2 (đã bắt đầu) và không có SX (khác dịch vụ).
- TC4: dời A sang S2 (đã bắt đầu) -> 400.
- TC5: dời A sang SX (khác dịch vụ) -> 400.
- TC6: dời A sang S3 -> 200, cờ trễ của A được tính lại thành false, lateMinutes = 0.
Cuối pha: lễ tân đưa A, B, C ra khỏi hàng đợi (cancel-after-check-in), slot được trả chỗ.

Dữ liệu tạo ra: 4 slot đã duyệt hôm nay của bác sĩ A, tối đa 3 hồ sơ người thân LATE_TEST_xx trong tài khoản
bệnh nhân B (dùng lại ở lần chạy sau), 3 booking. ID lưu ở .late_arrival_state.json cạnh script.
"""

import json
import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import requests

import booking_canvas_common as common
import prepare_queue_bookings as prepare
import test_h9_follow_up_slot as h9

STATE_FILE = Path(__file__).with_name(".late_arrival_state.json")
TAG = "LATE_ARRIVAL_TEST"
CONSULT_TYPE = 3
BASE_API = h9.BASE_API


def login_all():
    """Đăng nhập bác sĩ A, Admin, bệnh nhân B và lễ tân."""
    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ A")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    patient = prepare.login(h9.PATIENT_PHONE, prepare.PATIENT_PASSWORD, "bệnh nhân B")
    receptionist = prepare.login(h9.RECEPTIONIST_PHONE, h9.RECEPTIONIST_PASSWORD, "lễ tân")
    return doctor, admin, patient, receptionist


def next_boundary(after):
    """Mốc :00 hoặc :30 đầu tiên sau thời điểm after."""
    base = after.replace(second=0, microsecond=0)
    minute = 30 if base.minute < 30 else 60
    return base.replace(minute=0) + timedelta(minutes=minute)


def reusable_slot(doctor, service_id, start):
    """Slot đã duyệt, chưa ai giữ chỗ, đúng giờ và dịch vụ (do lần chạy trước bị dừng giữa chừng)."""
    items = common.require(common.call(doctor.get, f"{BASE_API}/doctor/schedules/my",
                                       params={"year": start.year, "month": start.month}), "Lịch bác sĩ") or []
    return next((s for s in items if s.get("workDate") == start.date().isoformat()
                 and str(s.get("startTime", ""))[:5] == start.strftime("%H:%M")
                 and s.get("serviceId") == service_id and s.get("currentSlots") == 0
                 and s.get("confirmStatus") == 2 and s.get("active", True)), None)


def create_slot_from(doctor, admin, room, service_id, start, label):
    """Tạo và duyệt slot 30 phút hôm nay tại mốc trống đầu tiên từ start trở đi (khung cuối ngày kết thúc 23:59)."""
    t = start
    day_end = datetime.combine(date.today(), datetime.min.time()).replace(hour=23, minute=59)
    while t < day_end:
        end = min(t + timedelta(minutes=30), day_end)
        r = common.call(doctor.post, f"{BASE_API}/doctor/schedules", json={
            "serviceId": service_id, "roomId": room["roomId"], "workDate": t.date().isoformat(),
            "startTime": t.strftime("%H:%M:00"), "endTime": end.strftime("%H:%M:00"), "maxSlots": 2,
        })
        if r.status_code == 200:
            slot = r.json()["data"]
            prepare.approve_slot(admin, slot["doctorScheduleId"])
            print(f"[OK] Slot {label}: {t:%H:%M}, service={service_id}, id={slot['doctorScheduleId']}")
            return slot, t
        if r.status_code != 409:
            raise common.ScenarioError(f"Tạo slot {label}: HTTP {r.status_code}, {common.message(r)}")
        reused = reusable_slot(doctor, service_id, t)
        if reused:
            print(f"[OK] Dùng lại slot {label}: {t:%H:%M}, service={service_id}, id={reused['doctorScheduleId']}")
            return reused, t
        t = end
    raise common.ScenarioError(f"Hôm nay không còn khung trống cho slot {label}")


def setup():
    """Pha 1: tạo slot hôm nay và đặt lịch A, B, C."""
    if STATE_FILE.exists():
        print(f"[FAIL] Đã có {STATE_FILE.name}; chạy --checkin hoặc --cleanup trước")
        return 1
    print("\nPHA 1: CHUẨN BỊ LỊCH ĐẾN TRỄ\n")
    doctor, admin, patient, _ = login_all()
    profile_doc = common.require(common.call(doctor.get, f"{BASE_API}/doctor/profile"), "Hồ sơ bác sĩ A")
    services = common.require(common.call(requests.get, f"{BASE_API}/public/booking/services"), "Dịch vụ") or []
    other = next((s for s in services if s.get("departmentId") == profile_doc.get("departmentId")
                  and s.get("serviceId") != prepare.SERVICE_ID and s.get("serviceType") != CONSULT_TYPE), None)
    if not other:
        raise common.ScenarioError("Khoa bác sĩ A cần thêm một dịch vụ thường khác dịch vụ 1")
    room = prepare.find_room_for_doctor(doctor)

    s1, t1 = create_slot_from(doctor, admin, room, prepare.SERVICE_ID, next_boundary(datetime.now() + timedelta(minutes=2)), "S1")
    s2, t2 = create_slot_from(doctor, admin, room, prepare.SERVICE_ID, t1 + timedelta(minutes=30), "S2")
    s3, t3 = create_slot_from(doctor, admin, room, prepare.SERVICE_ID, t2 + timedelta(minutes=30), "S3")
    sx, tx = create_slot_from(doctor, admin, room, other["serviceId"], t3 + timedelta(minutes=30), "SX khác dịch vụ")

    profiles = common.ensure_profiles(patient, "LATE_TEST_", 3)
    bookings = {}
    for name, profile, slot in (("A", profiles[0], s1), ("B", profiles[1], s2), ("C", profiles[2], s3)):
        key = str(uuid4())
        created = common.require(common.call(patient.post, f"{BASE_API}/patient/bookings", json={
            "patientProfileId": profile["patientProfileId"], "doctorScheduleId": slot["doctorScheduleId"],
            "bookingType": prepare.BOOKING_TYPE, "serviceId": prepare.SERVICE_ID,
            "workDate": slot["workDate"], "note": TAG,
        }, headers={"Idempotency-Key": key}), f"Đặt lịch {name}", statuses=(201,))
        bookings[name] = created["bookingId"]
        print(f"[OK] Lịch {name}: {created['bookingCode']}, bookingId={created['bookingId']}, key={key}")

    STATE_FILE.write_text(json.dumps({
        "doctorStaffId": profile_doc.get("staffId"), "bookings": bookings,
        "slots": {"S1": s1["doctorScheduleId"], "S2": s2["doctorScheduleId"],
                  "S3": s3["doctorScheduleId"], "SX": sx["doctorScheduleId"]},
        "times": {"S1": t1.isoformat(), "S2": t2.isoformat(), "S3": t3.isoformat()},
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n[INFO] Đã lưu {STATE_FILE.name}")
    print(f"[INFO] Chạy --checkin trong khoảng {t2:%H:%M} đến trước {t3:%H:%M} "
          f"(tốt nhất {t2:%H:%M} đến {t2 + timedelta(minutes=10):%H:%M})")
    return 0


def queue_entries(receptionist, doctor_staff_id):
    """Hàng đợi hôm nay của bác sĩ A theo thứ tự hệ thống trả về."""
    data = common.require(common.call(receptionist.get, f"{BASE_API}/receptionist/queue",
                                      params={"doctorStaffId": doctor_staff_id}), "Lấy hàng đợi")
    return data.get("entries") or []


def reschedule(receptionist, booking_id, schedule_id):
    """Lễ tân dời lịch khẩn cấp sang slot khác."""
    return common.call(receptionist.patch, f"{BASE_API}/receptionist/bookings/{booking_id}/emergency-reschedule",
                       json={"newDoctorScheduleId": schedule_id, "reason": TAG})


def checkin():
    """Pha 2: check-in B, A, C rồi kiểm thứ tự hàng đợi và dời lịch khẩn cấp."""
    if not STATE_FILE.exists():
        print("[FAIL] Chưa có file trạng thái, chạy --setup trước")
        return 1
    state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
    t2 = datetime.fromisoformat(state["times"]["S2"])
    t3 = datetime.fromisoformat(state["times"]["S3"])
    now = datetime.now()
    if not (t2 <= now < t3):
        print(f"[WAIT] Bây giờ {now:%H:%M}; cần chạy trong khoảng {t2:%H:%M} đến trước {t3:%H:%M}")
        return 2
    print("\nPHA 2: CHECK-IN VÀ KIỂM TRA HÀNG ĐỢI\n")
    _, _, _, receptionist = login_all()
    b, slots, results = state["bookings"], state["slots"], []

    for name in ("B", "A", "C"):
        key = str(uuid4())
        common.require(common.call(receptionist.post, f"{BASE_API}/receptionist/bookings/{b[name]}/check-in",
                                   headers={"Idempotency-Key": key}), f"Check-in {name}")
        print(f"[OK] Check-in {name}: bookingId={b[name]}, key={key}")

    entries = queue_entries(receptionist, state["doctorStaffId"])
    by_id = {e["bookingId"]: e for e in entries}
    order = [n for e in entries for n in ("A", "B", "C") if e["bookingId"] == b[n]]
    a = by_id.get(b["A"], {})
    common.check(results, "TC1 A có cờ trễ, lateMinutes > 10",
                 a.get("late") is True and (a.get("lateMinutes") or 0) > 10,
                 f"late={a.get('late')}, lateMinutes={a.get('lateMinutes')}")
    common.check(results, "TC2 thứ tự B, A, C", order == ["B", "A", "C"],
                 f"thứ tự={order}, vị trí="
                 + ", ".join(f"{n}:{by_id.get(b[n], {}).get('queuePosition')}" for n in ("A", "B", "C")))

    listed = common.require(common.call(receptionist.get,
                                        f"{BASE_API}/receptionist/bookings/{b['A']}/available-slots-today"),
                            "Slot dời khẩn cấp") or []
    ids = {s["doctorScheduleId"] for s in listed}
    common.check(results, "TC3 có S3, không có S2 và SX",
                 slots["S3"] in ids and slots["S2"] not in ids and slots["SX"] not in ids,
                 f"S3={slots['S3'] in ids}, S2={slots['S2'] in ids}, SX={slots['SX'] in ids}, tổng {len(listed)} slot")

    r = reschedule(receptionist, b["A"], slots["S2"])
    common.check(results, "TC4 dời sang khung đã bắt đầu bị chặn", r.status_code == 400,
                 f"HTTP {r.status_code}, {common.message(r)}")
    r = reschedule(receptionist, b["A"], slots["SX"])
    common.check(results, "TC5 dời sang khung khác dịch vụ bị chặn", r.status_code == 400,
                 f"HTTP {r.status_code}, {common.message(r)}")
    r = reschedule(receptionist, b["A"], slots["S3"])
    a = {e["bookingId"]: e for e in queue_entries(receptionist, state["doctorStaffId"])}.get(b["A"], {})
    common.check(results, "TC6 dời sang S3 và tính lại trễ",
                 r.status_code == 200 and a.get("late") is False and a.get("lateMinutes") == 0,
                 f"HTTP {r.status_code}, late={a.get('late')}, lateMinutes={a.get('lateMinutes')}, "
                 f"giờ hẹn={a.get('appointmentTime')}")

    print("\nDỌN DỮ LIỆU:")
    for name in ("A", "B", "C"):
        r = common.call(receptionist.post, f"{BASE_API}/receptionist/bookings/{b[name]}/cancel-after-check-in",
                        json={"reason": TAG}, headers={"Idempotency-Key": str(uuid4())})
        print(f"  [INFO] Đưa {name} ra khỏi hàng đợi: HTTP {r.status_code} ({common.message(r)})")
    STATE_FILE.unlink()
    print_sql(state)

    passed = sum(results)
    print(f"\nKết quả: {passed}/{len(results)} testcase đạt")
    print("[PASS] ĐẾN TRỄ THEO BR-007" if results and all(results) else "[FAIL] CÓ TESTCASE KHÔNG ĐẠT")
    return 0 if results and all(results) else 1


def cleanup():
    """Huỷ 3 lịch khi pha --checkin không chạy được (ví dụ đã quá giờ S3)."""
    if not STATE_FILE.exists():
        print("[INFO] Không có file trạng thái, không có gì để dọn")
        return 0
    state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
    patient = prepare.login(h9.PATIENT_PHONE, prepare.PATIENT_PASSWORD, "bệnh nhân B")
    print("\nDỌN DỮ LIỆU:")
    for booking_id in state["bookings"].values():
        common.cancel_patient_booking(patient, booking_id, TAG)
    STATE_FILE.unlink()
    print_sql(state)
    return 0


def print_sql(state):
    """In câu SELECT read-only để đối chiếu trong pgAdmin."""
    ids = ", ".join(f"'{x}'" for x in state["bookings"].values())
    slot_ids = ", ".join(f"'{x}'" for x in state["slots"].values())
    print("\nSQL SELECT READ-ONLY:\n")
    print(f"SELECT b.booking_code, b.booking_status, ds.start_time, q.late, q.late_minutes, q.entered_at, q.status "
          f"FROM booking b JOIN doctor_schedule ds ON ds.doctor_schedule_id = b.doctor_schedule_id "
          f"LEFT JOIN queue_entry q ON q.booking_id = b.booking_id WHERE b.booking_id IN ({ids}) "
          f"ORDER BY q.entered_at;")
    print(f"SELECT doctor_schedule_id, start_time, service_id, current_slots, max_slots FROM doctor_schedule "
          f"WHERE doctor_schedule_id IN ({slot_ids}) ORDER BY start_time;")


if __name__ == "__main__":
    try:
        if "--setup" in sys.argv:
            sys.exit(setup())
        if "--checkin" in sys.argv:
            sys.exit(checkin())
        if "--cleanup" in sys.argv:
            sys.exit(cleanup())
        print(__doc__)
        sys.exit(1)
    except (common.ScenarioError, prepare.ScenarioError, h9.ScenarioError,
            requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
