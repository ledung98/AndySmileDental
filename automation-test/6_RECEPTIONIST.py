"""
Test chức năng: Thu ngân / Lễ tân check-in và walk-in
Kiểm tra: trang check-in load, trang walk-in (khám vãng lai) load.
"""
from selenium import webdriver
import function_test as ft

driver = webdriver.Chrome()

print("=== TEST RECEPTIONIST (LE TAN / THU NGAN) ===\n")

ft.login_as_receptionist(driver)

pages = [
    {
        "path": "/receptionist/check-in",
        "label": "Trang check-in benh nhan",
        "selector": "main, table, [class*='check'], input",
        "expected": True,
    },
    {
        "path": "/receptionist/walk-in",
        "label": "Trang dang ky kham vang lai (walk-in)",
        "selector": "main, form, input, [class*='walk']",
        "expected": True,
    },
    {
        "path": "/receptionist/long-term-patients",
        "label": "Trang benh nhan dieu tri lau dai",
        "selector": "main, table, [class*='patient']",
        "expected": True,
    },
]

for item in pages:
    ft.navigate_to(driver, item["path"])
    result = ft.wait_for_any(driver, item["selector"].split(", "))
    ft.print_result(item["label"], result, item["expected"])

ft.logout(driver)

# Test: Role Patient không vào được trang receptionist
ft.login_as_patient(driver)
driver.get("http://localhost:5173/receptionist/check-in")
ft.wait_url_stable(driver)
blocked = "/receptionist/" not in driver.current_url or "/login" in driver.current_url
ft.print_result("Patient khong vao duoc trang /receptionist/check-in", blocked, True)

ft.logout(driver)
driver.quit()
