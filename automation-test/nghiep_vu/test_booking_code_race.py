"""TASK-CD1: nhiều tài khoản đặt lịch vào các khung KHÁC NHAU cùng lúc, mã booking không được trùng, không có HTTP 500.

Cách chạy từ thư mục gốc workspace:
    python .\\automation-test\\nghiep_vu\\test_booking_code_race.py             # tối đa 10 tài khoản, 3 vòng
    python .\\automation-test\\nghiep_vu\\test_booking_code_race.py --rounds 5

Precondition: Backend IntelliJ chạy bản code có CodeGenerator tại localhost:8080; 10 tài khoản demo BN01 đến BN10
(SĐT 0901111001 đến 0901111010, mật khẩu andy@123 lấy từ prepare_queue_bookings, không in ra); có ít nhất 2 khung
còn chỗ khác nhau trong cùng một ngày (dữ liệu seed lịch 2 tháng). Chạy khi không có người dùng khác đặt lịch cùng lúc.

Vì sao dùng nhiều TÀI KHOẢN: khi có Idempotency-Key, createBooking khóa dòng Account trước bước sinh mã, nên nhiều hồ sơ
của cùng một tài khoản bị xếp hàng và không chứng minh được lỗi sinh trùng mã giữa các khung giờ.

Kịch bản mỗi vòng:
1. Mỗi tài khoản lấy một hồ sơ chưa có lịch đang hoạt động; các tài khoản được gán các khung khác nhau của cùng một ngày.
2. Tất cả gửi POST /patient/bookings đồng loạt bằng threading.Barrier.
3. Kỳ vọng: không có HTTP 500; mọi lần đặt thành công (201) có mã khác nhau; lần thất bại chỉ là 409 nghiệp vụ.
4. Cuối mỗi vòng huỷ các lịch vừa tạo để trả chỗ.
Tài khoản hoặc khung không đủ điều kiện thì loại khỏi lượt chạy và ghi lý do; dưới 2 tài khoản thì SKIP (không tính PASS).

Dữ liệu tạo ra: các booking tạm trong khung seed, được huỷ ở cuối mỗi vòng. Không chạy SQL.
"""

import argparse
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare
from booking_canvas_common import BASE_API, TIMEOUT, call, message

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

PHONES = [f"09011110{n:02d}" for n in range(1, 11)]  # 0901111001 đến 0901111010
ACTIVE_STATUSES = (0, 1, 2, 3, 6, 7, 8)  # booking còn hoạt động theo BookingStatus (không phải DONE, CANCELLED, NO_SHOW)


def login(phone):
    session = requests.Session()
    r = session.post(f"{BASE_API}/auth/login", json={"identifier": phone, "password": prepare.PATIENT_PASSWORD},
                     timeout=TIMEOUT)
    if r.status_code != 200:
        return None, f"đăng nhập HTTP {r.status_code}"
    return session, None


def pick_profile(session):
    """Hồ sơ chưa có lịch đang hoạt động; trả (profile, lý do loại)."""
    r = call(session.get, f"{BASE_API}/patient/profiles")
    if r.status_code != 200:
        return None, f"lấy hồ sơ HTTP {r.status_code}"
    profiles = [p for p in (r.json().get("data") or []) if not p.get("deleted")]
    b = call(session.get, f"{BASE_API}/patient/bookings", params={"size": 100})
    busy = set()
    if b.status_code == 200:
        data = b.json().get("data")
        items = data.get("content", []) if isinstance(data, dict) else (data or [])
        busy = {x.get("patientProfileId") for x in items if x.get("bookingStatus") in ACTIVE_STATUSES}
    for p in profiles:
        if p["patientProfileId"] not in busy:
            return p, None
    return None, "mọi hồ sơ đều đang có lịch hoạt động"


def find_slots(session, need):
    """Tìm ngày gần nhất có ít nhất `need` khung khác nhau còn chỗ cho dịch vụ mặc định."""
    for offset in range(1, 21):
        day = date.today() + timedelta(days=offset)
        r = call(session.get, f"{BASE_API}/patient/booking/slots",
                 params={"serviceId": prepare.SERVICE_ID, "workDate": day.isoformat()})
        if r.status_code != 200:
            continue
        slots = [s for s in (r.json().get("data") or []) if s.get("remainingSlots", 0) >= 1]
        unique = {s["doctorScheduleId"]: s for s in slots}
        if len(unique) >= need:
            return day, list(unique.values())
    return None, []


def one_round(round_no, sessions):
    print(f"\n--- VÒNG {round_no} ---")
    probe = next(iter(sessions.values()))
    eligible = {}
    for phone, session in sessions.items():
        profile, reason = pick_profile(session)
        if profile is None:
            print(f"  [LOẠI] {phone}: {reason}")
        else:
            eligible[phone] = (session, profile)
    if len(eligible) < 2:
        return "SKIP", f"chỉ có {len(eligible)} tài khoản đủ điều kiện"
    day, slots = find_slots(probe, len(eligible))
    if day is None or len(slots) < 2:
        return "SKIP", "không có ngày nào có đủ 2 khung còn chỗ"
    pairs = list(zip(eligible.items(), slots))
    print(f"  {len(pairs)} tài khoản, ngày {day}, mỗi tài khoản một khung khác nhau")

    barrier = threading.Barrier(len(pairs))

    def attempt(item):
        (phone, (session, profile)), slot = item
        payload = {"doctorScheduleId": slot["doctorScheduleId"], "workDate": day.isoformat(),
                   "patientProfileId": profile["patientProfileId"], "serviceId": prepare.SERVICE_ID,
                   "bookingType": 1, "note": "CD1_CODE_RACE"}
        barrier.wait()
        try:
            r = session.post(f"{BASE_API}/patient/bookings", json=payload,
                             headers={"Idempotency-Key": str(uuid4())}, timeout=TIMEOUT)
            return phone, session, r
        except requests.RequestException as exc:
            return phone, session, exc

    with ThreadPoolExecutor(len(pairs)) as ex:
        results = list(ex.map(attempt, pairs))

    codes, created, bad = [], [], []
    for phone, session, r in results:
        if isinstance(r, Exception):
            bad.append(f"{phone}: lỗi kết nối {r}")
            continue
        if r.status_code == 201:
            data = r.json().get("data") or {}
            codes.append(data.get("bookingCode"))
            created.append((session, data.get("bookingId")))
            print(f"  [201] {phone}: {data.get('bookingCode')}")
        elif r.status_code == 409:
            print(f"  [409] {phone}: {message(r)}")
        else:
            bad.append(f"{phone}: HTTP {r.status_code} {message(r)}")
            print(f"  [{r.status_code}] {phone}: {message(r)}")

    for session, booking_id in created:
        call(session.patch, f"{BASE_API}/patient/bookings/{booking_id}/cancel", json={"cancelReason": "CD1 dọn dữ liệu"})

    duplicates = {c for c in codes if codes.count(c) > 1}
    problems = []
    if bad:
        problems.append(f"có phản hồi lỗi ngoài 201/409: {bad}")
    if duplicates:
        problems.append(f"mã bị trùng: {sorted(duplicates)}")
    if len(created) < 2:
        return "SKIP", f"chỉ {len(created)} lần đặt thành công, chưa đủ để so mã"
    if problems:
        return "FAIL", "; ".join(problems)
    return "PASS", f"{len(created)} lần đặt thành công, mã khác nhau, không có 500"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--rounds", type=int, default=3)
    args = parser.parse_args()
    print(f"\nCD1: ĐẶT LỊCH ĐỒNG THỜI VÀO CÁC KHUNG KHÁC NHAU, {args.rounds} vòng\n")

    sessions = {}
    for phone in PHONES:
        session, reason = login(phone)
        if session is None:
            print(f"  [LOẠI] {phone}: {reason}")
        else:
            sessions[phone] = session
    print(f"  Đăng nhập được {len(sessions)}/{len(PHONES)} tài khoản")

    outcomes = []
    for n in range(1, args.rounds + 1):
        status, detail = one_round(n, sessions)
        print(f"  [{status}] vòng {n}: {detail}")
        outcomes.append(status)
        time.sleep(1)

    print("\n===== TỔNG KẾT TASK-CD1 =====")
    print(f"PASS {outcomes.count('PASS')}, FAIL {outcomes.count('FAIL')}, SKIP {outcomes.count('SKIP')}")
    if "FAIL" in outcomes:
        return 1
    if "PASS" not in outcomes:
        print("Không có vòng nào chạy được: ghi là CHƯA KIỂM CHỨNG, không coi SKIP là PASS.")
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
