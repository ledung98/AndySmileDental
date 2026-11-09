"""
Test chức năng: Bệnh nhân đặt lịch khám
Kiểm tra: vào trang đặt lịch được, chọn bác sĩ/dịch vụ hiển thị, quy trình đặt lịch.

Luu y: theo doc/instructions_updated.md muc 7.3, trang dat lich la /booking (public),
khong phai /patient/booking. Da sua lai duong dan cho dung spec.
"""
from selenium import webdriver
from selenium.webdriver.common.by import By
import function_test as ft

driver = webdriver.Chrome()

print("=== TEST DAT LICH KHAM (PATIENT) ===\n")

# Dữ liệu bệnh nhân test
data = [
    {
        "phone": "0901111001",
        "label": "BN01 Tran Minh Khoa - vao trang dat lich",
        "expected": True,
    },
    {
        "phone": "0901111003",
        "label": "BN03 Le Van Binh - vao trang dat lich",
        "expected": True,
    },
]

for item in data:
    ft.login_as_patient(driver, item["phone"])
    ft.navigate_to(driver, "/booking")

    # Kiểm tra trang đặt lịch load được (có component chọn dịch vụ hoặc bác sĩ)
    page_loaded = ft.wait_for_any(driver, ["button", "select", "[role='combobox']"])
    ft.print_result(item["label"], page_loaded, item["expected"])
    ft.logout(driver)

# Test: Trang đặt lịch hiển thị danh sách bác sĩ hoặc dịch vụ
ft.login_as_patient(driver, "0901111001")
ft.navigate_to(driver, "/booking")

has_options = ft.wait_for_any(driver, ["select option", "[role='option']", "li", "[class*='card']"])
ft.print_result("Trang dat lich hien thi tuy chon chon bac si hoac dich vu", has_options, True)

ft.logout(driver)

# Test: Khách chưa đăng nhập vẫn mở được trang /booking (step 1 cong khai theo spec 7.3),
# nhung buoc 2 tro di moi yeu cau dang nhap -- o day chi kiem tra trang khong bi redirect ve /login
driver.get("http://localhost:5173/booking")
ft.wait_url_stable(driver)
stays_public = "/login" not in driver.current_url
ft.print_result("Khach chua dang nhap van mo duoc trang /booking (step 1 cong khai)", stays_public, True)

driver.quit()
