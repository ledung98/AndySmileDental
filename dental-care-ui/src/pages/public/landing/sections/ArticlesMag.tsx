// Bài viết dạng tạp chí: một bài lớn (ưu tiên bài nổi bật có ảnh) và bốn bài nhỏ. Chưa có bài thì ẩn cả mục.
import { Link } from "react-router-dom";
import type { Article } from "../../../../types/article";

const MINI_COUNT = 4;

export default function ArticlesMag({ articles }: { articles: Article[] }) {
  const withCover = articles.filter((a) => a.coverImageUrl);
  if (withCover.length === 0) return null;
  const lead = withCover.find((a) => a.featured) ?? withCover[0];
  const minis = withCover.filter((a) => a !== lead).slice(0, MINI_COUNT);

  return (
    <section className="block" id="kien-thuc" style={{ background: "var(--raised)" }} aria-labelledby="kien-thuc-title">
      <div className="wrap">
        <div className="shead">
          <div>
            <h2 id="kien-thuc-title">Đọc trước khi ngồi ghế khám</h2>
            <p>Bài viết do bác sĩ của phòng khám thẩm định.</p>
          </div>
          <Link className="link" to="/bai-viet">
            Xem tất cả bài viết <i className="ph-bold ph-arrow-right" aria-hidden />
          </Link>
        </div>
        <div className="mag">
          <Link className="lead-card" to={`/bai-viet/${lead.slug}`}>
            <img src={lead.coverImageUrl} alt={lead.coverImageAlt ?? ""} loading="lazy" />
            <div className="ov" />
            <div className="tx">
              {lead.category && <span className="cat">{lead.category.name}</span>}
              <h3>{lead.title}</h3>
              {lead.excerpt && <p>{lead.excerpt}</p>}
            </div>
          </Link>
          <ul className="minis">
            {minis.map((a) => (
              <li key={a.articleId} className="mini">
                <Link to={`/bai-viet/${a.slug}`}>
                  <img src={a.coverImageUrl} alt="" loading="lazy" />
                  <div>
                    {a.category && <span className="cat">{a.category.name}</span>}
                    <h3>{a.title}</h3>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
