// Khối "Bệnh nhân không làm dịch vụ" ở đầu bước 2: ra về thu phí khám hoặc ra về không thu phí
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { completeWithoutCharge, type NoChargeReason } from "../../../../api/doctorBookingApi";
import { addInvoiceItem, createDraftInvoice, removeInvoiceItem, type InvoiceResponse } from "../../../../api/invoiceApi";
import type { ServiceOrderResponse } from "../../../../api/serviceOrderApi";
import type { DentalServiceResponse } from "../../../../types/dentalService";
import ConfirmModal from "../../../../components/shared/ConfirmModal";
import DialogA11y from "../../../../components/shared/DialogA11y";
import { createIdempotencyKey } from "../../../../utils/idempotency";
import { formatCurrency } from "../../../../utils/formatUtils";
import { getCommandErrorMessage, getErrorMessage } from "../../../../utils/errorUtils";
import { EXAM_FEE_SERVICE_NAME } from "../../../../utils/examFee";

const NO_CHARGE_REASONS: { value: NoChargeReason; label: string }[] = [
  { value: "PATIENT_DECLINED", label: "Bệnh nhân chưa muốn điều trị" },
  { value: "CONSULTATION_ONLY", label: "Chỉ tư vấn" },
  { value: "NO_TREATMENT_NEEDED", label: "Không cần điều trị" },
  { value: "FOLLOW_UP_ONLY", label: "Chỉ tái khám" },
  { value: "INCLUDED_IN_PLAN", label: "Đã bao gồm trong kế hoạch" },
  { value: "OTHER", label: "Lý do khác" },
];

export default function NoServiceExitPanel({
  bookingId,
  invoice,
  serviceOrder,
  hasRecord,
  missingLabels,
  examFeeService,
  examFeeDraft,
  onGoToRecord,
  onChanged,
}: {
  bookingId: string;
  invoice: InvoiceResponse | null;
  serviceOrder: ServiceOrderResponse | null;
  hasRecord: boolean;
  missingLabels: string[];
  examFeeService: DentalServiceResponse | null;
  examFeeDraft: boolean;
  onGoToRecord: () => void;
  onChanged: () => Promise<void>;
}) {
  const noChargeKey = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmFee, setConfirmFee] = useState(false);
  const [showNoCharge, setShowNoCharge] = useState(false);
  const [reason, setReason] = useState<NoChargeReason | "">("");
  const [note, setNote] = useState("");

  // Ca đã chọn nhánh thu phí khám: chỉ còn bước bấm "Hoàn thành ca" ở thanh trên, hoặc đổi ý
  if (examFeeDraft && invoice) {
    const fee = invoice.items[0];
    const handleUndo = async () => {
      setBusy(true);
      try {
        await removeInvoiceItem(invoice.invoiceId, fee.invoiceItemId);
        await onChanged();
      } catch (error) {
        toast.error(getCommandErrorMessage(error, "Chưa bỏ được phí khám, vui lòng thử lại."));
      } finally {
        setBusy(false);
      }
    };
    return (
      <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dental-200 bg-dental-50 p-4">
        <div className="text-sm text-dental-800">
          <p className="font-medium">Bệnh nhân không làm dịch vụ, ra về và thu phí khám {formatCurrency(fee.unitPrice)}</p>
          <p className="mt-0.5">Thanh toán sau khám. Bấm "Hoàn thành ca" ở thanh trên để gửi quầy thu.</p>
        </div>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleUndo}>
          {busy ? "Đang bỏ..." : "Đổi ý, chọn dịch vụ khác"}
        </button>
      </div>
    );
  }

  // Đã thu tiền trước thủ thuật thì ca đang làm thủ thuật, không còn nhánh ra về
  if (invoice?.status === 2) return null;

  // Lý do khóa chung cho cả hai nút, xét theo thứ tự ưu tiên
  const blocked: { text: string; goToRecord?: boolean } | null =
    serviceOrder?.status === 1 ? { text: "Phiếu chỉ định cũ đang chờ quầy lập hóa đơn." }
      : invoice?.status === 1 ? { text: "Khoản thu đã gửi quầy. Nhờ lễ tân hủy khoản thu rồi chọn lại." }
          : !hasRecord ? { text: "Lưu phiếu khám ở bước 1 trước khi kết thúc.", goToRecord: true }
            : missingLabels.length > 0 ? { text: `Cần điền ${missingLabels.join(", ")} ở bước 1 trước khi kết thúc.`, goToRecord: true }
              : invoice && invoice.items.length > 0 ? { text: "Bỏ các dịch vụ đã chọn bên dưới trước khi chọn ra về." }
                : null;
  const feeBlocked = blocked?.text
    ?? (examFeeService ? null : `Chưa có dịch vụ "${EXAM_FEE_SERVICE_NAME}" trong bảng giá, nhờ Admin thêm.`);

  // Tạo nháp nếu chưa có rồi thêm đúng một dòng phí khám theo giá Admin đã nhập
  const handleAddExamFee = async () => {
    if (!examFeeService || busy) return;
    setBusy(true);
    try {
      const draft = invoice ?? (await createDraftInvoice(bookingId)).data.data;
      await addInvoiceItem(draft.invoiceId, {
        serviceId: String(examFeeService.serviceId),
        description: examFeeService.serviceName,
        unitPrice: examFeeService.price,
        quantity: 1,
      });
      setConfirmFee(false);
      toast.success('Đã chọn thu phí khám. Bấm "Hoàn thành ca" để gửi quầy thu.');
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Chưa thêm được phí khám, vui lòng thử lại."));
    } finally {
      await onChanged();
      setBusy(false);
    }
  };

  // Kết thúc ca không hóa đơn; giữ key khi lỗi mạng để bấm lại không tạo thao tác trùng
  const handleNoCharge = async () => {
    if (!reason || busy) return;
    if (reason === "OTHER" && !note.trim()) return;
    setBusy(true);
    noChargeKey.current ??= createIdempotencyKey();
    try {
      await completeWithoutCharge(bookingId, { reason, note: note.trim() || undefined }, noChargeKey.current);
      noChargeKey.current = null;
      setShowNoCharge(false);
      toast.success("Đã kết thúc ca, không thu phí.");
    } catch (error) {
      toast.error(getCommandErrorMessage(error, "Chưa kết thúc được ca, vui lòng thử lại."));
      if (getErrorMessage(error).includes("IDEMPOTENCY_KEY_REUSED")) noChargeKey.current = null;
    } finally {
      await onChanged();
      setBusy(false);
    }
  };

  const feeLabel = examFeeService ? `Ra về, thu phí khám ${formatCurrency(examFeeService.price)}` : "Ra về, thu phí khám";

  return (
    <div className="space-y-3 rounded-2xl border border-neutral-200 p-4">
      <div>
        <p className="text-sm font-medium text-neutral-800">Bệnh nhân không làm dịch vụ</p>
        <p className="mt-0.5 text-xs text-neutral-500">Chọn một cách kết thúc ca khi bệnh nhân ra về.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary" disabled={busy || Boolean(feeBlocked)}
          onClick={() => setConfirmFee(true)}>
          {feeLabel}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy || Boolean(blocked)}
          onClick={() => { noChargeKey.current = null; setShowNoCharge(true); }}>
          Ra về, không thu phí
        </button>
      </div>
      {feeBlocked && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-red-700">
          <span>{feeBlocked}</span>
          {blocked?.goToRecord && (
            <button type="button" className="font-medium underline" onClick={onGoToRecord}>Đến bước 1</button>
          )}
        </p>
      )}

      {confirmFee && examFeeService && createPortal(
        <ConfirmModal
          title="Ra về, thu phí khám"
          message={`Hóa đơn gồm một dòng "${examFeeService.serviceName}" ${formatCurrency(examFeeService.price)}, thanh toán sau khám. Sau đó bấm "Hoàn thành ca" để gửi quầy thu tiền mặt hoặc VNPay.`}
          confirmLabel="Chọn thu phí khám"
          submitting={busy}
          onConfirm={handleAddExamFee}
          onCancel={() => setConfirmFee(false)}
        />,
        document.body,
      )}

      {showNoCharge && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-neutral-900/50 p-4">
          <DialogA11y onClose={() => setShowNoCharge(false)} disableEscape={busy} />
          <div role="dialog" aria-modal="true" aria-labelledby="no-charge-title" className="card w-full max-w-lg space-y-4 p-5">
            <div>
              <h2 id="no-charge-title" className="text-lg font-medium text-neutral-900">Ra về, không thu phí</h2>
              <p className="mt-1 text-sm text-neutral-500">Ca khám chuyển sang hoàn thành và không tạo hóa đơn.</p>
            </div>
            <div>
              <label className="form-label" htmlFor="no-charge-reason">Lý do <span className="text-red-500">*</span></label>
              <select id="no-charge-reason" className="form-input" value={reason}
                onChange={(event) => setReason(event.target.value as NoChargeReason | "")}>
                <option value="">Chọn lý do</option>
                {NO_CHARGE_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
            {reason === "OTHER" && (
              <div>
                <label className="form-label" htmlFor="no-charge-note">Ghi chú <span className="text-red-500">*</span></label>
                <textarea id="no-charge-note" className="form-input min-h-24" value={note} onChange={(event) => setNote(event.target.value)} />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setShowNoCharge(false)}>Hủy</button>
              <button type="button" className="btn btn-primary"
                disabled={busy || !reason || (reason === "OTHER" && !note.trim())}
                onClick={handleNoCharge}>
                {busy ? "Đang kết thúc..." : "Kết thúc ca"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
