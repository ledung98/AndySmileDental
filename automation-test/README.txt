ANDYSMILEDENTAL - AUTOMATION TEST SUITE
========================================

YEU CAU MOI TRUONG
------------------
- Python 3.9+
- selenium           : pip install selenium
- ChromeDriver       : phải khớp phiên bản Chrome đang cài
  (Tải tại https://chromedriver.chromium.org)
- App đang chạy tại  : http://localhost:5173  (Vite dev server)
- API backend chạy tại: http://localhost:8080 (hoặc port đã cấu hình)


CHAY TOAN BO TEST 1 LAN
-----------------------
  cd D:\Tieu-luan-chuyen-nganh\AndySmileDental\automation-test
  python run_all.py

  Tuy chon:
    python run_all.py --skip 13          # Bo qua file 13 (phan quyen, chay lau)
    python run_all.py --only 7 8 9       # Chi chay file 7, 8, 9
    python run_all.py --only 14          # Chi chay luong end-to-end dat lich

  Exit code = so file bi FAIL (0 = tat ca pass, dung duoc trong CI/CD)
  Moi file tra exit code 1 neu co it nhat 1 buoc FAIL (xu ly trong function_test.print_result)


CHAY TUNG FILE
--------------
  python 1_DANGNHAP.py
  python 7_CHECKIN_FLOW.py
  ... (tuong tu cho cac file khac)


CHUAN BI 2 BOOKING DE TEST QUEUE UI
-----------------------------------
  python prepare_queue_bookings.py

  Script tu dong tao slot hom nay maxSlots=2, Admin duyet va dat lich cho
  0901111001, 0901111002. Script dung truoc buoc check-in de nguoi test tu
  thao tac tren /receptionist/checkin va quan sat thong bao, Queue UI.


DANH SACH FILE TEST
-------------------
  File                      Nghiep vu kiem tra
  -----------------------------------------------------------------
  1_DANGNHAP.py             Dang nhap / Dang xuat / Sai mat khau
  2_QUANLY_BENHNHAN.py      Quan ly benh nhan (admin xem, loc, tim)
  3_DAT_LICH.py             Dat lich hen (kiem tra co ban)
  4_KHAMBENH_BACSI.py       Bac si xem danh sach kham (co ban)
  5_ADMIN_DASHBOARD.py      Dashboard admin cac trang load
  6_RECEPTIONIST.py         Le tan cac trang load, phan quyen co ban
  7_CHECKIN_FLOW.py         Le tan check-in benh nhan, walk-in step1
  8_DOCTOR_WORKFLOW.py      Bac si kham chi tiet: phieu kham, ServiceOrder
  9_INVOICE_THANHTOAN.py    Cashier: tab invoice, quyen truy cap theo role
  10_PATIENT_PROFILE.py     Patient: ho so, lich hen, lich su kham, TreatmentPlan
  11_BOOKING_FLOW.py        (DA NGUNG, khong con trong run_all.py, thay bang file 14)
  12_QUANLY_BACSI.py        Admin them/sua/xem chi tiet bac si
  13_PHAN_QUYEN.py          Cross-role: 4 role x nhieu route -> tat ca bi chan dung
  14_DOCTOR_SCHEDULE_FLOW.py  Luong end-to-end: Bac si tao ca -> Admin duyet -> Benh nhan dat lich 4 buoc


TAI KHOAN TEST MAC DINH (function_test.py)
------------------------------------------
  Role          Phone          Password
  Admin         0900000001     Admin@123
  Doctor        0911111333     Doctor@123
  Receptionist  0868688888     Receptionist@123
  Patient       0901111010     andy@123


HELPER FUNCTION (function_test.py)
-----------------------------------
  login(driver, phone, password)     -> bool
  login_as_admin(driver)             -> bool
  login_as_doctor(driver, phone?)    -> bool
  login_as_receptionist(driver)      -> bool
  login_as_patient(driver, phone?)   -> bool
  logout(driver)                     clear localStorage & sessionStorage
  navigate_to(driver, path)          driver.get(BASE_URL + path)
  element_exists(driver, by, value)  -> bool
  get_table_row_count(driver)        -> int
  fill_input(driver, selector, val)
  click_button_with_text(driver, text) -> bool
  print_result(label, result, expected) in mau xanh/do


GHI CHU
-------
- Moi file test tu mo va tu dong dong Chrome (driver.quit() o cuoi).
- run_all.py chay moi file nhu 1 process doc lap qua subprocess,
  dam bao session Chrome sach giua cac test.
- File 13_PHAN_QUYEN.py chay kha lau (login nhieu lan) ~3-5 phut,
  co the --skip 13 khi test nhanh.
- Cac test co noi dung phu thuoc du lieu seed (bac si, booking...).
  Dam bao database da duoc seed truoc khi chay.
