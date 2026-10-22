import { useState } from "react";
import { createMedicalRecord } from "../../../../api/medicalRecordApi";
import { toast } from "sonner";
import { SERVICE_TYPE_LABEL } from "./bookingDetailConstants";

interface Props {
  bookingId: string;
  isDone: boolean;
  /* serviceType lấy từ booking để hiển thị readonly, không cho bác sĩ chọn lại */
  bookingServiceType?: number | null;
  onCreated: () => Promise<void>;
  onCancel: () => void;
}

// Form mở hồ sơ khám — chỉ 1 field tùy chọn là vị trí răng (FDI)
// serviceType được hiển thị readonly từ booking, BE tự resolve không cần FE truyền lên
export function MedicalRecordCreateForm({ bookingId, bookingServiceType, onCreated, onCancel }: Props) {
  const [saving, setSaving] = useState(false);
  const [toothPosition, setToothPosition] = useState("");

  // Niềng răng (serviceType=1) không dùng vị trí răng FDI riêng lẻ
  const isBraces = bookingServiceType === 1;

  const handleCreate = async () => {
    setSaving(true);
    try {
      await createMedicalRecord(bookingId, {
        toothPosition: (!isBraces && toothPosition) ? toothPosition : undefined,
      });
      toast.success("Mở hồ sơ khám thành công.");
      await onCreated();
    } catch {
      toast.error("Mở hồ sơ khám thất bại. Vui lòng kiểm tra lại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">

      {/* Loại dịch vụ — chỉ xem, lấy từ booking, không cho chọn lại */}
      <div>
        <label className="form-label">Loại dịch vụ</label>
        <div className="form-input bg-neutral-50 text-neutral-600 cursor-default">
          {bookingServiceType != null
            ? (SERVICE_TYPE_LABEL[bookingServiceType] ?? "Không xác định")
            : "Không xác định"}
        </div>
      </div>

      {/* Vị trí răng — tùy chọn, không hiện cho Niềng răng */}
      {!isBraces && (
        <div>
          <label className="form-label">Vị trí răng (FDI) — tùy chọn</label>
          <input
            className="form-input"
            placeholder="Ví dụ: 16, 17, 26"
            value={toothPosition}
            onChange={(e) => setToothPosition(e.target.value)}
          />
          <p className="text-xs text-neutral-400 mt-1">
            Ký hiệu FDI: hàm trên phải bắt đầu từ 11, hàm dưới từ 31. Có thể bỏ trống và điền sau.
          </p>
        </div>
      )}

      <p className="text-xs text-neutral-400">
        Chẩn đoán, ghi chú khám và ngày tái khám sẽ điền trong phần chi tiết sau khi mở hồ sơ.
      </p>

      <div className="flex gap-2 pt-1">
        <button className="btn btn-primary" disabled={saving} onClick={handleCreate}>
          {saving ? "Đang mở..." : "Mở hồ sơ khám"}
        </button>
        <button className="btn btn-secondary" onClick={onCancel}>Huỷ</button>
      </div>
    </div>
  );
}
