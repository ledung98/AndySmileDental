"""UI 03. Lễ tân check-in và thu tiền mặt trên giao diện.

Mục đích: trên màn hình lễ tân, tìm ca theo mã lịch hẹn và bấm "Xác nhận đã đến";
sau khi bác sĩ chốt hóa đơn, mở tab Thanh toán, chọn Tiền mặt và xác nhận đã nhận tiền.
Mỗi thao tác giao diện được đối chiếu lại bằng API.

Precondition: Frontend và Backend đang chạy, Chrome và chromedriver khớp phiên bản.
Chuẩn bị qua API: ca hôm nay của bác sĩ A đã duyệt, bệnh nhân A đặt lịch bằng hồ sơ người thân mới.
Phần khám của bác sĩ (tiếp nhận, phiếu khám, hóa đơn 150.000 đồng) chạy qua API giữa hai bước giao diện.
Dữ liệu tạo ra: một ca, một hồ sơ người thân, một booking hoàn chỉnh và một hóa đơn đã thu.
"""

import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402
import ui_common as ui  # noqa: E402


def body(r):
    """Check-in và thu tiền qua giao diện lễ tân."""
    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    patient = ac.login(config.PATIENT_A)
    slot = ac.approved_slot(doctor, admin, date.today().isoformat(), max_slots=1)
    profile = ac.new_relative_profile(patient, "UI_CHECKIN")
    booking = ac.require(ac.patient_book(patient, profile["patientProfileId"], slot), "Đặt lịch", 201)
    code, booking_id = booking["bookingCode"], booking["bookingId"]
    r.info(f"Booking {code} | {booking_id} | {slot['startTime']}-{slot['endTime']}")

    driver = ui.new_driver()
    try:
        r.section("Check-in trên giao diện")
        r.case("Lễ tân đăng nhập", ui.login(driver, config.RECEPTIONIST["phone"], config.RECEPTIONIST["password"]))
        driver.get(config.FE_URL + "/receptionist/checkin?tab=arrivals")
        ui.type_into(driver, "Tên bệnh nhân hoặc mã ca khám", code)
        r.case("Tìm thấy ca theo mã lịch hẹn", ui.text_visible(driver, code))
        ui.click_button(driver, "Xác nhận đã đến")
        ui.pause(2)
        status = ac.require(ac.send(admin, "GET", f"/admin/bookings/{booking_id}"), "Đọc booking").get("bookingStatus")
        r.expect_equal("API ghi nhận CHECKED_IN sau khi bấm nút", status, config.BOOKING_STATUS["CHECKED_IN"])

        r.section("Bác sĩ khám và chốt hóa đơn (qua API)")
        ac.accept_booking(doctor, booking_id)
        ac.add_valid_clinical_record(doctor, booking_id)
        invoice, _ = ac.charge_invoice(doctor, booking_id, amount=150000)
        r.info(f"invoiceId={invoice['invoiceId']}")

        r.section("Thu tiền mặt trên giao diện")
        driver.get(config.FE_URL + "/receptionist/checkin?tab=payments")
        ui.type_into(driver, "Tên bệnh nhân hoặc mã lịch hẹn", code)
        r.case("Hóa đơn xuất hiện trong danh sách chờ thu", ui.text_visible(driver, code))
        ui.click_button(driver, "Thu tiền")
        r.case("Mở hộp thoại xác nhận thu tiền", ui.text_visible(driver, "Xác nhận thu tiền"))
        ui.click_button(driver, "Tiền mặt")
        ui.click_button(driver, "Xác nhận đã nhận tiền")
        r.case("Giao diện báo thu tiền thành công", ui.text_visible(driver, "Thu tiền thành công", 20))

        paid = ac.require(ac.send(admin, "GET", f"/admin/cashier/invoices/booking/{booking_id}"), "Đọc hóa đơn")
        r.expect_equal("API ghi nhận hóa đơn PAID", paid.get("status"), config.INVOICE_STATUS["PAID"])
        r.expect_equal("Phương thức là OFFLINE", paid.get("paymentMethod"), config.PAYMENT_METHOD["OFFLINE"])
        final = ac.doctor_booking(doctor, booking_id)
        r.expect_equal("Booking chuyển DONE", final.get("bookingStatus"), config.BOOKING_STATUS["DONE"])
    finally:
        driver.quit()


if __name__ == "__main__":
    ac.run(ac.Reporter("ui_03_checkin_thu_tien", "UI 03. CHECK-IN VÀ THU TIỀN TRÊN GIAO DIỆN"), body)
