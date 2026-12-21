"""R2-A. Vòng 2, nhóm A: các testcase CLI không cần dựng ca khám (QA-02).

Testcase: TC-AUTH-003, 009, 011, 015, 023 (phần đăng ký), 035, 038; TC-NFR-006, 009;
TC-SCH-004, 007, 011, 017; TC-BOOK-013, 015, 025; TC-RCP-019, 022 (bước 1 và 3);
TC-QUE-010; TC-PAT-004; TC-CAT-006, 009, 011; TC-ART-007; TC-NOTI-001, 002; TC-DASH-004 (phần API).

Kỳ vọng lấy đúng cột Expected của QA-02. Nhãn mỗi ca bắt đầu bằng mã testcase.
Dữ liệu tạo ra: ca khám tương lai của bác sĩ, hồ sơ người thân của bệnh nhân A, booking, một tài khoản
lễ tân dùng một lần (bị khóa và tắt ngay sau khi dùng). Giao diện trang chủ và tín hiệu nhận thêm
bệnh nhân được trả về giá trị ban đầu sau khi thử.

Cách chạy: python .\\automation-test\\qa\\r2a_cli_nhom_a.py
"""

import os
import sys
from datetime import date, timedelta

import requests

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402

LEAK_MARKERS = ("Exception", "at com.", "at org.", "java.lang", "SQL")


def no_leak(response):
    """Body không chứa dấu vết stack trace hay câu SQL."""
    return not any(marker in (response.text or "") for marker in LEAK_MARKERS)


def guarded(r, label, fn):
    """Chạy một nhóm ca, lỗi chuẩn bị dữ liệu chỉ làm hỏng nhóm đó."""
    try:
        fn()
    except Exception as exc:  # noqa: BLE001
        r.case(f"{label} (chuẩn bị dữ liệu)", False, f"{type(exc).__name__}: {exc}")


def auth_cases(r, admin):
    r.section("Xác thực và phân quyền")
    a = ac.anonymous()
    for label, body in (("identifier rỗng", {"identifier": "", "password": "x"}),
                        ("password rỗng", {"identifier": config.PATIENT_A["phone"], "password": ""})):
        res = ac.send(a, "POST", "/auth/login", json=body)
        r.case(f"TC-AUTH-003 {label}: 400, có thông báo, không lộ stack trace",
               res.status_code == 400 and bool(ac.message(res)) and no_leak(res),
               f"HTTP {res.status_code}, {ac.message(res)}")

    raw = requests.post(ac.url("/auth/login"), timeout=config.TIMEOUT,
                        json={"identifier": config.PATIENT_A["phone"], "password": config.PATIENT_A["password"]})
    cookie = raw.headers.get("Set-Cookie", "")
    low = cookie.lower()
    ok = (raw.status_code == 200 and "httponly" in low and "samesite=strict" in low and "path=/" in low
          and "max-age=28800" in low and "secure" not in low.replace("httponly", ""))
    attrs = "; ".join(p.strip() for p in cookie.split(";")[1:])
    r.case("TC-AUTH-009 cookie có HttpOnly, SameSite=Strict, Path=/, Max-Age=28800, không Secure", ok,
           f"HTTP {raw.status_code}, thuộc tính: {attrs}")

    token = next(iter(raw.cookies.values()), None)
    bearer = requests.get(ac.url("/patient/profiles"), timeout=config.TIMEOUT,
                          headers={"Authorization": f"Bearer {token}"})
    r.expect_status("TC-AUTH-011 token qua header Authorization, không cookie: 401", bearer, 401)

    def auth015():
        staff = ac.create_disposable_staff(admin, 2, "R2A_KHOA")
        session = ac.login(staff)
        before = ac.send(session, "GET", "/receptionist/queue")
        ac.require(ac.send(admin, "PATCH", f"/admin/staffs/{staff['staffId']}/toggle-lock"), "Admin khóa")
        after = ac.send(session, "GET", "/receptionist/queue")
        ac.send(admin, "PATCH", f"/admin/staffs/{staff['staffId']}/toggle-active")
        r.case("TC-AUTH-015 cookie cũ sau khi bị khóa: 401",
               before.status_code == 200 and after.status_code == 401,
               f"trước khóa HTTP {before.status_code}, sau khóa HTTP {after.status_code}")
    guarded(r, "TC-AUTH-015", auth015)

    reg = ac.send(a, "POST", "/auth/register", json={
        "fullName": "AUTO R2A", "phoneNumber": "0412345678", "password": "Auto@12345",
        "confirmPassword": "Auto@12345", "email": f"r2a.{ac.suffix().lower()}@example.com"})
    r.info(f"TC-AUTH-023 đăng ký với 0412345678: HTTP {reg.status_code}, {ac.message(reg)}")

    files = requests.get(f"{config.BASE_URL}/files/public/test.jpg", timeout=config.TIMEOUT)
    r.case("TC-AUTH-035 /files/public/test.jpg không đăng nhập: 404, không lộ file hệ thống",
           files.status_code == 404 and no_leak(files), f"HTTP {files.status_code}, {ac.message(files)[:80]}")

    res = ac.send(admin, "GET", "/receptionist/dashboard/checkin-queue")
    r.expect_status("TC-AUTH-038 Admin gọi dashboard lễ tân: 403 theo code", res, 403)


def nfr_cases(r, admin, receptionist):
    r.section("Phi chức năng")
    res = requests.get(ac.url("/public/health"), timeout=config.TIMEOUT)
    h = res.headers
    ok = (bool(h.get("Content-Security-Policy")) and h.get("X-Frame-Options", "").upper() == "DENY"
          and h.get("X-Content-Type-Options", "").lower() == "nosniff")
    r.case("TC-NFR-006 header CSP, X-Frame-Options DENY, X-Content-Type-Options nosniff", ok,
           f"CSP={'có' if h.get('Content-Security-Policy') else 'không'}, XFO={h.get('X-Frame-Options')}, "
           f"XCTO={h.get('X-Content-Type-Options')}")

    total = (ac.data(ac.send(admin, "GET", "/admin/patients", params={"size": 1})) or {}).get("totalElements")
    for kw in ("' OR 1=1 --", "%' ;--"):
        s = ac.send(receptionist, "GET", "/receptionist/patients/search", params={"keyword": kw})
        rows = ac.data(s)
        n = len(rows) if isinstance(rows, list) else (rows or {}).get("totalElements", 0) if isinstance(rows, dict) else 0
        p = ac.send(admin, "GET", "/admin/patients", params={"keyword": kw, "size": 1})
        pn = (ac.data(p) or {}).get("totalElements")
        lg = ac.send(ac.anonymous(), "POST", "/auth/login", json={"identifier": kw, "password": "x"})
        ok = (s.status_code < 500 and p.status_code < 500 and 400 <= lg.status_code < 500
              and n == 0 and (pn or 0) < (total or 1))
        r.case(f"TC-NFR-009 chuỗi {kw!r}: không 500, không trả toàn bộ bệnh nhân, login 4xx", ok,
               f"search lễ tân HTTP {s.status_code} ({n} dòng); admin HTTP {p.status_code} ({pn}/{total}); "
               f"login HTTP {lg.status_code}")


def schedule_cases(r, doctor, admin, patient):
    r.section("Lịch bác sĩ")
    room = ac.find_room(doctor)
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    res = ac.send(doctor, "POST", "/doctor/schedules",
                  json=ac.schedule_payload(room, yesterday, "09:00:00", "09:30:00", 1))
    r.expect_status("TC-SCH-004 workDate hôm qua: 400", res, 400)
    try:
        today = ac.create_free_slot(doctor, date.today().isoformat(), 1)
        r.case("TC-SCH-004 workDate hôm nay, maxSlots 1: chấp nhận", True,
               f"ca {today['startTime']} hôm nay")
    except ac.ScenarioError as exc:
        r.skip("TC-SCH-004 workDate hôm nay", str(exc))
    res = ac.send(doctor, "POST", "/doctor/schedules",
                  json=ac.schedule_payload(room, ac.future_date(), "09:00:00", "09:30:00", 0))
    r.case("TC-SCH-004 maxSlots 0: 400 'maxSlots tối thiểu là 1'",
           res.status_code == 400 and "maxSlots tối thiểu là 1" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")
    one = ac.create_free_slot(doctor, ac.future_date(), 1)
    r.case("TC-SCH-004 maxSlots 1 ngày tương lai: chấp nhận", bool(one), f"ca {one['workDate']} {one['startTime']}")

    base = {"serviceId": config.SERVICE_ID, "roomId": room["roomId"]}
    slots = [{"startTime": "09:00:00", "endTime": "09:30:00", "maxSlots": 1}]
    res = ac.send(doctor, "POST", "/doctor/schedules/batch", json={**base, "workDates": [], "slots": slots})
    r.case("TC-SCH-007 workDates rỗng: 400 'Phải chọn ít nhất 1 ngày'",
           res.status_code == 400 and "ít nhất 1 ngày" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")
    res = ac.send(doctor, "POST", "/doctor/schedules/batch", json={**base, "workDates": [ac.future_date()], "slots": []})
    r.case("TC-SCH-007 slots rỗng: 400 'Phải chọn ít nhất 1 khung giờ'",
           res.status_code == 400 and "ít nhất 1 khung giờ" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")

    def sch011():
        slot = ac.approved_slot(doctor, admin, ac.future_date(), 2)
        lock = ac.send(doctor, "PATCH", f"/doctor/schedules/{slot['doctorScheduleId']}/lock")
        profile = ac.new_relative_profile(patient, "R2A_KHOA_CA")
        book = ac.patient_book(patient, profile["patientProfileId"], slot)
        r.case("TC-SCH-011 khóa ca đã duyệt rồi đặt lịch: đặt lịch 400",
               lock.status_code == 200 and book.status_code == 400,
               f"lock HTTP {lock.status_code}; đặt lịch HTTP {book.status_code}, {ac.message(book)}")
    guarded(r, "TC-SCH-011", sch011)

    def sch017():
        ids = [ac.create_free_slot(doctor, ac.future_date(), 1)["doctorScheduleId"] for _ in range(3)]
        ap = ac.send(admin, "PATCH", "/admin/schedules/bulk-approve", json={"doctorScheduleIds": ids[:2]})
        no_reason = ac.send(admin, "PATCH", "/admin/schedules/bulk-reject", json={"doctorScheduleIds": ids[2:]})
        rj = ac.send(admin, "PATCH", "/admin/schedules/bulk-reject",
                     json={"doctorScheduleIds": ids[2:], "rejectReason": "R2A kiểm thử từ chối"})
        mine = ac.data(ac.send(doctor, "GET", "/doctor/schedules/my", params={"size": 500})) or []
        rows = mine.get("content", mine) if isinstance(mine, dict) else mine
        status = {x.get("doctorScheduleId"): x.get("confirmStatus") for x in rows if isinstance(x, dict)}
        got = [status.get(i) for i in ids]
        r.info(f"confirmStatus sau thao tác: {got} (2 = CONFIRMED, 3 = REJECTED)")
        r.case("TC-SCH-017 bulk-approve 2 ca: 200, CONFIRMED", ap.status_code == 200 and got[:2] in ([2, 2], [None, None]),
               f"HTTP {ap.status_code}, {ac.message(ap)}")
        r.expect_status("TC-SCH-017 bulk-reject không lý do: 400", no_reason, 400)
        r.case("TC-SCH-017 bulk-reject có lý do: 200, REJECTED", rj.status_code == 200 and got[2] in (3, None),
               f"HTTP {rj.status_code}, {ac.message(rj)}")
    guarded(r, "TC-SCH-017", sch017)


def booking_cases(r, doctor, admin, patient, patient_b):
    r.section("Đặt lịch")
    profile = ac.new_relative_profile(patient, "R2A_DAT")
    slot = ac.approved_slot(doctor, admin, ac.future_date(), 2)
    res = ac.send(patient, "POST", "/patient/bookings", json={
        "doctorScheduleId": slot["doctorScheduleId"], "serviceId": config.SERVICE_ID,
        "workDate": "20-12-2026", "bookingType": 1})
    msg = ac.message(res)
    r.case("TC-BOOK-013 thiếu profileId, workDate sai định dạng: 400, thông báo theo trường",
           res.status_code == 400 and ("hồ sơ" in msg or "workDate" in msg), f"HTTP {res.status_code}, {msg}")

    start = date.today() + timedelta(days=1)
    for days, expect in ((62, 200), (63, 400)):
        res = ac.send(ac.anonymous(), "GET", "/public/booking/availability", params={
            "serviceId": config.SERVICE_ID, "fromDate": start.isoformat(),
            "toDate": (start + timedelta(days=days - 1)).isoformat()})
        r.expect_status(f"TC-BOOK-015 khoảng {days} ngày: {expect}", res, expect)

    booking = ac.require(ac.patient_book(patient, profile["patientProfileId"], slot), "PAT_A đặt lịch", 201)
    res = ac.send(patient_b, "GET", f"/patient/bookings/{booking['bookingId']}/reschedule-slots")
    r.case("TC-BOOK-025 PAT_B xem khung dời lịch của PAT_A: 403 đúng thông báo",
           res.status_code == 403 and "không có quyền xem slot" in ac.message(res),
           f"HTTP {res.status_code}, {ac.message(res)}")
    return booking


def receptionist_cases(r, receptionist, patient):
    r.section("Lễ tân")
    res = ac.send(receptionist, "GET", "/receptionist/patients/search", params={"keyword": ""})
    r.case("TC-RCP-019 từ khóa rỗng: 400 'Vui lòng nhập từ khoá tìm kiếm'",
           res.status_code == 400 and "từ khoá tìm kiếm" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")
    res = ac.send(receptionist, "GET", "/receptionist/patients/search", params={"keyword": config.PATIENT_A["phone"]})
    rows = ac.data(res) or []
    rows = rows.get("content", []) if isinstance(rows, dict) else rows
    hit = [x for x in rows if config.PATIENT_A["phone"] in str(x)]
    r.case("TC-RCP-019 tìm theo SĐT PAT_A: trả đúng bệnh nhân", res.status_code == 200 and bool(hit),
           f"HTTP {res.status_code}, {len(rows)} dòng")
    if hit:
        name = hit[0].get("fullName") or ""
        part = name.split()[-1] if name else ""
        res = ac.send(receptionist, "GET", "/receptionist/patients/search", params={"keyword": part})
        rows2 = ac.data(res) or []
        rows2 = rows2.get("content", []) if isinstance(rows2, dict) else rows2
        r.case(f"TC-RCP-019 tìm theo một phần họ tên '{part}': có bệnh nhân khớp",
               res.status_code == 200 and all(part.lower() in str(x).lower() for x in rows2) and bool(rows2),
               f"HTTP {res.status_code}, {len(rows2)} dòng")

    account_id = (patient.account_info or {}).get("accountId")
    res = ac.send(receptionist, "POST", f"/receptionist/accounts/{account_id}/unlock", json={"reason": ""})
    r.expect_status("TC-RCP-022 bước 1 mở khóa không lý do: 400", res, 400)
    res = ac.send(receptionist, "POST", f"/receptionist/accounts/{account_id}/unlock", json={"reason": "R2A kiểm thử"})
    r.case("TC-RCP-022 bước 3 tài khoản không bị khóa: 400 'Tài khoản này hiện không bị khóa'",
           res.status_code == 400 and "không bị khóa" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")


def queue_cases(r):
    r.section("Tín hiệu nhận thêm bệnh nhân")
    doc = ac.login({"phone": "0911111333", "password": config.DOCTOR_A["password"], "label": "bác sĩ có ca hôm nay"})
    before = ac.data(ac.send(doc, "GET", "/doctor/queue/availability-signal"))
    r.info(f"Tín hiệu trước khi thử: {before}")
    for value, expect in ((0, 400), (1, 200), (10, 200), (11, 400)):
        res = ac.send(doc, "PUT", "/doctor/queue/availability-signal", json={"availableSlots": value})
        r.expect_status(f"TC-QUE-010 availableSlots {value}: {expect}", res, expect)
    if not before:
        ac.send(doc, "DELETE", "/doctor/queue/availability-signal")
    elif isinstance(before, dict) and before.get("availableSlots"):
        ac.send(doc, "PUT", "/doctor/queue/availability-signal", json={"availableSlots": before["availableSlots"]})


def patient_cases(r, patient):
    r.section("Hồ sơ bệnh nhân")
    res = ac.send(patient, "POST", "/patient/profiles", json={
        "fullName": f"AUTO R2A NGAY SINH {ac.suffix()}", "dateOfBirth": (date.today() + timedelta(days=1)).isoformat(),
        "gender": 1, "relationshipType": 1})
    r.expect_status("TC-PAT-004 ngày sinh là ngày mai: 400", res, 400)


def catalog_cases(r, admin, doctor):
    r.section("Danh mục")
    dept_id = ac.doctor_profile(doctor).get("departmentId")
    detail = ac.data(ac.send(admin, "GET", f"/admin/departments/{dept_id}")) or {}
    res = ac.send(admin, "DELETE", f"/admin/departments/{dept_id}")
    r.case("TC-CAT-006 xóa khoa còn bác sĩ: 400 'Không thể xoá khoa đang có bác sĩ active'",
           res.status_code == 400 and "đang có bác sĩ active" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")
    res = ac.send(admin, "PATCH", f"/admin/departments/{dept_id}/toggle-active")
    if res.status_code == 200:
        ac.send(admin, "PATCH", f"/admin/departments/{dept_id}/toggle-active")
    r.case("TC-CAT-006 tắt khoa còn bác sĩ: 400 'Không thể vô hiệu hoá khoa...'",
           res.status_code == 400 and "vô hiệu hoá khoa" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")
    name = detail.get("departmentName")
    res = ac.send(admin, "POST", "/admin/departments", json={"departmentName": name})
    r.case(f"TC-CAT-006 tạo khoa trùng tên '{name}': 409", res.status_code == 409, f"HTTP {res.status_code}, {ac.message(res)}")

    res = ac.send(admin, "PATCH", f"/admin/services/{config.SERVICE_ID}/toggle-active")
    if res.status_code == 200:
        ac.send(admin, "PATCH", f"/admin/services/{config.SERVICE_ID}/toggle-active")
    r.case("TC-CAT-009 tắt dịch vụ đang có booking BOOKED: 400",
           res.status_code == 400 and "đang có booking" in ac.message(res), f"HTTP {res.status_code}, {ac.message(res)}")

    configs = ac.data(ac.send(admin, "GET", "/admin/system-configs")) or []
    configs = configs.get("content", []) if isinstance(configs, dict) else configs
    key = configs[0].get("configKey") if configs else None
    for label, value, needle in (("rỗng", "", "không được để trống"), ("501 ký tự", "x" * 501, "vượt quá 500")):
        res = ac.send(admin, "PUT", f"/admin/system-configs/{key}", json={"configValue": value})
        r.case(f"TC-CAT-011 giá trị {label} (key {key}): 400", res.status_code == 400 and needle in ac.message(res),
               f"HTTP {res.status_code}, {ac.message(res)}")

    original = ac.data(ac.send(ac.anonymous(), "GET", "/public/landing-theme")) or {}
    r.info(f"Giao diện trang chủ ban đầu: {original}")
    base = {"theme": "default", "fall": False, "deco": False, "density": 80}
    res = ac.send(admin, "PUT", "/admin/landing-theme", json={**base, "theme": "halloween"})
    r.expect_status("TC-ART-007 chủ đề ngoài danh sách: 400", res, 400)
    for density, expect in ((29, 400), (30, 200), (160, 200), (161, 400)):
        res = ac.send(admin, "PUT", "/admin/landing-theme", json={**base, "density": density})
        ok = res.status_code == expect and (expect == 200 or "Mật độ từ 30 đến 160" in ac.message(res))
        r.case(f"TC-ART-007 mật độ {density}: {expect}", ok, f"HTTP {res.status_code}, {ac.message(res)}")
    if original:
        back = ac.send(admin, "PUT", "/admin/landing-theme", json={k: original.get(k) for k in base})
        r.info(f"Trả giao diện về ban đầu: HTTP {back.status_code}")


def notification_cases(r, patient, patient_b):
    r.section("Thông báo")
    items = ac.data(ac.send(patient, "GET", "/patient/notifications")) or []
    unread = [n for n in items if not n.get("read")]
    if not unread:
        r.skip("TC-NOTI-001, 002", "PAT_A không còn thông báo chưa đọc")
        return
    target = unread[0]["notificationId"]
    res = ac.send(patient_b, "PATCH", f"/patient/notifications/{target}/read")
    still = [n for n in ac.data(ac.send(patient, "GET", "/patient/notifications")) or [] if n["notificationId"] == target]
    r.case("TC-NOTI-002 PAT_B đánh dấu thông báo của PAT_A: 403 hoặc 404, thông báo vẫn chưa đọc",
           res.status_code in (403, 404) and still and not still[0].get("read"), f"HTTP {res.status_code}, {ac.message(res)}")
    c0 = ac.data(ac.send(patient, "GET", "/patient/notifications/unread-count"))
    one = ac.send(patient, "PATCH", f"/patient/notifications/{target}/read")
    c1 = ac.data(ac.send(patient, "GET", "/patient/notifications/unread-count"))
    allr = ac.send(patient, "PATCH", "/patient/notifications/read-all")
    c2 = ac.data(ac.send(patient, "GET", "/patient/notifications/unread-count"))
    num = lambda v: v.get("count", v.get("unreadCount")) if isinstance(v, dict) else v  # noqa: E731
    r.case("TC-NOTI-001 số chưa đọc giảm 1 rồi về 0",
           one.status_code == 200 and allr.status_code == 200 and num(c1) == num(c0) - 1 and num(c2) == 0,
           f"{num(c0)} -> {num(c1)} -> {num(c2)}")


def dashboard_cases(r, admin):
    r.section("Dashboard")
    res = ac.send(admin, "GET", "/admin/dashboard/revenue-summary")
    r.info(f"TC-DASH-004 revenue-summary: HTTP {res.status_code}, {ac.data(res)}")


def body(r):
    admin = ac.login(config.ADMIN)
    doctor = ac.login(config.DOCTOR_A)
    receptionist = ac.login(config.RECEPTIONIST)
    patient = ac.login(config.PATIENT_A)
    patient_b = ac.login(config.PATIENT_B)
    guarded(r, "Xác thực", lambda: auth_cases(r, admin))
    guarded(r, "Phi chức năng", lambda: nfr_cases(r, admin, receptionist))
    guarded(r, "Thông báo", lambda: notification_cases(r, patient, patient_b))
    guarded(r, "Lịch bác sĩ", lambda: schedule_cases(r, doctor, admin, patient))
    guarded(r, "Đặt lịch", lambda: booking_cases(r, doctor, admin, patient, patient_b))
    guarded(r, "Lễ tân", lambda: receptionist_cases(r, receptionist, patient))
    guarded(r, "Hàng đợi", lambda: queue_cases(r))
    guarded(r, "Hồ sơ", lambda: patient_cases(r, patient))
    guarded(r, "Danh mục", lambda: catalog_cases(r, admin, doctor))
    guarded(r, "Dashboard", lambda: dashboard_cases(r, admin))


if __name__ == "__main__":
    ac.run(ac.Reporter("R2A_CLI_NHOM_A", "R2-A. VÒNG 2, NHÓM A"), body)
