"""Tạo một booking mới trong ngày, check-in rồi dừng cho bác sĩ thử thủ công.

Precondition: Backend IntelliJ chạy tại localhost:8080; tài khoản seed, phòng và
dịch vụ của prepare_queue_bookings.py còn hoạt động. Script tạo dữ liệu thật,
không tạo Invoice, không cho bác sĩ tiếp nhận và không thu tiền.
"""

import sys
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


def main():
    """Đặt lịch của bệnh nhân seed, check-in một lần và xác minh trạng thái cuối."""
    patient_phone = prepare.PATIENT_PHONES[0]
    patient = prepare.login(patient_phone, prepare.PATIENT_PASSWORD, "bệnh nhân")
    profile = prepare.get_or_create_default_profile(patient, patient_phone)
    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    receptionist = prepare.login("0868688888", "Receptionist@123", "lễ tân")

    schedule = prepare.create_free_slot(doctor)
    schedule = prepare.approve_slot(admin, schedule["doctorScheduleId"])
    booking = prepare.create_booking(patient, patient_phone, profile, schedule)
    booking_id = booking["bookingId"]
    if booking.get("bookingStatus") != 1:
        raise prepare.ScenarioError("Booking mới chưa ở trạng thái CONFIRMED(1)")

    check_in_key = str(uuid4())
    check_in_url = f"{prepare.BASE_API}/receptionist/bookings/{booking_id}/check-in"
    headers = {"Idempotency-Key": check_in_key}
    checked_in = prepare.require_success(
        receptionist.post(check_in_url, headers=headers,
                          timeout=prepare.REQUEST_TIMEOUT), "Check-in booking")
    replay = prepare.require_success(
        receptionist.post(check_in_url, headers=headers,
                          timeout=prepare.REQUEST_TIMEOUT), "Retry check-in")
    if checked_in.get("bookingStatus") != 2 or replay.get("bookingStatus") != 2:
        raise prepare.ScenarioError("Booking không giữ trạng thái CHECKED_IN(2)")
    if checked_in.get("inProgressAt") or checked_in.get("completedAt"):
        raise prepare.ScenarioError("Check-in đã ghi mốc tiếp nhận hoặc hoàn thành")

    detail = prepare.require_success(
        doctor.get(f"{prepare.BASE_API}/doctor/bookings/{booking_id}",
                   timeout=prepare.REQUEST_TIMEOUT), "Bác sĩ đọc lại booking")
    if detail.get("bookingStatus") != 2:
        raise prepare.ScenarioError("Bác sĩ chưa thấy booking CHECKED_IN(2)")

    print("\n[PASS] ĐÃ DỪNG TẠI CHECK_IN, CHỜ BÁC SĨ THAO TÁC TRÊN GIAO DIỆN")
    print(f"Ngày khám: {schedule['workDate']}")
    print(f"Khung giờ: {schedule['startTime']} - {schedule['endTime']}")
    print(f"Schedule ID: {schedule['doctorScheduleId']}")
    print(f"Bệnh nhân: {profile.get('fullName')} | {patient_phone}")
    print(f"Booking: {booking.get('bookingCode')} | {booking_id}")
    print(f"Check-in Idempotency-Key: {check_in_key}")
    print("Trạng thái: Booking CHECKED_IN(2), chưa có Invoice")
    print("\nSQL SELECT CHỈ ĐỌC ĐỂ ĐỐI CHIẾU:")
    print(f"SELECT booking_id, booking_code, booking_status, checked_in_at, "
          f"in_progress_at, clinical_completed_at, completed_at "
          f"FROM public.booking WHERE booking_id = '{booking_id}';")
    print(f"SELECT queue_entry_id, booking_id, queue_number, status, left_at "
          f"FROM public.queue_entry WHERE booking_id = '{booking_id}' "
          f"ORDER BY created_at;")
    print(f"SELECT invoice_id, status, collection_flow FROM public.invoice "
          f"WHERE booking_id = '{booking_id}';")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (prepare.ScenarioError, requests.RequestException, KeyError, TypeError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
