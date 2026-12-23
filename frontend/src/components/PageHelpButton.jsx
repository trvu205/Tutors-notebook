import { Link, useLocation } from "react-router-dom";
import { getTeacherHelpSection } from "../help/teacherHelpRoutes";

export default function PageHelpButton() {
  const { pathname } = useLocation();
  if (pathname === "/teacher/help") return null;
  return <Link to={`/teacher/help#${getTeacherHelpSection(pathname)}`} className="btn btn-ghost btn-icon page-help-button"
    aria-label="Hướng dẫn sử dụng trang này" title="Hướng dẫn sử dụng trang này"><span aria-hidden="true">?</span></Link>;
}
