// Container tab "Yêu cầu thanh toán" — tự quản lý toàn bộ state, fetch, modal
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import FilterBar, { FilterSearch } from "../../../../components/ui/FilterBar";
import ServiceOrderTab from "./ServiceOrderTab";
import CreateInvoiceModal, { type DraftInvoiceItem } from "./CreateInvoiceModal";
import SectionLoadError from "../../../../components/ui/SectionLoadError";
import {
  getSentServiceOrders,
  createInvoiceFromServiceOrder,
  type CreateInvoiceFromServiceOrderRequest,
} from "../../../../api/cashierApi";
import type { ServiceOrderResponse } from "../../../../api/serviceOrderApi";
import { getCommandErrorMessage, getErrorMessage } from "../../../../utils/errorUtils";

export default function ServiceOrdersContainer() {
  // Dữ liệu danh sách
  const [orders, setOrders] = useState<ServiceOrderResponse[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filter và phân trang
  const [keywordInput, setKeywordInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  // Modal tạo invoice
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrderResponse | null>(null);
  const [draftItems, setDraftItems] = useState<DraftInvoiceItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [confirming, setConfirming] = useState(false);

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
        setLoadError(null);
      }
    } catch (err) {
      if (isMounted) setLoadError(getErrorMessage(err, "Không thể tải danh sách yêu cầu thanh toán"));
    }
  }, [page, pageSize, keyword]);

  useEffect(() => {
    let isMounted = true;
    const run = async () => {
      setLoading(true);
      setOrders([]);
      try { await fetchOrders(isMounted); } finally { if (isMounted) setLoading(false); }
    };
    run();
    return () => { isMounted = false; };
  }, [fetchOrders]);

  const retryLoad = async () => {
    setLoading(true);
    try { await fetchOrders(true); } finally { setLoading(false); }
  };

  const handleSearch = () => { setPage(0); setKeyword(keywordInput.trim()); };

  // Mở modal — prefill draft items từ giá bác sĩ ước tính
  const openModal = (order: ServiceOrderResponse) => {
    setSelectedOrder(order);
    setDraftItems(order.items.map((item) => ({
      serviceOrderItemId: item.serviceOrderItemId,
      serviceId: item.serviceId ?? undefined,
      description: item.description,
      unitPrice: item.estimatedPrice,
      quantity: item.quantity,
    })));
    setDiscountAmount(0);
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

  // Tạo Invoice PENDING từ phiếu chỉ định, chưa ghi nhận đã thu tiền.
  const handleConfirm = async () => {
    if (!selectedOrder) return;
    if (!selectedOrder.collectionFlow || selectedOrder.collectionFlow === "SCHEDULE_ONLY") {
      toast.warning("Bác sĩ chưa chọn thời điểm thu tiền cho phiếu chỉ định.");
      return;
    }
    if (draftItems.length === 0) {
      toast.warning("Danh sách dịch vụ không được để trống");
      return;
    }
    setConfirming(true);
    try {
      const payload: CreateInvoiceFromServiceOrderRequest = {
        serviceOrderId: selectedOrder.serviceOrderId,
        itemOverrides: draftItems.map((item) => ({
          serviceOrderItemId: item.serviceOrderItemId,
          unitPrice: item.unitPrice,
        })),
        discountAmount: discountAmount > 0 ? discountAmount : undefined,
      };
      await createInvoiceFromServiceOrder(payload);
      setSelectedOrder(null);
      setDraftItems([]);
      toast.success("Đã tạo hóa đơn chờ thu.");
      await fetchOrders(true);
    } catch (err) {
      toast.error(getCommandErrorMessage(err, "Tạo hóa đơn thất bại"));
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 403 || status === 404 || status === 409) await fetchOrders(true);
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

      {loadError && <SectionLoadError message={loadError} loading={loading} onRetry={retryLoad} hasStaleData={orders.length > 0} />}

      {(!loadError || orders.length > 0 || loading) && <ServiceOrderTab
        orders={orders}
        loading={loading}
        totalElements={totalElements}
        totalPages={totalPages}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(s) => { setPageSize(s); setPage(0); }}
        onOpenModal={openModal}
      />}

      {selectedOrder && (
        <CreateInvoiceModal
          order={selectedOrder}
          draftItems={draftItems}
          discountAmount={discountAmount}
          confirming={confirming}
          onUpdateItem={updateDraftItem}
          onDiscountChange={setDiscountAmount}
          onConfirm={handleConfirm}
          onClose={closeModal}
        />
      )}

    </>
  );
}
