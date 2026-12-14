"""03. Ma trận phân quyền theo vai trò ở tầng API.

Mục đích: mỗi endpoint chỉ cho đúng vai trò được phép. Chưa đăng nhập nhận 401,
đăng nhập sai vai trò nhận 403, đúng vai trò nhận 200. Endpoint công khai trả 200 khi chưa đăng nhập.

Precondition: Backend đang chạy, tài khoản seed của 4 vai trò còn hoạt động.
Dữ liệu tạo ra: không có. Các request ghi dùng ID giả nên nếu lọt qua phân quyền cũng chỉ trả 404.
"""

import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

TODAY = date.today()
FAKE_ID = "00000000-0000-0000-0000-000000000000"

# (phương thức, đường dẫn, tham số, body, tập vai trò được phép)
MATRIX = [
    ("GET", "/admin/patients", {"size": 5}, None, {"ADMIN"}),
    ("GET", "/admin/staffs", {"size": 5}, None, {"ADMIN"}),
    ("GET", "/admin/schedules/pending", None, None, {"ADMIN"}),
    ("GET", "/admin/dashboard/summary", None, None, {"ADMIN"}),
    ("GET", "/admin/reports/monthly", None, None, {"ADMIN"}),
    ("GET", "/admin/system-configs", None, None, {"ADMIN"}),
    ("GET", "/admin/services", {"size": 5}, None, {"ADMIN", "DOCTOR"}),
    ("GET", "/admin/rooms", {"size": 5}, None, {"ADMIN", "DOCTOR"}),
    ("GET", "/admin/cashier/invoices", {"size": 5}, None, {"ADMIN", "RECEPTIONIST"}),
    ("GET", "/receptionist/bookings/today", None, None, {"ADMIN", "RECEPTIONIST"}),
    ("GET", "/receptionist/queue", None, None, {"ADMIN", "RECEPTIONIST"}),
    ("GET", "/receptionist/dashboard/checkin-queue", None, None, {"RECEPTIONIST"}),
    ("GET", "/doctor/profile", None, None, {"DOCTOR"}),
    ("GET", "/doctor/queue", None, None, {"DOCTOR"}),
    ("GET", "/doctor/schedules/my", {"year": TODAY.year, "month": TODAY.month}, None, {"DOCTOR"}),
    ("GET", "/doctor/dashboard/today-stats", None, None, {"DOCTOR"}),
    ("GET", "/patient/profiles", None, None, {"PATIENT"}),
    ("GET", "/patient/bookings", None, None, {"PATIENT"}),
    ("GET", "/patient/notifications", None, None, {"PATIENT"}),
    # Lệnh ghi quan trọng: chỉ đúng vai trò mới qua được lớp phân quyền
    ("POST", "/admin/services", None, {}, {"ADMIN"}),  # ADMIN gửi thân rỗng nên không tạo dữ liệu
    ("PATCH", f"/admin/cashier/invoices/{FAKE_ID}/mark-paid", {"paymentMethod": 0}, None, {"ADMIN", "RECEPTIONIST"}),
    ("PATCH", f"/admin/schedules/{FAKE_ID}/approve", None, None, {"ADMIN"}),
    ("POST", f"/doctor/bookings/{FAKE_ID}/confirm-invoice", None, ac.confirm_invoice_body(), {"DOCTOR"}),
    ("POST", f"/receptionist/bookings/{FAKE_ID}/check-in", None, None, {"ADMIN", "RECEPTIONIST"}),
]

# Thân hợp lệ gửi cho vai trò bị chặn. Spring kiểm tra dữ liệu trước @PreAuthorize nên thân thiếu trường
# sẽ nhận 400 thay vì 403. Vai trò được phép vẫn gửi thân gốc để không tạo dữ liệu thật.
DENIED_PAYLOAD = {
    ("POST", "/admin/services"): {
        "departmentId": 1, "serviceName": "AUTO phân quyền", "description": "Kiểm thử",
        "serviceType": 0, "price": 100000, "durationMinutes": 30,
    },
}

PUBLIC = [
    "/public/health",
    "/public/booking/services",
    "/public/clinic/doctors",
]


def call(session, method, path, params, payload):
    """Gửi request kèm Idempotency-Key giả để không bị lỗi thiếu header trước khi xét quyền."""
    return ac.send(session, method, path, params=params, json=payload,
                   headers={"Idempotency-Key": ac.new_key()})


def body(r):
    """Chạy toàn bộ ma trận."""
    sessions = {
        "ADMIN": ac.login(config.ADMIN),
        "DOCTOR": ac.login(config.DOCTOR_A),
        "RECEPTIONIST": ac.login(config.RECEPTIONIST),
        "PATIENT": ac.login(config.PATIENT_A),
    }
    anonymous = ac.anonymous()

    r.section("Endpoint công khai")
    for path in PUBLIC:
        r.expect_status(f"Khách gọi {path}", ac.send(anonymous, "GET", path), 200)

    for method, path, params, payload, allowed in MATRIX:
        r.section(f"{method} {path} (cho phép: {', '.join(sorted(allowed))})")
        r.expect_status("Chưa đăng nhập", call(anonymous, method, path, params, payload), 401)
        for role, session in sessions.items():
            sent = payload if role in allowed else DENIED_PAYLOAD.get((method, path), payload)
            response = call(session, method, path, params, sent)
            if role in allowed:
                # Lệnh ghi dùng ID giả: qua được phân quyền thì nhận 400, 404 hoặc 409, không phải 403
                ok = response.status_code == 200 if method == "GET" else response.status_code not in (401, 403)
                r.case(f"{role} được phép", ok, f"HTTP {response.status_code}")
            else:
                r.expect_status(f"{role} bị chặn", response, 403)


if __name__ == "__main__":
    ac.run(ac.Reporter("03_PHANQUYEN", "03. MA TRẬN PHÂN QUYỀN API"), body)
