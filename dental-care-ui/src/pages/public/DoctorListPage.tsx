import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { getFeaturedDoctors } from "../../api/landingApi";
import PublicHeader from "../../components/layout/shared/PublicHeader";
import type { StaffResponse } from "../../types/doctor";
import { getErrorMessage } from "../../utils/errorUtils";
import { cloudinaryFaceCrop } from "../../utils/cloudinaryUtils";
import Footer from "../../components/layout/shared/Footer";
import FloatingBookingButton from "../../components/layout/shared/FloatingBookingButton";

// Map ordinal học vị → nhãn hiển thị (đồng bộ với DoctorPublicProfilePage.tsx)
const DEGREE_LABEL: Record<number, string> = {
  0: "Bác sĩ",
  1: "Chuyên khoa I",
  2: "Chuyên khoa II",
  3: "Thạc sĩ",
  4: "Tiến sĩ",
  5: "Giáo sư",
};

// Màu avatar fallback luân phiên theo index — đồng bộ với LandingPage.tsx
const AVATAR_BG = ["bg-dental-100", "bg-teal-100", "bg-amber-100"];
const AVATAR_TEXT = ["text-dental-700", "text-teal-700", "text-amber-700"];

// Lấy 2 chữ viết tắt từ họ tên đầy đủ (ưu tiên 2 từ cuối)
function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

// Skeleton card hiển thị khi đang tải danh sách
function SkeletonCard() {
  return (
    <div className="card animate-pulse">
      <div className="h-48 bg-neutral-100 rounded-xl mb-4" />
      <div className="h-4 bg-neutral-100 rounded w-3/4 mb-2" />
      <div className="h-3 bg-neutral-100 rounded w-1/2 mb-3" />
      <div className="h-3 bg-neutral-100 rounded w-full mb-1" />
      <div className="h-3 bg-neutral-100 rounded w-5/6" />
    </div>
  );
}

export default function DoctorListPage() {
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState<StaffResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Tải toàn bộ danh sách bác sĩ từ API public
  useEffect(() => {
    getFeaturedDoctors()
      .then((res) => setDoctors(res.data?.data ?? []))
      .catch((err) =>
        toast.error(getErrorMessage(err, "Không thể tải danh sách bác sĩ."))
      )
      .finally(() => setLoading(false));
  }, []);

  // Lọc bác sĩ theo tên hoặc chuyên khoa dựa trên từ khóa tìm kiếm (client-side)
  const filtered = doctors.filter((d) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      d.fullName?.toLowerCase().includes(q) ||
      d.specialization?.toLowerCase().includes(q) ||
      d.departmentName?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-surface font-sans antialiased text-neutral-800">
      <PublicHeader variant="default" />

      {/* ── HERO nhỏ — tiêu đề trang ── */}
      <section className="bg-dental-50 border-b border-dental-100">
        <div className="max-w-6xl mx-auto px-5 py-12">
          <p className="text-sm font-medium text-dental-600 mb-2">AndySmile Dental</p>
          <h1 className="text-3xl md:text-4xl font-bold text-neutral-900 tracking-tight">
            Đội ngũ bác sĩ
          </h1>
          <p className="mt-2 text-neutral-600 max-w-xl">
            Tìm kiếm bác sĩ phù hợp và xem thông tin chuyên môn, kinh nghiệm trước khi đặt lịch khám.
          </p>
        </div>
      </section>

      {/* ── NỘI DUNG CHÍNH ── */}
      <main className="max-w-6xl mx-auto px-5 py-10">
        {/* Ô tìm kiếm */}
        <div className="mb-8 max-w-md">
          <div className="relative">
            <i className="ph ph-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 text-lg" />
            <input
              type="text"
              placeholder="Tìm theo tên hoặc chuyên khoa…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="form-input"
              style={{ paddingLeft: "2.5rem" }}
            />
          </div>
        </div>

        {/* Lưới danh sách bác sĩ */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-24 text-neutral-500">
            <i className="ph ph-user-circle-dashed text-5xl mb-3 block" />
            {search ? "Không tìm thấy bác sĩ phù hợp." : "Chưa có thông tin bác sĩ."}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((doc, idx) => (
              <Link
                key={doc.staffId}
                to={doc.profileSlug ? `/doctors/${doc.profileSlug}` : `/booking?doctorId=${doc.staffId}`}
                className="card card-hue-hover-slow group transition-all duration-200 flex flex-col"
              >
                <span className="draw-card-sides-slow" aria-hidden="true" />
                {/* Ảnh đại diện */}
                <div className="h-48 rounded-xl overflow-hidden mb-4 bg-neutral-100 flex items-center justify-center">
                  {doc.avatarUrl ? (
                    <img
                      src={cloudinaryFaceCrop(doc.avatarUrl, 400, 400)}
                      alt={doc.fullName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <span
                      className={`text-3xl font-bold ${AVATAR_BG[idx % 3]} ${AVATAR_TEXT[idx % 3]} w-full h-full flex items-center justify-center`}
                    >
                      {getInitials(doc.fullName ?? "BS")}
                    </span>
                  )}
                </div>

                {/* Thông tin */}
                <div className="flex-1 flex flex-col">
                  <p className="text-xs text-dental-600 font-medium mb-0.5">
                    {DEGREE_LABEL[doc.degree ?? 0] ?? "Bác sĩ"}
                  </p>
                  <h3 className="font-medium text-neutral-900 text-base leading-snug mb-1 group-hover:text-dental-700 transition-colors">
                    {doc.fullName}
                  </h3>
                  {doc.specialization && (
                    <p className="text-sm text-neutral-500 mb-2">{doc.specialization}</p>
                  )}
                  {doc.departmentName && (
                    <span className="badge badge-success self-start text-xs">
                      {doc.departmentName}
                    </span>
                  )}
                  {doc.bio && (
                    <p className="mt-3 text-sm text-neutral-600 leading-relaxed line-clamp-3">
                      {doc.bio}
                    </p>
                  )}

                  <div className="mt-auto pt-4 flex items-center gap-2">
                    <span className="text-sm text-dental-600 font-medium group-hover:underline">
                      Xem hồ sơ
                    </span>
                    <i className="ph ph-arrow-right text-dental-600 text-sm group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Nút CTA đặt lịch ở cuối */}
        {!loading && filtered.length > 0 && (
          <div className="mt-14 text-center">
            <p className="text-neutral-600 mb-4">Đã tìm được bác sĩ phù hợp?</p>
            <button
              onClick={() => navigate("/booking")}
              className="btn btn-accent px-8"
            >
              <i className="ph-bold ph-calendar-plus text-base" />
              Đặt lịch khám ngay
            </button>
          </div>
        )}
      </main>

      <Footer />
      <FloatingBookingButton />
    </div>
  );
}


