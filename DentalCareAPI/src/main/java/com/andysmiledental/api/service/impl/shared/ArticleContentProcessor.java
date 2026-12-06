package com.andysmiledental.api.service.impl.shared;

import com.andysmiledental.api.exception.BadRequestException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.Locale;
import java.util.regex.Pattern;

/*
 * Kiểm tra và rút trích nội dung TipTap trước khi lưu bài viết.
 * Chặn link và ảnh có giao thức nguy hiểm (javascript:, data:...) vì FE dựng lại nội dung từ JSON này,
 * rồi sinh bản chữ thuần và số phút đọc. Dùng Jackson 2 (jackson-databind đã có trong pom) giống AuthServiceImpl.
 */
@Component
public class ArticleContentProcessor {

    // Tốc độ đọc trung bình để tính số phút đọc
    private static final int WORDS_PER_MINUTE = 200;

    // Giới hạn độ sâu lồng node để chặn JSON dị dạng làm tràn stack khi duyệt đệ quy
    private static final int MAX_DEPTH = 40;

    private static final Pattern WHITESPACE = Pattern.compile("\s+");

    private static final ObjectMapper MAPPER = new ObjectMapper();

    /* Kết quả xử lý: bản chữ thuần và số phút đọc (tối thiểu 1 nếu có chữ) */
    public record Result(String plainText, short readingMinutes) {
    }

    // Parse chuỗi JSON của TipTap, kiểm tra cấu trúc và link an toàn, trả về bản chữ thuần và số phút đọc
    public Result process(String contentJson) {
        JsonNode root;
        try {
            root = MAPPER.readTree(contentJson);
        } catch (JsonProcessingException e) {
            throw new BadRequestException("Nội dung bài viết không đúng định dạng");
        }
        if (root == null || !root.isObject() || !"doc".equals(root.path("type").asText())) {
            throw new BadRequestException("Nội dung bài viết không đúng định dạng của trình soạn thảo");
        }
        StringBuilder text = new StringBuilder();
        walk(root, text, 0);
        String plain = WHITESPACE.matcher(text).replaceAll(" ").trim();
        int words = plain.isEmpty() ? 0 : plain.split(" ").length;
        short minutes = (short) (words == 0 ? 0 : Math.max(1, Math.ceil(words / (double) WORDS_PER_MINUTE)));
        return new Result(plain, minutes);
    }

    // Duyệt đệ quy từng node: gom chữ, kiểm tra ảnh và các mark link
    private void walk(JsonNode node, StringBuilder text, int depth) {
        if (depth > MAX_DEPTH) {
            throw new BadRequestException("Nội dung bài viết lồng quá sâu");
        }
        String type = node.path("type").asText("");
        if ("text".equals(type)) {
            text.append(node.path("text").asText("")).append(' ');
        }
        if ("image".equals(type)) {
            String src = node.path("attrs").path("src").asText("");
            if (!isSafeImageUrl(src)) {
                throw new BadRequestException("Ảnh trong bài phải là link https");
            }
        }
        JsonNode marks = node.path("marks");
        if (marks.isArray()) {
            for (JsonNode mark : marks) {
                if ("link".equals(mark.path("type").asText())) {
                    String href = mark.path("attrs").path("href").asText("");
                    if (!isSafeLink(href)) {
                        throw new BadRequestException("Link trong bài chỉ được dùng http, https, mailto, tel hoặc đường dẫn nội bộ");
                    }
                }
            }
        }
        JsonNode children = node.path("content");
        if (children.isArray()) {
            for (JsonNode child : children) {
                walk(child, text, depth + 1);
            }
        }
        // Xuống dòng giữa các khối để chữ của hai đoạn không dính nhau
        if (!"text".equals(type)) {
            text.append(' ');
        }
    }

    // Link hợp lệ: http, https, mailto, tel hoặc đường dẫn nội bộ bắt đầu bằng một dấu /
    public static boolean isSafeLink(String href) {
        String h = href == null ? "" : href.trim().toLowerCase(Locale.ROOT);
        if (h.startsWith("/") && !h.startsWith("//")) return true;
        return h.startsWith("https://") || h.startsWith("http://") || h.startsWith("mailto:") || h.startsWith("tel:");
    }

    // Ảnh chỉ nhận link https (Cloudinary trả về https)
    public static boolean isSafeImageUrl(String src) {
        return src != null && src.trim().toLowerCase(Locale.ROOT).startsWith("https://");
    }
}
