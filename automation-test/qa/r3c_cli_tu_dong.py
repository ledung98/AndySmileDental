"""R3c. Các testcase CLI chạy được ở local sau 22:00 (không cần khung giờ hôm nay).

TC-AUTH-022 (SĐT có gạch đứng), TC-ART-005 (trang tĩnh nháp), TC-EXAM-017/018 (đơn thuốc),
TC-NFR-011 (ảnh JPEG hợp lệ ~4,8 MiB, do PowerShell tạo), TC-JOB-003 (SELECT sau khởi động).
Biến môi trường: R3C_JPEG (đường dẫn ảnh JPEG hợp lệ).
Cách chạy: python .\\automation-test\\qa\\r3c_cli_tu_dong.py
"""

import io
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

PSQL = r"C:\Program Files\PostgreSQL\18\bin\psql.exe"
PWD = config.DOCTOR_A["password"]


def select(sql):
    out = subprocess.run([PSQL, "-U", "postgres", "-d", "AndySmileDental", "-At", "-F", "|", "-c", sql],
                         capture_output=True, text=True, encoding="utf-8", env={**os.environ, "PGPASSWORD": "root"})
    return [line.split("|") for line in out.stdout.strip().splitlines() if line]


def body(r):
    admin = ac.login(config.ADMIN)

    r.section("TC-AUTH-022: SĐT có ký tự gạch đứng")
    phone = "0|12345678"
    res = ac.send(ac.anonymous(), "POST", "/auth/register",
                  json={"phoneNumber": phone, "email": f"auto.r3c.{ac.suffix()}@example.com", "password": "Andy@12345"})
    r.case("TC-AUTH-022 đăng ký với SĐT '0|12345678': 400 (Expected theo đặc tả: SĐT không hợp lệ)",
           res.status_code == 400, f"HTTP {res.status_code}, {ac.message(res)}")

    r.section("TC-ART-005: trang tĩnh nháp")
    slug = f"r3c-trang-nhap-{ac.suffix()}".lower()
    res = ac.send(admin, "POST", "/staff/articles", json={
        "articleType": "PAGE", "title": f"Trang nháp R3C {ac.suffix()}", "slug": slug,
        "contentJson": '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"nháp"}]}]}'})
    r.info(f"Tạo trang tĩnh nháp: HTTP {res.status_code}, {ac.message(res)}")
    if res.status_code == 200:
        got = ac.send(ac.anonymous(), "GET", f"/public/pages/{(ac.data(res) or {}).get('slug', slug)}")
        r.case("TC-ART-005 khách xem trang tĩnh nháp: 404", got.status_code == 404, f"HTTP {got.status_code}, {ac.message(got)}")
    none = ac.send(ac.anonymous(), "GET", "/public/pages/slug-khong-ton-tai-r3c")
    r.case("TC-ART-005 khách xem slug không tồn tại: 404", none.status_code == 404, f"HTTP {none.status_code}, {ac.message(none)}")

    r.section("TC-EXAM-017, 018: đơn thuốc")
    booking_id = select("SELECT booking_id FROM booking WHERE booking_id LIKE 'cf126304%'")[0][0]
    d = ac.login({"phone": "0908123654", "password": PWD, "label": "bác sĩ 0908123654"})
    path = f"/doctor/bookings/{booking_id}/prescription"
    items = [{"medicineName": "Amoxicillin R3C", "dosage": "500 mg", "morning": True, "noon": False, "afternoon": False,
              "evening": True, "days": 5, "quantity": "10 viên", "note": "Sau ăn"},
             {"medicineName": "Paracetamol R3C", "dosage": "500 mg", "morning": True, "noon": True, "afternoon": False,
              "evening": False, "days": 3, "quantity": "06 viên", "note": ""}]
    bad_name = ac.send(d, "PUT", path, json={"updatedAt": None, "advice": "R3C", "items": [{**items[0], "medicineName": ""}]})
    r.case("TC-EXAM-018 tên thuốc rỗng: 400", bad_name.status_code == 400, f"HTTP {bad_name.status_code}, {ac.message(bad_name)}")
    bad_dose = ac.send(d, "PUT", path, json={"updatedAt": None, "advice": "R3C", "items": [{**items[0], "dosage": ""}]})
    r.case("TC-EXAM-018 liều rỗng: 400", bad_dose.status_code == 400, f"HTTP {bad_dose.status_code}, {ac.message(bad_dose)}")
    put = ac.send(d, "PUT", path, json={"updatedAt": None, "advice": "R3C lời dặn", "items": items})
    saved = ac.data(put) or {}
    r.case("TC-EXAM-017 lưu đơn 2 thuốc: 200", put.status_code == 200, f"HTTP {put.status_code}, {ac.message(put)}")
    get = ac.send(d, "GET", path)
    names = [i.get("medicineName") for i in (ac.data(get) or {}).get("items", [])]
    r.case("TC-EXAM-017 GET lại khớp 2 thuốc", names == ["Amoxicillin R3C", "Paracetamol R3C"], f"{names}")
    items2 = [{**items[0], "dosage": "250 mg"}]
    put2 = ac.send(d, "PUT", path, json={"updatedAt": saved.get("updatedAt"), "advice": "R3C sửa", "items": items2})
    r.case("TC-EXAM-017 sửa đơn còn 1 thuốc: 200", put2.status_code == 200, f"HTTP {put2.status_code}, {ac.message(put2)}")
    saved2 = ac.data(put2) or {}
    dele = ac.send(d, "DELETE", path, params={"updatedAt": saved2.get("updatedAt")})
    r.case("TC-EXAM-017 xóa đơn: 200", dele.status_code == 200, f"HTTP {dele.status_code}, {ac.message(dele)}")
    after = ac.send(d, "GET", path)
    left = (ac.data(after) or {}).get("items") if after.status_code == 200 else None
    r.case("TC-EXAM-017 sau xóa GET rỗng hoặc 404", after.status_code == 404 or not left, f"HTTP {after.status_code}, items={left}")

    r.section("TC-NFR-011: ảnh hợp lệ gần 5 MB")
    jpg = open(os.environ["R3C_JPEG"], "rb").read()
    record = select("SELECT medical_record_id FROM medical_record WHERE medical_record_id LIKE '76eacc66%'")[0][0]
    res = ac.send(d, "POST", f"/doctor/medical-records/{record}/xray", timeout=180,
                  files={"file": ("r3c_xray.jpg", io.BytesIO(jpg), "image/jpeg")})
    r.case(f"TC-NFR-011 ảnh JPEG hợp lệ {len(jpg)} byte ({len(jpg) / 1048576:.2f} MiB): 200",
           res.status_code in (200, 201), f"HTTP {res.status_code}, {ac.message(res)[:120]}")

    r.section("TC-JOB-003: job quét lịch quá hạn khi khởi động")
    rows = select("SELECT count(*) FROM booking b JOIN doctor_schedule ds ON ds.doctor_schedule_id=b.doctor_schedule_id "
                  "WHERE b.booking_status=1 AND ds.work_date < current_date")
    r.case("TC-JOB-003 sau khởi động không còn booking BOOKED của ngày đã qua", rows and rows[0][0] == "0", f"{rows}")


if __name__ == "__main__":
    reporter = ac.Reporter("r3c_cli_tu_dong.py", "Các testcase CLI tự động sau 22:00")
    ac.run(reporter, body)
