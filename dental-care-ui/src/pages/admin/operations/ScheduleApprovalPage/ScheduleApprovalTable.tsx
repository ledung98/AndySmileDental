// Bảng danh sách lịch chờ duyệt: skeleton, empty state, rows và phân trang
import Pagination from "../../../../components/ui/Pagination";
import type { DoctorScheduleResponse } from "../../../../types/schedule";

const fmtDate = (d: string) => {
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
};

const fmtTime = (t: string) => t.slice(0, 5);

const RowSkeleton = () => (
  <tr className="animate-pulse">
    <td>
      <div className="h-4 w-4 rounded bg-neutral-100" />
    </td>
    <td>
      <div className="h-3 w-28 rounded bg-neutral-100" />
    </td>
    <td>
      <div className="h-3 w-20 rounded bg-neutral-100" />
    </td>
    <td>
      <div className="h-3 w-24 rounded bg-neutral-100" />
    </td>
    <td>
      <div className="h-3 w-16 rounded bg-neutral-100" />
    </td>
    <td>
      <div className="h-3 w-16 rounded bg-neutral-100" />
    </td>
    <td>
      <div className="h-3 w-20 rounded bg-neutral-100" />
    </td>
    <td>
      <div className="flex gap-2">
        <div className="h-7 w-16 rounded-xl bg-neutral-100" />
        <div className="h-7 w-16 rounded-xl bg-neutral-100" />
      </div>
    </td>
  </tr>
);

interface ScheduleApprovalTableProps {
  schedules: DoctorScheduleResponse[];
  loading: boolean;
  isInitialLoad: boolean;
  expiredOnly: boolean;
  page: number;
  pageSize: number;
  totalPages: number;
  totalElements: number;
  selectedIds: Set<string>;
  allPageSelected: boolean;
  approvingId: string | null;
  rejectSubmitting: boolean;
  bulkSubmitting: boolean;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onApprove: (id: string) => void;
  onRejectTarget: (schedule: DoctorScheduleResponse) => void;
  onPageChange: (page: number) => void;
}

export default function ScheduleApprovalTable({
  schedules,
  loading,
  isInitialLoad,
  expiredOnly,
  page,
  pageSize,
  totalPages,
  totalElements,
  selectedIds,
  allPageSelected,
  approvingId,
  rejectSubmitting,
  bulkSubmitting,
  onToggleSelect,
  onToggleSelectAll,
  onApprove,
  onRejectTarget,
  onPageChange,
}: ScheduleApprovalTableProps) {
  return (
    <div className="space-y-3">
      {/* Bảng — overflow-x-auto để scroll ngang, không dùng overflow-hidden để tránh clip pagination */}
      <div className="card p-0 overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th className="w-10">
                <input
                  type="checkbox"
                  checked={allPageSelected}
                  onChange={onToggleSelectAll}
                  disabled={loading || schedules.length === 0}
                  className="cursor-pointer"
                />
              </th>
              <th>Bác sĩ</th>
              <th className="hidden md:table-cell">Khoa</th>
              <th>Ngày</th>
              <th>Giờ</th>
              <th className="hidden sm:table-cell">Dịch vụ</th>
              <th className="text-center">Slot</th>
              <th>Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-50">
            {/* Lần đầu load: hiện skeleton */}
            {isInitialLoad && loading &&
              [...Array(5)].map((_, i) => <RowSkeleton key={i} />)}

            {/* Đã có data: giữ rows cũ, mờ khi đang reload — tránh giật DOM */}
            {!isInitialLoad && schedules.map((s) => {
              const isApproving = approvingId === s.doctorScheduleId;
              const isChecked = selectedIds.has(s.doctorScheduleId);
              return (
                <tr
                  key={s.doctorScheduleId}
                  className={`transition-opacity duration-200 ${
                    loading ? "opacity-40" : "opacity-100"
                  } hover:bg-neutral-50 ${isChecked ? "bg-dental-50/30" : ""}`}
                >
                  <td>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => onToggleSelect(s.doctorScheduleId)}
                      className="cursor-pointer"
                      disabled={loading}
                    />
                  </td>
                  <td className="font-medium text-neutral-800">
                    {s.doctorFullName}
                  </td>
                  <td className="text-neutral-600 hidden md:table-cell">
                    {s.departmentName ?? (
                      <span className="text-neutral-300">—</span>
                    )}
                  </td>
                  <td className="text-neutral-600">{fmtDate(s.workDate)}</td>
                  <td className="text-neutral-600">
                    {fmtTime(s.startTime)}–{fmtTime(s.endTime)}
                  </td>
                  <td className="text-neutral-600 hidden sm:table-cell">
                    {s.serviceName}
                  </td>
                  <td className="text-center text-neutral-600">
                    {s.maxSlots}
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      {!expiredOnly && (
                        <button
                          onClick={() => onApprove(s.doctorScheduleId)}
                          disabled={isApproving || rejectSubmitting || bulkSubmitting || loading}
                          className="btn btn-primary btn-sm"
                        >
                          {isApproving ? "..." : "Duyệt"}
                        </button>
                      )}
                      <button
                        onClick={() => onRejectTarget(s)}
                        disabled={isApproving || rejectSubmitting || bulkSubmitting || loading}
                        className="btn btn-danger btn-sm"
                      >
                        Từ chối
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {!isInitialLoad && !loading && schedules.length === 0 && (
              <tr>
                <td colSpan={8}>
                  <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4 my-4">
                    <p className="text-sm font-medium text-neutral-600">
                      {expiredOnly
                        ? "Không có lịch quá hạn nào cần dọn dẹp"
                        : "Không có lịch nào đang chờ duyệt phù hợp điều kiện lọc"}
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Phân trang — tách ra ngoài card để không bị clip bởi overflow */}
      {!isInitialLoad && totalElements > 0 && (
        <div className="px-1">
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            itemLabel="lịch"
            onPageChange={onPageChange}
            pageSize={pageSize}
          />
        </div>
      )}
    </div>
  );
}
