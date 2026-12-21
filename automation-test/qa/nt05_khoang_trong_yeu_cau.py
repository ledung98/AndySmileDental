"""NT-05. Kiểm các yêu cầu thay đổi chưa cài đặt và nghi vấn PD-01 trên Backend đang chạy.

Testcase QA-02:
- TC-RCP-009 (CR-01, BR-08): check-in sớm hơn 30 phút trước giờ hẹn vẫn được nhận.
  Quyết định nghiệp vụ của người dùng ngày 20/12/2026: khách đến sớm là tốt, không chặn (DEF-05 Rejected).
- TC-BOOK-020 (CR-10, BR-06): bệnh nhân hủy lịch khi còn dưới 2 giờ phải bị chặn.
- TC-VNP-006 (CR-08, PD-01): thu ngân tạo mã VNPay mới khi còn giao dịch PENDING.

Kỳ vọng trong script là kỳ vọng của đặc tả, riêng CR-01 theo quyết định ngày 20/12/2026.
Đọc code cho thấy CR-10 chưa cài đặt, nên ca đó dự kiến FAIL. FAIL ở đây là kết quả kiểm thử, không phải lỗi của script.
Mốc thời gian được đo bằng giờ máy chạy script, Backend chạy cùng máy nên dùng chung giờ.

Precondition: Backend đang chạy ở localhost, seed có đủ tài khoản trong config.py, còn ít nhất 4 giờ
trước 23:30 để mở được ca hôm nay (nếu không thì SKIP).
Dữ liệu tạo ra: ca khám hôm nay của bác sĩ A, hồ sơ người thân của bệnh nhân A, booking, hóa đơn PENDING
có giao dịch VNPay đang chờ (hóa đơn này sẽ bị chặn thu tiền mặt cho tới khi giao dịch hết hạn).

Cách chạy: python .\\automation-test\\qa\\nt05_khoang_trong_yeu_cau.py
"""

import os
import sys
from datetime import date, datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402


def slot_today(doctor, admin, minutes_from_now, length=20):
    """Mở và duyệt ca hôm nay bắt đầu sau khoảng phút cho trước, thử lùi 5 phút nếu trùng ca."""
    rooms = ac.find_rooms(doctor)
    base = datetime.now().replace(second=0, microsecond=0)
    for shift in range(0, 60, 5):
        start = base + timedelta(minutes=minutes_from_now + shift)
        end = start + timedelta(minutes=length)
        if end.date() != date.today() or end.hour >= 23 and end.minute > 30:
            return None
        for room in rooms:
            response = ac.send(doctor, "POST", "/doctor/schedules", json=ac.schedule_payload(
                room, date.today().isoformat(), start.strftime("%H:%M:00"), end.strftime("%H:%M:00"), 2))
            if response.status_code == 200:
                slot = ac.data(response)
                return ac.approve_slot(admin, slot["doctorScheduleId"]), start
            if response.status_code != 409:
                raise ac.ScenarioError(f"Tạo ca hôm nay: HTTP {response.status_code}, {ac.message(response)}")
    return None


def book_today(doctor, admin, patient, minutes_from_now, label):
    """Bệnh nhân A đặt lịch vào ca hôm nay bằng hồ sơ người thân mới. Trả booking và giờ bắt đầu."""
    made = slot_today(doctor, admin, minutes_from_now)
    if not made:
        return None, None
    slot, start = made
    profile = ac.new_relative_profile(patient, label)
    booking = ac.require(ac.patient_book(patient, profile["patientProfileId"], slot), f"Đặt lịch {label}", 201)
    return booking, start


def minutes_until(start):
    """Số phút từ bây giờ đến giờ bắt đầu ca."""
    return round((start - datetime.now()).total_seconds() / 60, 1)


def check_cr01(r, doctor, admin, patient, receptionist):
    """TC-RCP-009: check-in sớm."""
    r.section("TC-RCP-009 (CR-01) check-in sớm hơn 30 phút")
    booking, start = book_today(doctor, admin, patient, 75, "CR01 som")
    if not booking:
        r.skip("TC-RCP-009 check-in sớm hơn 30 phút được nhận", "Không còn khung hôm nay")
    else:
        early = minutes_until(start)
        response = ac.check_in(receptionist, booking["bookingId"])
        r.info(f"Check-in sớm {early} phút: HTTP {response.status_code}, {ac.message(response)}")
        # Quyết định 20/12/2026: không chặn khách đến sớm
        r.case(f"TC-RCP-009 check-in sớm {early} phút (trên 30) được nhận", response.status_code == 200,
               f"HTTP {response.status_code}")

    booking, start = book_today(doctor, admin, patient, 15, "CR01 dung gio")
    if not booking:
        r.skip("TC-RCP-009 check-in trong vòng 30 phút được chấp nhận", "Không còn khung hôm nay")
        return
    early = minutes_until(start)
    response = ac.check_in(receptionist, booking["bookingId"])
    r.case(f"TC-RCP-009 check-in sớm {early} phút (không quá 30) được chấp nhận", response.status_code == 200,
           f"HTTP {response.status_code}, {ac.message(response)}")


def check_cr10(r, doctor, admin, patient):
    """TC-BOOK-020: hủy sát giờ."""
    r.section("TC-BOOK-020 (CR-10) hủy lịch khi còn dưới 2 giờ")
    booking, start = book_today(doctor, admin, patient, 60, "CR10 sat gio")
    if not booking:
        r.skip("TC-BOOK-020 hủy khi còn dưới 2 giờ bị chặn", "Không còn khung hôm nay")
    else:
        left = minutes_until(start)
        response = ac.send(patient, "PATCH", f"/patient/bookings/{booking['bookingId']}/cancel",
                           json={"cancelReason": "AUTO CR-10 sat gio"})
        r.info(f"Hủy khi còn {left} phút: HTTP {response.status_code}, {ac.message(response)}")
        r.case(f"TC-BOOK-020 hủy khi còn {left} phút (dưới 120) bị chặn", response.status_code in (400, 409),
               f"HTTP {response.status_code}")

    booking, start = book_today(doctor, admin, patient, 150, "CR10 du gio")
    if not booking:
        r.skip("TC-BOOK-020 hủy khi còn trên 2 giờ được chấp nhận", "Không còn khung hôm nay")
        return
    left = minutes_until(start)
    response = ac.send(patient, "PATCH", f"/patient/bookings/{booking['bookingId']}/cancel",
                       json={"cancelReason": "AUTO CR-10 du gio"})
    r.case(f"TC-BOOK-020 hủy khi còn {left} phút (từ 120 trở lên) được chấp nhận", response.status_code == 200,
           f"HTTP {response.status_code}, {ac.message(response)}")


def check_pd01(r, doctor, admin, receptionist):
    """TC-VNP-006: tạo mã VNPay mới khi còn giao dịch PENDING."""
    r.section("TC-VNP-006 (PD-01) tạo mã VNPay mới khi còn giao dịch chờ")
    booking, _ = ac.in_progress_walkin(doctor, admin, receptionist, "PD01")
    ac.add_valid_clinical_record(doctor, booking["bookingId"])
    invoice, _ = ac.charge_invoice(doctor, booking["bookingId"], finish_visit=True)
    invoice_id = invoice["invoiceId"]
    path = f"/admin/cashier/payments/vnpay/invoices/{invoice_id}"

    first = ac.send(receptionist, "POST", path, json={"channel": "LINK", "renew": False})
    if first.status_code != 200:
        r.skip("TC-VNP-006 tạo mã mới khi còn PENDING", f"Không tạo được giao dịch VNPay đầu tiên: "
               f"HTTP {first.status_code}, {ac.message(first)}. Kiểm cấu hình VNPay local.")
        return
    ref1 = (ac.data(first) or {}).get("requestReference")
    r.info(f"Hóa đơn {invoice_id}, giao dịch đầu {ref1}")

    again = ac.send(receptionist, "POST", path, json={"channel": "LINK", "renew": False})
    r.case("TC-VNP-007 gọi lại không renew trả cùng giao dịch",
           again.status_code == 200 and (ac.data(again) or {}).get("requestReference") == ref1,
           f"HTTP {again.status_code}")

    renew = ac.send(receptionist, "POST", path, json={"channel": "APP_QR", "renew": True})
    ref2 = (ac.data(renew) or {}).get("requestReference")
    r.info(f"Renew: HTTP {renew.status_code}, {ac.message(renew)}")
    r.case("TC-VNP-006 renew khi còn PENDING tạo được mã mới",
           renew.status_code == 200 and ref2 and ref2 != ref1, f"HTTP {renew.status_code}")
    r.info("Kiểm tiếp bằng SELECT chỉ đọc: SELECT request_reference, status FROM payment_transaction "
           f"WHERE invoice_id = '{invoice_id}' ORDER BY created_at")


def body(r):
    """Kịch bản NT-05."""
    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)
    patient = ac.login(config.PATIENT_A)
    check_cr01(r, doctor, admin, patient, receptionist)
    check_cr10(r, doctor, admin, patient)
    check_pd01(r, doctor, admin, receptionist)


if __name__ == "__main__":
    ac.run(ac.Reporter("NT05_KHOANG_TRONG", "NT-05. YÊU CẦU CHƯA CÀI ĐẶT VÀ PD-01"), body)
