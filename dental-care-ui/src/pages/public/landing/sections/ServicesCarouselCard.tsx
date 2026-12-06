// ServicesCarouselCard.tsx — Card đơn lẻ trong carousel dịch vụ
// Tách ra khỏi ServicesSection để giữ logic carousel sạch
// Hiệu ứng nút hover trượt dùng CSS class, không dùng onMouseEnter/Leave inline

import { useNavigate } from "react-router-dom";

export interface ServiceCardData {
  id: string;
  num: string;
  title: string;
  desc: string;
  image: string;
  // overlay: gradient màu đặt 50/50 trên ảnh, opacity thấp để ảnh nổi bật phía dưới
  overlay: string;
}

interface ServicesCarouselCardProps {
  item: ServiceCardData;
  isActive: boolean;
  cardWidth: number;
  // hasMoved: ref từ carousel cha — tránh navigate khi user đang kéo
  hasMoved: React.RefObject<boolean>;
}

export default function ServicesCarouselCard({
  item,
  isActive,
  cardWidth,
  hasMoved,
}: ServicesCarouselCardProps) {
  const navigate = useNavigate();

  return (
    <>
      {/* CSS cho hiệu ứng nút trượt — scoped vào class .svc-btn để không ảnh hưởng global */}
      <style>{`
        .svc-btn {
          position: relative;
          overflow: hidden;
          display: inline-flex;
          align-items: center;
          gap: 12px;
          margin-top: 28px;
          padding: 8px 8px 8px 28px;
          max-width: 200px;
          background-color: rgba(255,255,255,0.18);
          color: #fff;
          font-size: 14px;
          font-weight: 400;
          border-radius: 56px;
          border: 1px solid rgba(255,255,255,0.35);
          cursor: pointer;
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          transition: border-color 0.3s ease, color 0.3s ease;
        }

        /* Lớp fill trượt từ trái sang phải khi hover */
        .svc-btn::before {
          content: "";
          position: absolute;
          inset: 0;
          background: rgba(255,255,255,0.92);
          border-radius: inherit;
          transform: translateX(-100%);
          transition: transform 0.32s cubic-bezier(0.4, 0, 0.2, 1);
          z-index: 0;
        }
        .svc-btn:hover::before {
          transform: translateX(0);
        }

        /* Text và icon nằm trên lớp fill */
        .svc-btn-label {
          position: relative;
          z-index: 1;
          transition: color 0.2s ease;
        }
        .svc-btn:hover .svc-btn-label {
          color: #1e3a8a;
        }

        .svc-btn-icon {
          position: relative;
          z-index: 1;
          flex-shrink: 0;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background-color: rgba(255,255,255,0.25);
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          transition: background-color 0.2s ease, color 0.2s ease;
        }
        .svc-btn:hover .svc-btn-icon {
          background-color: #1d4ed8;
          color: #fff;
        }
      `}</style>

      <div
        style={{
          flexShrink: 0,
          width: `${cardWidth}px`,
          height: "460px",
          borderRadius: "32px",
          // 50/50: gradient phủ nửa trên, ảnh nổi rõ nửa dưới
          // opacity gradient ~0.55 để texture ảnh vẫn thấy qua
          // Lớp tối ở nửa trên (nơi đặt chữ) để chữ trắng đạt tương phản, nửa dưới vẫn thấy rõ ảnh
          backgroundImage: `linear-gradient(to bottom, rgba(15,23,42,0.6) 0%, rgba(15,23,42,0.35) 45%, rgba(15,23,42,0) 72%), ${item.overlay}, url(${item.image})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          padding: "40px 36px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          transform: isActive ? "scale(1.02)" : "scale(1)",
          transition: "transform 0.35s ease, box-shadow 0.35s ease, opacity 0.35s ease",
          boxShadow: isActive
            ? "0 20px 60px rgba(64,122,245,0.25)"
            : "0 4px 20px rgba(0,0,0,0.12)",
          opacity: isActive ? 1 : 0.72,
        }}
      >
        <div style={{ color: "rgba(234,243,250,0.55)", marginBottom: "15px", fontSize: "18px" }}>
          {item.num}
        </div>

        <h3 style={{
          color: "#fff",
          fontSize: "24px",
          fontWeight: 600,
          lineHeight: "120%",
          marginTop: 0,
          marginBottom: "16px",
          textShadow: "0 1px 4px rgba(0,0,0,0.3)",
        }}>
          {item.title}
        </h3>

        <p style={{
          color: "rgba(255,255,255,0.88)",
          fontSize: "15px",
          lineHeight: "160%",
          marginBottom: "auto",
          textShadow: "0 1px 3px rgba(0,0,0,0.25)",
        }}>
          {item.desc}
        </p>

        {/* Nút với hiệu ứng trượt — click navigate /booking nếu không phải kéo */}
        <button
          className="svc-btn"
          onClick={() => {
            if (!hasMoved.current) {
              navigate("/booking");
            }
          }}
        >
          <span className="svc-btn-label">Đặt lịch tư vấn</span>
          <span className="svc-btn-icon">
            <i className="ph-bold ph-arrow-right" />
          </span>
        </button>
      </div>
    </>
  );
}
