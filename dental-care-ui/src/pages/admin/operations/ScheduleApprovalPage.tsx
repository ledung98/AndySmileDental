// Trang admin duyệt lịch làm việc của bác sĩ — Admin phê duyệt hoặc từ chối
import PageHeader from "../../../components/ui/PageHeader";
import RejectModal from "./ScheduleApprovalPage/RejectModal";
import PageSizeSelect from "../../../components/ui/PageSizeSelect";
import { useScheduleApproval } from "./ScheduleApprovalPage/useScheduleApproval";
import ScheduleApprovalFilterBar from "./ScheduleApprovalPage/ScheduleApprovalFilterBar";
import ScheduleApprovalBulkActions from "./ScheduleApprovalPage/ScheduleApprovalBulkActions";
import ScheduleApprovalTable from "./ScheduleApprovalPage/ScheduleApprovalTable";

export default function ScheduleApprovalPage() {
  const {
    schedules,
    loading,
    isInitialLoad,
    loadError,
    totalElements,
    totalPages,
    departments,
    page,
    setPage,
    pageSize,
    handlePageSizeChange,
    filterDate,
    filterDeptId,
    expiredOnly,
    handleDateChange,
    handleDeptChange,
    handleToggleExpired,
    handleClearFilter,
    retryLoad,
    selectedIds,
    selectAllCrossPage,
    allPageSelected,
    toggleSelect,
    toggleSelectAll,
    handleSelectAllCrossPage,
    fetchingAllIds,
    clearSelection,
    approvingId,
    rejectSubmitting,
    bulkSubmitting,
    handleApprove,
    handleBulkApprove,
    handleReject,
    handleBulkReject,
    rejectTarget,
    setRejectTarget,
    showBulkReject,
    setShowBulkReject,
  } = useScheduleApproval();

  return (
    <div className="space-y-5 animate-fadeIn">
      <PageHeader
        breadcrumb={[{ label: "Quản trị" }, { label: "Lịch bác sĩ" }]}
        title="Phê duyệt lịch bác sĩ"
        subtitle="Xem xét và phê duyệt lịch làm việc từ bác sĩ"
        action={
          <span className={`badge ${expiredOnly ? "badge-danger" : "badge-warning"}`}>
            {loading && isInitialLoad ? "Đang tải..." : `${totalElements} lịch ${expiredOnly ? "đã quá hạn" : "đang chờ"}`}
          </span>
        }
      />

      <div
        className={`grid transition-all duration-300 ease-in-out ${
          expiredOnly
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className="rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
            ⚠️ Đây là các lịch chờ duyệt nhưng ngày làm việc đã trôi qua. Duyệt
            không còn ý nghĩa với các lịch này — chỉ có thể từ chối để dọn dẹp.
          </div>
        </div>
      </div>

      <ScheduleApprovalFilterBar
        filterDate={filterDate}
        filterDeptId={filterDeptId}
        expiredOnly={expiredOnly}
        departments={departments}
        onDateChange={handleDateChange}
        onDeptChange={handleDeptChange}
        onClearFilter={handleClearFilter}
        onToggleExpired={handleToggleExpired}
      />

      <PageSizeSelect value={pageSize} onChange={handlePageSizeChange} />

      {selectedIds.size > 0 && (
        <ScheduleApprovalBulkActions
          selectedCount={selectedIds.size}
          totalElements={totalElements}
          pageSize={pageSize}
          allPageSelected={allPageSelected}
          selectAllCrossPage={selectAllCrossPage}
          fetchingAllIds={fetchingAllIds}
          expiredOnly={expiredOnly}
          bulkSubmitting={bulkSubmitting}
          rejectSubmitting={rejectSubmitting}
          onClearSelection={clearSelection}
          onSelectAllCrossPage={handleSelectAllCrossPage}
          onBulkApprove={handleBulkApprove}
          onBulkReject={() => setShowBulkReject(true)}
        />
      )}

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger">
          <span>{loadError} Dữ liệu gần nhất vẫn được giữ lại.</span>
          <button
            type="button"
            onClick={retryLoad}
            disabled={loading}
            className="btn btn-danger btn-sm"
          >
            {loading ? "Đang thử lại..." : "Thử lại"}
          </button>
        </div>
      )}

      <ScheduleApprovalTable
        schedules={schedules}
        loading={loading}
        isInitialLoad={isInitialLoad}
        expiredOnly={expiredOnly}
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        totalElements={totalElements}
        selectedIds={selectedIds}
        allPageSelected={allPageSelected}
        approvingId={approvingId}
        rejectSubmitting={rejectSubmitting}
        bulkSubmitting={bulkSubmitting}
        onToggleSelect={toggleSelect}
        onToggleSelectAll={toggleSelectAll}
        onApprove={handleApprove}
        onRejectTarget={setRejectTarget}
        onPageChange={setPage}
      />

      {/* Modal từ chối 1 lịch */}
      {rejectTarget && (
        <RejectModal
          title="Từ chối lịch bác sĩ"
          description={`${rejectTarget.doctorFullName} — ${rejectTarget.workDate} ${rejectTarget.startTime}–${rejectTarget.endTime}`}
          onClose={() => setRejectTarget(null)}
          onConfirm={handleReject}
          submitting={rejectSubmitting}
        />
      )}

      {/* Modal từ chối hàng loạt */}
      {showBulkReject && (
        <RejectModal
          title="Từ chối hàng loạt lịch bác sĩ"
          description={`Áp dụng cùng 1 lý do từ chối cho ${selectedIds.size} lịch đã chọn`}
          onClose={() => setShowBulkReject(false)}
          onConfirm={handleBulkReject}
          submitting={rejectSubmitting}
        />
      )}
    </div>
  );
}
