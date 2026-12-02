<div align="center">

# 🏥 Hệ thống Đặt lịch Khám bệnh — Bệnh viện Nam Lương Sơn

**Nền tảng web đặt lịch khám trực tuyến, quản lý lịch làm việc bác sĩ, tiếp đón – thanh toán và thống kê cho bệnh viện.**

![Java](https://img.shields.io/badge/Java-17-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.1-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Oracle](https://img.shields.io/badge/Oracle_Database-F80000?logo=oracle&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT_HttpOnly_Cookie-000000?logo=jsonwebtokens&logoColor=white)

</div>

---

## 📖 Giới thiệu

Đây là đồ án xây dựng hệ thống **đặt lịch khám bệnh trực tuyến**, giúp bệnh nhân chủ động chọn **chuyên khoa → ngày khám → khung giờ** phù hợp. Bệnh nhân không trực tiếp chọn bác sĩ; **lễ tân kiểm tra khả năng tiếp nhận và phân công bác sĩ, phòng khám, vị trí chờ** khi lịch phù hợp. Hệ thống cung cấp các cổng làm việc riêng cho **bệnh nhân**, **bác sĩ**, **lễ tân** và **quản trị viên** để vận hành quy trình khám: tiếp nhận, xác nhận lịch, check-in, khám, lập phiếu kết quả, thanh toán và thống kê.

Dự án được tổ chức theo mô hình **monorepo**:

```
datlichkhambenh/
├── backend/    # REST API — Spring Boot 4 + Oracle
└── frontend/   # Giao diện web — React 19 + Vite
```

## ✨ Tính năng chính

### 👤 Bệnh nhân
- Đăng ký / đăng nhập, quản lý hồ sơ cá nhân, đổi mật khẩu.
- Xem danh sách **chuyên khoa**, **bác sĩ**, **dịch vụ y tế**; xem chi tiết bác sĩ.
- **Đặt lịch khám** theo chuyên khoa, ngày và khung giờ còn trống (mỗi khung 30 phút); bệnh nhân không chọn bác sĩ. Lịch hẹn được tiếp nhận và chờ lễ tân xác nhận, phân công bác sĩ phù hợp.
- Xem và **hủy lịch hẹn** của mình; xem **kết quả khám** đã phát hành; xem **lịch sử thanh toán**.

### 🩺 Bác sĩ
- Bảng điều khiển với thống kê cá nhân.
- Xem danh sách lịch hẹn được phân công và thực hiện ca khám.
- Trong quá trình khám, **bác sĩ thêm các dịch vụ phát sinh cần thực hiện** (ví dụ xét nghiệm) vào lượt khám.
- Tự đăng ký **lịch làm việc** theo thứ trong tuần và ca (cả ngày / sáng / chiều / nghỉ).
- Soạn **phiếu kết quả khám** (bản nháp → phát hành) và hoàn thành ca khám.

### 🧾 Lễ tân
- Xem lịch hẹn trong ngày / theo ngày; **xác nhận, từ chối, check-in, đánh dấu vắng mặt**.
- Kiểm tra lịch làm việc và khả năng tiếp nhận của bác sĩ; **phân công bác sĩ, phòng khám và vị trí chờ** cho lịch hẹn phù hợp.
- Đặt lịch hộ bệnh nhân bằng cách chọn bệnh nhân, chuyên khoa, ngày và khung giờ; kiểm tra khả năng tiếp nhận rồi phân công bác sĩ, phòng khám và vị trí chờ.
- **Lập và ghi nhận thanh toán** cho lượt khám theo các phương thức hỗ trợ (tiền mặt, chuyển khoản, thẻ, VNPay).

### 🛠️ Quản trị viên
- Quản lý **người dùng**, **bác sĩ**, **chuyên khoa**, **dịch vụ y tế**.
- Duyệt / điều chỉnh **lịch làm việc** của bác sĩ.
- Xem toàn bộ **phiếu kết quả khám**.
- **Cấu hình hệ thống** (key–value) ngay trên giao diện.
- **Dashboard thống kê**: lượt đặt lịch, doanh thu, tỷ lệ hủy, bác sĩ nổi bật.

## 🔄 Vòng đời lịch hẹn

```mermaid
stateDiagram-v2
    [*] --> PENDING: Bệnh nhân chọn chuyên khoa, ngày và khung giờ
    PENDING --> CONFIRMED: Lễ tân xác nhận và phân công bác sĩ / phòng / vị trí chờ
    PENDING --> CANCELLED: Từ chối / bệnh nhân hủy
    CONFIRMED --> CHECKED_IN: Check-in tại quầy
    CONFIRMED --> CANCELLED: Bệnh nhân hủy
    CONFIRMED --> NO_SHOW: Không đến
    CHECKED_IN --> COMPLETED: Bác sĩ hoàn thành ca khám
    COMPLETED --> [*]
    CANCELLED --> [*]
    NO_SHOW --> [*]
```

## 🏗️ Kiến trúc

```mermaid
flowchart LR
    U[Trình duyệt<br/>React + Vite] -- HTTPS / JSON<br/>Cookie HttpOnly + CSRF --> A[Spring Boot REST API]
    A -- JPA / Hibernate<br/>JDBC ojdbc11 --> D[(Oracle Database)]
```

- **Xác thực:** JWT lưu trong **cookie `HttpOnly`** (`access_token`), phiên **stateless**.
- **Chống CSRF:** cơ chế *double-submit cookie* (`XSRF-TOKEN` ↔ header `X-XSRF-TOKEN`).
- **Phân quyền:** 4 vai trò `PATIENT`, `DOCTOR`, `STAFF`, `ADMIN` — kiểm soát ở cả API (Spring Security) lẫn giao diện (`RequireRole`).
- **Mật khẩu:** băm bằng BCrypt.
- **Khởi tạo admin:** tự tạo tài khoản quản trị lần chạy đầu từ biến cấu hình (`AdminBootstrap`).

## 🧰 Công nghệ sử dụng

| Lớp | Công nghệ |
|---|---|
| Backend | Java 17, Spring Boot 4.1, Spring Web MVC, Spring Security, Spring Data JPA, Bean Validation, JJWT 0.12, Lombok |
| Cơ sở dữ liệu | Oracle Database (ojdbc11), khóa chính sinh bằng **SEQUENCE** |
| Frontend | React 19, React Router 7, Vite 8, Axios, Lucide React, ESLint 10 |
| Build | Maven (Maven Wrapper), npm |

## 📁 Cấu trúc thư mục

<details>
<summary><b>Backend</b> — <code>backend/src/main/java/vn/namluongson/datlichkhambenhv</code></summary>

```
config/security/   # SecurityConfig, JWT filter/provider, cookie, AdminBootstrap
controller/        # REST controllers (Auth, Appointment, Doctor, Payment, Statistics, ...)
domain/
  ├─ entities/     # Appointment, Doctor, Department, Payment, ExamReport, ...
  ├─ enums/        # Role, AppointmentStatus, TimeSlot, ShiftType, PaymentMethod, ...
  ├─ dtos/         # requests / responses
  └─ response/     # ApiResponse, PageResponse
exception/         # BusinessException, GlobalExceptionHandler
repository/        # Spring Data JPA repositories (+ custom DoctorRepositoryImpl)
service/           # interfaces/ + impl/
util/              # tiện ích
```
</details>

<details>
<summary><b>Frontend</b> — <code>frontend/src</code></summary>

```
components/   # common, home, layout
layouts/      # Public, Account, Doctor, Reception, Admin
pages/        # public, auth, patient, doctor, reception, admin, account
services/     # lớp gọi API (api.js + từng service theo nghiệp vụ)
config/       # thông tin bệnh viện
utils/        # date, paging, slug, roleHome, ...
```
</details>

## 🔌 Tổng quan API

> Base URL mặc định khi chạy local: `http://localhost:8080`

| Nhóm | Endpoint tiêu biểu | Quyền |
|---|---|---|
| Xác thực | `GET /auth/csrf`, `POST /auth/login`, `POST /auth/register`, `POST /auth/logout` | Công khai |
| Danh mục | `GET /department/*`, `GET /doctor/*`, `GET /medical-services/*` | Công khai (đọc) · `ADMIN` (ghi) |
| Lịch hẹn | `POST /appointment`, `GET /appointment/available-slots`, `GET /appointment/my`, `POST /appointment/my/{uuid}/cancel` | Bệnh nhân (đặt theo chuyên khoa, ngày, khung giờ; không chọn bác sĩ) |
| Xử lý lịch | `PATCH /appointment/{uuid}/confirm \| check-in \| no-show \| reject \| complete`, `GET /appointment/staff/today`, `GET /appointment/doctor/my` | Lễ tân / Bác sĩ / Admin |
| Giờ làm việc | `POST /doctor-working-hour`, `PUT /doctor-working-hour/my/{dayOfWeek}/{shiftType}`, `PUT /doctor-working-hour/{uuid}/status` | Admin / Bác sĩ |
| Kết quả khám | `POST /exam-reports`, `PATCH /exam-reports/{uuid}/issue`, `GET /exam-reports/doctor/my`, `GET /exam-reports/patient/my` | Bác sĩ / Bệnh nhân |
| Thanh toán | `POST /payments`, `GET /payments/appointment/{uuid}`, `GET /payments/my` | Lễ tân / Bệnh nhân |
| Dịch vụ phát sinh | `/appointment-services/**` | Bác sĩ (thêm dịch vụ trong quá trình khám) |
| Người dùng | `GET/POST/PUT/DELETE /user/**`, `POST /admin/staff`, `GET/PUT /me`, `POST /me/change-password` | Admin / Đã đăng nhập |
| Thống kê | `GET /admin/statistics/appointments \| revenue \| cancellations \| top-doctors` | Admin |
| Cấu hình | `GET/POST/PUT/DELETE /admin/configs` | Admin |

## 🚀 Chạy dự án trên máy cá nhân

### Yêu cầu
- **JDK 17+**
- **Node.js 20+** và npm
- Một **Oracle Database** truy cập được 

### 1. Clone

```bash
git clone https://github.com/AnhLove/datlichkhambenh.git
cd datlichkhambenh
```

### 2. Backend

Tạo file `backend/src/main/resources/application.properties`

```properties
server.port=8080

# --- Oracle ---
spring.datasource.url=jdbc:oracle:thin:@//<HOST>:1521/<SERVICE_NAME>
spring.datasource.username=<DB_USER>
spring.datasource.password=<DB_PASSWORD>

# --- JWT ---
jwt.secret=<chuoi-bi-mat-dai-it-nhat-32-ky-tu>
jwt.expiration=86400000

# --- CORS & Cookie ---
app.cors.allowed-origins=http://localhost:5173
app.auth.cookie-secure=false
app.auth.cookie-same-site=Lax

# --- Tài khoản admin khởi tạo lần đầu ---
app.bootstrap.admin-email=admin@example.com
app.bootstrap.admin-phone=0900000000
app.bootstrap.admin-password=<mat-khau-tu-8-ky-tu>
```

Chạy:

```bash
cd backend
./mvnw spring-boot:run        # Windows: mvnw.cmd spring-boot:run
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env          # VITE_API_BASE_URL=http://localhost:8080
npm install
npm run dev                   # http://localhost:5173
```

## ⚙️ Biến môi trường

| Biến (Spring property) | Tương đương biến môi trường | Ý nghĩa |
|---|---|---|
| `spring.datasource.url` | `SPRING_DATASOURCE_URL` | Chuỗi kết nối JDBC Oracle |
| `spring.datasource.username` | `SPRING_DATASOURCE_USERNAME` | Tài khoản DB |
| `spring.datasource.password` | `SPRING_DATASOURCE_PASSWORD` | Mật khẩu DB |
| `jwt.secret` | `JWT_SECRET` | Khóa ký JWT |
| `jwt.expiration` | `JWT_EXPIRATION` | Thời hạn token (ms) |
| `app.cors.allowed-origins` | `APP_CORS_ALLOWED_ORIGINS` | Danh sách origin frontend được phép |
| `app.auth.cookie-secure` | `APP_AUTH_COOKIE_SECURE` | `true` khi chạy HTTPS |
| `app.auth.cookie-same-site` | `APP_AUTH_COOKIE_SAME_SITE` | `Lax` / `None` / `Strict` |
| `app.bootstrap.admin-*` | `APP_BOOTSTRAP_ADMIN_EMAIL/PHONE/PASSWORD` | Tài khoản admin khởi tạo |
| *(frontend)* `VITE_API_BASE_URL` | — | URL gốc của API |

## ☁️ Triển khai

- **Backend:** đóng gói thành file JAR bằng `./mvnw clean package -DskipTests`, chạy bằng `java -jar backend/target/*.jar` (cần JDK 17+ và biến môi trường như bảng trên).
- **Frontend:** build tĩnh bằng `npm run build` (thư mục `dist/`), có thể host trên bất kỳ dịch vụ tĩnh nào.
- Khi frontend và backend khác domain, cookie xác thực và CSRF cần được cấu hình cẩn thận: cookie `XSRF-TOKEN` do backend đặt phải đọc được từ frontend, vì vậy nên đặt hai bên sau cùng một domain (reverse proxy) hoặc dùng subdomain cùng domain gốc.

## 🗺️ Định hướng phát triển

- [ ] Tích hợp cổng thanh toán trực tuyến (VNPay) cho bệnh nhân
- [ ] Gửi email / SMS nhắc lịch hẹn
- [ ] Script khởi tạo schema Oracle (DDL + sequence) và dữ liệu mẫu
- [ ] CI/CD (GitHub Actions) và kiểm thử tự động
- [ ] Tài liệu API với OpenAPI / Swagger

## 👨‍💻 Tác giả

**Trần Văn Tuấn Anh** — [@AnhLove](https://github.com/AnhLove)

Đồ án phục vụ học tập. Mọi góp ý xin gửi qua [Issues](https://github.com/AnhLove/datlichkhambenh/issues).
