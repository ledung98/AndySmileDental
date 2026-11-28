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

// Khách đang được thu bằng VNPay: màn hình ẩn nút xác nhận thủ công, chỉ để nút Đóng.
// value null vẫn tính là VNPay khi kênh VNPay đang bật, vì picker chọn sẵn kênh mặc định.
export const isVnPaySelected = (channel: PaymentChannel | null, vnpayInvoiceId?: string) =>
  channel === "VNPAY_APP" || channel === "VNPAY_LINK"
  || (channel === null && VNPAY_ENABLED && !!vnpayInvoiceId && DEFAULT_VNPAY_CHANNEL !== null);

const OPTIONS: Record<PaymentChannel, { label: string; hint: string; icon: LucideIcon }> = {
  CASH: { label: "Tiền mặt", hint: "Thu trực tiếp tại quầy", icon: Banknote },
  VIETQR: { label: "VietQR", hint: "Chuyển khoản thủ công", icon: QrCode },
  VNPAY_APP: { label: "App ngân hàng", hint: "Quét mã VNPAY-QR trên màn hình quầy", icon: Smartphone },
  VNPAY_LINK: { label: "Trang VNPay", hint: "Quét bằng camera điện thoại", icon: ScanLine },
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
        title={option.hint}
        onClick={() => onChange(channel)}
        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors ${
          active
            ? "border-teal-500 bg-teal-50 ring-1 ring-teal-500"
            : "border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50"
        }`}
      >
        <Icon size={16} className={active ? "text-teal-700 shrink-0" : "text-neutral-400 shrink-0"} />
        <span className="min-w-0">
          <span className={`block text-sm font-medium leading-5 ${active ? "text-teal-800" : "text-neutral-700"}`}>
            {option.label}
          </span>
          <span className="block truncate text-xs leading-4 text-neutral-500">{option.hint}</span>
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-3" role="radiogroup" aria-label="Phương thức thanh toán">
      <div className="space-y-1.5">
        {vnpayOn && <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Lễ tân xác nhận</p>}
        <div className="grid grid-cols-2 gap-2">
          {renderOption("CASH")}
          {renderOption("VIETQR")}
        </div>
      </div>

      {vnpayOn && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">Tự động xác nhận qua VNPay</p>
          <div className="grid grid-cols-2 gap-2">
            {VNPAY_CHANNELS.map(renderOption)}
          </div>
        </div>
      )}

      {/* Hiển thị QR VietQR thủ công khi chọn chuyển khoản */}
      {selected === "VIETQR" && (
        <div className="flex flex-col items-center gap-2 bg-neutral-50 rounded-xl p-4">
          <img
            src={buildQrUrl(amount, bookingRef)}
            alt="Mã QR VietQR"
            className="w-44 h-44 rounded-xl border border-neutral-200 bg-surface-raised"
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
