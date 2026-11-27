"""02. Đăng ký tài khoản bệnh nhân và xác thực OTP (TASK-S1, S3).

Mục đích: kiểm tra ràng buộc dữ liệu đăng ký, chặn số điện thoại đã dùng, và chặn nhập sai OTP quá 3 lần.

Precondition: Backend đang chạy. Phần OTP cần Backend gửi được email, nên chỉ chạy khi đặt biến
REGISTER_TEST_EMAIL là một email chưa có tài khoản (local gửi mail thật; Render Free chặn SMTP nên SKIP).
Dữ liệu tạo ra: một bản ghi temporary_user cho số điện thoại ngẫu nhiên khi chạy phần OTP.
Phần S1 (đăng ký trùng số điện thoại hồ sơ walk-in) cần nhận OTP thật nên để kiểm tra tay.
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
    """Các testcase đăng ký và OTP."""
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

    r.section("Xác thực OTP")
    r.expect_status("OTP không đủ 6 chữ số", ac.send(ac.anonymous(), "POST", "/auth/verify-otp",
                    json={"phoneNumber": phone, "otp": "12"}), 400)

    test_email = os.environ.get("REGISTER_TEST_EMAIL")
    if not test_email:
        r.skip("Nhập sai OTP quá 3 lần bị chặn (S3)",
               "đặt REGISTER_TEST_EMAIL là email chưa có tài khoản để Backend gửi OTP thật")
    else:
        response = register({**valid, "email": test_email})
        if r.expect_status("Đăng ký hợp lệ, Backend gửi OTP", response, 200):
            r.info(f"Số điện thoại đăng ký: {phone}")
            for attempt in range(1, 4):
                wrong = ac.send(ac.anonymous(), "POST", "/auth/verify-otp",
                                json={"phoneNumber": phone, "otp": "000000"})
                r.expect_status(f"Nhập sai OTP lần {attempt}", wrong, 400)
            blocked = ac.send(ac.anonymous(), "POST", "/auth/verify-otp",
                              json={"phoneNumber": phone, "otp": "000001"})
            r.case("Lần thứ 4 bị chặn với thông báo vượt số lần",
                   blocked.status_code == 400 and "quá" in ac.message(blocked),
                   f"HTTP {blocked.status_code}, {ac.message(blocked)}")
            r.info("SELECT phone_number, otp_attempt_count FROM temporary_user "
                   f"WHERE phone_number = '{phone}';")

    r.skip("Đăng ký bằng SĐT trùng hồ sơ walk-in có email khác không chiếm được hồ sơ (S1)",
           "cần nhập OTP thật, kiểm tra tay theo checklist trong README")


if __name__ == "__main__":
    ac.run(ac.Reporter("02_DANGKY_OTP", "02. ĐĂNG KÝ TÀI KHOẢN VÀ OTP"), body)
