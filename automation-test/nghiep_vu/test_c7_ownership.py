"""TASK-C7: chỉ bác sĩ phụ trách mới ghi được X-quang, sơ đồ răng; bác sĩ khác không xem được.

Cách chạy từ thư mục gốc workspace:
    python .\\automation-test\\nghiep_vu\\test_c7_ownership.py

Precondition: Backend IntelliJ chạy bản code mới tại localhost:8080; tài khoản seed bác sĩ A
(prepare_queue_bookings.DOCTOR_PHONE), bác sĩ B (test_transfer_doctor_concurrency.TARGET_DOCTOR_PHONE),
Admin và lễ tân 0868688888.
Dữ liệu tạo ra: một bệnh nhân walk-in, một lịch của bác sĩ A, một booking, một phiếu khám và sơ đồ răng.
Cuối script bác sĩ A hoàn tất ca không thu để không để booking treo IN_PROGRESS.
Upload X-quang thật của bác sĩ A sẽ đẩy file lên Cloudinary, nên chỉ chạy khi đặt C7_UPLOAD=1.
"""

import base64
import os
import sys
from uuid import uuid4

import requests

import prepare_queue_bookings as prepare
import test_transfer_doctor_concurrency as transfer_setup


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = "http://localhost:8080/api"
TIMEOUT = 20

# Ảnh PNG 1x1 pixel, chỉ dùng để gửi multipart hợp lệ
TINY_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
)
CHART = {"teeth": [{"toothNumber": 11, "condition": "CARIES", "notes": "C7_OWNERSHIP_TEST"}]}


class ScenarioError(RuntimeError):
    """Bước chuẩn bị dữ liệu không thành công."""


def message(response):
    """Lấy message dễ đọc từ ApiResponse."""
    try:
        return response.json().get("message") or str(response.json())[:300]
    except (ValueError, AttributeError):
        return response.text[:300]


def require(response, label, statuses=(200,)):
    """Kiểm tra HTTP status của bước chuẩn bị và trả phần data."""
    if response.status_code not in statuses:
        raise ScenarioError(f"{label}: HTTP {response.status_code}, {message(response)}")
    return response.json().get("data")


def prepare_medical_record():
    """Tạo walk-in cho bác sĩ A, bác sĩ A tiếp nhận và tạo phiếu khám."""
    doctor_a = prepare.login(prepare.DOCTOR_PHONE, prepare.DOCTOR_PASSWORD, "bác sĩ A")
    doctor_b = prepare.login(transfer_setup.TARGET_DOCTOR_PHONE,
                             transfer_setup.TARGET_DOCTOR_PASSWORD, "bác sĩ B")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")
    receptionist = prepare.login("0868688888", "Receptionist@123", "lễ tân")

    suffix = str(uuid4())[:8]
    patient = require(receptionist.post(f"{BASE_API}/receptionist/patients", json={
        "fullName": f"C7 Ownership {suffix}",
        "phoneNumber": f"07{int(suffix[:6], 16) % 100000000:08d}",
        "gender": 0,
        "dateOfBirth": "1990-01-01",
    }, timeout=TIMEOUT), "Tạo bệnh nhân", statuses=(201,))
    schedule = prepare.approve_slot(admin, prepare.create_free_slot(doctor_a)["doctorScheduleId"])
    walk_in_key = str(uuid4())
    booking = require(receptionist.post(f"{BASE_API}/receptionist/bookings", json={
        "patientProfileId": patient["patientProfileId"],
        "doctorScheduleId": schedule["doctorScheduleId"],
        "note": "C7_OWNERSHIP_TEST",
    }, headers={"Idempotency-Key": walk_in_key}, timeout=TIMEOUT),
        "Tạo booking walk-in", statuses=(201,))
    booking_id = booking["bookingId"]
    accept_key = str(uuid4())
    require(doctor_a.post(f"{BASE_API}/doctor/bookings/{booking_id}/accept",
            headers={"Idempotency-Key": accept_key}, timeout=TIMEOUT), "Bác sĩ A tiếp nhận")
    record = require(doctor_a.post(f"{BASE_API}/doctor/bookings/{booking_id}/medical-record",
            json={"initialDiagnosis": "C7 ownership"}, timeout=TIMEOUT),
        "Tạo MedicalRecord", statuses=(201,))
    print(f"[INFO] patientProfileId: {patient['patientProfileId']}")
    print(f"[INFO] bookingId: {booking_id}")
    print(f"[INFO] medicalRecordId: {record['medicalRecordId']}")
    print(f"[INFO] Walk-in Idempotency-Key: {walk_in_key}")
    print(f"[INFO] Accept Idempotency-Key: {accept_key}")
    return doctor_a, doctor_b, booking_id, record["medicalRecordId"], patient["patientProfileId"]


def check(results, label, response, expected):
    """Ghi lại một testcase so sánh status thực tế với kỳ vọng."""
    ok = response.status_code == expected
    results.append(ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {label}: mong đợi {expected}, nhận {response.status_code}"
          f" ({message(response)})")


def main():
    """Chạy các testcase phân quyền và in kết luận."""
    print("\nTASK-C7: PHÂN QUYỀN X-QUANG VÀ SƠ ĐỒ RĂNG\n")
    doctor_a, doctor_b, booking_id, record_id, profile_id = prepare_medical_record()
    results = []
    print()

    # Ghi: bác sĩ B không phụ trách booking
    check(results, "B lưu sơ đồ răng cho booking của A", doctor_b.put(
        f"{BASE_API}/doctor/medical-records/{record_id}/dental-chart", json=CHART, timeout=TIMEOUT), 403)
    check(results, "B upload X-quang cho booking của A", doctor_b.post(
        f"{BASE_API}/doctor/medical-records/{record_id}/xray",
        files={"file": ("c7.png", TINY_PNG, "image/png")}, timeout=TIMEOUT), 403)

    # Đọc: bác sĩ B chưa từng có booking với hồ sơ này
    check(results, "B xem sơ đồ răng", doctor_b.get(
        f"{BASE_API}/doctor/medical-records/{record_id}/dental-chart", timeout=TIMEOUT), 403)
    check(results, "B xem danh sách X-quang", doctor_b.get(
        f"{BASE_API}/doctor/medical-records/{record_id}/xray", timeout=TIMEOUT), 403)
    check(results, "B xem lịch sử răng của hồ sơ", doctor_b.get(
        f"{BASE_API}/doctor/patients/{profile_id}/dental-history", timeout=TIMEOUT), 403)

    # Bác sĩ A phụ trách: làm được
    check(results, "A lưu sơ đồ răng", doctor_a.put(
        f"{BASE_API}/doctor/medical-records/{record_id}/dental-chart", json=CHART, timeout=TIMEOUT), 200)
    check(results, "A xem sơ đồ răng", doctor_a.get(
        f"{BASE_API}/doctor/medical-records/{record_id}/dental-chart", timeout=TIMEOUT), 200)
    check(results, "A xem danh sách X-quang", doctor_a.get(
        f"{BASE_API}/doctor/medical-records/{record_id}/xray", timeout=TIMEOUT), 200)
    check(results, "A xem lịch sử răng của hồ sơ", doctor_a.get(
        f"{BASE_API}/doctor/patients/{profile_id}/dental-history", timeout=TIMEOUT), 200)
    if os.environ.get("C7_UPLOAD") == "1":
        check(results, "A upload X-quang (Cloudinary thật)", doctor_a.post(
            f"{BASE_API}/doctor/medical-records/{record_id}/xray",
            files={"file": ("c7.png", TINY_PNG, "image/png")}, timeout=TIMEOUT), 200)
    else:
        print("  [SKIP] A upload X-quang: đặt C7_UPLOAD=1 nếu muốn đẩy file thật lên Cloudinary")

    # /api/address/** không còn public: không có cookie thì phải 401
    check(results, "Gọi /api/address/provinces không đăng nhập", requests.get(
        f"{BASE_API}/address/provinces", timeout=TIMEOUT), 401)

    # Dọn: hoàn tất ca không thu để booking không treo IN_PROGRESS
    complete = doctor_a.post(f"{BASE_API}/doctor/bookings/{booking_id}/complete-without-charge",
                             json={"reason": "CONSULTATION_ONLY"},
                             headers={"Idempotency-Key": str(uuid4())}, timeout=TIMEOUT)
    print(f"\n  [INFO] Hoàn tất ca không thu: HTTP {complete.status_code} ({message(complete)})")

    print("\nSQL SELECT READ-ONLY:\n")
    print(f"SELECT id, tooth_number, condition, notes FROM tooth_record WHERE medical_record_id = '{record_id}';")
    print(f"SELECT id, image_path FROM xray_image WHERE medical_record_id = '{record_id}';")
    passed = sum(results)
    print(f"\nKết quả: {passed}/{len(results)} testcase đạt")
    print("[PASS] PHÂN QUYỀN ĐÚNG" if all(results) else "[FAIL] CÓ TESTCASE KHÔNG ĐẠT")
    return 0 if all(results) else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
