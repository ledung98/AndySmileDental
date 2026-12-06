import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { getDoctorBySlug } from "../../api/landingApi";
import PublicHeader from "../../components/layout/shared/PublicHeader";
import type { StaffResponse } from "../../types/doctor";
import { getErrorMessage } from "../../utils/errorUtils";
import Footer from "../../components/layout/shared/Footer";
import FloatingBookingButton from "../../components/layout/shared/FloatingBookingButton";
import DialogA11y from "../../components/shared/DialogA11y";
import DoctorUpcomingSchedule from "./DoctorUpcomingSchedule";

// Map ordinal học vị → nhãn hiển thị
const DEGREE_LABEL: Record<number, string> = {
  0: "Bác sĩ",
  1: "Chuyên khoa I",
  2: "Chuyên khoa II",
  3: "Thạc sĩ",
  4: "Tiến sĩ",
  5: "Giáo sư",
};

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-surface-subtle ${className ?? ""}`}
    />
  );
}

// Icon check teal dùng trong danh sách
function IconCheck() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      className="shrink-0 mt-0.5"
    >
      <circle cx="9" cy="9" r="9" fill="var(--color-brand-soft)" />
      <path
        d="M5 9l3 3 5-5"
        stroke="var(--color-brand)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Tiêu đề section đồng nhất: chữ thường, căn trái, khoảng trên lớn hơn khoảng dưới
function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[22px] font-semibold text-ink mb-4">
      {children}
    </h2>
  );
}

// Bỏ dấu gạch đầu dòng người nhập gõ tay
const stripDash = (line: string) => (line.startsWith("-") ? line.slice(1).trim() : line);

export default function DoctorPublicProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState<StaffResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Đổi sang bác sĩ khác thì bật loading ngay lúc render, effect bên dưới chỉ gọi API
  const [loadingSlug, setLoadingSlug] = useState(slug);
  if (loadingSlug !== slug) {
    setLoadingSlug(slug);
    setLoading(true);
  }

  // Tải thông tin bác sĩ theo slug từ API public; bỏ kết quả nếu slug đã đổi
  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    getDoctorBySlug(slug)
      .then((res) => { if (!cancelled) setDoctor(res.data.data); })
      .catch((err) => {
        if (cancelled) return;
        toast.error(getErrorMessage(err, "Không tìm thấy thông tin bác sĩ."));
        navigate("/doctors", { replace: true });
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [slug, navigate]);

  // Tách danh sách chuyên môn từ chuỗi (dấu phẩy hoặc xuống dòng)
  const specializationItems = doctor?.specialization
    ? doctor.specialization
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  // Tách danh sách học vấn (mỗi dòng là 1 mục)
  const educationLines = doctor?.education
    ? doctor.education
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  // Tách danh sách bằng cấp text
  const certLines = doctor?.certifications
    ? doctor.certifications
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const degreeName =
    doctor?.degree !== null && doctor?.degree !== undefined
      ? DEGREE_LABEL[doctor.degree]
      : null;

  if (loading) {
    return (
      <div className="min-h-screen bg-surface">
        <title>Bác sĩ | AndySmile Dental</title>
        <PublicHeader variant="default" />
        <div className="max-w-6xl mx-auto px-5 sm:px-6 py-8" aria-busy="true" aria-label="Đang tải hồ sơ bác sĩ">
          <Skeleton className="h-4 w-56 mb-8" />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
            <div className="space-y-6">
              <div className="flex flex-col gap-6 sm:flex-row">
                <Skeleton className="aspect-[4/5] w-40 sm:w-48" />
                <div className="flex-1 space-y-3">
                  <Skeleton className="h-9 w-2/3" />
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-5 w-1/3" />
                </div>
              </div>
              <Skeleton className="h-40 w-full" />
            </div>
            <Skeleton className="h-[480px] w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!doctor) return null;

  const hasContent =
    !!doctor.bio ||
    educationLines.length > 0 ||
    certLines.length > 0 ||
    specializationItems.length > 0 ||
    (doctor.certificateImages ?? []).length > 0 ||
    !!doctor.futureDirection;

  const subtitle = [degreeName, doctor.departmentName].filter(Boolean).join(" · ");
  const metaDescription = (doctor.bio ?? `${doctor.fullName}, ${subtitle} tại AndySmile Dental.`).slice(0, 160);
  const hasExperience = (doctor.experienceYears ?? 0) > 0;

  return (
    <div className="min-h-screen bg-surface">
      <title>{`${doctor.fullName} | AndySmile Dental`}</title>
      <meta name="description" content={metaDescription} />
      <PublicHeader variant="default" />

      <main className="max-w-6xl mx-auto px-5 sm:px-6 pt-6 pb-20">
        <nav aria-label="Đường dẫn" className="mb-8 text-[13px] text-muted">
          <ol className="flex flex-wrap items-center gap-1">
            <li><Link to="/" className="hover:text-brand">Trang chủ</Link></li>
            <li aria-hidden="true">›</li>
            <li><Link to="/doctors" className="hover:text-brand">Đội ngũ bác sĩ</Link></li>
            <li aria-hidden="true">›</li>
            <li className="text-ink" aria-current="page">{doctor.fullName}</li>
          </ol>
        </nav>

        {/* Máy tính: cột trái là hồ sơ (trên) và nội dung (dưới), thẻ lịch ở cột phải chiếm cả hai hàng và dính theo khi cuộn.
            Điện thoại xếp dọc: hồ sơ, thẻ lịch, rồi nội dung */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12">
          <header className="flex flex-col gap-6 sm:flex-row sm:items-start lg:col-start-1 lg:row-start-1">
            <div className="aspect-[4/5] w-40 shrink-0 overflow-hidden rounded-2xl bg-brand-soft sm:w-52">
              {doctor.avatarUrl ? (
                <img src={doctor.avatarUrl} alt={doctor.fullName} className="h-full w-full object-cover object-top" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-4xl font-semibold text-brand">
                  {getInitials(doctor.fullName)}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[36px]">
                {doctor.fullName}
              </h1>
              {subtitle && <p className="mt-2 text-[16px] text-muted">{subtitle}</p>}
              {doctor.specialization && (
                <p className="mt-1 text-[16px] font-medium text-brand">{doctor.specialization}</p>
              )}
              {(doctor.headOfDepartment || hasExperience) && (
                <ul className="mt-4 flex flex-wrap gap-2">
                  {doctor.headOfDepartment && <li className="badge badge-success">Trưởng khoa</li>}
                  {hasExperience && <li className="badge badge-info">{doctor.experienceYears}+ năm kinh nghiệm</li>}
                </ul>
              )}
            </div>
          </header>

          <aside
            className="lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-24"
            aria-label="Đặt lịch với bác sĩ"
          >
            <DoctorUpcomingSchedule doctorStaffId={doctor.staffId} doctorName={doctor.fullName} />
          </aside>

          <div className="min-w-0 space-y-12 lg:col-start-1 lg:row-start-2">
            {doctor.bio && (
              <section>
                <SectionHeading>Giới thiệu</SectionHeading>
                <p className="max-w-[68ch] whitespace-pre-wrap text-[16px] leading-relaxed text-ink">{doctor.bio}</p>
              </section>
            )}

            {educationLines.length > 0 && (
              <section>
                <SectionHeading>Học vấn và kinh nghiệm</SectionHeading>
                <ol className="relative max-w-[68ch] space-y-4 border-l border-line pl-6">
                  {educationLines.map((line, idx) => (
                    <li key={idx} className="relative text-[15px] leading-relaxed text-ink">
                      <span
                        className="absolute -left-[29px] top-2 h-2.5 w-2.5 rounded-full border-2 border-brand bg-surface"
                        aria-hidden="true"
                      />
                      {stripDash(line)}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {(specializationItems.length > 0 || certLines.length > 0) && (
              <section>
                <SectionHeading>Thông tin chuyên môn</SectionHeading>
                <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
                  {specializationItems.length > 0 && (
                    <div>
                      <h3 className="mb-3 text-[15px] font-semibold text-ink">Lĩnh vực chuyên môn</h3>
                      <ul className="space-y-2.5">
                        {specializationItems.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-3 text-[15px] text-ink">
                            <IconCheck />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {certLines.length > 0 && (
                    <div>
                      <h3 className="mb-3 text-[15px] font-semibold text-ink">Bằng cấp và chứng chỉ</h3>
                      <ul className="space-y-2.5">
                        {certLines.map((line, idx) => (
                          <li key={idx} className="flex items-start gap-3 text-[15px] text-ink">
                            <IconCheck />
                            {stripDash(line)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>
            )}

            {(doctor.certificateImages ?? []).length > 0 && (
              <section>
                <SectionHeading>Ảnh bằng cấp</SectionHeading>
                <div className="grid grid-cols-2 gap-4">
                  {(doctor.certificateImages ?? []).map((cert, idx) => (
                    <button
                      key={cert.id}
                      type="button"
                      onClick={() => setLightboxUrl(cert.imageUrl)}
                      className="group cursor-pointer border-0 bg-transparent p-0 text-left"
                      aria-label={`Phóng to ${cert.caption ?? `bằng cấp ${idx + 1}`}`}
                    >
                      <div className="overflow-hidden rounded-2xl border border-line">
                        <img
                          src={cert.imageUrl}
                          alt={cert.caption ?? `Bằng cấp ${idx + 1}`}
                          className="h-48 w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02] sm:h-72"
                        />
                      </div>
                      {cert.caption && <p className="mt-2 px-1 text-center text-[13px] text-muted">{cert.caption}</p>}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {doctor.futureDirection && (
              <section>
                <SectionHeading>Định hướng</SectionHeading>
                <p className="max-w-[68ch] whitespace-pre-wrap text-[16px] leading-relaxed text-ink">{doctor.futureDirection}</p>
              </section>
            )}

            {!hasContent && (
              <p className="py-10 text-[14px] text-muted">Thông tin bác sĩ đang được cập nhật.</p>
            )}
          </div>
        </div>
      </main>

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80"
          onClick={() => setLightboxUrl(null)}
        >
          <DialogA11y onClose={() => setLightboxUrl(null)} />
          <img
            src={lightboxUrl}
            alt="Bằng cấp"
            className="max-w-[90vw] max-h-[90vh] rounded-2xl object-contain shadow-xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            aria-label="Đóng ảnh"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/20 text-white text-xl flex items-center justify-center border-0 cursor-pointer hover:bg-white/30"
            onClick={() => setLightboxUrl(null)}
          >
            ×
          </button>
        </div>
      )}

      <Footer />
      <FloatingBookingButton />
    </div>
  );
}
