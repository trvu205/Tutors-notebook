# Frontend

Giao diện React + Vite cho Tutor's Notebook.

## Lệnh

```bash
npm install
npm run dev                    # http://localhost:5173
npm run build                  # xuất ra dist/
npm run lint
node --test tests/*.test.js
```

## Biến môi trường

Đặt trong `frontend/.env.local` (không commit):

| Biến | Ý nghĩa | Mặc định |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Địa chỉ API backend | `http://localhost:8080/api` |
| `VITE_GOOGLE_CLIENT_ID` | Client ID đăng nhập Google (tùy chọn) | trống |
