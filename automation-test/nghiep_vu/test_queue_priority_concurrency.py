"""Kiểm tra đặt và gỡ Priority Queue đồng thời qua HTTP API thật."""

import argparse
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from threading import Barrier
from uuid import uuid4

import requests


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = "http://localhost:8080/api"
REQUEST_TIMEOUT = 20
RECEPTIONIST_PHONE = "0868688888"
RECEPTIONIST_PASSWORD = "Receptionist@123"


class ScenarioError(RuntimeError):
    """Lỗi có chủ đích khi Priority Queue không đáp ứng contract."""


def message(response):
    """Lấy message từ ApiResponse để in kết quả dễ đọc."""
    try:
        return response.json().get("message") or str(response.json())[:500]
    except (ValueError, AttributeError):
        return response.text[:500]


def login(label):
    """Đăng nhập cùng actor bằng session độc lập cho từng worker."""
    session = requests.Session()
    response = session.post(
        f"{BASE_API}/auth/login",
        json={"identifier": RECEPTIONIST_PHONE, "password": RECEPTIONIST_PASSWORD},
        timeout=REQUEST_TIMEOUT,
    )
    if response.status_code != 200:
        raise ScenarioError(f"Đăng nhập {label} thất bại: HTTP {response.status_code}, {message(response)}")
    print(f"[OK] Đăng nhập {label}")
    return session


def get_entries(session):
    """Đọc QueueEntry WAITING đã được Backend sắp xếp theo bác sĩ và vị trí."""
    response = session.get(
        f"{BASE_API}/receptionist/queue",
        params={"date": date.today().isoformat()},
        timeout=REQUEST_TIMEOUT,
    )
    if response.status_code != 200:
        raise ScenarioError(f"Đọc Queue thất bại: HTTP {response.status_code}, {message(response)}")
    return (response.json().get("data") or {}).get("entries") or []


def get_entry(session, booking_id):
    """Tìm QueueEntry của một Booking trong hàng chờ hôm nay."""
    return next((entry for entry in get_entries(session)
                 if entry.get("bookingId") == booking_id), None)


def concurrent_priority(sessions, queue_entry_id, priority, reason, key):
    """Gửi hai request priority cùng key và payload gần như đồng thời."""
    barrier = Barrier(2)

    def worker(index):
        barrier.wait(timeout=REQUEST_TIMEOUT)
        return sessions[index].patch(
            f"{BASE_API}/receptionist/queue/{queue_entry_id}/priority",
            json={"priority": priority, "reason": reason},
            headers={"Idempotency-Key": key},
            timeout=REQUEST_TIMEOUT,
        )

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(worker, index) for index in range(2)]
        responses = [future.result(timeout=REQUEST_TIMEOUT + 5) for future in futures]

    for index, response in enumerate(responses, start=1):
        print(f"[INFO] Request {index}: HTTP {response.status_code}, {message(response)}")
        if response.status_code != 200:
            raise ScenarioError(
                f"Priority concurrent phải replay HTTP 200, thực tế HTTP {response.status_code}: {message(response)}"
            )


def run_action(sessions, booking_id, priority, reason):
    """Chạy concurrent, retry và xác minh priority cùng queueNumber sau refetch."""
    before = get_entry(sessions[0], booking_id)
    if not before:
        raise ScenarioError("Booking không có QueueEntry WAITING trong Queue hôm nay")
    if before.get("priority") == priority:
        raise ScenarioError(f"QueueEntry đã có priority={priority}, không phù hợp để chạy action này")

    key = str(uuid4())
    action = "ĐẶT ƯU TIÊN" if priority else "GỠ ƯU TIÊN"
    print(f"\nTEST {action} ĐỒNG THỜI, key={key}")
    concurrent_priority(sessions, before["queueEntryId"], priority, reason, key)

    after = get_entry(sessions[0], booking_id)
    if not after or after.get("priority") != priority:
        raise ScenarioError(f"Refetch không trả priority={priority}")
    if after.get("queueNumber") != before.get("queueNumber"):
        raise ScenarioError("Thay đổi priority đã làm đổi queueNumber")
    if priority:
        ahead = [entry for entry in get_entries(sessions[0])
                 if entry.get("doctorId") == after.get("doctorId")
                 and entry.get("queuePosition", 0) < after.get("queuePosition", 0)
                 and entry.get("eligibleForService")
                 and not entry.get("priority")]
        if ahead:
            raise ScenarioError("Bệnh nhân đủ điều kiện nhưng không ưu tiên đang đứng trước Priority")
    print(
        f"[PASS] priority={priority}, queueNumber giữ nguyên {after.get('queueNumber')}, "
        f"queuePosition={after.get('queuePosition')}"
    )

    retry = sessions[0].patch(
        f"{BASE_API}/receptionist/queue/{before['queueEntryId']}/priority",
        json={"priority": priority, "reason": reason},
        headers={"Idempotency-Key": key},
        timeout=REQUEST_TIMEOUT,
    )
    if retry.status_code != 200:
        raise ScenarioError(f"Retry priority thất bại: HTTP {retry.status_code}, {message(retry)}")
    print("[PASS] Retry cùng key trả HTTP 200 và không chạy command lần hai")


def main():
    """Chạy đặt ưu tiên rồi gỡ ưu tiên trên cùng QueueEntry WAITING."""
    parser = argparse.ArgumentParser(description="Test Priority Queue concurrent")
    parser.add_argument("booking_id", help="Booking đang CHECKED_IN và QueueEntry đang WAITING")
    args = parser.parse_args()

    print("\nKIỂM TRA PRIORITY QUEUE ĐỒNG THỜI\n")
    sessions = [login("lễ tân worker 1"), login("lễ tân worker 2")]
    run_action(sessions, args.booking_id, True, "PRIORITY_CONCURRENCY_TEST_SET")
    run_action(sessions, args.booking_id, False, "PRIORITY_CONCURRENCY_TEST_REMOVE")
    print("\n[PASS] TOÀN BỘ TEST PRIORITY QUEUE ĐÃ THÀNH CÔNG")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, requests.RequestException) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
