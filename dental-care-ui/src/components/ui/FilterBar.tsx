// FilterBar — khung filter chuẩn dùng chung toàn app
// Dùng FilterBar làm wrapper, các sub-component bên dưới để đặt từng loại filter
// Width cố định được kiểm soát tại đây, trang không tự set width nữa

import type { ReactNode } from "react";

// Khung ngoài — card p-3, flex wrap, gap đều
interface FilterBarProps {
  children: ReactNode;
}
export default function FilterBar({ children }: FilterBarProps) {
  return (
    <div className="card p-3">
      <div className="flex flex-wrap items-center gap-3">
        {children}
      </div>
    </div>
  );
}

// Ô nhập tìm kiếm + nút Tìm — cố định w-80
interface FilterSearchProps {
  value: string;
  onChange: (v: string) => void;
  onSearch?: () => void;
  placeholder?: string;
}
export function FilterSearch({
  value,
  onChange,
  onSearch,
  placeholder = "Tìm kiếm...",
}: FilterSearchProps) {
  return (
    <div className="flex gap-2 w-80 shrink-0">
      <input
        type="text"
        className="form-input flex-1 text-sm"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onSearch?.()}
      />
      {onSearch && (
        <button
          type="button"
          onClick={onSearch}
          className="btn btn-secondary text-sm shrink-0"
        >
          Tìm
        </button>
      )}
    </div>
  );
}

// Lọc ngày — cố định w-40
interface FilterDateProps {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
}
export function FilterDate({ label, value, onChange, min, max }: FilterDateProps) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      {label && (
        <span className="text-[13px] font-medium text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
          {label}
        </span>
      )}
      <input
        type="date"
        className="form-input w-40"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

// Lọc select (trạng thái, loại, ...) — cố định w-44
interface FilterSelectOption {
  value: string | number;
  label: string;
}
interface FilterSelectProps {
  value: string | number;
  onChange: (v: string) => void;
  options: FilterSelectOption[];
  label?: string;
}
export function FilterSelect({ value, onChange, options, label }: FilterSelectProps) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      {label && (
        <span className="text-[13px] font-medium text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
          {label}
        </span>
      )}
      <select
        className="form-input w-44"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// Nút phụ trong filter bar (ví dụ: "Xoá ngày", "Làm mới")
interface FilterActionProps {
  label: string;
  onClick: () => void;
  variant?: "secondary" | "danger";
}
export function FilterAction({ label, onClick, variant = "secondary" }: FilterActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`btn text-xs py-1.5 px-3 shrink-0 ${
        variant === "danger" ? "btn-danger" : "btn-secondary"
      }`}
    >
      {label}
    </button>
  );
}
