// Container tab "Chờ thu" và "Đã thu" — tự quản lý state, fetch, filter ngày, modal
import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import FilterBar, { FilterSearch, FilterDate, FilterAction } from "../../../../components/ui/FilterBar";
import InvoiceTab from "./InvoiceTab";
import InvoiceDetailModal from "./InvoiceDetailModal";
import SectionLoadError from "../../../../components/ui/SectionLoadError";
import { cancelPendingInvoice, getPendingInvoices, getPaidInvoices, markPaidByCashier } from "../../../../api/cashierApi";
import type { OfflinePaymentChannel } from "../../../../components/ui/PaymentMethodPicker";
import { createIdempotencyKey } from "../../../../utils/idempotency";
import { canCollectInvoice, type InvoiceResponse } from "../../../../api/invoiceApi";
import { getCommandErrorMessage, getErrorMessage } from "../../../../utils/errorUtils";
import { todayStr } from "../../../../utils/formatUtils";
import { getVnPayStatus, reconcileCashierVnPay, startCashierVnPay, type PaymentStartResponse } from "../../../../api/paymentApi";

interface Props {
  // "pending" = chờ thu, "paid" = đã thu — quyết định API gọi và label hiển thị
  mode: "pending" | "paid";
}

export default function InvoiceContainer({ mode }: Props) {
  // Dữ liệu danh sách
  const [invoices, setInvoices] = useState<InvoiceResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filter và phân trang
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [dateFilter, setDateFilter] = useState(todayStr());
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  // Modal xem chi tiết / xác nhận thu
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceResponse | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<OfflinePaymentChannel | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [vnPayPayment, setVnPayPayment] = useState<PaymentStartResponse | null>(null);
  const confirmKey = useRef<string | null>(null);
  const cancelKey = useRef<string | null>(null);

  // Tải danh sách hóa đơn theo mode — pending hoặc paid
  const fetchInvoices = useCallback(async (isMounted: boolean) => {
    try {
      const params = {
        page,
        size: pageSize,
        keyword: keyword || undefined,
        date: dateFilter || undefined,
      };
      const res = mode === "pending"
        ? await getPendingInvoices(params)
        : await getPaidInvoices(params);
      if (isMounted) {
        const data = res.data.data;
        setInvoices(data.content);
        setTotalElements(data.totalElements);
        setTotalPages(data.totalPages);
        setLoadError(null);
      }
    } catch (err) {
      if (isMounted) {
        setLoadError(getErrorMessage(err, mode === "pending" ? "Không thể tải hóa đơn chờ thu" : "Không thể tải hóa đơn đã thu"));
      }
    }
  }, [page, pageSize, keyword, dateFilter, mode]);

  useEffect(() => {
    let isMounted = true;
    const run = async () => {
      setLoading(true);
      setInvoices([]);
      try { await fetchInvoices(isMounted); } finally { if (isMounted) setLoading(false); }
    };
    run();
    return () => { isMounted = false; };
  }, [fetchInvoices]);

  const retryLoad = async () => {
    setLoading(true);
    try { await fetchInvoices(true); } finally { setLoading(false); }
  };

  // Reset trang khi đổi mode (chuyển tab pending ↔ paid)
  useEffect(() => {
    setPage(0);
    setKeyword("");
    setKeywordInput("");
    setDateFilter(todayStr());
  }, [mode]);

  const handleSearch = () => { setPage(0); setKeyword(keywordInput.trim()); };

  const openModal = (invoice: InvoiceResponse) => {
    setSelectedInvoice(invoice);
    setPaymentMethod(null);
    setVnPayPayment(null);
    confirmKey.current = null;
    cancelKey.current = null;
  };

  const closeModal = () => {
    if (confirming) return;
    setSelectedInvoice(null);
    setPaymentMethod(null);
    setVnPayPayment(null);
  };

  // Xác nhận thu tiền hóa đơn PENDING
  const handleConfirm = async () => {
    if (!selectedInvoice || !canCollectInvoice(selectedInvoice) || paymentMethod === null) return;
    confirmKey.current ??= createIdempotencyKey();
    setConfirming(true);
    try {
      await markPaidByCashier(selectedInvoice.invoiceId, confirmKey.current);
      confirmKey.current = null;
      toast.success(`Đã xác nhận thu tiền cho lịch hẹn ${selectedInvoice.bookingCode}.`);
      setSelectedInvoice(null);
      setPaymentMethod(null);
      await fetchInvoices(true);
    } catch (err) {
      toast.error(getCommandErrorMessage(err, "Xác nhận thu tiền thất bại"));
      if (getErrorMessage(err).includes("IDEMPOTENCY_KEY_REUSED")) confirmKey.current = null;
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 403 || status === 404 || status === 409) await fetchInvoices(true);
    } finally {
      setConfirming(false);
    }
  };

  // Tạo link VNPay từ hóa đơn đã chốt; mã tiền luôn do BE quyết định.
  const handleCreateVnPay = async () => {
    if (!selectedInvoice || !canCollectInvoice(selectedInvoice) || confirming) return;
    setConfirming(true);
    try {
      const { data } = await startCashierVnPay(selectedInvoice.invoiceId);
      setVnPayPayment(data.data);
      toast.success("Đã tạo link VNPay. Gửi link này cho bệnh nhân để thanh toán.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể tạo link VNPay"));
    } finally {
      setConfirming(false);
    }
  };

  // Đối chiếu trạng thái sau khi bệnh nhân thanh toán ở trình duyệt khác.
  const handleCheckVnPay = async () => {
    if (!vnPayPayment || confirming) return;
    setConfirming(true);
    try {
      const { data } = await getVnPayStatus(vnPayPayment.requestReference, true);
      if (data.data.status === "SUCCESS" && data.data.invoiceStatus === 2) {
        toast.success("VNPay đã xác nhận thanh toán.");
        setSelectedInvoice(null);
        setVnPayPayment(null);
        await fetchInvoices(true);
      } else {
        toast.info("Giao dịch hiện ở trạng thái: " + data.data.status);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Không thể kiểm tra giao dịch"));
    } finally {
      setConfirming(false);
    }
  };

  // Khi IPN bị trễ, thu ngân có thể yêu cầu BE hỏi trạng thái trực tiếp từ VNPay.
  const handleReconcileVnPay = async () => {
    if (!vnPayPayment || confirming) return;
    setConfirming(true);
    try {
      const { data } = await reconcileCashierVnPay(vnPayPayment.requestReference);
      if (data.data.status === "SUCCESS" && data.data.invoiceStatus === 2) {
        toast.success("Đối soát thành công, hóa đơn đã được thanh toán.");
        setSelectedInvoice(null);
        setVnPayPayment(null);
        await fetchInvoices(true);
      } else {
        toast.info("Trạng thái sau đối soát: " + data.data.status);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Chưa thể đối soát VNPay"));
    } finally {
      setConfirming(false);
    }
  };

  // Hủy Invoice PENDING rồi refetch danh sách từ Backend thay vì cập nhật lạc quan.
  const handleCancelInvoice = async () => {
    if (!selectedInvoice || selectedInvoice.status !== 1 || confirming) return;
    cancelKey.current ??= createIdempotencyKey();
    setConfirming(true);
    try {
      await cancelPendingInvoice(selectedInvoice.invoiceId, cancelKey.current);
      cancelKey.current = null;
      toast.success(`Đã hủy hóa đơn của lịch hẹn ${selectedInvoice.bookingCode}.`);
      setSelectedInvoice(null);
      setPaymentMethod(null);
      await fetchInvoices(true);
    } catch (err) {
      toast.error(getCommandErrorMessage(err, "Không thể hủy hóa đơn"));
      if (getErrorMessage(err).includes("IDEMPOTENCY_KEY_REUSED")) cancelKey.current = null;
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 403 || status === 404 || status === 409) await fetchInvoices(true);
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
        <FilterDate
          label={mode === "pending" ? "Ngày chốt hóa đơn" : "Ngày thu tiền"}
          value={dateFilter}
          onChange={(v) => { setPage(0); setDateFilter(v); }}
        />
        {dateFilter && (
          <FilterAction
            label="Xoá bộ lọc ngày"
            onClick={() => { setPage(0); setDateFilter(""); }}
          />
        )}
      </FilterBar>

      {loadError && <SectionLoadError message={loadError} loading={loading} onRetry={retryLoad} hasStaleData={invoices.length > 0} />}

      {(!loadError || invoices.length > 0 || loading) && <InvoiceTab
        tab={mode}
        invoices={invoices}
        loading={loading}
        totalElements={totalElements}
        totalPages={totalPages}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(s) => { setPageSize(s); setPage(0); }}
        onOpenModal={openModal}
      />}

      {selectedInvoice && (
        <InvoiceDetailModal
          invoice={selectedInvoice}
          tab={mode}
          paymentMethod={paymentMethod}
          confirming={confirming}
          vnPayPayment={vnPayPayment}
          onCreateVnPay={handleCreateVnPay}
          onCheckVnPay={handleCheckVnPay}
          onReconcileVnPay={handleReconcileVnPay}
          onPaymentMethodChange={setPaymentMethod}
          onConfirm={handleConfirm}
          onCancelInvoice={handleCancelInvoice}
          onClose={closeModal}
        />
      )}
    </>
  );
}
