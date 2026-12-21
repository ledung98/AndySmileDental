"""Chuẩn bị ba booking có tên rõ ràng để kiểm tra UI bác sĩ và lễ tân."""

import sys
from datetime import date, datetime

import requests


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


BASE_API = "http://localhost:8080/api"
TIMEOUT = 10
DOCTOR_PHONE = "0911111333"
DOCTOR_PASSWORD = "Doctor@123"
ADMIN_PHONE = "0900000001"
ADMIN_PASSWORD = "Admin@123"
PATIENT_PHONE = "0901111001"
PATIENT_PASSWORD = "andy@123"
SERVICE_ID = 1
BOOKING_TYPE = 1


class ScenarioError(RuntimeError):
    """Biểu diễn lỗi có chủ đích trong luồng chuẩn bị dữ liệu."""


def response_message(response):
    """Lấy thông báo ngắn từ ApiResponse để dễ chẩn đoán khi API lỗi."""
    try:
        payload = response.json()
        if isinstance(payload, dict):
            return payload.get("message") or str(payload)[:500]
    except ValueError:
        pass
    return response.text[:500] or "Không có nội dung phản hồi"


def require(response, step, statuses=(200,)):
    """Kiểm tra status và trả data từ ApiResponse."""
    if response.status_code not in statuses:
        raise ScenarioError(
            f"{step} thất bại: HTTP {response.status_code}, {response_message(response)}"
        )
    try:
        payload = response.json()
        return payload.get("data")
    except (ValueError, AttributeError) as exc:
        raise ScenarioError(f"{step} thất bại: response không đúng ApiResponse") from exc


def login(phone, password, label):
    """Đăng nhập đúng role và giữ cookie xác thực trong Session."""
    session = requests.Session()
    try:
        response = session.post(
            f"{BASE_API}/auth/login",
            json={"identifier": phone, "password": password},
            timeout=TIMEOUT,
        )
    except requests.RequestException as exc:
        raise ScenarioError(f"Không kết nối được Backend tại {BASE_API}") from exc
    require(response, f"Đăng nhập {label}")
    print(f"[OK] Đăng nhập {label}: {phone}")
    return session


def create_test_profiles(patient_session, run_code):
    """Tạo ba hồ sơ liên kết có tiền tố BN_TEST để không nhầm với bệnh nhân thật."""
    profiles = []
    for index in range(1, 4):
        name = f"BN_TEST_{index:02d}_{run_code}"
        response = patient_session.post(
            f"{BASE_API}/patient/profiles",
            json={
                "fullName": name,
                "dateOfBirth": f"199{index}-0{index}-1{index}",
                "gender": (index - 1) % 2,
                "phoneNumber": f"098700{run_code[-2:]}{index:02d}",
                "email": f"bn_test_{run_code.lower()}_{index}@example.com",
                "bloodType": "O+",
                "relationshipType": 4,
                "medicalHistory": "Dữ liệu kiểm thử UI availability signal",
            },
            timeout=TIMEOUT,
        )
        profile = require(response, f"Tạo hồ sơ {name}")
        profile_id = profile.get("patientProfileId") if profile else None
        if not profile_id:
            raise ScenarioError(f"Hồ sơ {name} không trả patientProfileId")
        profiles.append(profile)
        print(f"[OK] Tạo hồ sơ: {name} | {profile_id}")
    return profiles


def create_free_schedule(doctor_session):
    """Tạo một lịch hôm nay có ba chỗ tại khung 30 phút chưa bị trùng."""
    work_date = date.today().isoformat()
    for hour in range(8, 17):
        for minute in (0, 30):
            start_time = f"{hour:02d}:{minute:02d}:00"
            end_hour = hour if minute == 0 else hour + 1
            end_minute = 30 if minute == 0 else 0
            end_time = f"{end_hour:02d}:{end_minute:02d}:00"
            response = doctor_session.post(
                f"{BASE_API}/doctor/schedules",
                json={
                    "serviceId": SERVICE_ID,
                    "workDate": work_date,
                    "startTime": start_time,
                    "endTime": end_time,
                    "maxSlots": 3,
                },
                timeout=TIMEOUT,
            )
            if response.status_code == 200:
                schedule = require(response, "Bác sĩ đăng ký lịch khám")
                print(
                    f"[OK] Bác sĩ đăng ký lịch: {work_date} "
                    f"{start_time[:5]}-{end_time[:5]} | maxSlots=3"
                )
                return schedule
            if response.status_code != 409:
                raise ScenarioError(
                    f"Bác sĩ đăng ký lịch thất bại: HTTP {response.status_code}, "
                    f"{response_message(response)}"
                )
    raise ScenarioError("Không còn khung 30 phút trống từ 08:00 đến 17:00 hôm nay")


def approve_schedule(admin_session, schedule_id):
    """Duyệt đúng lịch bác sĩ vừa đăng ký."""
    response = admin_session.patch(
        f"{BASE_API}/admin/schedules/{schedule_id}/approve",
        timeout=TIMEOUT,
    )
    schedule = require(response, "Admin duyệt lịch khám")
    print(f"[OK] Admin duyệt lịch: {schedule_id}")
    return schedule


def create_booking(patient_session, profile, schedule):
    """Đặt lịch cho một hồ sơ BN_TEST vào lịch đã được duyệt."""
    response = patient_session.post(
        f"{BASE_API}/patient/bookings",
        json={
            "doctorScheduleId": schedule["doctorScheduleId"],
            "patientProfileId": profile["patientProfileId"],
            "serviceId": schedule.get("serviceId", SERVICE_ID),
            "workDate": schedule["workDate"],
            "bookingType": BOOKING_TYPE,
            "note": "AVAILABILITY_UI_TEST",
        },
        timeout=TIMEOUT,
    )
    booking = require(response, f"Đặt lịch cho {profile.get('fullName')}", statuses=(201,))
    print(
        f"[OK] Đặt lịch: {booking.get('patientName')} | "
        f"{booking.get('bookingCode')} | {booking.get('bookingId')}"
    )
    return booking


def main():
    """Chạy luồng từ đăng nhập đến khi có ba booking chờ lễ tân check-in."""
    run_code = datetime.now().strftime("%m%d%H%M%S")
    print("\nCHUẨN BỊ BOOKING KIỂM THỬ AVAILABILITY UI\n")

    patient = login(PATIENT_PHONE, PATIENT_PASSWORD, "bệnh nhân test")
    profiles = create_test_profiles(patient, run_code)
    doctor = login(DOCTOR_PHONE, DOCTOR_PASSWORD, "bác sĩ")
    schedule = create_free_schedule(doctor)
    admin = login(ADMIN_PHONE, ADMIN_PASSWORD, "Admin")
    schedule = approve_schedule(admin, schedule["doctorScheduleId"])
    bookings = [create_booking(patient, profile, schedule) for profile in profiles]

    print("\nHOÀN TẤT CHUẨN BỊ DỮ LIỆU")
    print(f"Ngày khám : {schedule.get('workDate')}")
    print(f"Bác sĩ    : {schedule.get('doctorFullName')} ({schedule.get('doctorStaffId')})")
    print(f"Khung giờ : {schedule.get('startTime')} - {schedule.get('endTime')}")
    print(f"Schedule  : {schedule.get('doctorScheduleId')}")
    for index, booking in enumerate(bookings, start=1):
        print(
            f"Booking {index}: {booking.get('bookingCode')} | "
            f"{booking.get('patientName')} | {booking.get('bookingId')}"
        )

    print("\nBước tiếp theo dành cho người kiểm thử:")
    print("1. Đăng nhập lễ tân: 0868688888 / Receptionist@123")
    print("2. Mở http://localhost:5173/receptionist/checkin")
    print("3. Check-in các booking có tên BN_TEST ở trên")
    print("4. Không check-in dữ liệu bệnh nhân khác")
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
