import { useState } from "react";
import { createPortal } from "react-dom";
import DialogA11y from "../../../components/shared/DialogA11y";

interface CancelModalProps {
  bookingCode: string;
  // Lịch tái khám chờ chọn giờ (trạng thái 8): bỏ một buổi, kế hoạch điều trị giữ nguyên
  followUp?: boolean;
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
export default function CancelModal({ bookingCode, followUp = false, submitting, onConfirm, onClose }: CancelModalProps) {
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

  // Portal ra body vì khung trang có transform làm position fixed bị gò vào vùng nội dung
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 px-4">
      <DialogA11y onClose={onClose} />
      <div className="bg-surface-raised rounded-2xl border border-neutral-200 w-full max-w-md p-6 space-y-4">
        <h2 className="text-base font-medium text-neutral-800">{followUp ? "Bỏ buổi tái khám" : "Xác nhận hủy lịch"}</h2>
        <p className="text-sm text-neutral-500">
          {followUp ? "Bạn sắp bỏ buổi tái khám" : "Bạn sắp hủy lịch hẹn"}{" "}
          <span className="font-medium text-neutral-700">{bookingCode}</span>.
          Hành động này không thể hoàn tác.
          {followUp && " Kế hoạch điều trị vẫn giữ nguyên; liên hệ phòng khám nếu muốn hẹn lại buổi này."}
        </p>

        <div className="space-y-3">
          {/* Chip lý do gợi ý — giúp bệnh nhân chọn nhanh, không phải nhập từ đầu */}
          <div>
            <p id="cancel-reason-label" className="form-label">Lý do hủy</p>
            <div role="group" aria-labelledby="cancel-reason-label" className="flex flex-wrap gap-2 mt-1.5">
              {CANCEL_REASON_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={submitting}
                  aria-pressed={selectedChip === chip}
                  onClick={() => handleChipClick(chip)}
                  className={[
                    "px-3 py-1 min-h-9 rounded-full text-[13px] border transition-colors",
                    selectedChip === chip
                      ? "bg-dental-50 border-dental-500 text-dental-700"
                      : "bg-surface-raised border-neutral-200 text-neutral-600",
                    submitting ? "cursor-not-allowed" : "cursor-pointer",
                  ].join(" ")}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Textarea: luôn hiện nhưng placeholder đổi theo ngữ cảnh */}
          <label htmlFor="cancel-reason" className="sr-only">Lý do hủy chi tiết</label>
          <textarea
            id="cancel-reason"
            maxLength={500}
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
            <p className="text-[12px] text-red-500">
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
            {submitting ? "Đang hủy..." : followUp ? "Bỏ buổi tái khám" : "Xác nhận hủy"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
