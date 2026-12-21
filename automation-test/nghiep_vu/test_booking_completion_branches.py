"""Kiểm tra hai nhánh hoàn thành: gửi khoản thu và hoàn tất không thu."""

import sys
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
    """Lỗi có chủ đích khi một nhánh completion sai contract."""


def require(response, label, statuses=(200,)):
    """Kiểm tra HTTP status và trả data trong ApiResponse."""
    if response.status_code not in statuses:
        try:
            detail = response.json().get("message") or str(response.json())[:500]
        except ValueError:
            detail = response.text[:500]
        raise ScenarioError(f"{label}: HTTP {response.status_code}, {detail}")
    return response.json().get("data")


def create_patient(session, label):
    """Tạo bệnh nhân walk-in riêng cho từng nhánh test."""
    suffix = str(uuid4())[:8]
    response = session.post(f"{BASE_API}/receptionist/patients", json={
        "fullName": f"Completion {label} {suffix}",
        "phoneNumber": f"07{int(suffix[:6], 16) % 100000000:08d}",
        "gender": 0,
        "dateOfBirth": "1992-06-15",
    }, timeout=TIMEOUT)
    return require(response, f"Tạo bệnh nhân {label}", statuses=(201,))


def create_in_progress_booking(doctor, admin, receptionist, label):
    """Tạo walk-in, check-in sẵn từ API hiện tại và để bác sĩ tiếp nhận."""
    patient = create_patient(receptionist, label)
    schedule = prepare.approve_slot(admin, prepare.create_free_slot(doctor)["doctorScheduleId"])
    walk_in_key = str(uuid4())
    booking = require(receptionist.post(f"{BASE_API}/receptionist/bookings", json={
        "patientProfileId": patient["patientProfileId"],
        "doctorScheduleId": schedule["doctorScheduleId"],
        "note": f"COMPLETION_BRANCH_{label}",
    }, headers={"Idempotency-Key": walk_in_key}, timeout=TIMEOUT),
        f"Tạo walk-in {label}", statuses=(201,))
    accept_key = str(uuid4())
    booking = require(doctor.post(f"{BASE_API}/doctor/bookings/{booking['bookingId']}/accept",
        json={"reason": "Kiểm thử tự động, hàng chờ có thể còn bệnh nhân khác"},  # DEF-13: tiếp nhận sai thứ tự cần lý do
        headers={"Idempotency-Key": accept_key}, timeout=TIMEOUT), f"Tiếp nhận {label}")
    return booking, walk_in_key, accept_key


def add_valid_clinical_record(doctor, booking_id):
    """Tạo hồ sơ đạt đủ ba điều kiện của ClinicalCompletionValidator."""
    record = require(doctor.post(f"{BASE_API}/doctor/bookings/{booking_id}/medical-record",
        json={"initialDiagnosis": "Viêm lợi nhẹ"}, timeout=TIMEOUT),
        "Tạo MedicalRecord", statuses=(201,))
    return require(doctor.post(
        f"{BASE_API}/doctor/medical-records/{record['medicalRecordId']}/entries",
        json={"chiefComplaint": "Đau và chảy máu lợi", "treatmentNote": "Vệ sinh và theo dõi"},
        timeout=TIMEOUT), "Tạo RecordEntry", statuses=(201,))


def main():
    """Chạy độc lập hai nhánh, retry cùng key và kiểm tra trạng thái cuối."""
    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    receptionist = prepare.login("0868688888", "Receptionist@123", "lễ tân")

    charged, charged_walk_in_key, charged_accept_key = create_in_progress_booking(
        doctor, admin, receptionist, "CHARGED")
    charged_id = charged["bookingId"]
    add_valid_clinical_record(doctor, charged_id)
    invoice = require(doctor.post(
        f"{BASE_API}/doctor/invoices/booking/{charged_id}/draft", timeout=TIMEOUT),
        "Tạo Invoice DRAFT")
    invoice = require(doctor.post(f"{BASE_API}/doctor/invoices/{invoice['invoiceId']}/items", json={
        "description": "Điều trị thử nghiệm completion",
        "unitPrice": 150000,
        "quantity": 1,
    }, timeout=TIMEOUT), "Thêm Invoice item")
    confirm_key = str(uuid4())
    confirm_url = f"{BASE_API}/doctor/bookings/{charged_id}/confirm-invoice"
    first_confirm = require(doctor.post(confirm_url, json={"collectionFlow": "POST_EXAM"},
        headers={"Idempotency-Key": confirm_key}, timeout=TIMEOUT), "Confirm Invoice lần đầu")
    replay_confirm = require(doctor.post(confirm_url, json={"collectionFlow": "POST_EXAM"},
        headers={"Idempotency-Key": confirm_key}, timeout=TIMEOUT), "Confirm Invoice replay")
    # Luồng POST_EXAM hiện tại: confirm-invoice chỉ chốt Invoice PENDING, booking vẫn IN_PROGRESS.
    # Bác sĩ phải gọi complete-visit (hoàn thành chuyên môn) thì booking mới sang WAITING_PAYMENT(7).
    require(doctor.post(f"{BASE_API}/doctor/bookings/{charged_id}/complete-visit",
        headers={"Idempotency-Key": str(uuid4())}, timeout=TIMEOUT), "Hoàn thành chuyên môn")
    charged_final = require(doctor.get(f"{BASE_API}/doctor/bookings/{charged_id}", timeout=TIMEOUT),
        "Đọc Booking có thu")
    if first_confirm["status"] != 1 or replay_confirm["invoiceId"] != first_confirm["invoiceId"]:
        raise ScenarioError("Confirm Invoice không idempotent")
    if charged_final["bookingStatus"] != 7:
        raise ScenarioError("Booking có thu không chuyển WAITING_PAYMENT")

    free, free_walk_in_key, free_accept_key = create_in_progress_booking(
        doctor, admin, receptionist, "NO_CHARGE")
    free_id = free["bookingId"]
    add_valid_clinical_record(doctor, free_id)
    complete_key = str(uuid4())
    complete_url = f"{BASE_API}/doctor/bookings/{free_id}/complete-without-charge"
    payload = {"reason": "CONSULTATION_ONLY"}
    require(doctor.post(complete_url, json=payload,
        headers={"Idempotency-Key": complete_key}, timeout=TIMEOUT), "Complete no-charge lần đầu")
    require(doctor.post(complete_url, json=payload,
        headers={"Idempotency-Key": complete_key}, timeout=TIMEOUT), "Complete no-charge replay")
    free_final = require(doctor.get(f"{BASE_API}/doctor/bookings/{free_id}", timeout=TIMEOUT),
        "Đọc Booking không thu")
    if free_final["bookingStatus"] != 4:
        raise ScenarioError("Booking không thu không chuyển DONE")

    print(f"[INFO] charged bookingId: {charged_id}")
    print(f"[INFO] invoiceId: {invoice['invoiceId']}")
    print(f"[INFO] charged Walk-in Idempotency-Key: {charged_walk_in_key}")
    print(f"[INFO] charged Accept Idempotency-Key: {charged_accept_key}")
    print(f"[INFO] Confirm Invoice Idempotency-Key: {confirm_key}")
    print(f"[INFO] no-charge bookingId: {free_id}")
    print(f"[INFO] no-charge Walk-in Idempotency-Key: {free_walk_in_key}")
    print(f"[INFO] no-charge Accept Idempotency-Key: {free_accept_key}")
    print(f"[INFO] Complete no-charge Idempotency-Key: {complete_key}")
    print("\nSQL SELECT READ-ONLY:\n")
    print(f"SELECT booking_id, booking_status, completed_at, no_charge_reason, no_charge_note FROM booking WHERE booking_id IN ('{charged_id}', '{free_id}');")
    print(f"SELECT invoice_id, booking_id, status, total_amount, final_amount FROM invoice WHERE invoice_id = '{invoice['invoiceId']}';")
    print(f"SELECT booking_id, status, completed_at FROM queue_entry WHERE booking_id IN ('{charged_id}', '{free_id}') ORDER BY booking_id, created_at;")
    print("\n[PASS] HAI NHÁNH COMPLETION ĐÚNG CONTRACT VÀ IDEMPOTENT")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
