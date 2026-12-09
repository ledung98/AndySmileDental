import { useState } from "react";
import AppSidebar, { type NavGroup } from "./shared/AppSidebar";
import AppHeader from "./header/AppHeader";
import PageTransition from "./shared/PageTransition";

const navGroups: NavGroup[] = [
  {
    label: "Tổng quan",
    items: [
      {
        path: "/admin/dashboard",
        label: "Tổng quan",
        icon: "ph-circles-four",
      },
    ],
  },
  {
    label: "Hoạt động",
    items: [
      {
        path: "/admin/schedule-approvals",
        label: "Duyệt lịch bác sĩ",
        icon: "ph-calendar-check",
      },
      {
        path: "/admin/bookings",
        label: "Quản lý lịch hẹn",
        icon: "ph-calendar-blank",
      },
      {
        path: "/admin/queue",
        label: "Hàng chờ và tiếp nhận",
        icon: "ph-queue",
      },
      {
        path: "/admin/cashier",
        label: "Thu ngân",
        icon: "ph-cash-register",
      },
    ],
  },
  {
    label: "Nhân sự & Bệnh nhân",
    items: [
      {
        path: "/admin/doctors",
        label: "Quản lý Bác sĩ",
        icon: "ph-stethoscope",
      },
      {
        path: "/admin/staff",
        label: "Quản lý Nhân viên",
        icon: "ph-identification-card",
      },
      {
        path: "/admin/patients",
        label: "Quản lý Bệnh nhân",
        icon: "ph-users",
      },
    ],
  },
  {
    label: "Danh mục",
    items: [
      {
        path: "/admin/departments",
        label: "Quản lý khoa",
        icon: "ph-briefcase-metal",
      },
      {
        path: "/admin/services",
        label: "Dịch vụ nha khoa",
        icon: "ph-first-aid-kit",
      },
      {
        path: "/admin/rooms",
        label: "Quản lý phòng",
        icon: "ph-door",
      },
    ],
  },
  {
    label: "Nội dung",
    items: [
      {
        path: "/admin/articles",
        label: "Bài viết",
        icon: "ph-article",
      },
      {
        path: "/admin/article-categories",
        label: "Danh mục bài viết",
        icon: "ph-folders",
      },
    ],
  },
  {
    label: "Phân tích",
    items: [
      {
        path: "/admin/reports",
        label: "Báo cáo thống kê",
        icon: "ph-chart-pie-slice",
      },
      {
        path: "/admin/system-config",
        label: "Cấu hình hệ thống",
        icon: "ph-gear",
      },
      {
        path: "/admin/landing-theme",
        label: "Giao diện trang chủ",
        icon: "ph-paint-brush-broad",
      },
    ],
  },
];

function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--color-surface)] text-ink transition-colors duration-300 font-sans antialiased">
      {/* SIDEBAR */}
      <AppSidebar
        navGroups={navGroups}
        userName="Quản trị viên"
        roleLabel="AndySmile Team"
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
      />

      <div
        className={`flex flex-1 flex-col overflow-y-auto w-full transition-all duration-300 ${
          collapsed ? "md:pl-16" : "md:pl-[17rem]"
        }`}
      >
        {/* HEADER */}
        <AppHeader
          userName="Quản trị viên"
          roleLabel="AndySmile Team"
          profilePath="/admin/profile"
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        {/* NỘI DUNG TRANG */}
        <main className="flex-1 p-6 bg-[var(--color-surface)]">
          <PageTransition />
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
