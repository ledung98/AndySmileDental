// ── LandingPage ──
// File này chỉ làm 2 việc: khai báo SEO meta và sắp xếp thứ tự sections.
// Mọi data logic → useLandingData.ts
// Mọi hiệu ứng landing → landingAnimations.css
// Mọi section → sections/
// Mọi shared component → components/
//
// Thay đổi v2: Bỏ toàn bộ SectionDivider và WaveDivider màu sắc cứng.
// Nền thống nhất bg-surface xuyên suốt, BackgroundMesh tạo chiều sâu ambient.
// Mỗi section tự có position: relative + z-index: 1 để nổi lên trên canvas nền.

import "./landingAnimations.css";
import { useEffect } from "react";
import PublicHeader from "../../../components/layout/shared/PublicHeader";
import Footer from "../../../components/layout/shared/Footer";
import FloatingBookingButton from "../../../components/layout/shared/FloatingBookingButton";
import { useLandingData } from "./useLandingData";
import BackgroundMesh from "./components/BackgroundMesh";
import HeroSection from "./sections/HeroSection";
import WhyUsSection from "./sections/WhyUsSection";
import ServicesSection from "./sections/ServicesSection";
import DoctorsSection from "./sections/DoctorsSection";
import OffersSection from "./sections/OffersSection";
import CommitmentsSection from "./sections/CommitmentsSection";
import CTASection from "./sections/CTASection";

// SEO meta cho trang landing
function useLandingMeta() {
  useEffect(() => {
    document.title = "AndySmile Dental – Phòng Khám Nha Khoa Uy Tín";
    let desc = document.querySelector('meta[name="description"]');
    if (!desc) {
      desc = document.createElement("meta");
      desc.setAttribute("name", "description");
      document.head.appendChild(desc);
    }
    desc.setAttribute("content", "Đặt lịch khám nha khoa online tại AndySmile Dental. Đội ngũ bác sĩ chuyên môn, cơ sở vật chất hiện đại, quy trình minh bạch chi phí.");

    const ogMeta: Record<string, string> = {
      "og:title": "AndySmile Dental – Phòng Khám Nha Khoa Uy Tín",
      "og:description": "Đặt lịch khám nha khoa online. Bác sĩ chuyên môn cao, minh bạch chi phí.",
      "og:type": "website",
      "og:url": window.location.href,
    };
    Object.entries(ogMeta).forEach(([prop, content]) => {
      let el = document.querySelector(`meta[property="${prop}"]`);
      if (!el) { el = document.createElement("meta"); el.setAttribute("property", prop); document.head.appendChild(el); }
      el.setAttribute("content", content);
    });

    const ldId = "ld-json-dentist";
    let ld = document.getElementById(ldId);
    if (!ld) { ld = document.createElement("script"); ld.setAttribute("type", "application/ld+json"); ld.id = ldId; document.head.appendChild(ld); }
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org", "@type": "Dentist",
      name: "AndySmile Dental",
      description: "Phòng khám nha khoa uy tín với đội ngũ bác sĩ chuyên môn cao, cơ sở vật chất hiện đại.",
      url: window.location.origin, telephone: "+84-xxx-xxx-xxx",
      address: { "@type": "PostalAddress", streetAddress: "Địa chỉ phòng khám", addressLocality: "TP. Hồ Chí Minh", addressCountry: "VN" },
      openingHours: "Mo-Sa 08:00-17:00", priceRange: "$$",
    });
    return () => { document.title = "AndySmile Dental"; };
  }, []);
}

export default function LandingPage() {
  useLandingMeta();
  const data = useLandingData();

  return (
    // Nền trắng sạch làm base — BackgroundMesh thêm chiều sâu phía sau
    <div
      className="min-h-screen font-sans antialiased text-neutral-800"
      style={{ background: "var(--color-surface)", scrollBehavior: "smooth" }}
      role="document"
    >
      {/* Canvas mesh cố định ở background — z-index 0, không che nội dung */}
      <BackgroundMesh />

      {/* Header nổi trên mesh */}
      <div style={{ position: "relative", zIndex: 10 }}>
        <PublicHeader variant="landing" buttonStyle="draw" />
      </div>

      {/* Mọi section đều có position relative + z-index 1 để nổi lên mesh */}
      <main id="main-content" style={{ position: "relative", zIndex: 1 }}>
        <HeroSection slogan={data.slogan} sloganPhase={data.sloganPhase} />

        {/* WhyUs giữ nguyên hoàn toàn — đã có cinematic story tốt */}
        <WhyUsSection />

        {/* Services: redesign sang Accordion ở Bước 2 */}
        <ServicesSection
          services={data.services}
          loadingServices={data.loadingServices}
          serviceGroups={data.serviceGroups}
        />

        {/* Doctors: redesign hover reveal ở Bước 3 */}
        <DoctorsSection
          doctors={data.doctors}
          loadingDoctors={data.loadingDoctors}
          doctorGroups={data.doctorGroups}
        />

        {/* Offers: redesign Poster Typography ở Bước 4 */}
        <OffersSection activeOffer={data.activeOffer} />

        {/* Commitments: bỏ teal-50 bg, dùng surface */}
        <CommitmentsSection />

        {/* CTA: redesign Floating Island ở Bước 4 */}
        <CTASection />
      </main>

      <div style={{ position: "relative", zIndex: 1 }}>
        <Footer />
      </div>

      <FloatingBookingButton />
    </div>
  );
}
