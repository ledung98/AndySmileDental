// ── LandingPage (thiết kế v3, duyệt ngày 06/12/2026) ──
// File này chỉ làm 3 việc: khai báo SEO meta, sắp thứ tự section và cuộn tới mục khi mở link có #.
// Dữ liệu ở useLandingData.ts, giao diện ở landingV3.css (mọi luật bọc trong .lp), từng mục ở sections/.
// Bản mẫu gốc: doc/ke-hoach/public-redesign/landing-v3/index.html

import "./landingV3.css";
import "./landingTheme.css";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import PublicHeader from "../../../components/layout/shared/PublicHeader";
import Footer from "../../../components/layout/shared/Footer";
import FloatingBookingButton from "../../../components/layout/shared/FloatingBookingButton";
import { useLandingData } from "./useLandingData";
import { useOffscreenPause } from "./useOffscreenPause";
import { getClinicInfo } from "../../../api/clinicInfoApi";
import type { ClinicInfo } from "../../../types/clinic";
import HeroOrbit from "./sections/HeroOrbit";
import SlotBoard from "./sections/SlotBoard";
import StoryFilm from "./sections/StoryFilm";
import PriceMenu from "./sections/PriceMenu";
import DoctorStrip from "./sections/DoctorStrip";
import OfferTickets from "./sections/OfferTickets";
import JourneySection from "./sections/JourneySection";
import ArticlesMag from "./sections/ArticlesMag";
import FinalCta from "./sections/FinalCta";
import { useLandingTheme } from "./theme/useLandingTheme";
import ThemeBanner from "./theme/ThemeBanner";
import ThemeHeaderLights from "./theme/ThemeHeaderLights";
import ThemeHeroDecor from "./theme/ThemeHeroDecor";
import ThemeParticles from "./theme/ThemeParticles";
import ThemeSantaFlight from "./theme/ThemeSantaFlight";

const TITLE = "AndySmile Dental | Phòng khám nha khoa, đặt lịch khám online";
const DESCRIPTION =
  "Đặt lịch khám nha khoa online tại AndySmile Dental. Xem hồ sơ bác sĩ, lịch còn trống và chi phí dịch vụ trước khi đến khám.";

// Tên dịch vụ cho dải chữ chạy ở hero khi chưa tải được danh sách dịch vụ
const MARQUEE_FALLBACK = ["Niềng răng", "Trồng Implant", "Tẩy trắng răng", "Bọc răng sứ", "Nha khoa trẻ em", "Cạo vôi răng"];
const MARQUEE_MAX = 10;

// Thông tin liên hệ thật từ cấu hình phòng khám (Admin sửa ở trang Cấu hình hệ thống), dùng cho nút gọi và JSON-LD
function useClinicInfo() {
  const [info, setInfo] = useState<ClinicInfo | null>(null);
  useEffect(() => {
    let cancelled = false;
    getClinicInfo()
      .then((res) => { if (!cancelled) setInfo(res.data.data ?? null); })
      .catch(() => { /* lỗi thì ẩn nút gọi và bỏ trường liên hệ khỏi JSON-LD */ });
    return () => { cancelled = true; };
  }, []);
  return info;
}

// Dữ liệu cấu trúc schema.org: chỉ ghi trường đã có thật, không để số điện thoại hay địa chỉ giả
function buildJsonLd(info: ClinicInfo | null) {
  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Dentist",
    name: info?.name || "AndySmile Dental",
    description: DESCRIPTION,
    url: window.location.origin,
  };
  if (info?.phone) ld.telephone = info.phone;
  if (info?.email) ld.email = info.email;
  if (info?.address) ld.address = { "@type": "PostalAddress", streetAddress: info.address, addressCountry: "VN" };
  return JSON.stringify(ld);
}

export default function LandingPage() {
  const data = useLandingData();
  const clinic = useClinicInfo();
  // Theme lễ hội do Admin chọn; khách chỉ xem. Lỗi hoặc chưa tải xong thì giao diện mặc định
  const theme = useLandingTheme();
  const rootRef = useRef<HTMLDivElement>(null);
  const { hash } = useLocation();
  useOffscreenPause(rootRef);

  // Mở "/#uu-dai" từ menu: chờ dữ liệu dựng xong rồi mới cuộn để không lệch vị trí
  const ready = !data.loadingServices && !data.loadingDoctors;
  useEffect(() => {
    if (!hash || !ready) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    el?.scrollIntoView({ block: "start" });
  }, [hash, ready]);

  const names = [...new Set(data.services.map((s) => s.serviceName))].slice(0, MARQUEE_MAX);

  return (
    <div
      className="landing-root min-h-screen bg-surface"
      data-landing-theme={theme.theme}
      data-landing-deco={String(theme.deco)}
    >
      {/* Thẻ head của React 19: tự đưa lên <head>, tự gỡ khi rời trang */}
      <title>{TITLE}</title>
      <meta name="description" content={DESCRIPTION} />
      <meta property="og:title" content={TITLE} />
      <meta property="og:description" content={DESCRIPTION} />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={window.location.origin + "/"} />
      <script type="application/ld+json">{buildJsonLd(clinic)}</script>

      {/* Header và footer nằm ngoài .lp để style của trang chủ không đè lên nút dùng chung */}
      <ThemeBanner theme={theme.theme} />
      <PublicHeader
        variant="landing"
        buttonStyle="draw"
        decoration={theme.deco && theme.theme === "christmas" ? <ThemeHeaderLights /> : undefined}
      />
      <ThemeParticles theme={theme.theme} fall={theme.fall} density={theme.density} fireworks={theme.deco && theme.theme === "tet"} />
      {theme.deco && theme.theme === "christmas" && <ThemeSantaFlight />}

      <main id="main-content" ref={rootRef} className="lp">
        <HeroOrbit
          doctorCount={data.loadingDoctors ? null : data.doctors.length}
          serviceCount={data.loadingServices ? null : data.services.length}
          marquee={names.length ? names : MARQUEE_FALLBACK}
          themeDecor={theme.deco ? <ThemeHeroDecor theme={theme.theme} /> : null}
        />
        <SlotBoard rows={data.board} loading={data.loadingBoard} departments={data.departments} onPick={data.pickSlot} />
        <StoryFilm />
        <PriceMenu services={data.services} loading={data.loadingServices} />
        <DoctorStrip
          doctors={data.doctors}
          loading={data.loadingDoctors}
          departments={data.departments}
          board={data.board}
          onPick={data.pickSlot}
        />
        <OfferTickets />
        <JourneySection />
        <ArticlesMag articles={data.articles} />
        <FinalCta phone={clinic?.phone} />
      </main>

      <Footer wide />
      <FloatingBookingButton />
    </div>
  );
}
