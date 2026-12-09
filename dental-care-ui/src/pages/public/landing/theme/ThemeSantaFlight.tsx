// Ông già Noel cưỡi tuần lộc bay lướt ngang màn hình, khoảng 30 giây một lượt (chuyển động nằm trong CSS)
import { SANTA_SVG } from "./themeSvg";

export default function ThemeSantaFlight() {
  return <div className="fx-fly" aria-hidden="true" dangerouslySetInnerHTML={{ __html: SANTA_SVG }} />;
}
