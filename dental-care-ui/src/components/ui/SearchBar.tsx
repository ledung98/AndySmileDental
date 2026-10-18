// Component ô tìm kiếm dùng chung — input + nút "Tìm" + xử lý phím Enter
// Thay thế các đoạn lặp lại ở mọi trang danh sách (CashierPage, PatientManagementPage, v.v.)
import { Search } from "lucide-react";

interface SearchBarProps {
  // Giá trị hiển thị trong input — được kiểm soát từ bên ngoài
  value: string;
  // Callback mỗi khi người dùng gõ
  onChange: (value: string) => void;
  // Callback khi bấm nút "Tìm" hoặc nhấn Enter
  onSearch: () => void;
  // Placeholder — mặc định "Tìm kiếm..."
  placeholder?: string;
  // Chiều rộng tùy chỉnh — mặc định w-72
  className?: string;
}

export default function SearchBar({
  value,
  onChange,
  onSearch,
  placeholder = "Tìm kiếm...",
  className = "",
}: SearchBarProps) {
  // Nhấn Enter trong input cũng kích hoạt tìm kiếm
  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") onSearch();
  }

  return (
    <div className={`flex gap-2 ${className}`}>
      <div className="relative flex-1 min-w-0">
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
        />
        <input
          type="text"
          className="form-input py-1.5 text-sm w-full"
          style={{ paddingLeft: "2.25rem" }}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
        />
      </div>
      <button
        type="button"
        onClick={onSearch}
        className="btn btn-secondary text-sm py-1.5 px-4 shrink-0"
      >
        Tìm
      </button>
    </div>
  );
}
