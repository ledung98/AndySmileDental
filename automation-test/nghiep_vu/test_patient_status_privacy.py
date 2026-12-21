"""Kiểm tra trạng thái Patient, IDOR và booking walk-in không có account."""

import argparse
import sys
from datetime import date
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
    """Lỗi có chủ đích khi API Patient sai contract trạng thái hoặc quyền riêng tư."""


def require(response, label, statuses=(200,)):
    """Kiểm tra HTTP status và trả data trong ApiResponse."""
    if response.status_code not in statuses:
        try:
            detail = response.json().get("message") or str(response.json())[:500]
        except ValueError:
            detail = response.text[:500]
        raise ScenarioError(f"{label}: HTTP {response.status_code}, {detail}")
    return response.json().get("data")


def get_bookings(session, phone):
    """Lấy tối đa 100 booking thuộc đúng tài khoản Patient để kiểm tra dữ liệu trả về."""
    data = require(
        session.get(f"{BASE_API}/patient/bookings", params={"page": 0, "size": 100}, timeout=TIMEOUT),
        f"Lấy booking của {phone}",
    )
    bookings = data.get("content", []) if data else []
    if not bookings:
        raise ScenarioError(f"Tài khoản {phone} chưa có booking để kiểm thử")
    return bookings


def assert_no_queue_fields(bookings, phone):
    """Xác nhận response Patient không lộ thông tin điều phối hàng đợi nội bộ."""
    forbidden = {"queueNumber", "queuePosition", "priority", "priorityReason", "estimatedWait", "eta"}
    for booking in bookings:
        leaked = forbidden.intersection(booking.keys())
        if leaked:
            raise ScenarioError(f"Booking của {phone} làm lộ field nội bộ: {sorted(leaked)}")


def find_done_record(session, bookings, phone):
    """Tìm một booking DONE có phiếu khám để dùng làm mục tiêu kiểm tra IDOR."""
    for booking in bookings:
        if booking.get("bookingStatus") != 4:
            continue
        booking_id = booking.get("bookingId")
        response = session.get(
            f"{BASE_API}/patient/bookings/{booking_id}/medical-record",
            timeout=TIMEOUT,
        )
        if response.status_code == 200:
            record = require(response, f"Đọc phiếu khám của {phone}")
            if record and record.get("medicalRecordId"):
                return booking, record
    raise ScenarioError(f"Tài khoản {phone} chưa có booking DONE kèm phiếu khám để kiểm thử IDOR")


def prepare_done_record(patient, doctor, admin, receptionist, phone):
    """Tự tạo hồ sơ liên kết và hoàn tất một booking để có dữ liệu privacy độc lập."""
    suffix = str(uuid4())[:8]
    profile = require(
        patient.post(f"{BASE_API}/patient/profiles", json={
            "fullName": f"Privacy Test {suffix}",
            "dateOfBirth": "1994-04-12",
            "gender": 0,
            "phoneNumber": f"07{int(suffix[:6], 16) % 100000000:08d}",
            "relationshipType": 4,
        }, timeout=TIMEOUT),
        "Tạo hồ sơ liên kết cho privacy test",
    )
    schedule = prepare.approve_slot(admin, prepare.create_free_slot(doctor)["doctorScheduleId"])
    booking = prepare.create_booking(patient, phone, profile, schedule)
    booking_id = booking["bookingId"]

    check_in_key = str(uuid4())
    require(
        receptionist.post(
            f"{BASE_API}/receptionist/bookings/{booking_id}/check-in",
            headers={"Idempotency-Key": check_in_key},
            timeout=TIMEOUT,
        ),
        "Check-in booking privacy test",
    )
    accept_key = str(uuid4())
    require(
        doctor.post(
            f"{BASE_API}/doctor/bookings/{booking_id}/accept",
            headers={"Idempotency-Key": accept_key},
            timeout=TIMEOUT,
        ),
        "Bác sĩ tiếp nhận booking privacy test",
    )
    record = require(
        doctor.post(
            f"{BASE_API}/doctor/bookings/{booking_id}/medical-record",
            json={"initialDiagnosis": "Kiểm tra quyền riêng tư"},
            timeout=TIMEOUT,
        ),
        "Tạo phiếu khám privacy test",
        statuses=(201,),
    )
    require(
        doctor.post(
            f"{BASE_API}/doctor/medical-records/{record['medicalRecordId']}/entries",
            json={
                "chiefComplaint": "Kiểm tra dữ liệu Patient",
                "treatmentNote": "Theo dõi và bảo vệ dữ liệu cá nhân",
            },
            timeout=TIMEOUT,
        ),
        "Tạo nội dung phiếu khám privacy test",
        statuses=(201,),
    )
    complete_key = str(uuid4())
    require(
        doctor.post(
            f"{BASE_API}/doctor/bookings/{booking_id}/complete-without-charge",
            json={"reason": "CONSULTATION_ONLY"},
            headers={"Idempotency-Key": complete_key},
            timeout=TIMEOUT,
        ),
        "Hoàn tất booking privacy test",
    )
    print(f"[INFO] Check-in Idempotency-Key: {check_in_key}")
    print(f"[INFO] Accept Idempotency-Key: {accept_key}")
    print(f"[INFO] Complete Idempotency-Key: {complete_key}")
    return booking, record


def assert_hidden(response, label):
    """Xác nhận tài nguyên của Patient khác bị che giấu bằng HTTP 404."""
    if response.status_code != 404:
        raise ScenarioError(
            f"{label}: mong đợi HTTP 404 nhưng nhận {response.status_code}, "
            f"{prepare.response_message(response)}"
        )


def assert_forbidden(response, label):
    """Xác nhận lệnh Patient không được phép thực hiện trên booking của người khác."""
    if response.status_code != 403:
        raise ScenarioError(
            f"{label}: mong đợi HTTP 403 nhưng nhận {response.status_code}, "
            f"{prepare.response_message(response)}"
        )


def assert_booking_commands_denied(patient, booking_id, label):
    """Thử cả ba đường cancel và dời lịch bằng một booking không thuộc Patient."""
    assert_forbidden(
        patient.patch(
            f"{BASE_API}/patient/bookings/{booking_id}/cancel",
            json={"cancelReason": "Kiểm tra quyền truy cập"}, timeout=TIMEOUT,
        ),
        f"{label} tự hủy booking",
    )
    assert_forbidden(
        patient.get(
            f"{BASE_API}/patient/bookings/{booking_id}/reschedule-slots",
            params={"workDate": date.today().isoformat()}, timeout=TIMEOUT,
        ),
        f"{label} xem slot dời lịch",
    )
    assert_forbidden(
        patient.patch(
            f"{BASE_API}/patient/bookings/{booking_id}/reschedule",
            json={"newDoctorScheduleId": str(uuid4())}, timeout=TIMEOUT,
        ),
        f"{label} dời lịch",
    )


def main():
    """Chạy kiểm tra response trạng thái, ownership booking, invoice và dữ liệu phiếu khám."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--walk-in-booking-id",
        help="ID booking walk-in không có account để kiểm tra lỗi 500 do ownership null",
    )
    args = parser.parse_args()
    phone_a, phone_b = prepare.PATIENT_PHONES
    patient_a = prepare.login(phone_a, prepare.PATIENT_PASSWORD, "bệnh nhân A")
    patient_b = prepare.login(phone_b, prepare.PATIENT_PASSWORD, "bệnh nhân B")

    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    receptionist = prepare.login("0868688888", "Receptionist@123", "lễ tân")

    bookings_a = get_bookings(patient_a, phone_a)
    bookings_b = get_bookings(patient_b, phone_b)
    assert_no_queue_fields(bookings_a, phone_a)
    assert_no_queue_fields(bookings_b, phone_b)
    if {booking["bookingId"] for booking in bookings_a} & {booking["bookingId"] for booking in bookings_b}:
        raise ScenarioError("Hai tài khoản Patient cùng thấy một booking trong lịch sử")

    try:
        target_booking, target_record = find_done_record(patient_a, bookings_a, phone_a)
    except ScenarioError:
        target_booking, target_record = prepare_done_record(
            patient_a, doctor, admin, receptionist, phone_a
        )
    booking_id = target_booking["bookingId"]
    medical_record_id = target_record["medicalRecordId"]

    bookings_a = get_bookings(patient_a, phone_a)
    assert_no_queue_fields(bookings_a, phone_a)
    refreshed_target = next(
        (booking for booking in bookings_a if booking.get("bookingId") == booking_id),
        None,
    )
    if not refreshed_target or refreshed_target.get("bookingStatus") != 4:
        raise ScenarioError("Patient refetch không nhận booking mục tiêu ở trạng thái DONE=4")

    assert_hidden(
        patient_b.get(f"{BASE_API}/patient/bookings/{booking_id}/medical-record", timeout=TIMEOUT),
        "Patient B đọc phiếu khám của Patient A",
    )
    assert_hidden(
        patient_b.get(f"{BASE_API}/patient/medical-records/{medical_record_id}/xray", timeout=TIMEOUT),
        "Patient B đọc X-quang của Patient A",
    )
    assert_hidden(
        patient_b.get(f"{BASE_API}/patient/medical-records/{medical_record_id}/dental-chart", timeout=TIMEOUT),
        "Patient B đọc sơ đồ răng của Patient A",
    )

    invoice_response = patient_b.get(
        f"{BASE_API}/patient/invoices/booking/{booking_id}",
        timeout=TIMEOUT,
    )
    if invoice_response.status_code not in (403, 404):
        raise ScenarioError(
            "Patient B đọc hóa đơn của Patient A: "
            f"mong đợi HTTP 403/404 nhưng nhận {invoice_response.status_code}"
        )
    assert_booking_commands_denied(patient_b, booking_id, "Patient B")

    if args.walk_in_booking_id:
        assert_hidden(
            patient_a.get(
                f"{BASE_API}/patient/bookings/{args.walk_in_booking_id}/medical-record",
                timeout=TIMEOUT,
            ),
            "Patient A đọc booking walk-in không có account",
        )
        assert_booking_commands_denied(
            patient_a, args.walk_in_booking_id, "Patient A với booking walk-in"
        )
        print(f"[INFO] Booking walk-in không có account: {args.walk_in_booking_id}")

    statuses_a = sorted({booking.get("bookingStatus") for booking in bookings_a})
    statuses_b = sorted({booking.get("bookingStatus") for booking in bookings_b})
    print(f"[INFO] Patient A: {phone_a}")
    print(f"[INFO] Patient B: {phone_b}")
    print(f"[INFO] Booking mục tiêu: {booking_id}")
    print(f"[INFO] MedicalRecord mục tiêu: {medical_record_id}")
    print(f"[INFO] Trạng thái Patient A nhận được: {statuses_a}")
    print(f"[INFO] Trạng thái Patient B nhận được: {statuses_b}")
    print("[OK] Response booking Patient không có queue number, position, priority hoặc ETA")
    print("[OK] Booking medical record, X-quang và sơ đồ răng chặn truy cập chéo bằng HTTP 404")
    print(f"[OK] Invoice chặn truy cập chéo bằng HTTP {invoice_response.status_code}")
    print("[OK] Patient không thể hủy hoặc dời lịch của booking khác")
    print("\nSQL SELECT READ-ONLY:\n")
    print(
        "SELECT b.booking_id, b.booking_status, mr.medical_record_id, pp.account_id "
        "FROM booking b JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id "
        "LEFT JOIN medical_record mr ON mr.booking_id = b.booking_id "
        f"WHERE b.booking_id = '{booking_id}';"
    )
    if args.walk_in_booking_id:
        print(
            "SELECT b.booking_id, b.booking_status, pp.account_id "
            "FROM booking b JOIN patient_profile pp ON pp.patient_profile_id = b.patient_profile_id "
            f"WHERE b.booking_id = '{args.walk_in_booking_id}';"
        )
    print("\n[PASS] PATIENT STATUS/PRIVACY ĐÚNG CONTRACT")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
