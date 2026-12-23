// Ánh xạ ngữ cảnh nhỏ để nút ? không phải tải toàn bộ nội dung hướng dẫn.
export function getTeacherHelpSection(pathname) {
  const path = pathname.replace(/\/+$/, "");
  if (/^\/teacher\/students\/[^/]+$/.test(path)) return "student-profile";
  if (/^\/teacher\/assignments\/[^/]+$/.test(path)) return "assignments";
  const routes = { dashboard: "dashboard", students: "students", sessions: "sessions", assignments: "assignments", scores: "scores", tuition: "tuition", settings: "settings", account: "account" };
  return routes[path.split("/")[2]] || "quick-start";
}
