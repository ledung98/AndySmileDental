"""BX-6: nhiều bệnh nhân cùng tranh chỗ cuối của một khung giờ, chỉ một người đặt được.

Cách chạy từ thư mục gốc workspace:
    python .\\automation-test\\nghiep_vu\\test_patient_booking_race.py          # 20 request
    python .\\automation-test\\nghiep_vu\\test_patient_booking_race.py --n 40   # tối đa 40 vì giới hạn 100 lệnh mỗi phút mỗi IP

Precondition: Backend IntelliJ chạy bản code có Idempotency-Key cho POST /patient/bookings tại localhost:8080;
tài khoản seed Admin 0900000001, bác sĩ A 0911111333, bệnh nhân B 0901111002.

Kịch bản:
1. Bác sĩ A tạo một khung còn đúng 1 chỗ (maxSlots = 1) vào Chủ nhật gần nhất, Admin duyệt.
2. N hồ sơ khác nhau (BX6_RACE_xx, dùng lại ở lần chạy sau) cùng gửi đặt khung đó, mỗi request một key.
3. Kỳ vọng: đúng 1 request 201, còn lại 409 nghiệp vụ, không có HTTP 500; khung biến mất khỏi danh sách công khai.
4. Gửi lại request thắng cùng key cùng nội dung: trả đúng bookingId cũ, không tạo lịch thứ hai.
5. Cùng hồ sơ thắng, key khác, cùng khung: bị luật một lịch mỗi hồ sơ chặn (409).
In thời gian phản hồi min, median, p95, max. Cuối script huỷ lịch thắng để trả chỗ và mở khoá hồ sơ.

Lưu ý: POST đặt lịch có Idempotency-Key khoá dòng account trước, nên các request của cùng một tài khoản
được xếp hàng ở database. Script vẫn chứng minh không vượt sức chứa; tranh chấp giữa nhiều tài khoản khác nhau
đi qua cùng khoá dòng doctor_schedule.
"""

import argparse
import statistics
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare
from booking_canvas_common import (BASE_API, PATIENT_PHONE, TIMEOUT, ScenarioError, call, cancel_patient_booking,
                                   check, create_approved_slot, ensure_profiles, find_free_sunday, message, require)

TAG = "BX6_RACE"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--n", type=int, default=20)
    args = parser.parse_args()
    n = max(2, min(args.n, 40))

    print(f"\nBX-6: {n} BỆNH NHÂN TRANH CHỖ CUỐI\n")
    results = []
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ A")
    patient = prepare.login(PATIENT_PHONE, prepare.PATIENT_PASSWORD, "bệnh nhân B")

    service_id = prepare.SERVICE_ID
    sunday = find_free_sunday()
    slot = create_approved_slot(doctor, admin, sunday, service_id, 1, "1 chỗ")
    profiles = ensure_profiles(patient, f"{TAG}_", n)

    # Dùng chung cookie đăng nhập của bệnh nhân B cho mọi luồng
    cookies = patient.cookies.get_dict()
    barrier = threading.Barrier(n)

    def attempt(profile):
        key = str(uuid4())
        payload = {
            "doctorScheduleId": slot["doctorScheduleId"],
            "workDate": sunday.isoformat(),
            "patientProfileId": profile["patientProfileId"],
            "serviceId": service_id,
            "bookingType": 1,
            "note": TAG,
        }
        barrier.wait()
        started = time.perf_counter()
        try:
            r = requests.post(f"{BASE_API}/patient/bookings", json=payload, cookies=cookies,
                              headers={"Idempotency-Key": key}, timeout=TIMEOUT)
            status, body = r.status_code, r
        except requests.RequestException as exc:
            status, body = -1, exc
        elapsed = (time.perf_counter() - started) * 1000
        return {"profile": profile, "key": key, "payload": payload, "status": status,
                "response": body, "ms": elapsed}

    print(f"\nGửi {n} request cùng lúc vào slot {slot['doctorScheduleId']}...")
    with ThreadPoolExecutor(max_workers=n) as pool:
        outcomes = list(pool.map(attempt, profiles))

    winners = [o for o in outcomes if o["status"] == 201]
    conflicts = [o for o in outcomes if o["status"] == 409]
    others = [o for o in outcomes if o["status"] not in (201, 409)]
    times = sorted(o["ms"] for o in outcomes)
    p95 = times[min(len(times) - 1, int(round(0.95 * (len(times) - 1))))]
    print(f"  201: {len(winners)}, 409: {len(conflicts)}, khác: {len(others)}")
    print(f"  Thời gian phản hồi (ms): min {times[0]:.0f}, median {statistics.median(times):.0f}, "
          f"p95 {p95:.0f}, max {times[-1]:.0f}")
    for o in others:
        detail = message(o["response"]) if isinstance(o["response"], requests.Response) else o["response"]
        print(f"  [INFO] {o['profile']['fullName']}: HTTP {o['status']} {detail}")
    if conflicts:
        print(f"  [INFO] Ví dụ 409: {message(conflicts[0]['response'])}")

    check(results, "Đúng 1 request đặt được", len(winners) == 1, f"{len(winners)} request 201")
    check(results, "Không có lỗi ngoài 409 nghiệp vụ (không 500, không 429)", not others,
          f"{len(others)} request khác 201/409")

    remaining = require(call(requests.get, f"{BASE_API}/public/booking/slots", params={
        "serviceId": service_id, "workDate": sunday.isoformat()}), "Slot công khai") or []
    still_listed = any(s["doctorScheduleId"] == slot["doctorScheduleId"] for s in remaining)
    check(results, "Khung đã đầy, không còn trong danh sách công khai", not still_listed)

    if winners:
        win = winners[0]
        win_id = win["response"].json()["data"]["bookingId"]
        print(f"  [INFO] Thắng: {win['profile']['fullName']}, bookingId={win_id}, "
              f"code={win['response'].json()['data']['bookingCode']}, key={win['key']}")
        replay = call(patient.post, f"{BASE_API}/patient/bookings", json=win["payload"],
                      headers={"Idempotency-Key": win["key"]})
        replay_id = replay.json().get("data", {}).get("bookingId") if replay.status_code == 201 else None
        check(results, "Gửi lại request thắng cùng key trả đúng booking cũ", replay_id == win_id,
              f"HTTP {replay.status_code}, bookingId={replay_id}")
        other_key = str(uuid4())
        dup = call(patient.post, f"{BASE_API}/patient/bookings", json=win["payload"],
                   headers={"Idempotency-Key": other_key})
        check(results, "Cùng hồ sơ, key khác bị luật một lịch mỗi hồ sơ chặn", dup.status_code == 409,
              f"HTTP {dup.status_code}, {message(dup)}, key={other_key}")
        print("\nDỌN DỮ LIỆU:")
        cancel_patient_booking(patient, win_id, TAG)
        print("\nSQL SELECT READ-ONLY:\n")
        print(f"SELECT booking_id, booking_code, booking_status, patient_profile_id FROM booking "
              f"WHERE doctor_schedule_id = '{slot['doctorScheduleId']}';")
        print(f"SELECT current_slots, max_slots, status FROM doctor_schedule "
              f"WHERE doctor_schedule_id = '{slot['doctorScheduleId']}';")

    passed = sum(results)
    print(f"\nKết quả: {passed}/{len(results)} testcase đạt")
    print("[PASS] KHÔNG VƯỢT SỨC CHỨA, KHÔNG TRÙNG LỊCH" if all(results) else "[FAIL] CÓ TESTCASE KHÔNG ĐẠT")
    return 0 if all(results) else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, prepare.ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
