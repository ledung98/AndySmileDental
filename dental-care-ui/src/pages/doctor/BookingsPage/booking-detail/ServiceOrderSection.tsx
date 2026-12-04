import { useId, useState } from "react";
import { type ServiceOrderResponse } from "../../../../api/serviceOrderApi";
import {
  addInvoiceItem,
  createDraftInvoice,
  removeInvoiceItem,
  type InvoiceResponse,
} from "../../../../api/invoiceApi";
import { type BookingDetailResponse } from "../../../../api/doctorBookingApi";
import { type MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import type { DentalServiceResponse } from "../../../../types/dentalService";
import { buildClinicPdf, openPdfInNewTab, downloadPdfBlob } from "../../../../utils/buildClinicPdf";
import { formatCurrency } from "../../../../utils/formatUtils";
import { getCommandErrorMessage } from "../../../../utils/errorUtils";
import { toast } from "sonner";
import { createPortal } from "react-dom";
import ConfirmModal from "../../../../components/shared/ConfirmModal";

export type CollectionFlowChoice = "POST_EXAM" | "PRE_PROCEDURE";

// Nhãn trung tính cho thời điểm thanh toán, vì bệnh nhân có thể nhìn thấy màn hình
const FLOW_LABEL: Record<string, string> = {
  PRE_PROCEDURE: "Trước thủ thuật",
  POST_EXAM: "Sau thủ thuật",
  SCHEDULE_ONLY: "Theo kỳ điều trị",
};

// Khối dịch vụ của ca khám: một bộ soạn duy nhất, giá lấy theo bảng giá, bác sĩ chọn thời điểm thanh toán.
// Nút chính (chuyển quầy hoặc hoàn thành ca) nằm ở thanh trên cùng của trang.
export function ServiceOrderSection({
  bookingId,
  booking,
  medicalRecord,
  serviceOrder,
  invoice,
  services,
  isDone,
  canEdit,
  flow,
  onFlowChange,
  onChanged,
  exitPanel,
  examFeeDraft = false,
}: {
  bookingId: string;
  booking: BookingDetailResponse;
  medicalRecord: MedicalRecordResponse | null;
  serviceOrder: ServiceOrderResponse | null;
  invoice: InvoiceResponse | null;
  services: DentalServiceResponse[];
  isDone: boolean;
  canEdit: boolean;
  flow: CollectionFlowChoice | null;
  onFlowChange: (flow: CollectionFlowChoice) => void;
  onChanged: () => Promise<void>;
  // Khối "Bệnh nhân không làm dịch vụ" đặt ở đầu bước
  exitPanel?: React.ReactNode;
  // Nháp chỉ có phí khám thì khối trên đã hiển thị, không mở bộ soạn dịch vụ
  examFeeDraft?: boolean;
}) {
  const [creatingInvoice, setCreatingInvoice] = useState(false);

  // Tạo khoản thu nháp để bác sĩ chọn dịch vụ cho ca đang khám
  const handleCreateInvoice = async () => {
    setCreatingInvoice(true);
    try {
      await createDraftInvoice(bookingId);
      await onChanged();
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Chưa mở được phần chọn dịch vụ, vui lòng thử lại."));
    } finally {
      setCreatingInvoice(false);
    }
  };

  return (
    <section className="card space-y-4" aria-labelledby="services-title">
      <div className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-3">
        <h2 id="services-title" className="text-base font-medium text-neutral-800">2 · Dịch vụ và thời điểm thanh toán</h2>
        {invoice && invoice.status > 0 && (
          <span className={`badge ${invoice.status === 2 ? "badge-success" : "badge-warning"}`}>
            {invoice.status === 2 ? "Đã thanh toán" : "Chờ thanh toán"}
          </span>
        )}
      </div>

      {exitPanel}

      {!invoice && !serviceOrder && canEdit && (
        medicalRecord ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dental-100 bg-dental-50 p-4">
            <p className="text-sm text-dental-800">Chưa có dịch vụ nào cho ca này.</p>
            <button type="button" className="btn btn-primary" disabled={creatingInvoice} onClick={handleCreateInvoice}>
              {creatingInvoice ? "Đang mở..." : "Thêm dịch vụ"}
            </button>
          </div>
        ) : (
          <p className="text-sm text-neutral-500">Lưu phiếu khám trước khi thêm dịch vụ.</p>
        )
      )}

      {invoice?.status === 0 && !examFeeDraft && (
        <InvoiceDraftEditor
          invoice={invoice}
          services={services}
          editable={canEdit}
          allowPreProcedure={!booking.clinicalCompletedAt}
          flow={flow}
          onFlowChange={onFlowChange}
          onChanged={onChanged}
        />
      )}

      {invoice && invoice.status > 0 && <InvoiceSummary invoice={invoice} />}

      {isDone && invoice && medicalRecord && (
        <InvoiceExportActions booking={booking} medicalRecord={medicalRecord} invoice={invoice} />
      )}

      {/* Phiếu chỉ định theo luồng cũ: chỉ xem, không tạo mới từ màn hình này nữa */}
      {serviceOrder && !invoice && (
        <div className="space-y-3">
          <ServiceOrderSummary serviceOrder={serviceOrder} />
          {serviceOrder.status === 1 && medicalRecord && (
            <MedicalRecordExportAction booking={booking} medicalRecord={medicalRecord} serviceOrder={serviceOrder} />
          )}
        </div>
      )}
    </section>
  );
}

// Soạn khoản thu nháp: chọn dịch vụ từ bảng giá, số lượng, bỏ dịch vụ có hỏi lại, chọn thời điểm thanh toán
function InvoiceDraftEditor({
  invoice,
  services,
  editable,
  allowPreProcedure,
  flow,
  onFlowChange,
  onChanged,
}: {
  invoice: InvoiceResponse;
  services: DentalServiceResponse[];
  editable: boolean;
  allowPreProcedure: boolean;
  flow: CollectionFlowChoice | null;
  onFlowChange: (flow: CollectionFlowChoice) => void;
  onChanged: () => Promise<void>;
}) {
  const searchId = useId();
  const serviceId = useId();
  const qtyId = useId();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [saving, setSaving] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<{ id: string; name: string } | null>(null);
  const [removing, setRemoving] = useState(false);

  const keyword = search.trim().toLowerCase();
  const filtered = keyword ? services.filter((s) => s.serviceName.toLowerCase().includes(keyword)) : services;
  const selected = services.find((s) => String(s.serviceId) === selectedId) ?? null;

  const handleAdd = async () => {
    if (!selected || quantity < 1) return;
    setSaving(true);
    try {
      await addInvoiceItem(invoice.invoiceId, {
        serviceId: String(selected.serviceId),
        description: selected.serviceName,
        unitPrice: selected.price,
        quantity,
      });
      setSelectedId("");
      setSearch("");
      setQuantity(1);
      await onChanged();
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Chưa thêm được dịch vụ, vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!pendingRemove) return;
    setRemoving(true);
    try {
      await removeInvoiceItem(invoice.invoiceId, pendingRemove.id);
      setPendingRemove(null);
      await onChanged();
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Chưa bỏ được dịch vụ, vui lòng thử lại."));
    } finally {
      setRemoving(false);
    }
  };

  const flowCard = (value: CollectionFlowChoice, disabled: boolean) => {
    const active = flow === value;
    return (
      <label className={`flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
        disabled ? "cursor-not-allowed opacity-50 border border-neutral-200"
          : active ? "border-2 border-dental-600 bg-dental-50 text-dental-800" : "border border-neutral-200 text-neutral-700 hover:border-dental-300"}`}>
        <input
          type="radio"
          name={`flow-${invoice.invoiceId}`}
          value={value}
          checked={active}
          disabled={disabled || !editable}
          onChange={() => onFlowChange(value)}
          className="accent-dental-700"
        />
        {FLOW_LABEL[value]}
      </label>
    );
  };

  return (
    <div className="space-y-4">
      {editable && (
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_96px_auto] md:items-end">
          <div>
            <label className="form-label" htmlFor={searchId}>Tìm dịch vụ</label>
            <input id={searchId} type="search" className="form-input" value={search}
              placeholder="Gõ tên, ví dụ: trám" onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div>
            <label className="form-label" htmlFor={serviceId}>Dịch vụ</label>
            <select id={serviceId} className="form-input" value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
              <option value="">Chọn dịch vụ</option>
              {filtered.map((s) => (
                <option key={s.serviceId} value={String(s.serviceId)}>{s.serviceName} · {formatCurrency(s.price)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label" htmlFor={qtyId}>Số lượng</label>
            <input id={qtyId} type="number" min={1} className="form-input" value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))} />
          </div>
          <button type="button" className="btn btn-success-soft" disabled={!selected || saving} onClick={handleAdd}>
            {saving ? "Đang thêm..." : "Thêm"}
          </button>
        </div>
      )}
      {editable && <p className="text-xs text-neutral-500 -mt-2">Giá theo bảng giá của phòng khám.</p>}

      <div className="overflow-x-auto">
        <table className="data-table w-full">
          <thead>
            <tr><th>Dịch vụ</th><th>Đơn giá</th><th>SL</th><th>Thành tiền</th><th><span className="sr-only">Thao tác</span></th></tr>
          </thead>
          <tbody>
            {invoice.items.length === 0 && (
              <tr><td colSpan={5} className="text-center text-sm text-neutral-500">Chưa có dịch vụ nào.</td></tr>
            )}
            {invoice.items.map((item) => (
              <tr key={item.invoiceItemId}>
                <td>{item.serviceName ?? item.description}</td>
                <td>{formatCurrency(item.unitPrice)}</td>
                <td>{item.quantity}</td>
                <td>{formatCurrency(item.subtotal)}</td>
                <td className="text-right">
                  {editable && (
                    <button type="button" className="btn btn-danger-soft text-xs py-1 px-3"
                      aria-label={`Bỏ ${item.serviceName ?? item.description}`}
                      onClick={() => setPendingRemove({ id: item.invoiceItemId, name: item.serviceName ?? item.description })}>
                      Bỏ
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end text-sm font-medium text-neutral-800">
        Tổng cộng: <span className="ml-2">{formatCurrency(invoice.totalAmount)}</span>
      </div>

      <fieldset className="space-y-2">
        <legend className="form-label">Thời điểm thanh toán</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {flowCard("PRE_PROCEDURE", !allowPreProcedure)}
          {flowCard("POST_EXAM", false)}
        </div>
      </fieldset>

      {pendingRemove && createPortal(
        <ConfirmModal
          title="Bỏ dịch vụ"
          message={`Bỏ "${pendingRemove.name}" khỏi danh sách dịch vụ của ca này?`}
          confirmLabel="Bỏ dịch vụ"
          confirmVariant="danger"
          submitting={removing}
          onConfirm={handleRemove}
          onCancel={() => setPendingRemove(null)}
        />,
        document.body,
      )}
    </div>
  );
}

// Hiển thị tóm tắt phiếu chỉ định theo luồng cũ, chỉ đọc
function ServiceOrderSummary({ serviceOrder }: { serviceOrder: ServiceOrderResponse }) {
  const total = serviceOrder.items.reduce((sum, i) => sum + i.subtotal, 0);
  return (
    <div className="space-y-2">
      <table className="data-table">
        <thead>
          <tr>
            <th>Dịch vụ</th>
            <th>Giá tham khảo</th>
            <th>SL</th>
            <th>Tạm tính</th>
          </tr>
        </thead>
        <tbody>
          {serviceOrder.items.map((item) => (
            <tr key={item.serviceOrderItemId}>
              <td>{item.serviceName ?? item.description}</td>
              <td>{formatCurrency(item.estimatedPrice)}</td>
              <td>{item.quantity}</td>
              <td>{formatCurrency(item.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex justify-between items-center pt-2 text-sm font-medium text-neutral-600 border-t border-neutral-100">
        <span>Tổng tạm tính</span>
        <span>{formatCurrency(total)}</span>
      </div>
      <p className="text-xs text-neutral-500">Phiếu chỉ định theo cách làm cũ, quầy lập hoá đơn chính thức.</p>
    </div>
  );
}

// Nút xem và in phiếu khám cho phiếu chỉ định cũ, không đổi trạng thái
function MedicalRecordExportAction({
  booking,
  medicalRecord,
  serviceOrder,
}: {
  booking: BookingDetailResponse;
  medicalRecord: MedicalRecordResponse;
  serviceOrder: ServiceOrderResponse;
}) {
  const [viewing, setViewing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleView = async () => {
    setViewing(true);
    try {
      const blob = await buildClinicPdf(booking, medicalRecord, null, serviceOrder);
      openPdfInNewTab(blob);
    } catch {
      toast.error("Chưa mở được phiếu khám, vui lòng thử lại.");
    } finally {
      setViewing(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await buildClinicPdf(booking, medicalRecord, null, serviceOrder);
      downloadPdfBlob(blob, `phieu-kham-${booking.bookingCode}.pdf`);
      toast.success("Đã xuất tệp phiếu khám.");
    } catch {
      toast.error("Chưa xuất được phiếu khám, vui lòng thử lại.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex gap-2">
      <button type="button" className="btn btn-secondary" disabled={viewing || exporting} onClick={handleView}>
        {viewing ? "Đang tải..." : "Xem phiếu khám"}
      </button>
      <button type="button" className="btn btn-secondary" disabled={exporting || viewing} onClick={handleExport}>
        {exporting ? "Đang xuất..." : "In phiếu khám PDF"}
      </button>
    </div>
  );
}

// Tóm tắt khoản thu đã chốt, chữ trung tính
function InvoiceSummary({ invoice }: { invoice: InvoiceResponse }) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-neutral-600">
        Thanh toán: <span className="font-medium text-neutral-800">{invoice.collectionFlow ? FLOW_LABEL[invoice.collectionFlow] ?? "Chưa chọn" : "Chưa chọn"}</span>
      </p>
      <div className="overflow-x-auto">
      <table className="data-table w-full">
        <thead>
          <tr>
            <th>Dịch vụ</th>
            <th>Đơn giá</th>
            <th>SL</th>
            <th>Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item) => (
            <tr key={item.invoiceItemId}>
              <td>{item.serviceName ?? item.description}</td>
              <td>{formatCurrency(item.unitPrice)}</td>
              <td>{item.quantity}</td>
              <td>{formatCurrency(item.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <div className="flex justify-between items-center pt-2 text-sm font-medium text-neutral-800 border-t border-neutral-100">
        <span>Tổng cộng</span>
        <span>{formatCurrency(invoice.finalAmount)}</span>
      </div>
    </div>
  );
}

// Xem và in phiếu khám kèm hoá đơn sau khi ca hoàn thành; vẽ PDF phía Frontend, không đổi trạng thái
function InvoiceExportActions({
  booking,
  medicalRecord,
  invoice,
}: {
  booking: BookingDetailResponse;
  medicalRecord: MedicalRecordResponse;
  invoice: InvoiceResponse;
}) {
  const [viewing, setViewing] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Mở file PDF trong tab mới (không tải xuống)
  const handleView = async () => {
    setViewing(true);
    try {
      const blob = await buildClinicPdf(booking, medicalRecord, invoice);
      openPdfInNewTab(blob);
    } catch {
      toast.error("Chưa mở được tệp, vui lòng thử lại.");
    } finally {
      setViewing(false);
    }
  };

  // Tải file PDF về máy
  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await buildClinicPdf(booking, medicalRecord, invoice);
      downloadPdfBlob(blob, `hoa-don-${invoice.bookingCode}.pdf`);
      toast.success("Đã xuất tệp.");
    } catch {
      toast.error("Chưa xuất được tệp, vui lòng thử lại.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="border-t border-neutral-100 pt-4 space-y-3">
      <p className="text-sm text-neutral-500">Tệp gồm phiếu khám và hoá đơn trong một file PDF.</p>
      <div className="flex gap-2">
        <button type="button" className="btn btn-secondary" disabled={viewing || exporting} onClick={handleView}>
          {viewing ? "Đang tải..." : "Xem tệp"}
        </button>
        <button type="button" className="btn btn-secondary" disabled={exporting || viewing} onClick={handleExport}>
          {exporting ? "Đang xuất..." : "In PDF"}
        </button>
      </div>
    </div>
  );
}
