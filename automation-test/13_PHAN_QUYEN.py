"""
Test chức năng: Phân quyền cross-role đầy đủ
Kiểm tra tất cả các kịch bản role sai bị chặn khi truy cập route không thuộc quyền.
"""
from selenium import webdriver
from selenium.webdriver.common.by import By
import time
import function_test as ft

driver = webdriver.Chrome()

print("=== TEST PHAN QUYEN CROSS-ROLE ===\n")

# ── DOCTOR cố truy cập route không phải /doctor/* ──
ft.login_as_doctor(driver)

driver.get("http://localhost:5173/admin/dashboard")
time.sleep(2)
blocked = "/admin/dashboard" not in driver.current_url
ft.print_result("[Doctor] Khong vao duoc /admin/dashboard", blocked, True)

driver.get("http://localhost:5173/admin/cashier")
time.sleep(2)
blocked = "/admin/cashier" not in driver.current_url
ft.print_result("[Doctor] Khong vao duoc /admin/cashier", blocked, True)

driver.get("http://localhost:5173/admin/doctors")
time.sleep(2)
blocked = "/admin/doctors" not in driver.current_url
ft.print_result("[Doctor] Khong vao duoc /admin/doctors", blocked, True)

driver.get("http://localhost:5173/receptionist/checkin")
time.sleep(2)
blocked = "/receptionist/checkin" not in driver.current_url
ft.print_result("[Doctor] Khong vao duoc /receptionist/checkin", blocked, True)

driver.get("http://localhost:5173/patient/profiles")
time.sleep(2)
blocked = "/patient/profiles" not in driver.current_url
ft.print_result("[Doctor] Khong vao duoc /patient/profiles", blocked, True)

ft.logout(driver)

# ── RECEPTIONIST cố truy cập route không phải /receptionist/* ──
ft.login_as_receptionist(driver)

driver.get("http://localhost:5173/admin/dashboard")
time.sleep(2)
blocked = "/admin/dashboard" not in driver.current_url
ft.print_result("[Receptionist] Khong vao duoc /admin/dashboard", blocked, True)

driver.get("http://localhost:5173/doctor/dashboard")
time.sleep(2)
blocked = "/doctor/dashboard" not in driver.current_url
ft.print_result("[Receptionist] Khong vao duoc /doctor/dashboard", blocked, True)

driver.get("http://localhost:5173/admin/reports")
time.sleep(2)
blocked = "/admin/reports" not in driver.current_url
ft.print_result("[Receptionist] Khong vao duoc /admin/reports", blocked, True)

ft.logout(driver)

# ── PATIENT cố truy cập route không phải /patient/* ──
ft.login_as_patient(driver)

driver.get("http://localhost:5173/admin/dashboard")
time.sleep(2)
blocked = "/admin/dashboard" not in driver.current_url
ft.print_result("[Patient] Khong vao duoc /admin/dashboard", blocked, True)

driver.get("http://localhost:5173/doctor/dashboard")
time.sleep(2)
blocked = "/doctor/dashboard" not in driver.current_url
ft.print_result("[Patient] Khong vao duoc /doctor/dashboard", blocked, True)

driver.get("http://localhost:5173/receptionist/checkin")
time.sleep(2)
blocked = "/receptionist/checkin" not in driver.current_url
ft.print_result("[Patient] Khong vao duoc /receptionist/checkin", blocked, True)

ft.logout(driver)

# ── ADMIN cố truy cập route không thuộc /admin/* ──
ft.login_as_admin(driver)

driver.get("http://localhost:5173/doctor/dashboard")
time.sleep(2)
blocked = "/doctor/dashboard" not in driver.current_url
ft.print_result("[Admin] Khong vao duoc /doctor/dashboard", blocked, True)

driver.get("http://localhost:5173/patient/bookings")
time.sleep(2)
blocked = "/patient/bookings" not in driver.current_url
ft.print_result("[Admin] Khong vao duoc /patient/bookings", blocked, True)

ft.logout(driver)

# ── Chưa đăng nhập cố vào route protected ──
routes_protected = [
    "/admin/dashboard",
    "/doctor/dashboard",
    "/receptionist/checkin",
    "/patient/profiles",
]

for route in routes_protected:
    driver.get(f"http://localhost:5173{route}")
    time.sleep(2)
    redirected = route not in driver.current_url or "/login" in driver.current_url
    ft.print_result(f"[Guest] Chua dang nhap -> bi redirect khi vao {route}", redirected, True)

driver.quit()
