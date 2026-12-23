# Backend

Spring Boot API cho Tutor Management. Cấu hình qua biến môi trường (xem `.env.example`).

## Chạy local

```bash
cp .env.example .env   # rồi điền JWT_SECRET (>= 32 byte ngẫu nhiên)
./mvnw spring-boot:run
```

File upload mặc định lưu ở `backend/uploads/` — chạy từ gốc dự án hay từ `backend/` đều dùng chung thư mục này.

## Đăng ký giáo viên

Giáo viên đăng ký bằng họ tên, email, tài khoản đăng nhập, mật khẩu và số điện thoại (không bắt buộc). Tài khoản được tạo ngay, không cần mã xác minh email. Sau đó có thể đăng nhập bằng tài khoản đăng nhập hoặc email.

### Đăng nhập bằng Google (tùy chọn)

1. Tạo [OAuth client loại Web application](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid) trên Google Cloud. Thêm origin của frontend vào **Authorized JavaScript origins**, ví dụ `http://localhost:5173` hoặc domain HTTPS khi deploy. Dùng chính origin đó làm **Authorized redirect URI** cho bước đổi mã của popup. Đặt `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` ở backend, thêm origin frontend vào `APP_CORS_ALLOWED_ORIGINS`.
2. Đặt `VITE_GOOGLE_CLIENT_ID` bằng cùng Client ID trong `frontend/.env.local` rồi build lại. Giữ Client Secret ở backend.

Lần đầu đăng nhập bằng Google sẽ tạo tài khoản ngay. Nếu email đã có tài khoản mật khẩu, Google không ghi đè tài khoản đó.

Đăng nhập và đăng ký bị giới hạn số lần theo IP; bộ đếm nằm trong RAM của một backend instance. Nếu triển khai sau reverse proxy tin cậy, đặt `FORWARD_HEADERS_STRATEGY=native` để giới hạn theo IP thật của người dùng.

## Múi giờ

Deadline, tháng học phí, giờ nộp bài đều tính theo múi giờ JVM. Ứng dụng tự đặt múi giờ mặc định là
`Asia/Ho_Chi_Minh` (đổi bằng `APP_TIMEZONE`) để không bị lệch 7 tiếng khi server chạy UTC.

> Lưu ý dữ liệu cũ: nếu server trước đây đã chạy ở UTC, các mốc thời gian ghi lúc đó (deadline, giờ nộp…)
> sẽ hiển thị lệch +7 giờ sau khi đổi múi giờ. Kiểm tra lại deadline các bài tập còn hạn sau khi deploy.

## Deploy trên Render (Docker)

File upload (ảnh QR thanh toán, file đề bài, bài nộp) được lưu **trong MySQL** (bảng `stored_files`),
nên không bị mất khi Render restart/deploy và không cần Persistent Disk. Mỗi file tối đa 10 MB
(`FILE_MAX_SIZE_MB`); dung lượng DB tăng theo số file đã tải lên.

File tải lên trước khi chuyển sang lưu DB nằm trên đĩa container, đã mất sau lần restart đầu tiên —
cần tải lại (ví dụ ảnh QR thanh toán). File cũ còn trên đĩa (khi chạy local) vẫn đọc được bình thường.

Biến môi trường bắt buộc: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`,
`APP_CORS_ALLOWED_ORIGINS` (domain frontend).
