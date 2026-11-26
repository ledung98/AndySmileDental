// Component chọn phương thức thanh toán dùng chung cho mọi màn hình thu tiền.
// Nhóm "Lễ tân xác nhận": Tiền mặt, VietQR (OFFLINE, nhân viên bấm xác nhận).
// Nhóm "Tự động xác nhận qua VNPay": quét bằng app ngân hàng, quét mã mở trang VNPay (IPN tự xác nhận).
// Màn hình chỉ bật VNPay khi truyền vnpayInvoiceId của Invoice PENDING đã chốt.
import { Banknote, QrCode, ScanLine, Smartphone, type LucideIcon } from "lucide-react";
import VnPayPaymentPanel from "./VnPayPaymentPanel";

export type PaymentChannel = "CASH" | "VIETQR" | "VNPAY_APP" | "VNPAY_LINK";
// Giữ tên cũ để các màn hình chỉ thu OFFLINE không phải đổi kiểu dữ liệu.
export type OfflinePaymentChannel = PaymentChannel;

// Chỉ hai kênh OFFLINE mới được bấm "Xác nhận đã nhận tiền".
export const isOfflineChannel = (channel: PaymentChannel | null): channel is "CASH" | "VIETQR" =>
  channel === "CASH" || channel === "VIETQR";

// Cấu hình kênh VNPay tập trung tại đây. Muốn ẩn kênh đường dẫn khi triển khai thật,
// đặt VITE_VNPAY_CHANNELS=VNPAY_APP trong file env, không sửa các màn hình dùng component.
const VNPAY_ENABLED = import.meta.env.VITE_VNPAY_ENABLED === "true";
const VNPAY_CHANNELS: PaymentChannel[] = String(import.meta.env.VITE_VNPAY_CHANNELS ?? "VNPAY_APP,VNPAY_LINK")
  .split(",")
  .map((value) => value.trim())
  .filter((value): value is PaymentChannel => value === "VNPAY_APP" || value === "VNPAY_LINK");
// Mặc định chọn kênh đường dẫn vì sandbox chỉ thanh toán được bằng thẻ test.
const DEFAULT_VNPAY_CHANNEL: PaymentChannel | null = VNPAY_CHANNELS.includes("VNPAY_LINK")
  ? "VNPAY_LINK"
  : VNPAY_CHANNELS[0] ?? null;

const OPTIONS: Record<PaymentChannel, { label: string; hint: string; icon: LucideIcon }> = {
  CASH: { label: "Tiền mặt", hint: "Nhận tiền rồi bấm xác nhận", icon: Banknote },
  VIETQR: { label: "Chuyển khoản VietQR", hint: "Kiểm tra tiền về rồi bấm xác nhận", icon: QrCode },
  VNPAY_APP: { label: "Quét bằng app ngân hàng", hint: "Mở trang VNPay trên máy quầy cho khách quét", icon: Smartphone },
  VNPAY_LINK: { label: "Quét mã mở trang VNPay", hint: "Khách quét bằng camera, thanh toán trên điện thoại", icon: ScanLine },
};

interface PaymentMethodPickerProps {
  // Kênh đang chọn; null khi màn hình vừa mở.
  value: PaymentChannel | null;
  // Callback khi người dùng bấm chọn phương thức
  onChange: (method: PaymentChannel) => void;
  // Số tiền cần thanh toán, dùng để tạo URL VietQR
  amount: number;
  // Mã tham chiếu (booking code hoặc session label), nhúng vào addInfo của VietQR
  bookingRef: string;
  // Hàm tạo URL VietQR, truyền từ ngoài để component không phụ thuộc trực tiếp vào invoiceApi
  buildQrUrl: (amount: number, ref: string) => string;
  // Truyền khi màn hình hỗ trợ VNPay cho Invoice PENDING; bỏ trống thì chỉ hiện 2 kênh OFFLINE.
  vnpayInvoiceId?: string;
  // Gọi khi VNPay đã xác nhận Invoice PAID để màn hình đóng modal và tải lại dữ liệu.
  onVnPayPaid?: () => void;
}

export default function PaymentMethodPicker({
  value,
  onChange,
  amount,
  bookingRef,
  buildQrUrl,
  vnpayInvoiceId,
  onVnPayPaid,
}: PaymentMethodPickerProps) {
  const vnpayOn = VNPAY_ENABLED && !!vnpayInvoiceId && VNPAY_CHANNELS.length > 0;
  // Khi chưa chọn gì và VNPay đang bật, hiển thị sẵn kênh VNPay mặc định nhưng chưa tạo giao dịch.
  const selected = value ?? (vnpayOn ? DEFAULT_VNPAY_CHANNEL : null);

  // Vẽ một thẻ lựa chọn dạng radio.
  const renderOption = (channel: PaymentChannel) => {
    const option = OPTIONS[channel];
    const Icon = option.icon;
    const active = selected === channel;
    return (
      <button
        key={channel}
        type="button"
        role="radio"
        aria-checked={active}
        onClick={() => onChange(channel)}
        className={`flex items-start gap-3 rounded-xl border px-3 py-3 text-left transition-colors ${
          active
            ? "border-teal-500 bg-teal-50"
            : "border-neutral-200 hover:border-neutral-300"
        }`}
      >
        <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
          active ? "border-teal-600" : "border-neutral-300"
        }`}>
          {active && <span className="h-2 w-2 rounded-full bg-teal-600" />}
        </span>
        <Icon size={18} className={active ? "text-teal-700 shrink-0" : "text-neutral-400 shrink-0"} />
        <span className="min-w-0">
          <span className={`block text-sm font-medium ${active ? "text-teal-800" : "text-neutral-700"}`}>
            {option.label}
          </span>
          <span className="block text-xs text-neutral-500">{option.hint}</span>
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-3" role="radiogroup" aria-label="Phương thức thanh toán">
      {vnpayOn && <p className="text-xs font-medium text-neutral-500">Lễ tân xác nhận</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {renderOption("CASH")}
        {renderOption("VIETQR")}
      </div>

      {vnpayOn && (
        <>
          <p className="text-xs font-medium text-neutral-500 pt-1">Tự động xác nhận qua VNPay</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {VNPAY_CHANNELS.map(renderOption)}
          </div>
        </>
      )}

      {/* Hiển thị QR VietQR thủ công khi chọn chuyển khoản */}
      {selected === "VIETQR" && (
        <div className="flex flex-col items-center gap-2 bg-neutral-50 rounded-xl p-4">
          <img
            src={buildQrUrl(amount, bookingRef)}
            alt="Mã QR VietQR"
            className="w-48 h-48 rounded-xl border border-neutral-200 bg-surface-raised"
          />
          <p className="text-xs text-neutral-500 text-center">
            Yêu cầu bệnh nhân quét mã để chuyển khoản đúng số tiền,
            sau đó bấm xác nhận bên dưới.
          </p>
        </div>
      )}

      {vnpayOn && vnpayInvoiceId && (selected === "VNPAY_APP" || selected === "VNPAY_LINK") && (
        <VnPayPaymentPanel
          invoiceId={vnpayInvoiceId}
          channel={selected === "VNPAY_APP" ? "APP_QR" : "LINK"}
          onPaid={() => onVnPayPaid?.()}
        />
      )}
    </div>
  );
}
