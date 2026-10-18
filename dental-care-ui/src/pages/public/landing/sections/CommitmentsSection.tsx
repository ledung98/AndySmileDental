// ── CommitmentsSection — Cam kết chất lượng ──
// v2: Bỏ nền teal-50 cứng. Dùng nền trong suốt để BackgroundMesh xuyên qua.
// Layout giữ nguyên grid 4 cột, card thêm backdrop-blur nhẹ để đọc rõ trên mesh.

import Reveal from "../components/Reveal";
import { COMMITMENTS } from "../constants";

export default function CommitmentsSection() {
  return (
    <section
      id="cam-ket"
      aria-labelledby="cam-ket-heading"
    >
      <div className="max-w-6xl mx-auto px-5 py-16 md:py-24">
        <Reveal className="text-center max-w-xl mx-auto">
          <p
            className="text-sm font-medium uppercase"
            style={{ color: "var(--color-dental-600)", letterSpacing: "0.1em" }}
          >
            Cam kết
          </p>
          <h2
            id="cam-ket-heading"
            className="mt-3 text-3xl md:text-4xl font-bold tracking-tight"
            style={{ color: "var(--color-neutral-900)" }}
          >
            Cam kết chất lượng điều trị
          </h2>
        </Reveal>

        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {COMMITMENTS.map((c, i) => (
            <Reveal key={c.title} delay={i * 80}>
              <div
                className="rounded-2xl p-6 border-t-2 border border-neutral-100/80"
                style={{
                  borderTopColor: "var(--color-accent-400)",
                  background: "rgba(255,255,255,0.75)",
                  backdropFilter: "blur(8px)",
                  WebkitBackdropFilter: "blur(8px)",
                }}
              >
                <i
                  className={`ph-duotone ${c.icon} text-2xl`}
                  style={{ color: "var(--color-accent-500)" }}
                  aria-hidden="true"
                ></i>
                <h3 className="mt-3 font-semibold" style={{ color: "var(--color-neutral-900)" }}>
                  {c.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--color-neutral-500)" }}>
                  {c.desc}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
