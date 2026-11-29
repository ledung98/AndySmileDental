// Modal tạo Invoice PENDING từ phiếu chỉ định, bước thu tiền được thực hiện tại tab Chờ thu.
import { formatCurrency } from "../../../../utils/formatUtils";
import type { ServiceOrderResponse } from "../../../../api/serviceOrderApi";
import DialogA11y from "../../../../components/shared/DialogA11y";

// Item tạm — thu ngân có thể sửa đơn giá trước khi xác nhận
export interface DraftInvoiceItem {
  serviceOrderItemId: string;
  serviceId?: string;
  description: string;
  unitPrice: number;
  quantity: number;
}

interface Props {
  order: ServiceOrderResponse;
  draftItems: DraftInvoiceItem[];
  discountAmount: number;
  confirming: boolean;
  onUpdateItem: (index: number, field: keyof DraftInvoiceItem, value: string | number) => void;
  onDiscountChange: (v: number) => void;
  onConfirm: () => void;
  onClose: () => void;
}

export default function CreateInvoiceModal({
  order,
  draftItems,
  discountAmount,
  confirming,
  onUpdateItem,
  onDiscountChange,
  onConfirm,
  onClose,
}: Props) {
  // Tổng trước chiết khấu
  const total = draftItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const finalAmount = Math.max(0, total - discountAmount);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 backdrop-blur-sm p-4">
      <DialogA11y onClose={onClose} />
      <div className="card w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-neutral-200">
        <div className="flex items-center justify-between p-5 border-b border-neutral-200">
          <div>
            <h2 className="text-lg font-medium text-neutral-800">Tạo hóa đơn chờ thu</h2>
            <p className="text-sm text-neutral-500 mt-0.5">
              {order.bookingCode} · {order.patientName ?? ""} · Bác sĩ {order.doctorName}
            </p>
            <p className="mt-1 text-sm font-medium text-dental-700">
              {order.collectionFlow === "POST_EXAM" ? "Thu sau khám"
                : order.collectionFlow === "PRE_PROCEDURE" ? "Thu trước thủ thuật"
                  : "Chờ bác sĩ chọn luồng thu"}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={confirming}
            className="btn btn-secondary btn-sm w-8 h-8 flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Bảng dịch vụ — cho phép sửa đơn giá trước khi xác nhận */}
          <section>
            <h3 className="form-label mb-2">Danh sách dịch vụ (có thể điều chỉnh giá)</h3>
            <table className="data-table w-full">
              <thead>
                <tr>
                  <th>Dịch vụ / Mô tả</th>
                  <th className="w-32">Đơn giá (VND)</th>
                  <th className="w-16">SL</th>
                  <th className="w-32">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {draftItems.map((item, index) => (
                  <tr key={index}>
                    <td className="px-3 py-2 text-sm text-neutral-700">{item.description}</td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        className="form-input text-sm py-1 w-full"
                        value={item.unitPrice}
                        onChange={(e) => onUpdateItem(index, "unitPrice", Number(e.target.value))}
                      />
                    </td>
                    <td className="px-3 py-2 text-sm text-center text-neutral-600">
                      {item.quantity}
                    </td>
                    <td className="px-3 py-2 text-sm font-medium text-neutral-800">
                      {formatCurrency(item.unitPrice * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Chiết khấu và tổng cuối */}
            <div className="mt-3 flex flex-col items-end gap-2 text-sm">
              <div className="flex items-center gap-3">
                <span className="text-neutral-500">Chiết khấu (VND)</span>
                <input
                  type="number"
                  min={0}
                  className="form-input text-sm py-1 w-36 text-right"
                  value={discountAmount}
                  onChange={(e) => onDiscountChange(Number(e.target.value))}
                />
              </div>
              <div className="flex items-center gap-3 font-medium text-neutral-800">
                <span>Tổng tiền cần thu</span>
                <span className="text-dental-700 text-base">{formatCurrency(finalAmount)}</span>
              </div>
            </div>
          </section>

          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            Hóa đơn sẽ ở trạng thái chờ thu. Chỉ xác nhận đã thu tại quầy sau khi nhân viên nhận tiền.
          </p>
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-neutral-200">
          <button
            onClick={onClose}
            disabled={confirming}
            className="btn btn-secondary btn-sm"
          >
            Huỷ
          </button>
          <button
            onClick={onConfirm}
            disabled={confirming}
            className="btn btn-primary btn-sm disabled:opacity-60"
          >
            {confirming ? "Đang xử lý..." : "Tạo hóa đơn chờ thu"}
          </button>
        </div>
      </div>
    </div>
  );
}
