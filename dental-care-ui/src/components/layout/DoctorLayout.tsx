import { useState, useEffect } from "react";
import useAuthStore from "../../store/authStore";
import { getMyDoctorProfile } from "../../api/doctorApi";
import AppSidebar, { type NavGroup } from "./shared/AppSidebar";
import AppHeader from "./header/AppHeader";
import PageTransition from "./shared/PageTransition";

const navGroups: NavGroup[] = [
  {
    label: "Tổng quan",
    items: [
      {
        path: "/doctor/dashboard",
        label: "Tổng quan",
        icon: "ph-house",
      },
    ],
  },
  {
    label: "Lịch làm việc",
    items: [
      {
        path: "/doctor/schedule",
        label: "Lịch làm việc",
        icon: "ph-calendar-check",
      },
      {
        path: "/doctor/bookings",
        label: "Bệnh nhân hôm nay",
        icon: "ph-calendar-blank",
      },
    ],
  },
  {
    label: "Điều trị",
    items: [
      {
        path: "/doctor/treatment-plans",
        label: "Kế hoạch điều trị",
        icon: "ph-clipboard-text",
      },
    ],
  },
  {
    label: "Cá nhân",
    items: [
      {
        path: "/doctor/profile",
        label: "Hồ sơ cá nhân",
        icon: "ph-user",
      },
    ],
  },
];

export default function DoctorLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [doctorName, setDoctorName] = useState<string>("Bác sĩ");
  const [doctorEmail, setDoctorEmail] = useState<string | undefined>(undefined);
  const [doctorPhone, setDoctorPhone] = useState<string | undefined>(undefined);
  const [doctorAvatar, setDoctorAvatar] = useState<string | undefined>(undefined);

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) return;

    async function fetchProfile() {
      try {
        const res = await getMyDoctorProfile();

        const profile = res.data?.data;
        if (profile?.fullName) setDoctorName(profile.fullName);
        if (profile?.email) setDoctorEmail(profile.email);
        if (profile?.phoneNumber) setDoctorPhone(profile.phoneNumber);
        if (profile?.avatarUrl) setDoctorAvatar(profile.avatarUrl);
      } catch (err) {
        console.error("Không thể tải thông tin hồ sơ bác sĩ:", err);
      }
    }

    fetchProfile();
  }, [isAuthenticated]);

  useEffect(() => {
    function handleResize() {
      if (window.innerWidth >= 768) {
        setSidebarOpen(false);
      }
    }

    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--color-surface)] text-neutral-800 dark:text-neutral-100 transition-colors duration-300">
      {/* SIDEBAR */}
      <AppSidebar
        navGroups={navGroups}
        userName={doctorName}
        roleLabel="Cổng bác sĩ"
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 overflow-y-auto transition-all duration-300 ${
          collapsed ? "md:pl-16" : "md:pl-64"
        }`}
      >
        <AppHeader
          userName={doctorName}
          role="DOCTOR"
          roleLabel="Bác sĩ"
          email={doctorEmail}
          phone={doctorPhone}
          avatarUrl={doctorAvatar}
          profilePath="/doctor/profile"
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        {/* NỘI DUNG TRANG */}
        <main className="flex-1 p-4 md:p-6 bg-[var(--color-surface)]">
          <PageTransition />
        </main>
      </div>
    </div>
  );
}


