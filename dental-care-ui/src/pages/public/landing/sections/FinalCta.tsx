// Lời mời cuối trang: chữ lớn, nút đặt lịch và nút gọi (chỉ hiện khi Admin đã cấu hình số điện thoại)
import { Link } from "react-router-dom";

export default function FinalCta({ phone }: { phone?: string | null }) {
  return (
    <section className="final" aria-labelledby="final-title">
      <img className="bigtooth" src="/pic/63f860e459c178bed398aff5_intro-img.png" alt="" aria-hidden />
      <div className="wrap">
        <h2 id="final-title">Hẹn bạn ở ghế khám.</h2>
        <div className="row">
          <Link className="btn btn-lg btn-light" to="/booking">Đặt lịch khám</Link>
          {phone && (
            <a className="btn btn-lg btn-outline-w" href={`tel:${phone.replace(/\s+/g, "")}`}>
              <i className="ph-bold ph-phone" aria-hidden />
              Gọi {phone}
            </a>
          )}
          <p>Nhận mã lịch hẹn ngay sau khi đặt.</p>
        </div>
      </div>
    </section>
  );
}
