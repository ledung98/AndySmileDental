/**
 * buildClinicPdf.ts
 *
 * Ve "Phieu kham & Hoa don" gop 1 trang (hoac nhieu trang tu dong khi noi dung dai)
 * hoan toan phia FE bang pdf-lib + fontkit (nhung font Roboto Unicode de ho tro dau tieng Viet).
 *
 * Layout tham khao mau phieu kham nha khoa thuc te:
 *   Header phong kham
 *   Tieu de "PHIEU KHAM BENH"
 *   Thong tin benh nhan (ho ten, ma BN, ngay sinh, SDT, dia chi)
 *   Bang chi tiet kham (lan, ngay, chan doan/trieu chung, thu thuat, bac si) - KHONG co gia tien
 *   Lich hen tai kham
 *   Bang hoa don (dich vu, don gia, SL, thanh tien) - rieng biet voi bang kham
 *   Tong chi phi / Tong cong
 *   Chu ky 3 ben: Khach hang - Ke toan - Bac si
 */

import { PDFDocument, rgb, PDFFont, PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { MedicalRecordResponse, RecordEntryResponse } from "../api/medicalRecordApi";
import type { InvoiceResponse } from "../api/invoiceApi";
import type { BookingDetailResponse } from "../api/doctorBookingApi";
import type { ServiceOrderResponse } from "../api/serviceOrderApi";

// CAC HANG SO BO CUC

const PAGE_W = 595;   // A4 portrait width  (pt)
const PAGE_H = 842;   // A4 portrait height (pt)
const MARGIN_X = 45;  // le trai/phai
const CONTENT_W = PAGE_W - MARGIN_X * 2;

// Mau sac
const COLOR_BLACK  = rgb(0.08, 0.08, 0.08);
const COLOR_GRAY   = rgb(0.45, 0.45, 0.45);
const COLOR_PRIMARY = rgb(0.02, 0.38, 0.58);
const COLOR_LIGHT  = rgb(0.72, 0.84, 0.89);
const COLOR_HEADER = rgb(0.89, 0.96, 0.98);
const COLOR_WHITE  = rgb(1, 1, 1);
const COLOR_ROW_ALT = rgb(0.97, 0.99, 1);

// Font size
const FS_CLINIC  = 9;
const FS_TITLE   = 15;
const FS_LABEL   = 9;
const FS_VALUE   = 9;
const FS_TABLE   = 8;
const FS_SIGN    = 8;

const LINE_H     = 13;
const TABLE_HEAD = 18;
const TABLE_ROW  = 20;

// LABEL TIENG VIET
const LABEL_TIEU_DE_PHIEU = "PHIẾU KHÁM BỆNH";
const LABEL_CHI_TIET_KHAM = "CHI TIẾT KHÁM";
const LABEL_LICH_HEN = "Lịch hẹn:";
const LABEL_BANG_HOA_DON = "BẢNG HÓA ĐƠN";
const LABEL_DICH_VU_CHI_DINH = "DỊCH VỤ CHỈ ĐỊNH";
const LABEL_KHACH_HANG = "KHÁCH HÀNG";
const LABEL_KE_TOAN = "KẾ TOÁN";
const LABEL_BAC_SY = "BÁC SỸ";
const LABEL_KY_GHI_RO = "(Ký và ghi rõ họ tên)";
const LABEL_LAN = "Lần";
const LABEL_TRIEU_CHUNG = "Triệu chứng/Chẩn đoán";
const LABEL_THU_THUAT = "Thủ thuật điều trị";
const LABEL_BAC_SY_COL = "Bác sỹ";
const LABEL_DICH_VU = "Dịch vụ / Mô tả";
const LABEL_DON_GIA = "Đơn giá";
const LABEL_SL = "SL";
const LABEL_THANH_TIEN = "Thành tiền";
const LABEL_TONG_CHI_PHI = "Tổng chi phí:";
const LABEL_TONG_KHUYEN_MAI = "Tổng khuyến mại:";
const LABEL_TONG_CONG = "TỔNG CỘNG:";
const LABEL_HO_VA_TEN = "Họ và tên";
const LABEL_NAM_SINH = "Năm sinh";
const LABEL_MA_BENH_NHAN = "Mã bệnh nhân";
const LABEL_GIOI_TINH = "Giới tính";
const LABEL_DIEN_THOAI = "Điện thoại";
const LABEL_CHAN_DOAN = "Chẩn đoán: ";
const LABEL_VI_TRI_RANG = "Vị trí răng (FDI): ";
const LABEL_NAM = "Nam";
const LABEL_NU = "Nữ";
const LABEL_KHAC = "Khác";
const LABEL_TAI_KHAM_NGAY = "- Tái khám ngày ";

// TIEN ICH

const fmtMoney = (n: number) => n.toLocaleString("vi-VN");

const wrapText = (text: string, maxChars: number): string[] => {
  if (!text) return [""];
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars) {
      if (current) lines.push(current.trim());
      current = w;
    } else {
      current = (current + " " + w).trim();
    }
  }
  if (current) lines.push(current.trim());
  return lines.length ? lines : [""];
};

const fmtDate = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

const serviceTypeLabel = (t: number) =>
  ["Khám đơn lẻ", "Niềng răng", "Implant", "Tư vấn"][t] ?? "";

const implantStageLabel = (s: number | null) =>
  s == null ? "" : ["Nhổ răng", "Đặt Implant", "Lành thương", "Phục hình mão"][s] ?? "";

const buildProcedure = (entry: RecordEntryResponse, serviceType: number): string => {
  if (serviceType === 0) {
    return [entry.procedureDetail, entry.procedureCode ? `(${entry.procedureCode})` : ""]
      .filter(Boolean).join(" ") || entry.treatmentNote || "";
  }
  if (serviceType === 1) {
    const parts: string[] = [];
    if (entry.bracketType)    parts.push(`Mắc cài: ${entry.bracketType}`);
    if (entry.archWireSize)   parts.push(`Dây cung: ${entry.archWireSize}`);
    if (entry.adjustmentNote) parts.push(entry.adjustmentNote);
    return parts.join(" - ") || entry.treatmentNote || "";
  }
  if (serviceType === 2) {
    const parts: string[] = [];
    if (entry.stage != null) parts.push(implantStageLabel(entry.stage));
    if (entry.implantBrand)  parts.push(entry.implantBrand);
    if (entry.implantSize)   parts.push(entry.implantSize);
    return parts.join(" - ") || entry.treatmentNote || "";
  }
  return entry.treatmentNote || "";
};

// Uoc luong do rong chuoi (xap xi)
function fontWidth(str: string, size: number): number {
  return str.length * size * 0.52;
}

// CONTEXT VE

/**
 * DrawContext: quan ly con tro Y va trang hien tai.
 * Moi section chi duoc dung ctx.y lam diem neo duy nhat,
 * khong tu tinh offset y rieng ben ngoai context nay.
 */
class DrawContext {
  doc: PDFDocument;
  page: PDFPage;
  y: number;
  fontReg: PDFFont;
  fontBold: PDFFont;

  constructor(doc: PDFDocument, page: PDFPage, fontReg: PDFFont, fontBold: PDFFont) {
    this.doc = doc;
    this.page = page;
    this.y = PAGE_H - 40;
    this.fontReg = fontReg;
    this.fontBold = fontBold;
  }

  // Kiem tra con du cho, neu khong sang trang moi
  ensureSpace(needed: number) {
    if (this.y - needed < 50) {
      this.page = this.doc.addPage([PAGE_W, PAGE_H]);
      this.y = PAGE_H - 40;
    }
  }

  // Ve text tai (x, ctx.y)
  text(
    str: string,
    x: number,
    opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb> } = {}
  ) {
    const { size = FS_VALUE, bold = false, color = COLOR_BLACK } = opts;
    this.page.drawText(str || "", {
      x,
      y: this.y,
      size,
      font: bold ? this.fontBold : this.fontReg,
      color,
    });
  }

  // Ve text tai toa do tuyet doi (x, y) — dung noi vien ngoai ctx.y
  textAt(str: string, x: number, y: number, opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb> } = {}) {
    const { size = FS_VALUE, bold = false, color = COLOR_BLACK } = opts;
    this.page.drawText(str || "", { x, y, size, font: bold ? this.fontBold : this.fontReg, color });
  }

  // Xuong n diem
  newline(h = LINE_H) {
    this.y -= h;
  }

  // Duong ke ngang tai ctx.y
  hline(x = MARGIN_X, w = CONTENT_W, thickness = 0.5, color = COLOR_LIGHT) {
    this.page.drawLine({
      start: { x, y: this.y },
      end:   { x: x + w, y: this.y },
      thickness,
      color,
    });
  }

  /**
   * Ve 1 dong bang tai vi tri Y tuyet doi (rowY la can tren cua dong).
   * Tat ca: nen, text, duong ke duoi deu tinh tu rowY nay — khong phu thuoc ctx.y.
   * Day la pattern chinh de tranh lech nen/text/vien.
   */
  drawTableRow(
    rowY: number,
    rowH: number,
    bgColor: ReturnType<typeof rgb>,
    cells: { text: string; x: number; w: number; align: "left" | "right" | "center"; bold?: boolean }[]
  ) {
    // 1. Ve nen
    this.page.drawRectangle({
      x: MARGIN_X,
      y: rowY - rowH,
      width: CONTENT_W,
      height: rowH,
      color: bgColor,
    });

    // 2. Ve text trong tung o — can giua theo chieu doc (rowY - rowH/2 - FS_TABLE/2 + 1)
    const textY = rowY - rowH / 2 - FS_TABLE / 2 + 1;
    for (const cell of cells) {
      let tx: number;
      if (cell.align === "right") {
        tx = cell.x + cell.w - 4 - fontWidth(cell.text, FS_TABLE);
      } else if (cell.align === "center") {
        tx = cell.x + cell.w / 2 - fontWidth(cell.text, FS_TABLE) / 2;
      } else {
        tx = cell.x + 4;
      }
      this.page.drawText(cell.text, {
        x: tx, y: textY,
        size: FS_TABLE,
        font: cell.bold ? this.fontBold : this.fontReg,
        color: COLOR_BLACK,
      });
    }

    // 3. Duong ke duoi dong
    this.page.drawLine({
      start: { x: MARGIN_X,              y: rowY - rowH },
      end:   { x: MARGIN_X + CONTENT_W,  y: rowY - rowH },
      thickness: 0.3,
      color: COLOR_LIGHT,
    });
  }

  /**
   * Ve dong bang co nhieu dong text (multi-line) trong 1 o.
   * Dung cho bang chi tiet kham — o chan doan / thu thuat co the xuong dong.
   */
  drawTableRowMultiLine(
    rowY: number,
    rowH: number,
    bgColor: ReturnType<typeof rgb>,
    cells: {
      lines: string[];
      x: number;
      w: number;
      align: "left" | "right" | "center";
      bold?: boolean;
    }[]
  ) {
    // 1. Ve nen
    this.page.drawRectangle({
      x: MARGIN_X,
      y: rowY - rowH,
      width: CONTENT_W,
      height: rowH,
      color: bgColor,
    });

    // 2. Ve tung dong text, can theo chieu doc tu tren xuong
    const lineSpacing = 9;
    for (const cell of cells) {
      const totalTextH = cell.lines.length * lineSpacing;
      // Bat dau tu dinh cua o, tru padding tren
      let lineY = rowY - (rowH - totalTextH) / 2 - lineSpacing + 2;
      for (const line of cell.lines) {
        let tx: number;
        if (cell.align === "right") {
          tx = cell.x + cell.w - 4 - fontWidth(line, FS_TABLE);
        } else if (cell.align === "center") {
          tx = cell.x + cell.w / 2 - fontWidth(line, FS_TABLE) / 2;
        } else {
          tx = cell.x + 4;
        }
        this.page.drawText(line, {
          x: tx, y: lineY,
          size: FS_TABLE,
          font: cell.bold ? this.fontBold : this.fontReg,
          color: COLOR_BLACK,
        });
        lineY -= lineSpacing;
      }
    }

    // 3. Duong ke duoi dong
    this.page.drawLine({
      start: { x: MARGIN_X,              y: rowY - rowH },
      end:   { x: MARGIN_X + CONTENT_W,  y: rowY - rowH },
      thickness: 0.3,
      color: COLOR_LIGHT,
    });
  }

  // Ve vien ngoai bang (hinh chu nhat rong, chi vien, khong co fill)
  drawTableBorder(topY: number, totalH: number) {
    this.page.drawRectangle({
      x: MARGIN_X,
      y: topY - totalH,
      width: CONTENT_W,
      height: totalH,
      borderColor: COLOR_LIGHT,
      borderWidth: 0.8,
      color: rgb(1, 1, 1),
      opacity: 0,
    });
  }

  // Ve duong ke doc (vien chia cot) — dung them cho bang hoa don
  drawColDivider(x: number, topY: number, bottomY: number) {
    this.page.drawLine({
      start: { x, y: topY },
      end:   { x, y: bottomY },
      thickness: 0.3,
      color: COLOR_LIGHT,
    });
  }
}

// HAM CHINH EXPORT

/**
 * Tao PDF gop phieu kham + hoa don theo layout mau nha khoa thuc te.
 * Tra ve Blob san sang de mo tab hoac tai ve.
 */
export async function buildClinicPdf(
  booking: BookingDetailResponse,
  record: MedicalRecordResponse,
  invoice: InvoiceResponse | null,
  serviceOrder: ServiceOrderResponse | null = null,
): Promise<Blob> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);

  // Nap font Roboto Unicode tu public/fonts — bat buoc de hien thi dau tieng Viet
  const fontBytes = await fetch("/fonts/Roboto-Regular.ttf").then((res) => res.arrayBuffer());
  const fontReg  = await doc.embedFont(fontBytes, { subset: true });
  const fontBold = fontReg; // Font hiện có chưa có file Bold riêng.

  const firstPage = doc.addPage([PAGE_W, PAGE_H]);
  const ctx = new DrawContext(doc, firstPage, fontReg, fontBold);

  // 1. HEADER PHONG KHAM
  drawHeader(ctx, booking);

  // 2. TIEU DE PHIEU
  ctx.newline(6);
  ctx.hline(MARGIN_X, CONTENT_W, 0.8, COLOR_LIGHT);
  ctx.newline(16);
  ctx.text(LABEL_TIEU_DE_PHIEU, PAGE_W / 2 - fontWidth(LABEL_TIEU_DE_PHIEU, FS_TITLE) / 2, { size: FS_TITLE, bold: true, color: COLOR_PRIMARY });
  ctx.newline(20);
  const subLabel = `(${serviceTypeLabel(record.serviceType)})`;
  ctx.text(subLabel, PAGE_W / 2 - fontWidth(subLabel, FS_LABEL) / 2, { size: FS_LABEL, color: COLOR_GRAY });
  ctx.newline(16);
  ctx.hline(MARGIN_X, CONTENT_W, 0.8, COLOR_LIGHT);
  ctx.newline(14);

  // 3. THONG TIN BENH NHAN
  drawPatientInfo(ctx, booking, record);

  // 4. BANG CHI TIET KHAM
  ctx.newline(10);
  ctx.text(LABEL_CHI_TIET_KHAM, MARGIN_X, { size: FS_LABEL, bold: true, color: COLOR_PRIMARY });
  ctx.newline(LINE_H + 4);
  if (record.entries.length > 0) {
    drawEntriesTable(ctx, record);
  } else {
    ctx.text("Chưa ghi nhận nội dung khám.", MARGIN_X + 4, { size: FS_LABEL, color: COLOR_GRAY });
    ctx.newline(LINE_H);
  }

  // 5. LICH HEN TAI KHAM
  const reDate = record.reExaminationDate
    ?? record.entries[record.entries.length - 1]?.reExaminationDate;
  if (reDate) {
    ctx.newline(10);
    ctx.text(LABEL_LICH_HEN, MARGIN_X, { size: FS_LABEL, bold: true });
    ctx.newline(LINE_H);
    ctx.text(`${LABEL_TAI_KHAM_NGAY}${fmtDate(reDate)}`, MARGIN_X + 8, { size: FS_LABEL });
    ctx.newline(LINE_H);
  }

  // 6. BANG HOA DON (chi ve neu co invoice — phieu kham thuan tuy khong co invoice)
  if (invoice) {
    ctx.newline(10);
    ctx.text(LABEL_BANG_HOA_DON, MARGIN_X, { size: FS_LABEL, bold: true, color: COLOR_PRIMARY });
    ctx.newline(LINE_H + 4);
    drawInvoiceTable(ctx, invoice);

    // 7. TONG KET TIEN
    ctx.newline(10);
    drawInvoiceSummary(ctx, invoice);
  } else if (serviceOrder && serviceOrder.items.length > 0) {
    ctx.newline(10);
    ctx.text(LABEL_DICH_VU_CHI_DINH, MARGIN_X, { size: FS_LABEL, bold: true, color: COLOR_PRIMARY });
    ctx.newline(LINE_H + 4);
    drawServiceOrderTable(ctx, serviceOrder);
  }

  // 8. CHU KY 3 BEN
  ctx.newline(20);
  drawSignatures(ctx, record.doctorName);

  const bytes = await doc.save();
  const pdfBytes = Uint8Array.from(bytes);
  return new Blob([pdfBytes.buffer], { type: "application/pdf" });
}

// Vẽ danh sách dịch vụ bác sĩ đã chỉ định khi chưa có hóa đơn chính thức.
function drawServiceOrderTable(ctx: DrawContext, serviceOrder: ServiceOrderResponse) {
  const cols = [
    { label: LABEL_DICH_VU, x: MARGIN_X, w: 255, align: "left" as const },
    { label: "Giá tham khảo", x: MARGIN_X + 255, w: 95, align: "right" as const },
    { label: LABEL_SL, x: MARGIN_X + 350, w: 40, align: "center" as const },
    { label: "Tạm tính", x: MARGIN_X + 390, w: 115, align: "right" as const },
  ];
  const totalH = TABLE_HEAD + TABLE_ROW * serviceOrder.items.length;
  ctx.ensureSpace(totalH + 10);
  const tableTopY = ctx.y;

  ctx.page.drawRectangle({
    x: MARGIN_X,
    y: tableTopY - TABLE_HEAD,
    width: CONTENT_W,
    height: TABLE_HEAD,
    color: COLOR_HEADER,
  });
  const headerTextY = tableTopY - TABLE_HEAD / 2 - (FS_TABLE - 1) / 2 + 1;
  cols.forEach((col) => {
    const tx = col.align === "right"
      ? col.x + col.w - 4 - fontWidth(col.label, FS_TABLE - 1)
      : col.align === "center"
        ? col.x + col.w / 2 - fontWidth(col.label, FS_TABLE - 1) / 2
        : col.x + 4;
    ctx.page.drawText(col.label, { x: tx, y: headerTextY, size: FS_TABLE - 1, font: ctx.fontBold, color: COLOR_PRIMARY });
  });

  let curY = tableTopY - TABLE_HEAD;
  serviceOrder.items.forEach((item, index) => {
    const name = item.serviceName ?? item.description ?? "";
    ctx.drawTableRow(curY, TABLE_ROW, index % 2 === 0 ? COLOR_ROW_ALT : COLOR_WHITE, [
      { text: name, x: cols[0].x, w: cols[0].w, align: "left" },
      { text: fmtMoney(item.estimatedPrice), x: cols[1].x, w: cols[1].w, align: "right" },
      { text: String(item.quantity), x: cols[2].x, w: cols[2].w, align: "center" },
      { text: fmtMoney(item.subtotal), x: cols[3].x, w: cols[3].w, align: "right", bold: true },
    ]);
    curY -= TABLE_ROW;
  });
  ctx.drawTableBorder(tableTopY, totalH);
  ctx.y = curY;
}

// SECTION FUNCTIONS

// Ve header phong kham: trai = thong tin PKH, phai = ma phieu + ngay
function drawHeader(ctx: DrawContext, booking: BookingDetailResponse) {
  const topY = ctx.y;

  ctx.text("NHA KHOA ANDY SMILE DENTAL", MARGIN_X, { size: FS_CLINIC, bold: true, color: COLOR_PRIMARY });
  ctx.newline(LINE_H);
  ctx.text("Địa chỉ: 123 Nguyễn Văn Linh, Q.7, TP.HCM", MARGIN_X, { size: FS_CLINIC, color: COLOR_GRAY });
  ctx.newline(LINE_H);
  ctx.text("Điện thoại: 0901 234 567", MARGIN_X, { size: FS_CLINIC, color: COLOR_GRAY });
  ctx.newline(LINE_H);
  ctx.text("Email: andysmile@dental.vn   Website: andysmiledental.vn", MARGIN_X, { size: FS_CLINIC, color: COLOR_GRAY });

  // Goc phai: ngay + ma phieu — dung toa do tuyet doi, neo vao topY cua header
  const now = new Date();
  const dateStr = `Ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}`;
  const rightX = PAGE_W - MARGIN_X - 145;

  ctx.textAt(dateStr, rightX, topY, { size: FS_CLINIC, color: COLOR_GRAY });
  ctx.textAt(`ID: ${booking.bookingCode}`, rightX, topY - LINE_H, { size: FS_CLINIC, bold: true });

  ctx.newline(4);
}

// Ve thong tin benh nhan 2 cot
function drawPatientInfo(ctx: DrawContext, booking: BookingDetailResponse, record: MedicalRecordResponse) {
  const leftX  = MARGIN_X;
  const rightX = PAGE_W / 2 + 10;

  // Ham ve 1 cap label + value tai vi tri x
  const infoRow = (label: string, value: string, x: number) => {
    ctx.text(`${label}: `, x, { size: FS_LABEL, bold: true });
    ctx.text(value || "", x + fontWidth(`${label}: `, FS_LABEL) + 1, { size: FS_VALUE });
  };

  infoRow(LABEL_HO_VA_TEN, booking.patientName, leftX);
  infoRow(LABEL_NAM_SINH, fmtDate(booking.dateOfBirth ?? null), rightX);
  ctx.newline(LINE_H);

  infoRow(LABEL_MA_BENH_NHAN, booking.patientCode, leftX);
  const gender = booking.patientGender === 0 ? LABEL_NAM : booking.patientGender === 1 ? LABEL_NU : LABEL_KHAC;
  infoRow(LABEL_GIOI_TINH, gender, rightX);
  ctx.newline(LINE_H);

  infoRow(LABEL_DIEN_THOAI, booking.patientPhone ?? "", leftX);
  ctx.newline(LINE_H);

  if (record.initialDiagnosis) {
    ctx.text(LABEL_CHAN_DOAN, leftX, { size: FS_LABEL, bold: true });
    ctx.text(record.initialDiagnosis, leftX + fontWidth(LABEL_CHAN_DOAN, FS_LABEL) + 1, { size: FS_VALUE });
    ctx.newline(LINE_H);
  }

  if (record.toothPosition) {
    ctx.text(LABEL_VI_TRI_RANG, leftX, { size: FS_LABEL, bold: true });
    ctx.text(record.toothPosition, leftX + fontWidth(LABEL_VI_TRI_RANG, FS_LABEL) + 1, { size: FS_VALUE });
    ctx.newline(LINE_H);
  }
}

/**
 * Ve bang chi tiet kham.
 * Pattern: moi dong dung drawTableRowMultiLine() voi rowY tuyet doi,
 * ctx.y chi dung de theo doi vi tri hien tai sau khi ve xong toan bo bang.
 */
function drawEntriesTable(ctx: DrawContext, record: MedicalRecordResponse) {
  // Dinh nghia cot: [label, x, width]
  const cols = [
    { label: LABEL_LAN,         x: MARGIN_X,       w: 50  },
    { label: LABEL_TRIEU_CHUNG, x: MARGIN_X + 50,  w: 165 },
    { label: LABEL_THU_THUAT,   x: MARGIN_X + 215, w: 165 },
    { label: LABEL_BAC_SY_COL,  x: MARGIN_X + 380, w: 125 },
  ];

  // Tinh chieu cao tung dong truoc de biet tong chieu cao bang
  const rowHeights = record.entries.map((entry) => {
    const diagLines = wrapText(
      [entry.chiefComplaint, entry.examinationNote].filter(Boolean).join(" / ") || "-",
      28
    );
    const procLines = wrapText(buildProcedure(entry, record.serviceType) || "-", 28);
    const maxLines  = Math.max(diagLines.length, procLines.length, 1);
    return Math.max(TABLE_ROW, maxLines * 9 + 10);
  });

  const totalH = TABLE_HEAD + rowHeights.reduce((a, b) => a + b, 0);
  ctx.ensureSpace(totalH + 10);

  const tableTopY = ctx.y; // can tren cua bang (truoc khi ve header)

  // --- Ve header ---
  ctx.drawTableRow(tableTopY, TABLE_HEAD, COLOR_HEADER,
    cols.map((col) => ({ text: col.label, x: col.x, w: col.w, align: "left" as const, bold: true }))
  );
  // Doi mau text header thanh trang (drawTableRow dung COLOR_BLACK mac dinh, phai ve de)
  // -> ve lai text trang len tren nen toi
  const headerTextY = tableTopY - TABLE_HEAD / 2 - (FS_TABLE - 1) / 2 + 1;
  for (const col of cols) {
    ctx.page.drawText(col.label, {
      x: col.x + 4, y: headerTextY,
      size: FS_TABLE - 1, font: ctx.fontBold, color: COLOR_PRIMARY,
    });
  }

  let curY = tableTopY - TABLE_HEAD;

  // --- Ve tung dong du lieu ---
  record.entries.forEach((entry, idx) => {
    const rowH = rowHeights[idx];
    const rowY = curY; // can TREN cua dong nay

    const diagLines = wrapText(
      [entry.chiefComplaint, entry.examinationNote].filter(Boolean).join(" / ") || "-",
      28
    );
    const procLines = wrapText(buildProcedure(entry, record.serviceType) || "-", 28);

    const bg = idx % 2 === 0 ? COLOR_ROW_ALT : COLOR_WHITE;

    ctx.drawTableRowMultiLine(rowY, rowH, bg, [
      { lines: [`${entry.entryOrder}`, fmtDate(entry.visitDate)], x: cols[0].x, w: cols[0].w, align: "left" },
      { lines: diagLines,   x: cols[1].x, w: cols[1].w, align: "left" },
      { lines: procLines,   x: cols[2].x, w: cols[2].w, align: "left" },
      { lines: [record.doctorName], x: cols[3].x, w: cols[3].w, align: "left" },
    ]);

    curY -= rowH;
  });

  // --- Vien ngoai bang ---
  ctx.drawTableBorder(tableTopY, totalH);

  // Cap nhat ctx.y xuong cuoi bang
  ctx.y = curY;
}

/**
 * Ve bang hoa don.
 * Pattern: tat ca (nen, text, vien doc, vien ngang) deu neo vao rowY tuyet doi.
 */
function drawInvoiceTable(ctx: DrawContext, invoice: InvoiceResponse /* khong bao gio null, da guard o buildClinicPdf */) {
  const cols = [
    { label: LABEL_DICH_VU,    x: MARGIN_X,       w: 255, align: "left"   as const },
    { label: LABEL_DON_GIA,    x: MARGIN_X + 255, w: 95,  align: "right"  as const },
    { label: LABEL_SL,         x: MARGIN_X + 350, w: 40,  align: "center" as const },
    { label: LABEL_THANH_TIEN, x: MARGIN_X + 390, w: 115, align: "right"  as const },
  ];

  const totalH = TABLE_HEAD + TABLE_ROW * invoice.items.length;
  ctx.ensureSpace(totalH + 10);

  const tableTopY = ctx.y;

  // --- Ve header ---
  // Ve nen header
  ctx.page.drawRectangle({
    x: MARGIN_X, y: tableTopY - TABLE_HEAD,
    width: CONTENT_W, height: TABLE_HEAD,
    color: COLOR_HEADER,
  });
  // Ve text header trang
  const headerTextY = tableTopY - TABLE_HEAD / 2 - (FS_TABLE - 1) / 2 + 1;
  for (const col of cols) {
    let tx: number;
    if (col.align === "right") {
      tx = col.x + col.w - 4 - fontWidth(col.label, FS_TABLE - 1);
    } else if (col.align === "center") {
      tx = col.x + col.w / 2 - fontWidth(col.label, FS_TABLE - 1) / 2;
    } else {
      tx = col.x + 4;
    }
    ctx.page.drawText(col.label, {
      x: tx, y: headerTextY,
      size: FS_TABLE - 1, font: ctx.fontBold, color: COLOR_PRIMARY,
    });
  }
  // Duong ke duoi header
  ctx.page.drawLine({
    start: { x: MARGIN_X, y: tableTopY - TABLE_HEAD },
    end:   { x: MARGIN_X + CONTENT_W, y: tableTopY - TABLE_HEAD },
    thickness: 0.5, color: COLOR_LIGHT,
  });

  let curY = tableTopY - TABLE_HEAD;

  // --- Ve tung dong du lieu ---
  invoice.items.forEach((item, idx) => {
    const rowY = curY;
    const bg   = idx % 2 === 0 ? COLOR_ROW_ALT : COLOR_WHITE;
    const name = item.serviceName ?? item.description ?? "";

    ctx.drawTableRow(rowY, TABLE_ROW, bg, [
      { text: name,                       x: cols[0].x, w: cols[0].w, align: "left"   },
      { text: fmtMoney(item.unitPrice),   x: cols[1].x, w: cols[1].w, align: "right"  },
      { text: String(item.quantity),      x: cols[2].x, w: cols[2].w, align: "center" },
      { text: fmtMoney(item.subtotal),    x: cols[3].x, w: cols[3].w, align: "right", bold: true },
    ]);

    curY -= TABLE_ROW;
  });

  // --- Vien doc chia cot ---
  const tableBottomY = curY;
  // Ve duong ke doc tai vi tri chia cot (tru header ra vi header da co mau nen kín)
  [cols[1].x, cols[2].x, cols[3].x].forEach((colX) => {
    ctx.drawColDivider(colX, tableTopY - TABLE_HEAD, tableBottomY);
  });

  // --- Vien ngoai bang ---
  ctx.drawTableBorder(tableTopY, totalH);

  ctx.y = curY;
}

// Ve phan tong ket tien - can phai
function drawInvoiceSummary(ctx: DrawContext, invoice: InvoiceResponse) {
  ctx.ensureSpace(60);

  const labelX = PAGE_W - MARGIN_X - 200;
  const valueX = PAGE_W - MARGIN_X - 4;

  const rows: { label: string; value: string; bold?: boolean }[] = [
    { label: LABEL_TONG_CHI_PHI,    value: `${fmtMoney(invoice.totalAmount)} đ` },
    { label: LABEL_TONG_KHUYEN_MAI, value: `${fmtMoney(invoice.discountAmount)} đ` },
    { label: LABEL_TONG_CONG,       value: `${fmtMoney(invoice.finalAmount)} đ`, bold: true },
  ];

  rows.forEach(({ label, value, bold }) => {
    ctx.text(label, labelX, { size: FS_LABEL, bold });
    // Can phai theo valueX
    ctx.textAt(value, valueX - fontWidth(value, FS_LABEL), ctx.y, { size: FS_LABEL, bold });
    ctx.newline(LINE_H + 2);
  });
}

// TIEN ICH DUNG CHUNG — Mo PDF trong tab moi (khong tai ve)

/**
 * Mo 1 Blob PDF trong tab moi, dung chung cho Doctor / Patient / Admin / Le tan.
 * Goi buildClinicPdf() lay Blob roi truyen vao day.
 */
export function openPdfInNewTab(blob: Blob) {
  const url = window.URL.createObjectURL(blob);
  window.open(url, "_blank");
  // Revoke sau 60s de tranh memory leak — tab da mo duoc nhu binh thuong
  setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
}

/**
 * Tai PDF ve may nguoi dung.
 */
export function downloadPdfBlob(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

// Ve 3 o chu ky: Khach hang - Ke toan - Bac sy
function drawSignatures(ctx: DrawContext, doctorName: string) {
  ctx.ensureSpace(60);
  ctx.hline(MARGIN_X, CONTENT_W, 0.5, COLOR_LIGHT);
  ctx.newline(14);

  const positions = [
    { label: LABEL_KHACH_HANG, sub: LABEL_KY_GHI_RO,     centerX: MARGIN_X + 65 },
    { label: LABEL_KE_TOAN,    sub: LABEL_KY_GHI_RO,     centerX: PAGE_W / 2 },
    { label: LABEL_BAC_SY,     sub: `(${doctorName})`,   centerX: PAGE_W - MARGIN_X - 65 },
  ];

  positions.forEach(({ label, sub, centerX }) => {
    const lx = centerX - fontWidth(label, FS_SIGN) / 2;
    const sx = centerX - fontWidth(sub, FS_SIGN - 1) / 2;
    ctx.text(label, lx, { size: FS_SIGN, bold: true, color: COLOR_PRIMARY });
    ctx.textAt(sub, sx, ctx.y - LINE_H, { size: FS_SIGN - 1, color: COLOR_GRAY });
  });
}
