"""01. Đăng nhập, đăng xuất và chống dò mật khẩu (TASK-S5).

Mục đích: xác nhận 4 vai trò đăng nhập được; sai thông tin trả cùng một thông báo chung;
sai 3 lần phải chờ 30 giây; Admin không bao giờ bị khóa lâu; đăng xuất xong thì cookie mất hiệu lực.

Precondition: Backend đang chạy, tài khoản seed trong config.py còn hoạt động.
Dữ liệu tạo ra: một tài khoản lễ tân thử và một tài khoản Admin thử (Admin tạo qua API),
cả hai được tắt hoạt động ở cuối script. Không thử sai mật khẩu trên tài khoản seed.
Thời gian chạy: khoảng 2 đến 3 phút vì phải chờ 30 giây và chờ giới hạn 10 request/phút.
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

GENERIC = "Thông tin đăng nhập không chính xác."


def try_login(phone, password):
    """Gửi một request đăng nhập bằng session mới, trả response gốc."""
    session = ac.anonymous()
    return ac.send(session, "POST", "/auth/login", json={"identifier": phone, "password": password}), session


def body(r):
    """Các testcase đăng nhập."""
    r.section("Đăng nhập đúng cho 4 vai trò")
    expected_roles = [
        (config.ADMIN, "ADMIN"), (config.DOCTOR_A, "DOCTOR"),
        (config.RECEPTIONIST, "RECEPTIONIST"), (config.PATIENT_A, "PATIENT"),
    ]
    for account, role in expected_roles:
        response, _ = try_login(account["phone"], account["password"])
        roles = (ac.data(response) or {}).get("roles") or []
        r.case(f"{account['label']} đăng nhập đúng, có vai trò {role}",
               response.status_code == 200 and any(role in str(x) for x in roles),
               f"HTTP {response.status_code}, roles={roles}")

    admin = ac.login(config.ADMIN)
    trial = ac.create_disposable_staff(admin, 2, "Lễ tân thử đăng nhập")
    trial_admin = ac.create_disposable_staff(admin, 0, "Admin thử khóa")
    r.info(f"Tài khoản thử: lễ tân {trial['phone']}, Admin {trial_admin['phone']}")

    try:
        r.section("Sai thông tin đăng nhập")
        cases = [
            ("Sai mật khẩu lần 1", trial["phone"], "SaiMatKhau1", 400),
            ("Số điện thoại không tồn tại", "0799999999", "SaiMatKhau1", 400),
            ("Mật khẩu để trống", trial["phone"], "", 400),
        ]
        messages = []
        for label, phone, password, expected in cases:
            response, _ = try_login(phone, password)
            r.expect_status(label, response, expected)
            if password:
                messages.append(ac.message(response))
        r.case("Sai mật khẩu và sai tài khoản trả cùng thông báo chung",
               len(set(messages)) == 1 and messages[0] == GENERIC, f"thông báo: {messages}")

        r.section("Sai 3 lần phải chờ 30 giây (S5)")
        response, _ = try_login(trial["phone"], "SaiMatKhau2")
        r.expect_status("Sai mật khẩu lần 2", response, 400)
        response, _ = try_login(trial["phone"], "SaiMatKhau3")
        r.expect_status("Sai mật khẩu lần 3", response, 400)
        response, _ = try_login(trial["phone"], trial["password"])
        r.case("Ngay sau lần sai thứ 3, nhập đúng mật khẩu vẫn bị chặn",
               response.status_code == 400 and ac.message(response) != GENERIC,
               f"HTTP {response.status_code}, {ac.message(response)}")
        r.info("Chờ 31 giây cho hết thời gian chờ")
        time.sleep(31)
        response, _ = try_login(trial["phone"], trial["password"])
        r.expect_status("Sau 30 giây đăng nhập đúng thành công", response, 200)

        r.section("Admin không bao giờ bị khóa lâu")
        for attempt in range(1, 6):
            response, _ = try_login(trial_admin["phone"], f"SaiMatKhauAdmin{attempt}")
            r.expect_status(f"Admin thử sai lần {attempt}", response, 400)
            if attempt >= 3:
                r.info("Chờ 31 giây trước lần thử tiếp theo")
                time.sleep(31)
        response, _ = try_login(trial_admin["phone"], trial_admin["password"])
        r.case("Sau 5 lần sai, Admin chỉ chờ 30 giây rồi đăng nhập được (không khóa 15 phút)",
               response.status_code == 200, f"HTTP {response.status_code}, {ac.message(response)}")

        r.section("Đăng xuất")
        patient = ac.login(config.PATIENT_A)
        r.expect_status("Trước đăng xuất gọi API bệnh nhân được", ac.send(patient, "GET", "/patient/profiles"), 200)
        r.expect_status("Đăng xuất", ac.send(patient, "POST", "/auth/logout"), 200)
        r.expect_status("Sau đăng xuất gọi lại API bị từ chối", ac.send(patient, "GET", "/patient/profiles"), 401)
        r.expect_status("Chưa đăng nhập gọi API cần đăng nhập", ac.send(ac.anonymous(), "GET", "/patient/profiles"), 401)
    finally:
        ac.deactivate_staff(admin, trial.get("staffId"))
        ac.deactivate_staff(admin, trial_admin.get("staffId"))


if __name__ == "__main__":
    ac.run(ac.Reporter("01_DANGNHAP", "01. ĐĂNG NHẬP VÀ CHỐNG DÒ MẬT KHẨU"), body)
