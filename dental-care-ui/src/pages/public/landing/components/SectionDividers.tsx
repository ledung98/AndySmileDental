// ── SectionDividers ──
// Các divider chuyển tiếp giữa các section landing.
// Tập trung ở đây để dễ thay đổi style mà không đụng từng section.

// SectionDivider — shadow line (dùng khi 2 section cùng tone màu nhạt, không cần gradient)
// Props from/to giữ nguyên để không phải sửa call site, nhưng không dùng nữa
export function SectionDivider({ from: _from, to: _to }: { from: string; to: string }) {
  return (
    <div
      aria-hidden="true"
      style={{
        height: "1px",
        background: "transparent",
        boxShadow: "0 1px 0 rgba(0,0,0,0.07)",
        marginTop: "-1px",
      }}
    />
  );
}

// WaveDivider — SVG wave (dùng khi chuyển màu đậm ↔ nhạt mạnh)
// bgTop: màu nền section phía trên
// fillColor: màu hex thật của section phía dưới (SVG không đọc CSS var)
export function WaveDivider({ bgTop, fillColor }: { bgTop: string; fillColor: string }) {
  return (
    <div
      aria-hidden="true"
      style={{ background: bgTop, lineHeight: 0, marginBottom: "-1px" }}
    >
      <svg
        viewBox="0 0 1440 90"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        style={{ display: "block", width: "100%", height: "90px" }}
      >
        <path
          d="M0,40 C240,90 480,0 720,45 C960,90 1200,10 1440,50 L1440,90 L0,90 Z"
          fill={fillColor}
        />
      </svg>
    </div>
  );
}
