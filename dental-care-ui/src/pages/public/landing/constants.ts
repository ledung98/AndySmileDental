// ── Hằng số dữ liệu tĩnh cho Landing Page ──
// Tách riêng để LandingPage.tsx và các section không import lẫn nhau

// Mỗi tab khoa ở trang chủ hiện tối đa một hàng 3 thẻ, xem đủ ở /doctors
export const MAX_DOCTORS_PER_TAB = 3;
export const MAX_SERVICES_PER_TAB = 6;
export const AUTO_SLIDE_INTERVAL = 5000;
export const SLOGAN_INTERVAL = 4000;

export const DOCTOR_AVATAR_BG = ["bg-dental-100", "bg-teal-100", "bg-amber-100"];
export const DOCTOR_AVATAR_TEXT = ["text-dental-700", "text-teal-700", "text-amber-700"];

export const SERVICE_TYPE_BADGE_CLASS: Record<number, string> = {
  0: "badge-success",
  1: "badge-warning",
  2: "badge-info",
  3: "badge-neutral",
};

export const SERVICE_TYPE_ICON: Record<number, string> = {
  0: "ph-duotone ph-tooth",
  1: "ph-duotone ph-align-center-horizontal",
  2: "ph-duotone ph-anchor",
  3: "ph-duotone ph-stethoscope",
};

export const SERVICE_TYPE_TAB_ACCENT: Record<number, string> = {
  0: "border-dental-500 text-dental-700",
  1: "border-amber-500 text-amber-700",
  2: "border-teal-500 text-teal-700",
  3: "border-neutral-500 text-neutral-700",
};

export const SERVICE_TYPE_PRICE_COLOR: Record<number, string> = {
  0: "text-dental-600",
  1: "text-amber-600",
  2: "text-teal-600",
  3: "text-neutral-600",
};

export const HERO_SLOGANS = [
  { line1: "Chăm sóc", line2: "nụ cười của bạn." },
  { line1: "Tin tưởng từ", line2: "bước đầu tiên." },
  { line1: "Chuyên môn cao.", line2: "Tâm huyết trọn vẹn." },
];

export const WHY_US_ITEMS = [
  {
    num: "01",
    img: "https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=800&q=80",
    title: "Bác sĩ chuyên môn cao",
    desc: "Tốt nghiệp chuyên khoa Răng Hàm Mặt, có chứng chỉ hành nghề và được đào tạo nâng cao thường xuyên. Mỗi ca điều trị đều có bác sĩ phụ trách từ đầu đến cuối phác đồ.",
  },
  {
    num: "02",
    img: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=800&q=80",
    title: "Cơ sở vật chất hiện đại",
    desc: "Đạt chuẩn vô trùng, trang bị máy chụp phim kỹ thuật số, ghế nha khoa nhập khẩu và công nghệ siêu âm Piezotome không đau.",
  },
  {
    num: "03",
    img: "https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=800&q=80",
    title: "Quy trình minh bạch",
    desc: "Lịch khám, phác đồ và chi phí được quản lý trên hệ thống. Bệnh nhân theo dõi tiến trình, nhận nhắc lịch và xem lại hồ sơ bất cứ lúc nào.",
  },
];

export const COMMITMENTS = [
  {
    icon: "ph-shield-check",
    title: "Cam kết minh bạch chi phí",
    desc: "Báo giá rõ ràng trước khi điều trị, không phát sinh chi phí ẩn trong suốt quá trình khám và chữa.",
  },
  {
    icon: "ph-certificate",
    title: "Đội ngũ bác sĩ có chứng chỉ hành nghề",
    desc: "100% bác sĩ điều trị trực tiếp đều có bằng cấp chuyên môn và được cập nhật kỹ thuật mới thường xuyên.",
  },
  {
    icon: "ph-clock-countdown",
    title: "Đặt lịch nhanh, chủ động thời gian",
    desc: "Đặt lịch khám online chỉ trong vài bước, xem trực tiếp lịch trống của từng bác sĩ theo ngày.",
  },
  {
    icon: "ph-wrench",
    title: "Bảo hành dịch vụ điều trị",
    desc: "Các dịch vụ niềng răng, trồng Implant được theo dõi và tái khám định kỳ trong suốt phác đồ.",
  },
];

export const OFFERS = [
  {
    icon: "ph-gift",
    title: "Miễn phí tư vấn & chụp phim lần đầu",
    desc: "Áp dụng cho khách hàng đặt lịch khám tổng quát lần đầu tiên tại phòng khám.",
  },
  {
    icon: "ph-percent",
    title: "Ưu đãi trả góp 0% cho niềng răng & Implant",
    desc: "Hỗ trợ chia nhỏ chi phí theo từng giai đoạn điều trị, không phát sinh lãi suất.",
  },
  {
    icon: "ph-calendar-check",
    title: "Tái khám định kỳ không thu phí khám",
    desc: "Chỉ tính chi phí vật tư phát sinh (nếu có) trong các lần tái khám theo phác đồ đã lập.",
  },
];

// Hàm tiện ích format tiền VND — dùng chung trong các section
export const formatCurrency = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

// ── WhyUs Brand Story — data tĩnh và kiểu dữ liệu ──
export const MUSIC_FADE_STEPS = 25;

export const STORY_TIMINGS = {
  OPENING_IN: 1200,
  OPENING_HOLD: 3800,
  OPENING_OUT: 1000,
  CHAPTER_IN: 1000,
  CHAPTER_HOLD: 3800,
  CHAPTER_OUT: 1000,
  OUTRO_IN: 1200,
  OUTRO_HOLD: 3500,
  OUTRO_OUT: 1000,
};

export type StoryScene = "hero" | "opening" | "chapters" | "outro" | "ending";

export interface StoryChapter {
  id: number;
  subtitle: string;
  title: string;
  description: string;
  image: string;
  motionClass: string; // Ken Burns Camera Motion class
  isCounter?: boolean; // Chapter 4 dùng bộ đếm số
}

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 1,
    subtitle: "CHAPTER 01 / CON NGƯỜI",
    title: "Một đội ngũ không chỉ điều trị.\nMà còn lắng nghe.",
    description:
      "Đằng sau mỗi thủ thuật là sự thấu hiểu tâm lý. Chúng tôi dành thời gian lắng nghe từng nỗi sợ nhỏ nhất của bạn trước khi bắt đầu.",
    image:
      "https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=1920&q=85",
    motionClass: "scale-110 translate-x-3 translate-y-2",
  },
  {
    id: 2,
    subtitle: "CHAPTER 02 / CÔNG NGHỆ",
    title: "Một nụ cười đẹp bắt đầu\ntừ sự chính xác tuyệt đối.",
    description:
      "Sự kết hợp giữa công nghệ chẩn đoán 3D hiện đại và sự chỉn chu thủ công, đảm bảo mọi can thiệp đều nhẹ nhàng và chuẩn xác.",
    image:
      "https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?auto=format&fit=crop&w=1920&q=85",
    motionClass: "scale-105 -translate-y-4",
  },
  {
    id: 3,
    subtitle: "CHAPTER 03 / TRẢI NGHIỆM",
    title: "Điều chúng tôi muốn giữ lại\nkhông phải là một ca điều trị.",
    description:
      "Mà là sự an tâm tuyệt đối và nụ cười rạng rỡ, tự tin khi bạn bước ra khỏi phòng khám.",
    image:
      "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1920&q=85",
    motionClass: "scale-115 -translate-x-4",
  },
  {
    id: 4,
    subtitle: "CHAPTER 04 / NIỀM TIN",
    title: "Hơn 1.200 nụ cười.\nĐó không chỉ là một con số.",
    description:
      "Đó là 1.200 hành trình thay đổi bản thân, mở ra những cơ hội mới và sống tự tin hơn mỗi ngày.",
    image:
      "https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=1920&q=85",
    motionClass: "scale-110 translate-y-2",
    isCounter: true,
  },
  {
    id: 5,
    subtitle: "CHAPTER 05 / CAM KẾT",
    title: "AndySmile luôn đồng hành\ncùng nụ cười của bạn.",
    description:
      "Chúng tôi ở đây không chỉ để chăm sóc răng miệng, mà để gìn giữ sự tự tin trọn vẹn trong suốt hành trình cuộc sống.",
    image:
      "https://images.unsplash.com/photo-1606811841689-23dfddce3e95?auto=format&fit=crop&w=1920&q=85",
    motionClass: "scale-105 translate-x-2 -translate-y-2",
  },
];

// ── Trang chủ v3 ──
// Tên khoa rút gọn cho chip lọc; khoa mới chưa có trong bảng thì giữ nguyên tên đầy đủ
const DEPARTMENT_SHORT: Record<string, string> = {
  "Nha khoa Tổng quát": "Tổng quát",
  "Nha khoa Trẻ em": "Trẻ em",
  "Nha khoa Thẩm mỹ": "Thẩm mỹ",
  "Implant - Phục hình răng": "Implant",
  "Chỉnh hình răng - Niềng răng": "Niềng răng",
  "Nha chu - Phẫu thuật miệng": "Nha chu, tiểu phẫu",
};
export const departmentShort = (name: string) => DEPARTMENT_SHORT[name] ?? name;

// Tên nhóm ở bảng giá trang chủ theo serviceType, khác nhãn quản trị cho dễ hiểu với bệnh nhân
export const PRICE_GROUP_LABELS: Record<number, string> = {
  0: "Tổng quát và thẩm mỹ",
  1: "Niềng răng",
  2: "Implant",
  3: "Tư vấn",
};

// Phần cuống vé của ba ưu đãi, theo đúng thứ tự OFFERS
export const OFFER_STUBS = [
  { value: "0đ", note: "tư vấn và chụp phim" },
  { value: "0%", note: "lãi suất trả góp" },
  { value: "0đ", note: "phí khám khi tái khám" },
];

// Bốn chặng của một lần đến khám, theo đúng luồng đặt lịch và check-in của hệ thống
export const JOURNEY_STEPS = [
  { title: "Đặt lịch online", desc: "Chọn dịch vụ, bác sĩ và giờ còn trống. Không cần trả tiền trước." },
  { title: "Nhận mã lịch hẹn", desc: "Mã hiện ngay sau khi đặt, lưu trong tài khoản của bạn." },
  { title: "Check-in tại quầy", desc: "Đọc mã cho lễ tân, bạn vào hàng chờ của đúng bác sĩ đã chọn." },
  { title: "Khám và thanh toán", desc: "Trả tiền mặt, chuyển khoản hoặc VNPay sau khi khám." },
];
