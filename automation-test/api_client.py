"""Thư viện dùng chung cho các script kiểm thử API của AndySmileDental.

Gồm ba phần:
1. Reporter: ghi nhận từng testcase PASS, FAIL, SKIP hoặc KNOWN (lỗi đã biết) và in tổng kết.
2. Hàm HTTP: đăng nhập bằng cookie httpOnly, tự chờ khi gặp 429, đọc ApiResponse.
3. Hàm chuẩn bị dữ liệu: mở ca khám, duyệt ca, tạo bệnh nhân, đặt lịch, check-in, tiếp nhận.

Script chỉ gọi API công khai của Backend, không chạy SQL ghi dữ liệu.
Dữ liệu tạo ra là dữ liệu thật trong database đang dùng để test và không bị xóa sau khi chạy.
"""

import json
import random
import sys
import time
from datetime import date, datetime, timedelta
from uuid import uuid4

import requests

import config

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
RESET = "\033[0m"

# Dòng đánh dấu để run_all.py đọc kết quả tổng của từng script
RESULT_MARKER = "##RESULT##"


class ScenarioError(RuntimeError):
    """Bước chuẩn bị dữ liệu thất bại, testcase phía sau không thể chạy tiếp."""


class Reporter:
    """Ghi nhận kết quả testcase của một script và in bảng tổng kết cuối cùng."""

    def __init__(self, script_name, title):
        self.script_name = script_name
        self.cases = []
        print(f"\n{CYAN}{'#' * 3} {title} {'#' * 3}{RESET}")
        print(f"Backend: {config.BASE_API}\n")

    def section(self, title):
        """In tiêu đề nhóm testcase để log dễ đọc."""
        print(f"\n{CYAN}> {title}{RESET}")

    def info(self, text):
        """In thông tin phụ như ID, Idempotency-Key, không tính là testcase."""
        print(f"  [INFO] {text}")

    def case(self, label, passed, detail=""):
        """Ghi một testcase theo điều kiện passed."""
        status = "PASS" if passed else "FAIL"
        color = GREEN if passed else RED
        self.cases.append({"label": label, "status": status, "detail": detail})
        suffix = f" | {detail}" if detail else ""
        print(f"  {color}[{status}]{RESET} {label}{suffix}")
        return passed

    def expect_status(self, label, response, expected):
        """So sánh HTTP status thực tế với một hoặc nhiều status mong đợi."""
        allowed = expected if isinstance(expected, (tuple, list, set)) else (expected,)
        ok = response.status_code in allowed
        detail = f"mong đợi {'/'.join(str(s) for s in allowed)}, nhận {response.status_code}"
        if not ok:
            detail += f" ({message(response)})"
        return self.case(label, ok, detail)

    def expect_equal(self, label, actual, expected):
        """So sánh một giá trị trong response với giá trị mong đợi."""
        return self.case(label, actual == expected, f"mong đợi {expected!r}, nhận {actual!r}")

    def skip(self, label, reason):
        """Testcase không chạy được trong môi trường hiện tại, ghi rõ lý do."""
        self.cases.append({"label": label, "status": "SKIP", "detail": reason})
        print(f"  {YELLOW}[SKIP]{RESET} {label} | {reason}")

    def known(self, label, reason):
        """Lỗi đã biết và đã ghi nhận trong kế hoạch, không tính là FAIL."""
        self.cases.append({"label": label, "status": "KNOWN", "detail": reason})
        print(f"  {YELLOW}[KNOWN]{RESET} {label} | {reason}")

    def abort(self, error):
        """Ghi lỗi chuẩn bị dữ liệu thành một FAIL để không bị bỏ sót trong tổng kết."""
        self.case("Chuẩn bị dữ liệu hoặc gọi API", False, str(error))

    def finish(self):
        """In tổng kết, in dòng kết quả máy đọc được và trả exit code."""
        counts = {key: 0 for key in ("PASS", "FAIL", "SKIP", "KNOWN")}
        for item in self.cases:
            counts[item["status"]] += 1
        print(f"\nTổng kết {self.script_name}: {counts['PASS']} PASS, {counts['FAIL']} FAIL, "
              f"{counts['SKIP']} SKIP, {counts['KNOWN']} lỗi đã biết")
        failed = [item for item in self.cases if item["status"] == "FAIL"]
        for item in failed:
            print(f"  {RED}- {item['label']}{RESET}: {item['detail']}")
        print(RESULT_MARKER + json.dumps({"script": self.script_name, "counts": counts,
                                          "cases": self.cases}, ensure_ascii=False))
        return 1 if failed else 0


def run(reporter, body):
    """Chạy phần thân script, chuyển lỗi chuẩn bị dữ liệu thành FAIL thay vì crash."""
    try:
        body(reporter)
    except (ScenarioError, requests.RequestException, KeyError, TypeError) as exc:
        reporter.abort(exc)
    except Exception as exc:  # noqa: BLE001 - lỗi Selenium hoặc lỗi bất ngờ vẫn phải vào tổng kết
        reporter.abort(f"{type(exc).__name__}: {exc}")
    sys.exit(reporter.finish())


def message(response):
    """Lấy message từ ApiResponse, nếu không phải JSON thì lấy đoạn đầu nội dung."""
    try:
        payload = response.json()
        if isinstance(payload, dict):
            return payload.get("message") or payload.get("Message") or str(payload)[:300]
    except ValueError:
        pass
    return (response.text or "")[:300]


def data(response):
    """Lấy trường data của ApiResponse."""
    try:
        return response.json().get("data")
    except (ValueError, AttributeError):
        return None


def require(response, label, statuses=(200,)):
    """Dừng kịch bản nếu bước chuẩn bị không trả status mong đợi."""
    allowed = statuses if isinstance(statuses, (tuple, list, set)) else (statuses,)
    if response.status_code not in allowed:
        raise ScenarioError(f"{label}: HTTP {response.status_code}, {message(response)}")
    return data(response)


def new_key():
    """Sinh Idempotency-Key mới cho một command."""
    return str(uuid4())


def url(path):
    """Ghép đường dẫn tương đối với BASE_API."""
    return f"{config.BASE_API}{path}"


def send(session, method, path, **kwargs):
    """Gửi request, nếu bị rate limit 429 thì chờ đúng Retry-After rồi gửi lại."""
    kwargs.setdefault("timeout", config.TIMEOUT)
    for _ in range(8):
        response = session.request(method, url(path), **kwargs)
        if response.status_code != 429:
            return response
        wait = int(response.headers.get("Retry-After", "10")) + 1
        print(f"  [WAIT] Bị giới hạn tần suất ở {path}, chờ {wait} giây rồi gửi lại")
        time.sleep(wait)
    return response


def login(account):
    """Đăng nhập và trả requests.Session đang giữ cookie JWT httpOnly."""
    session = requests.Session()
    try:
        response = send(session, "POST", "/auth/login",
                        json={"identifier": account["phone"], "password": account["password"]})
    except requests.RequestException as exc:
        raise ScenarioError(f"Không kết nối được Backend {config.BASE_API}: {exc}") from exc
    info = require(response, f"Đăng nhập {account.get('label', account['phone'])}")
    session.account_info = info or {}
    return session


def anonymous():
    """Session chưa đăng nhập, dùng cho testcase 401."""
    return requests.Session()


def random_phone():
    """Sinh số điện thoại 10 chữ số đầu 07, hợp lệ với mọi regex số điện thoại của Backend."""
    return "07" + "".join(random.choice("0123456789") for _ in range(8))


def suffix():
    """Chuỗi ngắn để đặt tên dữ liệu test không trùng giữa các lần chạy."""
    return str(uuid4())[:6].upper()


def future_date(min_days=10, max_days=120):
    """Chọn ngày tương lai ngẫu nhiên để mở ca không đụng ca của lần chạy trước."""
    return (date.today() + timedelta(days=random.randint(min_days, max_days))).isoformat()


# Luồng thu mặc định khi chốt hóa đơn: khám xong mới thu tiền
DEFAULT_COLLECTION_FLOW = "POST_EXAM"


def confirm_invoice_body(flow=DEFAULT_COLLECTION_FLOW):
    """Thân bắt buộc của POST /doctor/bookings/{id}/confirm-invoice (ConfirmInvoiceRequest)."""
    return {"collectionFlow": flow}


# Chuẩn bị lịch khám

def doctor_profile(doctor):
    """Lấy hồ sơ bác sĩ đang đăng nhập (staffId, departmentId)."""
    return require(send(doctor, "GET", "/doctor/profile"), "Lấy hồ sơ bác sĩ")


def find_rooms(doctor):
    """Danh sách phòng đang hoạt động thuộc khoa của bác sĩ."""
    profile = doctor_profile(doctor)
    page = require(send(doctor, "GET", "/admin/rooms",
                        params={"departmentId": profile.get("departmentId"), "active": "true",
                                "size": 100}), "Lấy phòng của khoa")
    rooms = (page or {}).get("content") or []
    if not rooms:
        raise ScenarioError("Khoa của bác sĩ chưa có phòng đang hoạt động")
    return rooms


def find_room(doctor):
    """Chọn phòng đầu tiên đang hoạt động thuộc khoa của bác sĩ."""
    return find_rooms(doctor)[0]


def schedule_payload(room, work_date, start, end, max_slots, service_id=None):
    """Tạo body cho POST /doctor/schedules."""
    return {
        "serviceId": service_id or config.SERVICE_ID,
        "roomId": room["roomId"],
        "workDate": work_date,
        "startTime": start,
        "endTime": end,
        "maxSlots": max_slots,
    }


def create_free_slot(doctor, work_date=None, max_slots=2):
    """Thử lần lượt các khung 30 phút từ 06:00 đến 22:00 cho tới khi tạo được ca không trùng."""
    work_date = work_date or date.today().isoformat()
    rooms = find_rooms(doctor)
    # Với ngày hôm nay chỉ thử các khung chưa bắt đầu, nếu không bệnh nhân đặt lịch sẽ nhận
    # "Khung giờ này đã qua". Chừa thêm 10 phút để khung không trôi qua trong lúc script chạy.
    earliest = None
    if work_date == date.today().isoformat():
        earliest = (datetime.now() + timedelta(minutes=10)).strftime("%H:%M")
    for hour in range(6, 22):
        for minute in (0, 30):
            if earliest and f"{hour:02d}:{minute:02d}" < earliest:
                continue
            start = f"{hour:02d}:{minute:02d}:00"
            end = f"{hour + (minute // 30):02d}:{(minute + 30) % 60:02d}:00"
            # Bác sĩ chỉ có một ca tại một giờ, nên thử lần lượt từng phòng của khoa cho cùng khung
            for room in rooms:
                response = send(doctor, "POST", "/doctor/schedules",
                                json=schedule_payload(room, work_date, start, end, max_slots))
                if response.status_code == 200:
                    return data(response)
                if response.status_code != 409:
                    raise ScenarioError(f"Tạo ca khám: HTTP {response.status_code}, {message(response)}")
    raise ScenarioError(f"Ngày {work_date} không còn khung 30 phút trống cho bác sĩ")


def approve_slot(admin, schedule_id):
    """Admin duyệt ca khám."""
    return require(send(admin, "PATCH", f"/admin/schedules/{schedule_id}/approve"), "Admin duyệt ca")


def approved_slot(doctor, admin, work_date=None, max_slots=2):
    """Bác sĩ mở ca và Admin duyệt ngay, trả ca đã duyệt."""
    slot = create_free_slot(doctor, work_date, max_slots)
    return approve_slot(admin, slot["doctorScheduleId"])


# Chuẩn bị bệnh nhân và lịch hẹn

def create_walkin_patient(receptionist, label):
    """Lễ tân tạo bệnh nhân vãng lai mới, trả hồ sơ có patientProfileId."""
    return require(send(receptionist, "POST", "/receptionist/patients", json={
        "fullName": f"AUTO {label} {suffix()}",
        "phoneNumber": random_phone(),
        "gender": 0,
        "dateOfBirth": "1992-06-15",
    }), f"Tạo bệnh nhân {label}", statuses=(201,))


def create_walkin_booking(receptionist, profile_id, schedule_id, note):
    """Lễ tân tạo walk-in (Backend tự check-in), trả booking và key đã dùng."""
    key = new_key()
    booking = require(send(receptionist, "POST", "/receptionist/bookings", json={
        "patientProfileId": profile_id,
        "doctorScheduleId": schedule_id,
        "note": note,
    }, headers={"Idempotency-Key": key}), "Tạo walk-in", statuses=(201,))
    return booking, key


def accept_booking(doctor, booking_id):
    """Bác sĩ tiếp nhận bệnh nhân đã check-in."""
    key = new_key()
    booking = require(send(doctor, "POST", f"/doctor/bookings/{booking_id}/accept",
                           headers={"Idempotency-Key": key}), "Bác sĩ tiếp nhận")
    return booking, key


def in_progress_walkin(doctor, admin, receptionist, label):
    """Tạo nhanh một ca walk-in hôm nay đã được bác sĩ tiếp nhận (IN_PROGRESS)."""
    patient = create_walkin_patient(receptionist, label)
    schedule = approved_slot(doctor, admin)
    booking, _ = create_walkin_booking(receptionist, patient["patientProfileId"],
                                       schedule["doctorScheduleId"], f"AUTO_{label}")
    accept_booking(doctor, booking["bookingId"])
    return booking, patient


def add_valid_clinical_record(doctor, booking_id):
    """Tạo phiếu khám và một lần ghi đủ điều kiện hoàn tất ca."""
    record = require(send(doctor, "POST", f"/doctor/bookings/{booking_id}/medical-record",
                          json={"initialDiagnosis": "Viêm lợi nhẹ"}),
                     "Tạo phiếu khám", statuses=(201,))
    require(send(doctor, "POST", f"/doctor/medical-records/{record['medicalRecordId']}/entries",
                 json={"chiefComplaint": "Đau và chảy máu lợi",
                       "treatmentNote": "Vệ sinh và theo dõi"}),
            "Ghi nội dung khám", statuses=(201,))
    return record


def new_relative_profile(patient, label):
    """Tạo hồ sơ người thân mới để đặt lịch, tránh quy tắc mỗi hồ sơ một lịch đang hoạt động."""
    return require(send(patient, "POST", "/patient/profiles", json={
        "fullName": f"AUTO {label} {suffix()}",
        "dateOfBirth": "2015-03-10",
        "gender": 1,
        "relationshipType": 1,
    }), f"Tạo hồ sơ người thân {label}", statuses=(200, 201))


def patient_book(patient, profile_id, schedule, note="AUTO_TEST"):
    """Bệnh nhân đặt lịch vào ca đã duyệt, trả response gốc để testcase tự kiểm tra."""
    return send(patient, "POST", "/patient/bookings", json={
        "doctorScheduleId": schedule["doctorScheduleId"],
        "patientProfileId": profile_id,
        "serviceId": schedule.get("serviceId", config.SERVICE_ID),
        "workDate": schedule["workDate"],
        "bookingType": 1,
        "note": note,
    })


def check_in(receptionist, booking_id, key=None):
    """Lễ tân check-in booking, trả response gốc."""
    return send(receptionist, "POST", f"/receptionist/bookings/{booking_id}/check-in",
                headers={"Idempotency-Key": key or new_key()})


def doctor_booking(doctor, booking_id):
    """Bác sĩ đọc lại chi tiết booking để kiểm tra trạng thái mới nhất."""
    return require(send(doctor, "GET", f"/doctor/bookings/{booking_id}"), "Đọc booking")


def charge_invoice(doctor, booking_id, amount=150000, flow=DEFAULT_COLLECTION_FLOW, finish_visit=False):
    """Bác sĩ lập hóa đơn một dòng và chốt sang PENDING, trả invoice và key chốt.

    confirm-invoice bắt buộc thân có collectionFlow (POST_EXAM, PRE_PROCEDURE, SCHEDULE_ONLY),
    nên luôn gửi thân, mặc định luồng thu sau khám.

    Luồng POST_EXAM: sau khi chốt, booking vẫn IN_PROGRESS cho tới khi bác sĩ gọi complete-visit
    (khi đó mới sang WAITING_PAYMENT). Truyền finish_visit=True để helper gọi luôn bước này,
    yêu cầu phiếu khám đã hợp lệ (add_valid_clinical_record).
    """
    invoice = require(send(doctor, "POST", f"/doctor/invoices/booking/{booking_id}/draft"),
                      "Tạo hóa đơn nháp")
    require(send(doctor, "POST", f"/doctor/invoices/{invoice['invoiceId']}/items", json={
        "description": "Dịch vụ kiểm thử tự động", "unitPrice": amount, "quantity": 1}),
        "Thêm dòng hóa đơn")
    key = new_key()
    pending = require(send(doctor, "POST", f"/doctor/bookings/{booking_id}/confirm-invoice",
                           json=confirm_invoice_body(flow), headers={"Idempotency-Key": key}),
                      "Chốt hóa đơn")
    if finish_visit and flow == "POST_EXAM":
        complete_visit(doctor, booking_id)
    return pending, key


def complete_visit(doctor, booking_id):
    """Bác sĩ hoàn thành chuyên môn: POST_EXAM chuyển booking sang WAITING_PAYMENT."""
    return require(send(doctor, "POST", f"/doctor/bookings/{booking_id}/complete-visit",
                        headers={"Idempotency-Key": new_key()}), "Hoàn thành chuyên môn")


def mark_paid(session, invoice_id, key=None):
    """Thu ngân xác nhận đã thu tiền mặt (OFFLINE), trả response gốc."""
    return send(session, "PATCH", f"/admin/cashier/invoices/{invoice_id}/mark-paid",
                params={"paymentMethod": config.PAYMENT_METHOD["OFFLINE"]},
                headers={"Idempotency-Key": key or new_key()})


def finished_patient_visit(doctor, admin, receptionist, patient, profile_id, tooth=21):
    """Đi trọn một ca khám không thu hôm nay cho hồ sơ của bệnh nhân có tài khoản.

    Bệnh nhân đặt lịch, lễ tân check-in, bác sĩ tiếp nhận, ghi phiếu khám, lưu sơ đồ răng rồi hoàn tất.
    Trả bookingId và medicalRecordId.
    """
    slot = approved_slot(doctor, admin, date.today().isoformat(), max_slots=1)
    booking = require(patient_book(patient, profile_id, slot), "Bệnh nhân đặt lịch", 201)
    require(check_in(receptionist, booking["bookingId"]), "Lễ tân check-in")
    accept_booking(doctor, booking["bookingId"])
    record = add_valid_clinical_record(doctor, booking["bookingId"])
    require(send(doctor, "PUT", f"/doctor/medical-records/{record['medicalRecordId']}/dental-chart",
                 json={"teeth": [{"toothNumber": tooth, "condition": "CARIES", "notes": "AUTO_TEST"}]}),
            "Lưu sơ đồ răng")
    require(send(doctor, "POST", f"/doctor/bookings/{booking['bookingId']}/complete-without-charge",
                 json={"reason": "CONSULTATION_ONLY"}, headers={"Idempotency-Key": new_key()}),
            "Hoàn tất ca")
    return booking["bookingId"], record["medicalRecordId"]


# Tài khoản dùng một lần

def create_disposable_staff(admin, staff_type, label):
    """Admin tạo nhân viên mới làm tài khoản thử, mật khẩu là mật khẩu mặc định của Backend."""
    phone = random_phone()
    staff = require(send(admin, "POST", "/admin/staffs", json={
        "staffType": staff_type,
        "fullName": f"AUTO {label} {suffix()}",
        "phoneNumber": phone,
        "email": f"auto.{phone}@example.com",
    }), f"Tạo tài khoản thử {label}", statuses=(200, 201))
    return {
        "phone": phone,
        "password": config.DEFAULT_STAFF_PASSWORD[staff_type],
        "label": label,
        "staffId": (staff or {}).get("staffId"),
    }


def deactivate_staff(admin, staff_id):
    """Khóa và tắt tài khoản thử sau khi dùng xong để không ai đăng nhập lại bằng mật khẩu mặc định."""
    if staff_id:
        send(admin, "PATCH", f"/admin/staffs/{staff_id}/toggle-lock")
        send(admin, "PATCH", f"/admin/staffs/{staff_id}/toggle-active")
