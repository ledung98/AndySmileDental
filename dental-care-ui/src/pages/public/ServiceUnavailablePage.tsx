// Component trang thông báo lỗi kết nối hoặc bảo trì hệ thống.
import { useNavigate } from 'react-router-dom'

// Trang hiển thị khi hệ thống gặp lỗi kết nối nghiêm trọng (502, 503, Network Error)
// Người dùng không cần đọc chi tiết kỹ thuật — chỉ cần biết đang có sự cố và có lối thoát
export default function ServiceUnavailablePage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col items-center justify-center px-4">
      {/* Icon minh hoạ */}
      <div className="mb-6 flex items-center justify-center w-24 h-24 rounded-full bg-teal-50 border border-teal-200">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-12 h-12 text-teal-500"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M11.42 15.17 17.25 21A2.652 2.652 0 0 0 21 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 1 1-3.586-3.586l5.654-4.654m5.598-2.323 3.03-2.496a3.33 3.33 0 0 0-4.696-4.696l-2.497 3.03"
          />
        </svg>
      </div>

      {/* Tiêu đề */}
      <h1 className="text-2xl font-medium text-neutral-800 mb-2 text-center">
        Tính năng đang được bảo trì
      </h1>

      {/* Mô tả */}
      <p className="text-neutral-500 text-center max-w-md mb-2">
        Hệ thống hiện không thể xử lý yêu cầu của bạn. Đội ngũ kỹ thuật đang
        khắc phục sự cố — vui lòng thử lại sau ít phút.
      </p>
      <p className="text-neutral-400 text-sm text-center mb-8">
        Trong thời gian này, bạn có thể quay lại trang chủ hoặc chọn dịch vụ khác.
      </p>

      {/* Nút hành động */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={() => navigate('/')}
          className="btn btn-primary px-6"
        >
          Về trang chủ
        </button>
        <button
          onClick={() => navigate('/booking')}
          className="btn btn-secondary px-6"
        >
          Chọn dịch vụ khác
        </button>
        <button
          onClick={() => window.location.reload()}
          className="btn btn-secondary px-6"
        >
          Thử lại
        </button>
      </div>

      {/* Thông tin hỗ trợ */}
      <p className="mt-10 text-neutral-400 text-xs text-center">
        Nếu sự cố kéo dài, vui lòng liên hệ{' '}
        <a
          href="tel:02812345678"
          className="text-teal-600 hover:underline"
        >
          028 1234 5678
        </a>{' '}
        để được hỗ trợ trực tiếp.
      </p>
    </div>
  )
}
