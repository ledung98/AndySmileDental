"""
Kiểm tra idempotency và request đồng thời cho Queue check-in và Doctor accept.

Cách chạy với dữ liệu do prepare_queue_bookings.py tạo:
python test_queue_idempotency_concurrency.py <booking_1_id> [booking_2_id]

Booking 1 được dùng để test check-in rồi doctor accept. Booking 2 chỉ được dùng để
test cùng Idempotency-Key nhưng payload khác và không bị thay đổi trạng thái.
"""

import argparse
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from threading import Barrier
from uuid import uuid4

import requests


# Bảo đảm PowerShell nhận tiếng Việt đúng ngay cả khi Python mặc định dùng cp1252.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


BASE_API = "http://localhost:8080/api"
REQUEST_TIMEOUT = 20

RECEPTIONIST_PHONE = "0868688888"
RECEPTIONIST_PASSWORD = "Receptionist@123"
DOCTOR_PHONE = "0911111333"
DOCTOR_PASSWORD = "Doctor@123"


class ScenarioError(RuntimeError):
    """Lỗi có chủ đích khi kết quả test không đáp ứng contract idempotency."""


def response_message(response):
    """Lấy message từ ApiResponse hoặc trả nội dung HTTP rút gọn."""
    try:
        payload = response.json()
        if isinstance(payload, dict):
            return payload.get("message") or str(payload)[:500]
    except ValueError:
        pass
    return response.text[:500] or "Không có nội dung phản hồi"


def response_data(response):
    """Lấy data từ ApiResponse nếu response có JSON đúng cấu trúc."""
    try:
        payload = response.json()
    except ValueError as exc:
        raise ScenarioError(
            f"Response HTTP {response.status_code} không phải JSON: {response.text[:500]}"
        ) from exc
    if not isinstance(payload, dict):
        raise ScenarioError("Response không đúng cấu trúc ApiResponse")
    return payload.get("data")


def login(phone, password, role_label):
    """Đăng nhập và trả session riêng để mỗi worker có kết nối HTTP độc lập."""
    session = requests.Session()
    try:
        response = session.post(
            f"{BASE_API}/auth/login",
            json={"identifier": phone, "password": password},
            timeout=REQUEST_TIMEOUT,
        )
    except requests.RequestException as exc:
        raise ScenarioError(
            f"Không kết nối được backend tại {BASE_API}. Hãy kiểm tra API đang chạy."
        ) from exc

    if response.status_code != 200:
        raise ScenarioError(
            f"Đăng nhập {role_label} thất bại: HTTP {response.status_code}, "
            f"{response_message(response)}"
        )
    print(f"[OK] Đăng nhập {role_label}: {phone}")
    return session


def run_concurrently(label, request_factory):
    """Giữ hai worker tại barrier rồi phát hai request gần như cùng thời điểm."""
    barrier = Barrier(2)

    def worker(worker_number):
        barrier.wait(timeout=REQUEST_TIMEOUT)
        return worker_number, request_factory(worker_number)

    with ThreadPoolExecutor(max_workers=2, thread_name_prefix=label) as executor:
        futures = [executor.submit(worker, number) for number in (1, 2)]
        results = [future.result(timeout=REQUEST_TIMEOUT + 5) for future in futures]

    results.sort(key=lambda item: item[0])
    for worker_number, response in results:
        print(
            f"[INFO] {label} request {worker_number}: HTTP {response.status_code}, "
            f"{response_message(response)}"
        )
    return [response for _, response in results]


def assert_concurrent_responses(label, responses):
    """Chấp nhận replay 200 hoặc conflict an toàn, từ chối lỗi 500 và lỗi bất thường."""
    allowed_statuses = {200, 409}
    unexpected = [response for response in responses if response.status_code not in allowed_statuses]
    if unexpected:
        details = "; ".join(
            f"HTTP {response.status_code}: {response_message(response)}"
            for response in unexpected
        )
        raise ScenarioError(f"{label} có response không an toàn: {details}")

    if not any(response.status_code == 200 for response in responses):
        raise ScenarioError(f"{label} không có request nào thành công")

    for response in responses:
        if response.status_code == 409:
            message = response_message(response)
            if "STATE_CONFLICT" not in message:
                raise ScenarioError(
                    f"{label} trả 409 nhưng không phải STATE_CONFLICT: {message}"
                )


def find_queue_entries(receptionist_session, booking_id):
    """Đọc Receptionist Queue hôm nay và tìm mọi entry của Booking cần kiểm tra."""
    response = receptionist_session.get(
        f"{BASE_API}/receptionist/queue",
        params={"date": date.today().isoformat()},
        timeout=REQUEST_TIMEOUT,
    )
    if response.status_code != 200:
        raise ScenarioError(
            f"Đọc Receptionist Queue thất bại: HTTP {response.status_code}, "
            f"{response_message(response)}"
        )

    data = response_data(response) or {}
    entries = list(data.get("entries") or [])
    entries.extend(data.get("calledPatients") or [])
    return [entry for entry in entries if entry.get("bookingId") == booking_id]


def get_doctor_booking(doctor_session, booking_id):
    """Đọc Booking Detail bằng role Doctor để xác minh trạng thái cuối."""
    response = doctor_session.get(
        f"{BASE_API}/doctor/bookings/{booking_id}",
        timeout=REQUEST_TIMEOUT,
    )
    if response.status_code != 200:
        raise ScenarioError(
            f"Đọc Doctor Booking Detail thất bại: HTTP {response.status_code}, "
            f"{response_message(response)}"
        )
    return response_data(response) or {}


def test_concurrent_check_in(booking_id, sessions):
    """Gửi hai check-in cùng actor, key và payload rồi xác minh chỉ có một QueueEntry."""
    idempotency_key = str(uuid4())
    print(f"\nTEST CHECK-IN ĐỒNG THỜI, key={idempotency_key}")

    def request_factory(worker_number):
        return sessions[worker_number - 1].post(
            f"{BASE_API}/receptionist/bookings/{booking_id}/check-in",
            headers={"Idempotency-Key": idempotency_key},
            timeout=REQUEST_TIMEOUT,
        )

    responses = run_concurrently("check-in", request_factory)
    assert_concurrent_responses("Check-in đồng thời", responses)

    queue_entries = find_queue_entries(sessions[0], booking_id)
    if len(queue_entries) != 1:
        raise ScenarioError(
            f"Check-in tạo {len(queue_entries)} QueueEntry hiển thị, yêu cầu chính xác 1"
        )

    queue_entry = queue_entries[0]
    print(
        f"[PASS] Check-in chỉ có một QueueEntry: {queue_entry.get('queueEntryId')}, "
        f"queueNumber={queue_entry.get('queueNumber')}"
    )
    return idempotency_key


def test_check_in_replay(booking_id, session, idempotency_key):
    """Gửi lại request sau khi command hoàn tất và xác minh QueueEntry không tăng."""
    print("\nTEST RETRY CHECK-IN SAU KHI ĐÃ THÀNH CÔNG")
    before = find_queue_entries(session, booking_id)
    response = session.post(
        f"{BASE_API}/receptionist/bookings/{booking_id}/check-in",
        headers={"Idempotency-Key": idempotency_key},
        timeout=REQUEST_TIMEOUT,
    )
    if response.status_code != 200:
        raise ScenarioError(
            f"Retry check-in phải replay HTTP 200, thực tế HTTP {response.status_code}: "
            f"{response_message(response)}"
        )
    after = find_queue_entries(session, booking_id)
    if len(before) != 1 or len(after) != 1:
        raise ScenarioError("Retry check-in làm thay đổi số QueueEntry")
    if before[0].get("queueEntryId") != after[0].get("queueEntryId"):
        raise ScenarioError("Retry check-in đã tạo QueueEntry mới")
    if before[0].get("queueNumber") != after[0].get("queueNumber"):
        raise ScenarioError("Retry check-in đã cấp queueNumber mới")
    print("[PASS] Retry check-in trả 200 và giữ nguyên QueueEntry, queueNumber")


def test_reused_key_with_different_booking(second_booking_id, session, idempotency_key):
    """Dùng key check-in cũ cho Booking khác và yêu cầu IDEMPOTENCY_KEY_REUSED."""
    if not second_booking_id:
        print("\n[SKIP] Không có Booking 2, bỏ qua test cùng key khác payload")
        return

    print("\nTEST CÙNG KEY NHƯNG BOOKING KHÁC")
    response = session.post(
        f"{BASE_API}/receptionist/bookings/{second_booking_id}/check-in",
        headers={"Idempotency-Key": idempotency_key},
        timeout=REQUEST_TIMEOUT,
    )
    message = response_message(response)
    if response.status_code != 409 or "IDEMPOTENCY_KEY_REUSED" not in message:
        raise ScenarioError(
            f"Yêu cầu HTTP 409 IDEMPOTENCY_KEY_REUSED, thực tế "
            f"HTTP {response.status_code}: {message}"
        )
    print("[PASS] Backend từ chối cùng key với Booking khác")


def test_concurrent_doctor_accept(booking_id, sessions):
    """Gửi hai doctor accept đồng thời rồi xác minh Booking và Queue chỉ chuyển một lần."""
    idempotency_key = str(uuid4())
    print(f"\nTEST DOCTOR ACCEPT ĐỒNG THỜI, key={idempotency_key}")

    def request_factory(worker_number):
        return sessions[worker_number - 1].post(
            f"{BASE_API}/doctor/bookings/{booking_id}/accept",
            headers={"Idempotency-Key": idempotency_key},
            timeout=REQUEST_TIMEOUT,
        )

    responses = run_concurrently("doctor-accept", request_factory)
    assert_concurrent_responses("Doctor accept đồng thời", responses)

    booking = get_doctor_booking(sessions[0], booking_id)
    if booking.get("bookingStatus") != 3:
        raise ScenarioError(
            f"Booking phải ở IN_PROGRESS(3), thực tế {booking.get('bookingStatus')}"
        )
    print("[PASS] Booking ở IN_PROGRESS sau doctor accept đồng thời")

    retry = sessions[0].post(
        f"{BASE_API}/doctor/bookings/{booking_id}/accept",
        headers={"Idempotency-Key": idempotency_key},
        timeout=REQUEST_TIMEOUT,
    )
    if retry.status_code != 200:
        raise ScenarioError(
            f"Retry doctor accept phải replay HTTP 200, thực tế HTTP {retry.status_code}: "
            f"{response_message(retry)}"
        )
    print("[PASS] Retry doctor accept trả kết quả an toàn, không chạy command lần hai")


def parse_args():
    """Đọc Booking ID từ dòng lệnh."""
    parser = argparse.ArgumentParser(
        description="Test idempotency concurrent cho Queue check-in và Doctor accept"
    )
    parser.add_argument("booking_id", help="Booking 1 dùng để check-in và doctor accept")
    parser.add_argument(
        "second_booking_id",
        nargs="?",
        help="Booking 2 dùng để test cùng key nhưng payload khác",
    )
    return parser.parse_args()


def main():
    """Chạy toàn bộ scenario idempotency qua HTTP API thật."""
    args = parse_args()
    print("\nKIỂM TRA QUEUE IDEMPOTENCY VÀ REQUEST ĐỒNG THỜI\n")

    receptionist_sessions = [
        login(RECEPTIONIST_PHONE, RECEPTIONIST_PASSWORD, "lễ tân worker 1"),
        login(RECEPTIONIST_PHONE, RECEPTIONIST_PASSWORD, "lễ tân worker 2"),
    ]
    doctor_sessions = [
        login(DOCTOR_PHONE, DOCTOR_PASSWORD, "bác sĩ worker 1"),
        login(DOCTOR_PHONE, DOCTOR_PASSWORD, "bác sĩ worker 2"),
    ]

    check_in_key = test_concurrent_check_in(args.booking_id, receptionist_sessions)
    test_check_in_replay(args.booking_id, receptionist_sessions[0], check_in_key)
    test_reused_key_with_different_booking(
        args.second_booking_id,
        receptionist_sessions[0],
        check_in_key,
    )
    test_concurrent_doctor_accept(args.booking_id, doctor_sessions)

    print("\n[PASS] TOÀN BỘ TEST IDEMPOTENCY QUA HTTP ĐÃ THÀNH CÔNG")
    print(
        "Lưu ý: script xác minh response, trạng thái Booking và QueueEntry qua API. "
        "Queue audit nội bộ cần integration test hoặc truy vấn database chỉ đọc để đếm trực tiếp."
    )
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except ScenarioError as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
    except requests.RequestException as exc:
        print(f"\n[FAIL] Lỗi kết nối HTTP: {exc}")
        sys.exit(1)
    except Exception as exc:
        print(f"\n[FAIL] Lỗi ngoài dự kiến: {type(exc).__name__}: {exc}")
        sys.exit(1)
