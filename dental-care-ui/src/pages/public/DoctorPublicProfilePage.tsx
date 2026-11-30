import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { getDoctorBySlug } from "../../api/landingApi";
import PublicHeader from "../../components/layout/shared/PublicHeader";
import type { StaffResponse } from "../../types/doctor";
import { getErrorMessage } from "../../utils/errorUtils";
import Footer from "../../components/layout/shared/Footer";
import FloatingBookingButton from "../../components/layout/shared/FloatingBookingButton";
import DialogA11y from "../../components/shared/DialogA11y";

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
      className={`animate-pulse rounded-xl bg-neutral-100 ${className ?? ""}`}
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
      <circle cx="9" cy="9" r="9" fill="#E1F5EE" />
      <path
        d="M5 9l3 3 5-5"
        stroke="#0F6E56"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// Icon đốt thời gian cho timeline
function IconDot() {
  return (
    <div
      className="w-3 h-3 rounded-full border-2 border-teal-500 bg-surface-raised shrink-0 mt-1.5"
      style={{ boxShadow: "0 0 0 3px #E1F5EE" }}
    />
  );
}

// Tiêu đề section đồng nhất
function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-2xl font-medium text-dental-700 mb-6 uppercase tracking-wide">
      {children}
    </h2>
  );
}

export default function DoctorPublicProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState<StaffResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Ref để đo chiều cao sidebar — dùng position:sticky
  const sidebarRef = useRef<HTMLDivElement>(null);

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
        <div className="border-b border-neutral-100 px-6 py-4">
          <Skeleton className="h-6 w-40" />
        </div>
        <div className="max-w-7xl mx-auto px-6 py-10">
          <div
            className="grid gap-10"
            style={{ gridTemplateColumns: "1fr 340px" }}
          >
            <div className="space-y-8">
              <Skeleton className="h-10 w-2/3" />
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
            <div>
              <Skeleton className="h-96 w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!doctor) return null;

  const hasContent =
    educationLines.length > 0 ||
    certLines.length > 0 ||
    specializationItems.length > 0 ||
    (doctor.certificateImages ?? []).length > 0 ||
    doctor.futureDirection;

  return (
    <div className="min-h-screen bg-surface">
      <PublicHeader variant="default" />

      <div
        className="py-10 text-center"
        style={{
          background: "linear-gradient(180deg, #F0FDF8 0%, #ffffff 100%)",
        }}
      >
        <p className="text-[13px] text-dental-600 font-medium uppercase tracking-widest mb-2">
          Bác sĩ
        </p>
        <h1 className="text-4xl font-medium text-dental-700 uppercase tracking-wide">
          {doctor.fullName}
        </h1>
      </div>

      {/* 
          Layout chính: 2 cột — nội dung trái + sidebar sticky phải
       */}
      <div className="max-w-7xl mx-auto px-6 pb-20">
        <div
          className="grid gap-10 items-start"
          style={{ gridTemplateColumns: "1fr 340px" }}
        >
          <div className="min-w-0">
            {/* Breadcrumb nội dung */}
            <div className="text-[13px] text-neutral-400 mb-8 flex items-center gap-1 flex-wrap">
              <Link
                to="/"
                className="text-dental-500 hover:text-dental-700 no-underline transition-colors"
              >
                Trang chủ
              </Link>
              <span>/</span>
              <Link
                to="/doctors"
                className="text-dental-500 hover:text-dental-700 no-underline transition-colors"
              >
                Giới thiệu bác sĩ
              </Link>
              <span>/</span>
              <span className="text-neutral-700">{doctor.fullName}</span>
            </div>

            {doctor.bio && (
              <section className="mb-12">
                <SectionHeading>Giới thiệu</SectionHeading>
                <div
                  className="rounded-2xl p-6"
                  style={{ background: "#F9FFFE", border: "1px solid #D0F0E8" }}
                >
                  <p className="text-[15px] text-neutral-700 leading-relaxed whitespace-pre-wrap">
                    {doctor.bio}
                  </p>
                </div>
              </section>
            )}

            {educationLines.length > 0 && (
              <section className="mb-12">
                <SectionHeading>
                  Chuyên môn, học vấn, kinh nghiệm công tác
                </SectionHeading>
                <div
                  className="rounded-2xl p-6"
                  style={{ background: "#F9FFFE", border: "1px solid #D0F0E8" }}
                >
                  {/* Timeline dọc */}
                  <div className="relative pl-6 space-y-5">
                    {/* Đường kẻ dọc */}
                    <div
                      className="absolute left-1.25 top-2 bottom-2 w-px"
                      style={{
                        background:
                          "linear-gradient(to bottom, #1D9E75 0%, #E1F5EE 100%)",
                      }}
                    />
                    {educationLines.map((line, idx) => {
                      const text = line.startsWith("-")
                        ? line.slice(1).trim()
                        : line;
                      return (
                        <div key={idx} className="flex items-start gap-4">
                          <IconDot />
                          <p className="text-[14px] text-neutral-700 leading-relaxed">
                            {text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {specializationItems.length > 0 && (
              <section className="mb-12">
                <SectionHeading>Lĩnh vực chuyên môn</SectionHeading>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {specializationItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 p-4 rounded-2xl"
                      style={{
                        background: "#F9FFFE",
                        border: "1px solid #D0F0E8",
                      }}
                    >
                      <IconCheck />
                      <span className="text-[14px] text-neutral-700">
                        {item}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(certLines.length > 0 ||
              (doctor.certificateImages ?? []).length > 0) && (
              <section className="mb-12">
                <SectionHeading>Bằng cấp &amp; Chứng chỉ</SectionHeading>

                {/* Danh sách text */}
                {certLines.length > 0 && (
                  <div
                    className="rounded-2xl p-6 mb-6"
                    style={{
                      background: "#F9FFFE",
                      border: "1px solid #D0F0E8",
                    }}
                  >
                    <ul className="space-y-3">
                      {certLines.map((line, idx) => {
                        const text = line.startsWith("-")
                          ? line.slice(1).trim()
                          : line;
                        return (
                          <li key={idx} className="flex items-start gap-3">
                            <IconCheck />
                            <span className="text-[14px] text-neutral-700">
                              {text}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {/* Gallery ảnh bằng cấp — dùng certificateImages (object) */}
                {(doctor.certificateImages ?? []).length > 0 && (
                  <div className="grid grid-cols-2 gap-4">
                    {(doctor.certificateImages ?? []).map((cert, idx) => (
                      <button
                        key={cert.id}
                        onClick={() => setLightboxUrl(cert.imageUrl)}
                        className="border-0 p-0 cursor-pointer rounded-2xl overflow-hidden bg-transparent group"
                        title={cert.caption ?? `Xem bằng cấp ${idx + 1}`}
                      >
                        <div
                          className="w-full overflow-hidden rounded-2xl"
                          style={{ border: "1px solid #D0F0E8" }}
                        >
                          <img
                            src={cert.imageUrl}
                            alt={cert.caption ?? `Bằng cấp ${idx + 1}`}
                            className="w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                            style={{ height: 300, objectPosition: "top" }}
                          />
                        </div>
                        {cert.caption && (
                          <p className="mt-2 text-[12px] text-neutral-500 text-center px-1">
                            {cert.caption}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {doctor.futureDirection && (
              <section className="mb-12">
                <SectionHeading>Định hướng tương lai</SectionHeading>
                <div
                  className="rounded-2xl p-6"
                  style={{
                    background:
                      "linear-gradient(135deg, #F0FDF8 0%, #E1F5EE 100%)",
                    border: "1px solid #A7E8D4",
                  }}
                >
                  <p className="text-[15px] text-teal-800 leading-relaxed whitespace-pre-wrap">
                    {doctor.futureDirection}
                  </p>
                </div>
              </section>
            )}

            {/* Nếu không có nội dung nào thì hiển thị placeholder */}
            {!hasContent && (
              <div className="py-16 text-center text-neutral-400 text-[14px]">
                Thông tin bác sĩ đang được cập nhật.
              </div>
            )}
          </div>

          <div ref={sidebarRef} className="sticky top-20">
            <div
              className="rounded-2xl overflow-hidden"
              style={{ border: "1px solid #D0F0E8" }}
            >
              {/* Ảnh bác sĩ */}
              <div
                className="w-full flex items-center justify-center"
                style={{
                  background:
                    "linear-gradient(180deg, #E1F5EE 0%, #ffffff 100%)",
                  minHeight: 240,
                }}
              >
                {doctor.avatarUrl ? (
                  <img
                    src={doctor.avatarUrl}
                    alt={doctor.fullName}
                    className="w-full object-cover object-top"
                    style={{ maxHeight: 340 }}
                  />
                ) : (
                  <div
                    className="w-32 h-32 rounded-full flex items-center justify-center text-4xl font-medium my-12"
                    style={{ background: "#E1F5EE", color: "#0F6E56" }}
                  >
                    {getInitials(doctor.fullName)}
                  </div>
                )}
              </div>

              {/* Thông tin tóm tắt */}
              <div className="p-5" style={{ background: "#F9FFFE" }}>
                {/* Tên bác sĩ */}
                <h3 className="text-lg font-medium text-dental-700 text-center mb-1">
                  {doctor.fullName}
                </h3>

                {/* Chuyên khoa */}
                <p className="text-[13px] text-neutral-500 text-center mb-4 leading-snug">
                  {[degreeName, doctor.departmentName]
                    .filter(Boolean)
                    .join(" · ")}
                  {doctor.specialization && (
                    <>
                      <br />
                      <span className="text-dental-600">
                        {doctor.specialization}
                      </span>
                    </>
                  )}
                </p>

                {/* Badges */}
                <div className="flex flex-wrap justify-center gap-2 mb-5">
                  {doctor.headOfDepartment && (
                    <span className="badge badge-success text-[11px]">
                      Trưởng khoa
                    </span>
                  )}
                  {degreeName && (
                    <span className="badge badge-warning text-[11px]">
                      {degreeName}
                    </span>
                  )}
                  {doctor.experienceYears !== null &&
                    doctor.experienceYears !== undefined &&
                    doctor.experienceYears > 0 && (
                      <span className="badge badge-success text-[11px]">
                        {doctor.experienceYears}+ năm kinh nghiệm
                      </span>
                    )}
                </div>

                {/* Nút đặt lịch */}
                <button
                  onClick={() =>
                    navigate(`/booking?doctorId=${doctor.staffId}`)
                  }
                  className="btn btn-primary w-full py-3 text-[14px] font-medium flex items-center justify-center gap-2"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <rect
                      x="1"
                      y="3"
                      width="14"
                      height="12"
                      rx="2"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M5 1v4M11 1v4M1 7h14"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </svg>
                  Đặt hẹn tư vấn ngay
                </button>
              </div>
            </div>

            {/* Thẻ thông tin phụ (nếu cần thêm) */}
            <div
              className="mt-4 rounded-2xl p-4 text-[13px] text-neutral-500 text-center"
              style={{ background: "#F9FFFE", border: "1px solid #E0E0E0" }}
            >
              Lịch khám phụ thuộc vào thời gian làm việc của bác sĩ.
              <br />
              Vui lòng kiểm tra slot còn trống khi đặt lịch.
            </div>
          </div>
        </div>
      </div>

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
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/20 text-white text-xl flex items-center justify-center border-0 cursor-pointer hover:bg-white/30"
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
