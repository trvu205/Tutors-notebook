<p align="center">
  <img src="frontend/public/favicon.svg" width="64" height="64" alt="">
</p>

<h1 align="center">Tutor's Notebook</h1>

<p align="center">
  <strong>Sổ tay dạy kèm cho gia sư và học sinh</strong>
</p>

<p align="center">
  Gia sư xếp lịch, giao bài, chấm điểm và theo dõi học phí từng tháng.<br>
  Học sinh có tài khoản riêng để xem lịch, nộp bài và đọc nhận xét.
</p>

<p align="center">
  <a href="https://tutor-notebook.onrender.com/login"><img src="https://img.shields.io/badge/M%E1%BB%9F_%E1%BB%A9ng_d%E1%BB%A5ng-26528F?style=for-the-badge" alt="Mở ứng dụng"></a>
</p>

<p align="center">
  <a href="#trải-nghiệm-hai-vai-trò">Trải nghiệm hai vai trò</a> ·
  <a href="#cài-đặt-và-chạy-cục-bộ">Cài đặt</a> ·
  <a href="#tìm-hiểu-mã-nguồn">Mã nguồn</a>
</p>

[![Trang tổng quan của giáo viên với lịch hôm nay, bài tập sắp đến hạn và học phí trong tháng](docs/screenshots/dashboard.png)](docs/screenshots/dashboard.png)

## Từ lịch dạy đến phiếu học phí

| Lịch dạy | Chấm bài với Gemini | Phiếu học phí |
| :---: | :---: | :---: |
| [![Lịch tuần phân màu theo môn](docs/screenshots/weekly-schedule.png)](docs/screenshots/weekly-schedule.png) | [![Điểm và nhận xét đề xuất cho từng câu](docs/screenshots/ai-grading.png)](docs/screenshots/ai-grading.png) | [![Xem trước phiếu học phí có mã QR](docs/screenshots/tuition-slip.png)](docs/screenshots/tuition-slip.png) |

*Chọn ảnh để xem lớn. Thông tin học sinh, gợi ý chấm bài và mã QR đều là dữ liệu mẫu.*

- **Trước buổi học**, chọn một khung giờ trống trên lịch tuần để thêm buổi dạy. Học sinh có thể xem lịch sắp tới và các buổi đã học.
- **Sau buổi học**, giao bài và đặt hạn nộp. Nếu bật Gemini, giáo viên có thể soạn đề, xem gợi ý điểm từng câu và chỉnh nhận xét trước khi lưu.
- **Cuối tháng**, đối chiếu các buổi đã dạy, xuất phiếu có mã QR dưới dạng ảnh hoặc PDF và ghi nhận khoản đã thu.

## Trải nghiệm hai vai trò

Bạn có thể thử trọn một lượt giao bài, nộp bài và chấm điểm bằng hai cửa sổ trình duyệt.

1. [Đăng ký tài khoản giáo viên](https://tutor-notebook.onrender.com/register), vào **Học sinh → Thêm học sinh**, nhập tên, chọn môn và lưu hồ sơ.
2. Trong danh sách học sinh, chọn **Cấp tài khoản**. Sao chép ngay tên đăng nhập và mật khẩu vì **mật khẩu chỉ hiển thị một lần**. Sau đó, giao bài cho học sinh vừa tạo.
3. Mở ứng dụng trong **cửa sổ ẩn danh**, đăng nhập bằng tài khoản học sinh và nộp bài.
4. Quay lại **cửa sổ giáo viên**, chấm bài và chọn **Lưu điểm**. Mở lại bài tập ở cửa sổ học sinh để xem điểm và nhận xét.

## Công nghệ sử dụng

Tutor's Notebook là dự án cá nhân. Tôi phát triển cả backend và frontend, đồng thời triển khai ứng dụng trên Render.

| Thành phần | Chi tiết |
| --- | --- |
| Backend | Java 17, Spring Boot 4, Spring Security, Spring Data JPA, MySQL 8 |
| Frontend | React 19, Vite 8, React Router 7, Axios |
| Tích hợp tùy chọn | Google Gemini, đăng nhập bằng Google |
| Triển khai | Docker, Render |
| Quy mô | 69 API endpoint, 105 kiểm thử tự động (69 backend, 36 frontend) |

## Cài đặt và chạy cục bộ

Cần JDK 17 trở lên, Node.js 22.12 trở lên và npm. Bạn có thể dùng MySQL 8 có sẵn hoặc chạy MySQL bằng Docker Compose.

### 1. Backend

Từ thư mục gốc, sao chép [tệp cấu hình mẫu](backend/.env.example) nếu chưa có `backend/.env`.

```bash
cd backend
cp .env.example .env
```

Tạo khóa cho JWT rồi dán kết quả vào sau `JWT_SECRET=` trong tệp `backend/.env`.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Chọn một cách kết nối MySQL trong thư mục `backend/`.

- **Docker Compose** — Chạy `docker compose up -d` và chờ MySQL sẵn sàng.
- **MySQL có sẵn** — Tạo cơ sở dữ liệu `tutor_management` và cập nhật các biến `DB_*` trong `.env`.

Khởi động API bằng Maven Wrapper.

```bash
sh ./mvnw spring-boot:run
```

Trên Windows (PowerShell), dùng `.\mvnw.cmd spring-boot:run` để chạy API.

Các bảng được tạo tự động ở lần chạy đầu tiên. Backend đã sẵn sàng khi [localhost:8080/actuator/health](http://localhost:8080/actuator/health) trả về `UP`.

### 2. Frontend

Mở cửa sổ dòng lệnh thứ hai tại thư mục gốc.

```bash
cd frontend
npm ci
npm run dev
```

Ứng dụng chạy tại [localhost:5173](http://localhost:5173).

### 3. Tích hợp tùy chọn

- Để bật **Gemini**, điền `GEMINI_API_KEY` trong `backend/.env` rồi khởi động lại backend.
- Để **đăng nhập bằng Google**, làm theo [hướng dẫn cấu hình OAuth](backend/README.md#đăng-nhập-bằng-google-tùy-chọn).

## Tìm hiểu mã nguồn

<details>
<summary><strong>Đổi đơn giá giữa tháng thì học phí được tính thế nào?</strong></summary>

Giáo viên đã thu **400.000 đ** cho hai buổi học, mỗi buổi 200.000 đ. Sau đó, học sinh học thêm một buổi với giá mới là 300.000 đ.

Khi giáo viên chọn **Thu thêm**, hệ thống cộng 300.000 đ vào khoản đã thu. Tổng tháng là **700.000 đ**. Nếu giáo viên xác nhận lại khi chưa có buổi mới, tổng tiền vẫn giữ nguyên.

Xem cách [`TuitionService.markPaid`](backend/src/main/java/com/example/tutormanagement/service/TuitionService.java) xử lý từng lần thu và [kiểm thử trường hợp thay đổi đơn giá](backend/src/test/java/com/example/tutormanagement/TuitionSettlementIntegrationTests.java).

</details>

| Chức năng | Mã nguồn |
| --- | --- |
| Cấu hình xác thực JWT và phân quyền API | [SecurityConfig.java](backend/src/main/java/com/example/tutormanagement/security/SecurityConfig.java) |
| Quản lý hồ sơ và cấp tài khoản học sinh | [StudentService.java](backend/src/main/java/com/example/tutormanagement/service/StudentService.java) |
| Tính học phí và ghi nhận các lần thu trong tháng | [TuitionService.java](backend/src/main/java/com/example/tutormanagement/service/TuitionService.java) |
| Tạo bản nháp chấm bài với Gemini | [AiGradingService.java](backend/src/main/java/com/example/tutormanagement/service/ai/AiGradingService.java) |
| Kiểm tra và lưu tệp tải lên | [FileStorageService.java](backend/src/main/java/com/example/tutormanagement/service/FileStorageService.java) |
| Điều hướng giao diện theo vai trò | [App.jsx](frontend/src/App.jsx) |
| Gửi yêu cầu API kèm JWT | [axiosClient.js](frontend/src/api/axiosClient.js) |

## Hướng phát triển

- Quản lý thay đổi cấu trúc cơ sở dữ liệu bằng Flyway.
- Phân trang ở backend để giảm lượng dữ liệu tải về trình duyệt.
- Chuyển tệp tải lên từ MySQL sang dịch vụ lưu trữ riêng.
