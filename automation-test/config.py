"""Cấu hình chung cho bộ kiểm thử tự động AndySmileDental.

Mọi giá trị đều đọc được từ biến môi trường để chạy cùng một bộ script cho local và bản deploy.
Mật khẩu mặc định là mật khẩu của dữ liệu seed local (đã ghi trong TEST_ACCOUNTS.md), khi chạy
với bản deploy thì đặt lại bằng biến môi trường, không sửa vào file này.
"""

import os

# Địa chỉ Backend, có thể ghi đè bằng tham số --base-url của run_all.py hoặc biến ANDY_BASE_URL
BASE_URL = os.environ.get("ANDY_BASE_URL", "http://localhost:8080").rstrip("/")
BASE_API = f"{BASE_URL}/api"

# Địa chỉ Frontend dùng cho các script Selenium trong thư mục ui
FE_URL = os.environ.get("ANDY_FE_URL", "http://localhost:5173").rstrip("/")

TIMEOUT = int(os.environ.get("ANDY_TIMEOUT", "20"))

# Tài khoản seed. Số điện thoại cố định, mật khẩu đọc từ biến môi trường nếu có.
ADMIN = {
    "phone": os.environ.get("ANDY_ADMIN_PHONE", "0900000001"),
    "password": os.environ.get("ANDY_ADMIN_PASSWORD", "Admin@123"),
    "label": "Admin",
}
DOCTOR_A = {
    "phone": os.environ.get("ANDY_DOCTOR_PHONE", "0911111333"),
    "password": os.environ.get("ANDY_DOCTOR_PASSWORD", "Doctor@123"),
    "label": "bác sĩ A",
}
DOCTOR_B = {
    "phone": os.environ.get("ANDY_DOCTOR_B_PHONE", "0900000003"),
    "password": os.environ.get("ANDY_DOCTOR_B_PASSWORD", "Doctor@123"),
    "label": "bác sĩ B",
}
RECEPTIONIST = {
    "phone": os.environ.get("ANDY_RECEPTIONIST_PHONE", "0868688888"),
    "password": os.environ.get("ANDY_RECEPTIONIST_PASSWORD", "Receptionist@123"),
    "label": "lễ tân",
}
PATIENT_A = {
    "phone": os.environ.get("ANDY_PATIENT_PHONE", "0901111001"),
    "password": os.environ.get("ANDY_PATIENT_PASSWORD", "andy@123"),
    "label": "bệnh nhân A",
}
PATIENT_B = {
    "phone": os.environ.get("ANDY_PATIENT_B_PHONE", "0901111002"),
    "password": os.environ.get("ANDY_PATIENT_B_PASSWORD", "andy@123"),
    "label": "bệnh nhân B",
}

# Dịch vụ dùng để bác sĩ A mở ca khám. Phải thuộc khoa của bác sĩ A.
SERVICE_ID = int(os.environ.get("ANDY_SERVICE_ID", "1"))

# Mật khẩu mặc định Backend gán khi Admin tạo nhân viên mới (AdminStaffServiceImpl)
DEFAULT_STAFF_PASSWORD = {
    0: "Admin@123",
    1: "Doctor@123",
    2: "Receptionist@123",
}

# Mã enum dùng trong response (ordinal), giữ đúng thứ tự trong package constant của Backend
BOOKING_STATUS = {
    "PENDING": 0, "BOOKED": 1, "CHECKED_IN": 2, "IN_PROGRESS": 3,
    "DONE": 4, "CANCELLED": 5, "NO_SHOW": 6, "WAITING_PAYMENT": 7,
}
CONFIRM_STATUS = {"SELF": 0, "PENDING_CONFIRM": 1, "CONFIRMED": 2, "REJECTED": 3}
INVOICE_STATUS = {"DRAFT": 0, "PENDING": 1, "PAID": 2, "CANCELLED": 3}
PAYMENT_METHOD = {"OFFLINE": 0, "VNPAY": 1}


def is_local():
    """Trả True khi đang chạy với Backend trên máy người dùng."""
    return "localhost" in BASE_URL or "127.0.0.1" in BASE_URL
