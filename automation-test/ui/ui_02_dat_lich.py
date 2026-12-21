"""UI 02. Bệnh nhân đặt lịch qua 4 bước trên giao diện /booking.

Mục đích: bệnh nhân chọn dịch vụ, ngày và bác sĩ, khung giờ, hồ sơ rồi xác nhận; giao diện báo thành công
và API ghi nhận đúng booking BOOKED cho đúng hồ sơ.

Precondition: Frontend và Backend đang chạy, Chrome và chromedriver khớp phiên bản.
Chuẩn bị qua API: bác sĩ A mở một ca trong 2 đến 12 ngày tới, Admin duyệt, bệnh nhân A có một hồ sơ người thân mới.
Dữ liệu tạo ra: một ca, một hồ sơ người thân, một booking (bị hủy qua API ở cuối script).

Sửa 20/12/2026 (NT-07): giao diện mới chọn ngày bằng nút trong nhóm "Chọn ngày khám" thay cho input date,
tiêu đề bước 2 và 3 đổi chữ, hồ sơ có thể bị ẩn sau nút "Xem thêm". Kịch bản và kỳ vọng nghiệp vụ giữ nguyên.
"""

import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402
import ui_common as ui  # noqa: E402
from selenium.webdriver.common.by import By  # noqa: E402


# Tên thứ trong aria-label của nút ngày, theo bookingFlowDates.ts (DOW_LONG, chỉ số theo getDay của JavaScript)
DOW_LONG = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"]


def day_label(iso):
    """Chuỗi đầu aria-label của nút ngày trên bộ chọn ngày, ví dụ "Thứ Tư 23/12/2026"."""
    d = date.fromisoformat(iso)
    return f"{DOW_LONG[(d.weekday() + 1) % 7]} {d.day:02d}/{d.month:02d}/{d.year}"


def pick_day(driver, iso, max_weeks=8):
    """Bấm nút ngày trong nhóm "Chọn ngày khám", lật tuần sau cho tới khi thấy ngày cần chọn."""
    xpath = (f"//div[@aria-label='Chọn ngày khám']//button[not(@disabled) and "
             f"starts-with(@aria-label, {ui.literal(day_label(iso))})]")
    for _ in range(max_weeks):
        found = driver.find_elements(By.XPATH, xpath)
        if found:
            driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", found[0])
            found[0].click()
            return True
        driver.find_element(By.XPATH, "//button[@aria-label='Tuần sau']").click()
        ui.pause(1.2)
    return False


def pick_profile(driver, full_name):
    """Chọn hồ sơ trong nhóm radio "Đặt cho ai"; mở danh sách đầy đủ nếu hồ sơ bị ẩn."""
    xpath = f"//div[@role='radiogroup']//button[@role='radio' and contains(normalize-space(.), {ui.literal(full_name)})]"
    if not driver.find_elements(By.XPATH, xpath):
        more = driver.find_elements(By.XPATH, "//button[starts-with(normalize-space(.), 'Xem thêm')]")
        if more:
            more[0].click()
            ui.pause()
    button = ui.wait_for(driver, xpath, clickable=True)
    # Thanh xác nhận dính đáy màn hình có thể che nút hồ sơ: cuộn nút ra giữa màn hình rồi mới bấm
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", button)
    ui.pause(0.5)
    button.click()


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
    # Ngày gần để bộ chọn ngày chỉ phải lật ít tuần
    slot = ac.approved_slot(doctor, admin, ac.future_date(min_days=2, max_days=12), max_slots=1)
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
        search = ui.wait_for(driver, "//input[@aria-label='Tìm dịch vụ theo tên']", clickable=True)
        search.send_keys(service_name)
        ui.pause()
        ui.wait_for(driver, f"//button[.//p[normalize-space()={ui.literal(service_name)}]]", clickable=True).click()
        r.case("Chuyển sang bước chọn ngày và bác sĩ", ui.text_visible(driver, "Chọn ngày và bác sĩ"))

        r.section("Bước 2: chọn ngày và bác sĩ")
        ui.pause(1.5)
        r.case(f"Bộ chọn ngày có ngày {slot['workDate']}", pick_day(driver, slot["workDate"]))
        ui.pause(1.5)
        ui.click_button(driver, doctor_name)
        r.case("Chuyển sang bước chọn giờ khám", ui.text_visible(driver, "Chọn ngày và giờ khám"))

        r.section("Bước 3: chọn khung giờ")
        ui.pause(1.5)
        ui.click_button(driver, start)
        r.case("Chuyển sang bước xác nhận", ui.text_visible(driver, "Xác nhận đặt lịch"))

        r.section("Bước 4: chọn hồ sơ và xác nhận")
        ui.pause(1.5)
        pick_profile(driver, profile["fullName"])
        ui.click_button(driver, "Xác nhận đặt lịch")
        r.case("Giao diện báo đặt lịch thành công", ui.text_visible(driver, "Đặt lịch thành công", 20))
        r.case("TC-BOOK-028 màn hình thành công có mã lịch hẹn, không có QR",
               ui.text_visible(driver, "Mã lịch hẹn", 5) and not driver.find_elements(By.XPATH, "//canvas|//img[contains(@alt, 'QR')]"))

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
