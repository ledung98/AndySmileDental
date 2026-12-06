// Ba ưu đãi dạng vé có lỗ khuyết và đường xé; nội dung giữ nguyên OFFERS
import { Link } from "react-router-dom";
import { OFFERS, OFFER_STUBS } from "../constants";

export default function OfferTickets() {
  return (
    <section className="block offers" id="uu-dai" aria-labelledby="uu-dai-title">
      <div className="wrap">
        <div className="shead">
          <div>
            <h2 id="uu-dai-title">Ba tấm vé cho lần đầu đến</h2>
            <p>Ưu đãi đang áp dụng tại phòng khám.</p>
          </div>
          <Link className="link" to="/chuyen-muc/khuyen-mai" style={{ color: "var(--coral)" }}>
            Xem chương trình khuyến mãi <i className="ph-bold ph-arrow-right" aria-hidden />
          </Link>
        </div>
        <div className="tickets">
          {OFFERS.map((o, i) => (
            <article key={o.title} className="ticket">
              <div className="stub">
                <i className={`ph-bold ${o.icon}`} aria-hidden />
                <div className="val">
                  {OFFER_STUBS[i]?.value}
                  <small>{OFFER_STUBS[i]?.note}</small>
                </div>
              </div>
              <div className="tbody">
                <h3>{o.title}</h3>
                <p>{o.desc}</p>
              </div>
              {i === OFFERS.length - 1 && (
                <span className="stamp" aria-hidden>
                  ĐANG
                  <br />
                  ÁP DỤNG
                </span>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
