import { useState } from "react";

interface CancelModalProps {
  bookingCode: string;
  submitting: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

// Các lý do gợi ý để bệnh nhân chọn nhanh thay vì nhập tay từ đầu.
// Chip "Khác" là sentinel — khi chọn chip này, textarea trở thành bắt buộc nhập tay.
const CANCEL_REASON_CHIPS = [
  "Bận việc đột xuất",
  "Thay đổi kế hoạch",
  "Sức khỏe không cho phép",
  "Muốn chọn giờ khác",
  "Khác",
] as const;

// Modal xác nhận hủy lịch hẹn — bệnh nhân chọn chip lý do gợi ý hoặc nhập tay
export default function CancelModal({ bookingCode, submitting, onConfirm, onClose }: CancelModalProps) {
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  // Khi chọn chip: điền sẵn text vào ô (trừ chip Khác), đánh dấu chip đang active
  function handleChipClick(chip: string) {
    setSelectedChip(chip);
    if (chip !== "Khác") {
      setReason(chip);
    } else {
      // Chip Khác: xóa text cũ để buộc người dùng nhập tay
      setReason("");
    }
  }

  const isCustom = selectedChip === "Khác";
  const canSubmit = !submitting && reason.trim().length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
        <h2 className="text-base font-medium text-neutral-800">Xác nhận hủy lịch</h2>
        <p className="text-sm text-neutral-500">
          Bạn sắp hủy lịch hẹn{" "}
          <span className="font-medium text-neutral-700">{bookingCode}</span>.
          Hành động này không thể hoàn tác.
        </p>

        <div className="space-y-3">
          {/* Chip lý do gợi ý — giúp bệnh nhân chọn nhanh, không phải nhập từ đầu */}
          <div>
            <label className="form-label">Lý do hủy</label>
            <div className="flex flex-wrap gap-2 mt-1.5">
              {CANCEL_REASON_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleChipClick(chip)}
                  className="px-3 py-1 rounded-full text-[13px] border transition-colors"
                  style={{
                    background: selectedChip === chip ? "#E1F5EE" : "var(--surface-1)",
                    borderColor: selectedChip === chip ? "#1D9E75" : "var(--color-neutral-200)",
                    color: selectedChip === chip ? "#0F6E56" : "var(--color-neutral-600)",
                    cursor: submitting ? "not-allowed" : "pointer",
                  }}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Textarea: luôn hiện nhưng placeholder đổi theo ngữ cảnh */}
          <textarea
            className="form-input w-full resize-none"
            rows={3}
            placeholder={
              isCustom
                ? "Vui lòng nhập lý do cụ thể..."
                : "Hoặc nhập lý do khác..."
            }
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              // Nếu người dùng tự sửa text sau khi chọn chip, bỏ highlight chip đó
              if (selectedChip && selectedChip !== "Khác" && e.target.value !== selectedChip) {
                setSelectedChip(null);
              }
            }}
            disabled={submitting}
          />
          {/* Báo lỗi inline khi chọn "Khác" nhưng chưa nhập */}
          {isCustom && reason.trim().length === 0 && (
            <p className="text-[12px]" style={{ color: "#E24B4A" }}>
              Vui lòng nhập lý do cụ thể.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <button className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Quay lại
          </button>
          <button
            className="btn btn-danger"
            onClick={() => onConfirm(reason)}
            disabled={!canSubmit}
          >
            {submitting ? "Đang hủy..." : "Xác nhận hủy"}
          </button>
        </div>
      </div>
    </div>
  );
}
