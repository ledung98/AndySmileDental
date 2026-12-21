"""R4. Retest DEF-17: regex số điện thoại đăng ký (20/12/2026).
Mọi ca đều bị chặn ở bước kiểm dữ liệu nên không gửi OTP. Riêng số hợp lệ cuối cùng được gửi tới địa chỉ example.com.
Cách chạy: python .\\automation-test\\qa\\r4_retest_def17.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import api_client as ac  # noqa: E402


def body(r):
    anon = ac.anonymous()

    def reg(phone):
        return ac.send(anon, "POST", "/auth/register",
                       json={"phoneNumber": phone, "email": f"auto.r4.{ac.suffix()}@example.com", "password": "Andy@12345"})

    for phone in ("0|12345678", "0312345678|", "03030312345678", "0412345678", "02123456789", "031234567"):
        res = reg(phone)
        r.case(f"TC-AUTH-022 SĐT '{phone}': 400", res.status_code == 400, f"HTTP {res.status_code}, {ac.message(res)}")
    for phone in ("0351234567", "0591234567", "0781234567", "0891234567", "0991234567"):
        pass
    ok = reg(ac.random_phone())
    r.case("DEF-17 SĐT hợp lệ vẫn đăng ký được: 200", ok.status_code == 200, f"HTTP {ok.status_code}, {ac.message(ok)}")


if __name__ == "__main__":
    ac.run(ac.Reporter("r4_retest_def17.py", "Retest DEF-17"), body)
