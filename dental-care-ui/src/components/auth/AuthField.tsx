// Ô nhập dùng chung cho trang đăng nhập và đăng ký.

// Lỗi nhập liệu hiện ngay dưới ô (id `${id}-error`, input trỏ tới qua aria-describedby); toast chỉ dùng cho lỗi máy chủ
export function AuthField({
  id,
  label,
  icon,
  error,
  children,
}: {
  id: string;
  label: string;
  icon?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink leading-none">
        {label}
      </label>
      <div className="relative">
        {icon && (
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
            <i className={`ph-duotone ${icon} text-dental-400 text-base`}></i>
          </span>
        )}
        {children}
      </div>
      {error && (
        <p id={`${id}-error`} className="flex items-center gap-1 text-[13px] text-danger">
          <i className="ph-bold ph-warning-circle" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

// Lớp CSS của ô nhập, đổi viền khi ô đang lỗi
export const authInputCls = (hasIcon = false, invalid = false) =>
  "bg-surface-raised border text-ink text-sm rounded-xl " +
  (invalid ? "border-danger focus:ring-4 focus:ring-danger/15 " : "border-line focus:ring-4 focus:ring-brand/15 focus:border-brand ") +
  "block w-full h-12 placeholder:text-placeholder outline-none transition-all shadow-xs " +
  (hasIcon ? "pl-10 pr-4" : "px-4");

// Lớp CSS của nút gửi form chính
export const authSubmitCls =
  "w-full h-12 rounded-xl bg-brand hover:bg-brand-hover hover:-translate-y-0.5 hover:shadow-md hover:shadow-dental-700/20 disabled:opacity-60 disabled:translate-y-0 disabled:shadow-none text-on-brand text-sm font-semibold transition-all duration-200 active:scale-[0.99] mt-1";
