// Component header chuẩn dùng chung toàn app — tiêu đề trang, mô tả, breadcrumb, nút hành động
// Thay thế toàn bộ các kiểu header viết tay khác nhau ở từng trang

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageHeaderProps {
  // Tiêu đề chính của trang — bắt buộc
  title: string;
  // Mô tả ngắn bên dưới tiêu đề — tuỳ chọn
  subtitle?: string;
  // Breadcrumb dạng mảng — tuỳ chọn, ví dụ: [{ label: "Admin" }, { label: "Thu ngân" }]
  breadcrumb?: BreadcrumbItem[];
  // Nút hành động bên phải header — tuỳ chọn, ví dụ nút "Thêm mới"
  action?: React.ReactNode;
}

export default function PageHeader({
  title,
  subtitle,
  breadcrumb,
  action,
}: PageHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        {breadcrumb && breadcrumb.length > 0 && (
          <nav className="text-xs text-neutral-400 mb-1 flex items-center gap-1">
            {breadcrumb.map((item, index) => (
              <span key={index} className="flex items-center gap-1">
                {index > 0 && <span>›</span>}
                {item.href ? (
                  <a
                    href={item.href}
                    className="hover:text-neutral-600 transition-colors"
                  >
                    {item.label}
                  </a>
                ) : (
                  <span className={index === breadcrumb.length - 1 ? "text-neutral-600" : ""}>
                    {item.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-xl font-medium text-neutral-800">{title}</h1>
        {subtitle && (
          <p className="text-sm text-neutral-400 mt-0.5">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
