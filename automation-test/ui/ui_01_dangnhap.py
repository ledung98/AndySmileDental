"""UI 01. Đăng nhập trên giao diện cho 4 vai trò và chặn truy cập trái vai trò.

Mục đích: đăng nhập đúng chuyển tới trang chủ của từng vai trò; sai thông tin ở lại trang đăng nhập;
vai trò khác không mở được trang của lễ tân và Admin; đăng xuất xong vào trang cần đăng nhập thì bị đưa về /login.

Precondition: Frontend chạy tại ANDY_FE_URL, Backend đang chạy, Chrome và chromedriver khớp phiên bản.
Dữ liệu tạo ra: không có. Không thử sai mật khẩu quá 2 lần để tài khoản seed không bị chờ 30 giây.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402
import ui_common as ui  # noqa: E402

# Bảng testcase theo kiểu dữ liệu đầu vào và kết quả mong đợi
LOGIN_CASES = [
    {"label": "Admin đăng nhập đúng", "account": config.ADMIN, "password": None, "expected": "/admin/dashboard"},
    {"label": "Bác sĩ đăng nhập đúng", "account": config.DOCTOR_A, "password": None, "expected": "/doctor/dashboard"},
    {"label": "Lễ tân đăng nhập đúng", "account": config.RECEPTIONIST, "password": None, "expected": "/receptionist/checkin"},
    {"label": "Bệnh nhân đăng nhập đúng", "account": config.PATIENT_A, "password": None, "expected": None},
    {"label": "Bệnh nhân nhập sai mật khẩu", "account": config.PATIENT_A, "password": "SaiMatKhau1", "expected": "/login"},
    {"label": "Số điện thoại không tồn tại", "account": {"phone": "0799999999"}, "password": "SaiMatKhau1", "expected": "/login"},
]

BLOCKED_CASES = [
    {"label": "Bệnh nhân mở trang Admin", "account": config.PATIENT_A, "path": "/admin/dashboard"},
    {"label": "Bác sĩ mở trang lễ tân", "account": config.DOCTOR_A, "path": "/receptionist/checkin"},
    {"label": "Lễ tân mở trang Admin", "account": config.RECEPTIONIST, "path": "/admin/dashboard"},
]


def body(r):
    """Chạy bảng testcase trên trình duyệt."""
    driver = ui.new_driver()
    try:
        r.section("Đăng nhập theo bảng dữ liệu")
        for case in LOGIN_CASES:
            password = case["password"] or case["account"]["password"]
            left_login = ui.login(driver, case["account"]["phone"], password)
            if case["expected"] == "/login":
                r.case(case["label"], not left_login and "/login" in driver.current_url, driver.current_url)
            elif case["expected"]:
                r.case(case["label"], ui.wait_url_contains(driver, case["expected"]), driver.current_url)
            else:
                r.case(case["label"], left_login, driver.current_url)

        r.section("Chặn truy cập trái vai trò")
        for case in BLOCKED_CASES:
            ui.login(driver, case["account"]["phone"], case["account"]["password"])
            driver.get(config.FE_URL + case["path"])
            ui.pause(2)
            r.case(case["label"], case["path"] not in driver.current_url, f"URL sau khi mở: {driver.current_url}")

        r.section("Đăng xuất")
        ui.login(driver, config.PATIENT_A["phone"], config.PATIENT_A["password"])
        ui.logout(driver)
        driver.get(config.FE_URL + "/patient/bookings")
        r.case("Sau khi đăng xuất, mở trang cần đăng nhập bị đưa về /login",
               ui.wait_url_contains(driver, "/login", 10), driver.current_url)
    finally:
        driver.quit()


if __name__ == "__main__":
    ac.run(ac.Reporter("ui_01_dangnhap", "UI 01. ĐĂNG NHẬP TRÊN GIAO DIỆN"), body)
