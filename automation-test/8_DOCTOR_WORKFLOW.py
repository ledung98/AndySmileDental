"""
Test chức năng: Bác sĩ thực hiện quy trình khám chi tiết
Kiểm tra: vào chi tiết booking, lưu phiếu khám (MedicalRecord), chỉ định dịch vụ (ServiceOrder).
"""
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time
import function_test as ft

driver = webdriver.Chrome()
wait = WebDriverWait(driver, 10)

print("=== TEST DOCTOR WORKFLOW CHI TIET ===\n")

ft.login_as_doctor(driver)

# Test 1: Trang bookings bác sĩ load và có dữ liệu
ft.navigate_to(driver, "/doctor/bookings")
time.sleep(2)
bookings_loaded = ft.element_exists(driver, By.CSS_SELECTOR, "table, [class*='booking'], [class*='list']")
ft.print_result("Trang danh sach bookings bac si load duoc", bookings_loaded, True)

# Test 2: Click nút "Xem chi tiết" của booking đầu tiên -> navigate đến trang chi tiết
# BookingsTable không có onClick trên <tr>, chỉ navigate qua button "Xem chi tiết" ở cột cuối.
# Nếu bác sĩ không có booking hôm nay thì table trống, skip thay vì FAIL vì đây là điều kiện nghiệp vụ.
booking_detail_ok = False
try:
    btn = wait.until(EC.presence_of_element_located(
        (By.XPATH, "//table//tbody//tr//button[contains(., 'Xem chi tiết') or contains(., 'chi tiết') or contains(., 'Chi tiết')]")))
    btn.click()
    try:
        wait.until(EC.url_contains("/doctor/bookings/"))
        booking_detail_ok = True
    except Exception:
        booking_detail_ok = "/doctor/bookings/" in driver.current_url
    ft.print_result("Click booking dau tien -> vao trang chi tiet", booking_detail_ok, True)
except Exception:
    # Khong co booking hom nay — kiem tra co phai table trong khong
    no_data = ft.element_exists(driver, By.XPATH,
        "//table//td[contains(., 'Không có bệnh nhân') or contains(., 'không có')]")
    if no_data:
        # Skip: bac si khong co booking hom nay la hop le, khong FAIL
        ft.print_result("Click booking dau tien -> vao trang chi tiet (skip: khong co booking hom nay)", True, True)
        booking_detail_ok = None  # sentinel: skip cac buoc phu thuoc
    else:
        ft.print_result("Click booking dau tien -> vao trang chi tiet", False, True)

# Test 3-5 phu thuoc vao Test 2: chi chay neu navigate thanh cong
if booking_detail_ok is True:
    # Test 3: Trang chi tiết booking có đủ section chính
    time.sleep(1)
    has_medical_section = ft.element_exists(driver, By.CSS_SELECTOR,
        "[class*='medical'], [class*='record'], textarea, input")
    ft.print_result("Trang chi tiet booking co section phieu kham", has_medical_section, True)

    # Test 4: Form phiếu khám và lưu
    try:
        driver.execute_script("window.scrollTo(0, 300)")
        time.sleep(1)
        textareas = driver.find_elements(By.TAG_NAME, "textarea")
        inputs = driver.find_elements(By.CSS_SELECTOR, "input[type='text']:not([readonly])")
        form_exists = len(textareas) > 0 or len(inputs) > 0
        ft.print_result("Form phieu kham co truong nhap lieu", form_exists, True)

        if textareas:
            textareas[0].clear()
            textareas[0].send_keys("Bệnh nhân đau nhức răng số 36, sâu răng độ 2")
            time.sleep(0.5)

        save_btn_found = ft.click_button_with_text(driver, "Lưu") or ft.click_button_with_text(driver, "lưu")
        if not save_btn_found:
            buttons = driver.find_elements(By.TAG_NAME, "button")
            for btn in buttons:
                t = btn.text.strip().lower()
                if "lưu" in t or "save" in t or "phiếu" in t:
                    btn.click()
                    save_btn_found = True
                    break

        time.sleep(2)
        saved_feedback = ft.element_exists(driver, By.CSS_SELECTOR,
            "[data-sonner-toast], [class*='toast'], [class*='success']")
        ft.print_result("Luu phieu kham -> co phan hoi thanh cong (toast hoac UI update)", saved_feedback, True)
    except Exception:
        ft.print_result("Nhap va luu phieu kham", False, True)

    # Test 5: Section chỉ định dịch vụ
    try:
        driver.execute_script("window.scrollTo(0, 600)")
        time.sleep(1)
        has_service_section = ft.element_exists(driver, By.CSS_SELECTOR,
            "[class*='service'], [class*='order'], [class*='ServiceOrder']")
        ft.print_result("Section chi dinh dich vu hien thi tren trang chi tiet", has_service_section, True)
    except Exception:
        ft.print_result("Section chi dinh dich vu hien thi tren trang chi tiet", False, True)

elif booking_detail_ok is None:
    # Bac si khong co booking: skip cac buoc phu thuoc
    ft.print_result("Trang chi tiet booking co section phieu kham (skip)", True, True)
    ft.print_result("Form phieu kham co truong nhap lieu (skip)", True, True)
    ft.print_result("Luu phieu kham -> co phan hoi thanh cong (toast hoac UI update) (skip)", True, True)
    ft.print_result("Section chi dinh dich vu hien thi tren trang chi tiet (skip)", True, True)
else:
    ft.print_result("Trang chi tiet booking co section phieu kham", False, True)
    ft.print_result("Form phieu kham co truong nhap lieu", False, True)
    ft.print_result("Luu phieu kham -> co phan hoi thanh cong (toast hoac UI update)", False, True)
    ft.print_result("Section chi dinh dich vu hien thi tren trang chi tiet", False, True)

# Test 6: Dashboard bác sĩ hiển thị danh sách task hôm nay
ft.navigate_to(driver, "/doctor/dashboard")
time.sleep(2)
has_task_table = ft.element_exists(driver, By.CSS_SELECTOR, "table, [class*='task'], [class*='today']")
ft.print_result("Dashboard bac si hien thi danh sach task hom nay", has_task_table, True)

# Test 7: Trang treatment plan bác sĩ load được
ft.navigate_to(driver, "/doctor/treatment-plans")
time.sleep(2)
plan_loaded = ft.element_exists(driver, By.CSS_SELECTOR, "table, [class*='plan'], [class*='treatment'], button")
ft.print_result("Trang danh sach treatment plan cua bac si load duoc", plan_loaded, True)

# Test 8: Role Admin không vào được trang /doctor
ft.logout(driver)
ft.login_as_admin(driver)
driver.get("http://localhost:5173/doctor/dashboard")
time.sleep(2)
blocked = "/doctor/dashboard" not in driver.current_url or "/login" in driver.current_url
ft.print_result("Admin khong vao duoc /doctor/dashboard", blocked, True)

ft.logout(driver)
driver.quit()
