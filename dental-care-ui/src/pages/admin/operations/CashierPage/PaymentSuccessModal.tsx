// Modal hiển thị kết quả thu tiền thành công — dùng chung cho cả 2 luồng (service order và trả góp)
import { useState } from "react";
import { Receipt } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency, formatDateTime } from "../../../../utils/formatUtils";
import { exportInvoicePdfForAdmin } from "../../../../api/invoiceApi";
import type { InvoiceResponse } from "../../../../api/invoiceApi";
import DialogA11y from "../../../../components/shared/DialogA11y";

interface PaymentSuccessModalProps {
  invoice: InvoiceResponse;
  onClose: () => void;
}

export default function PaymentSuccessModal({
  invoice,
  onClose,
}: PaymentSuccessModalProps) {
  const [exporting, setExporting] = useState(false);

  // Tải PDF hóa đơn qua endpoint Admin — tránh gọi endpoint /doctor khiến 403
  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const response = await exportInvoicePdfForAdmin(invoice.invoiceId);
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `hoadon-${invoice.bookingCode}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Không thể xuất tệp hóa đơn, vui lòng thử lại");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 backdrop-blur-sm p-4">
      <DialogA11y onClose={onClose} />
      <div className="card w-full max-w-md rounded-2xl border border-neutral-200">
        <div className="p-5 border-b border-neutral-200 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-dental-50 flex items-center justify-center text-dental-600">
            <Receipt size={20} />
          </div>
          <div>
            <h2 className="text-base font-medium text-neutral-800">
              Thu tiền thành công
            </h2>
            <p className="text-sm text-neutral-500 mt-0.5">
              {invoice.bookingCode} · {invoice.patientName}
            </p>
          </div>
        </div>

        <div className="p-5 space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-neutral-500">Tổng tiền đã thu</span>
            <span className="font-medium text-dental-700 text-base">
              {formatCurrency(invoice.finalAmount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Phương thức</span>
            <span className="text-neutral-800">
              {invoice.paymentMethod === 0 ? "Thu tại quầy" : "VNPAY"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-neutral-500">Thời gian</span>
            <span className="text-neutral-800">
              {invoice.paidAt ? formatDateTime(invoice.paidAt) : "—"}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2 p-5 border-t border-neutral-200">
          <button className="btn btn-secondary btn-sm" onClick={onClose}>
            Đóng
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleExportPdf}
            disabled={exporting}
          >
            {exporting ? "Đang xuất..." : "In hóa đơn"}
          </button>
        </div>
      </div>
    </div>
  );
}
