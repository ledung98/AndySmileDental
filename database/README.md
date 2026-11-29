# Database AndySmileDental

Thư mục này đủ để dựng một database mới chạy được dự án, gồm 2 file nạp theo thứ tự:

| Thứ tự | File | Nội dung |
|---|---|---|
| 1 | `schema.sql` | Cấu trúc: 44 bảng, khoá, ràng buộc, chỉ mục. Không có dữ liệu |
| 2 | `seed.sql` | Dữ liệu nền để đăng nhập và test: vai trò, cấu hình, khoa, phòng, dịch vụ, tài khoản demo, lịch bác sĩ |

Backend không đọc hai file này khi chạy. Backend kết nối database theo cấu hình `spring.datasource.*` và chỉ kiểm tra cấu trúc khớp entity (`ddl-auto=validate`). Hai file chỉ dùng khi dựng database mới.

## Dựng database mới

Chỉ nạp vào **database rỗng vừa tạo**. Không chạy vào database local đang dùng hay database Neon đã có dữ liệu.

Nạp bằng `psql` bản 17.6 hoặc 18 trở lên, chạy từ thư mục gốc dự án, thay thông tin kết nối và nhập mật khẩu khi được hỏi. Không mở `schema.sql` bằng Query Tool của pgAdmin: dòng `\restrict` ở đầu file là lệnh riêng của `psql`.

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -X -v ON_ERROR_STOP=1 -h "HOST" -p 5432 -U "USER" -W -d "DB_MOI" -f ".\database\schema.sql"
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -X -v ON_ERROR_STOP=1 -h "HOST" -p 5432 -U "USER" -W -d "DB_MOI" -f ".\database\seed.sql"
```

Với Neon, đặt `$env:PGSSLMODE = "require"` trước hai lệnh trên.

`seed.sql` chạy trong một transaction: lỗi ở đâu thì không ghi gì. Chạy lại cả file vẫn an toàn vì dòng đã có bị bỏ qua và khung lịch trùng giờ không bị tạo thêm. Lịch bác sĩ tính từ **ngày nạp** đến 2 tháng sau, nên muốn có lịch mới thì chạy lại `seed.sql`.

## Dữ liệu trong seed.sql

- 6 khoa, 7 phòng, 19 dịch vụ đang hoạt động (không gồm bản ghi test).
- Lịch đã duyệt cho 18 bác sĩ: Thứ Hai đến Thứ Bảy, 08:00 đến 11:30 và 13:30 đến 17:00, khung 30 phút, mỗi khung tối đa 3 bệnh nhân.
- Không có lịch hẹn, hoá đơn, phiếu khám hay thông báo.

Tài khoản demo (đăng nhập bằng số điện thoại). Mật khẩu chỉ lưu dạng băm trong file; mật khẩu demo được cung cấp riêng, không ghi vào Git.

| Vai trò | Số điện thoại |
|---|---|
| Admin | 0900000001 |
| Lễ tân | 0868688888 |
| Bác sĩ | 0911111333 (Trần Thị Bích), 0911111111, 0911111222, 0908123654, 0900000002, 0900000003, 0900000004, 0909000010, 0909000011, 0901234041, 0901234042, 0901234043, 0901234051, 0901234052, 0901234053, 0901234061, 0901234062, 0901234063 |
| Bệnh nhân | 0901111001 đến 0901111010, mỗi tài khoản một hồ sơ chính |

## Xuất lại schema.sql khi cấu trúc thay đổi

Trong pgAdmin, chọn database local, bấm chuột phải và chọn **Backup**. Đặt **Format** là **Plain**, **Filename** là đường dẫn tuyệt đối tới `database/schema.sql`. Trong **Data Options**, bật **Only schemas**; trong **Do not save**, bật **Owner** và **Privileges**.

Lệnh `pg_dump` tương đương, chạy từ thư mục gốc dự án:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" --schema-only --no-owner --no-privileges -Fp -h localhost -p 5432 -U "TEN_USER_DB" -W -d "AndySmileDental" -f ".\database\schema.sql"
```

**Sau mỗi lần xuất lại**, mở file và sửa dòng `CREATE SCHEMA public;` thành `CREATE SCHEMA IF NOT EXISTS public;`. pg_dump luôn sinh lại dòng này, và trên database mới (đã có sẵn schema `public`) dòng gốc báo lỗi làm `psql` dừng ngay.

Trước khi commit, kiểm tra `schema.sql` không có `INSERT INTO`, `COPY ... FROM stdin` hoặc `SELECT pg_catalog.setval(...)`.

## Cập nhật seed.sql

`seed.sql` được sinh từ database local: xuất các bảng danh mục, nhân viên và bệnh nhân bằng `pg_dump --data-only --column-inserts --on-conflict-do-nothing` ra một file tạm **ngoài thư mục này** (ví dụ `doc/database/seed_raw.sql`), rồi lọc giữ tài khoản demo và bản ghi đang hoạt động. Không đặt bản dump đầy đủ vào `database/`: mọi file `.sql` ở đây đều được đưa lên Git.

## Database Neon đang chạy

Sửa và push các file ở đây **không tự cập nhật** database Neon. Khi cấu trúc thay đổi, áp dụng thay đổi tương ứng trên Neon trước, rồi xuất lại `schema.sql` từ local. Không nạp lại toàn bộ `schema.sql` vào database Neon đã có cấu trúc và dữ liệu.
