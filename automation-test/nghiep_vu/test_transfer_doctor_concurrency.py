"""Tự chuẩn bị dữ liệu và kiểm tra transfer doctor đồng thời qua HTTP."""

import os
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
TARGET_DOCTOR_PHONE = os.environ.get("DOC_TESTS_TARGET_DOCTOR_PHONE", "0900000003")
TARGET_DOCTOR_PASSWORD = "Doctor@123"
PATIENT_PHONE = "0901111001"
REASON = "TRANSFER_DOCTOR_CONCURRENCY_TEST"


class ScenarioError(RuntimeError):
    """Lỗi có chủ đích khi transfer không đáp ứng contract."""


def message(response):
    """Lấy message ngắn từ ApiResponse."""
    try:
        return response.json().get("message") or str(response.json())[:500]
    except (ValueError, AttributeError):
        return response.text[:500]


def require(response, label, statuses=(200,)):
    """Kiểm tra HTTP status và trả phần data của ApiResponse."""
    if response.status_code not in statuses:
        raise ScenarioError(f"{label}: HTTP {response.status_code}, {message(response)}")
    return response.json().get("data")


def create_free_slot(doctor_session, label):
    """Tạo slot 30 phút đầu tiên không overlap cho một bác sĩ."""
    work_date = date.today().isoformat()
    room = prepare.find_room_for_doctor(doctor_session)
    for hour in range(8, 17):
        for minute in (0, 30):
            end_hour = hour if minute == 0 else hour + 1
            payload = {
                "serviceId": prepare.SERVICE_ID,
                "roomId": room["roomId"],
                "workDate": work_date,
                "startTime": f"{hour:02d}:{minute:02d}:00",
                "endTime": f"{end_hour:02d}:{30 if minute == 0 else 0:02d}:00",
                "maxSlots": 3,
            }
            response = doctor_session.post(f"{BASE_API}/doctor/schedules", json=payload, timeout=TIMEOUT)
            if response.status_code == 200:
                slot = require(response, f"Tạo slot {label}")
                print(f"[OK] {label} tạo schedule {slot['doctorScheduleId']}")
                return slot
            if response.status_code != 409:
                raise ScenarioError(f"Tạo slot {label}: HTTP {response.status_code}, {message(response)}")
    raise ScenarioError(f"Không tìm được khung giờ trống cho {label}")


def queue_entries(session):
    """Đọc waiting Queue hôm nay của lễ tân."""
    response = session.get(f"{BASE_API}/receptionist/queue",
                           params={"date": date.today().isoformat()}, timeout=TIMEOUT)
    return (require(response, "Đọc Queue") or {}).get("entries") or []


def transfer(session, booking_id, target_schedule_id, key):
    """Gửi transfer command với payload canonical cố định."""
    return session.post(
        f"{BASE_API}/receptionist/bookings/{booking_id}/transfer-doctor",
        json={"targetScheduleId": target_schedule_id, "patientConsent": True, "reason": REASON},
        headers={"Idempotency-Key": key}, timeout=TIMEOUT,
    )


def main():
    """Chuẩn bị hai slot, check-in và kiểm tra concurrent transfer cùng key."""
    print("\nKIỂM TRA TRANSFER DOCTOR ĐỒNG THỜI\n")
    old_doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ cũ")
    new_doctor = prepare.login(TARGET_DOCTOR_PHONE, TARGET_DOCTOR_PASSWORD, "bác sĩ mới")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    patient = prepare.login(PATIENT_PHONE, prepare.PATIENT_PASSWORD, "bệnh nhân")
    receptionists = [
        prepare.login("0868688888", "Receptionist@123", "lễ tân worker 1"),
        prepare.login("0868688888", "Receptionist@123", "lễ tân worker 2"),
    ]

    old_schedule = create_free_slot(old_doctor, "bác sĩ cũ")
    new_schedule = create_free_slot(new_doctor, "bác sĩ mới")
    old_schedule = prepare.approve_slot(admin, old_schedule["doctorScheduleId"])
    new_schedule = prepare.approve_slot(admin, new_schedule["doctorScheduleId"])
    profile = prepare.get_or_create_default_profile(patient, PATIENT_PHONE)
    booking = prepare.create_booking(patient, PATIENT_PHONE, profile, old_schedule)
    booking_id = booking["bookingId"]

    checkin_key = str(uuid4())
    require(receptionists[0].post(
        f"{BASE_API}/receptionist/bookings/{booking_id}/check-in",
        headers={"Idempotency-Key": checkin_key}, timeout=TIMEOUT), "Check-in")
    before = next((item for item in queue_entries(receptionists[0])
                   if item.get("bookingId") == booking_id), None)
    if not before:
        raise ScenarioError("Không tìm thấy QueueEntry cũ sau check-in")

    transfer_key = str(uuid4())
    barrier = Barrier(2)

    def worker(index):
        """Đồng bộ hai request để tạo cạnh tranh thật."""
        barrier.wait(timeout=TIMEOUT)
        return transfer(receptionists[index], booking_id,
                        new_schedule["doctorScheduleId"], transfer_key)

    with ThreadPoolExecutor(max_workers=2) as executor:
        responses = [future.result(timeout=TIMEOUT + 5)
                     for future in [executor.submit(worker, 0), executor.submit(worker, 1)]]
    for index, response in enumerate(responses, 1):
        print(f"[INFO] Transfer {index}: HTTP {response.status_code}, {message(response)}")
        if response.status_code != 200:
            raise ScenarioError("Hai request cùng key phải cùng replay HTTP 200")

    retry = transfer(receptionists[0], booking_id, new_schedule["doctorScheduleId"], transfer_key)
    require(retry, "Retry transfer cùng key")
    after = next((item for item in queue_entries(receptionists[0])
                  if item.get("bookingId") == booking_id), None)
    if not after or after.get("doctorId") != new_schedule.get("doctorStaffId"):
        raise ScenarioError("Booking chưa xuất hiện trong Queue của bác sĩ mới")
    if after.get("appointmentTime") != new_schedule.get("startTime"):
        raise ScenarioError("Queue mới chưa dùng giờ hẹn của schedule đích")
    if after.get("queueEntryId") == before.get("queueEntryId"):
        raise ScenarioError("Transfer đã tái sử dụng QueueEntry cũ")
    if after.get("queueNumber") is None:
        raise ScenarioError("QueueEntry mới chưa có queue number")

    detail = require(receptionists[0].get(
        f"{BASE_API}/receptionist/patient-management/bookings/{booking_id}", timeout=TIMEOUT),
        "Đọc lại Booking")
    if detail.get("bookingStatus") != 2:
        raise ScenarioError("Booking không giữ trạng thái CHECKED_IN")
    if detail.get("doctorName") != new_schedule.get("doctorFullName"):
        raise ScenarioError("Booking chưa hiển thị bác sĩ của schedule đích")

    print(f"[INFO] bookingId: {booking_id}")
    print(f"[INFO] schedule cũ: {old_schedule['doctorScheduleId']}")
    print(f"[INFO] schedule mới: {new_schedule['doctorScheduleId']}")
    print(f"[INFO] QueueEntry cũ: {before['queueEntryId']}, số {before['queueNumber']}")
    print(f"[INFO] QueueEntry mới: {after['queueEntryId']}, số {after['queueNumber']}")
    print(f"[INFO] Idempotency-Key: {transfer_key}")
    print("\nSQL SELECT READ-ONLY:\n")
    print(f"SELECT booking_id, doctor_schedule_id, booking_status, checked_in_at FROM booking WHERE booking_id = '{booking_id}';")
    print(f"SELECT queue_entry_id, doctor_staff_id, queue_number, status, left_at FROM queue_entry WHERE booking_id = '{booking_id}' ORDER BY created_at;")
    print(f"SELECT doctor_schedule_id, current_slots FROM doctor_schedule WHERE doctor_schedule_id IN ('{old_schedule['doctorScheduleId']}', '{new_schedule['doctorScheduleId']}') ORDER BY doctor_schedule_id;")
    print(f"SELECT event_type, old_value, new_value, reason FROM queue_audit_event WHERE booking_id = '{booking_id}' AND event_type = 6;")
    print(f"SELECT actor_identity, command_type, idempotency_key, status FROM idempotency_record WHERE command_type = 'TRANSFER_DOCTOR' AND idempotency_key = '{transfer_key}';")
    print("\n[PASS] TRANSFER DOCTOR CONCURRENT VÀ RETRY ĐÃ ĐÚNG CONTRACT")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
