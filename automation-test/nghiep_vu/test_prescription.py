r"""TASK-DT5: kiểm quyền xem, lưu đơn, PDF và hai lần lưu đầu đồng thời.

Chạy từ thư mục gốc sau khi nạp seed và Backend IntelliJ chạy bản mới:
    python .\automation-test\nghiep_vu\test_prescription.py

Biến môi trường: DT5_DOCTOR_A_PASSWORD, DT5_DOCTOR_B_PASSWORD,
DT5_PATIENT_PASSWORD (hoặc DT5_PATIENT_01_PASSWORD đến DT5_PATIENT_10_PASSWORD).
Có thể đổi số điện thoại bằng DT5_DOCTOR_A_PHONE, DT5_DOCTOR_B_PHONE và
DT5_PATIENT_01_PHONE đến DT5_PATIENT_10_PHONE.
Precondition: ít nhất một ca IN_PROGRESS/WAITING_PAYMENT có phiếu khám chứa
chẩn đoán, chưa có đơn để kiểm hai PUT đầu; seed lịch sử có ca DONE đã kê đơn.
Script chỉ ghi đơn qua API, không chạy SQL. Đơn tạo thành công được giữ lại để
người dùng kiểm tra trên giao diện; không tự xóa dữ liệu của ca khám.
"""

import os
import sys
import threading
from concurrent.futures import ThreadPoolExecutor

import requests

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = "http://localhost:8080/api"
TIMEOUT = 20
RESULTS = []


def report(name, state, reason):
    """Ghi trạng thái và lý do của từng phép kiểm mà không lộ thông tin đăng nhập."""
    RESULTS.append((name, state))
    print(f"[{state}] {name}: {reason}")


def data(response):
    """Lấy phần data của ApiResponse khi response là JSON hợp lệ."""
    try:
        body = response.json()
        return body.get("data") if isinstance(body, dict) else None
    except ValueError:
        return None


def login(phone, password):
    """Tạo phiên cookie riêng cho tài khoản kiểm thử, không in mật khẩu."""
    session = requests.Session()
    response = session.post(f"{BASE_API}/auth/login",
                            json={"identifier": phone, "password": password}, timeout=TIMEOUT)
    if response.status_code != 200:
        raise RuntimeError(f"Đăng nhập {phone} trả HTTP {response.status_code}")
    return session


def bookings(session):
    """Đọc tất cả trang booking để tìm ca thích hợp qua API Patient."""
    found = []
    for page in range(20):
        response = session.get(f"{BASE_API}/patient/bookings",
                               params={"page": page, "size": 100}, timeout=TIMEOUT)
        if response.status_code != 200 or not isinstance(data(response), dict):
            raise RuntimeError(f"Danh sách booking trả HTTP {response.status_code}")
        body = data(response)
        found.extend(body.get("content") or [])
        if body.get("last", True):
            break
    return found


def payload(tag, updated_at=None):
    """Tạo đơn hợp lệ, đánh dấu thuốc riêng để đối chiếu luồng lưu thành công."""
    return {"updatedAt": updated_at, "advice": f"Kiểm thử DT5 {tag}", "items": [{
        "medicineName": f"DT5 {tag}", "dosage": "1 viên", "morning": True,
        "noon": False, "afternoon": False, "evening": True,
        "days": 2, "quantity": "04 viên", "note": "Sau ăn",
    }]}


def prescription_url(role, booking_id):
    """Ghép đúng route đã triển khai cho từng vai trò."""
    return f"{BASE_API}/{role}/bookings/{booking_id}/prescription"


def select_cases(patient_rows, doctors):
    """Tìm ca có đơn, ca đang khám và ca DONE theo quyền sở hữu thực tế."""
    concurrent_case = existing_case = done_case = prescribed_case = None
    for patient, rows in patient_rows:
        for booking in rows:
            owner = next((doctor for doctor in doctors
                          if doctor["staffId"] == booking.get("doctorStaffId")), None)
            if owner is None or not booking.get("bookingId"):
                continue
            case = (patient, owner, booking)
            booking_id = booking["bookingId"]
            status = booking.get("bookingStatus")
            if status in (3, 7) and (concurrent_case is None or existing_case is None):
                record_response = owner["session"].get(
                    f"{BASE_API}/doctor/bookings/{booking_id}/medical-record", timeout=TIMEOUT)
                record = data(record_response) if record_response.status_code == 200 else None
                if not isinstance(record, dict) or not (
                    record.get("finalDiagnosis") or record.get("initialDiagnosis")):
                    continue
                current_response = owner["session"].get(
                    prescription_url("doctor", booking_id), timeout=TIMEOUT)
                if current_response.status_code != 200:
                    continue
                if data(current_response) is None and concurrent_case is None:
                    concurrent_case = case
                elif isinstance(data(current_response), dict) and existing_case is None:
                    existing_case = case
            if status == 4 and done_case is None:
                done_case = case
            if status == 4 and prescribed_case is None:
                own_view = patient["session"].get(
                    prescription_url("patient", booking_id), timeout=TIMEOUT)
                if own_view.status_code == 200 and isinstance(data(own_view), dict):
                    prescribed_case = case
        if concurrent_case and existing_case and done_case and prescribed_case:
            break
    return concurrent_case, existing_case, done_case, prescribed_case


def run_race(case):
    """Dùng Barrier để hai phiên gửi PUT đầu tiên vào cùng booking."""
    patient, owner, booking = case
    booking_id = booking["bookingId"]
    url = prescription_url("doctor", booking_id)
    barrier = threading.Barrier(2)
    cookies = owner["session"].cookies.get_dict()

    def attempt(index):
        """Mỗi luồng gửi một nội dung riêng ngay sau khi cả hai đã sẵn sàng."""
        body = payload(f"RACE-{index}")
        barrier.wait(timeout=TIMEOUT)
        try:
            response = requests.put(url, json=body, cookies=cookies, timeout=TIMEOUT)
            return index, response.status_code
        except requests.RequestException:
            return index, -1

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(attempt, (1, 2)))
    statuses = sorted(status for _, status in outcomes)
    after = owner["session"].get(url, timeout=TIMEOUT)
    saved = data(after) if after.status_code == 200 else None
    winners = [index for index, status in outcomes if status == 200]
    expected_name = f"DT5 RACE-{winners[0]}" if len(winners) == 1 else None
    items = saved.get("items") if isinstance(saved, dict) else None
    valid = (statuses == [200, 409] and isinstance(items, list) and len(items) == 1
             and items[0].get("medicineName") == expected_name
             and saved.get("bookingId") == booking_id)
    report("Hai PUT đầu đồng thời", "PASS" if valid else "FAIL",
           f"bookingId={booking_id}, HTTP={statuses}, GET={after.status_code}, "
           f"thuốc thắng={expected_name if valid else 'không khớp'}")
    return saved if valid else None


def main():
    """Chạy các ca theo dữ liệu hiện có và trả mã lỗi nếu chưa chứng minh được ca cốt lõi."""
    doctor_specs = [
        (os.getenv("DT5_DOCTOR_A_PHONE", "0911111333"), os.getenv("DT5_DOCTOR_A_PASSWORD")),
        (os.getenv("DT5_DOCTOR_B_PHONE", "0900000003"), os.getenv("DT5_DOCTOR_B_PASSWORD")),
    ]
    if any(not password for _, password in doctor_specs) or not (
            os.getenv("DT5_PATIENT_PASSWORD") or os.getenv("DT5_PATIENT_01_PASSWORD")):
        for name in ("Bác sĩ lưu đơn", "Bác sĩ khác bị từ chối", "Bệnh nhân xem và tải PDF",
                     "Bệnh nhân khác bị từ chối", "Ca DONE không được sửa", "Hai PUT đầu đồng thời"):
            report(name, "SKIP", "Thiếu biến môi trường mật khẩu DT5; xem đầu file")
        return 1

    doctors = []
    for phone, password in doctor_specs:
        session = login(phone, password)
        profile = session.get(f"{BASE_API}/doctor/profile", timeout=TIMEOUT)
        profile_data = data(profile)
        if profile.status_code != 200 or not isinstance(profile_data, dict) or not profile_data.get("staffId"):
            raise RuntimeError(f"Không đọc được staffId của bác sĩ {phone}: HTTP {profile.status_code}")
        doctors.append({"phone": phone, "staffId": profile_data["staffId"], "session": session})

    patient_rows = []
    for number in range(1, 11):
        key = f"DT5_PATIENT_{number:02d}"
        password = os.getenv(f"{key}_PASSWORD") or os.getenv("DT5_PATIENT_PASSWORD")
        if not password:
            continue
        phone = os.getenv(f"{key}_PHONE", f"0901111{number:03d}")
        try:
            session = login(phone, password)
            patient_rows.append(({"phone": phone, "session": session}, bookings(session)))
        except RuntimeError as exc:
            print(f"[INFO] Bỏ tài khoản {phone}: {exc}")
    if not patient_rows:
        raise RuntimeError("Không đăng nhập được tài khoản bệnh nhân nào")

    race_case, existing_case, done_case, prescribed_case = select_cases(patient_rows, doctors)
    saved = run_race(race_case) if race_case else None
    if race_case is None:
        report("Hai PUT đầu đồng thời", "SKIP", "Không có ca 3/7 thuộc bác sĩ test, có chẩn đoán và chưa có đơn")

    save_case = race_case if saved else existing_case
    if save_case:
        patient, owner, booking = save_case
        booking_id = booking["bookingId"]
        url = prescription_url("doctor", booking_id)
        current = saved if saved else data(owner["session"].get(url, timeout=TIMEOUT))
        token = current.get("updatedAt") if isinstance(current, dict) else None
        response = owner["session"].put(url, json=payload("SAVE", token), timeout=TIMEOUT)
        saved = data(response)
        valid = (response.status_code == 200 and isinstance(saved, dict)
                 and len(saved.get("items") or []) == 1
                 and saved["items"][0].get("medicineName") == "DT5 SAVE")
        report("Bác sĩ lưu đơn", "PASS" if valid else "FAIL",
               f"bookingId={booking_id}, HTTP={response.status_code}")
        other = next((d for d in doctors if d["staffId"] != owner["staffId"]), None)
        if other:
            rejected = other["session"].put(url, json=payload("OTHER"), timeout=TIMEOUT)
            report("Bác sĩ khác bị từ chối", "PASS" if rejected.status_code == 403 else "FAIL",
                   f"bookingId={booking_id}, HTTP={rejected.status_code}")
        else:
            report("Bác sĩ khác bị từ chối", "SKIP", "Chỉ có một bác sĩ khác biệt")
    else:
        for name in ("Bác sĩ lưu đơn", "Bác sĩ khác bị từ chối"):
            report(name, "SKIP", "Không có ca đang khám phù hợp để lưu đơn qua API")

    view_case = prescribed_case or (save_case if save_case and saved else None)
    if view_case:
        patient, _, booking = view_case
        booking_id = booking["bookingId"]
        view = patient["session"].get(prescription_url("patient", booking_id), timeout=TIMEOUT)
        pdf = patient["session"].get(prescription_url("patient", booking_id) + "/pdf", timeout=TIMEOUT)
        pdf_ok = (pdf.status_code == 200 and pdf.headers.get("Content-Type", "").startswith("application/pdf")
                  and pdf.content.startswith(b"%PDF"))
        view_ok = view.status_code == 200 and isinstance(data(view), dict)
        report("Bệnh nhân xem và tải PDF", "PASS" if view_ok and pdf_ok else "FAIL",
               f"bookingId={booking_id}, GET={view.status_code}, PDF={pdf.status_code}, "
               f"Content-Type={pdf.headers.get('Content-Type', '')}")
        stranger = next((p for p, _ in patient_rows if p["phone"] != patient["phone"]), None)
        if stranger:
            rejected = stranger["session"].get(prescription_url("patient", booking_id), timeout=TIMEOUT)
            report("Bệnh nhân khác bị từ chối", "PASS" if rejected.status_code == 403 else "FAIL",
                   f"bookingId={booking_id}, HTTP={rejected.status_code}")
        else:
            report("Bệnh nhân khác bị từ chối", "SKIP", "Chỉ có một tài khoản bệnh nhân")
    else:
        for name in ("Bệnh nhân xem và tải PDF", "Bệnh nhân khác bị từ chối"):
            report(name, "SKIP", "Không tìm thấy ca có đơn thuộc tài khoản bệnh nhân test")

    if done_case:
        _, owner, booking = done_case
        booking_id = booking["bookingId"]
        response = owner["session"].put(prescription_url("doctor", booking_id),
                                        json=payload("DONE"), timeout=TIMEOUT)
        report("Ca DONE không được sửa", "PASS" if response.status_code == 400 else "FAIL",
               f"bookingId={booking_id}, HTTP={response.status_code}")
    else:
        report("Ca DONE không được sửa", "SKIP", "Không tìm thấy ca DONE của bác sĩ test trong booking bệnh nhân")

    counts = {state: sum(result == state for _, result in RESULTS) for state in ("PASS", "FAIL", "SKIP")}
    print(f"Kết quả: {counts['PASS']} PASS, {counts['FAIL']} FAIL, {counts['SKIP']} SKIP")
    core = {name: state for name, state in RESULTS}
    return 0 if counts["FAIL"] == 0 and core.get("Bác sĩ lưu đơn") == "PASS" and (
        core.get("Hai PUT đầu đồng thời") == "PASS") else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (requests.RequestException, RuntimeError, threading.BrokenBarrierError) as exc:
        print(f"[FAIL] Không hoàn tất kịch bản: {exc}")
        sys.exit(1)
