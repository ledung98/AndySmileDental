// Container tab "Trả góp" — tự quản lý state, fetch, modal thu kỳ
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import FilterBar, { FilterSearch } from "../../../../components/ui/FilterBar";
import TreatmentPlanTab from "./TreatmentPlanTab";
import CollectScheduleModal from "./CollectScheduleModal";
import PaymentSuccessModal from "./PaymentSuccessModal";
import {
  getActiveTreatmentPlans,
  createInvoiceFromPaymentSchedule,
  type TreatmentPlanSummary,
  type PaymentScheduleItem,
} from "../../../../api/cashierApi";
import type { InvoiceResponse } from "../../../../api/invoiceApi";
import { getErrorMessage } from "../../../../utils/errorUtils";

export default function TreatmentPlanContainer() {
  // Dữ liệu danh sách
  const [plans, setPlans] = useState<TreatmentPlanSummary[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filter và phân trang
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  // Modal thu kỳ
  const [selectedPlan, setSelectedPlan] = useState<TreatmentPlanSummary | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<PaymentScheduleItem | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<number | null>(null);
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
      }
    } catch (err) {
      if (isMounted)
        toast.error(getErrorMessage(err, "Không thể tải danh sách kế hoạch trả góp"));
    }
  }, [page, pageSize, keyword]);

  useEffect(() => {
    let isMounted = true;
    const run = async () => {
      setLoading(true);
      try { await fetchPlans(isMounted); } finally { if (isMounted) setLoading(false); }
    };
    run();
    return () => { isMounted = false; };
  }, [fetchPlans]);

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
        paymentMethod,
      );
      setPlans((prev) =>
        prev.map((plan) =>
          plan.treatmentPlanId !== selectedPlan?.treatmentPlanId
            ? plan
            : {
                ...plan,
                amountPaid: plan.amountPaid + selectedSchedule.amount,
                paymentSchedules: plan.paymentSchedules.map((s) =>
                  s.paymentScheduleId === selectedSchedule.paymentScheduleId
                    ? { ...s, status: 1 }
                    : s,
                ),
              },
        ),
      );
      setSelectedPlan(null);
      setSelectedSchedule(null);
      setPaidSummary(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Thu kỳ thất bại"));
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

      <TreatmentPlanTab
        plans={plans}
        loading={loading}
        totalElements={totalElements}
        totalPages={totalPages}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(s) => { setPageSize(s); setPage(0); }}
        onOpenModal={openModal}
      />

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
