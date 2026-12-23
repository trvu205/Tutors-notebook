/**
 * ============================================================
 * FILE: frontend/src/layouts/TeacherLayout.jsx (Teacher Dashboard Shell)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Khung bố cục bao bọc toàn bộ các trang chức năng của Giáo viên.
 *    - Chỉ khai báo menu điều hướng (nhóm theo nghiệp vụ); phần khung Sidebar/Topbar/Outlet
 *      dùng chung qua `components/AppShell.jsx`.
 *    - Gắn nút chat Trợ lý AI (AiChatWidget) nổi ở góc phải dưới — chỉ dành cho giáo viên.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: AppShell, components/icons, PageHelpButton, AiChatWidget.
 *    - Cung cấp cho: Tất cả các route con của giáo viên trong App.jsx (`/teacher/*`).
 *    - Luồng dữ liệu: Giáo viên điều hướng qua menu ➔ URL thay đổi ➔ Outlet render trang tương ứng.
 * ============================================================
 */
import AppShell from "../components/AppShell";
import PageHelpButton from "../components/PageHelpButton";
import AiChatWidget from "../components/AiChatWidget";
import { IconGrid, IconUsers, IconBook, IconNote, IconCalendar, IconMoney, IconSettings, IconKey, IconChart } from "../components/icons";

const NAV_GROUPS = [
  {
    items: [{ to: "/teacher/dashboard", label: "Tổng quan", icon: IconGrid, end: true }],
  },
  {
    label: "Lớp học",
    items: [
      { to: "/teacher/students", label: "Học sinh", icon: IconUsers, detailLabel: "Hồ sơ học sinh" },
      { to: "/teacher/sessions", label: "Buổi học", icon: IconCalendar },
      { to: "/teacher/assignments", label: "Bài tập", icon: IconNote, detailLabel: "Chi tiết bài tập" },
      { to: "/teacher/scores", label: "Điểm số", icon: IconChart },
    ],
  },
  {
    label: "Quản lý",
    items: [
      { to: "/teacher/tuition", label: "Học phí", icon: IconMoney },
    ],
  },
  { items: [{ to: "/teacher/help", label: "Hướng dẫn", icon: IconBook }] },
];

// Mục trong menu tài khoản (góc phải topbar) — ít dùng nên không chiếm chỗ ở sidebar
const MENU_ITEMS = [
  { to: "/teacher/account", label: "Tài khoản & mật khẩu", icon: IconKey },
  { to: "/teacher/settings", label: "Cài đặt phiếu học phí", icon: IconSettings },
];

export default function TeacherLayout() {
  return (
    <AppShell navGroups={NAV_GROUPS} menuItems={MENU_ITEMS} roleLabel="Giáo viên" tagline="Sổ quản lý lớp" homePath="/teacher/dashboard" pageHelp={<PageHelpButton />}>
      {/* Trợ lý AI chỉ dành cho giáo viên (BE chặn STUDENT gọi /api/ai/**) nên chỉ gắn ở layout này */}
      <AiChatWidget />
    </AppShell>
  );
}
