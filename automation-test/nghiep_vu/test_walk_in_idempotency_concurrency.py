"""Tự chuẩn bị dữ liệu và kiểm tra tạo walk-in đồng thời cùng Idempotency-Key."""

import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from threading import Barrier
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = "http://localhost:8080/api"
TIMEOUT = 20


class ScenarioError(RuntimeError):
    """Lỗi có chủ đích khi walk-in không đáp ứng contract Queue."""


def message(response):
    """Lấy message dễ đọc từ ApiResponse."""
    try:
        return response.json().get("message") or str(response.json())[:500]
    except (ValueError, AttributeError):
        return response.text[:500]


def require(response, label, statuses=(200,)):
    """Kiểm tra HTTP status và trả data."""
    if response.status_code not in statuses:
        raise ScenarioError(f"{label}: HTTP {response.status_code}, {message(response)}")
    return response.json().get("data")


def create_patient(session):
    """Tạo bệnh nhân walk-in riêng cho scenario để tránh booking active cũ."""
    suffix = str(uuid4())[:8]
    response = session.post(f"{BASE_API}/receptionist/patients", json={
        "fullName": f"Khách đến trực tiếp {suffix}",
        "phoneNumber": f"08{int(suffix[:6], 16) % 100000000:08d}",
        "gender": 0,
        "dateOfBirth": "1995-01-01",
    }, timeout=TIMEOUT)
    return require(response, "Tạo bệnh nhân walk-in", statuses=(201,))


def create_walk_in(session, patient_profile_id, schedule_id, key):
    """Gửi command tạo walk-in với payload cố định."""
    return session.post(f"{BASE_API}/receptionist/bookings", json={
        "patientProfileId": patient_profile_id,
        "doctorScheduleId": schedule_id,
        "note": "WALK_IN_IDEMPOTENCY_TEST",
    }, headers={"Idempotency-Key": key}, timeout=TIMEOUT)


def main():
    """Tạo slot, gửi concurrent command và kiểm tra Queue chỉ có một entry."""
    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    workers = [
        prepare.login("0868688888", "Receptionist@123", "lễ tân worker 1"),
        prepare.login("0868688888", "Receptionist@123", "lễ tân worker 2"),
    ]
    patient = create_patient(workers[0])
    schedule = prepare.approve_slot(admin, prepare.create_free_slot(doctor)["doctorScheduleId"])
    key = str(uuid4())
    barrier = Barrier(2)

    def worker(index):
        """Đồng bộ hai request tạo walk-in cùng key."""
        barrier.wait(timeout=TIMEOUT)
        return create_walk_in(workers[index], patient["patientProfileId"],
                              schedule["doctorScheduleId"], key)

    with ThreadPoolExecutor(max_workers=2) as executor:
        responses = [future.result(timeout=TIMEOUT + 5)
                     for future in [executor.submit(worker, 0), executor.submit(worker, 1)]]
    payloads = []
    for index, response in enumerate(responses, 1):
        print(f"[INFO] Request {index}: HTTP {response.status_code}, {message(response)}")
        payloads.append(require(response, f"Tạo walk-in concurrent {index}", statuses=(201,)))
    booking_ids = {payload["bookingId"] for payload in payloads}
    if len(booking_ids) != 1:
        raise ScenarioError("Hai request cùng key đã tạo nhiều Booking")
    booking_id = booking_ids.pop()

    retry = create_walk_in(workers[0], patient["patientProfileId"], schedule["doctorScheduleId"], key)
    require(retry, "Retry walk-in", statuses=(201,))
    queue = require(workers[0].get(f"{BASE_API}/receptionist/queue",
                    params={"date": date.today().isoformat()}, timeout=TIMEOUT), "Đọc Queue")
    entries = [entry for entry in queue["entries"] if entry.get("bookingId") == booking_id]
    if len(entries) != 1 or not entries[0].get("walkIn") or entries[0].get("queueNumber") is None:
        raise ScenarioError("Khách đến trực tiếp không có đúng một lượt chờ được cấp số")
    if not entries[0].get("roomName") or entries[0]["roomName"] != schedule.get("roomName"):
        raise ScenarioError("Hàng chờ không hiển thị đúng phòng đã chọn trong lịch bác sĩ")

    print(f"[INFO] bookingId: {booking_id}")
    print(f"[INFO] scheduleId: {schedule['doctorScheduleId']}")
    print(f"[INFO] queueEntryId: {entries[0]['queueEntryId']}")
    print(f"[INFO] queueNumber: {entries[0]['queueNumber']}")
    print(f"[INFO] Idempotency-Key: {key}")
    print("\nSQL SELECT READ-ONLY:\n")
    print(f"SELECT booking_id, booking_status, doctor_schedule_id FROM booking WHERE booking_id = '{booking_id}';")
    print(f"SELECT queue_entry_id, queue_number, status, is_walk_in FROM queue_entry WHERE booking_id = '{booking_id}';")
    print(f"SELECT event_type, actor_account_id FROM queue_audit_event WHERE booking_id = '{booking_id}';")
    print(f"SELECT command_type, status, resource_id FROM idempotency_record WHERE idempotency_key = '{key}';")
    print("\n[PASS] WALK-IN IDEMPOTENCY VÀ QUEUE ĐÚNG CONTRACT")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
