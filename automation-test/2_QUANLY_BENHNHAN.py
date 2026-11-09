"""
Test chức năng: Admin xem danh sách bệnh nhân và tra cứu bệnh nhân
Kiểm tra: trang load được, search ra kết quả đúng, search không ra kết quả.
"""
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time
import function_test as ft

driver = webdriver.Chrome()
wait = WebDriverWait(driver, 10)

print("=== TEST QUAN LY BENH NHAN (ADMIN) ===\n")

# Đăng nhập Admin một lần, dùng cho tất cả test case bên dưới
ft.login_as_admin(driver)

# Test 1: Trang danh sách bệnh nhân load thành công
ft.navigate_to(driver, "/admin/patients")
has_table = ft.wait_for_any(driver, ["table"])
ft.print_result("Admin vao trang danh sach benh nhan", has_table, True)

# Test 2: Search tìm bệnh nhân
data_search = [
    {
        "keyword": "Trần Minh Khoa",
        "label": "Tim benh nhan 'Tran Minh Khoa' (BN01) - co ket qua",
        "expected_has_result": True,
    },
    {
        "keyword": "Nguyễn Thị Hương",
        "label": "Tim benh nhan 'Nguyen Thi Huong' (BN02) - co ket qua",
        "expected_has_result": True,
    },
    {
        "keyword": "ABCXYZ_KHONG_TON_TAI",
        "label": "Tim benh nhan khong ton tai - khong co ket qua",
        "expected_has_result": False,
    },
]

for item in data_search:
    ft.navigate_to(driver, "/admin/patients")
    ft.wait_for_any(driver, ["table"])
    try:
        search_input = wait.until(EC.presence_of_element_located(
            (By.CSS_SELECTOR, "input[type='search'], input[placeholder*='tìm'], input[placeholder*='search'], input[placeholder*='Tìm']")))
        search_input.clear()
        search_input.send_keys(item["keyword"])
        search_input.send_keys(Keys.ENTER)
        wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "table tbody")))
        time.sleep(1)
    except Exception:
        ft.print_result(item["label"], "KHONG_TIM_THAY_O_INPUT", item["expected_has_result"])
        continue

    rows = driver.find_elements(By.CSS_SELECTOR, "table tbody tr td")
    if len(rows) == 1:
        # PatientTable empty-state render 1 td voi colspan >= 4, khong phai data that
        colspan = rows[0].get_attribute("colspan")
        has_result = False if (colspan and int(colspan) >= 4) else True
    else:
        has_result = len(rows) > 0
    ft.print_result(item["label"], has_result, item["expected_has_result"])

# Test 3: Nhấn vào chi tiết bệnh nhân đầu tiên
ft.navigate_to(driver, "/admin/patients")
try:
    first_row = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "table tbody tr")))
    first_row.click()
    ft.wait_url_stable(driver)
    on_detail_page = "/patients/" in driver.current_url
    ft.print_result("Click vao benh nhan dau tien -> vao trang chi tiet", on_detail_page, True)
except Exception:
    ft.print_result("Click vao benh nhan dau tien -> vao trang chi tiet", False, True)

ft.logout(driver)
driver.quit()
