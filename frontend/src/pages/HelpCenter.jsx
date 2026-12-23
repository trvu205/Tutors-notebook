import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { PageHeader, EmptyState } from "../components/ui";
import { IconChevronRight, IconSearch } from "../components/icons";
import { teacherGuide, searchTeacherGuide } from "../help/teacherGuide";
import "../styles/help.css";

// Route này chỉ nằm trong vùng TEACHER đã được ProtectedRoute kiểm tra.
export default function HelpCenter() {
  const { hash } = useLocation();
  const [query, setQuery] = useState("");
  const sections = useMemo(() => searchTeacherGuide(query), [query]);
  const activeId = hash.slice(1) || "quick-start";
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash]);
  const navigateTo = (id) => {
    setQuery("");
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
  };
  return <>
    <PageHeader title="Hướng dẫn sử dụng" description="Dành cho giáo viên. Tìm thao tác cần làm hoặc chọn một mục ở bên dưới." />
    <div className="guide-search panel">
      <label className="field-label" htmlFor="guide-search">Tìm trong hướng dẫn</label>
      <div className="search-input"><IconSearch /><input id="guide-search" type="search" className="input" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      <span className="field-hint" role="status">{query.trim() ? `${sections.length} mục phù hợp` : "Thử tìm “học phí”, “ghi nhiều buổi”, “mật khẩu” hoặc “thêm môn”."}</span>
    </div>
    <div className="guide-layout">
      <nav className="guide-toc panel" aria-label="Mục lục hướng dẫn">
        <h2>Mục lục</h2>
        <ol>{teacherGuide.map((section) => <li key={section.id}>
          <Link to={`#${section.id}`} onClick={() => navigateTo(section.id)} aria-current={activeId === section.id ? "location" : undefined}>{section.title}</Link>
        </li>)}</ol>
      </nav>
      <div className="guide-content">
        {!sections.length && <section className="panel"><EmptyState title="Chưa tìm thấy hướng dẫn phù hợp" description="Thử từ khóa ngắn hơn hoặc chọn mục trong mục lục."
          action={<button type="button" className="btn" onClick={() => setQuery("")}>Xóa tìm kiếm</button>} /></section>}
        {sections.map((section) => <section key={section.id} id={section.id} className="guide-section panel" aria-labelledby={`guide-${section.id}`}>
          <div className="guide-section-heading">
            <div><h2 id={`guide-${section.id}`}>{section.title}</h2><p className="text-sm text-muted">{section.description}</p></div>
            {section.href && <Link to={section.href} className="btn btn-sm">{section.linkLabel || "Mở trang này"}<IconChevronRight /></Link>}
          </div>
          {section.topics.map((topic) => <details className="guide-topic" key={topic.id} open={Boolean(query.trim()) || activeId === section.id}>
            <summary>{topic.title}</summary>
            <div className="guide-topic-body"><ol>{topic.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
              {topic.tip && <p className="guide-tip"><strong>Mẹo: </strong>{topic.tip}</p>}
            </div>
          </details>)}
        </section>)}
      </div>
    </div>
  </>;
}
