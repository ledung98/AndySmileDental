"""Kiểm thử các lỗ hổng bảo mật P0 đợt 24/11 (TASK-S2, TASK-S3).

Cách chạy từ thư mục gốc workspace:
    python .\\automation-test\\nghiep_vu\\test_security_p0.py s2     chỉ chạy S2 (rate limit)
    python .\\automation-test\\nghiep_vu\\test_security_p0.py s3     chỉ chạy S3 (đếm sai OTP)
    python .\\automation-test\\nghiep_vu\\test_security_p0.py all    chạy S3 trước rồi S2

Precondition chung: Backend IntelliJ đã chạy bản code mới tại localhost:8080.
Hai phần dùng chung bucket giới hạn 10 request/phút cho endpoint xác thực, nên
khi chạy riêng lẻ, chờ ít nhất 60 giây giữa hai lần chạy.

Biến môi trường cho S3 (không viết cứng vào script):
    S3_TEST_EMAIL     email thật nhận được OTP (bắt buộc, Backend gửi mail thật)
    S3_ALLOW_SELECT   đặt 1 để script tự chạy SELECT read-only qua psql
    PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD  thông tin psql khi S3_ALLOW_SELECT=1
"""

import os
import random
import subprocess
import sys
import time

import requests


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = "http://localhost:8080/api"
TIMEOUT = 20
AUTH_LIMIT = 10
MAX_OTP_ATTEMPTS = 3


def message_of(response):
    """Lấy message trong ApiResponse, trả chuỗi rỗng nếu body không phải JSON."""
    try:
        return response.json().get("message", "")
    except ValueError:
        return ""


def test_s2_rate_limit_ignores_xff():
    """S2: đổi X-Forwarded-For mỗi request vẫn bị chặn từ request thứ 11.

    Testcase: 12 lần POST /api/auth/login với định danh không tồn tại, mỗi lần một XFF khác.
    Expected: request 1 đến 10 không phải 429; request 11 và 12 nhận 429 kèm header Retry-After.
    """
    print("\nS2: RATE LIMIT KHÔNG TIN X-FORWARDED-FOR\n")
    failures = []
    for i in range(1, AUTH_LIMIT + 3):
        fake_ip = f"203.0.113.{i}"
        response = requests.post(
            f"{BASE_API}/auth/login",
            json={"identifier": "khong_ton_tai_s2@example.com", "password": "SaiMatKhau123"},
            headers={"X-Forwarded-For": fake_ip},
            timeout=TIMEOUT,
        )
        retry_after = response.headers.get("Retry-After")
        print(f"  #{i:02d} XFF={fake_ip:<14} HTTP {response.status_code} "
              f"Retry-After={retry_after} message={message_of(response)!r}")
        if i <= AUTH_LIMIT and response.status_code == 429:
            failures.append(f"request #{i} bị 429 quá sớm (có request khác cùng IP trong phút vừa qua?)")
        if i > AUTH_LIMIT:
            if response.status_code != 429:
                failures.append(f"request #{i} mong đợi 429, nhận {response.status_code}")
            elif not retry_after:
                failures.append(f"request #{i} thiếu header Retry-After")
    return report("S2", failures)


def test_s3_otp_failures_are_counted():
    """S3: số lần nhập sai OTP được lưu, sai đủ ngưỡng thì mã đúng cũng bị từ chối.

    Testcase: đăng ký tài khoản test mới, nhập sai OTP 3 lần, rồi nhập lần thứ 4.
    Expected: lần 1, 2 báo còn lại số lần thử giảm dần; lần 3 báo phải yêu cầu mã mới;
    lần 4 bị từ chối kể cả khi nhập đúng mã nhận qua email.
    Dữ liệu tạo ra: một dòng temporary_user cho số điện thoại ngẫu nhiên, không tạo account.
    """
    print("\nS3: ĐẾM SAI OTP KHÔNG BỊ ROLLBACK\n")
    email = os.environ.get("S3_TEST_EMAIL", "").strip()
    if not email:
        print("  Bỏ qua: chưa đặt biến môi trường S3_TEST_EMAIL.")
        return False

    phone = "09" + "".join(random.choice("0123456789") for _ in range(8))
    print(f"  Số điện thoại test: {phone}")
    response = requests.post(
        f"{BASE_API}/auth/register",
        json={"phoneNumber": phone, "email": email, "password": "TestS3@12345"},
        timeout=TIMEOUT,
    )
    print(f"  Đăng ký: HTTP {response.status_code} message={message_of(response)!r}")
    if response.status_code != 200:
        return report("S3", [f"đăng ký thất bại, HTTP {response.status_code}"])

    failures = []
    wrong_otps = ["000000", "111111", "222222"]
    for attempt, otp in enumerate(wrong_otps, start=1):
        response = requests.post(
            f"{BASE_API}/auth/verify-otp",
            json={"phoneNumber": phone, "otp": otp},
            timeout=TIMEOUT,
        )
        message = message_of(response)
        print(f"  Sai lần {attempt}: HTTP {response.status_code} message={message!r}")
        if response.status_code != 400:
            failures.append(f"sai lần {attempt} mong đợi 400, nhận {response.status_code}")
        remaining = MAX_OTP_ATTEMPTS - attempt
        if remaining > 0 and f"Còn {remaining}" not in message:
            failures.append(f"sai lần {attempt} mong đợi 'Còn {remaining}', nhận {message!r}")
        if remaining == 0 and "yêu cầu mã OTP mới" not in message:
            failures.append(f"sai lần {attempt} mong đợi thông báo yêu cầu mã mới, nhận {message!r}")

    real_otp = input("  Nhập mã OTP thật trong email (Enter để dùng mã sai 333333): ").strip() or "333333"
    response = requests.post(
        f"{BASE_API}/auth/verify-otp",
        json={"phoneNumber": phone, "otp": real_otp},
        timeout=TIMEOUT,
    )
    print(f"  Lần 4: HTTP {response.status_code} message={message_of(response)!r}")
    if response.status_code == 200:
        failures.append("lần 4 vẫn xác thực được sau khi đã sai đủ ngưỡng")

    sql = ("SELECT otp_attempt_count, otp_expires_at, is_used FROM temporary_user "
           f"WHERE phone_number = '{phone}' ORDER BY created_at DESC LIMIT 1;")
    print(f"\n  SELECT read-only xác nhận DB:\n  {sql}")
    print(f"  Mong đợi: otp_attempt_count = {MAX_OTP_ATTEMPTS}, otp_expires_at không muộn hơn lúc nhập sai lần 3, is_used = false")
    if os.environ.get("S3_ALLOW_SELECT") == "1":
        result = subprocess.run(["psql", "-At", "-c", sql], capture_output=True, text=True, encoding="utf-8")
        print(f"  Kết quả psql: {result.stdout.strip() or result.stderr.strip()}")
        count = result.stdout.strip().split("|")[0] if result.returncode == 0 else ""
        if count != str(MAX_OTP_ATTEMPTS):
            failures.append(f"otp_attempt_count trong DB là {count!r}, mong đợi {MAX_OTP_ATTEMPTS}")
    else:
        print("  Chưa chạy SELECT (đặt S3_ALLOW_SELECT=1 nếu được phép).")
    return report("S3", failures)


def report(name, failures):
    """In kết luận PASS hoặc FAIL kèm lý do."""
    if failures:
        print(f"\n  {name}: FAIL")
        for item in failures:
            print(f"   - {item}")
        return False
    print(f"\n  {name}: PASS")
    return True


def main():
    """Chạy phần kiểm thử theo tham số dòng lệnh."""
    part = sys.argv[1].lower() if len(sys.argv) > 1 else "all"
    results = []
    if part in ("s3", "all"):
        results.append(test_s3_otp_failures_are_counted())
    if part == "all":
        print("\nChờ 61 giây để bucket xác thực nạp lại trước khi chạy S2...")
        time.sleep(61)
    if part in ("s2", "all"):
        results.append(test_s2_rate_limit_ignores_xff())
    sys.exit(0 if results and all(results) else 1)


if __name__ == "__main__":
    main()
