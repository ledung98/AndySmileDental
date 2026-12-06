// ── CommitmentsSection — Cam kết chất lượng ──
// v3: bỏ lưới 4 thẻ giống hệt nhau có vạch màu cạnh trên (mẫu trang dựng sẵn).
// Bố cục hai cột: tiêu đề và lời dẫn bên trái, danh sách cam kết đánh số bên phải,
// mỗi dòng một tiêu đề đậm và một câu giải thích, ngăn bằng đường kẻ mảnh.

import Reveal from "../components/Reveal";
import { COMMITMENTS } from "../constants";

export default function CommitmentsSection() {
  return (
    <section id="cam-ket" aria-labelledby="cam-ket-heading" className="relative">
      <div className="max-w-6xl mx-auto px-5 py-16 md:py-24 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="cam-ket-heading" className="text-3xl md:text-4xl font-semibold tracking-tight text-ink">
            Cam kết chất lượng điều trị
          </h2>
          <p className="mt-4 max-w-md text-[16px] leading-relaxed text-muted">
            Những điều AndySmile giữ đúng với mọi bệnh nhân, từ lần đặt lịch đầu tiên đến khi kết thúc phác đồ.
          </p>
        </Reveal>

        <ol className="divide-y divide-line border-y border-line">
          {COMMITMENTS.map((c, i) => (
            <li key={c.title}>
              <Reveal delay={i * 80} className="flex gap-5 py-6">
                <span className="w-8 shrink-0 pt-0.5 text-[15px] font-semibold tabular-nums text-brand" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="flex items-center gap-2 text-[18px] font-semibold text-ink">
                    <i className={`ph-duotone ${c.icon} text-xl text-brand`} aria-hidden="true" />
                    {c.title}
                  </h3>
                  <p className="mt-1.5 max-w-[60ch] text-[15px] leading-relaxed text-muted">{c.desc}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
