// Container tab "Trả góp" — tự quản lý state, fetch, modal thu kỳ
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import FilterBar, { FilterSearch } from "../../../../components/ui/FilterBar";
import TreatmentPlanTab from "./TreatmentPlanTab";
import CollectScheduleModal from "./CollectScheduleModal";
import PaymentSuccessModal from "./PaymentSuccessModal";
import SectionLoadError from "../../../../components/ui/SectionLoadError";
import {
  getActiveTreatmentPlans,
  createInvoiceFromPaymentSchedule,
  type TreatmentPlanSummary,
  type PaymentScheduleItem,
} from "../../../../api/cashierApi";
import type { InvoiceResponse } from "../../../../api/invoiceApi";
import { getCommandErrorMessage, getErrorMessage } from "../../../../utils/errorUtils";
import type { OfflinePaymentChannel } from "../../../../components/ui/PaymentMethodPicker";

export default function TreatmentPlanContainer() {
  // Dữ liệu danh sách
  const [plans, setPlans] = useState<TreatmentPlanSummary[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filter và phân trang
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  // Modal thu kỳ
  const [selectedPlan, setSelectedPlan] = useState<TreatmentPlanSummary | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<PaymentScheduleItem | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<OfflinePaymentChannel | null>(null);
  const [confirming, setConfirming] = useState(false);

  // Modal kết quả sau khi thu xong
  const [paidSummary, setPaidSummary] = useState<InvoiceResponse | null>(null);

  // Tải danh sách kế hoạch điều trị ACTIVE
  const fetchPlans = useCallback(async (isMounted: boolean) => {
    try {
      const res = await getActiveTreatmentPlans({
        page,
        size: pageSize,
        keyword: keyword || undefined,
      });
      if (isMounted) {
        const data = res.data.data;
        setPlans(data.content);
        setTotalElements(data.totalElements);
        setTotalPages(data.totalPages);
        setLoadError(null);
      }
    } catch (err) {
      if (isMounted) setLoadError(getErrorMessage(err, "Không thể tải danh sách kế hoạch trả góp"));
    }
  }, [page, pageSize, keyword]);

  useEffect(() => {
    let isMounted = true;
    const run = async () => {
      setLoading(true);
      setPlans([]);
      try { await fetchPlans(isMounted); } finally { if (isMounted) setLoading(false); }
    };
    run();
    return () => { isMounted = false; };
  }, [fetchPlans]);

  const retryLoad = async () => {
    setLoading(true);
    try { await fetchPlans(true); } finally { setLoading(false); }
  };

  const handleSearch = () => { setPage(0); setKeyword(keywordInput.trim()); };

  // Mở modal — tìm kỳ PENDING(0) hoặc quá hạn(2) đầu tiên
  const openModal = (plan: TreatmentPlanSummary) => {
    const nextSchedule =
      plan.paymentSchedules.find((s) => s.status === 0 || s.status === 2) ?? null;
    setSelectedPlan(plan);
    setSelectedSchedule(nextSchedule);
    setPaymentMethod(null);
  };

  const closeModal = () => {
    if (confirming) return;
    setSelectedPlan(null);
    setSelectedSchedule(null);
    setPaymentMethod(null);
  };

  // Thu kỳ trả góp — cập nhật local state ngay sau khi thành công
  const handleConfirm = async () => {
    if (!selectedSchedule || paymentMethod === null) return;
    setConfirming(true);
    try {
      const res = await createInvoiceFromPaymentSchedule(
        selectedSchedule.paymentScheduleId,
        0,
      );
      setSelectedPlan(null);
      setSelectedSchedule(null);
      setPaidSummary(res.data.data);
      await fetchPlans(true);
    } catch (err) {
      toast.error(getCommandErrorMessage(err, "Thu kỳ thất bại"));
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 403 || status === 404 || status === 409) await fetchPlans(true);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <>
      <FilterBar>
        <FilterSearch
          value={keywordInput}
          onChange={setKeywordInput}
          onSearch={handleSearch}
          placeholder="Tên bệnh nhân hoặc mã lịch hẹn..."
        />
      </FilterBar>

      {loadError && <SectionLoadError message={loadError} loading={loading} onRetry={retryLoad} hasStaleData={plans.length > 0} />}

      {(!loadError || plans.length > 0 || loading) && <TreatmentPlanTab
        plans={plans}
        loading={loading}
        totalElements={totalElements}
        totalPages={totalPages}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(s) => { setPageSize(s); setPage(0); }}
        onOpenModal={openModal}
      />}

      {selectedPlan && selectedSchedule && (
        <CollectScheduleModal
          plan={selectedPlan}
          schedule={selectedSchedule}
          paymentMethod={paymentMethod}
          confirming={confirming}
          onPaymentMethodChange={setPaymentMethod}
          onConfirm={handleConfirm}
          onClose={closeModal}
        />
      )}

      {paidSummary && (
        <PaymentSuccessModal
          invoice={paidSummary}
          onClose={() => setPaidSummary(null)}
        />
      )}
    </>
  );
}
