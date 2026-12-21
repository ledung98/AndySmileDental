"""02. Đăng ký tài khoản bệnh nhân: ràng buộc dữ liệu và OTP sai định dạng (TASK-S1, S3).

Mục đích: kiểm tra ràng buộc dữ liệu đăng ký và chặn OTP không đủ 6 chữ số.

Phần gửi OTP thật về email, đếm số lần nhập sai OTP và kiểm tra đăng ký trùng hồ sơ walk-in
đã chuyển sang kiểm thử thủ công (doc/03_Kiem_thu/testing/MANUAL_TEST_CASES.md, mục OTP),
vì cần đăng nhập Mailtrap online để đọc mã.

Precondition: Backend đang chạy.
Dữ liệu tạo ra: không có bản ghi nào được ghi vào database (chỉ gửi request bị từ chối).
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402


def register(payload):
    """Gửi request đăng ký bằng session chưa đăng nhập."""
    return ac.send(ac.anonymous(), "POST", "/auth/register", json=payload)


def body(r):
    """Các testcase đăng ký và OTP sai định dạng."""
    phone = ac.random_phone()
    valid = {"phoneNumber": phone, "email": f"auto.{phone}@example.com", "password": "Andy@12345"}

    r.section("Ràng buộc dữ liệu đăng ký")
    cases = [
        ("Số điện thoại sai định dạng", {**valid, "phoneNumber": "12345"}, 400),
        ("Số điện thoại đầu số không hợp lệ", {**valid, "phoneNumber": "0123456789"}, 400),
        ("Email sai định dạng", {**valid, "email": "khong-phai-email"}, 400),
        ("Mật khẩu ngắn hơn 8 ký tự", {**valid, "password": "Ab@1"}, 400),
        ("Thiếu số điện thoại", {**valid, "phoneNumber": ""}, 400),
        ("Số điện thoại đã có tài khoản", {**valid, "phoneNumber": config.PATIENT_A["phone"]}, 409),
    ]
    for label, payload, expected in cases:
        r.expect_status(label, register(payload), expected)

    r.section("Xác thực OTP sai định dạng")
    r.expect_status("OTP không đủ 6 chữ số", ac.send(ac.anonymous(), "POST", "/auth/verify-otp",
                    json={"phoneNumber": phone, "otp": "12"}), 400)


if __name__ == "__main__":
    ac.run(ac.Reporter("02_DANGKY_OTP", "02. ĐĂNG KÝ TÀI KHOẢN VÀ OTP"), body)
