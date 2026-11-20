// Component chọn phương thức thanh toán dùng chung — 2 nút OFFLINE/VietQR + hiển thị QR
// Thay thế 3 chỗ lặp lại trong CashierPage (modal service order, modal pending invoice, modal trả góp)
// Caller truyền vào amount và bookingRef để tạo URL QR — component không tự gọi API

export type OfflinePaymentChannel = "CASH" | "VIETQR";

interface PaymentMethodPickerProps {
  // Kênh OFFLINE đang chọn, cả tiền mặt và VietQR thủ công đều gửi paymentMethod=0.
  value: OfflinePaymentChannel | null;
  // Callback khi người dùng bấm chọn phương thức
  onChange: (method: OfflinePaymentChannel) => void;
  // Số tiền cần thanh toán — dùng để tạo URL QR
  amount: number;
  // Mã tham chiếu (booking code hoặc session label) — nhúng vào addInfo của QR
  bookingRef: string;
  // Hàm tạo URL QR — truyền từ ngoài để component không phụ thuộc trực tiếp vào invoiceApi
  buildQrUrl: (amount: number, ref: string) => string;
}

export default function PaymentMethodPicker({
  value,
  onChange,
  amount,
  bookingRef,
  buildQrUrl,
}: PaymentMethodPickerProps) {
  return (
    <div className="space-y-3">
      {/* 2 nút chọn phương thức */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onChange("CASH")}
          className={`rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
            value === "CASH"
              ? "border-teal-500 bg-teal-50 text-teal-700"
              : "border-neutral-200 text-neutral-600 hover:border-neutral-300"
          }`}
        >
          Tiền mặt
        </button>
        <button
          type="button"
          onClick={() => onChange("VIETQR")}
          className={`rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
            value === "VIETQR"
              ? "border-teal-500 bg-teal-50 text-teal-700"
              : "border-neutral-200 text-neutral-600 hover:border-neutral-300"
          }`}
        >
          Chuyển khoản (VietQR)
        </button>
      </div>

      {/* Hiển thị QR khi chọn VietQR */}
      {value === "VIETQR" && (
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
    </div>
  );
}
