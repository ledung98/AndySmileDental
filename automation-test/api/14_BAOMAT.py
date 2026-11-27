"""14. Kiểm thử bảo mật: phân trang, lỗi hệ thống, đổi mật khẩu và giới hạn tần suất (TASK-S2, S6, S7).

Mục đích:
- S6: tham số phân trang vượt giới hạn trả 400; lỗi không lường trước trả 500 với thông báo chung, không lộ stack trace.
- S7: sau khi đổi mật khẩu, token cũ bị từ chối; mật khẩu cũ không đăng nhập được nữa.
- S2: endpoint đăng nhập giới hạn 10 request mỗi phút theo IP, vượt thì trả 429 kèm Retry-After.
- API cần đăng nhập (địa chỉ, SSE) không mở cho khách.

Precondition: Backend đang chạy. Phần S2 làm IP máy chạy bị chặn đăng nhập khoảng 1 phút,
nên script tự chờ hết thời gian đó trước khi kết thúc.
Dữ liệu tạo ra: một tài khoản lễ tân thử (đổi mật khẩu, bị khóa và tắt ở cuối script).
"""

import os
import sys
import time

import requests

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

LEAK_MARKERS = ("Exception", "at com.", "org.hibernate", "SQL", "java.", "Caused by")


def no_leak(r, label, response):
    """Kiểm tra body lỗi không chứa dấu vết stack trace hay tên lớp Java."""
    text = response.text or ""
    leaked = [marker for marker in LEAK_MARKERS if marker in text]
    r.case(label, not leaked, f"HTTP {response.status_code}, dấu vết lộ ra: {leaked or 'không có'}")


def body(r):
    """Các testcase bảo mật."""
    admin = ac.login(config.ADMIN)
    patient = ac.login(config.PATIENT_A)

    r.section("S6: giới hạn phân trang")
    r.expect_status("size=1000 bị chặn", ac.send(admin, "GET", "/admin/patients", params={"size": 1000}), 400)
    r.expect_status("size=0 bị chặn", ac.send(admin, "GET", "/admin/patients", params={"size": 0}), 400)
    r.expect_status("size=100 được chấp nhận", ac.send(admin, "GET", "/admin/patients", params={"size": 100}), 200)

    r.section("S6: lỗi không lộ thông tin nội bộ")
    bad_date = ac.send(patient, "GET", "/patient/booking/slots", params={"serviceId": 1, "workDate": "khong-phai-ngay"})
    r.expect_status("Ngày sai định dạng không trả 200", bad_date, (400, 500))
    no_leak(r, "Lỗi ngày sai định dạng không lộ stack trace", bad_date)
    broken_json = ac.send(patient, "POST", "/patient/profiles", data="{khong phai json",
                          headers={"Content-Type": "application/json"})
    r.expect_status("JSON hỏng không trả 200", broken_json, (400, 500))
    no_leak(r, "Lỗi JSON hỏng không lộ stack trace", broken_json)

    r.section("API cần đăng nhập không mở cho khách")
    r.expect_status("Khách gọi /api/address/provinces", ac.send(ac.anonymous(), "GET", "/address/provinces"), 401)
    r.expect_status("Khách mở luồng SSE /api/events/stream",
                    ac.send(ac.anonymous(), "GET", "/events/stream", stream=True), 401)

    r.section("S7: đổi mật khẩu làm token cũ mất hiệu lực")
    trial = ac.create_disposable_staff(admin, 2, "Lễ tân thử đổi mật khẩu")
    r.info(f"Tài khoản thử: {trial['phone']}")
    try:
        session = ac.login(trial)
        old_token_session = requests.Session()
        old_token_session.cookies.update(session.cookies)
        r.expect_status("Token hiện tại gọi API được", ac.send(old_token_session, "GET", "/receptionist/profile"), 200)
        r.expect_status("Đổi mật khẩu với mật khẩu cũ sai bị chặn",
                        ac.send(session, "POST", "/auth/change-password",
                                json={"oldPassword": "SaiMatKhau9", "newPassword": "MoiMatKhau@2026"}), 400)
        r.expect_status("Mật khẩu mới ngắn hơn 8 ký tự bị chặn",
                        ac.send(session, "POST", "/auth/change-password",
                                json={"oldPassword": trial["password"], "newPassword": "Ab@1"}), 400)
        # Token phát hành và thời điểm đổi mật khẩu so theo giây, chờ để hai mốc không trùng giây
        time.sleep(1.2)
        changed = ac.send(session, "POST", "/auth/change-password",
                          json={"oldPassword": trial["password"], "newPassword": "MoiMatKhau@2026"})
        r.expect_status("Đổi mật khẩu hợp lệ", changed, 200)
        r.expect_status("Token phát hành trước khi đổi mật khẩu bị từ chối",
                        ac.send(old_token_session, "GET", "/receptionist/profile"), 401)
        old_login = ac.send(ac.anonymous(), "POST", "/auth/login",
                            json={"identifier": trial["phone"], "password": trial["password"]})
        r.expect_status("Mật khẩu cũ không đăng nhập được", old_login, 400)
        time.sleep(1.2)
        new_login = ac.send(ac.anonymous(), "POST", "/auth/login",
                            json={"identifier": trial["phone"], "password": "MoiMatKhau@2026"})
        r.expect_status("Mật khẩu mới đăng nhập được", new_login, 200)
    finally:
        ac.deactivate_staff(admin, trial.get("staffId"))

    r.section("S2: giới hạn 10 request đăng nhập mỗi phút theo IP")
    statuses = []
    retry_after = None
    for _ in range(12):
        response = requests.post(ac.url("/auth/login"), timeout=config.TIMEOUT,
                                 json={"identifier": "0700000000", "password": "SaiMatKhau1"})
        statuses.append(response.status_code)
        if response.status_code == 429:
            retry_after = response.headers.get("Retry-After")
    r.info(f"Chuỗi status: {statuses}")
    r.case("Gửi dồn 12 lần, có request bị trả 429", 429 in statuses)
    r.case("Response 429 có header Retry-After", retry_after is not None, f"Retry-After={retry_after}")
    if retry_after:
        wait = int(retry_after) + 2
        r.info(f"Chờ {wait} giây cho hết giới hạn để các script sau đăng nhập được")
        time.sleep(wait)


if __name__ == "__main__":
    ac.run(ac.Reporter("14_BAOMAT", "14. KIỂM THỬ BẢO MẬT"), body)
