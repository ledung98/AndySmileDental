"""Tạo lịch làm việc ĐÃ DUYỆT cho bác sĩ để bệnh nhân thử luồng đặt lịch /booking.

Cách chạy từ thư mục gốc workspace:
    python .\\automation-test\\nghiep_vu\\seed_approved_doctor_schedules.py --dry-run     # chỉ in kế hoạch, không ghi gì
    python .\\automation-test\\nghiep_vu\\seed_approved_doctor_schedules.py               # bác sĩ A và B, 14 ngày tới
    python .\\automation-test\\nghiep_vu\\seed_approved_doctor_schedules.py --days 30 --all-doctors

Tham số:
    --days N         số ngày tính từ ngày mai (mặc định 14), bỏ Chủ nhật
    --all-doctors    lấy mọi bác sĩ đang hoạt động từ Admin, đăng nhập bằng mật khẩu mặc định Doctor@123;
                     bác sĩ nào đã đổi mật khẩu thì bỏ qua và báo lại
    --max-slots N    số bệnh nhân tối đa mỗi khung (mặc định 3)
    --dry-run        chỉ in kế hoạch

Precondition: Backend IntelliJ chạy tại localhost:8080; tài khoản seed Admin 0900000001,
bác sĩ A 0911111333, bác sĩ B 0900000003.

Luồng đi đúng nghiệp vụ: bác sĩ tạo lịch qua POST /doctor/schedules/batch, Admin duyệt qua
PATCH /admin/schedules/bulk-approve. Mỗi slot gắn một dịch vụ, nên script xoay vòng các dịch vụ
đang mở của khoa bác sĩ theo ngày (ngày 1 dịch vụ thứ nhất, ngày 2 dịch vụ thứ hai...) để dịch vụ nào
cũng có ngày đặt được. Khung trùng giờ với lịch đã có thì Backend bỏ qua; lịch cũ chưa duyệt trong
khoảng ngày cũng được duyệt luôn.

Dữ liệu tạo ra: các slot 30 phút 08:00-11:30 và 13:30-17:00, đã duyệt (confirm_status = 2).
"""

import argparse
import sys
from datetime import date, timedelta

import requests

import prepare_queue_bookings as prepare


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = "http://localhost:8080/api"
TIMEOUT = 30

DEFAULT_DOCTORS = [
    ("0911111333", "Doctor@123"),  # bác sĩ A
    ("0900000003", "Doctor@123"),  # bác sĩ B
]
DOCTOR_STAFF_TYPE = 1
DEFAULT_DOCTOR_PASSWORD = "Doctor@123"


class ScenarioError(RuntimeError):
    """Bước chuẩn bị dữ liệu không thành công."""


def message(response):
    """Lấy message dễ đọc từ ApiResponse."""
    try:
        return response.json().get("message") or str(response.json())[:300]
    except (ValueError, AttributeError):
        return response.text[:300]


def require(response, label, statuses=(200,)):
    """Kiểm tra HTTP status và trả phần data."""
    if response.status_code not in statuses:
        raise ScenarioError(f"{label}: HTTP {response.status_code}, {message(response)}")
    return response.json().get("data")


def time_slots():
    """Các khung 30 phút buổi sáng 08:00-11:30 và buổi chiều 13:30-17:00."""
    result = []
    for start_min, end_min in ((8 * 60, 11 * 60 + 30), (13 * 60 + 30, 17 * 60)):
        m = start_min
        while m + 30 <= end_min:
            result.append((f"{m // 60:02d}:{m % 60:02d}:00", f"{(m + 30) // 60:02d}:{(m + 30) % 60:02d}:00"))
            m += 30
    return result


def work_dates(days):
    """Các ngày từ ngày mai, bỏ Chủ nhật."""
    start = date.today() + timedelta(days=1)
    return [d for d in (start + timedelta(days=i) for i in range(days)) if d.weekday() != 6]


def doctor_accounts(admin, all_doctors):
    """Danh sách (số điện thoại, mật khẩu) bác sĩ cần tạo lịch."""
    if not all_doctors:
        return DEFAULT_DOCTORS
    page = require(admin.get(f"{BASE_API}/admin/staffs", params={
        "staffType": DOCTOR_STAFF_TYPE, "isActive": "true", "size": 100}, timeout=TIMEOUT),
        "Lấy danh sách bác sĩ")
    return [(s["phoneNumber"], DEFAULT_DOCTOR_PASSWORD)
            for s in page.get("content", []) if s.get("phoneNumber")]


def department_services(department_id):
    """Dịch vụ đang mở của khoa, lấy từ API công khai mà bệnh nhân dùng ở bước 1."""
    items = require(requests.get(f"{BASE_API}/public/booking/services", timeout=TIMEOUT),
                    "Lấy danh sách dịch vụ") or []
    return [s for s in items if s.get("departmentId") == department_id and s.get("active", True)]


def seed_doctor(doctor, admin, dates, max_slots, dry_run):
    """Tạo lịch theo ngày cho một bác sĩ, trả danh sách ID slot cần duyệt."""
    profile = require(doctor.get(f"{BASE_API}/doctor/profile", timeout=TIMEOUT), "Lấy hồ sơ bác sĩ")
    services = department_services(profile.get("departmentId"))
    if not services:
        print(f"  [SKIP] Khoa {profile.get('departmentName')} chưa có dịch vụ đang mở")
        return []
    room = prepare.find_room_for_doctor(doctor)
    slots = [{"startTime": s, "endTime": e, "maxSlots": max_slots} for s, e in time_slots()]

    # Gom ngày theo dịch vụ: ngày thứ i dùng dịch vụ thứ i % số dịch vụ
    plan = {}
    for i, d in enumerate(dates):
        svc = services[i % len(services)]
        plan.setdefault(svc["serviceId"], (svc, []))[1].append(d)

    created_ids = []
    for svc, svc_dates in plan.values():
        label = f"{svc['serviceName']} (id {svc['serviceId']})"
        print(f"  - {label}, {room['roomName']}: "
              f"{', '.join(d.strftime('%d/%m') for d in svc_dates)}, {len(slots)} khung mỗi ngày")
        if dry_run:
            continue
        result = require(doctor.post(f"{BASE_API}/doctor/schedules/batch", json={
            "serviceId": svc["serviceId"],
            "roomId": room["roomId"],
            "workDates": [d.isoformat() for d in svc_dates],
            "slots": slots,
        }, timeout=TIMEOUT), f"Tạo lịch {label}")
        created = result.get("created") or []
        skipped = result.get("skipped") or []
        created_ids += [s["doctorScheduleId"] for s in created]
        print(f"    tạo {len(created)} slot, bỏ qua {len(skipped)} slot trùng giờ")

    if dry_run:
        return []

    # Lịch đã có sẵn trong khoảng ngày nhưng chưa duyệt cũng đưa vào danh sách duyệt
    months = {(d.year, d.month) for d in dates}
    pending_old = []
    for year, month in months:
        items = require(doctor.get(f"{BASE_API}/doctor/schedules/my",
                                   params={"year": year, "month": month}, timeout=TIMEOUT),
                        f"Lấy lịch tháng {month}/{year}") or []
        pending_old += [s["doctorScheduleId"] for s in items
                        if s.get("confirmStatus") in (0, 1) and s.get("active")
                        and dates[0] <= date.fromisoformat(s["workDate"]) <= dates[-1]
                        and s["doctorScheduleId"] not in created_ids]
    if pending_old:
        print(f"    thêm {len(pending_old)} slot cũ chưa duyệt trong khoảng ngày")
    return created_ids + pending_old


def approve(admin, ids):
    """Admin duyệt hàng loạt, chia nhóm 100 ID mỗi lần."""
    ok = fail = 0
    for i in range(0, len(ids), 100):
        data = require(admin.patch(f"{BASE_API}/admin/schedules/bulk-approve",
                                   json={"doctorScheduleIds": ids[i:i + 100]}, timeout=TIMEOUT),
                       "Admin duyệt hàng loạt")
        ok += data.get("successCount", 0)
        fail += data.get("failCount", 0)
        for item in data.get("failedItems") or []:
            print(f"    [WARN] không duyệt được {item.get('doctorScheduleId')}: {item.get('reason')}")
    return ok, fail


def main():
    """Tạo và duyệt lịch cho các bác sĩ, in tổng kết."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=14)
    parser.add_argument("--max-slots", type=int, default=3)
    parser.add_argument("--all-doctors", action="store_true")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    dates = work_dates(args.days)
    print(f"\nTẠO LỊCH BÁC SĨ ĐÃ DUYỆT: {dates[0]} đến {dates[-1]}, bỏ Chủ nhật"
          f"{' (CHỈ XEM TRƯỚC)' if args.dry_run else ''}\n")
    admin = prepare.login(prepare.ADMIN_PHONE, prepare.ADMIN_PASSWORD, "Admin")

    total_ok = total_fail = 0
    skipped_doctors = []
    for phone, password in doctor_accounts(admin, args.all_doctors):
        try:
            doctor = prepare.login(phone, password, f"bác sĩ {phone}")
        except prepare.ScenarioError as exc:
            skipped_doctors.append(phone)
            print(f"  [SKIP] {exc}")
            continue
        try:
            ids = seed_doctor(doctor, admin, dates, args.max_slots, args.dry_run)
        except (ScenarioError, prepare.ScenarioError) as exc:
            skipped_doctors.append(phone)
            print(f"  [SKIP] bác sĩ {phone}: {exc}")
            continue
        if ids:
            ok, fail = approve(admin, ids)
            total_ok += ok
            total_fail += fail
            print(f"    Admin duyệt {ok} slot, lỗi {fail}")
        print()

    if args.dry_run:
        print("Chế độ xem trước: chưa ghi dữ liệu nào.")
        return 0
    print(f"Tổng: duyệt {total_ok} slot, lỗi {total_fail}")
    if skipped_doctors:
        print(f"Bác sĩ bị bỏ qua: {', '.join(skipped_doctors)}")
    print("\nSQL SELECT READ-ONLY:\n")
    print("SELECT s.full_name, ds.work_date, COUNT(*) AS so_slot FROM doctor_schedule ds "
          "JOIN staff s ON s.staff_id = ds.doctor_staff_id "
          f"WHERE ds.work_date BETWEEN '{dates[0]}' AND '{dates[-1]}' AND ds.confirm_status = 2 "
          "GROUP BY s.full_name, ds.work_date ORDER BY s.full_name, ds.work_date;")
    return 0 if total_fail == 0 else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ScenarioError, prepare.ScenarioError, requests.RequestException, KeyError) as exc:
        print(f"\n[FAIL] {exc}")
        sys.exit(1)
