// Component chọn số dòng mỗi trang — đặt giữa FilterBar và bảng, tự căn phải
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

interface PageSizeSelectProps {
  value: number;
  onChange: (newSize: number) => void;
}

export default function PageSizeSelect({ value, onChange }: PageSizeSelectProps) {
  return (
    <div className="flex justify-end items-center gap-2 text-sm text-neutral-500 w-fit ml-auto">
      <span className="whitespace-nowrap">Hiển thị</span>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="form-input py-1 px-2 text-sm w-auto"
      >
        {PAGE_SIZE_OPTIONS.map((s) => (
          <option key={s} value={s}>
            {s} dòng
          </option>
        ))}
      </select>
    </div>
  );
}
