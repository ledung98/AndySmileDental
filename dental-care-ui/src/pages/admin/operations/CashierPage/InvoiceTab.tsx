// Tab "Chờ thu" và "Đã thu" — bảng danh sách invoice, nút thu tiền hoặc xem chi tiết
import SkeletonRow from "../../../../components/ui/SkeletonRow";
import Pagination from "../../../../components/ui/Pagination";
import { formatCurrency, formatDateTime } from "../../../../utils/formatUtils";
import { Receipt } from "lucide-react";
import { canCollectInvoice, type InvoiceResponse } from "../../../../api/invoiceApi";

// Nhãn loại hóa đơn — phân biệt invoice thường vs invoice thu theo đợt BRACES/IMPLANT
export function invoiceKindLabel(invoice: InvoiceResponse): string {
  if (invoice.paymentScheduleId) return "Kỳ thanh toán Niềng răng";
  if (invoice.treatmentSessionId) return "Giai đoạn Implant";
  return "Hóa đơn buổi khám";
}

interface InvoiceTabProps {
  tab: "pending" | "paid";
  invoices: InvoiceResponse[];
  loading: boolean;
  totalElements: number;
  totalPages: number;
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (s: number) => void;
  onOpenModal: (invoice: InvoiceResponse) => void;
}

// Bảng invoice chờ thu hoặc đã thu — dùng chung, prop tab quyết định cột và nút
export default function InvoiceTab({
  tab,
  invoices,
  loading,
  totalElements,
  totalPages,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onOpenModal,
}: InvoiceTabProps) {
  return (
    <>
      <div className="card p-0 overflow-x-auto">
        <table className="data-table w-full">
          <thead>
            <tr>
              <th>Lịch hẹn</th>
              <th>Bệnh nhân</th>
              <th>Loại hóa đơn</th>
              <th>Số tiền</th>
              {tab === "paid" && <th>Thời gian thu</th>}
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 6 }).map((_, i) => (
                <SkeletonRow key={i} cols={tab === "paid" ? 6 : 5} />
              ))}

            {!loading && invoices.length === 0 && (
              <tr>
                <td colSpan={tab === "paid" ? 6 : 5} className="py-4">
                  <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50 py-10 text-center mx-4">
                    <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center mx-auto mb-3">
                      <Receipt size={18} className="text-neutral-400" />
                    </div>
                    <p className="text-sm font-medium text-neutral-600">
                      {tab === "pending" ? "Không có hóa đơn chờ thu" : "Không có hóa đơn nào"}
                    </p>
                    <p className="text-xs text-neutral-400 mt-1">
                      {tab === "pending"
                        ? "Tất cả hóa đơn đã được xử lý."
                        : "Không có hóa đơn nào đã thu trong khoảng thời gian này."}
                    </p>
                  </div>
                </td>
              </tr>
            )}

            {invoices.map((invoice) => (
              <tr key={invoice.invoiceId}>
                <td>
                  <span className="font-medium text-dental-700 text-xs">
                    {invoice.bookingCode}
                  </span>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    {formatDateTime(invoice.createdAt)}
                  </p>
                </td>
                <td>
                  <p className="text-sm font-medium text-neutral-800">
                    {invoice.patientName}
                  </p>
                  <p className="text-xs text-neutral-400">
                    {invoice.patientCode}
                    {invoice.patientPhone ? ` · ${invoice.patientPhone}` : ""}
                  </p>
                </td>
                <td>
                  <span className="badge badge-neutral">
                    {invoiceKindLabel(invoice)}
                  </span>
                </td>
                <td className="font-medium text-neutral-800">
                  {formatCurrency(invoice.finalAmount)}
                </td>
                {tab === "paid" && (
                  <td className="text-xs text-neutral-500">
                    {invoice.paidAt ? formatDateTime(invoice.paidAt) : "—"}
                  </td>
                )}
                <td>
                  {tab === "pending" ? (
                    <button
                      className="btn btn-primary text-xs py-1.5 px-3"
                      onClick={() => onOpenModal(invoice)}
                    >
                      {canCollectInvoice(invoice) ? "Thu tiền" : "Xem trạng thái"}
                    </button>
                  ) : (
                    <button
                      className="btn btn-secondary text-xs py-1.5 px-3"
                      onClick={() => onOpenModal(invoice)}
                    >
                      Xem chi tiết
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        totalElements={totalElements}
        itemLabel="hóa đơn"
        onPageChange={onPageChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
      />
    </>
  );
}
