// Kiểu kênh thanh toán và cấu hình VNPay dùng chung cho PaymentMethodPicker và các màn hình thu tiền
export type PaymentChannel = "CASH" | "VIETQR" | "VNPAY_APP" | "VNPAY_LINK";
// Giữ tên cũ để các màn hình chỉ thu OFFLINE không phải đổi kiểu dữ liệu.
export type OfflinePaymentChannel = PaymentChannel;

// Chỉ hai kênh OFFLINE mới được bấm "Xác nhận đã nhận tiền".
export const isOfflineChannel = (channel: PaymentChannel | null): channel is "CASH" | "VIETQR" =>
  channel === "CASH" || channel === "VIETQR";

// Cấu hình kênh VNPay tập trung tại đây. Muốn ẩn kênh đường dẫn khi triển khai thật,
// đặt VITE_VNPAY_CHANNELS=VNPAY_APP trong file env, không sửa các màn hình dùng component.
export const VNPAY_ENABLED = import.meta.env.VITE_VNPAY_ENABLED === "true";
export const VNPAY_CHANNELS: PaymentChannel[] = String(import.meta.env.VITE_VNPAY_CHANNELS ?? "VNPAY_APP,VNPAY_LINK")
  .split(",")
  .map((value) => value.trim())
  .filter((value): value is PaymentChannel => value === "VNPAY_APP" || value === "VNPAY_LINK");
// Mặc định chọn kênh đường dẫn vì sandbox chỉ thanh toán được bằng thẻ test.
export const DEFAULT_VNPAY_CHANNEL: PaymentChannel | null = VNPAY_CHANNELS.includes("VNPAY_LINK")
  ? "VNPAY_LINK"
  : VNPAY_CHANNELS[0] ?? null;

// Khách đang được thu bằng VNPay: màn hình ẩn nút xác nhận thủ công, chỉ để nút Đóng.
// value null vẫn tính là VNPay khi kênh VNPay đang bật, vì picker chọn sẵn kênh mặc định.
export const isVnPaySelected = (channel: PaymentChannel | null, vnpayInvoiceId?: string) =>
  channel === "VNPAY_APP" || channel === "VNPAY_LINK"
  || (channel === null && VNPAY_ENABLED && !!vnpayInvoiceId && DEFAULT_VNPAY_CHANNEL !== null);
