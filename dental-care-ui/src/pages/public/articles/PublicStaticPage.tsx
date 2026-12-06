// Trang tĩnh công khai: Giới thiệu (/gioi-thieu) và các trang khác (/trang/:slug).
// Nội dung là PAGE soạn ở trang Bài viết nội bộ. Trang Giới thiệu có thêm khối liên hệ đọc từ /api/public/clinic/info
// và dữ liệu cấu trúc schema.org Dentist để Google hiểu đây là phòng khám nha khoa
import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import PublicHeader from "../../../components/layout/shared/PublicHeader";
import Footer from "../../../components/layout/shared/Footer";
import FloatingBookingButton from "../../../components/layout/shared/FloatingBookingButton";
import { getPublicPage } from "../../../api/publicArticleApi";
import { getClinicInfo } from "../../../api/clinicInfoApi";
import type { Article } from "../../../types/article";
import type { ClinicInfo } from "../../../types/clinic";
import ArticleContent from "./ArticleContent";
import ArticleSeo from "./ArticleSeo";
import ClinicContactCard from "./ClinicContactCard";
import { buildHeadings, parseDoc } from "./articleDoc";

type LoadState = "loading" | "ready" | "not-found" | "error";

const ABOUT_SLUG = "gioi-thieu";

export default function PublicStaticPage({ fixedSlug }: { fixedSlug?: string }) {
  const params = useParams();
  const slug = fixedSlug ?? params.slug ?? "";
  const isAbout = slug === ABOUT_SLUG;

  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${slug}|${reloadKey}`;
  const [loaded, setLoaded] = useState<{ key: string; state: LoadState; page: Article | null }>(
    { key: "", state: "loading", page: null },
  );
  const state: LoadState = loaded.key === requestKey ? loaded.state : "loading";
  const page = loaded.key === requestKey ? loaded.page : null;
  const [clinic, setClinic] = useState<ClinicInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPublicPage(slug)
      .then((res) => { if (!cancelled) setLoaded({ key: requestKey, state: "ready", page: res.data.data }); })
      .catch((err) => {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        setLoaded({ key: requestKey, state: status === 404 ? "not-found" : "error", page: null });
      });
    return () => { cancelled = true; };
  }, [slug, requestKey]);

  // Thông tin liên hệ chỉ cần cho trang Giới thiệu; lỗi thì ẩn khối liên hệ, không chặn trang
  useEffect(() => {
    if (!isAbout) return;
    let cancelled = false;
    getClinicInfo()
      .then((res) => { if (!cancelled) setClinic(res.data.data); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [isAbout]);

  const doc = useMemo(() => parseDoc(page?.contentJson), [page]);
  const headings = useMemo(() => buildHeadings(doc), [doc]);

  // Giữ một đường dẫn duy nhất cho trang Giới thiệu
  if (!fixedSlug && isAbout) return <Navigate to="/gioi-thieu" replace />;

  const fallbackTitle = isAbout ? "Giới thiệu" : "Trang thông tin";
  const title = page?.title ?? fallbackTitle;
  const description = page?.metaDescription || page?.excerpt
    || (isAbout ? `${clinic?.name ?? "Nha khoa AndySmile"}: đội ngũ bác sĩ, cơ sở vật chất và thông tin liên hệ.` : "");
  const path = isAbout ? "/gioi-thieu" : `/trang/${slug}`;

  // Dữ liệu cấu trúc cho trang Giới thiệu; chặn chuỗi </script> bằng cách đổi < thành \u003c
  const clinicJsonLd = isAbout && clinic ? JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Dentist",
    name: clinic.name ?? "Nha khoa AndySmile",
    url: `${window.location.origin}/`,
    telephone: clinic.phone,
    email: clinic.email,
    address: clinic.address ? { "@type": "PostalAddress", streetAddress: clinic.address, addressCountry: "VN" } : undefined,
    hasMap: clinic.mapUrl,
  }).replace(/</g, "\\u003c") : null;

  const notReady = state === "not-found" || state === "error";

  // Trang khác /trang/:slug không có nội dung thay thế nên hiện thông báo không tìm thấy
  if (notReady && !isAbout) {
    const notFound = state === "not-found";
    return (
      <div className="min-h-screen bg-surface font-sans antialiased text-ink">
        <title>{notFound ? "Không tìm thấy trang | AndySmile Dental" : "AndySmile Dental"}</title>
        <meta name="robots" content="noindex" />
        <PublicHeader variant="default" />
        <main className="mx-auto max-w-3xl px-5 py-24 text-center" role={notFound ? undefined : "alert"}>
          <h1 className="text-[32px] font-semibold">{notFound ? "Không tìm thấy trang" : "Chưa tải được trang"}</h1>
          <p className="mt-3 text-muted">
            {notFound ? "Trang có thể đã được gỡ hoặc đổi đường dẫn." : "Kiểm tra kết nối mạng rồi thử lại."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!notFound && <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn btn-primary">Tải lại</button>}
            <Link to="/" className={notFound ? "btn btn-primary" : "btn btn-secondary"}>Về trang chủ</Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface font-sans antialiased text-ink">
      <ArticleSeo
        title={page?.metaTitle || title}
        description={description || undefined}
        path={path}
        canonicalUrl={page?.canonicalUrl}
        image={page?.ogImageUrl || page?.coverImageUrl}
        noindex={page?.noindex || notReady}
      />
      {clinicJsonLd && <script type="application/ld+json">{clinicJsonLd}</script>}
      <PublicHeader variant="default" />

      <section className="bg-brand-soft border-b border-brand/15">
        <div className="mx-auto max-w-6xl px-5 py-12">
          <nav aria-label="Đường dẫn" className="mb-3 text-[14px] text-muted">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li><Link to="/" className="hover:text-brand">Trang chủ</Link></li>
              <li aria-hidden>›</li>
              <li aria-current="page" className="text-ink">{title}</li>
            </ol>
          </nav>
          {state === "loading" ? (
            <div className="h-12 w-72 max-w-full rounded-lg bg-surface-subtle animate-pulse" aria-hidden />
          ) : (
            <h1 className="text-[32px] md:text-[40px] font-semibold leading-tight tracking-tight">{title}</h1>
          )}
          {page?.excerpt && <p className="mt-3 max-w-2xl text-[16px] text-muted">{page.excerpt}</p>}
        </div>
      </section>

      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className={`grid grid-cols-1 gap-10 ${isAbout ? "lg:grid-cols-[minmax(0,1fr)_340px]" : ""}`}>
          <div className="min-w-0 max-w-[720px]">
            {state === "loading" ? (
              <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="Đang tải nội dung">
                <div className="aspect-[16/9] rounded-2xl bg-surface-subtle" />
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-4 rounded bg-surface-subtle" />)}
              </div>
            ) : notReady ? (
              // Trang Giới thiệu chưa đăng hoặc lỗi mạng: vẫn hiện thông tin liên hệ và lối đi tiếp
              <div className="card space-y-3" role={state === "error" ? "alert" : undefined}>
                <h2 className="text-[20px] font-semibold">
                  {state === "error" ? "Chưa tải được nội dung giới thiệu" : "Nội dung giới thiệu đang được cập nhật"}
                </h2>
                <p className="text-muted">
                  {state === "error"
                    ? "Kiểm tra kết nối mạng rồi thử lại."
                    : "Trong lúc chờ, bạn có thể xem đội ngũ bác sĩ hoặc đọc các bài kiến thức nha khoa."}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  {state === "error" && <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="btn btn-primary">Tải lại</button>}
                  <Link to="/doctors" className="btn btn-secondary">Xem đội ngũ bác sĩ</Link>
                  <Link to="/bai-viet" className="btn btn-secondary">Đọc bài viết</Link>
                </div>
              </div>
            ) : (
              <>
                {page?.coverImageUrl && (
                  <img
                    src={page.coverImageUrl}
                    alt={page.coverImageAlt ?? ""}
                    className="mb-8 aspect-[16/9] w-full rounded-2xl border border-line object-cover"
                    fetchPriority="high"
                  />
                )}
                <ArticleContent doc={doc} headings={headings} />
              </>
            )}

            <section aria-labelledby="page-cta-title" className="mt-12 rounded-2xl border border-accent/20 bg-accent-soft p-6 md:p-8">
              <h2 id="page-cta-title" className="text-[24px] font-semibold leading-8">Đặt lịch khám với AndySmile</h2>
              <p className="mt-2 text-[16px] text-muted">Chọn bác sĩ và khung giờ phù hợp, phòng khám xác nhận lịch ngay trên hệ thống.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link to="/booking" className="btn btn-accent">Đặt lịch khám</Link>
                <Link to="/doctors" className="btn btn-secondary">Xem đội ngũ bác sĩ</Link>
              </div>
            </section>
          </div>

          {isAbout && clinic && (
            <aside aria-label="Thông tin phòng khám" className="lg:sticky lg:top-24 lg:self-start">
              <ClinicContactCard info={clinic} />
            </aside>
          )}
        </div>
      </main>

      <Footer />
      <FloatingBookingButton />
    </div>
  );
}
