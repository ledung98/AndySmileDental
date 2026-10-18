import { useState } from "react";
import {
  createServiceOrder,
  addServiceOrderItem,
  removeServiceOrderItem,
  sendServiceOrder,
  type ServiceOrderResponse,
} from "../../../../api/serviceOrderApi";
import { type InvoiceResponse } from "../../../../api/invoiceApi";
import { type BookingDetailResponse } from "../../../../api/doctorBookingApi";
import { type MedicalRecordResponse } from "../../../../api/medicalRecordApi";
import type { DentalServiceResponse } from "../../../../types/dentalService";
import { buildClinicPdf, openPdfInNewTab, downloadPdfBlob } from "../../../../utils/buildClinicPdf";
import { formatCurrency } from "../../../../utils/formatUtils";
import { toast } from "sonner";

// Khối phiếu chỉ định dịch vụ: tạo order, thêm/xóa item, gửi sang quầy, xem tóm tắt sau khi gửi
export function ServiceOrderSection({
  bookingId,
  booking,
  medicalRecord,
  serviceOrder,
  invoice,
  services,
  hasMedicalRecord,
  isDone,
  onChanged,
}: {
  bookingId: string;
  booking: BookingDetailResponse;
  medicalRecord: MedicalRecordResponse | null;
  serviceOrder: ServiceOrderResponse | null;
  invoice: InvoiceResponse | null;
  services: DentalServiceResponse[];
  hasMedicalRecord: boolean;
  isDone: boolean;
  onChanged: () => Promise<void>;
}) {
  const [creating, setCreating] = useState(false);

  // Tạo phiếu chỉ định DRAFT mới khi bác sĩ bắt đầu chỉ định dịch vụ
  const handleCreateOrder = async () => {
    setCreating(true);
    try {
      await createServiceOrder(bookingId);
      toast.success("Đã tạo phiếu chỉ định dịch vụ.");
      await onChanged();
    } catch {
      toast.error("Tạo phiếu chỉ định thất bại. Vui lòng thử lại.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <section className="card space-y-4">
      <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
        <span className="text-base font-medium text-neutral-800">Phiếu chỉ định dịch vụ</span>
        {serviceOrder && (
          <span className={`badge ${serviceOrder.status === 0 ? "badge-warning" : serviceOrder.status === 1 ? "badge-success" : "badge-danger"}`}>
            {serviceOrder.status === 0 ? "Đang soạn" : serviceOrder.status === 1 ? "Đã gửi quầy" : "Đã hoàn thành"}
          </span>
        )}
      </div>

      {/* Đã hoàn thành — thu ngân đã lập hóa đơn chính thức */}
      {isDone && invoice && (
        <div className="space-y-3">
          <p className="text-sm text-neutral-500">
            Hóa đơn đã được lập và thanh toán. Dưới đây là bản tóm tắt.
          </p>
          <InvoiceSummary invoice={invoice} />
          {medicalRecord && (
            <InvoiceExportActions booking={booking} medicalRecord={medicalRecord} invoice={invoice} />
          )}
        </div>
      )}

      {/* Chưa có phiếu chỉ định và chưa có hóa đơn */}
      {!serviceOrder && !invoice && !isDone && (
        <>
          {!hasMedicalRecord && (
            <p className="text-sm text-neutral-400">
              Vui lòng tạo phiếu khám trước khi lập phiếu chỉ định dịch vụ.
            </p>
          )}
          {hasMedicalRecord && (
            <button className="btn btn-primary" disabled={creating} onClick={handleCreateOrder}>
              {creating ? "Đang tạo..." : "+ Tạo phiếu chỉ định dịch vụ"}
            </button>
          )}
        </>
      )}

      {/* Đang soạn phiếu DRAFT */}
      {serviceOrder && serviceOrder.status === 0 && (
        <ServiceOrderDraftEditor
          serviceOrder={serviceOrder}
          services={services}
          onChanged={onChanged}
        />
      )}

      {/* Đã gửi quầy nhưng chưa có hóa đơn — hiển thị tóm tắt chỉ đọc */}
      {serviceOrder && serviceOrder.status === 1 && !invoice && (
        <ServiceOrderSummary serviceOrder={serviceOrder} />
      )}

      {/* Đã gửi quầy: hiển thị nút in phiếu khám và chú thích */}
      {serviceOrder && serviceOrder.status === 1 && medicalRecord && (
        <div className="border-t border-neutral-100 pt-4 space-y-3">
          <p className="text-sm text-neutral-500">
            Đã gửi phiếu chỉ định sang quầy. Thu ngân đang xử lý và sẽ lập hóa đơn chính thức.
            Giá trên phiếu mang tính tham khảo, giá chính thức xác nhận tại quầy.
          </p>
          {medicalRecord && (
            <MedicalRecordExportAction booking={booking} medicalRecord={medicalRecord} />
          )}
        </div>
      )}
    </section>
  );
}

// So sanh ten dich vu, uu tien dich vu isPopular=true, fallback 6 dich vu dau
function getPopularServices(services: DentalServiceResponse[]): DentalServiceResponse[] {
  const popular = services.filter((s) => (s as DentalServiceResponse & { isPopular?: boolean }).isPopular);
  return popular.length >= 3 ? popular.slice(0, 8) : services.slice(0, 6);
}

// Editor phiếu chỉ định DRAFT: bác sĩ chọn dịch vụ, nhập giá tham khảo, gửi sang quầy
function ServiceOrderDraftEditor({
  serviceOrder,
  services,
  onChanged,
}: {
  serviceOrder: ServiceOrderResponse;
  services: DentalServiceResponse[];
  onChanged: () => Promise<void>;
}) {
  const serviceOrderId = serviceOrder.serviceOrderId;
  const items = serviceOrder.items;
  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [serviceSearch, setServiceSearch] = useState("");
  const [freeDescription, setFreeDescription] = useState("");
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const popularServices = getPopularServices(services);

  // Lọc dịch vụ theo từ khoá tìm kiếm của bác sĩ
  const filteredServices = services.filter((s) =>
    s.serviceName.toLowerCase().includes(serviceSearch.toLowerCase())
  );

  const handleServiceSelect = (id: string) => {
    setSelectedServiceId(id);
    const svc = services.find((s) => String(s.serviceId) === id);
    if (svc) {
      setUnitPrice(svc.price);
      setFreeDescription("");
    }
  };

  const handleAddItem = async () => {
    if (!selectedServiceId && !freeDescription.trim()) {
      toast.warning("Chọn dịch vụ hoặc nhập mô tả.");
      return;
    }
    if (unitPrice <= 0) {
      toast.warning("Đơn giá phải lớn hơn 0.");
      return;
    }
    setSaving(true);
    try {
      await addServiceOrderItem(serviceOrderId, {
        serviceId: selectedServiceId || undefined,
        description:
          freeDescription ||
          services.find((s) => String(s.serviceId) === selectedServiceId)?.serviceName ||
          "",
        estimatedPrice: unitPrice,
        quantity,
      });
      toast.success("Thêm dịch vụ thành công.");
      setSelectedServiceId("");
      setFreeDescription("");
      setUnitPrice(0);
      setQuantity(1);
      await onChanged();
    } catch {
      toast.error("Thêm dịch vụ thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    try {
      await removeServiceOrderItem(serviceOrderId, itemId);
      toast.success("Đã xoá dịch vụ.");
      await onChanged();
    } catch {
      toast.error("Xoá dịch vụ thất bại.");
    }
  };

  const handleSend = () => {
    if (items.length === 0) {
      toast.warning("Phiếu chỉ định phải có ít nhất một dịch vụ.");
      return;
    }
    setShowConfirmModal(true);
  };

  const handleSendSubmit = async () => {
    setShowConfirmModal(false);
    setConfirming(true);
    try {
      await sendServiceOrder(serviceOrderId);
      toast.success("Đã gửi phiếu chỉ định sang quầy thu ngân.");
      await onChanged();
    } catch {
      toast.error("Gửi phiếu chỉ định thất bại.");
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Modal xác nhận gửi phiếu sang quầy */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="card w-full max-w-sm mx-4 space-y-4">
            <div className="text-base font-medium text-neutral-800">Xác nhận gửi phiếu chỉ định</div>
            <p className="text-sm text-neutral-600">
              Sau khi gửi, bạn <span className="font-medium text-red-500">không thể thêm hoặc xoá dịch vụ</span> nữa.
              Thu ngân sẽ xác nhận giá và lập hóa đơn chính thức. Giá trên phiếu mang tính tham khảo.
            </p>
            <p className="text-sm text-neutral-500">Bạn có chắc chắn muốn tiếp tục?</p>
            <div className="flex gap-2 pt-1">
              <button
                className="btn btn-primary"
                disabled={confirming}
                onClick={handleSendSubmit}
              >
                Đồng ý, gửi sang quầy
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => setShowConfirmModal(false)}
              >
                Huỷ bỏ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chip gợi ý dịch vụ hay dùng — click để điền nhanh vào form */}
      {popularServices.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-neutral-400 uppercase tracking-wider">Dịch vụ hay dùng</p>
          <div className="flex flex-wrap gap-2">
            {popularServices.map((svc) => {
              const alreadyAdded = items.some(
                (i) => i.serviceId != null && String(i.serviceId) === String(svc.serviceId)
              );
              return (
                <button
                  key={svc.serviceId}
                  type="button"
                  disabled={alreadyAdded}
                  onClick={() => handleServiceSelect(String(svc.serviceId))}
                  title={alreadyAdded ? "Đã thêm vào phiếu" : svc.serviceName}
                  className={[
                    "px-3 py-1.5 rounded-xl border text-xs transition-colors",
                    alreadyAdded
                      ? "border-neutral-100 bg-neutral-50 text-neutral-300 cursor-not-allowed"
                      : selectedServiceId === String(svc.serviceId)
                      ? "border-dental-500 bg-dental-50 text-dental-700"
                      : "border-neutral-200 text-neutral-600 hover:border-dental-300 hover:text-dental-600",
                  ].join(" ")}
                >
                  {svc.serviceName}
                  {!alreadyAdded && (
                    <span className="ml-1.5 text-neutral-400">{formatCurrency(svc.price)}</span>
                  )}
                  {alreadyAdded && <span className="ml-1 text-xs">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bảng dịch vụ đã thêm */}
      <table className="data-table">
        <thead>
          <tr>
            <th>Dịch vụ / Mô tả</th>
            <th>Giá tham khảo</th>
            <th>SL</th>
            <th>Tạm tính</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.serviceOrderItemId}>
              <td>{item.serviceName ?? item.description}</td>
              <td>{formatCurrency(item.estimatedPrice)}</td>
              <td>{item.quantity}</td>
              <td>{formatCurrency(item.subtotal)}</td>
              <td>
                <button className="btn btn-danger" onClick={() => handleRemoveItem(item.serviceOrderItemId)}>
                  Xoá
                </button>
              </td>
            </tr>
          ))}
          {items.length === 0 && (
            <tr>
              <td colSpan={5} className="text-center text-neutral-400">Chưa có dịch vụ nào</td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Form thêm dịch vụ */}
      <div className="grid grid-cols-2 gap-3 items-end">
        <div>
          <label className="form-label">Chọn dịch vụ có sẵn (tuỳ chọn)</label>
          <input
            type="text"
            className="form-input mb-1.5 text-sm"
            placeholder="Tìm dịch vụ..."
            value={serviceSearch}
            onChange={(e) => setServiceSearch(e.target.value)}
            disabled={!!selectedServiceId}
          />
          <select
            className="form-input"
            value={selectedServiceId}
            onChange={(e) => handleServiceSelect(e.target.value)}
          >
            <option value="">-- Dịch vụ tự do --</option>
            {filteredServices.map((s) => (
              <option key={s.serviceId} value={String(s.serviceId)}>
                {s.serviceName} ({formatCurrency(s.price)})
              </option>
            ))}
          </select>
          {selectedServiceId && (
            <button
              type="button"
              className="text-xs text-neutral-400 hover:text-red-600 mt-1"
              onClick={() => {
                setSelectedServiceId("");
                setServiceSearch("");
                setUnitPrice(0);
              }}
            >
              ✕ Bỏ chọn dịch vụ
            </button>
          )}
        </div>
        <div>
          <label className="form-label">Mô tả (dịch vụ tự do / BRACES / IMPLANT)</label>
          <input
            className="form-input"
            value={freeDescription}
            disabled={!!selectedServiceId}
            onChange={(e) => setFreeDescription(e.target.value)}
            placeholder="Ví dụ: Điều chỉnh mắc cài tháng 3"
          />
        </div>
        <div>
          <label className="form-label">Giá tham khảo (VNĐ)</label>
          <input type="number" className="form-input" value={unitPrice}
            onChange={(e) => setUnitPrice(Number(e.target.value))} />
        </div>
        <div>
          <label className="form-label">Số lượng</label>
          <input type="number" min={1} className="form-input" value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))} />
        </div>
      </div>

      <button className="btn btn-primary" disabled={saving} onClick={handleAddItem}>
        + Thêm dịch vụ
      </button>

      <div className="border-t border-neutral-100 pt-3">
        <button className="btn btn-primary" disabled={confirming} onClick={handleSend}>
          Gửi sang quầy thanh toán
        </button>
      </div>
    </div>
  );
}

// Hiển thị tóm tắt phiếu chỉ định chỉ đọc sau khi đã gửi hoặc hoàn thành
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
        <span>Tổng tạm tính (giá tham khảo)</span>
        <span>{formatCurrency(total)}</span>
      </div>
      <p className="text-xs text-neutral-400 italic">
        Giá chính thức do Thu ngân xác nhận sau. Hóa đơn chưa được lập.
      </p>
    </div>
  );
}

// Nút in phiếu khám sau khi bác sĩ gửi phiếu chỉ định — không đổi trạng thái
function MedicalRecordExportAction({
  booking,
  medicalRecord,
}: {
  booking: BookingDetailResponse;
  medicalRecord: MedicalRecordResponse;
}) {
  const [viewing, setViewing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleView = async () => {
    setViewing(true);
    try {
      // Tạo PDF chỉ gồm phiếu khám — invoice = null vì chưa có hóa đơn chính thức
      const blob = await buildClinicPdf(booking, medicalRecord, null);
      openPdfInNewTab(blob);
    } catch {
      toast.error("Xem phiếu khám thất bại.");
    } finally {
      setViewing(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await buildClinicPdf(booking, medicalRecord, null);
      downloadPdfBlob(blob, `phieu-kham-${booking.bookingCode}.pdf`);
      toast.success("Đã xuất phiếu khám PDF.");
    } catch {
      toast.error("Xuất phiếu khám thất bại.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex gap-2">
      <button className="btn btn-secondary" disabled={viewing || exporting} onClick={handleView}>
        {viewing ? "Đang tải..." : "Xem phiếu khám"}
      </button>
      <button className="btn btn-primary" disabled={exporting || viewing} onClick={handleExport}>
        {exporting ? "Đang xuất..." : "In phiếu khám PDF"}
      </button>
    </div>
  );
}

// Hiển thị tóm tắt hóa đơn chính thức đã được thu ngân lập
function InvoiceSummary({ invoice }: { invoice: InvoiceResponse }) {
  return (
    <div className="space-y-2">
      <table className="data-table">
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
      <div className="flex justify-between items-center pt-2 text-base font-medium text-neutral-800 border-t border-neutral-100">
        <span>Tổng tiền cần thu</span>
        <span className="text-dental-600">{formatCurrency(invoice.finalAmount)}</span>
      </div>
    </div>
  );
}

// Khu vực xuất tài liệu sau khi invoice đã chốt (PENDING).
// Vẽ PDF gộp hoàn toàn phía FE bằng buildClinicPdf — không cần gọi 2 API BE rồi merge.
// Bác sĩ không thu tiền ở đây — việc đó thuộc về Thu ngân.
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

  // Mở file PDF hóa đơn trong tab mới (không tải xuống)
  const handleView = async () => {
    setViewing(true);
    try {
      const blob = await buildClinicPdf(booking, medicalRecord, invoice);
      openPdfInNewTab(blob);
    } catch {
      toast.error("Xem hóa đơn thất bại. Vui lòng thử lại.");
    } finally {
      setViewing(false);
    }
  };

  // Tải file PDF hóa đơn về máy người dùng
  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await buildClinicPdf(booking, medicalRecord, invoice);
      downloadPdfBlob(blob, `hoa-don-${invoice.bookingCode}.pdf`);
      toast.success("Đã xuất hóa đơn PDF.");
    } catch {
      toast.error("Xuất hóa đơn PDF thất bại. Vui lòng thử lại.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="border-t border-neutral-100 pt-4 space-y-3">
      <p className="text-sm text-neutral-500">
        Đã chốt dịch vụ. Booking đang chờ Thu ngân xác nhận thu tiền.
        Tài liệu gồm phiếu khám lâm sàng và hóa đơn tạm tính gộp trong 1 file PDF.
      </p>
      <div className="flex gap-2">
        <button
          className="btn btn-secondary"
          disabled={viewing || exporting}
          onClick={handleView}
        >
          {viewing ? "Đang tải..." : "Xem hóa đơn"}
        </button>
        <button
          className="btn btn-primary"
          disabled={exporting || viewing}
          onClick={handleExport}
        >
          {exporting ? "Đang xuất..." : "In hóa đơn PDF"}
        </button>
      </div>
    </div>
  );
}
