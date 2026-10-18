// Thanh hành động hàng loạt — hiện khi có ít nhất 1 lịch được chọn
interface ScheduleApprovalBulkActionsProps {
  selectedCount: number;
  totalElements: number;
  pageSize: number;
  allPageSelected: boolean;
  selectAllCrossPage: boolean;
  fetchingAllIds: boolean;
  expiredOnly: boolean;
  bulkSubmitting: boolean;
  rejectSubmitting: boolean;
  onClearSelection: () => void;
  onSelectAllCrossPage: () => void;
  onBulkApprove: () => void;
  onBulkReject: () => void;
}

export default function ScheduleApprovalBulkActions({
  selectedCount,
  totalElements,
  pageSize,
  allPageSelected,
  selectAllCrossPage,
  fetchingAllIds,
  expiredOnly,
  bulkSubmitting,
  rejectSubmitting,
  onClearSelection,
  onSelectAllCrossPage,
  onBulkApprove,
  onBulkReject,
}: ScheduleApprovalBulkActionsProps) {
  const isDisabled = bulkSubmitting || rejectSubmitting;

  return (
    <div className="card p-3 flex flex-col gap-2 bg-dental-50/40 border-dental-200">
      {/* Dòng đếm số lịch đã chọn và nút bỏ chọn */}
      <div className="flex items-center justify-between">
        <span className="text-sm text-dental-700 font-medium">
          Đã chọn {selectAllCrossPage ? totalElements : selectedCount} lịch
          {selectAllCrossPage && (
            <span className="ml-1 text-xs text-dental-500">(toàn bộ)</span>
          )}
        </span>
        <button
          onClick={onClearSelection}
          disabled={isDisabled}
          className="btn btn-secondary"
        >
          Bỏ chọn
        </button>
      </div>

      {/* Banner chọn tất cả xuyên trang — hiện khi đã tick hết trang hiện tại nhưng chưa chọn all cross-page */}
      {allPageSelected && !selectAllCrossPage && totalElements > pageSize && (
        <div className="flex items-center gap-2 rounded-xl bg-dental-50 border border-dental-200 px-3 py-2 text-sm text-dental-700">
          <span>Đã chọn {pageSize} lịch trên trang này.</span>
          <button
            onClick={onSelectAllCrossPage}
            disabled={fetchingAllIds || isDisabled}
            className="font-medium underline underline-offset-2 hover:text-dental-900 disabled:opacity-50"
          >
            {fetchingAllIds
              ? "Đang tải..."
              : `Chọn tất cả ${totalElements} lịch`}
          </button>
        </div>
      )}

      {/* Nút hành động hàng loạt */}
      <div className="flex gap-2 flex-wrap items-center">
        <button
          onClick={onBulkReject}
          disabled={isDisabled}
          className="btn btn-danger"
        >
          Từ chối {selectAllCrossPage ? totalElements : selectedCount} lịch đã chọn
        </button>
        {!expiredOnly && (
          <button
            onClick={onBulkApprove}
            disabled={isDisabled}
            className="btn btn-primary"
          >
            {bulkSubmitting
              ? "Đang duyệt..."
              : `Duyệt ${selectAllCrossPage ? totalElements : selectedCount} lịch đã chọn`}
          </button>
        )}
        {/* Nút chọn tất cả xuyên trang — luôn hiện khi có nhiều hơn 1 trang và chưa chọn all */}
        {!selectAllCrossPage && totalElements > pageSize && (
          <button
            onClick={onSelectAllCrossPage}
            disabled={fetchingAllIds || isDisabled}
            className="btn btn-secondary text-xs"
          >
            {fetchingAllIds ? "Đang tải..." : `Chọn tất cả ${totalElements} lịch`}
          </button>
        )}
        {/* Khi đã chọn all cross-page, hiện nút quay về chọn trang hiện tại */}
        {selectAllCrossPage && (
          <button
            onClick={onClearSelection}
            disabled={isDisabled}
            className="btn btn-secondary text-xs"
          >
            Chỉ chọn trang này
          </button>
        )}
      </div>
    </div>
  );
}
