import { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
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

// Khung xương cùng hình dạng với thẻ bác sĩ
function SkeletonCard() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[4/5] rounded-2xl bg-surface-subtle" />
      <div className="mt-3 h-4 w-3/4 rounded bg-surface-subtle" />
      <div className="mt-2 h-3 w-1/2 rounded bg-surface-subtle" />
    </div>
  );
}

// Chip lọc khoa, dùng chung kiểu với chip chuyên mục ở trang bài viết
const chipClass = (active: boolean) =>
  `inline-flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-[14px] transition-colors duration-150 ${
    active ? "border-brand bg-brand text-on-brand" : "border-line bg-surface-raised text-ink hover:border-brand hover:text-brand"
  }`;

export default function DoctorListPage() {
  const [doctors, setDoctors] = useState<StaffResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  // Khoa đang lọc nằm trên URL (?khoa=...) để mục khoa trong menu header mở thẳng đúng danh sách và chia sẻ được link
  const [params, setParams] = useSearchParams();
  const department = params.get("khoa");
  const setDepartment = (name: string | null) => setParams(name ? { khoa: name } : {}, { replace: true });

  // Tải toàn bộ danh sách bác sĩ từ API public
  useEffect(() => {
    getFeaturedDoctors()
      .then((res) => setDoctors(res.data?.data ?? []))
      .catch((err) =>
        toast.error(getErrorMessage(err, "Không thể tải danh sách bác sĩ."))
      )
      .finally(() => setLoading(false));
  }, []);

  // Danh sách khoa lấy từ chính dữ liệu bác sĩ, sắp theo số bác sĩ giảm dần
  const departments = useMemo(() => {
    const count = new Map<string, number>();
    doctors.forEach((d) => {
      if (d.departmentName) count.set(d.departmentName, (count.get(d.departmentName) ?? 0) + 1);
    });
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "vi")).map(([name]) => name);
  }, [doctors]);

  // Lọc theo khoa và từ khoá (tên, chuyên môn, khoa), làm ở giao diện, không gọi thêm API
  const filtered = doctors.filter((d) => {
    if (department && d.departmentName !== department) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      d.fullName?.toLowerCase().includes(q) ||
      d.specialization?.toLowerCase().includes(q) ||
      d.departmentName?.toLowerCase().includes(q)
    );
  });

  const hasFilter = !!department || !!search.trim();
  const clearFilters = () => {
    setDepartment(null);
    setSearch("");
  };

  return (
    <div className="min-h-screen bg-surface font-sans antialiased text-ink">
      <title>Đội ngũ bác sĩ | AndySmile Dental</title>
      <meta
        name="description"
        content="Xem hồ sơ, chuyên môn và lịch khám của đội ngũ bác sĩ AndySmile Dental, đặt lịch trực tuyến với bác sĩ phù hợp."
      />
      <PublicHeader variant="default" />

      <main className="max-w-6xl mx-auto px-5 sm:px-6 pt-10 pb-20">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-[32px] font-semibold leading-tight tracking-tight text-ink md:text-[40px]">
              Đội ngũ bác sĩ
            </h1>
            <p className="mt-2 max-w-xl text-[16px] text-muted">
              Xem chuyên môn, kinh nghiệm và lịch khám của từng bác sĩ trước khi đặt lịch.
            </p>
          </div>
          <div className="relative w-full md:w-80">
            <label htmlFor="doctor-search" className="sr-only">Tìm bác sĩ</label>
            <i className="ph ph-magnifying-glass pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-muted" aria-hidden="true" />
            <input
              id="doctor-search"
              type="search"
              placeholder="Tên bác sĩ hoặc chuyên môn"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="form-input pl-10!"
            />
          </div>
        </div>

        {/* Lọc theo khoa: cuộn ngang trên điện thoại, không làm trang tràn */}
        {departments.length > 1 && (
          <nav aria-label="Lọc theo khoa" className="-mx-5 mt-6 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
            <ul className="flex gap-2 pb-1 sm:flex-wrap">
              <li>
                <button type="button" aria-pressed={department === null} onClick={() => setDepartment(null)} className={chipClass(department === null)}>
                  Tất cả
                </button>
              </li>
              {departments.map((name) => (
                <li key={name}>
                  <button type="button" aria-pressed={department === name} onClick={() => setDepartment(name)} className={chipClass(department === name)}>
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {!loading && (
          <p className="mt-6 text-[14px] text-muted" aria-live="polite">
            {filtered.length} bác sĩ{department ? ` thuộc ${department}` : ""}
          </p>
        )}

        {loading ? (
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4" aria-busy="true" aria-label="Đang tải danh sách bác sĩ">
            {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-line px-6 py-16 text-center">
            <p className="text-[16px] font-medium text-ink">
              {hasFilter ? "Không có bác sĩ khớp với bộ lọc" : "Chưa có thông tin bác sĩ"}
            </p>
            {hasFilter && (
              <>
                <p className="mt-1 text-[14px] text-muted">Thử từ khoá ngắn hơn hoặc chọn khoa khác.</p>
                <button type="button" onClick={clearFilters} className="btn btn-secondary mt-4">Xoá bộ lọc</button>
              </>
            )}
          </div>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
            {filtered.map((doc) => {
              const degree = DEGREE_LABEL[doc.degree ?? 0] ?? "Bác sĩ";
              const exp = (doc.experienceYears ?? 0) > 0 ? `${doc.experienceYears}+ năm` : null;
              return (
                <li key={doc.staffId}>
                  <Link
                    to={doc.profileSlug ? `/doctors/${doc.profileSlug}` : `/booking?doctorId=${doc.staffId}`}
                    className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                  >
                    <div className="aspect-[4/5] overflow-hidden rounded-2xl bg-brand-soft">
                      {doc.avatarUrl ? (
                        <img
                          src={cloudinaryFaceCrop(doc.avatarUrl, 480, 600)}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-3xl font-semibold text-brand">
                          {getInitials(doc.fullName ?? "BS")}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-3 text-[16px] font-semibold leading-snug text-ink transition-colors group-hover:text-brand sm:text-[17px]">
                      {doc.fullName}
                    </h2>
                    <p className="mt-0.5 text-[13px] text-muted sm:text-[14px]">
                      {[degree, exp].filter(Boolean).join(" · ")}
                    </p>
                    {doc.specialization && (
                      <p className="mt-0.5 line-clamp-1 text-[13px] text-brand sm:text-[14px]">{doc.specialization}</p>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {!loading && filtered.length > 0 && (
          <div className="mt-16 flex flex-col items-start justify-between gap-4 rounded-2xl bg-brand-soft px-6 py-6 sm:flex-row sm:items-center sm:px-8">
            <div>
              <p className="text-[18px] font-semibold text-ink">Chưa chắc nên khám với bác sĩ nào?</p>
              <p className="mt-1 text-[14px] text-muted">Chọn dịch vụ trước, hệ thống gợi ý bác sĩ còn giờ trống.</p>
            </div>
            <Link to="/booking" className="btn btn-primary shrink-0">
              <i className="ph-bold ph-calendar-plus" aria-hidden="true" />
              Đặt lịch khám
            </Link>
          </div>
        )}
      </main>

      <Footer />
      <FloatingBookingButton />
    </div>
  );
}
