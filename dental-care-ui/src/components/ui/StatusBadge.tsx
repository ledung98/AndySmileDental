// Component badge trạng thái dùng chung — nhận label và variant, map sang class CSS
// Mỗi trang tự lo phần map số → props trước khi truyền vào, component không biết về domain

// Các variant khớp với class .badge đã định nghĩa trong index.css
export type BadgeVariant = "default" | "success" | "warning" | "danger" | "neutral" | "info" | "brand" | "muted";

interface StatusBadgeProps {
  label: string;
  variant?: BadgeVariant;
}

const VARIANT_CLASS: Record<BadgeVariant, string> = {
  default: "badge",
  success: "badge badge-success",
  warning: "badge badge-warning",
  danger: "badge badge-danger",
  neutral: "badge badge-neutral",
  info: "badge badge-info",
  brand: "badge badge-brand",
  muted: "badge badge-muted",
};

export default function StatusBadge({ label, variant = "default" }: StatusBadgeProps) {
  return <span className={VARIANT_CLASS[variant]}>{label}</span>;
}
