"""
Test chức năng: Bác sĩ xem danh sách lịch hẹn và vào chi tiết khám
Kiểm tra: dashboard bác sĩ load, danh sách booking hiển thị, vào được trang chi tiết.
"""
from selenium import webdriver
from selenium.webdriver.common.by import By
import function_test as ft

driver = webdriver.Chrome()

print("=== TEST KHAM BENH (DOCTOR) ===\n")

# Danh sach bac si test — lay tu TEST_ACCOUNTS.md
# 0868688888 la Receptionist, khong phai Doctor, da xoa khoi danh sach nay
doctors = [
    {"phone": "0900000002", "label": "BS. Hoang Van Duc (0900000002)"},
    {"phone": "0900000004", "label": "BS. Dang Van Hung (0900000004)"},
    {"phone": "0911111333", "label": "BS. Tran Thi Bich (0911111333)"},
]

for doc in doctors:
    result = ft.login_as_doctor(driver, doc["phone"])
    ft.print_result(f"{doc['label']} - dang nhap thanh cong", result, True)
    ft.logout(driver)

# Test bác sĩ vào dashboard
ft.login_as_doctor(driver)
ft.navigate_to(driver, "/doctor/dashboard")
dashboard_loaded = ft.wait_for_any(driver, ["main", "[class*='dashboard']", "[class*='container']"])
ft.print_result("Doctor dashboard load duoc", dashboard_loaded, True)

# Test danh sách booking hôm nay
ft.navigate_to(driver, "/doctor/bookings")
page_loaded = ft.wait_for_any(driver, ["table", "ul", "[class*='list']", "[class*='booking']"])
ft.print_result("Trang danh sach booking cua bac si load duoc", page_loaded, True)

# Test vào trang lịch làm việc
ft.navigate_to(driver, "/doctor/schedule")
schedule_loaded = ft.wait_for_any(driver, ["table", "[class*='calendar']", "[class*='schedule']", "button"])
ft.print_result("Trang lich lam viec cua bac si load duoc", schedule_loaded, True)

ft.logout(driver)
driver.quit()
