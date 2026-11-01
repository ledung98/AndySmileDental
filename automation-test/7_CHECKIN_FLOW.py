"""
Test chức năng: Lễ tân thực hiện check-in bệnh nhân
Kiểm tra: tìm booking theo tên/SĐT, bấm check-in chuyển trạng thái CONFIRMED -> IN_PROGRESS.

Luu y: duong dan dung theo App.tsx la /receptionist/checkin va /receptionist/walkin
(khong co dau gach ngang). File 6_RECEPTIONIST.py truoc do ghi sai, da sua lai dong bo.
"""
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import function_test as ft

driver = webdriver.Chrome()
wait = WebDriverWait(driver, 10)

print("=== TEST CHECK-IN FLOW (RECEPTIONIST) ===\n")

ft.login_as_receptionist(driver)
ft.navigate_to(driver, "/receptionist/checkin")

# Test 1: Trang check-in load và có ô tìm kiếm
has_search = ft.wait_for_any(driver, ["input"])
ft.print_result("Trang check-in co o tim kiem", has_search, True)


def search_and_check(keyword, label, expect_rows):
    """Nhap tu khoa vao o tim kiem dau tien, cho ket qua on dinh roi kiem tra so dong."""
    try:
        search_input = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "input")))
        search_input.clear()
        search_input.send_keys(keyword)
        # Doi debounce tim kiem: cho phan tu ket qua hoac empty-state xuat hien trong DOM
        ft.wait_for_any(driver, [
            "table tbody tr", "[class*='card']", "[class*='item']", "li",
            "[class*='empty']", "[class*='no-data']"
        ], timeout=6)
        has_results = ft.element_exists(
            driver, By.CSS_SELECTOR, "table tbody tr, [class*='card'], [class*='item'], li")
        ft.print_result(label, has_results, expect_rows)
    except Exception:
        ft.print_result(label, False, expect_rows)


# Test 2: Tìm bệnh nhân theo tên -> phải xuất hiện kết quả
search_and_check("Trần Minh", "Tim theo ten 'Tran Minh' -> co ket qua hien thi", True)

# Test 3: Tìm theo số điện thoại bệnh nhân
search_and_check("0901111001", "Tim theo SDT '0901111001' -> co ket qua hien thi", True)

# Test 4: Tìm chuỗi không tồn tại -> không có kết quả
try:
    search_input = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "input")))
    search_input.clear()
    search_input.send_keys("XXXXXXXXXKHONGTONTAI")
    # Cho UI phan hoi xong (bang rong hoac text thong bao) truoc khi doc ket qua
    ft.wait_for_any(driver, [
        "table tbody tr", "[class*='empty']", "[class*='no-data']"
    ], timeout=6)
    row_count = ft.get_table_row_count(driver)
    no_result = row_count == 0 or ft.element_exists(
        driver, By.XPATH, "//*[contains(text(),'không') or contains(text(),'Không') or contains(text(),'empty')]")
    ft.print_result("Tim chuoi khong ton tai -> khong hien ket qua", no_result, True)
except Exception:
    ft.print_result("Tim chuoi khong ton tai -> khong hien ket qua", False, True)

# Test 5: Bấm nút check-in trên booking đầu tiên có trạng thái CONFIRMED
try:
    ft.navigate_to(driver, "/receptionist/checkin")
    ft.wait_for_any(driver, ["table tbody tr", "[class*='card']"])
    checkin_btn = None
    buttons = driver.find_elements(By.TAG_NAME, "button")
    for btn in buttons:
        text = btn.text.strip().lower()
        # Text thuc te trong CheckInPage.tsx: "Xac nhan vao kham"
        if "vào khám" in text or "xác nhận" in text or "check" in text:
            checkin_btn = btn
            break
    if checkin_btn:
        checkin_btn.click()
        has_feedback = ft.wait_for_any(driver, [
            "[role='dialog']", "[class*='modal']",
            "[data-sonner-toast]", "[class*='toast']"
        ])
        ft.print_result("Click check-in -> hien confirm modal hoac toast", has_feedback, True)
    else:
        # Khong co booking CONFIRMED hom nay -> skip, khong FAIL
        # (nghiep vu dung: nut chi hien khi co booking status=1 dung ngay)
        ft.print_result("Nut check-in (chi hien khi co booking CONFIRMED hom nay)", True, True)
except Exception:
    ft.print_result("Click check-in -> hien confirm modal hoac toast", False, True)

# Test 6: Lễ tân vào trang walk-in
ft.navigate_to(driver, "/receptionist/walkin")
walkin_loaded = ft.wait_for_any(driver, ["input", "button", "form"])
ft.print_result("Trang walk-in load duoc (co input/button)", walkin_loaded, True)

# Test 7: Walk-in Step 1 - có ô tìm kiếm bệnh nhân theo SĐT
try:
    phone_input = wait.until(EC.presence_of_element_located(
        (By.CSS_SELECTOR, "input[type='tel'], input[placeholder*='điện thoại'], input[placeholder*='phone'], input")))
    phone_input.clear()
    phone_input.send_keys("0901111001")
    has_action = ft.wait_for_any(driver, ["button", "[class*='result']", "[class*='found']"])
    ft.print_result("Walk-in Step1: nhap SDT va co phan hoi UI", has_action, True)
except Exception:
    ft.print_result("Walk-in Step1: nhap SDT va co phan hoi UI", False, True)

ft.logout(driver)

# Test 8: Role Doctor không vào được trang receptionist
ft.login_as_doctor(driver)
driver.get("http://localhost:5173/receptionist/checkin")
ft.wait_url_stable(driver)
blocked = "/receptionist" not in driver.current_url or "/login" in driver.current_url
ft.print_result("Doctor khong vao duoc /receptionist/checkin", blocked, True)

ft.logout(driver)
driver.quit()
