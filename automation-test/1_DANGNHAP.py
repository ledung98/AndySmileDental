"""
Test chức năng: Đăng nhập bằng số điện thoại và mật khẩu
Kiểm tra các trường hợp: đúng, sai mật khẩu, sai số điện thoại, từng role.
"""
from selenium import webdriver
import function_test as ft

driver = webdriver.Chrome()

data = [
    # Đăng nhập đúng - Admin
    {
        "phone": "0900000001",
        "password": "Admin@123",
        "label": "Admin login dung thong tin",
        "expected": True,
    },
    # Đăng nhập đúng - Doctor
    {
        "phone": "0911111333",
        "password": "Doctor@123",
        "label": "Doctor login dung thong tin",
        "expected": True,
    },
    # Đăng nhập đúng - Receptionist
    {
        "phone": "0868688888",
        "password": "Receptionist@123",
        "label": "Receptionist login dung thong tin",
        "expected": True,
    },
    # Đăng nhập đúng - Patient BN01
    {
        "phone": "0901111010",
        "password": "andy@123",
        "label": "Patient BN01 login dung thong tin",
        "expected": True,
    },
    # Sai mật khẩu
    {
        "phone": "0900000001",
        "password": "SaiMatKhau123",
        "label": "Admin login sai mat khau",
        "expected": False,
    },
    # Số điện thoại không tồn tại
    {
        "phone": "0999999999",
        "password": "Admin@123",
        "label": "So dien thoai khong ton tai",
        "expected": False,
    },
    # Mật khẩu rỗng
    {
        "phone": "0901111001",
        "password": "",
        "label": "Mat khau rong",
        "expected": False,
    },
]

print("=== TEST DANG NHAP ===\n")
for item in data:
    # ft.login() da dung WebDriverWait noi bo (doi URL roi /login), khong can sleep them o day
    result = ft.login(driver, item["phone"], item["password"])
    ft.print_result(item["label"], result, item["expected"])
    ft.logout(driver)

driver.quit()
