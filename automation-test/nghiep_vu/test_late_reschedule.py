r"""TASK-DL3: kiểm HTTP dời lịch trễ theo dữ liệu seed cùng ngày.

Người dùng tự chạy seed_late_reschedule.sql, bật Backend bản DL1 trong IntelliJ,
đặt DL3_SEED_TAG, DL3_SLOT_Y_ID từ RAISE NOTICE cùng
DL3_RECEPTIONIST_PASSWORD, rồi chạy:
    python .\automation-test\nghiep_vu\test_late_reschedule.py
Cuối cùng tự chạy cleanup_late_reschedule.sql. Script chỉ gọi API và ghi log.
"""

import os
import re
import sys
import uuid
from datetime import date
from pathlib import Path

import requests

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = "http://localhost:8080/api"
TIMEOUT = 20
RESULTS = []
LOG_PATH = Path(__file__).resolve().parent / "run_logs" / f"test_late_reschedule_{date.today().isoformat()}.log"


def emit(message):
    """In và lưu cùng một dòng để đối chiếu kết quả HTTP sau khi chạy."""
    print(message)
    LOG_PATH.parent.mkdir(exist_ok=True)
    with LOG_PATH.open("a", encoding="utf-8") as stream:
        stream.write(message + "\n")


def report(name, state, detail):
    """Ghi PASS, FAIL hoặc SKIP cùng ID, mã HTTP và lý do."""
    RESULTS.append((name, state))
    emit(f"[{state}] {name}: {detail}")


def data(response):
    """Đọc trường data của ApiResponse, trả None nếu JSON không hợp lệ."""
    try:
        body = response.json()
    except ValueError:
        return None
    return body.get("data") if isinstance(body, dict) else None


def login(password):
    """Đăng nhập lễ tân bằng biến môi trường mà không ghi mật khẩu ra log."""
    session = requests.Session()
    response = session.post(f"{BASE_API}/auth/login",
                            json={"identifier": "0868688888", "password": password},
                            timeout=TIMEOUT)
    if response.status_code != 200:
        raise RuntimeError(f"đăng nhập lễ tân HTTP {response.status_code}")
    return session


def seeded_bookings(session, tag):
    """Tìm đúng booking seed theo mã trong API danh sách hôm nay."""
    found = {}
    for page in range(10):
        response = session.get(f"{BASE_API}/receptionist/bookings/today",
                               # Không gửi keyword: API ghép keyword cho cả mã và tên bằng AND.
                               params={"page": page, "size": 100},
                               timeout=TIMEOUT)
        body = data(response)
        if response.status_code != 200 or not isinstance(body, dict):
            raise RuntimeError(f"danh sách booking HTTP {response.status_code}")
        for row in body.get("content") or []:
            code = row.get("bookingCode")
            if code in {f"{tag}-{suffix}" for suffix in "ABONH"}:
                found[code[-1]] = row
        if body.get("last", True):
            break
    return found


def board(session, booking_id):
    """Đọc bảng dời lịch của một booking."""
    return session.get(f"{BASE_API}/receptionist/bookings/{booking_id}/reschedule-board",
                       timeout=TIMEOUT)


def move(session, booking_id, key, target_id, consent=False, extra=False, agreed=False):
    """Gửi đúng payload DL1 cùng Idempotency-Key đã ghi trong log."""
    payload = {"targetScheduleId": target_id, "patientConsent": consent,
               "reason": "Kiểm thử DL3", "extraSlot": extra, "doctorAgreed": agreed}
    response = session.post(f"{BASE_API}/receptionist/bookings/{booking_id}/late-reschedule",
                            headers={"Idempotency-Key": key}, json=payload, timeout=TIMEOUT)
    return response, payload


def queue_for(session, booking_id):
    """Lấy lượt chờ WAITING của booking qua API lễ tân."""
    response = session.get(f"{BASE_API}/receptionist/queue", timeout=TIMEOUT)
    body = data(response)
    if response.status_code != 200 or not isinstance(body, dict):
        raise RuntimeError(f"hàng chờ HTTP {response.status_code}")
    return [entry for entry in body.get("entries") or []
            if entry.get("bookingId") == booking_id]


def run():
    """Kiểm từng nhánh, dừng nhánh phụ thuộc nếu precondition thất bại."""
    tag = os.getenv("DL3_SEED_TAG", "").strip()
    seeded_y_id = os.getenv("DL3_SLOT_Y_ID", "").strip()
    password = os.getenv("DL3_RECEPTIONIST_PASSWORD")
    if not re.fullmatch(r"DL3-\d{12}", tag) or not password or not seeded_y_id:
        report("Tiền điều kiện", "SKIP", "Cần DL3_SEED_TAG, DL3_SLOT_Y_ID từ seed và DL3_RECEPTIONIST_PASSWORD")
        return
    session = login(password)
    cases = seeded_bookings(session, tag)
    if set(cases) != set("ABONH"):
        report("Tiền điều kiện", "FAIL", f"tag={tag}, mã tìm thấy={sorted(cases)}; cần A, B, O, N, H")
        return
    ids = {suffix: row["bookingId"] for suffix, row in cases.items()}
    emit(f"[INFO] tag={tag}, bookingIds={ids}")
    if any(cases[s]["bookingStatus"] != 1 for s in "ABONH"):
        report("Tiền điều kiện", "FAIL", "Booking seed đã đổi trạng thái; cleanup rồi seed lại")
        return
    report("Tiền điều kiện", "PASS", f"tag={tag}, A={ids['A']}, B={ids['B']}, O={ids['O']}")

    initial = board(session, ids["A"])
    info = data(initial)
    if initial.status_code != 200 or not isinstance(info, dict):
        report("Board A", "FAIL", f"bookingId={ids['A']}, HTTP={initial.status_code}")
        return
    origin_id = info.get("booking", {}).get("currentScheduleId")
    slots = info.get("currentDoctorSlots") or []
    suggestion = info.get("suggestion") or {}
    t1_id = suggestion.get("doctorScheduleId")
    t1 = next((slot for slot in slots if slot.get("doctorScheduleId") == t1_id), None)
    origin = next((slot for slot in slots if slot.get("doctorScheduleId") == origin_id), None)
    full = [slot for slot in slots if slot.get("state") == "FULL"
            and slot.get("extendable") is True and slot.get("selectable") is False
            and t1 and slot.get("startTime", "") == t1.get("endTime")]
    f = full[0] if len(full) == 1 else None
    valid = (t1 is not None and t1.get("booked") == 1 and t1.get("maxSlots") == 2
             and t1.get("selectable") is True and f is not None
             and f.get("booked") == 1 and f.get("maxSlots") == 1
             and origin is not None and origin.get("selectable") is False)
    report("Board A", "PASS" if valid else "FAIL",
           f"HTTP={initial.status_code}, A={ids['A']}, gốc={origin_id}, T1={t1_id}, "
           f"F={f.get('doctorScheduleId') if f else None}, gợi ý={suggestion.get('doctorScheduleId')}")
    if not valid:
        return
    f_id = f["doctorScheduleId"]
    others = [slot for doctor in info.get("otherDoctors") or []
              for slot in doctor.get("slots") or [] if slot.get("selectable") is True]
    y = next((slot for slot in others if slot.get("doctorScheduleId") == seeded_y_id), None)
    if y is None:
        report("Bác sĩ Y", "FAIL", f"A={ids['A']}, board không có slot bác sĩ khác lúc T1")
        return
    y_id = y["doctorScheduleId"]
    report("Bác sĩ Y", "PASS", f"Y={y_id}, doctorId={y.get('doctorStaffId')}")

    not_late = board(session, ids["N"])
    report("Booking chưa trễ", "PASS" if not_late.status_code == 400 else "FAIL",
           f"N={ids['N']}, HTTP={not_late.status_code}, kỳ vọng 400")

    run_id = uuid.uuid4().hex[:12]
    key_a = f"DL3-{run_id}-A"
    emit(f"[INFO] Idempotency-Key A={key_a}")
    first, payload_a = move(session, ids["A"], key_a, t1_id)
    saved_a = data(first)
    good_a = (first.status_code == 200 and isinstance(saved_a, dict)
              and saved_a.get("bookingId") == ids["A"]
              and saved_a.get("bookingStatus") == 2
              and saved_a.get("doctorScheduleId") == t1_id)
    report("A vào T1", "PASS" if good_a else "FAIL",
           f"A={ids['A']}, T1={t1_id}, key={key_a}, HTTP={first.status_code}")
    if not good_a:
        return
    replay = session.post(f"{BASE_API}/receptionist/bookings/{ids['A']}/late-reschedule",
                          headers={"Idempotency-Key": key_a}, json=payload_a, timeout=TIMEOUT)
    replay_data = data(replay)
    a_queue = queue_for(session, ids["A"])
    # So trường nghiệp vụ; checkedInAt lần đầu có nano giây, đọc lại từ DB chỉ còn micro giây.
    same_fields = ("bookingId", "bookingStatus", "doctorScheduleId")
    replay_ok = (replay.status_code == 200 and isinstance(replay_data, dict)
                 and all(replay_data.get(k) == saved_a.get(k) for k in same_fields)
                 and len(a_queue) == 1 and a_queue[0].get("late") is False
                 and a_queue[0].get("lateMinutes") == 0)
    report("A replay", "PASS" if replay_ok else "FAIL",
           f"A={ids['A']}, T1={t1_id}, key={key_a}, HTTP={replay.status_code}, "
           f"lượt chờ WAITING={len(a_queue)}")

    board_b = board(session, ids["B"])
    after_a = data(board_b)
    t1_after = next((slot for slot in (after_a or {}).get("currentDoctorSlots") or []
                     if slot.get("doctorScheduleId") == t1_id), None)
    report("T1 đã đầy", "PASS" if board_b.status_code == 200 and t1_after
           and t1_after.get("booked") == 2 and t1_after.get("maxSlots") == 2
           and t1_after.get("selectable") is False else "FAIL",
           f"B={ids['B']}, T1={t1_id}, HTTP={board_b.status_code}, slot={t1_after}")

    key_y = f"DL3-{run_id}-Y-NO-CONSENT"
    emit(f"[INFO] Idempotency-Key Y={key_y}")
    no_consent, _ = move(session, ids["B"], key_y, y_id)
    report("B đổi bác sĩ thiếu đồng ý", "PASS" if no_consent.status_code == 400 else "FAIL",
           f"B={ids['B']}, Y={y_id}, key={key_y}, HTTP={no_consent.status_code}")

    key_no = f"DL3-{run_id}-F-NO-AGREED"
    emit(f"[INFO] Idempotency-Key thiếu đồng ý bác sĩ={key_no}")
    no_agreed, _ = move(session, ids["B"], key_no, f_id, extra=True)
    report("B thêm chỗ thiếu bác sĩ đồng ý", "PASS" if no_agreed.status_code == 400 else "FAIL",
           f"B={ids['B']}, F={f_id}, key={key_no}, HTTP={no_agreed.status_code}")

    key_b = f"DL3-{run_id}-B-EXTRA"
    emit(f"[INFO] Idempotency-Key B={key_b}")
    moved_b, _ = move(session, ids["B"], key_b, f_id, extra=True, agreed=True)
    saved_b = data(moved_b)
    good_b = (moved_b.status_code == 200 and isinstance(saved_b, dict)
              and saved_b.get("bookingId") == ids["B"]
              and saved_b.get("bookingStatus") == 2
              and saved_b.get("doctorScheduleId") == f_id)
    report("B thêm chỗ F", "PASS" if good_b else "FAIL",
           f"B={ids['B']}, F={f_id}, key={key_b}, HTTP={moved_b.status_code}")
    if not good_b:
        return

    final_board = board(session, ids["O"])
    final_data = data(final_board)
    final_slots = (final_data or {}).get("currentDoctorSlots") or []
    final_f = next((slot for slot in final_slots if slot.get("doctorScheduleId") == f_id), None)
    final_t1 = next((slot for slot in final_slots if slot.get("doctorScheduleId") == t1_id), None)
    b_queue = queue_for(session, ids["B"])
    valid_final = (final_board.status_code == 200 and final_f and final_t1
                   and final_f.get("maxSlots") == 2 and final_f.get("booked") == 2
                   and final_t1.get("booked") == 2 and final_t1.get("maxSlots") == 2
                   and len(b_queue) == 1 and b_queue[0].get("late") is False
                   and b_queue[0].get("lateMinutes") == 0)
    report("Trạng thái cuối", "PASS" if valid_final else "FAIL",
           f"O={ids['O']}, F={f_id}, F booked/max={final_f.get('booked') if final_f else None}/"
           f"{final_f.get('maxSlots') if final_f else None}, T1={t1_id}, "
           f"B lượt chờ WAITING={len(b_queue)}, HTTP={final_board.status_code}")


def main():
    """Tạo log theo ngày và trả mã 1 nếu nhánh cốt lõi chưa PASS."""
    emit("[INFO] TASK-DL3: chạy HTTP trên Backend localhost:8080; không chạy SQL")
    try:
        run()
    except (requests.RequestException, RuntimeError, KeyError, TypeError) as exc:
        report("Kịch bản", "FAIL", f"Không hoàn tất: {exc}")
    counts = {state: sum(result == state for _, result in RESULTS)
              for state in ("PASS", "FAIL", "SKIP")}
    emit(f"Kết quả: {counts['PASS']} PASS, {counts['FAIL']} FAIL, {counts['SKIP']} SKIP")
    core = {name: state for name, state in RESULTS}
    required = ("Tiền điều kiện", "Board A", "Bác sĩ Y", "Booking chưa trễ",
                "A vào T1", "A replay", "T1 đã đầy", "B đổi bác sĩ thiếu đồng ý",
                "B thêm chỗ thiếu bác sĩ đồng ý", "B thêm chỗ F", "Trạng thái cuối")
    return 0 if all(core.get(name) == "PASS" for name in required) else 1


if __name__ == "__main__":
    sys.exit(main())
