"""Kiểm tra cancel after check-in đồng thời qua HTTP API thật."""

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
    """Lỗi có chủ đích khi cancel after check-in không đáp ứng contract."""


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


def get_waiting_entry(session, booking_id):
    """Tìm QueueEntry WAITING của Booking trong hàng chờ hôm nay."""
    response = session.get(
        f"{BASE_API}/receptionist/queue",
        params={"date": date.today().isoformat()},
        timeout=REQUEST_TIMEOUT,
    )
    if response.status_code != 200:
        raise ScenarioError(f"Đọc Queue thất bại: HTTP {response.status_code}, {message(response)}")
    entries = (response.json().get("data") or {}).get("entries") or []
    return next((entry for entry in entries if entry.get("bookingId") == booking_id), None)


def get_booking(session, booking_id):
    """Đọc lại Booking qua API read-only của lễ tân."""
    response = session.get(
        f"{BASE_API}/receptionist/patient-management/bookings/{booking_id}",
        timeout=REQUEST_TIMEOUT,
    )
    if response.status_code != 200:
        raise ScenarioError(f"Đọc Booking thất bại: HTTP {response.status_code}, {message(response)}")
    return response.json().get("data") or {}


def cancel(session, booking_id, reason, key):
    """Gửi command cancel với key và payload đã cho."""
    return session.post(
        f"{BASE_API}/receptionist/bookings/{booking_id}/cancel-after-check-in",
        json={"reason": reason},
        headers={"Idempotency-Key": key},
        timeout=REQUEST_TIMEOUT,
    )


def concurrent_cancel(sessions, booking_id, reason, key):
    """Gửi hai request cancel cùng key và reason gần như đồng thời."""
    barrier = Barrier(2)

    def worker(index):
        barrier.wait(timeout=REQUEST_TIMEOUT)
        return cancel(sessions[index], booking_id, reason, key)

    with ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(worker, index) for index in range(2)]
        responses = [future.result(timeout=REQUEST_TIMEOUT + 5) for future in futures]

    for index, response in enumerate(responses, start=1):
        print(f"[INFO] Request {index}: HTTP {response.status_code}, {message(response)}")
        if response.status_code != 200:
            raise ScenarioError(
                f"Cancel concurrent phải replay HTTP 200, thực tế HTTP {response.status_code}: {message(response)}"
            )
        data = response.json().get("data") or {}
        if data.get("bookingStatus") != 5:
            raise ScenarioError(f"Response {index} không trả Booking CANCELLED(5)")


def main():
    """Chạy concurrent, refetch trạng thái và retry cùng key."""
    parser = argparse.ArgumentParser(description="Test cancel after check-in concurrent")
    parser.add_argument("booking_id", help="Booking đang CHECKED_IN và QueueEntry đang WAITING")
    parser.add_argument("--reason", default="CANCEL_AFTER_CHECKIN_CONCURRENCY_TEST")
    args = parser.parse_args()

    print("\nKIỂM TRA CANCEL AFTER CHECK-IN ĐỒNG THỜI\n")
    sessions = [login("lễ tân worker 1"), login("lễ tân worker 2")]
    before = get_waiting_entry(sessions[0], args.booking_id)
    if not before:
        raise ScenarioError("Booking không có QueueEntry WAITING trong Queue hôm nay")
    old_queue_number = before.get("queueNumber")
    key = str(uuid4())
    print(f"[INFO] Idempotency-Key: {key}")
    print(f"[INFO] Queue number trước cancel: {old_queue_number}")

    concurrent_cancel(sessions, args.booking_id, args.reason, key)

    booking = get_booking(sessions[0], args.booking_id)
    if booking.get("bookingStatus") != 5:
        raise ScenarioError(f"Booking chưa thành CANCELLED(5): {booking.get('bookingStatus')}")
    if get_waiting_entry(sessions[0], args.booking_id) is not None:
        raise ScenarioError("Booking vẫn còn trong waiting Queue sau cancel")
    print("[PASS] Booking đã CANCELLED và biến mất khỏi waiting Queue")

    retry = cancel(sessions[0], args.booking_id, args.reason, key)
    if retry.status_code != 200:
        raise ScenarioError(f"Retry thất bại: HTTP {retry.status_code}, {message(retry)}")
    retry_data = retry.json().get("data") or {}
    if retry_data.get("bookingStatus") != 5:
        raise ScenarioError("Retry không replay kết quả Booking CANCELLED")
    print("[PASS] Retry cùng key trả HTTP 200 và không chạy command lần hai")
    print(f"[INFO] Dùng key này để kiểm tra SQL read-only: {key}")
    print("\n[PASS] TOÀN BỘ TEST CANCEL AFTER CHECK-IN ĐÃ THÀNH CÔNG")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, requests.RequestException) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
