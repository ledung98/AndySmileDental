// Dịch vụ "Phí khám" do Admin thêm trong bảng giá, dùng khi bệnh nhân không làm dịch vụ nào.
// Nhận diện theo đúng tên, nên Admin cần đặt tên dịch vụ là "Phí khám".
export const EXAM_FEE_SERVICE_NAME = "Phí khám";

// So tên không phân biệt hoa thường và khoảng trắng thừa
export const isExamFeeService = (service: { serviceName: string }): boolean =>
  service.serviceName.normalize("NFC").trim().toLowerCase()
    === EXAM_FEE_SERVICE_NAME.normalize("NFC").toLowerCase();

// Hóa đơn nháp chỉ có đúng một dòng phí khám, số lượng 1: ca đang theo nhánh "Ra về, thu phí khám".
// Có dòng trùng hoặc dòng khác thì trả false để bác sĩ thấy bộ soạn dịch vụ và tự sửa.
export const isExamFeeDraft = (
  invoice: { status: number; items: { serviceId: string | null; quantity: number }[] } | null,
  examFee: { serviceId: number } | null,
): boolean =>
  Boolean(invoice && examFee && invoice.status === 0 && invoice.items.length === 1
    && invoice.items[0].serviceId === String(examFee.serviceId) && invoice.items[0].quantity === 1);
