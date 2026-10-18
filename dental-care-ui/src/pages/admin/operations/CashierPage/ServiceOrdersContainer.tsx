// Container tab "Yêu cầu thanh toán" — tự quản lý toàn bộ state, fetch, modal
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import FilterBar, { FilterSearch } from "../../../../components/ui/FilterBar";
import ServiceOrderTab from "./ServiceOrderTab";
import CreateInvoiceModal, { type DraftInvoiceItem } from "./CreateInvoiceModal";
import PaymentSuccessModal from "./PaymentSuccessModal";
import {
  getSentServiceOrders,
  createInvoiceFromServiceOrder,
  type CreateInvoiceFromServiceOrderRequest,
} from "../../../../api/cashierApi";
import type { InvoiceResponse } from "../../../../api/invoiceApi";
import type { ServiceOrderResponse } from "../../../../api/serviceOrderApi";
import { getErrorMessage } from "../../../../utils/errorUtils";

export default function ServiceOrdersContainer() {
  // Dữ liệu danh sách
  const [orders, setOrders] = useState<ServiceOrderResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filter và phân trang
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  // Modal tạo invoice
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrderResponse | null>(null);
  const [draftItems, setDraftItems] = useState<DraftInvoiceItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);

  // Modal kết quả sau khi thu xong
  const [paidSummary, setPaidSummary] = useState<InvoiceResponse | null>(null);

  // Tải danh sách phiếu chỉ định SENT
  const fetchOrders = useCallback(async (isMounted: boolean) => {
    try {
      const res = await getSentServiceOrders({
        page,
        size: pageSize,
        keyword: keyword || undefined,
      });
      if (isMounted) {
        const data = res.data.data;
        setOrders(data.content);
        setTotalElements(data.totalElements);
        setTotalPages(data.totalPages);
      }
    } catch (err) {
      if (isMounted)
        toast.error(getErrorMessage(err, "Không thể tải danh sách yêu cầu thanh toán"));
    }
  }, [page, pageSize, keyword]);

  useEffect(() => {
    let isMounted = true;
    const run = async () => {
      setLoading(true);
      try { await fetchOrders(isMounted); } finally { if (isMounted) setLoading(false); }
    };
    run();
    return () => { isMounted = false; };
  }, [fetchOrders]);

  const handleSearch = () => { setPage(0); setKeyword(keywordInput.trim()); };

  // Mở modal — prefill draft items từ giá bác sĩ ước tính
  const openModal = (order: ServiceOrderResponse) => {
    setSelectedOrder(order);
    setDraftItems(order.items.map((item) => ({
      serviceId: item.serviceId ?? undefined,
      description: item.description,
      unitPrice: item.estimatedPrice,
      quantity: item.quantity,
    })));
    setDiscountAmount(0);
    setPaymentMethod(null);
  };

  const closeModal = () => {
    if (confirming) return;
    setSelectedOrder(null);
    setDraftItems([]);
  };

  // Thu ngân điều chỉnh đơn giá trước khi xác nhận
  const updateDraftItem = (
    index: number,
    field: keyof DraftInvoiceItem,
    value: string | number,
  ) => {
    setDraftItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  };

  // Tạo hóa đơn chính thức từ phiếu chỉ định và thu tiền ngay
  const handleConfirm = async () => {
    if (!selectedOrder || paymentMethod === null) return;
    if (draftItems.length === 0) {
      toast.warning("Danh sách dịch vụ không được để trống");
      return;
    }
    setConfirming(true);
    try {
      const payload: CreateInvoiceFromServiceOrderRequest = {
        serviceOrderId: selectedOrder.serviceOrderId,
        items: draftItems.map((item) => ({
          serviceId: item.serviceId,
          description: item.description,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
        })),
        discountAmount: discountAmount > 0 ? discountAmount : undefined,
        paymentMethod,
      };
      const res = await createInvoiceFromServiceOrder(payload);
      setOrders((prev) =>
        prev.filter((o) => o.serviceOrderId !== selectedOrder.serviceOrderId),
      );
      setTotalElements((prev) => Math.max(0, prev - 1));
      setSelectedOrder(null);
      setDraftItems([]);
      setPaidSummary(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, "Tạo hóa đơn thất bại"));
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

      <ServiceOrderTab
        orders={orders}
        loading={loading}
        totalElements={totalElements}
        totalPages={totalPages}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(s) => { setPageSize(s); setPage(0); }}
        onOpenModal={openModal}
      />

      {selectedOrder && (
        <CreateInvoiceModal
          order={selectedOrder}
          draftItems={draftItems}
          discountAmount={discountAmount}
          paymentMethod={paymentMethod}
          confirming={confirming}
          onUpdateItem={updateDraftItem}
          onDiscountChange={setDiscountAmount}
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
