// Component phân trang dùng chung — 2 row:
// Row 1: dropdown chọn số dòng (góc phải) — chỉ render khi có onPageSizeChange
// Row 2: text "Hiển thị X–Y trong Z" (trái) và nút điều hướng trang (phải)
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

interface PaginationProps {
  // Trang hiện tại — 0-indexed (khớp với Spring Pageable)
  page: number;
  // Tổng số trang
  totalPages: number;
  // Tổng số phần tử — để tính và hiển thị "Hiển thị X–Y trong Z"
  totalElements: number;
  // Nhãn đơn vị — ví dụ "hóa đơn", "bệnh nhân", "kế hoạch"
  itemLabel?: string;
  // Callback khi chuyển trang
  onPageChange: (newPage: number) => void;
  // Số dòng mỗi trang — cần để tính X–Y và hiển thị dropdown
  pageSize?: number;
  // Callback khi đổi số dòng — nếu truyền thì row dropdown mới xuất hiện
  onPageSizeChange?: (newSize: number) => void;
}

// Tính danh sách số trang hiển thị — window tối đa 5 số, kèm "..." ở 2 đầu khi cần
// Cấu trúc: [trangđầu] [...] [cur-1] [cur] [cur+1] [...] [trangcuối]
function getPageWindow(currentPage: number, totalPages: number): (number | "...")[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }

  const WINDOW = 1;
  let start = Math.max(1, currentPage - WINDOW);
  let end = Math.min(totalPages - 2, currentPage + WINDOW);

  // Đảm bảo luôn có đủ 3 số ở giữa (khi ở đầu hoặc cuối dãy)
  if (end - start < WINDOW * 2) {
    if (start === 1) end = Math.min(totalPages - 2, start + WINDOW * 2);
    else start = Math.max(1, end - WINDOW * 2);
  }

  const pages: (number | "...")[] = [0];
  if (start > 1) pages.push("...");
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 2) pages.push("...");
  pages.push(totalPages - 1);
  return pages;
}

export default function Pagination({
  page,
  totalPages,
  totalElements,
  itemLabel = "kết quả",
  onPageChange,
  pageSize = 10,
  onPageSizeChange,
}: PaginationProps) {
  // Không render nếu dữ liệu chưa load xong hoặc không có phần tử
  // Guard NaN/undefined: nếu bất kỳ giá trị số nào chưa xác định thì không render
  if (!totalElements || !Number.isFinite(totalElements) || totalElements === 0) return null;
  if (!Number.isFinite(totalPages) || totalPages < 1) return null;
  if (!Number.isFinite(page) || page < 0) return null;

  const pageNumbers = getPageWindow(page, totalPages);
  const isFirst = page === 0;
  const isLast = page >= totalPages - 1;

  // Tính chỉ số dòng đang hiển thị — 1-indexed cho người dùng
  const from = page * pageSize + 1;
  const to = Math.min((page + 1) * pageSize, totalElements);

  return (
    <div className="flex flex-col gap-2">
      {/* Row 1: dropdown số dòng — chỉ hiện khi có onPageSizeChange */}
      {onPageSizeChange && (
        <div className="flex justify-end">
          <div className="flex items-center gap-2 text-sm text-neutral-500">
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="form-input py-1 px-2 text-sm w-auto"
            >
              {PAGE_SIZE_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s} dòng
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Row 2: info trái + điều hướng phải */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-neutral-500">
        {/* Bên trái: text mô tả dòng hiện tại */}
        <span>
          Hiển thị{" "}
          <span className="font-medium text-neutral-700">{from}</span>
          –
          <span className="font-medium text-neutral-700">{to}</span>{" "}
          trong{" "}
          <span className="font-medium text-neutral-700">{totalElements}</span>{" "}
          {itemLabel}
        </span>

        {/* Bên phải: điều hướng trang — chỉ render khi có hơn 1 trang */}
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              className="btn btn-secondary py-1 px-2"
              disabled={isFirst}
              onClick={() => onPageChange(0)}
              title="Trang đầu"
            >
              <ChevronsLeft size={14} />
            </button>

            <button
              className="btn btn-secondary py-1 px-2"
              disabled={isFirst}
              onClick={() => onPageChange(page - 1)}
              title="Trang trước"
            >
              <ChevronLeft size={14} />
            </button>

            {pageNumbers.map((p, i) =>
              p === "..." ? (
                <span
                  key={`ellipsis-${i}`}
                  className="px-1 text-neutral-400 select-none text-xs"
                >
                  ...
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => onPageChange(p as number)}
                  className={`btn btn-sm px-2.5 py-1 ${
                    p === page ? "btn-primary" : "btn-secondary"
                  }`}
                >
                  {(p as number) + 1}
                </button>
              ),
            )}

            <button
              className="btn btn-secondary py-1 px-2"
              disabled={isLast}
              onClick={() => onPageChange(page + 1)}
              title="Trang sau"
            >
              <ChevronRight size={14} />
            </button>

            <button
              className="btn btn-secondary py-1 px-2"
              disabled={isLast}
              onClick={() => onPageChange(totalPages - 1)}
              title="Trang cuối"
            >
              <ChevronsRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
