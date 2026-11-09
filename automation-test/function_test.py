from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time
import sys
import os
import atexit

BASE_URL = "http://localhost:5173"

# Danh sách nhãn các bước FAIL trong process hiện tại, dùng để đặt exit code khi script kết thúc
_failed_labels = []

# Redirect URL sau khi login thành công tùy theo role
ROLE_HOME = {
    "admin":        f"{BASE_URL}/admin/dashboard",
    "doctor":       f"{BASE_URL}/doctor/dashboard",
    "receptionist": f"{BASE_URL}/receptionist/checkin",
    "patient":      f"{BASE_URL}/patient/profiles",
}


def login(driver: webdriver.Chrome, phone: str, password: str) -> bool:
    """Thực hiện đăng nhập bằng số điện thoại và mật khẩu.
    Trả về True nếu login thành công (URL thay đổi khỏi trang /login), False nếu thất bại.
    Dùng WebDriverWait thay vì sleep cố định vì thời gian phản hồi của API login không ổn định."""
    driver.get(f"{BASE_URL}/login")

    try:
        phone_input = WebDriverWait(driver, 10).until(
            EC.presence_of_element_located((By.CSS_SELECTOR, "input[type='text'], input[name='phone'], input[placeholder*='điện thoại'], input[placeholder*='phone']"))
        )
        phone_input.clear()
        phone_input.send_keys(phone)
    except Exception:
        # fallback: lấy input đầu tiên
        inputs = driver.find_elements(By.TAG_NAME, "input")
        if not inputs:
            return False
        inputs[0].clear()
        inputs[0].send_keys(phone)

    try:
        password_input = driver.find_element(By.CSS_SELECTOR, "input[type='password']")
        password_input.clear()
        password_input.send_keys(password)
    except Exception:
        inputs = driver.find_elements(By.TAG_NAME, "input")
        if len(inputs) < 2:
            return False
        inputs[1].clear()
        inputs[1].send_keys(password)

    login_url = f"{BASE_URL}/login"
    try:
        submit_btn = driver.find_element(By.CSS_SELECTOR, "button[type='submit']")
        submit_btn.click()
    except Exception:
        btns = driver.find_elements(By.TAG_NAME, "button")
        if not btns:
            return False
        btns[-1].click()

    # Đợi URL rời khỏi /login (thành công) hoặc hết timeout (sai thông tin -> ở lại /login)
    try:
        WebDriverWait(driver, 8).until(lambda d: d.current_url.rstrip("/") != login_url)
    except Exception:
        pass

    current_url = driver.current_url.rstrip("/")
    return current_url != login_url


def login_as_admin(driver: webdriver.Chrome) -> bool:
    """Đăng nhập với tài khoản Admin mặc định."""
    return login(driver, "0900000001", "Admin@123")


def login_as_doctor(driver: webdriver.Chrome, phone: str = "0911111333") -> bool:
    """Đăng nhập với tài khoản Doctor. Mặc định dùng BS. đầu tiên trong danh sách test."""
    return login(driver, phone, "Doctor@123")


def login_as_receptionist(driver: webdriver.Chrome) -> bool:
    """Đăng nhập với tài khoản Thu ngân / Lễ tân."""
    return login(driver, "0868688888", "Receptionist@123")


def login_as_patient(driver: webdriver.Chrome, phone: str = "0901111010") -> bool:
    """Đăng nhập với tài khoản Bệnh nhân. Mặc định BN01."""
    return login(driver, phone, "andy@123")


def logout(driver: webdriver.Chrome):
    """Xóa localStorage để đảm bảo phiên cũ không ảnh hưởng test kế tiếp."""
    driver.execute_script("localStorage.clear()")
    driver.execute_script("sessionStorage.clear()")


def navigate_to(driver: webdriver.Chrome, path: str):
    """Điều hướng đến một path trong app, ví dụ '/admin/patients'."""
    driver.get(f"{BASE_URL}{path}")
    time.sleep(1)


def wait_for_url_contains(driver: webdriver.Chrome, keyword: str, timeout: int = 5) -> bool:
    """Chờ URL hiện tại chứa chuỗi keyword. Dùng để xác nhận điều hướng thành công."""
    try:
        WebDriverWait(driver, timeout).until(
            EC.url_contains(keyword)
        )
        return True
    except Exception:
        return False


def element_exists(driver: webdriver.Chrome, by: str, value: str) -> bool:
    """Kiểm tra element có tồn tại trong DOM hay không."""
    try:
        driver.find_element(by, value)
        return True
    except Exception:
        return False


def get_table_row_count(driver: webdriver.Chrome) -> int:
    """Đếm số dòng trong table đầu tiên tìm được trên trang."""
    try:
        rows = driver.find_elements(By.CSS_SELECTOR, "table tbody tr")
        return len(rows)
    except Exception:
        return 0


def fill_input(driver: webdriver.Chrome, selector: str, value: str, by=By.CSS_SELECTOR):
    """Tìm input theo selector rồi nhập giá trị."""
    el = driver.find_element(by, selector)
    el.clear()
    el.send_keys(value)


def click_button_with_text(driver: webdriver.Chrome, text: str) -> bool:
    """Nhấn button đầu tiên có text khớp (không phân biệt hoa thường)."""
    buttons = driver.find_elements(By.TAG_NAME, "button")
    for btn in buttons:
        if text.lower() in btn.text.lower():
            btn.click()
            return True
    return False


def wait_for_any(driver: webdriver.Chrome, selectors: list, timeout: int = 10):
    """Cho mot trong nhieu CSS selector xuat hien trong DOM (khong doi hien thi, vi BookingFlowReveal
    co the giu opacity 0). Dung thay time.sleep khi load trang: tra ve True ngay khi thay phan tu dau tien,
    khong phai cho het timeout nhu sleep co dinh. Tra ve False neu het thoi gian ma khong thay gi."""
    css = ", ".join(selectors)
    try:
        WebDriverWait(driver, timeout).until(
            EC.presence_of_element_located((By.CSS_SELECTOR, css))
        )
        return True
    except Exception:
        return False


def wait_and_click(driver: webdriver.Chrome, by: str, value: str, timeout: int = 10):
    """Cho phan tu duoc click duoc (hien thi va enable) roi click. Tra ve True/False thay vi raise,
    de script goi tiep khong can try/except rieng. Dung cho nut mo modal, nut submit, nut dieu huong."""
    try:
        el = WebDriverWait(driver, timeout).until(
            EC.element_to_be_clickable((by, value))
        )
        el.click()
        return True
    except Exception:
        return False


def wait_url_stable(driver: webdriver.Chrome, timeout: int = 10):
    """Cho React Router dieu huong xong sau khi click hoac submit (URL khong doi them trong 300ms).
    Dung thay time.sleep sau cac thao tac gay chuyen trang, vi thoi gian chuyen trang khong co dau hieu DOM ro rang."""
    try:
        last_url = [None]
        def stable(d):
            cur = d.current_url
            if cur == last_url[0]:
                return True
            last_url[0] = cur
            return False
        WebDriverWait(driver, timeout, poll_frequency=0.3).until(stable)
    except Exception:
        pass


def print_result(label: str, result, expected):
    """In kết quả test với màu xanh nếu pass, đỏ nếu fail. Bước FAIL được ghi nhớ để trả exit code 1 khi script kết thúc."""
    print(f"  {label}")
    print(f"  Expected : {expected}")
    if result == expected:
        print(f"\033[92m  Result   : {result}  PASS\033[0m")
    else:
        print(f"\033[91m  Result   : {result}  FAIL\033[0m")
        _failed_labels.append(label)
    print()


def _exit_with_failure_code():
    """Chạy khi script kết thúc: nếu có bước FAIL thì in tổng hợp và thoát với exit code 1,
    để run_all.py phân biệt được file có bước FAIL với file pass hoàn toàn.
    Dùng os._exit vì sys.exit trong atexit không đổi được exit code."""
    if _failed_labels:
        print(f"\033[91m  === {len(_failed_labels)} BUOC FAIL ===\033[0m")
        for name in _failed_labels:
            print(f"    - {name}")
        sys.stdout.flush()
        os._exit(1)


atexit.register(_exit_with_failure_code)
