package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.entity.Patient;
import com.andysmiledental.api.entity.Prescription;
import com.andysmiledental.api.entity.PrescriptionItem;
import com.andysmiledental.api.repository.SystemConfigRepository;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Component
@RequiredArgsConstructor
public class PrescriptionPdfBuilder {
    private final SystemConfigRepository systemConfigRepository;

    // Sinh tờ đơn A5 bằng font Unicode nhúng để in đúng tiếng Việt.
    public byte[] build(Prescription prescription) {
        try (ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            BaseFont base = loadFont();
            Font normal = new Font(base, 9);
            Font small = new Font(base, 8);
            Font bold = new Font(base, 10, Font.BOLD);
            Font title = new Font(base, 15, Font.BOLD);
            Document document = new Document(PageSize.A5, 25, 25, 28, 25);
            PdfWriter.getInstance(document, bytes);
            document.open();
            addHeader(document, prescription, bold, small, title);
            addPatient(document, prescription, normal, bold);
            addItems(document, prescription, normal, bold);
            addFooter(document, prescription, normal, bold);
            document.close();
            return bytes.toByteArray();
        } catch (IOException | DocumentException exception) {
            throw new IllegalStateException("Không thể tạo PDF đơn thuốc", exception);
        }
    }

    // Nạp đúng font Roboto có sẵn trong ứng dụng.
    private BaseFont loadFont() throws IOException, DocumentException {
        try (InputStream input = new ClassPathResource("fonts/Roboto-Regular.ttf").getInputStream()) {
            return BaseFont.createFont("Roboto-Regular.ttf", BaseFont.IDENTITY_H, BaseFont.EMBEDDED,
                    true, input.readAllBytes(), null);
        }
    }

    // Đặt thông tin phòng khám bên trái, số đơn và mã bệnh nhân bên phải.
    private void addHeader(Document document, Prescription prescription, Font bold, Font small, Font title)
            throws DocumentException {
        PdfPTable table = new PdfPTable(new float[]{3, 2});
        table.setWidthPercentage(100);
        String address = config("clinic_address");
        String phone = config("clinic_phone");
        String left = "PHÒNG KHÁM NHA KHOA ANDYSMILE"
                + (address.isBlank() ? "" : "\nĐịa chỉ: " + address)
                + (phone.isBlank() ? "" : "\nĐiện thoại: " + phone);
        table.addCell(cell(left, bold, Element.ALIGN_LEFT));
        Patient patient = prescription.getPatientProfile().getPatient();
        table.addCell(cell("Số: " + prescription.getBooking().getBookingCode()
                + "\nMã BN: " + patient.getPatientCode(), small, Element.ALIGN_RIGHT));
        document.add(table);
        Paragraph heading = new Paragraph("ĐƠN THUỐC", title);
        heading.setAlignment(Element.ALIGN_CENTER);
        heading.setSpacingBefore(12);
        heading.setSpacingAfter(12);
        document.add(heading);
    }

    // Đọc giá trị cấu hình phòng khám nếu đã được khai báo.
    private String config(String key) {
        return systemConfigRepository.findById(key).map(c -> c.getConfigValue()).orElse("");
    }

    // Giữ các ô đầu trang không có đường viền.
    private PdfPCell cell(String text, Font font, int alignment) {
        PdfPCell cell = new PdfPCell(new Phrase(text, font));
        cell.setBorder(PdfPCell.NO_BORDER);
        cell.setHorizontalAlignment(alignment);
        cell.setPadding(0);
        return cell;
    }

    // In thông tin nhận diện và chẩn đoán đã chép vào đơn lúc lưu.
    private void addPatient(Document document, Prescription prescription, Font normal, Font bold)
            throws DocumentException {
        Patient patient = prescription.getPatientProfile().getPatient();
        LocalDate birth = patient.getDateOfBirth();
        int age = birth == null ? 0 : java.time.Period.between(birth, prescription.getCreatedAt().toLocalDate()).getYears();
        document.add(new Paragraph("Họ tên: " + patient.getFullName().toUpperCase(Locale.forLanguageTag("vi")), bold));
        document.add(new Paragraph("Ngày sinh: " + (birth == null ? "" : birth.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")))
                + (birth == null ? "" : " (" + age + " tuổi)"), normal));
        String gender = switch (patient.getGender()) {
            case 0 -> "Nam";
            case 1 -> "Nữ";
            default -> "Khác";
        };
        document.add(new Paragraph("Giới tính: " + gender + "    Điện thoại: "
                + (patient.getPhoneNumber() == null ? "" : patient.getPhoneNumber()), normal));
        document.add(new Paragraph("Chẩn đoán: " + prescription.getDiagnosis(), normal));
    }

    // Mỗi thuốc có một dòng tên và số lượng, một dòng cách uống.
    private void addItems(Document document, Prescription prescription, Font normal, Font bold)
            throws DocumentException {
        Paragraph label = new Paragraph("Thuốc điều trị:", bold);
        label.setSpacingBefore(10);
        label.setSpacingAfter(4);
        document.add(label);
        int index = 1;
        for (PrescriptionItem item : prescription.getItems()) {
            PdfPTable line = new PdfPTable(new float[]{4, 1});
            line.setWidthPercentage(100);
            line.addCell(cell(index++ + ". " + item.getMedicineName(), bold, Element.ALIGN_LEFT));
            line.addCell(cell(item.getQuantity() == null ? "" : "SL: " + padQuantity(item.getQuantity()),
                    normal, Element.ALIGN_RIGHT));
            document.add(line);
            Paragraph usage = new Paragraph(usage(item), normal);
            usage.setIndentationLeft(12);
            usage.setSpacingAfter(5);
            document.add(usage);
        }
    }

    // Ghép cách dùng theo đúng các buổi được chọn và bỏ trường trống.
    private String usage(PrescriptionItem item) {
        List<String> times = new ArrayList<>();
        if (item.isMorning()) times.add("sáng");
        if (item.isNoon()) times.add("trưa");
        if (item.isAfternoon()) times.add("chiều");
        if (item.isEvening()) times.add("tối");
        String result = "Mỗi lần " + item.getDosage() + ", " + String.join(", ", times);
        if (item.getDays() != null) result += ", trong " + item.getDays() + " ngày";
        result += ".";
        if (item.getNote() != null && !item.getNote().isBlank()) result += " " + item.getNote();
        return result;
    }

    // Đệm một chữ số đầu số lượng để giảm nguy cơ sửa số trên bản in.
    public static String padQuantity(String quantity) {
        if (quantity == null) return null;
        return quantity.replaceFirst("^([0-9])(?=\\s)", "0$1");
    }

    // In lời dặn và phần ký xác nhận của bác sĩ kê đơn.
    private void addFooter(Document document, Prescription prescription, Font normal, Font bold)
            throws DocumentException {
        if (prescription.getAdvice() != null && !prescription.getAdvice().isBlank()) {
            Paragraph advice = new Paragraph("Lời dặn: " + prescription.getAdvice(), normal);
            advice.setSpacingBefore(6);
            document.add(advice);
        }
        LocalDate date = prescription.getCreatedAt().toLocalDate();
        Paragraph signed = new Paragraph("Ngày " + date.format(DateTimeFormatter.ofPattern("dd"))
                + " tháng " + date.format(DateTimeFormatter.ofPattern("MM"))
                + " năm " + date.getYear() + "\nBác sĩ khám bệnh\n\n\nBS. "
                + prescription.getDoctor().getFullName(), bold);
        signed.setAlignment(Element.ALIGN_RIGHT);
        signed.setSpacingBefore(12);
        document.add(signed);
        Paragraph reminder = new Paragraph("Khám lại xin mang theo đơn này.", normal);
        reminder.setSpacingBefore(10);
        document.add(reminder);
    }
}
