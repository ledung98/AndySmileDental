"""Kiểm tra Clinical Workspace, completion validator và amendment trong ngày."""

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
    """Lỗi có chủ đích khi Clinical Workspace không đáp ứng contract."""


def message(response):
    """Lấy message dễ đọc từ ApiResponse."""
    try:
        return response.json().get("message") or str(response.json())[:500]
    except (ValueError, AttributeError):
        return response.text[:500]


def require(response, label, statuses=(200,)):
    """Kiểm tra HTTP status và trả phần data."""
    if response.status_code not in statuses:
        raise ScenarioError(f"{label}: HTTP {response.status_code}, {message(response)}")
    return response.json().get("data")


def create_patient(session):
    """Tạo hồ sơ walk-in riêng để scenario không phụ thuộc booking cũ."""
    suffix = str(uuid4())[:8]
    response = session.post(f"{BASE_API}/receptionist/patients", json={
        "fullName": f"Clinical Test {suffix}",
        "phoneNumber": f"07{int(suffix[:6], 16) % 100000000:08d}",
        "gender": 0,
        "dateOfBirth": "1994-04-12",
    }, timeout=TIMEOUT)
    return require(response, "Tạo bệnh nhân", statuses=(201,))


def main():
    """Tạo ca khám, lưu nháp, hoàn tất và amendment trong cùng ngày."""
    doctor = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    receptionist = prepare.login("0868688888", "Receptionist@123", "lễ tân")
    patient = create_patient(receptionist)
    schedule = prepare.approve_slot(admin, prepare.create_free_slot(doctor)["doctorScheduleId"])

    walk_in_key = str(uuid4())
    booking = require(receptionist.post(f"{BASE_API}/receptionist/bookings", json={
        "patientProfileId": patient["patientProfileId"],
        "doctorScheduleId": schedule["doctorScheduleId"],
        "note": "CLINICAL_WORKSPACE_TEST",
    }, headers={"Idempotency-Key": walk_in_key}, timeout=TIMEOUT),
        "Tạo booking walk-in", statuses=(201,))
    booking_id = booking["bookingId"]

    accept_key = str(uuid4())
    require(doctor.post(f"{BASE_API}/doctor/bookings/{booking_id}/accept",
            headers={"Idempotency-Key": accept_key}, timeout=TIMEOUT), "Bác sĩ tiếp nhận")
    record = require(doctor.post(f"{BASE_API}/doctor/bookings/{booking_id}/medical-record",
            json={"initialDiagnosis": "Sâu răng"}, timeout=TIMEOUT),
        "Tạo MedicalRecord", statuses=(201,))
    medical_record_id = record["medicalRecordId"]
    record = require(doctor.post(f"{BASE_API}/doctor/medical-records/{medical_record_id}/entries",
            json={"chiefComplaint": "Đau răng khi ăn nhai",
                  "treatmentNote": "Làm sạch và theo dõi"}, timeout=TIMEOUT),
        "Tạo RecordEntry", statuses=(201,))
    record_entry_id = record["entries"][0]["recordEntryId"]

    complete_key = str(uuid4())
    require(doctor.post(f"{BASE_API}/doctor/bookings/{booking_id}/complete-without-charge",
            json={"reason": "CONSULTATION_ONLY"},
            headers={"Idempotency-Key": complete_key}, timeout=TIMEOUT), "Hoàn tất không thu")
    rejected = doctor.put(f"{BASE_API}/doctor/medical-records/{medical_record_id}",
                          json={"finalDiagnosis": "Không được sửa trực tiếp"}, timeout=TIMEOUT)
    if rejected.status_code not in (400, 409):
        raise ScenarioError("Cập nhật trực tiếp sau DONE không bị từ chối")

    amended = require(doctor.post(f"{BASE_API}/doctor/medical-records/{medical_record_id}/amend",
            json={"finalDiagnosis": "Sâu ngà răng", "professionalConclusion": "Theo dõi đáp ứng",
                  "reason": "Bổ sung kết luận sau khi xem lại hồ sơ"}, timeout=TIMEOUT),
        "Amendment trong ngày")
    if not amended.get("editedAfterDone") or not amended.get("lastEditedAt"):
        raise ScenarioError("MedicalRecord chưa ghi dấu amendment sau DONE")

    print(f"[INFO] bookingId: {booking_id}")
    print(f"[INFO] medicalRecordId: {medical_record_id}")
    print(f"[INFO] recordEntryId: {record_entry_id}")
    print(f"[INFO] Walk-in Idempotency-Key: {walk_in_key}")
    print(f"[INFO] Accept Idempotency-Key: {accept_key}")
    print(f"[INFO] Complete Idempotency-Key: {complete_key}")
    print("\nSQL SELECT READ-ONLY:\n")
    print(f"SELECT medical_record_id, final_diagnosis, professional_conclusion, edited_after_done, last_edited_at FROM medical_record WHERE medical_record_id = '{medical_record_id}';")
    print(f"SELECT record_entry_id, entry_order, chief_complaint, treatment_note FROM record_entry WHERE medical_record_id = '{medical_record_id}';")
    print(f"SELECT medical_record_amendment_id, reason, edited_at FROM medical_record_amendment WHERE medical_record_id = '{medical_record_id}';")
    print("\n[PASS] CLINICAL WORKSPACE VÀ AMENDMENT ĐÚNG CONTRACT")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
