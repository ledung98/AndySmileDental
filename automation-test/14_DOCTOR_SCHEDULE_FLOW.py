"""
Test chức năng: Luồng đặt lịch đầy đủ (Bác sĩ tạo ca -> Admin duyệt -> Bệnh nhân đặt lịch 4 bước)

Mỗi lần chạy tạo một khung giờ MỚI chưa tồn tại (không tái dùng slot cũ), nên slot luôn còn trống.

Phase 1 [API]: Bác sĩ đăng nhập, tạo lịch làm việc (confirmStatus = PENDING)
Phase 2 [API]: Bác sĩ logout (session riêng), Admin đăng nhập và duyệt đúng lịch vừa tạo
Phase 3 [API]: Kiểm tra slot vừa duyệt xuất hiện ở endpoint public
Phase 4 [Selenium]: Bệnh nhân đăng nhập, đặt lịch 4 bước đúng bác sĩ, đúng ngày, đúng giờ vừa tạo
Phase 5 [API]: Kiểm tra chéo, slot maxSlots=1 đã bị giữ nên public không còn trả slot đó

Exit code khác 0 nếu có bất kỳ bước nào FAIL, để run_all.py báo đúng.
"""
import json
import sys
import time
from datetime import date, timedelta

import requests
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

import function_test as ft

BASE_API = "http://localhost:8080/api"

DOCTOR_PHONE = "0911111333"
DOCTOR_PASS = "Doctor@123"
DOCTOR_NAME_KEYWORD = ("bích", "bich")
ADMIN_PHONE = "0900000001"
ADMIN_PASS = "Admin@123"
PATIENT_PHONE = "0901111009"
PATIENT_PASS = "andy@123"
SERVICE_ID = 1
SERVICE_NAME_KEYWORD = "tổng quát"

failed = []


def check(label, ok):
    """In kết quả một bước và ghi nhận nếu FAIL"""
    ft.print_result(label, bool(ok), True)
    if not ok:
        failed.append(label)


def api_login(session, identifier, password):
    """Đăng nhập qua REST API"""
    resp = session.post(f"{BASE_API}/auth/login", json={
        "identifier": identifier,
        "password": password
    }, timeout=10)
    if resp.status_code != 200:
        raise RuntimeError(f"Login that bai ({identifier}): {resp.status_code} {resp.text[:200]}")
    return resp


def create_free_slot(doctor_session):
    """Tạo slot 30 phút chưa bị trùng, thử từng khung giờ trong 7 ngày tới"""
    for offset in range(1, 8):
        work_date = (date.today() + timedelta(days=offset)).strftime("%Y-%m-%d")
        for hour in range(8, 17):
            for minute in (0, 30):
                start = f"{hour:02d}:{minute:02d}:00"
                end = f"{hour:02d}:30:00" if minute == 0 else f"{hour + 1:02d}:00:00"
                resp = doctor_session.post(f"{BASE_API}/doctor/schedules", json={
                    "serviceId": SERVICE_ID,
                    "workDate": work_date,
                    "startTime": start,
                    "endTime": end,
                    "maxSlots": 1
                }, timeout=10)
                if resp.status_code in (200, 201):
                    data = resp.json().get("data", {})
                    return work_date, data.get("doctorScheduleId"), data.get("doctorStaffId"), start[:5]
                if resp.status_code != 409:
                    raise RuntimeError(f"Tao lich loi: {resp.status_code} {resp.text[:200]}")
    raise RuntimeError("Het khung gio trong 7 ngay toi")


def public_has_slot(work_date, doctor_staff_id, slot_time):
    """Kiểm tra endpoint public có trả slot đúng giờ không"""
    params = {"serviceId": SERVICE_ID, "workDate": work_date}
    if doctor_staff_id:
        params["doctorStaffId"] = doctor_staff_id
    resp = requests.get(f"{BASE_API}/public/booking/slots", params=params, timeout=10)
    if resp.status_code != 200:
        return False
    data = resp.json().get("data", [])
    return isinstance(data, list) and any(slot_time in json.dumps(s) for s in data)


def scroll_and_click(driver, element):
    """Cuộn phần tử vào giữa màn hình rồi click, fallback JS nếu bị chặn"""
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", element)
    time.sleep(1.2)
    try:
        element.click()
    except Exception:
        driver.execute_script("arguments[0].click();", element)


def click_card_with_text(driver, keywords, timeout=10):
    """Chờ rồi click card có text chứa một trong các keyword"""
    if isinstance(keywords, str):
        keywords = (keywords,)
    end_time = time.time() + timeout
    cards = []
    while time.time() < end_time:
        cards = driver.find_elements(By.CSS_SELECTOR, "[class*='card']")
        matches = [
            el for el in cards
            if any(k in (el.get_attribute("textContent") or "").lower() for k in keywords)
        ]
        if matches:
            scroll_and_click(driver, matches[-1])
            return True
        time.sleep(0.5)
    print(f"  Khong thay card chua {keywords}. Cac card hien co ({len(cards)}):")
    for el in cards[:10]:
        print(f"    - {(el.get_attribute('textContent') or '').strip()[:80]!r}")
    return False


def click_by_xpath(driver, xpath, timeout=10):
    """Chờ phần tử theo xpath xuất hiện, enable rồi click"""
    try:
        el = WebDriverWait(driver, timeout).until(
            EC.presence_of_element_located((By.XPATH, xpath)))
        WebDriverWait(driver, timeout).until(lambda d: el.is_enabled())
        scroll_and_click(driver, el)
        return True
    except Exception as e:
        print(f"  Khong click duoc {xpath}: {type(e).__name__}")
        return False


def set_react_date(driver, date_input, value):
    """Gán giá trị cho input date của React qua native setter"""
    driver.execute_script("""
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(arguments[0], arguments[1]);
        arguments[0].dispatchEvent(new Event('input', { bubbles: true }));
        arguments[0].dispatchEvent(new Event('change', { bubbles: true }));
    """, date_input, value)


def select_first_profile_card(driver, timeout=8):
    """Click chọn profile card đầu tiên trong Step 4.
    BookingFlowStep4Confirm render grid card profile, nút submit disabled khi chua chon profile.
    Can click card truoc khi submit."""
    end_time = time.time() + timeout
    while time.time() < end_time:
        # Tim tat ca button trong grid chon profile (khong phai nut Quay lai / Xac nhan dat lich)
        btns = driver.find_elements(By.XPATH,
            "//button[not(contains(normalize-space(.), 'Xác nhận')) and not(contains(normalize-space(.), 'Quay lại')) "
            "and not(contains(normalize-space(.), 'Tạo hồ sơ')) and .//div[contains(@class,'rounded-full')]]")
        if btns:
            scroll_and_click(driver, btns[0])
            time.sleep(0.5)
            return True
        time.sleep(0.5)
    print("  Khong tim thay profile card de chon")
    return False


print("=== TEST DOCTOR SCHEDULE FLOW (14) ===\n")

work_date = None
schedule_id = None
doctor_staff_id = None
slot_time = None

# Phase 1: Bác sĩ tạo lịch làm việc mới
print("  Phase 1: Bac si tao lich lam viec")
try:
    doctor_session = requests.Session()
    api_login(doctor_session, DOCTOR_PHONE, DOCTOR_PASS)
    work_date, schedule_id, doctor_staff_id, slot_time = create_free_slot(doctor_session)

    if not doctor_staff_id:
        profile = doctor_session.get(f"{BASE_API}/doctor/profile", timeout=10)
        if profile.status_code == 200:
            pdata = profile.json().get("data", {})
            doctor_staff_id = pdata.get("staffId") or pdata.get("id")
    print(f"  Slot moi: {work_date} {slot_time}, scheduleId={schedule_id}, doctorStaffId={doctor_staff_id}\n")
except Exception as e:
    print(f"  Exception: {e}\n")
check("Phase 1: Bac si tao slot moi thanh cong", schedule_id)

# Phase 2: Admin duyệt lịch
print("  Phase 2: Admin duyet lich")
approved = False
if schedule_id:
    try:
        admin_session = requests.Session()
        api_login(admin_session, ADMIN_PHONE, ADMIN_PASS)
        resp = admin_session.patch(f"{BASE_API}/admin/schedules/{schedule_id}/approve", timeout=10)
        approved = resp.status_code == 200
        if not approved:
            print(f"  {resp.status_code} {resp.text[:300]}\n")
    except Exception as e:
        print(f"  Exception: {e}\n")
check("Phase 2: Admin duyet lich thanh cong", approved)

# Phase 3: Kiểm tra slot xuất hiện ở endpoint public
print("  Phase 3: Verify slot public")
slot_visible = bool(approved) and public_has_slot(work_date, doctor_staff_id, slot_time)
check(f"Phase 3: Public tra ve slot {slot_time} ngay {work_date}", slot_visible)

# Phase 4: Bệnh nhân đặt lịch qua UI
print("  Phase 4: Benh nhan dat lich qua UI")
if not slot_visible:
    check("Phase 4: Bo qua vi slot chua hien o public", False)
else:
    driver = webdriver.Chrome()
    wait = WebDriverWait(driver, 10)
    try:
        check("Phase 4: Benh nhan dang nhap", ft.login(driver, PATIENT_PHONE, PATIENT_PASS))
        ft.navigate_to(driver, "/booking")

        check("Phase 4 - Step 1: Chon dich vu Kham tong quat",
              click_card_with_text(driver, SERVICE_NAME_KEYWORD))

        date_ok = False
        try:
            date_input = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "input[type='date']")))
            set_react_date(driver, date_input, work_date)
            time.sleep(2)
            date_ok = True
        except Exception as e:
            print(f"  Loi doi ngay: {e}")
        check(f"Phase 4 - Step 2: Doi ngay sang {work_date}", date_ok)
        check("Phase 4 - Step 2: Chon dung bac si Bich",
              click_card_with_text(driver, DOCTOR_NAME_KEYWORD))

        slot_ok = click_by_xpath(
            driver, f"//button[contains(normalize-space(.), '{slot_time}')]")
        check(f"Phase 4 - Step 3: Chon dung slot {slot_time}", slot_ok)

        step4_ok = False
        try:
            wait.until(EC.presence_of_element_located(
                (By.XPATH, "//h2[contains(normalize-space(.), 'Xác nhận đặt lịch')]")))
            step4_ok = True
        except Exception:
            pass
        check("Phase 4 - Step 4: Hien trang xac nhan", step4_ok)

        # Chon profile card truoc khi submit — nut submit bi disabled khi chua chon profile
        # BookingFlowStep4Confirm: isPatient && !selectedProfileId -> disabled
        time.sleep(2)  # cho FE tai xong danh sach profile
        select_first_profile_card(driver)
        time.sleep(0.5)

        # Click nut submit — sau khi chon profile thi nut moi duoc enable
        click_by_xpath(
            driver, "//button[contains(normalize-space(.), 'Xác nhận đặt lịch')]")

        # BookingFlowSuccess hien thi h2 "Đặt lịch thành công!"
        success = False
        try:
            wait.until(EC.presence_of_element_located(
                (By.XPATH, "//*[contains(text(),'thành công') or contains(text(),'Thành công')]")))
            success = True
        except Exception:
            pass
        check("Phase 4 - Submit dat lich thanh cong", success)
    except Exception as e:
        check(f"Phase 4: Exception Selenium: {e}", False)
    finally:
        ft.logout(driver)
        driver.quit()

    # Phase 5: Slot đã bị giữ, public không còn trả slot này
    time.sleep(1)
    check("Phase 5: Slot da bi giu sau khi dat (public khong con tra slot)",
          not public_has_slot(work_date, doctor_staff_id, slot_time))

print("\n=== KET QUA TONG HOP ===")
if failed:
    print(f"  {len(failed)} buoc FAIL:")
    for name in failed:
        print(f"    - {name}")
else:
    print("  Tat ca cac buoc deu PASS")

sys.exit(1 if failed else 0)
