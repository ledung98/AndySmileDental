# AndySmileDental

Hệ thống đặt lịch và quản lý phòng khám nha khoa.

## Thông tin sinh viên

| STT | Họ tên | MSSV |
| :-: | --- | :--: |
| 1 | Lê Anh Dũng | 24610001 |

Giảng viên hướng dẫn: ThS. Đoàn Minh Trí

Trường Đại học Công nghệ Kỹ thuật TP.HCM

---

## Các công cụ và công nghệ được sử dụng

- Ngôn ngữ lập trình: Java, TypeScript
- IDE / Text Editor: IntelliJ IDEA, Visual Studio Code
- Database: PostgreSQL
- Back-end: Java Spring Boot 4.x, Spring Security 7.x, JPA/Hibernate
- Front-end: React 18, Vite, Tailwind CSS v4, Zustand, Axios
- Xác thực: JWT, OTP qua email
- Xuất PDF: OpenPDF (font Roboto nhúng, hỗ trợ tiếng Việt)
- Lưu trữ ảnh: Cloudinary

---

## Những tính năng chính

| Người dùng | Chức năng |
| --- | --- |
| Khách (chưa đăng nhập) | Xem trang giới thiệu phòng khám. <br> Xem danh sách và hồ sơ bác sĩ. <br> Đăng ký tài khoản bệnh nhân (xác thực OTP qua email). <br> Đăng nhập. <br> Quên mật khẩu. |
| Bệnh nhân | Đặt lịch khám theo quy trình 4 bước. <br> Quản lý nhiều hồ sơ bệnh nhân trong một tài khoản. <br> Xem lịch sử khám và chi tiết phiếu khám. <br> Xem kế hoạch điều trị (niềng răng, cấy ghép implant). <br> Xem hóa đơn và lịch thanh toán. <br> Đăng xuất. |
| Bác sĩ | Xem và quản lý lịch trực. <br> Tiếp nhận bệnh nhân, lập phiếu khám. <br> Tạo hóa đơn và chọn dịch vụ cho từng lần khám. <br> Tạo kế hoạch điều trị dài hạn. <br> Xuất phiếu khám và hóa đơn PDF. <br> Đăng xuất. |
| Quản trị viên | Quản lý dữ liệu hệ thống: khoa, phòng, dịch vụ, bác sĩ. <br> Quản lý lịch làm việc của bác sĩ (duyệt, từ chối). <br> Xác nhận thanh toán hóa đơn (vai trò thu ngân). <br> Xem thống kê doanh thu và lượt khám. <br> Quản lý tài khoản bệnh nhân. <br> Đăng xuất. |

---

## Yêu cầu cài đặt

- Java 21+
- Node.js 18+
- PostgreSQL
- Maven 3.9+

---

## Cài đặt và chạy

### 1. Tạo database

```sql
CREATE DATABASE "AndySmileDental";
```

Repository hiện không kèm file SQL khởi tạo schema hoặc dữ liệu mẫu. Cần chuẩn bị schema PostgreSQL của dự án trước khi chạy Backend; cấu hình Hibernate đang dùng `ddl-auto=validate` nên ứng dụng không tự tạo bảng.

### 2. Cấu hình Backend

Sửa file `DentalCareAPI/src/main/resources/application-dev.properties`:

```properties
spring.datasource.url=jdbc:postgresql://localhost:5432/AndySmileDental
spring.datasource.username=YOUR_DB_USER
spring.datasource.password=YOUR_DB_PASSWORD

app.jwt.secret=YOUR_JWT_SECRET

spring.mail.username=YOUR_EMAIL
spring.mail.password=YOUR_EMAIL_APP_PASSWORD

cloudinary.cloud-name=YOUR_CLOUD_NAME
cloudinary.api-key=YOUR_API_KEY
cloudinary.api-secret=YOUR_API_SECRET
```

### 3. Chạy Backend

```bash
cd DentalCareAPI
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

Backend chạy tại `http://localhost:8080`.

### 4. Cài đặt và chạy Frontend

```bash
cd dental-care-ui
npm install
npm run dev
```

Frontend chạy tại `http://localhost:5173`.

---

## Cấu trúc thư mục

```
AndySmileDental/
├── DentalCareAPI/                  # Backend Spring Boot
│   └── src/main/java/com/andysmiledental/api/
│       ├── controller/             # REST controller chia theo role (admin, doctor, patient, public_)
│       ├── service/                # Business logic (interfaces + impl)
│       ├── repository/             # Spring Data JPA repositories
│       ├── entity/                 # JPA entities
│       ├── dto/                    # Request/Response DTOs
│       ├── security/               # JWT filter, Spring Security config
│       ├── scheduler/              # Scheduled jobs
│       └── exception/              # Custom exceptions + GlobalExceptionHandler
├── dental-care-ui/                 # Frontend React + TypeScript
│   └── src/
│       ├── api/                    # Axios API calls theo từng domain
│       ├── pages/                  # Trang chia theo role (admin, doctor, patient, public)
│       ├── components/             # Layout và shared components
│       ├── store/                  # Zustand state (authStore)
│       ├── types/                  # TypeScript type definitions
│       └── utils/                  # Utility functions
└── doc/                            # Tài liệu dự án và báo cáo
```

---

## Tài khoản test

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin | admin@andysmiledental.com | Admin@123 |
| Bác sĩ | doctor@andysmiledental.com | Doctor@123 |
| Bệnh nhân | Đăng ký tài khoản mới qua trang chủ | |

> Tài khoản bệnh nhân cần xác thực OTP qua email khi đăng ký.

---

## Một số lưu ý kỹ thuật

- Hệ thống dùng Pessimistic Locking (`PESSIMISTIC_WRITE`) khi đặt lịch để tránh race condition khi nhiều người đặt cùng slot.
- Mọi khoản thu đều đi qua Invoice; không ghi nhận thanh toán trực tiếp vào booking.
- PDF phiếu khám và hóa đơn xuất tại phía server, font Roboto nhúng sẵn để hiển thị đúng tiếng Việt.
- OTP hết hạn sau 5 phút.

---

## Giảng viên hướng dẫn

ThS. Đoàn Minh Trí
