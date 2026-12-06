// ── DoctorsSection ──
import { Link } from "react-router-dom";
import Reveal from "../components/Reveal";
import TabSlider from "../components/TabSlider";
import DoctorCard from "../components/DoctorCard";
import { AUTO_SLIDE_INTERVAL } from "../constants";
import type { DoctorGroup } from "../useLandingData";
import type { StaffResponse } from "../../../../types/doctor";

interface DoctorsSectionProps {
  doctors: StaffResponse[];
  loadingDoctors: boolean;
  doctorGroups: DoctorGroup[];
}

export default function DoctorsSection({ doctors, loadingDoctors, doctorGroups }: DoctorsSectionProps) {
  const departmentCount = new Set(doctors.map((d) => d.departmentName).filter(Boolean)).size;
  const maxExperience = Math.max(0, ...doctors.map((d) => d.experienceYears ?? 0));
  return (
    <section
      id="bac-si"
      aria-labelledby="bac-si-heading"
      style={{ background: "var(--color-surface-raised)" }}
    >
      <div className="max-w-7xl mx-auto px-5 py-16 md:py-24">
        {/* Bỏ đường kẻ dưới khối tiêu đề: thanh tab bên dưới đã có đường kẻ riêng */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-10">
          {/* Cột trái: badge + tiêu đề + mô tả, căn lề trái */}
          <div className="lg:col-span-7 text-left">
            <Reveal>
              <span
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium uppercase"
                style={{
                  background: "var(--color-dental-50)",
                  border: "1px solid var(--color-dental-200)",
                  color: "var(--color-dental-700)",
                  letterSpacing: "0.08em",
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M12 2l2.4 4.86 5.36.78-3.88 3.78.92 5.34L12 14.27l-4.8 2.49.92-5.34-3.88-3.78 5.36-.78L12 2z" />
                </svg>
                Hồ sơ bác sĩ và bằng chứng y khoa
              </span>
            </Reveal>

            <Reveal delay={80}>
              <h2
                id="bac-si-heading"
                className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-tight"
                style={{ color: "var(--color-neutral-900)" }}
              >
                Đội ngũ bác sĩ chuyên môn
              </h2>
            </Reveal>

            <Reveal delay={160}>
              <p className="mt-4 text-base leading-relaxed max-w-xl" style={{ color: "var(--color-neutral-600)" }}>
                Bác sĩ điều trị trực tiếp, có chứng chỉ hành nghề và kinh nghiệm thực tế.
              </p>
            </Reveal>
          </div>

          {/* Cột phải: số liệu đếm từ chính danh sách bác sĩ công khai, không ghi con số ước lượng */}
          <div className="lg:col-span-5">
            <Reveal delay={240}>
              <div
                className="grid grid-cols-3 gap-3 p-4 rounded-2xl"
                style={{ background: "var(--color-surface-raised)", border: "1px solid var(--color-neutral-200)", boxShadow: "var(--shadow-card)" }}
              >
                {[
                  { value: loadingDoctors ? "…" : String(doctors.length), label: "Bác sĩ điều trị" },
                  { value: loadingDoctors ? "…" : String(departmentCount), label: "Chuyên khoa" },
                  { value: loadingDoctors ? "…" : maxExperience > 0 ? `${maxExperience}+ năm` : "–", label: "Kinh nghiệm cao nhất" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex flex-col items-center justify-center p-2 text-center rounded-xl"
                    style={{ background: "var(--color-surface-subtle)" }}
                  >
                    <span className="text-lg sm:text-xl font-semibold tracking-tight" style={{ color: "var(--color-dental-600)" }}>
                      {item.value}
                    </span>
                    <span className="text-xs font-medium leading-tight mt-1" style={{ color: "var(--color-neutral-500)" }}>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </div>

        {loadingDoctors && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-2xl animate-pulse aspect-[3/4]" style={{ background: "var(--color-neutral-100)" }} />
            ))}
          </div>
        )}

        {!loadingDoctors && doctors.length === 0 && (
          <p className="text-center text-sm" style={{ color: "var(--color-neutral-400)" }}>
            Hiện chưa có thông tin bác sĩ được công bố.
          </p>
        )}

        {/* Nếu chỉ 1 nhóm: hiển thị grid thẳng, không cần TabSlider */}
        {!loadingDoctors && doctorGroups.length === 1 && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {doctorGroups[0].items.map((d, i) => (
              <DoctorCard key={d.staffId} doctor={d} index={i} />
            ))}
          </div>
        )}

        {/* Nếu nhiều khoa: dùng TabSlider */}
        {!loadingDoctors && doctorGroups.length >= 2 && (
          <TabSlider tabs={doctorGroups} autoInterval={AUTO_SLIDE_INTERVAL}>
            {(activeKey) => {
              const group = doctorGroups.find((g) => g.key === activeKey);
              if (!group) return null;
              return (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {group.items.map((d, i) => (
                    <DoctorCard key={d.staffId} doctor={d} index={i} />
                  ))}
                </div>
              );
            }}
          </TabSlider>
        )}

        {!loadingDoctors && doctors.length > 0 && (
          <div className="mt-8 text-center">
            <Link to="/doctors" className="btn btn-draw">
              Xem tất cả bác sĩ →
              <span className="draw-sides" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
