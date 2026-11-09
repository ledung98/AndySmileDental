"""
Test chức năng: Admin xem dashboard, quản lý dịch vụ, quản lý phòng
Kiểm tra: các trang admin cốt lõi load đúng và hiển thị nội dung.
"""
from selenium import webdriver
from selenium.webdriver.support.ui import WebDriverWait
import function_test as ft

driver = webdriver.Chrome()

print("=== TEST ADMIN DASHBOARD & CAI DAT ===\n")

ft.login_as_admin(driver)

pages = [
    {
        "path": "/admin/dashboard",
        "label": "Admin dashboard",
        "selector": "main, [class*='dashboard'], [class*='stat']",
        "expected": True,
    },
    {
        "path": "/admin/doctors",
        "label": "Trang quan ly bac si",
        "selector": "table",
        "expected": True,
    },
    {
        "path": "/admin/patients",
        "label": "Trang quan ly benh nhan",
        "selector": "table",
        "expected": True,
    },
    {
        "path": "/admin/bookings",
        "label": "Trang quan ly lich hen",
        "selector": "table, [class*='booking']",
        "expected": True,
    },
    {
        "path": "/admin/departments",
        "label": "Trang quan ly phong kham / khoa",
        "selector": "table, [class*='department']",
        "expected": True,
    },
    {
        "path": "/admin/services",
        "label": "Trang quan ly dich vu nha khoa",
        "selector": "table, [class*='service']",
        "expected": True,
    },
    {
        "path": "/admin/rooms",
        "label": "Trang quan ly phong kham",
        "selector": "table, [class*='room']",
        "expected": True,
    },
    {
        "path": "/admin/cashier",
        "label": "Trang thu ngan / thanh toan",
        "selector": "main, [class*='cashier'], [class*='invoice'], table",
        "expected": True,
    },
    {
        "path": "/admin/reports",
        "label": "Trang bao cao doanh thu",
        "selector": "main, canvas, [class*='report'], [class*='chart']",
        "expected": True,
    },
]

for item in pages:
    ft.navigate_to(driver, item["path"])
    result = ft.wait_for_any(driver, item["selector"].split(", "))
    ft.print_result(item["label"], result, item["expected"])

ft.logout(driver)

# Test: Role khác không vào được trang admin
ft.login_as_patient(driver)
driver.get("http://localhost:5173/admin/dashboard")
# Khong co dau hieu DOM ro rang khi bi chan (co the redirect hoac khong), nen cho URL on dinh
ft.wait_url_stable(driver)
blocked = "/admin/dashboard" not in driver.current_url or "/login" in driver.current_url
ft.print_result("Patient khong vao duoc trang /admin/dashboard", blocked, True)

ft.logout(driver)
driver.quit()
