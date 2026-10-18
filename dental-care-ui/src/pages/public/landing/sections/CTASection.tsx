// ── CTASection — Dynamic Floating Island CTA (v2) ──
// Aurora glow border, floating badges 2 góc, dual-action button với shine effect,
// micro-trust footer 3 cam kết. Landing page section — màu riêng, không dùng token nội bộ.

import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import Reveal from "../components/Reveal";

export default function CTASection() {
  const navigate = useNavigate();

  return (
    <section
      aria-labelledby="cta-heading"
      className="py-20 md:py-28 relative z-10 px-4 overflow-hidden"
    >
      <Reveal>
        <div className="max-w-5xl mx-auto relative group">

          {/* Aurora glow phía sau — sáng lên khi hover vào khối */}
          <div
            className="absolute -inset-1 rounded-[2.5rem] opacity-60 blur-xl group-hover:opacity-100 transition duration-1000 group-hover:duration-200 animate-pulse pointer-events-none"
            style={{
              background: "linear-gradient(to right, #0284c7, #2dd4bf, #0369a1)",
            }}
            aria-hidden="true"
          />

          {/* Floating island container */}
          <div
            className="relative rounded-[2rem] px-8 py-16 md:py-20 text-center overflow-hidden border shadow-2xl"
            style={{
              background: "linear-gradient(135deg, #0284c7 0%, #0369a1 40%, #0d9488 100%)",
              borderColor: "rgba(255,255,255,0.2)",
            }}
          >
            {/* Dot mesh chìm phía sau */}
            <div
              className="absolute inset-0 opacity-10 pointer-events-none"
              style={{
                backgroundImage: "radial-gradient(circle at 2px 2px, white 1px, transparent 0)",
                backgroundSize: "24px 24px",
              }}
              aria-hidden="true"
            />

            {/* Floating badge trái — trạng thái mở lịch hôm nay */}
            <motion.div
              animate={{ y: [0, -10, 0], rotate: [0, 5, 0] }}
              transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
              className="hidden lg:inline-flex absolute top-8 left-10 items-center gap-2.5 px-4 py-2 rounded-2xl text-white text-xs font-semibold shadow-lg pointer-events-none"
              style={{
                background: "rgba(255,255,255,0.1)",
                backdropFilter: "blur(12px)",
                border: "1px solid rgba(255,255,255,0.2)",
              }}
            >
              <span
                className="w-2 h-2 rounded-full animate-ping"
                style={{ backgroundColor: "#34d399" }}
              />
              Đang mở nhận lịch hẹn hôm nay
            </motion.div>

            {/* Floating badge phải — bảo mật */}
            <motion.div
              animate={{ y: [0, 10, 0], rotate: [0, -5, 0] }}
              transition={{ repeat: Infinity, duration: 5, ease: "easeInOut", delay: 1 }}
              className="hidden lg:inline-flex absolute bottom-10 right-10 items-center gap-2 px-4 py-2 rounded-2xl text-white text-xs font-semibold shadow-lg pointer-events-none"
              style={{
                background: "rgba(255,255,255,0.1)",
                backdropFilter: "blur(12px)",
                border: "1px solid rgba(255,255,255,0.2)",
              }}
            >
              <i className="ph-fill ph-shield-check text-base" style={{ color: "#5eead4" }} />
              Bảo mật 100% thông tin
            </motion.div>

            {/* Nội dung chính */}
            <div className="relative z-10 max-w-2xl mx-auto">

              {/* Tag badge trên cùng */}
              <div
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold tracking-widest uppercase mb-6"
                style={{
                  background: "rgba(255,255,255,0.15)",
                  backdropFilter: "blur(8px)",
                  border: "1px solid rgba(255,255,255,0.25)",
                  color: "#ccfbf1",
                }}
              >
                <i className="ph-bold ph-sparkle" style={{ color: "#fcd34d" }} />
                Khởi đầu hành trình nụ cười
              </div>

              {/* Tiêu đề editorial */}
              <h2
                id="cta-heading"
                className="tracking-tight text-white leading-tight"
                style={{ fontSize: "clamp(1.8rem, 5vw, 3rem)", fontWeight: 800 }}
              >
                Sẵn sàng sở hữu{" "}
                <br />
                <span
                  style={{
                    background: "linear-gradient(90deg, #fde68a, #ffffff, #99f6e4)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                  }}
                >
                  nụ cười tự tin nhất?
                </span>
              </h2>

              {/* Mô tả */}
              <p
                className="mt-4 text-base md:text-lg leading-relaxed"
                style={{ color: "rgba(224,242,254,0.9)" }}
              >
                Chỉ mất chưa đầy 1 phút để chọn bác sĩ và khung giờ phù hợp.
                <br className="hidden sm:block" />
                Đội ngũ AndySmile luôn sẵn sàng đón tiếp bạn.
              </p>

              {/* Dual-action buttons */}
              <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
                {/* Nút chính — shine effect khi hover */}
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => navigate("/booking")}
                  className="relative group/btn w-full sm:w-auto inline-flex items-center justify-center gap-3 h-14 px-9 text-base font-semibold rounded-2xl overflow-hidden"
                  style={{
                    background: "#ffffff",
                    color: "#0369a1",
                    boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
                  }}
                >
                  {/* Shine lướt qua khi hover */}
                  <span className="absolute inset-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/60 to-transparent -skew-x-12 -translate-x-full group-hover/btn:animate-shine pointer-events-none" />
                  <i
                    className="ph-bold ph-calendar-plus text-xl transition-transform group-hover/btn:rotate-12"
                    style={{ color: "#0284c7" }}
                  />
                  <span>Đặt lịch khám ngay</span>
                  <i
                    className="ph-bold ph-arrow-right text-base transition-transform group-hover/btn:translate-x-1"
                    style={{ color: "#0ea5e9" }}
                  />
                </motion.button>

                {/* Nút phụ — hotline glass */}
                <a
                  href="tel:0123456789"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-14 px-6 text-sm font-semibold rounded-2xl text-white transition-all duration-200"
                  style={{
                    background: "rgba(255,255,255,0.1)",
                    border: "1px solid rgba(255,255,255,0.2)",
                    backdropFilter: "blur(8px)",
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLAnchorElement).style.background = "rgba(255,255,255,0.2)";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLAnchorElement).style.background = "rgba(255,255,255,0.1)";
                  }}
                >
                  <i className="ph-bold ph-phone-call text-base" style={{ color: "#5eead4" }} />
                  Tư vấn qua Hotline
                </a>
              </div>

              {/* Micro-trust footer */}
              <div
                className="mt-8 pt-6 flex flex-wrap items-center justify-center gap-6 text-xs font-medium"
                style={{
                  borderTop: "1px solid rgba(255,255,255,0.1)",
                  color: "rgba(186,230,253,0.8)",
                }}
              >
                {[
                  "Xác nhận lịch trong 5 phút",
                  "Miễn phí đổi/hủy lịch hẹn",
                  "Không cần trả tiền trước",
                ].map((item) => (
                  <span key={item} className="flex items-center gap-1.5">
                    <i className="ph-bold ph-check-circle" style={{ color: "#5eead4" }} />
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
