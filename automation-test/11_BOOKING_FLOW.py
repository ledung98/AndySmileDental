"""
DA NGUNG SU DUNG: file nay da duoc thay the boi 14_DOCTOR_SCHEDULE_FLOW.py va khong con nam trong run_all.py.
Ly do: file nay khong tu tao du lieu (phu thuoc slot san co), mo /booking khi chua dang nhap (sai spec 7.3),
chon card dau tien thay vi dung bac si/slot, va khong tra exit code. Chi giu lai de tham khao.

Test chức năng: Đặt lịch (Booking Flow) 4 bước
Kiểm tra: chọn dịch vụ -> chọn bác sĩ -> chọn slot -> confirm & submit thành công.
"""
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time
import function_test as ft

driver = webdriver.Chrome()
wait = WebDriverWait(driver, 10)

print("=== TEST BOOKING FLOW 4 BUOC ===\n")

# Test 1: Trang /booking mở được khi chưa đăng nhập (Step 1 công khai)
driver.get("http://localhost:5173/booking")
time.sleep(2)
step1_loaded = ft.element_exists(driver, By.CSS_SELECTOR, "[class*='step'], [class*='service'], [class*='booking'], main")
ft.print_result("Trang /booking mo duoc khi chua dang nhap (Step 1 cong khai)", step1_loaded, True)

# Test 2: Step 1 - danh sách dịch vụ hiển thị
has_services = ft.element_exists(driver, By.CSS_SELECTOR, "[class*='service'], [class*='card'], button, li")
ft.print_result("Step 1: danh sach dich vu hien thi", has_services, True)

# Test 3: Chọn dịch vụ đầu tiên -> chuyển sang Step 2
try:
    service_items = driver.find_elements(By.CSS_SELECTOR, "[class*='service-card'], [class*='ServiceCard'], [class*='service-item'], button[class*='service']")
    if not service_items:
        # fallback: lấy card hoặc li đầu tiên có nội dung
        service_items = driver.find_elements(By.CSS_SELECTOR, "[class*='card'], li")

    if service_items:
        service_items[0].click()
        time.sleep(2)
        # Step 2 hiển thị danh sách bác sĩ
        step2_loaded = ft.element_exists(driver, By.CSS_SELECTOR, "[class*='doctor'], [class*='step'], main")
        ft.print_result("Chon dich vu -> chuyen sang Step 2 (chon bac si)", step2_loaded, True)
    else:
        ft.print_result("Chon dich vu -> chuyen sang Step 2", False, True)
except Exception:
    ft.print_result("Chon dich vu -> chuyen sang Step 2", False, True)

# Test 4: Step 2 - danh sách bác sĩ hiển thị
has_doctors = ft.element_exists(driver, By.CSS_SELECTOR, "[class*='doctor'], [class*='Doctor'], [class*='card']")
ft.print_result("Step 2: danh sach bac si hien thi", has_doctors, True)

# Test 5: Chọn bác sĩ đầu tiên -> chuyển sang Step 3
try:
    doctor_items = driver.find_elements(By.CSS_SELECTOR, "[class*='doctor-card'], [class*='DoctorCard'], [class*='doctor-item']")
    if not doctor_items:
        doctor_items = driver.find_elements(By.CSS_SELECTOR, "[class*='card']")

    if doctor_items:
        doctor_items[0].click()
        time.sleep(2)
        step3_loaded = ft.element_exists(driver, By.CSS_SELECTOR, "[class*='slot'], [class*='Slot'], [class*='time'], main")
        ft.print_result("Chon bac si -> chuyen sang Step 3 (chon slot gio)", step3_loaded, True)
    else:
        ft.print_result("Chon bac si -> chuyen sang Step 3", False, True)
except Exception:
    ft.print_result("Chon bac si -> chuyen sang Step 3", False, True)

# Test 6: Step 3 - có slot giờ hiển thị
has_slots = ft.element_exists(driver, By.CSS_SELECTOR, "[class*='slot'], button[class*='time'], [class*='schedule']")
ft.print_result("Step 3: co slot gio kham hien thi", has_slots, True)

# Test 7: Bước sang Step 4 (Confirm) cần đăng nhập -> login modal hoặc redirect
try:
    # Chọn slot đầu tiên available
    slots = driver.find_elements(By.CSS_SELECTOR, "[class*='slot']:not([disabled]), button:not([disabled])")
    clicked = False
    for slot in slots:
        if slot.is_displayed() and slot.is_enabled():
            text = slot.text.strip().lower()
            # Tránh click vào nút nav
            if len(text) < 30 and text not in ["", "tiếp theo", "quay lại"]:
                slot.click()
                clicked = True
                time.sleep(1.5)
                break

    if clicked:
        # Tìm nút "Tiếp theo" để sang bước confirm
        next_btn = ft.click_button_with_text(driver, "Tiếp theo") or ft.click_button_with_text(driver, "Xác nhận")
        time.sleep(2)

        # Nếu chưa login -> BookingFlowLoginModal xuất hiện
        login_modal = ft.element_exists(driver, By.CSS_SELECTOR, "[role='dialog'], [class*='modal'], [class*='login']")
        # Hoặc đã login rồi -> Step 4 Confirm hiển thị
        step4_confirm = ft.element_exists(driver, By.CSS_SELECTOR, "[class*='confirm'], [class*='Confirm'], [class*='summary']")

        ft.print_result("Step 3 -> Step 4: hien login modal (chua login) hoac confirm page (da login)", login_modal or step4_confirm, True)
    else:
        ft.print_result("Chon slot va chuyen sang Step 4", False, True)
except Exception:
    ft.print_result("Chon slot va chuyen sang Step 4", False, True)

# Test 8: Toàn bộ flow khi đã login - login trước rồi thử lại từ step 4
ft.login_as_patient(driver)
ft.navigate_to(driver, "/booking")
time.sleep(2)

try:
    # Chọn service
    service_items = driver.find_elements(By.CSS_SELECTOR, "[class*='service-card'], [class*='card']")
    if service_items:
        service_items[0].click()
        time.sleep(1.5)

    # Chọn doctor
    doctor_items = driver.find_elements(By.CSS_SELECTOR, "[class*='doctor-card'], [class*='card']")
    if doctor_items:
        doctor_items[0].click()
        time.sleep(1.5)

    # Chọn slot
    slots = driver.find_elements(By.CSS_SELECTOR, "[class*='slot']:not([disabled]), button:not([disabled])")
    for slot in slots:
        if slot.is_displayed() and slot.is_enabled():
            text = slot.text.strip().lower()
            if len(text) < 30 and text not in ["", "tiếp theo", "quay lại"]:
                slot.click()
                time.sleep(1)
                break

    ft.click_button_with_text(driver, "Tiếp theo")
    time.sleep(2)

    # Step 4 confirm - có nút submit cuối cùng
    has_submit = ft.element_exists(driver, By.CSS_SELECTOR, "button[type='submit'], button")
    ft.print_result("Flow da login: den Step 4 confirm co nut dat lich", has_submit, True)

    # Bấm submit nếu có
    buttons = driver.find_elements(By.TAG_NAME, "button")
    for btn in buttons:
        text = btn.text.strip().lower()
        if "đặt lịch" in text or "xác nhận" in text or "hoàn tất" in text:
            btn.click()
            time.sleep(3)
            # Thành công -> trang BookingFlowSuccess hiển thị hoặc redirect
            success = ft.element_exists(driver, By.CSS_SELECTOR, "[class*='success'], [class*='Success']") \
                or ft.element_exists(driver, By.XPATH, "//*[contains(text(),'thành công') or contains(text(),'Thành công')]")
            ft.print_result("Submit dat lich thanh cong -> hien man hinh success", success, True)
            break
except Exception:
    ft.print_result("Flow dat lich day du khi da login", False, True)

ft.logout(driver)
driver.quit()
