/**
 * ============================================================
 * FILE: frontend/src/layouts/StudentLayout.jsx (Student Dashboard Shell)
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Khung bố cục giao diện dành riêng cho Học sinh (Student portal).
 *    - Chỉ khai báo menu học sinh; Sidebar/Topbar/Outlet dùng chung qua `components/AppShell.jsx`.
 *    - Menu tài khoản (góc phải) có lối tắt "Đổi mật khẩu" ➔ khối Tài khoản trong trang Hồ sơ.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: AppShell, components/icons.
 *    - Cung cấp cho: Tất cả các route con của học sinh trong App.jsx (`/student/*`).
 *    - Luồng dữ liệu: Học sinh click menu ➔ Outlet hiển thị màn hình tương ứng.
 * ============================================================
 */
import AppShell from "../components/AppShell";
import { IconGrid, IconNote, IconCalendar, IconStar, IconUser, IconKey, IconChart } from "../components/icons";

const NAV_GROUPS = [
  {
    items: [
      { to: "/student/dashboard", label: "Tổng quan", icon: IconGrid, end: true },
      { to: "/student/assignments", label: "Bài tập", icon: IconNote, detailLabel: "Chi tiết bài tập" },
      { to: "/student/sessions", label: "Buổi học", icon: IconCalendar },
      { to: "/student/scores", label: "Điểm số", icon: IconChart },
      { to: "/student/comments", label: "Nhận xét", icon: IconStar },
      { to: "/student/profile", label: "Hồ sơ", icon: IconUser },
    ],
  },
];

// Cùng trang với mục "Hồ sơ" — breadcrumb vẫn lấy nhãn từ menu chính vì mục đó khai báo trước
const MENU_ITEMS = [{ to: "/student/profile", label: "Đổi mật khẩu", icon: IconKey }];

export default function StudentLayout() {
  return <AppShell navGroups={NAV_GROUPS} menuItems={MENU_ITEMS} roleLabel="Học sinh" tagline="Góc học tập" homePath="/student/dashboard" />;
}
