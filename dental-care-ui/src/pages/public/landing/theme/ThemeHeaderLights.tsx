// Dây đèn nháy treo dưới header (Giáng sinh). Đặt vào header qua prop decoration của PublicHeader
const COLORS = ["#ff4d4d", "#ffd25a", "#4ade80", "#38bdf8", "#f472b6"];

export default function ThemeHeaderLights() {
  return (
    <div className="fx-lights" aria-hidden="true">
      {Array.from({ length: 26 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${1.5 + i * 3.9}%`,
            background: COLORS[i % 5],
            color: COLORS[i % 5],
            animationDelay: `${-(i % 3) * 0.7}s`,
            marginTop: i % 2 ? 4 : 0,
          }}
        />
      ))}
    </div>
  );
}
