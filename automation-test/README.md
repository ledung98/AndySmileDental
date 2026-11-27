# Bộ kiểm thử tự động AndySmileDental

Bộ test gồm 15 script kiểm thử API (thư mục `api`) và 3 script kiểm thử giao diện bằng Selenium (thư mục `ui`).
Mỗi script là một chức năng, trình bày theo dạng bảng testcase: đầu vào, kết quả mong đợi, kết quả thực tế.
Bộ Selenium cũ được giữ trong `_cu` để tham khảo, không còn chạy.

## Yêu cầu

- Python 3.10 trở lên, `pip install requests selenium`
- Backend chạy tại `http://localhost:8080` (hoặc truyền `--base-url`)
- Script giao diện cần thêm Frontend tại `http://localhost:5173` và Chrome cùng chromedriver khớp phiên bản

## Cách chạy

Chạy từ thư mục gốc workspace.

```powershell
python .\automation-test\run_all.py
```

```powershell
python .\automation-test\run_all.py --only 05 08 15
```

```powershell
python .\automation-test\run_all.py --ui --concurrency
```

```powershell
python .\automation-test\api\08_THANHTOAN_OFFLINE.py
```

Tùy chọn của `run_all.py`:

| Tùy chọn | Ý nghĩa |
|---|---|
| `--only 01 05` | Chỉ chạy các file có tiền tố này |
| `--skip 01 14` | Bỏ qua file (01 và 14 chạy lâu vì phải chờ giới hạn đăng nhập) |
| `--base-url URL` | Chạy với bản deploy, ví dụ staging |
| `--fe-url URL` | Địa chỉ Frontend cho script giao diện |
| `--ui` | Chạy thêm 3 script Selenium |
| `--concurrency` | Chạy thêm 3 script đồng thời trong `doc/tests` |

Kết quả lưu ở `automation-test/test-results/<thời điểm>/`: log từng script, `summary.md` (đưa vào báo cáo kiểm thử) và `summary.json`.
Exit code bằng số script có testcase FAIL.

Biến môi trường:

| Biến | Dùng cho |
|---|---|
| `ANDY_BASE_URL`, `ANDY_FE_URL` | Địa chỉ Backend, Frontend |
| `ANDY_ADMIN_PASSWORD`, `ANDY_DOCTOR_PASSWORD`, `ANDY_RECEPTIONIST_PASSWORD`, `ANDY_PATIENT_PASSWORD` | Mật khẩu tài khoản seed khi chạy với bản deploy (mặc định là mật khẩu seed local) |
| `ANDY_SERVICE_ID` | Dịch vụ bác sĩ A dùng để mở ca, mặc định 1 |
| `REGISTER_TEST_EMAIL` | Email chưa có tài khoản để test OTP ở file 02 |
| `VNPAY_TEST=1` | Bật phần tạo giao dịch VNPay ở file 09 (cần khóa sandbox) |
| `UI_HEADLESS=1` | Chạy Chrome không mở cửa sổ |

## Danh sách file

| File | Mục đích |
|---|---|
| `api/01_DANGNHAP.py` | Đăng nhập 4 vai trò, thông báo lỗi chung, sai 3 lần chờ 30 giây, Admin không bị khóa lâu, đăng xuất (S5) |
| `api/02_DANGKY_OTP.py` | Ràng buộc dữ liệu đăng ký, số điện thoại đã dùng, nhập sai OTP quá 3 lần (S3) |
| `api/03_PHANQUYEN.py` | Ma trận vai trò và endpoint: 401 khi chưa đăng nhập, 403 khi sai vai trò |
| `api/04_LICH_BACSI.py` | Bác sĩ đăng ký ca, Admin duyệt hoặc từ chối, bệnh nhân chỉ thấy ca đã duyệt |
| `api/05_DAT_LICH.py` | Đặt lịch, ca đầy trả 409, mỗi hồ sơ một lịch hoạt động, giờ kết thúc đúng, hủy lịch (001, 003) |
| `api/06_CHECKIN_HANGDOI.py` | Check-in, Idempotency-Key, số thứ tự hàng đợi, walk-in, ưu tiên, chuyển bác sĩ |
| `api/07_KHAM_BENH.py` | Tiếp nhận, phiếu khám, sơ đồ răng, quyền của bác sĩ phụ trách (C7), hoàn tất không thu |
| `api/08_THANHTOAN_OFFLINE.py` | Luồng thu POST_EXAM và PRE_PROCEDURE, chỉ lễ tân và Admin được thu, không thu trùng, hủy hóa đơn |
| `api/09_VNPAY.py` | IPN kiểm chữ ký, tạo giao dịch VNPay, chặn thu OFFLINE và hủy hóa đơn khi đang chờ VNPay |
| `api/10_HOSO_BENHNHAN.py` | Hồ sơ người thân, không xóa hồ sơ chính, bệnh nhân khác không đọc được dữ liệu (IDOR) |
| `api/11_ADMIN_QUANLY.py` | Dịch vụ, phòng, nhân viên: chỉ Admin được tạo, sửa, xóa; ràng buộc dữ liệu |
| `api/12_THONGKE.py` | Dashboard 4 vai trò, tham số ngoài giới hạn, doanh thu khoảng có và không có dữ liệu |
| `api/13_DANHGIA.py` | Chỉ đánh giá buổi khám đã xong của mình, điểm 1 đến 5, mỗi buổi một lần |
| `api/14_BAOMAT.py` | Giới hạn phân trang, lỗi không lộ stack trace, token cũ mất hiệu lực sau đổi mật khẩu, rate limit 429 (S2, S6, S7) |
| `api/15_E2E_TOAN_QUY_TRINH.py` | Toàn bộ vòng nghiệp vụ từ bác sĩ đăng ký ca tới bệnh nhân đánh giá, kiểm tra trạng thái sau từng bước |
| `ui/ui_01_dangnhap.py` | Đăng nhập trên giao diện theo bảng dữ liệu, chặn mở trang trái vai trò, đăng xuất |
| `ui/ui_02_dat_lich.py` | Bệnh nhân đặt lịch qua 4 bước trên `/booking`, đối chiếu bằng API |
| `ui/ui_03_checkin_thu_tien.py` | Lễ tân check-in và thu tiền mặt trên giao diện, đối chiếu bằng API |

Trạng thái testcase: `PASS`, `FAIL`, `SKIP` (môi trường không chạy được, có ghi lý do) và `KNOWN` (lỗi đã biết, đã có trong kế hoạch, hiện chỉ có quy tắc đến trễ BR-007).

## Dữ liệu test

- Script chỉ gọi API, không chạy SQL ghi dữ liệu. Mỗi script in câu SELECT chỉ đọc để đối chiếu database khi cần.
- Mỗi lần chạy tạo dữ liệu mới và không xóa: ca khám, hồ sơ người thân `AUTO ...` của bệnh nhân seed, bệnh nhân walk-in, booking, hóa đơn.
  Lịch tương lai được hủy, booking hôm nay được hoàn tất hoặc cho rời hàng đợi để không treo trên màn hình.
- Ca hôm nay của bác sĩ A được tạo trong khung 06:00 đến 22:00, mỗi ca 30 phút. Một ngày chạy toàn bộ khoảng 2 lần là hết khung trống;
  khi đó đổi `ANDY_DOCTOR_PHONE` sang bác sĩ khác cùng khoa với dịch vụ `ANDY_SERVICE_ID`.
- File 01, 11 và 14 tạo tài khoản nhân viên thử qua API Admin, cuối script khóa và tắt các tài khoản này.
- Endpoint đăng nhập bị giới hạn 10 request mỗi phút theo IP. Script tự chờ khi gặp 429 nên chạy toàn bộ mất khoảng 10 đến 15 phút.

## Kiểm tra tay (không tự động được)

1. S1: đăng ký tài khoản bằng số điện thoại của một bệnh nhân walk-in nhưng email khác. Sau khi nhập OTP thật,
   tài khoản mới không được gắn vào hồ sơ walk-in đó.
2. VNPay trên staging: lễ tân bấm Thu tiền, chọn App ngân hàng, quét QR bằng app sandbox, thanh toán thành công.
   Màn hình quầy tự chuyển sang Thu tiền thành công, hóa đơn PAID, phương thức VNPAY. Ghi lại mã giao dịch VNPay.
3. VNPay thanh toán thất bại hoặc hủy: hóa đơn vẫn PENDING, lễ tân tạo lại mã được.
