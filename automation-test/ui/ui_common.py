"""Hàm Selenium dùng chung cho 3 script kiểm thử giao diện.

Định vị phần tử bằng text hiển thị và placeholder thay cho XPath tuyệt đối, nên đổi bố cục không làm hỏng test.
Ứng dụng lưu JWT trong cookie httpOnly, nên đăng xuất bằng cách xóa cookie chứ không chỉ xóa localStorage.

Biến môi trường:
    ANDY_FE_URL     địa chỉ Frontend, mặc định http://localhost:5173
    UI_HEADLESS=1   chạy Chrome không mở cửa sổ (dùng cho CI)
"""

import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from selenium import webdriver  # noqa: E402
from selenium.common.exceptions import TimeoutException  # noqa: E402
from selenium.webdriver.common.by import By  # noqa: E402
from selenium.webdriver.support import expected_conditions as EC  # noqa: E402
from selenium.webdriver.support.ui import WebDriverWait  # noqa: E402

import config  # noqa: E402

WAIT = 15


def new_driver():
    """Mở Chrome, bật chế độ không cửa sổ khi đặt UI_HEADLESS=1."""
    options = webdriver.ChromeOptions()
    if os.environ.get("UI_HEADLESS") == "1":
        options.add_argument("--headless=new")
    options.add_argument("--window-size=1400,900")
    driver = webdriver.Chrome(options=options)
    driver.implicitly_wait(0)
    return driver


def literal(text):
    """Đưa chuỗi vào XPath an toàn kể cả khi có dấu nháy."""
    if "'" not in text:
        return f"'{text}'"
    parts = text.split("'")
    return "concat(" + ", \"'\", ".join(f"'{p}'" for p in parts) + ")"


def wait_for(driver, xpath, timeout=WAIT, clickable=False):
    """Chờ phần tử theo XPath xuất hiện (hoặc bấm được) rồi trả về phần tử."""
    condition = EC.element_to_be_clickable if clickable else EC.presence_of_element_located
    return WebDriverWait(driver, timeout).until(condition((By.XPATH, xpath)))


def text_visible(driver, text, timeout=WAIT):
    """Trả True nếu trang hiển thị đoạn text trong thời gian chờ."""
    try:
        wait_for(driver, f"//*[contains(normalize-space(.), {literal(text)})]", timeout)
        return True
    except TimeoutException:
        return False


def click_button(driver, text, timeout=WAIT):
    """Bấm nút đầu tiên đang bật có chứa text."""
    xpath = f"//button[not(@disabled) and contains(normalize-space(.), {literal(text)})]"
    element = wait_for(driver, xpath, timeout, clickable=True)
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", element)
    element.click()
    return element


def type_into(driver, placeholder, value, timeout=WAIT):
    """Gõ vào ô nhập có placeholder bắt đầu bằng chuỗi cho trước."""
    element = wait_for(driver, f"//input[starts-with(@placeholder, {literal(placeholder)})]", timeout, clickable=True)
    element.clear()
    element.send_keys(value)
    return element


def set_react_value(driver, element, value):
    """Gán giá trị cho input do React quản lý (ví dụ input type=date) và phát sự kiện input, change."""
    driver.execute_script(
        "const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;"
        "setter.call(arguments[0], arguments[1]);"
        "arguments[0].dispatchEvent(new Event('input', {bubbles: true}));"
        "arguments[0].dispatchEvent(new Event('change', {bubbles: true}));",
        element, value)


def wait_url_contains(driver, fragment, timeout=WAIT):
    """Chờ URL chứa đoạn đường dẫn mong đợi."""
    try:
        WebDriverWait(driver, timeout).until(lambda d: fragment in d.current_url)
        return True
    except TimeoutException:
        return False


def logout(driver):
    """Xóa cookie JWT và bộ nhớ trình duyệt để phiên sau sạch."""
    driver.get(config.FE_URL + "/login")
    driver.delete_all_cookies()
    driver.execute_script("window.localStorage.clear(); window.sessionStorage.clear();")


def login(driver, phone, password):
    """Đăng nhập qua form. Trả True nếu rời khỏi trang /login trong thời gian chờ."""
    logout(driver)
    driver.get(config.FE_URL + "/login")
    type_into(driver, "0356761818 hoặc", phone)
    type_into(driver, "Nhập mật khẩu", password)
    wait_for(driver, "//button[@type='submit']", clickable=True).click()
    try:
        WebDriverWait(driver, 8).until(lambda d: "/login" not in d.current_url)
        return True
    except TimeoutException:
        return False


def pause(seconds=0.6):
    """Chờ ngắn cho hiệu ứng chuyển bước của giao diện."""
    time.sleep(seconds)
