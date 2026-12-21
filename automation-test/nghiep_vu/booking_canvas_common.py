"""Hàm dùng chung cho các script kiểm thử luồng đặt lịch theo canvas (C1, idempotency, availability, tranh chỗ).

Không chạy trực tiếp file này.
"""

import sys
import time
from datetime import date, timedelta

import requests

import prepare_queue_bookings as prepare


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

BASE_API = "http://localhost:8080/api"
TIMEOUT = 30
PATIENT_PHONE = "0901111002"


class ScenarioError(RuntimeError):
    """Bước chuẩn bị dữ liệu không thành công."""


def message(response):
    """Lấy message dễ đọc từ ApiResponse."""
    try:
        return response.json().get("message") or str(response.json())[:300]
    except (ValueError, AttributeError):
        return response.text[:300]


def call(fn, *args, **kwargs):
    """Gọi HTTP; gặp 429 (giới hạn 100 lệnh mỗi phút mỗi IP) thì chờ 61 giây rồi gọi lại một lần."""
    response = fn(*args, timeout=TIMEOUT, **kwargs)
    if response.status_code == 429:
        print("  [WAIT] Chạm giới hạn 100 lệnh mỗi phút, chờ 61 giây...")
        time.sleep(61)
        response = fn(*args, timeout=TIMEOUT, **kwargs)
    return response


def require(response, label, statuses=(200,)):
    """Kiểm tra HTTP status của bước chuẩn bị và trả phần data."""
    if response.status_code not in statuses:
        raise ScenarioError(f"{label}: HTTP {response.status_code}, {message(response)}")
    return response.json().get("data")


def check(results, label, ok, detail=""):
    """Ghi lại một testcase."""
    results.append(ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {label}{': ' + detail if detail else ''}")


def find_free_sunday():
    """Chủ nhật gần nhất sau hôm nay: dữ liệu seed lịch 2 tháng bỏ Chủ nhật nên ít trùng giờ."""
    d = date.today() + timedelta(days=1)
    while d.weekday() != 6:
        d += timedelta(days=1)
    return d


def create_approved_slot(doctor, admin, work_date, service_id, max_slots, label):
    """Bác sĩ tạo slot 30 phút còn trống giờ (thử 07:00 đến 21:30), Admin duyệt."""
    room = prepare.find_room_for_doctor(doctor)
    for hour in range(7, 22):
        for minute in (0, 30):
            start = f"{hour:02d}:{minute:02d}:00"
            end_h, end_m = (hour, 30) if minute == 0 else (hour + 1, 0)
            response = call(doctor.post, f"{BASE_API}/doctor/schedules", json={
                "serviceId": service_id,
                "roomId": room["roomId"],
                "workDate": work_date.isoformat(),
                "startTime": start,
                "endTime": f"{end_h:02d}:{end_m:02d}:00",
                "maxSlots": max_slots,
            })
            if response.status_code == 200:
                slot = response.json()["data"]
                require(call(admin.patch, f"{BASE_API}/admin/schedules/{slot['doctorScheduleId']}/approve"),
                        f"Admin duyệt slot {label}")
                print(f"[OK] Slot {label}: {work_date} {start[:5]}, maxSlots={max_slots}, "
                      f"service={service_id}, id={slot['doctorScheduleId']}")
                return slot
            if response.status_code != 409:
                raise ScenarioError(f"Tạo slot {label}: HTTP {response.status_code}, {message(response)}")
    raise ScenarioError(f"Không còn khung trống để tạo slot {label} ngày {work_date}")


def ensure_profiles(patient, prefix, count):
    """Dùng lại hồ sơ người thân có tên bắt đầu bằng prefix, thiếu thì tạo thêm (tránh phình dữ liệu mỗi lần chạy)."""
    profiles = require(call(patient.get, f"{BASE_API}/patient/profiles"), "Lấy hồ sơ") or []
    mine = sorted([p for p in profiles if not p.get("deleted") and p["fullName"].startswith(prefix)],
                  key=lambda p: p["fullName"])
    for i in range(len(mine), count):
        created = require(call(patient.post, f"{BASE_API}/patient/profiles", json={
            "fullName": f"{prefix}{i + 1:02d}",
            "dateOfBirth": "2015-01-01",
            "gender": i % 2,
            "relationshipType": 4,  # Khác
        }), f"Tạo hồ sơ {prefix}{i + 1:02d}", statuses=(200, 201))
        mine.append(created)
    print(f"[INFO] Dùng {count} hồ sơ {prefix}xx")
    return mine[:count]


def cancel_patient_booking(patient, booking_id, reason):
    """Bệnh nhân huỷ lịch để trả chỗ và mở khoá hồ sơ cho lần chạy sau."""
    r = call(patient.patch, f"{BASE_API}/patient/bookings/{booking_id}/cancel", json={"cancelReason": reason})
    print(f"  [INFO] Huỷ booking {booking_id}: HTTP {r.status_code} ({message(r)})")
