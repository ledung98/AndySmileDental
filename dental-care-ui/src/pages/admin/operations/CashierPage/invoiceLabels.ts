import type { InvoiceResponse } from "../../../../api/invoiceApi";

// Nhãn loại hóa đơn — phân biệt invoice thường vs invoice thu theo đợt BRACES/IMPLANT
export function invoiceKindLabel(invoice: InvoiceResponse): string {
  if (invoice.paymentScheduleId) return "Kỳ thanh toán Niềng răng";
  if (invoice.treatmentSessionId) return "Giai đoạn Implant";
  return "Hóa đơn buổi khám";
}
