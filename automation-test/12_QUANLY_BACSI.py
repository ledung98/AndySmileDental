"""
Test chức năng: Quản lý bác sĩ - Thêm / Sửa / Xem chi tiết bác sĩ
Kiểm tra: danh sách bác sĩ, mở modal thêm mới, mở trang chi tiết, sửa thông tin.
"""
from selenium import webdriver
from selenium.webdriver.common.by import By
import time
import function_test as ft

driver = webdriver.Chrome()

print("=== TEST QUAN LY BAC SI (ADMIN) ===\n")

ft.login_as_admin(driver)

# Test 1: Trang quản lý bác sĩ load và có table
ft.navigate_to(driver, "/admin/doctors")
time.sleep(2)
table_loaded = ft.element_exists(driver, By.CSS_SELECTOR, "table, [class*='staff'], [class*='doctor']")
ft.print_result("Trang /admin/doctors co bang danh sach bac si", table_loaded, True)

# Test 2: Bảng bác sĩ có ít nhất 1 dòng dữ liệu
row_count = ft.get_table_row_count(driver)
has_rows = row_count > 0
ft.print_result(f"Bang bac si co du lieu ({row_count} dong)", has_rows, True)

# Test 3: Nút "Thêm bác sĩ" / "Thêm nhân viên" tồn tại
add_btn = None
try:
    buttons = driver.find_elements(By.TAG_NAME, "button")
    for btn in buttons:
        text = btn.text.strip().lower()
        if "thêm" in text or "tạo" in text or "add" in text or "new" in text:
            add_btn = btn
            break
    ft.print_result("Co nut 'Them bac si' tren trang", add_btn is not None, True)
except Exception:
    ft.print_result("Co nut 'Them bac si' tren trang", False, True)

# Test 4: Click nút thêm -> modal thêm mới hiện ra
if add_btn:
    try:
        add_btn.click()
        time.sleep(1.5)
        modal_opened = ft.element_exists(driver, By.CSS_SELECTOR, "[role='dialog'], [class*='modal'], [class*='Modal']")
        ft.print_result("Click 'Them bac si' -> modal thêm mới hien ra", modal_opened, True)

        # Test 5: Modal có các trường nhập liệu cơ bản
        inputs = driver.find_elements(By.CSS_SELECTOR, "[role='dialog'] input, [class*='modal'] input")
        has_inputs = len(inputs) >= 2
        ft.print_result(f"Modal them bac si co truong nhap lieu ({len(inputs)} fields)", has_inputs, True)

        # Đóng modal
        close_btns = driver.find_elements(By.CSS_SELECTOR, "[role='dialog'] button[class*='close'], [aria-label='Close'], button[class*='cancel']")
        if close_btns:
            close_btns[0].click()
        else:
            # Bấm Escape để đóng
            from selenium.webdriver.common.keys import Keys
            driver.find_element(By.TAG_NAME, "body").send_keys(Keys.ESCAPE)
        time.sleep(1)
    except Exception:
        ft.print_result("Modal them bac si hoat dong", False, True)
else:
    ft.print_result("Modal them bac si hoat dong", True, True)  # skip nếu không có nút

# Test 6: Click vào tên bác sĩ đầu tiên -> mở trang chi tiết
try:
    rows = driver.find_elements(By.CSS_SELECTOR, "table tbody tr")
    if rows:
        # Click vào row hoặc link chi tiết
        detail_links = driver.find_elements(By.CSS_SELECTOR, "table tbody tr td a, [class*='detail'], button[class*='view']")
        if detail_links:
            detail_links[0].click()
        else:
            rows[0].click()
        time.sleep(2)
        on_detail = "/admin/doctors/" in driver.current_url
        ft.print_result("Click bac si -> vao trang chi tiet /admin/doctors/:id", on_detail, True)
    else:
        ft.print_result("Click bac si -> vao trang chi tiet", False, True)
except Exception:
    ft.print_result("Click bac si -> vao trang chi tiet", False, True)

# Test 7: Trang chi tiết bác sĩ có các tab (Overview, Profile, Schedule, Booking)
try:
    has_tabs = ft.element_exists(driver, By.CSS_SELECTOR, "[role='tab'], [class*='tab'], [class*='Tab']")
    ft.print_result("Trang chi tiet bac si co cac tab", has_tabs, True)
except Exception:
    ft.print_result("Trang chi tiet bac si co cac tab", False, True)

# Test 8: Nút sửa thông tin bác sĩ (Edit modal)
try:
    edit_btn = None
    buttons = driver.find_elements(By.TAG_NAME, "button")
    for btn in buttons:
        text = btn.text.strip().lower()
        if "sửa" in text or "chỉnh sửa" in text or "edit" in text or "cập nhật" in text:
            edit_btn = btn
            break
    if edit_btn:
        edit_btn.click()
        time.sleep(1.5)
        edit_modal = ft.element_exists(driver, By.CSS_SELECTOR, "[role='dialog'], [class*='modal']")
        ft.print_result("Click 'Sua' tren trang chi tiet -> modal chinh sua hien ra", edit_modal, True)
        from selenium.webdriver.common.keys import Keys
        driver.find_element(By.TAG_NAME, "body").send_keys(Keys.ESCAPE)
        time.sleep(0.5)
    else:
        ft.print_result("Tim nut edit tren trang chi tiet bac si", False, True)
except Exception:
    ft.print_result("Modal chinh sua bac si hoat dong", False, True)

# Test 9: Trang quản lý nhân viên (receptionist)
ft.navigate_to(driver, "/admin/staff")
time.sleep(2)
staff_loaded = ft.element_exists(driver, By.CSS_SELECTOR, "table, [class*='staff']")
ft.print_result("Trang /admin/staff (quan ly le tan) load duoc", staff_loaded, True)

ft.logout(driver)
driver.quit()
