"""NT-03. Gửi đồng thời nhiều mã OTP sai cho cùng một phiên đăng ký (QA-02 TC-AUTH-025, BUG-OTP-01).

Mục đích: kiểm giới hạn 3 lần nhập sai OTP (NFR-02) khi nhiều request sai đến cùng lúc.
Nếu kiểm số lần sai đọc trước khi khóa dòng, các request song song đều qua bước kiểm tra,
nên giới hạn 3 lần có thể bị vượt.

Precondition:
- Backend đang chạy, gửi được email OTP (cấu hình mail local hoặc Mailtrap). Không gửi được mail thì SKIP.
- Script không đọc mã OTP thật, chỉ gửi mã sai.

Dữ liệu tạo ra: một phiên đăng ký (temporary_user) với số điện thoại ngẫu nhiên, không tạo tài khoản.
Sau khi chạy, Claude dùng SELECT chỉ đọc để xem otp_attempt_count của số điện thoại được in ra.

Cách chạy: python .\\automation-test\\qa\\nt03_otp_dong_thoi.py
Script nằm ngoài thư mục api nên run_all.py không tự chạy.
"""

import os
import re
import sys
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402

# Số request đồng thời, đổi bằng biến môi trường NT03_PARALLEL
PARALLEL = int(os.environ.get("NT03_PARALLEL", "6"))
# Thời gian chờ mỗi request; đặt dài hơn connection-timeout mặc định 30 giây của HikariCP để thấy mã trả về thật
REQUEST_TIMEOUT = 75
# Ngưỡng phản hồi chấp nhận được cho một lần nhập OTP
MAX_SECONDS = 10


def verify(phone, otp, barrier, out, index):
    """Một luồng gửi verify-otp, chờ barrier để các request xuất phát cùng lúc; ghi cả lỗi treo và thời gian."""
    session = ac.anonymous()
    barrier.wait()
    started = time.time()
    try:
        # Gọi thẳng requests thay vì ac.send để không tự gửi lại khi gặp 429
        response = session.post(ac.url("/auth/verify-otp"), json={"phoneNumber": phone, "otp": otp},
                                timeout=REQUEST_TIMEOUT)
        out[index] = (response.status_code, ac.message(response), round(time.time() - started, 1))
    except Exception as exc:  # noqa: BLE001
        out[index] = (None, type(exc).__name__, round(time.time() - started, 1))


def probe_public(out):
    """Đo một API công khai trong lúc loạt OTP đang chạy, để biết pool kết nối có bị chiếm hết không."""
    time.sleep(2)
    started = time.time()
    try:
        response = ac.anonymous().get(ac.url("/public/booking/services"), timeout=REQUEST_TIMEOUT)
        out.append((response.status_code, round(time.time() - started, 1)))
    except Exception as exc:  # noqa: BLE001
        out.append((type(exc).__name__, round(time.time() - started, 1)))


def body(r):
    """Kịch bản NT-03."""
    phone = ac.random_phone()
    r.section("Tạo phiên đăng ký mới")
    reg = ac.send(ac.anonymous(), "POST", "/auth/register",
                  json={"phoneNumber": phone, "email": f"auto.{phone}@example.com", "password": "Andy@12345"})
    if reg.status_code != 200:
        r.skip("TC-AUTH-025 OTP sai đồng thời", f"Đăng ký không tạo được phiên OTP: HTTP {reg.status_code}, "
               f"{ac.message(reg)}. Cần cấu hình gửi mail.")
        return
    r.info(f"Số điện thoại phiên thử: {phone}")

    r.section(f"Gửi đồng thời {PARALLEL} mã OTP sai")
    barrier = threading.Barrier(PARALLEL)
    out = [None] * PARALLEL
    public = []
    # Mã sai khác nhau, đều có 6 chữ số để qua validation
    threads = [threading.Thread(target=verify, args=(phone, f"{i:06d}", barrier, out, i)) for i in range(PARALLEL)]
    threads.append(threading.Thread(target=probe_public, args=(public,)))
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    for i, (code, msg, secs) in enumerate(out):
        r.info(f"request {i}: HTTP {code}, {secs} giây, {msg}")
    r.info(f"API công khai đo trong lúc chạy: {public}")
    messages = [msg for _, msg, _ in out]

    r.case(f"TC-AUTH-025 mọi request OTP đều có phản hồi trong {MAX_SECONDS} giây",
           all(code is not None and secs <= MAX_SECONDS for code, _, secs in out),
           f"thời gian: {[secs for _, _, secs in out]}")
    r.case("TC-AUTH-025 không request nào lỗi hệ thống 5xx hoặc treo",
           all(code is not None and code < 500 for code, _, _ in out),
           f"mã: {[code for code, _, _ in out]}")
    r.case("TC-AUTH-025 không request sai nào được chấp nhận", all(code != 200 for code, _, _ in out))
    rate_limited = sum(1 for code, _, _ in out if code == 429)
    if rate_limited:
        r.info(f"{rate_limited} request bị giới hạn tần suất 429, không tính là lần thử")

    # Mỗi phản hồi "Còn N lần thử" là một lần sai được tính mà phiên vẫn còn hiệu lực.
    remaining = [int(m.group(1)) for m in (re.search(r"Còn (\d+) lần thử", msg) for msg in messages) if m]
    r.info(f"Các phản hồi còn lượt thử: {remaining}")
    r.case("TC-AUTH-025 tối đa 2 phản hồi còn lượt thử và không trùng số lượt còn lại",
           len(remaining) <= 2 and len(set(remaining)) == len(remaining),
           f"nhận {remaining}")

    r.section("Lần nhập tiếp theo sau loạt đồng thời")
    after = ac.send(ac.anonymous(), "POST", "/auth/verify-otp", json={"phoneNumber": phone, "otp": "999999"})
    r.case("TC-AUTH-025 phiên đã bị khóa sau loạt sai đồng thời",
           after.status_code == 400 and "quá 3 lần" in ac.message(after),
           f"HTTP {after.status_code}, {ac.message(after)}")
    r.info("Kiểm tiếp bằng SELECT chỉ đọc: SELECT otp_attempt_count, otp_expires_at FROM temporary_user "
           f"WHERE phone_number = '{phone}' ORDER BY created_at DESC LIMIT 1")


if __name__ == "__main__":
    ac.run(ac.Reporter("NT03_OTP_DONG_THOI", "NT-03. OTP SAI ĐỒNG THỜI"), body)
