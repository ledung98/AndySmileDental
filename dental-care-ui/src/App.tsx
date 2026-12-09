import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";

// Layouts
import AdminLayout from "./components/layout/AdminLayout";
import DoctorLayout from "./components/layout/DoctorLayout";
import PatientLayout from "./components/layout/PatientLayout";
import ReceptionistLayout from "./components/layout/ReceptionistLayout";

// Shared Components
import ProtectedRoute from "./components/shared/ProtectedRoute";

// Auth Pages
import LoginEntry from "./components/auth/LoginEntry";
import GuestOnly from "./components/auth/GuestOnly";
import RegisterPage from "./pages/auth/RegisterPage";
import OtpPage from "./pages/auth/OtpPage";
import CompleteProfilePage from "./pages/auth/CompleteProfilePage";

// Public Pages
import LandingPage from "./pages/public/landing/LandingPage";
import DoctorPublicProfilePage from "./pages/public/DoctorPublicProfilePage";
import DoctorListPage from "./pages/public/DoctorListPage";
import ServiceUnavailablePage from "./pages/public/ServiceUnavailablePage";
import NotFoundPage from "./pages/public/NotFoundPage";

// Dev shortcut — chỉ hoạt động khi import.meta.env.DEV = true
import DevDentalChartPage from "./pages/dev/DevDentalChartPage";
import DevDentalChartV2Page from "./pages/dev/DevDentalChartV2Page";

// Admin Pages
import DashboardPage from "./pages/admin/DashboardPage";
import ScheduleApprovalPage from "./pages/admin/operations/ScheduleApprovalPage";
import DoctorManagementPage from "./pages/admin/staff/DoctorManagementPage";
import StaffManagementPage from "./pages/admin/staff/StaffManagementPage";
import PatientManagementPage from "./pages/admin/patients/PatientManagementPage";
import AdminPatientDetailPage from "./pages/admin/patients/AdminPatientDetailPage";
import BookingExamDetailPage from "./pages/admin/patients/BookingExamDetailPage";
import AdminDoctorDetailPage from "./pages/admin/staff/AdminDoctorDetailPage/AdminDoctorDetailPage";
import AdminReceptionistDetailPage from "./pages/admin/staff/AdminReceptionistDetailPage/AdminReceptionistDetailPage";
import DepartmentPage from "./pages/admin/settings/DepartmentPage";
import DentalServicePage from "./pages/admin/settings/DentalServicePage";
import RoomPage from "./pages/admin/settings/RoomPage";
import BookingManagementPage from "./pages/admin/operations/BookingManagementPage";
import CashierPage from "./pages/admin/operations/CashierPage";
import ReportPage from "./pages/admin/operations/ReportPage";
import SystemConfigPage from "./pages/admin/settings/SystemConfigPage";
import LandingThemePage from "./pages/admin/settings/LandingThemePage";
import AdminProfilePage from "./pages/admin/AdminProfilePage";

// Doctor Pages
import DoctorDashboardPage from "./pages/doctor/DoctorDashboardPage/DoctorDashboardPage";
import SchedulePage from "./pages/doctor/SchedulePage/SchedulePage";
import BookingsPage from "./pages/doctor/BookingsPage/BookingsPage";
import BookingDetailPage from "./pages/doctor/BookingsPage/booking-detail/BookingDetailPage";
import ProfilePage from "./pages/doctor/ProfilePage/ProfilePage";
import TreatmentPlanPage from "./pages/doctor/TreatmentPlanListPage/TreatmentPlanPage";
import TreatmentPlanListPage from "./pages/doctor/TreatmentPlanListPage/TreatmentPlanListPage";

// Receptionist Pages
import CheckInPage from "./pages/receptionist/CheckInPage";
import WalkInPage from "./pages/receptionist/WalkInPage";
import ReceptionistLongTermPatientsPage from "./pages/receptionist/ReceptionistLongTermPatientsPage";
import ReceptionistDashboardPage from "./pages/receptionist/ReceptionistDashboardPage/ReceptionistDashboardPage";

// Patient Pages
import PatientProfilesPage from "./pages/patient/PatientProfilesPage";
import MyBookingsPage from "./pages/patient/MyBookingsPage";
import BookingFlowPage from "./pages/patient/BookingFlowPage";
import MedicalHistoryPage from "./pages/patient/MedicalHistoryPage";
import MedicalRecordDetailPage from "./pages/patient/MedicalRecordDetailPage";
import PatientTreatmentPlanListPage from "./pages/patient/TreatmentPlanListPage";
import PatientTreatmentPlanDetailPage from "./pages/patient/TreatmentPlanDetailPage";
import NotificationsPage from "./pages/patient/NotificationsPage";
import PatientDashboardPage from "./pages/patient/PatientDashboardPage/PatientDashboardPage";
import PatientPaymentPage from "./pages/patient/PatientPaymentPage";
import PaymentResultPage from "./pages/patient/PaymentResultPage";
import ArticleListPage from "./pages/articles/ArticleListPage";
import ArticleEditorPage from "./pages/articles/ArticleEditorPage";
import ArticleCategoryPage from "./pages/articles/ArticleCategoryPage";
import PublicArticleListPage from "./pages/public/articles/PublicArticleListPage";
import PublicArticleDetailPage from "./pages/public/articles/PublicArticleDetailPage";
import PublicStaticPage from "./pages/public/articles/PublicStaticPage";

function App() {
  return (
    <BrowserRouter>
      {/* Toast notification vị trí top-right */}
      <Toaster position="top-right" richColors offset={{ top: 64 }} toastOptions={{ duration: 2000 }} />

      <Routes>
        {/* Landing page công khai */}
        <Route path="/" element={<LandingPage />} />

        {/* Trang danh sách bác sĩ công khai — B58 */}
        <Route path="/doctors" element={<DoctorListPage />} />
        {/* Trang tiểu sử bác sĩ công khai — B59, dùng slug thay vì staffId để URL chuyên nghiệp */}
        <Route path="/doctors/:slug" element={<DoctorPublicProfilePage />} />
        {/* Bài viết công khai, đường dẫn tiếng Việt theo doc/ke-hoach/article-module.md mục 6.1 */}
        <Route path="/bai-viet" element={<PublicArticleListPage />} />
        <Route path="/bai-viet/:slug" element={<PublicArticleDetailPage />} />
        <Route path="/chuyen-muc/:slug" element={<PublicArticleListPage />} />
        {/* Trang tĩnh soạn ở module bài viết; /trang/gioi-thieu tự chuyển về /gioi-thieu */}
        <Route path="/gioi-thieu" element={<PublicStaticPage fixedSlug="gioi-thieu" />} />
        <Route path="/trang/:slug" element={<PublicStaticPage />} />

        {/* Trang bảo trì — hiển thị khi server trả 502/503 hoặc mất kết nối hoàn toàn */}
        <Route path="/service-unavailable" element={<ServiceUnavailablePage />} />
        {/* VNPay trả trình duyệt về đây; trang chỉ đọc trạng thái đã xác nhận từ BE. */}
        <Route path="/payment/result" element={<PaymentResultPage />} />

        {/* Auth */}
        <Route path="/login" element={<LoginEntry />} />
        <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
        <Route path="/register/verify" element={<OtpPage />} />

        {/* Admin routes — yêu cầu role ADMIN */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="ADMIN">
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="schedule-approvals" element={<ScheduleApprovalPage />} />
          <Route path="doctors" element={<DoctorManagementPage />} />
          <Route path="doctors/:staffId" element={<AdminDoctorDetailPage />} />
          <Route path="staff" element={<StaffManagementPage />} />
          <Route path="staff/:staffId" element={<AdminReceptionistDetailPage />} />
          <Route path="patients" element={<PatientManagementPage />} />
          <Route path="patients/:patientId" element={<AdminPatientDetailPage />} />
          <Route path="patients/:patientId/bookings/:bookingId" element={<BookingExamDetailPage />} />
          <Route path="departments" element={<DepartmentPage />} />
          <Route path="services" element={<DentalServicePage />} />
          <Route path="rooms" element={<RoomPage />} />
          <Route path="bookings" element={<BookingManagementPage />} />
          <Route path="queue" element={<CheckInPage adminMode />} />
          <Route path="cashier" element={<CashierPage />} />
          <Route path="reports" element={<ReportPage />} />
          <Route path="system-config" element={<SystemConfigPage />} />
          <Route path="landing-theme" element={<LandingThemePage />} />
          <Route path="articles" element={<ArticleListPage />} />
          <Route path="articles/new" element={<ArticleEditorPage />} />
          <Route path="articles/:articleId" element={<ArticleEditorPage />} />
          <Route path="article-categories" element={<ArticleCategoryPage />} />
          <Route path="profile" element={<AdminProfilePage />} />
        </Route>

        {/* Doctor routes allowedRole="DOCTOR" */}
        <Route
          path="/doctor"
          element={
            <ProtectedRoute allowedRole="DOCTOR">
              <DoctorLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/doctor/dashboard" replace />} />
          <Route path="dashboard" element={<DoctorDashboardPage />} />
          <Route path="schedule" element={<SchedulePage />} />
          <Route path="bookings" element={<BookingsPage />} />
          <Route path="bookings/:bookingId" element={<BookingDetailPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="treatment-plans" element={<TreatmentPlanListPage />} />
          <Route path="treatment-plans/new" element={<TreatmentPlanPage />} />
          <Route
            path="treatment-plans/:planId"
            element={<TreatmentPlanPage />}
          />
        </Route>

        {/* Booking flow — công khai, BookingFlowPage tự xử lý chặn từ bước 2 nếu chưa login */}
        <Route path="/booking" element={<BookingFlowPage />} />

        {/* Patient routes — yêu cầu role PATIENT, bọc trong PatientLayout (sidebar) */}
        <Route
          path="/patient"
          element={
            <ProtectedRoute allowedRole="PATIENT">
              <PatientLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/patient/home" replace />} />
          <Route path="home" element={<PatientDashboardPage />} />
          <Route path="profiles" element={<PatientProfilesPage />} />
          <Route path="bookings" element={<MyBookingsPage />} />
          <Route path="payments/booking/:bookingId" element={<PatientPaymentPage />} />
          <Route path="medical-history" element={<MedicalHistoryPage />} />
          <Route
            path="medical-history/:bookingId"
            element={<MedicalRecordDetailPage />}
          />
          <Route
            path="treatment-plans"
            element={<PatientTreatmentPlanListPage />}
          />
          <Route
            path="treatment-plans/:planId"
            element={<PatientTreatmentPlanDetailPage />}
          />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>

        {/* Receptionist routes — yêu cầu role RECEPTIONIST */}
        <Route
          path="/receptionist"
          element={
            <ProtectedRoute allowedRole="RECEPTIONIST">
              <ReceptionistLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/receptionist/dashboard" replace />} />
          <Route path="dashboard" element={<ReceptionistDashboardPage />} />
          <Route path="checkin" element={<CheckInPage />} />
          <Route path="walkin" element={<WalkInPage />} />
          <Route path="cashier" element={<Navigate to="/receptionist/checkin?tab=payments" replace />} />
          <Route path="long-term-patients" element={<ReceptionistLongTermPatientsPage />} />
          {/* Dùng chung PatientManagementPage, AdminPatientDetailPage và BookingExamDetailPage, basePath tự suy từ pathname */}
          <Route path="patients" element={<PatientManagementPage />} />
          <Route path="patients/:patientId" element={<AdminPatientDetailPage />} />
          <Route path="patients/:patientId/bookings/:bookingId" element={<BookingExamDetailPage />} />
          {/* Dùng chung trang bài viết với Admin, quyền theo role trong useArticleBasePath */}
          <Route path="articles" element={<ArticleListPage />} />
          <Route path="articles/new" element={<ArticleEditorPage />} />
          <Route path="articles/:articleId" element={<ArticleEditorPage />} />
        </Route>

        {/* Trang bổ sung thông tin sau đăng nhập Google — public, không cần role */}
        <Route path="/complete-profile" element={<CompleteProfilePage />} />

        {/* Dev shortcut — bypass auth, xem dental chart với mock data */}
        {import.meta.env.DEV && (
          <>
            <Route path="/dev/dental-chart" element={<DevDentalChartPage />} />
            <Route path="/dev/dental-chart-v2" element={<DevDentalChartV2Page />} />
          </>
        )}

        {/* Fallback 404 — URL không khớp bất kỳ route nào */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
