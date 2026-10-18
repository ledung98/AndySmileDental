// Container tab "Chờ thu" và "Đã thu" — tự quản lý state, fetch, filter ngày, modal
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import FilterBar, { FilterSearch, FilterDate, FilterAction } from "../../../../components/ui/FilterBar";
import InvoiceTab from "./InvoiceTab";
import InvoiceDetailModal from "./InvoiceDetailModal";
import { getPendingInvoices, getPaidInvoices, markPaidByCashier } from "../../../../api/cashierApi";
import type { InvoiceResponse } from "../../../../api/invoiceApi";
import { getErrorMessage } from "../../../../utils/errorUtils";
import { todayStr } from "../../../../utils/formatUtils";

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

  // Filter và phân trang
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [dateFilter, setDateFilter] = useState(todayStr());
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  // Modal xem chi tiết / xác nhận thu
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceResponse | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);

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
      }
    } catch (err) {
      if (isMounted) {
        toast.error(
          getErrorMessage(
            err,
            mode === "pending" ? "Không thể tải hóa đơn chờ thu" : "Không thể tải hóa đơn đã thu",
          ),
        );
      }
    }
  }, [page, pageSize, keyword, dateFilter, mode]);

  useEffect(() => {
    let isMounted = true;
    const run = async () => {
      setLoading(true);
      try { await fetchInvoices(isMounted); } finally { if (isMounted) setLoading(false); }
    };
    run();
    return () => { isMounted = false; };
  }, [fetchInvoices]);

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
  };

  const closeModal = () => {
    if (confirming) return;
    setSelectedInvoice(null);
    setPaymentMethod(null);
  };

  // Xác nhận thu tiền hóa đơn PENDING
  const handleConfirm = async () => {
    if (!selectedInvoice || paymentMethod === null) return;
    setConfirming(true);
    try {
      await markPaidByCashier(selectedInvoice.invoiceId, paymentMethod);
      toast.success(`Đã xác nhận thu tiền cho lịch hẹn ${selectedInvoice.bookingCode}.`);
      setInvoices((prev) =>
        prev.filter((inv) => inv.invoiceId !== selectedInvoice.invoiceId),
      );
      setTotalElements((prev) => Math.max(0, prev - 1));
      setSelectedInvoice(null);
      setPaymentMethod(null);
    } catch (err) {
      toast.error(getErrorMessage(err, "Xác nhận thu tiền thất bại"));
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

      <InvoiceTab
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
      />

      {selectedInvoice && (
        <InvoiceDetailModal
          invoice={selectedInvoice}
          tab={mode}
          paymentMethod={paymentMethod}
          confirming={confirming}
          onPaymentMethodChange={setPaymentMethod}
          onConfirm={handleConfirm}
          onClose={closeModal}
        />
      )}
    </>
  );
}
