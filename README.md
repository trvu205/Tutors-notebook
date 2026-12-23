# Tutor Management

Ứng dụng web giúp gia sư quản lý học sinh, buổi học, bài tập, điểm số và học phí. Có giao diện riêng cho giáo viên và học sinh.

## Tính năng

- **Giáo viên**: quản lý học sinh và môn học, lịch dạy theo tuần, giao và chấm bài tập, bảng điểm, nhận xét, học phí kèm mã QR thanh toán, hồ sơ lỗi sai và kế hoạch buổi dạy.
- **Học sinh**: xem lịch học, nộp bài tập, theo dõi điểm và nhận xét.
- **AI (tùy chọn, dùng Gemini)**: tạo bài tập, hỗ trợ chấm bài, tổng hợp tiến bộ, trò chuyện hỗ trợ. Không có API key thì ứng dụng vẫn chạy, chỉ các nút AI bị khóa.
- Đăng nhập bằng tài khoản hoặc Google (tùy chọn).

## Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Backend | Java 17, Spring Boot 4, Spring Security + JWT, Spring Data JPA, MySQL 8 |
| Frontend | React 19, Vite 8, React Router, Axios |

## Chạy trên máy

Yêu cầu: JDK 17 trở lên, Node.js 22.12 trở lên, Docker (hoặc MySQL 8 cài sẵn).

### 1. Backend

```bash
cd backend
cp .env.example .env        # điền JWT_SECRET: chuỗi ngẫu nhiên từ 32 byte
docker compose up -d        # khởi động MySQL
./mvnw spring-boot:run      # Windows: .\mvnw.cmd spring-boot:run
```

API chạy tại `http://localhost:8080/api`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Mở `http://localhost:5173` và đăng ký tài khoản giáo viên. Tài khoản học sinh do giáo viên cấp.

## Kiểm thử

```bash
cd backend && ./mvnw test                      # dùng H2, không cần MySQL
cd frontend && node --test tests/*.test.js
```

## Cấu trúc

```
backend/    API Spring Boot (cấu hình, Google, deploy: xem backend/README.md)
frontend/   Giao diện React (xem frontend/README.md)
```

Không commit file `.env`; mọi khóa và mật khẩu chỉ đặt qua biến môi trường.
