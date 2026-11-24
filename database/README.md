# Bản chụp cấu trúc database

`schema.sql` là bản chụp cấu trúc PostgreSQL hiện tại của dự án. File được xuất ở chế độ chỉ lấy schema, không chứa bản ghi dữ liệu. Không đặt dữ liệu mẫu hoặc migration SQL riêng trong thư mục này.

## Xuất lại từ database local

Trong pgAdmin, chọn database local, bấm chuột phải và chọn **Backup**. Đặt **Format** là **Plain**, **Filename** là đường dẫn tuyệt đối tới `database/schema.sql`. Trong **Data Options**, bật **Only schemas**; trong **Do not save**, bật **Owner** và **Privileges**. Kiểm tra tiến trình Backup thành công trước khi dùng file.

Lệnh `pg_dump` tương đương, chạy từ thư mục gốc dự án và thay tên người dùng, tên database nếu cần:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" --schema-only --no-owner --no-privileges -Fp -h localhost -p 5432 -U "TEN_USER_DB" -W -d "AndySmileDental" -f ".\database\schema.sql"
```

`-W` yêu cầu nhập mật khẩu tại dấu nhắc. Không ghi mật khẩu vào lệnh hoặc file trong Git. Trước khi commit, kiểm tra `schema.sql` có các lệnh tạo cấu trúc và không có `INSERT INTO`, `COPY ... FROM stdin` hoặc `SELECT pg_catalog.setval(...)` để nạp dữ liệu.

## Nạp vào Neon

Chỉ nạp toàn bộ `schema.sql` vào **database Neon rỗng**. Người dùng tự thực hiện thao tác này sau khi xác nhận đúng database đích. Ví dụ với `psql`, chạy từ thư mục gốc dự án và thay thông tin kết nối bằng thông tin của database Neon rỗng:

```powershell
$env:PGSSLMODE = "require"
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -X -v ON_ERROR_STOP=1 -h "HOST_NEON" -p 5432 -U "USER_NEON" -W -d "DB_NEON" -f ".\database\schema.sql"
```

Nếu bản chụp đã chứa cấu trúc từ các thay đổi từng áp dụng ở local, không chạy lại các thay đổi đó trên Neon. Sửa và push `schema.sql` **không tự cập nhật** database Neon đang chạy. Khi cấu trúc thay đổi về sau, người dùng áp dụng thay đổi tương ứng trên Neon, rồi xuất lại bản chụp từ local để đồng bộ file trong Git. Không nạp lại toàn bộ bản chụp vào database Neon đã có cấu trúc và dữ liệu.
