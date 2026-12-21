"""UI 04 (NT-06). Xử lý phiên, lỗi HTTP, mất mạng, tải lại trang và sơ đồ răng chỉ đọc của bệnh nhân.

Testcase QA-02: TC-UI-001 (401), TC-UI-002 (403), TC-UI-003 (mất kết nối), TC-UI-004 (F5 giữ phiên),
TC-CHART-008 (bệnh nhân chỉ xem sơ đồ răng).

Precondition: Frontend và Backend đang chạy, Chrome và chromedriver khớp phiên bản.
Mất mạng được giả lập bằng Chrome DevTools Protocol (Network.emulateNetworkConditions), chỉ chạy trên Chrome.
Chuẩn bị qua API: bệnh nhân A có một hồ sơ người thân mới đi trọn một ca khám hôm nay có sơ đồ răng (răng 21).
Dữ liệu tạo ra: một ca hôm nay, một hồ sơ người thân, một booking DONE có phiếu khám và sơ đồ răng.
"""

import json
import os
import sys
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import api_client as ac  # noqa: E402
import config  # noqa: E402
import ui_common as ui  # noqa: E402
from selenium.webdriver.common.by import By  # noqa: E402

BOOKINGS = "/patient/bookings"
PROFILES = "/patient/profiles"


def spa_go(driver, path):
    """Chuyển route trong ứng dụng React mà không tải lại trang, để request đi qua interceptor Axios."""
    driver.execute_script("window.history.pushState({}, '', arguments[0]);"
                          "window.dispatchEvent(new PopStateEvent('popstate'));", path)


def set_offline(driver, offline):
    """Bật hoặc tắt giả lập mất mạng của Chrome."""
    driver.execute_cdp_cmd("Network.enable", {})
    driver.execute_cdp_cmd("Network.emulateNetworkConditions", {
        "offline": offline, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1})


def has_access_cookie(driver):
    """Trình duyệt còn giữ cookie JWT hay không."""
    return driver.get_cookie("accessToken") is not None


def check_refresh(r, driver):
    """TC-UI-004: F5 ở trang con vẫn giữ phiên."""
    r.section("TC-UI-004 tải lại trang con khi đã đăng nhập")
    driver.get(config.FE_URL + BOOKINGS)
    ui.pause(2)
    driver.refresh()
    ui.pause(2)
    r.case("TC-UI-004 sau F5 vẫn ở /patient/bookings", BOOKINGS in driver.current_url, driver.current_url)
    r.case("TC-UI-004 sau F5 không bị đưa về /login", "/login" not in driver.current_url)


def check_401(r, driver):
    """TC-UI-001: mất cookie giữa phiên thì về /login kèm redirect, đăng nhập lại quay về trang cũ."""
    r.section("TC-UI-001 API trả 401 giữa phiên")
    driver.get(config.FE_URL + BOOKINGS)
    ui.pause(2)
    driver.delete_cookie("accessToken")
    driver.refresh()
    went_login = ui.wait_url_contains(driver, "/login", 10)
    r.case("TC-UI-001 chuyển về /login", went_login, driver.current_url)
    r.case("TC-UI-001 URL giữ đường dẫn quay lại", "redirect=" in driver.current_url and "bookings" in driver.current_url,
           driver.current_url)
    state = driver.execute_script("return window.localStorage.getItem('andy-auth');") or "{}"
    r.case("TC-UI-001 trạng thái đăng nhập phía Frontend đã bị xóa",
           json.loads(state).get("state", {}).get("isAuthenticated") is not True, state[:120])
    # Đăng nhập lại ngay trên trang có redirect, không gọi ui.login vì hàm đó xóa URL
    ui.type_into(driver, "0356761818 hoặc", config.PATIENT_A["phone"])
    ui.type_into(driver, "Nhập mật khẩu", config.PATIENT_A["password"])
    ui.wait_for(driver, "//button[@type='submit']", clickable=True).click()
    r.case("TC-UI-001 đăng nhập lại thì quay về /patient/bookings", ui.wait_url_contains(driver, BOOKINGS, 10),
           driver.current_url)


def check_403(r, driver):
    """TC-UI-002: sửa role trong localStorage, API trả 403 nhưng không mất phiên và không lộ dữ liệu."""
    r.section("TC-UI-002 API trả 403")
    driver.get(config.FE_URL + BOOKINGS)
    ui.pause(1.5)
    driver.execute_script(
        "const raw = JSON.parse(localStorage.getItem('andy-auth'));"
        "raw.state.role = 'ADMIN'; localStorage.setItem('andy-auth', JSON.stringify(raw));")
    driver.get(config.FE_URL + "/admin/patients")
    ui.pause(4)
    r.case("TC-UI-002 không bị đưa về /login", "/login" not in driver.current_url, driver.current_url)
    r.case("TC-UI-002 cookie phiên vẫn còn", has_access_cookie(driver))
    # Dữ liệu bệnh nhân của Admin không được hiện: số điện thoại bệnh nhân B không xuất hiện trên trang
    r.case("TC-UI-002 không hiển thị dữ liệu bệnh nhân khác",
           not ui.text_visible(driver, config.PATIENT_B["phone"], 3))
    driver.execute_script(
        "const raw = JSON.parse(localStorage.getItem('andy-auth'));"
        "raw.state.role = 'PATIENT'; localStorage.setItem('andy-auth', JSON.stringify(raw));")


def check_offline(r, driver):
    """TC-UI-003: mất kết nối thì chuyển /service-unavailable; có mạng lại vẫn còn phiên."""
    r.section("TC-UI-003 mất kết nối Backend")
    # Nạp trước trang hồ sơ để mã route đã có trong trình duyệt, khi mất mạng chỉ request API bị lỗi
    driver.get(config.FE_URL + PROFILES)
    ui.pause(2)
    driver.get(config.FE_URL + BOOKINGS)
    ui.pause(2)
    try:
        set_offline(driver, True)
        spa_go(driver, PROFILES)
        r.case("TC-UI-003 chuyển sang /service-unavailable", ui.wait_url_contains(driver, "/service-unavailable", 10),
               driver.current_url)
    finally:
        set_offline(driver, False)
    driver.get(config.FE_URL + "/service-unavailable")
    r.case("TC-UI-003 trang báo gián đoạn hiển thị", ui.text_visible(driver, "Tính năng đang được bảo trì", 8))
    driver.get(config.FE_URL + BOOKINGS)
    ui.pause(2)
    r.case("TC-UI-003 có mạng lại vẫn còn đăng nhập", BOOKINGS in driver.current_url and has_access_cookie(driver),
           driver.current_url)


def check_readonly_chart(r, driver, booking_id):
    """TC-CHART-008: trang chi tiết lần khám của bệnh nhân chỉ hiển thị sơ đồ răng, không sửa được."""
    r.section("TC-CHART-008 bệnh nhân xem sơ đồ răng chỉ đọc")
    driver.get(f"{config.FE_URL}/patient/medical-history/{booking_id}")
    r.case("TC-CHART-008 trang có khối Sơ đồ răng", ui.text_visible(driver, "Sơ đồ răng", 15))
    tooth = ui.wait_for(driver, "//*[starts-with(@aria-label, 'Răng 21 - ')]", 15)
    r.case("TC-CHART-008 răng 21 hiện đúng tình trạng Sâu răng", "Sâu răng" in (tooth.get_attribute("aria-label") or ""),
           tooth.get_attribute("aria-label"))
    r.case("TC-CHART-008 răng không phải nút bấm (không role=button, không tabindex)",
           tooth.get_attribute("role") != "button" and tooth.get_attribute("tabindex") in (None, ""))
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", tooth)
    tooth.click()
    ui.pause()
    r.case("TC-CHART-008 bấm vào răng không mở chế độ sửa", tooth.get_attribute("aria-pressed") is None
           and not driver.find_elements(By.XPATH, "//button[contains(normalize-space(.), 'Lưu')]"))


def body(r):
    """Chuẩn bị ca khám có sơ đồ răng qua API rồi chạy các kiểm tra trên trình duyệt."""
    doctor = ac.login(config.DOCTOR_A)
    admin = ac.login(config.ADMIN)
    receptionist = ac.login(config.RECEPTIONIST)
    patient = ac.login(config.PATIENT_A)
    profile = ac.new_relative_profile(patient, "UI_PHIEN")
    booking_id = None
    try:
        booking_id, record_id = ac.finished_patient_visit(doctor, admin, receptionist, patient,
                                                          profile["patientProfileId"], tooth=21)
        r.info(f"Ca khám {booking_id} ngày {date.today()}, phiếu khám {record_id}")
    except ac.ScenarioError as exc:
        # Thiếu ca hôm nay chỉ chặn TC-CHART-008; các ca phiên và lỗi vẫn chạy được
        r.info(f"Không chuẩn bị được ca khám hôm nay: {exc}")

    driver = ui.new_driver()
    try:
        r.case("Bệnh nhân đăng nhập", ui.login(driver, config.PATIENT_A["phone"], config.PATIENT_A["password"]))
        check_refresh(r, driver)
        if booking_id:
            check_readonly_chart(r, driver, booking_id)
        else:
            r.skip("TC-CHART-008 bệnh nhân xem sơ đồ răng chỉ đọc", "Không có ca khám hôm nay để mở")
        check_403(r, driver)
        check_offline(r, driver)
        check_401(r, driver)
    finally:
        driver.quit()


if __name__ == "__main__":
    ac.run(ac.Reporter("ui_04_phien_va_loi", "UI 04. PHIÊN, LỖI HTTP, MẤT MẠNG, SƠ ĐỒ RĂNG CHỈ ĐỌC"), body)
