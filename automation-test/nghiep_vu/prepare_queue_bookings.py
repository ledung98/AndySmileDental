"""
Chuẩn bị dữ liệu kiểm thử Queue trên giao diện lễ tân.

Luồng thực hiện:
1. Bác sĩ đăng nhập và tạo một slot 30 phút cho hôm nay, maxSlots = 2.
2. Admin đăng nhập và duyệt slot vừa tạo.
3. Hai bệnh nhân đăng nhập, lấy hồ sơ mặc định và cùng đặt slot đó.

Script cố ý không check-in. Người kiểm thử đăng nhập giao diện lễ tân và tự thao tác
check-in để quan sát thông báo, hàng chờ và các lỗi giao diện nếu có.
"""

import os
import sys
from datetime import date

import requests


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")


BASE_API = "http://localhost:8080/api"
REQUEST_TIMEOUT = 10

# Có thể đổi bác sĩ bằng biến môi trường khi bác sĩ mặc định đã kín khung 30 phút trong ngày
DOCTOR_PHONE = os.environ.get("DOC_TESTS_DOCTOR_PHONE", "0911111333")
DOCTOR_PASSWORD = "Doctor@123"
ADMIN_PHONE = "0900000001"
ADMIN_PASSWORD = "Admin@123"
PATIENT_PASSWORD = "andy@123"
PATIENT_PHONES = ("0901111001", "0901111002")
PATIENT_PROFILE_SEEDS = {
    "0901111001": {
        "fullName": "Trần Minh Khoa",
        "dateOfBirth": "1990-05-15",
        "gender": 0,
        "bloodType": "A+",
    },
    "0901111002": {
        "fullName": "Nguyễn Thị Hương",
        "dateOfBirth": "1985-08-22",
        "gender": 1,
        "bloodType": "B+",
    },
}

SERVICE_ID = 1
BOOKING_TYPE = 1


class ScenarioError(RuntimeError):
    """Lỗi có chủ đích khi một bước chuẩn bị dữ liệu không thành công."""


def response_message(response):
    """Lấy thông báo dễ đọc từ ApiResponse, fallback về nội dung HTTP rút gọn."""
    try:
        payload = response.json()
        if isinstance(payload, dict):
            return payload.get("message") or str(payload)[:500]
    except ValueError:
        pass
    return response.text[:500] or "Không có nội dung phản hồi"


def require_success(response, step, expected_statuses=(200,)):
    """Dừng scenario và hiển thị lỗi API nếu status không đúng mong đợi."""
    if response.status_code not in expected_statuses:
        raise ScenarioError(
            f"{step} thất bại: HTTP {response.status_code}, "
            f"{response_message(response)}"
        )
    try:
        return response.json().get("data")
    except (ValueError, AttributeError) as exc:
        raise ScenarioError(f"{step} thất bại: response không đúng ApiResponse") from exc


def login(phone, password, role_label):
    """Đăng nhập một role bằng requests.Session để giữ thông tin xác thực."""
    session = requests.Session()
    try:
        response = session.post(
            f"{BASE_API}/auth/login",
            json={"identifier": phone, "password": password},
            timeout=REQUEST_TIMEOUT,
        )
    except requests.RequestException as exc:
        raise ScenarioError(
            f"Không kết nối được backend tại {BASE_API}: {exc}"
        ) from exc

    require_success(response, f"Đăng nhập {role_label}")
    print(f"[OK] Đăng nhập {role_label}: {phone}")
    return session


def find_room_for_doctor(doctor_session):
    """Chọn phòng đang hoạt động đúng khoa bác sĩ để lịch thử có phòng thực tế."""
    profile = require_success(
        doctor_session.get(f"{BASE_API}/doctor/profile", timeout=REQUEST_TIMEOUT),
        "Lấy khoa bác sĩ",
    )
    department_id = profile.get("departmentId")
    if department_id is None:
        raise ScenarioError("Bác sĩ thử nghiệm chưa có khoa để chọn phòng")
    page = require_success(
        doctor_session.get(
            f"{BASE_API}/admin/rooms",
            params={"departmentId": department_id, "active": "true", "size": 100},
            timeout=REQUEST_TIMEOUT,
        ),
        "Lấy phòng của khoa",
    )
    rooms = page.get("content") or []
    if not rooms:
        raise ScenarioError("Khoa của bác sĩ thử nghiệm chưa có phòng đang hoạt động")
    return rooms[0]


def create_free_slot(doctor_session):
    """Thử các khung 30 phút có phòng cho đến khi tạo được lịch không trùng."""
    work_date = date.today().isoformat()
    room = find_room_for_doctor(doctor_session)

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
                    "roomId": room["roomId"],
                    "workDate": work_date,
                    "startTime": start_time,
                    "endTime": end_time,
                    "maxSlots": 2,
                },
                timeout=REQUEST_TIMEOUT,
            )

            if response.status_code == 200:
                data = require_success(response, "Tạo slot hôm nay")
                print(
                    f"[OK] Tạo slot: {work_date} {start_time[:5]}-{end_time[:5]}, "
                    f"maxSlots=2, phòng={room['roomName']}"
                )
                return data

            if response.status_code != 409:
                raise ScenarioError(
                    f"Tạo slot thất bại: HTTP {response.status_code}, "
                    f"{response_message(response)}"
                )

    raise ScenarioError(
        "Không còn khung 30 phút trống từ 08:00 đến 17:00 cho bác sĩ trong hôm nay."
    )


def approve_slot(admin_session, schedule_id):
    """Admin duyệt đúng slot vừa được bác sĩ tạo."""
    response = admin_session.patch(
        f"{BASE_API}/admin/schedules/{schedule_id}/approve",
        timeout=REQUEST_TIMEOUT,
    )
    data = require_success(response, "Admin duyệt slot")
    print(f"[OK] Admin duyệt slot: {schedule_id}")
    return data


def get_or_create_default_profile(patient_session, phone):
    """Lấy hồ sơ mặc định hoặc tạo hồ sơ SELF đầu tiên từ dữ liệu test chuẩn."""
    response = patient_session.get(
        f"{BASE_API}/patient/profiles",
        timeout=REQUEST_TIMEOUT,
    )
    profiles = require_success(response, f"Lấy hồ sơ bệnh nhân {phone}") or []
    active_profiles = [profile for profile in profiles if not profile.get("deleted", False)]

    if not active_profiles:
        seed = PATIENT_PROFILE_SEEDS.get(phone)
        if not seed:
            raise ScenarioError(
                f"Tài khoản {phone} chưa có hồ sơ và không có dữ liệu seed để tạo"
            )

        create_response = patient_session.post(
            f"{BASE_API}/patient/profiles",
            json=seed,
            timeout=REQUEST_TIMEOUT,
        )
        profile = require_success(
            create_response,
            f"Tạo hồ sơ SELF cho bệnh nhân {phone}",
        )
        print(f"[OK] Tạo hồ sơ SELF cho {phone}: {profile.get('fullName')}")
        return profile

    profile = next(
        (item for item in active_profiles if item.get("defaultProfile")),
        next((item for item in active_profiles if item.get("self")), active_profiles[0]),
    )
    profile_id = profile.get("patientProfileId")
    if not profile_id:
        raise ScenarioError(f"API hồ sơ của {phone} không trả patientProfileId")

    return profile


def create_booking(patient_session, phone, profile, schedule):
    """Đặt lịch vào slot đã duyệt bằng hồ sơ thuộc tài khoản đang đăng nhập."""
    response = patient_session.post(
        f"{BASE_API}/patient/bookings",
        json={
            "doctorScheduleId": schedule["doctorScheduleId"],
            "patientProfileId": profile["patientProfileId"],
            "serviceId": schedule.get("serviceId", SERVICE_ID),
            "workDate": schedule["workDate"],
            "bookingType": BOOKING_TYPE,
            "note": "QUEUE_UI_TEST",
        },
        timeout=REQUEST_TIMEOUT,
    )
    booking = require_success(
        response,
        f"Bệnh nhân {phone} đặt lịch",
        expected_statuses=(201,),
    )
    print(
        f"[OK] {phone} đặt lịch: {booking.get('bookingCode')} "
        f"({profile.get('fullName')})"
    )
    return booking


def main():
    """Chạy toàn bộ scenario và in dữ liệu cần dùng khi kiểm tra UI lễ tân."""
    print("\nCHUẨN BỊ HAI BOOKING ĐỂ KIỂM TRA QUEUE UI\n")

    # Kiểm tra profile trước để không tạo thêm slot nếu dữ liệu bệnh nhân chưa hợp lệ.
    patients = []
    for phone in PATIENT_PHONES:
        patient_session = login(phone, PATIENT_PASSWORD, "bệnh nhân")
        profile = get_or_create_default_profile(patient_session, phone)
        patients.append((phone, patient_session, profile))

    doctor_session = login(DOCTOR_PHONE, DOCTOR_PASSWORD, "bác sĩ")
    schedule = create_free_slot(doctor_session)

    admin_session = login(ADMIN_PHONE, ADMIN_PASSWORD, "Admin")
    schedule = approve_slot(admin_session, schedule["doctorScheduleId"])

    bookings = []
    for phone, patient_session, profile in patients:
        bookings.append(create_booking(patient_session, phone, profile, schedule))

    print("\nHOÀN TẤT CHUẨN BỊ DỮ LIỆU")
    print(f"Ngày khám : {schedule.get('workDate')}")
    print(
        f"Bác sĩ    : {schedule.get('doctorFullName')} "
        f"({schedule.get('doctorStaffId')})"
    )
    print(f"Khung giờ : {schedule.get('startTime')} - {schedule.get('endTime')}")
    print(f"Schedule  : {schedule.get('doctorScheduleId')}")
    for index, booking in enumerate(bookings, start=1):
        print(
            f"Booking {index}: {booking.get('bookingCode')} | "
            f"{booking.get('patientName')} | {booking.get('bookingId')}"
        )

    print("\nBước tiếp theo:")
    print("1. Đăng nhập lễ tân: 0868688888 / Receptionist@123")
    print("2. Mở http://localhost:5173/receptionist/checkin")
    print("3. Tự check-in lần lượt hai booking ở trên để kiểm tra Queue UI")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except ScenarioError as exc:
        print(f"\n[FAIL] {exc}")
        if "booking active" in str(exc).lower():
            print("Script không tự hủy booking active hoặc dữ liệu cũ.")
        sys.exit(1)
    except requests.RequestException as exc:
        print(f"\n[FAIL] Lỗi kết nối HTTP: {exc}")
        sys.exit(1)
