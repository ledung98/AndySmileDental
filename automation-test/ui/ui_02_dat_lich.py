"""UI 02. Bệnh nhân đặt lịch qua 4 bước trên giao diện /booking.

Mục đích: bệnh nhân chọn dịch vụ, ngày và bác sĩ, khung giờ, hồ sơ rồi xác nhận; giao diện báo thành công
và API ghi nhận đúng booking BOOKED cho đúng hồ sơ.

Precondition: Frontend và Backend đang chạy, Chrome và chromedriver khớp phiên bản.
Chuẩn bị qua API: bác sĩ A mở một ca ở ngày tương lai, Admin duyệt, bệnh nhân A có một hồ sơ người thân mới.
Dữ liệu tạo ra: một ca, một hồ sơ người thân, một booking (bị hủy qua API ở cuối script).
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402
import ui_common as ui  # noqa: E402


def find_my_booking(patient, profile_id, schedule_id):
    """Tìm booking vừa đặt qua giao diện bằng API của bệnh nhân."""
    page = ac.require(ac.send(patient, "GET", "/patient/bookings", params={"size": 50}), "Lịch hẹn của tôi") or {}
    for item in page.get("content") or []:
        if item.get("patientProfileId") == profile_id and item.get("doctorScheduleId") == schedule_id:
            return item
    return None


def body(r):
    """Đặt lịch qua giao diện rồi đối chiếu bằng API."""
    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    patient = ac.login(config.PATIENT_A)
    doctor_name = ac.doctor_profile(doctor).get("fullName")
    services = ac.require(ac.send(patient, "GET", "/patient/booking/services"), "Danh sách dịch vụ") or []
    service_name = next((s["serviceName"] for s in services if s.get("serviceId") == config.SERVICE_ID), None)
    if not service_name:
        raise ac.ScenarioError(f"Dịch vụ {config.SERVICE_ID} không hiển thị cho bệnh nhân")
    slot = ac.approved_slot(doctor, admin, ac.future_date(), max_slots=1)
    profile = ac.new_relative_profile(patient, "UI_DAT_LICH")
    start = str(slot["startTime"])[:5]
    r.info(f"Dịch vụ: {service_name}; bác sĩ: {doctor_name}; ngày {slot['workDate']} {start}; "
           f"hồ sơ: {profile['fullName']}")

    driver = ui.new_driver()
    booking = None
    try:
        r.section("Đăng nhập và mở trang đặt lịch")
        r.case("Bệnh nhân đăng nhập", ui.login(driver, config.PATIENT_A["phone"], config.PATIENT_A["password"]))
        driver.get(config.FE_URL + "/booking")
        r.case("Trang đặt lịch hiển thị bước chọn dịch vụ", ui.text_visible(driver, "Chọn dịch vụ"))

        r.section("Bước 1: chọn dịch vụ")
        ui.type_into(driver, "Tìm dịch vụ theo tên", service_name)
        ui.pause()
        ui.click_button(driver, service_name)
        r.case("Chuyển sang bước chọn bác sĩ và ngày", ui.text_visible(driver, "Chọn bác sĩ và ngày khám"))

        r.section("Bước 2: chọn ngày và bác sĩ")
        date_input = ui.wait_for(driver, "//input[@type='date']")
        ui.set_react_value(driver, date_input, slot["workDate"])
        ui.pause(1.5)
        ui.click_button(driver, doctor_name)
        r.case("Chuyển sang bước chọn khung giờ", ui.text_visible(driver, "Chọn khung giờ"))

        r.section("Bước 3: chọn khung giờ")
        ui.pause(1.5)
        ui.click_button(driver, start)
        r.case("Chuyển sang bước xác nhận", ui.text_visible(driver, "Xác nhận đặt lịch"))

        r.section("Bước 4: chọn hồ sơ và xác nhận")
        ui.click_button(driver, profile["fullName"])
        ui.click_button(driver, "Xác nhận đặt lịch")
        r.case("Giao diện báo đặt lịch thành công", ui.text_visible(driver, "Đặt lịch thành công", 20))

        r.section("Đối chiếu bằng API")
        booking = find_my_booking(patient, profile["patientProfileId"], slot["doctorScheduleId"])
        r.case("API có booking của đúng hồ sơ và đúng ca", booking is not None)
        if booking:
            r.info(f"bookingCode={booking.get('bookingCode')}, bookingId={booking.get('bookingId')}")
            r.expect_equal("Trạng thái booking là BOOKED", booking.get("bookingStatus"), config.BOOKING_STATUS["BOOKED"])
    finally:
        driver.quit()
        if booking:
            ac.send(patient, "PATCH", f"/patient/bookings/{booking['bookingId']}/cancel",
                    json={"cancelReason": "Dọn dữ liệu kiểm thử giao diện"})


if __name__ == "__main__":
    ac.run(ac.Reporter("ui_02_dat_lich", "UI 02. ĐẶT LỊCH TRÊN GIAO DIỆN"), body)
