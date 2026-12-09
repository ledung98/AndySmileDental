// Dải thông báo mỏng trên cùng trang chủ, chỉ hiện khi có theme lễ hội
import type { LandingThemeName } from "../../../../types/landingTheme";

const MESSAGES: Record<Exclude<LandingThemeName, "default">, { icon: string; bold: string; rest: string }> = {
  christmas: { icon: "🎄", bold: "Giáng sinh an lành", rest: "Chúc bạn một mùa lễ hội ấm áp. AndySmile nhận đặt lịch khám online mọi lúc." },
  tet: { icon: "🌸", bold: "Chúc mừng năm mới 2027", rest: "AndySmile nhận lịch khám trước và sau Tết, đặt sớm để chọn giờ đẹp." },
};

export default function ThemeBanner({ theme }: { theme: LandingThemeName }) {
  if (theme === "default") return null;
  const m = MESSAGES[theme];
  return (
    <div className="fx-banner" role="status">
      <div className="fx-banner-in">
        <span aria-hidden="true">{m.icon}</span> <b>{m.bold}</b> · {m.rest}
      </div>
    </div>
  );
}
