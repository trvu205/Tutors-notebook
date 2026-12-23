import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Origin của backend (VITE_API_BASE_URL) — chỉ cho phép trang gọi API tới đúng origin này
function apiOrigin(env) {
  try {
    return new URL(env.VITE_API_BASE_URL || 'http://localhost:8080/api').origin
  } catch {
    return 'http://localhost:8080'
  }
}

/**
 * Content-Security-Policy cho bản build (production).
 * Hạn chế thiệt hại nếu có lỗi XSS: chặn script lạ / inline script nên kẻ tấn công khó lấy token trong localStorage
 * và chỉ gửi được request tới backend + Google.
 * - Chỉ gắn khi build: dev server của Vite cần inline script (React Fast Refresh) nên không áp CSP lúc `npm run dev`.
 * - Dạng thẻ <meta> để chạy được trên mọi nơi host tĩnh; frame-ancestors/HSTS phải đặt bằng header ở hosting.
 */
function contentSecurityPolicy(env) {
  const google = 'https://accounts.google.com/gsi/'
  const policy = [
    "default-src 'self'",
    `script-src 'self' ${google}client`,
    // 'unsafe-inline' cho style: thư viện Google Sign-In và html-to-image chèn style động
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com ${google}style`,
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    // html-to-image tải lại CSS/font Google để nhúng vào ảnh phiếu học phí
    `connect-src 'self' ${apiOrigin(env)} ${google} https://fonts.googleapis.com https://fonts.gstatic.com`,
    // blob: = xem trước PDF/ảnh bài nộp trong iframe
    `frame-src 'self' blob: ${google}`,
    "object-src 'self' blob:",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')

  return {
    name: 'tutor-content-security-policy',
    apply: 'build',
    transformIndexHtml() {
      return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }]
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), contentSecurityPolicy(env)],
    build: {
      // Không phát hành source map ra production (tránh lộ mã nguồn gốc)
      sourcemap: false,
      rolldownOptions: {
        output: {
          // Tách thư viện (React, Router, Axios) ra chunk riêng: ít thay đổi giữa các lần deploy
          // nên trình duyệt giữ cache, mỗi lần cập nhật app người dùng chỉ tải lại phần mã của app.
          codeSplitting: {
            groups: [
              { name: 'react-vendor', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/, priority: 20 },
              { name: 'vendor', test: /node_modules[\\/](axios)[\\/]/, priority: 10 },
            ],
          },
        },
      },
    },
  }
})
