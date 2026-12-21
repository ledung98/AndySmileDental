"""
Bù độ phủ: kiểm quyền (401, 403) cho 155 endpoint chưa có script nào gọi.

Nguồn danh sách: bu_quyen_endpoints.json (sinh từ @PreAuthorize của Controller, xem
doc/03_Kiem_thu/DE_XUAT_TESTCASE_TANG_PHU.md). Không kiểm chức năng ở file này.

Cách chạy (từ thư mục gốc workspace, Backend đang chạy ở localhost:8080):
    python .\\automation-test\\nghiep_vu\\test_bu_quyen_endpoint.py
    python .\\automation-test\\nghiep_vu\\test_bu_quyen_endpoint.py --limit 20

An toàn dữ liệu:
- Chỉ gọi bằng phiên chưa đăng nhập hoặc vai trò KHÔNG nằm trong @PreAuthorize.
  Với các phiên này, Spring Security chặn trước khi vào service, nên không ghi dữ liệu.
- Endpoint có @Valid có thể trả 400 trước khi kiểm quyền. Khi đó script ghi là LỆCH, không sửa kỳ vọng.

Kết quả: mỗi lần gọi in một dòng "khớp" hoặc "lệch" theo mã HTTP thực tế lúc chạy.
Không có kết quả nào được ghi trước khi chạy.
"""
import argparse
import datetime
import json
import os
import sys
import time
import uuid

import requests

# Windows có thể dùng cp1252 khi ghi ra file, nên ép UTF-8 để tiếng Việt không làm dừng script
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "automation-test"))
import config  # noqa: E402  (tài khoản seed và BASE_API dùng chung với automation-test)

ROLES = ["ADMIN", "DOCTOR", "RECEPTIONIST", "PATIENT"]
ACCOUNTS = {
    "ADMIN": config.ADMIN,
    "DOCTOR": config.DOCTOR_A,
    "RECEPTIONIST": config.RECEPTIONIST,
    "PATIENT": config.PATIENT_A,
}
DATA = os.path.join(HERE, "bu_quyen_endpoints.json")
TIMEOUT = config.TIMEOUT


def login(role):
    """Đăng nhập một vai trò để lấy cookie, chỉ dùng cho phần kiểm chặn vai trò khác."""
    account = ACCOUNTS[role]
    session = requests.Session()
    response = session.post(f"{config.BASE_API}/auth/login",
                            json={"identifier": account["phone"], "password": account["password"]},
                            timeout=TIMEOUT)
    if response.status_code != 200:
        raise RuntimeError(f"Đăng nhập {role} thất bại: HTTP {response.status_code}")
    return session


def concrete(path):
    """Thay '*' bằng id giả. Bị chặn quyền trước khi tới handler nên id không cần tồn tại."""
    return path.replace("*", "1")


TODAY = datetime.date.today().isoformat()

# Tham số bắt buộc theo chữ ký controller. Spring đọc tham số trước khi kiểm @PreAuthorize,
# nên thiếu tham số sẽ cho 400 thay vì 403 và che mất kết quả kiểm quyền.
QUERY_HINTS = {
    ("GET", "/api/admin/dashboard/overview"): {"from": TODAY, "to": TODAY},
    ("GET", "/api/admin/dashboard/doctor-productivity"): {"from": TODAY, "to": TODAY},
    ("GET", "/api/admin/dashboard/quality-summary"): {"from": TODAY, "to": TODAY},
    ("GET", "/api/admin/schedules/doctor/*"): {"fromDate": TODAY, "toDate": TODAY},
    ("GET", "/api/admin/schedules/doctor/*/stats"): {"fromDate": TODAY, "toDate": TODAY},
    ("GET", "/api/patient/booking/doctors"): {"serviceId": 1, "workDate": TODAY},
    ("GET", "/api/receptionist/patients/search"): {"keyword": "test"},
    ("POST", "/api/admin/cashier/invoices/from-payment-schedule"): {"paymentScheduleId": "1", "paymentMethod": 1},
}

# Endpoint chỉ nhận multipart/form-data, phần file tên "file"
MULTIPART_PATHS = {
    ("POST", "/api/doctor/profile/avatar"),
    ("POST", "/api/doctor/profile/cover"),
    ("POST", "/api/doctor/profile/certificate-images"),
    ("POST", "/api/admin/staffs/*/avatar"),
}

# Ảnh PNG 1x1 điểm ảnh, chỉ để request đúng định dạng. Vai trò bị chặn nên không có file nào được lưu.
TINY_PNG = bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000"
    "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")


def call(session, method, path, pattern):
    """Gửi request. Gặp 429 thì chờ đúng Retry-After rồi gửi lại, giống automation-test/api_client.py.

    pattern là đường dẫn gốc trong JSON (còn dấu *), dùng để tra tham số bắt buộc."""
    # Idempotency-Key ngẫu nhiên cho endpoint đòi header này; endpoint khác bỏ qua header
    kwargs = {"timeout": TIMEOUT, "headers": {"Idempotency-Key": str(uuid.uuid4())}}
    key = (method, pattern)
    if key in QUERY_HINTS:
        kwargs["params"] = QUERY_HINTS[key]
    if key in MULTIPART_PATHS:
        kwargs["files"] = {"file": ("tiny.png", TINY_PNG, "image/png")}
    elif method in ("POST", "PUT", "PATCH"):
        kwargs["json"] = {}
    # BASE_API đã kết thúc bằng /api, nên bỏ tiền tố /api khỏi đường dẫn trong JSON
    url = config.BASE_API + path[len("/api"):]
    for _ in range(8):
        response = session.request(method, url, **kwargs)
        if response.status_code != 429:
            return response
        wait = int(response.headers.get("Retry-After", "10")) + 1
        print(f"  [WAIT] Bị giới hạn tần suất ở {path}, chờ {wait} giây")
        time.sleep(wait)
    return response


def expectations(item):
    """Trả danh sách (vai trò hoặc 'ANON', mã HTTP kỳ vọng)."""
    if item["mode"] == "roles":
        out = [("ANON", 401)]
        out += [(role, 403) for role in ROLES if role not in item["allowed_roles"]]
        return out
    return []


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--limit", type=int, default=0, help="Chỉ chạy N endpoint đầu, 0 là tất cả")
    args = parser.parse_args()

    items = json.load(open(DATA, encoding="utf-8"))
    if args.limit:
        items = items[: args.limit]

    sessions = {}
    anon = requests.Session()
    matched = mismatched = skipped = 0
    print(f"Backend: {config.BASE_API}. Endpoint: {len(items)}")

    for item in items:
        if item["mode"] != "roles":
            skipped += 1
            print(f"[BỎ QUA] {item['method']} {item['path']} ({item['auth']}): không có vai trò để kiểm")
            continue
        for who, expected in expectations(item):
            if who == "ANON":
                session = anon
            else:
                if who not in sessions:
                    sessions[who] = login(who)
                session = sessions[who]
            try:
                response = call(session, item["method"], concrete(item["path"]), item["path"])
                actual = response.status_code
            except requests.RequestException as exc:
                print(f"[LỖI KẾT NỐI] {item['method']} {item['path']} {who}: {exc}")
                mismatched += 1
                continue
            ok = actual == expected
            matched += ok
            mismatched += not ok
            tag = "KHỚP" if ok else "LỆCH"
            print(f"[{tag}] {item['method']} {item['path']} vai trò={who}: kỳ vọng {expected}, thực tế {actual}")

    print(f"\nTóm tắt lúc chạy: khớp {matched}, lệch {mismatched}, bỏ qua endpoint {skipped}")
    sys.exit(0 if mismatched == 0 else 1)


if __name__ == "__main__":
    main()
